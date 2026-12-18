import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision'

export type Landmark = { x: number; y: number; z: number }

export async function loadDetector(base: string, moduleWorker = false, numHands = 1) {
  const files = await FilesetResolver.forVisionTasks(`${base}/wasm`, moduleWorker)
  // Re-detect across the full frame. A fast swipe can leave the previous
  // region of interest before VIDEO mode receives the next frame.
  return HandLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: `${base}/hand_landmarker.task` },
    runningMode: 'IMAGE',
    numHands,
    minHandDetectionConfidence: 0.4,
    minHandPresenceConfidence: 0.38,
  })
}
