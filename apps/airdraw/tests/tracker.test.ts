import { afterEach, expect, it, vi } from 'vitest'
import { Tracker } from '../src/tracker'

vi.mock('@mediapipe/tasks-vision', () => ({
  FilesetResolver: { forVisionTasks: async () => ({}) },
  HandLandmarker: {
    createFromOptions: async () => ({
      detect: () => ({
        handedness: [],
        landmarks: [[{ x: 0.5, y: 0.5, z: 0 }], [{ x: 0.2, y: 0.5, z: 0 }]],
      }),
      close: vi.fn(),
    }),
  },
}))

afterEach(() => vi.unstubAllGlobals())

async function setup(withCallbacks: boolean, photo = false) {
  let now = 0
  let watch!: () => void
  let present!: VideoFrameRequestCallback
  const track = Object.assign(new EventTarget(), { stop: vi.fn() })
  const stream = { getVideoTracks: () => [track], getTracks: () => [track] }
  const video = Object.assign(new EventTarget(), {
    readyState: 4,
    currentTime: 0,
    play: async () => {},
    requestVideoFrameCallback: withCallbacks
      ? (cb: VideoFrameRequestCallback) => {
          present = cb
          return 1
        }
      : undefined,
    cancelVideoFrameCallback: vi.fn(),
  })
  vi.stubGlobal('window', Object.assign(new EventTarget(), { isSecureContext: true }))
  vi.stubGlobal('document', new EventTarget())
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: async () => stream } })
  vi.stubGlobal('performance', { now: () => now })
  vi.stubGlobal('requestAnimationFrame', (cb: () => void) => {
    watch = cb
    return 2
  })
  vi.stubGlobal('cancelAnimationFrame', vi.fn())
  const onFrame = vi.fn()
  const tracker = new Tracker(video as unknown as HTMLVideoElement, onFrame, vi.fn())
  await tracker.start(photo)
  function tick(ms: number, frame: number, callback = false) {
    now = ms
    video.currentTime = frame / 60
    if (callback) present(ms, { presentedFrames: frame } as VideoFrameCallbackMetadata)
    else watch()
  }
  return { tick, onFrame, tracker, video, track }
}

it('passes both photo hands without filtering by handedness', async () => {
  const { tick, onFrame, tracker } = await setup(true, true)
  tick(16, 1, true)
  expect(onFrame).toHaveBeenCalledWith([{ x: 0.5, y: 0.5, z: 0 }], 16, undefined, undefined, [
    { x: 0.2, y: 0.5, z: 0 },
  ])
  tracker.stop()
})

it('samples new frames, falls back on callback stalls and stops both loops', async () => {
  const { tick, onFrame, tracker, video, track } = await setup(true)
  tick(16, 1, true)
  tick(32, 2, true)
  tick(48, 2, true)
  tick(64, 3)
  expect(onFrame).toHaveBeenCalledTimes(2)
  tick(132, 8)
  tick(144, 8, true)
  tick(160, 9, true)
  expect(onFrame.mock.calls.map((call) => call[1])).toEqual([16, 32, 132, 160])
  tracker.stop()
  tick(200, 10, true)
  tick(300, 11)
  expect(onFrame).toHaveBeenCalledTimes(4)
  expect(video.cancelVideoFrameCallback).toHaveBeenCalledWith(1)
  expect(cancelAnimationFrame).toHaveBeenCalledWith(2)
  expect(track.stop).toHaveBeenCalledOnce()
})

it('polls when presentation callbacks are unavailable and lifts once on a stall', async () => {
  const { tick, onFrame, tracker } = await setup(false)
  tick(16, 1)
  tick(32, 1)
  tick(48, 2)
  tick(300, 2)
  tick(316, 2)
  expect(onFrame).toHaveBeenCalledTimes(3)
  expect(onFrame).toHaveBeenLastCalledWith([], 300)
  tracker.stop()
})

it('processes the freshest frame immediately without queueing stale images', async () => {
  const { createSampler } = await import('../src/detector-client')
  let now = 20
  const posted = vi.fn()
  const terminate = vi.fn()
  let reply!: (data: unknown) => void
  vi.stubGlobal(
    'Worker',
    class {
      onmessage!: (msg: { data: unknown }) => void
      constructor() {
        reply = (data) => this.onmessage({ data })
      }
      terminate = terminate
      postMessage = posted
    },
  )
  const drawImage = vi.fn()
  vi.stubGlobal(
    'OffscreenCanvas',
    class {
      getContext() {
        return { drawImage }
      }
      transferToImageBitmap() {
        return { close: vi.fn() }
      }
    },
  )
  vi.stubGlobal('performance', { now: () => now })
  vi.stubGlobal('window', { setTimeout })
  vi.stubGlobal('document', {
    baseURI: 'http://localhost/',
    createElement: () => ({ getContext: () => ({ drawImage: vi.fn() }) }),
  })
  const controller = new AbortController()
  const start = createSampler(controller.signal, vi.fn())
  expect(posted).toHaveBeenCalledWith(expect.objectContaining({ numHands: 2 }))
  reply('ready')
  const sample = await start
  const video = { readyState: 4, videoWidth: 640, videoHeight: 480 } as HTMLVideoElement
  const deliver = vi.fn()
  sample(video, now, deliver)
  sample(video, 36, deliver)
  sample(video, 52, deliver)
  expect(drawImage).toHaveBeenCalledTimes(1)
  expect(drawImage).toHaveBeenCalledWith(video, 0, 0, 480, 360)
  now = 60
  reply([])
  expect(drawImage).toHaveBeenCalledTimes(2)
  expect(posted).toHaveBeenCalledTimes(3)
  expect(deliver).toHaveBeenCalledWith([], 20, expect.objectContaining({ width: 160, height: 120 }))
  now = 80
  reply([])
  expect(deliver.mock.calls.map((c) => c[1])).toEqual([20, 60])
  sample(video, now, deliver)
  now = 320
  reply([])
  expect(deliver).toHaveBeenCalledTimes(2)
  sample(video, now, deliver)
  controller.abort()
  reply([])
  expect(deliver).toHaveBeenCalledTimes(2)
  expect(terminate).toHaveBeenCalledOnce()
})
