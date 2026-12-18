import { loadDetector } from './detector'

let detector: Awaited<ReturnType<typeof loadDetector>>

self.onmessage = async ({ data }: MessageEvent<string | { image: ImageBitmap }>) => {
  try {
    if (typeof data === 'string') {
      detector = await loadDetector(data, true)
      self.postMessage('ready')
    } else {
      const points = detector.detect(data.image).landmarks[0] ?? []
      self.postMessage(points)
    }
  } catch (error) {
    console.warn('AirDraw worker unavailable', error)
    self.postMessage('failed')
  } finally {
    if (typeof data !== 'string') data.image.close()
  }
}
