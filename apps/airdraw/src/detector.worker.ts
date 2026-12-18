import { readHands } from './hands'
import { loadDetector } from './detector'

let detector: Awaited<ReturnType<typeof loadDetector>>

self.onmessage = async ({
  data,
}: MessageEvent<{ base: string; numHands: number } | { image: ImageBitmap }>) => {
  try {
    if ('base' in data) {
      detector = await loadDetector(data.base, true, data.numHands)
      self.postMessage('ready')
    } else {
      const points = readHands(detector.detect(data.image))
      self.postMessage(points)
    }
  } catch (error) {
    console.warn('AirDraw worker unavailable', error)
    self.postMessage('failed')
  } finally {
    if ('image' in data) data.image.close()
  }
}
