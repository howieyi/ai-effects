import { readHands, type Hand } from './hands'

type Deliver = (points: Hand[], time: number, frame?: HTMLCanvasElement) => void
type Sample = (video: HTMLVideoElement, time: number, deliver: Deliver) => void

export async function createSampler(
  signal: AbortSignal,
  fail: (message: string) => void,
  numHands = 2,
): Promise<Sample> {
  const base = `${import.meta.env.BASE_URL}vision`
  async function local(): Promise<Sample> {
    const { loadDetector } = await import('./detector')
    const detector = await loadDetector(base, false, numHands)
    if (signal.aborted) detector.close()
    signal.throwIfAborted()
    signal.addEventListener('abort', () => detector.close(), { once: true })
    return (video, time, deliver) => {
      let points: Hand[]
      try {
        points = readHands(detector.detect(video))
      } catch {
        fail('手势识别中断，请重新开启摄像头。')
        return
      }
      deliver(points, time)
    }
  }
  if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') return local()

  let worker: Worker
  try {
    worker = new Worker(new URL('./detector.worker.ts', import.meta.url), { type: 'module' })
  } catch {
    return local()
  }
  const capture = new OffscreenCanvas(1, 1)
  const thumbnail = document.createElement('canvas')
  const captureCtx = capture.getContext('2d')
  const ctx = thumbnail.getContext('2d')
  if (!captureCtx || !ctx) {
    worker.terminate()
    return local()
  }

  let pending: { time: number; deliver: Deliver } | undefined
  let latest: { video: HTMLVideoElement; deliver: Deliver } | undefined
  let fallback: Sample | undefined
  let stopped = false
  let timer: number
  const close = () => {
    stopped = true
    clearTimeout(timer)
    pending = latest = undefined
    worker.terminate()
  }
  signal.addEventListener('abort', close, { once: true })

  // Only one bitmap in flight. During inference keep just the latest
  // callback and take a fresh snapshot when the worker becomes available.
  const sample: Sample = (video, time, deliver) => {
    if (fallback) return fallback(video, time, deliver)
    if (stopped) return
    if (pending) {
      latest = { video, deliver }
      return
    }
    const edge = Math.max(video.videoWidth, video.videoHeight)
    if (!edge) return
    const scale = Math.min(1, 480 / edge)
    const w = Math.round(video.videoWidth * scale),
      h = Math.round(video.videoHeight * scale)
    let image: ImageBitmap | undefined
    try {
      if (capture.width !== w || capture.height !== h) {
        capture.width = w
        capture.height = h
      }
      captureCtx.drawImage(video, 0, 0, w, h)
      image = capture.transferToImageBitmap()
      const tw = Math.round((video.videoWidth * 160) / edge),
        th = Math.round((video.videoHeight * 160) / edge)
      if (thumbnail.width !== tw || thumbnail.height !== th) {
        thumbnail.width = tw
        thumbnail.height = th
      }
      ctx.drawImage(image, 0, 0, tw, th)
      pending = { time, deliver }
      worker.postMessage({ image }, [image])
      timer = window.setTimeout(recover, 3000)
    } catch {
      image?.close()
      recover()
    }
  }

  // Worker support may fail on first inference even after WASM loads.
  let ready!: () => void
  const started = new Promise<void>((resolve, reject) => {
    ready = resolve
    signal.addEventListener('abort', () => reject(signal.reason), { once: true })
  })
  function recover() {
    if (stopped) return
    close()
    local().then(
      (s) => {
        fallback = s
        ready()
      },
      () => {
        if (!signal.aborted) fail('手势模型加载失败，请刷新页面后重试。')
      },
    )
  }
  worker.onerror = recover
  worker.onmessage = ({ data }: MessageEvent<'ready' | 'failed' | Hand[]>) => {
    clearTimeout(timer)
    if (data === 'failed') return recover()
    if (data === 'ready') return ready()
    const job = pending
    pending = undefined
    if (job && performance.now() - job.time <= 180) job.deliver(data, job.time, thumbnail)
    const next = latest
    latest = undefined
    if (next && !document.hidden && next.video.readyState >= 2)
      sample(next.video, performance.now(), next.deliver)
  }
  timer = window.setTimeout(recover, 10000)
  worker.postMessage({ base: new URL(base, document.baseURI).href, numHands })
  await started
  return sample
}
