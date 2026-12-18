import { HandRouter, type HandState } from './hands'
import type { Landmark } from './detector'
import { createSampler } from './detector-client'

function cameraError(error: unknown) {
  switch (error instanceof Error && error.name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return '请在浏览器和系统设置中允许访问摄像头，然后重试。'
    case 'NotFoundError':
      return '没有找到摄像头，请连接设备后重试。'
    case 'NotReadableError':
      return '摄像头可能被占用，请关闭其他使用摄像头的应用后重试。'
    default:
      return '无法启动摄像头，请检查设备后重试。'
  }
}

export class Tracker {
  private session?: AbortController

  constructor(
    private video: HTMLVideoElement,
    private onFrame: (
      points: Landmark[],
      time: number,
      frame?: HTMLCanvasElement,
      state?: HandState,
      second?: Landmark[],
    ) => void,
    private onError: (message: string) => void,
    private onSample?: (now: number) => void,
  ) {}

  stop() {
    this.session?.abort()
    this.session = undefined
  }

  async start(photo = false): Promise<void> {
    this.stop()
    if (!window.isSecureContext) throw new Error('请通过 HTTPS 或 localhost 打开页面以使用摄像头。')
    if (!navigator.mediaDevices?.getUserMedia)
      throw new Error('当前浏览器不支持摄像头，请换用新版浏览器。')

    const { signal } = (this.session = new AbortController())
    const video = this.video
    const fail = (message: string) => {
      if (signal.aborted) return
      this.stop()
      this.onError(message)
    }
    window.addEventListener('pagehide', () => fail('摄像头已关闭，请重新开启。'), { signal })
    let loadingModel = false
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: 'user',
          width: { ideal: photo ? 1600 : 640 },
          height: { ideal: photo ? 1200 : 480 },
          frameRate: { ideal: photo ? 30 : 60 },
        },
      })
      // A browser permission prompt can outlive the screen that opened it.
      const release = () => {
        stream.getTracks().forEach((track) => track.stop())
        if (video.srcObject === stream) video.srcObject = null
      }
      if (signal.aborted) release()
      signal.throwIfAborted()
      signal.addEventListener('abort', release, { once: true })
      const track = stream.getVideoTracks()[0]
      if (!track || track.readyState === 'ended') throw new Error()
      track.addEventListener('ended', () => fail('摄像头连接已断开，请重新开启。'), { signal })
      video.muted = true
      video.playsInline = true
      video.srcObject = stream
      await video.play()
      signal.throwIfAborted()

      loadingModel = true
      const detect = await createSampler(signal, fail, 2)
      signal.throwIfAborted()
      this.trackFrames(detect, signal, fail, photo)
    } catch (error) {
      signal.throwIfAborted()
      this.stop()
      throw new Error(loadingModel ? '手势模型加载失败，请刷新页面后重试。' : cameraError(error), {
        cause: error,
      })
    }
  }

  private trackFrames(
    detect: Awaited<ReturnType<typeof createSampler>>,
    signal: AbortSignal,
    fail: (message: string) => void,
    photo: boolean,
  ) {
    const video = this.video
    const router = new HandRouter()
    let lastTime = -1
    let lastSample = -Infinity
    let visibleHand = false
    let generation = 0
    const lift = () => {
      generation++
      if (visibleHand) this.onFrame([], performance.now())
      visibleHand = false
    }
    document.addEventListener('visibilitychange', lift, { signal })
    video.addEventListener('error', () => fail('视频播放中断，请重新开启摄像头。'), { signal })
    const sample = (now: number) => {
      if (document.hidden || video.readyState < 2 || now - lastSample < 6) return
      if (now - lastSample > 250) lift()
      lastSample = now
      lastTime = video.currentTime
      const epoch = generation
      detect(video, now, (hands, time, frame) => {
        if (signal.aborted || document.hidden || generation !== epoch) return
        visibleHand = hands.length > 0
        if (photo) {
          this.onFrame(hands[0]?.points ?? [], time, frame, undefined, hands[1]?.points)
          return
        }
        const { points, state } = router.update(hands, time, video.videoWidth / video.videoHeight)
        this.onFrame(points, time, frame, state)
      })
      this.onSample?.(now)
    }

    // Sample each newly presented camera frame instead of periodically polling
    // video.currentTime. Re-arm before inference so slow frames never queue up.
    let callback: number | undefined
    let lastPresented = -1
    let lastCallback = -Infinity
    let polled = false
    const onVideoFrame: VideoFrameRequestCallback = (_, metadata) => {
      if (signal.aborted) return
      callback = video.requestVideoFrameCallback(onVideoFrame)
      lastCallback = performance.now()
      if (metadata.presentedFrames === lastPresented) return
      lastPresented = metadata.presentedFrames
      const alreadySampled = polled && video.currentTime === lastTime
      polled = false
      if (!alreadySampled) sample(lastCallback)
    }
    if (typeof video.requestVideoFrameCallback === 'function') {
      lastCallback = performance.now()
      callback = video.requestVideoFrameCallback(onVideoFrame)
    }

    // Some browsers stop delivering presentation callbacks for hidden previews.
    // Keep the latest-frame fallback available without running a second detector.
    const watch = () => {
      if (signal.aborted) return
      frame = requestAnimationFrame(watch)
      const now = performance.now()
      if (now - lastSample > 250 && visibleHand) lift()
      if (now - lastCallback > 75 && video.currentTime !== lastTime) {
        polled = true
        sample(now)
      }
    }
    let frame = requestAnimationFrame(watch)
    signal.addEventListener(
      'abort',
      () => {
        cancelAnimationFrame(frame)
        if (callback !== undefined) video.cancelVideoFrameCallback(callback)
      },
      { once: true },
    )
  }
}
