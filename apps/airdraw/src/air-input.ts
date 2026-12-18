import { Gesture, type GestureMode } from './gesture'
import { Motion, type Frame } from './motion'

type Point = { x: number; y: number }
type Landmark = Point & { z: number }

// Patch matches are provisional. A missed release should never paint a trail.
// Only commit intermediate positions if the hand detector confirms the end
// of the same stroke and agrees with the last video match.
export class AirInput {
  private gesture: Gesture
  private pending: Point[] = []
  private live: (Point & { time: number })[] = []
  private last?: Point
  private matchedAt = 0
  private time = 0
  constructor(
    readonly mode: GestureMode = 'point',
    private motion = new Motion(),
  ) {
    this.gesture = new Gesture(mode)
  }
  reset() {
    this.gesture.reset()
    this.motion.reset()
    this.live = []
    this.pending = []
    this.last = undefined
  }
  get waitingForHand() {
    return this.gesture.waitingForHand
  }
  get preview() {
    return this.pending.at(-1)
  }

  // Follow current video while the worker processes an earlier frame. These
  // samples drive only the temporary overlay until a result confirms them.
  sample(video: Frame, time: number, aspect: number) {
    if (!this.last || time <= this.time || time - this.time > 100) return
    const tip = this.motion.predict(video, time, false)
    if (!tip) return
    const p = { x: 1 - tip.x, y: tip.y, time }
    const prev = this.live.at(-1) ?? this.last
    const distance = Math.hypot(p.x - prev.x, (p.y - prev.y) / aspect)
    if (distance < 0.004 || distance > 0.32) return
    this.live.push(p)
  }

  get provisional(): readonly Point[] {
    return [...this.pending, ...this.live]
  }

  update(video: Frame, points: Landmark[], time: number, aspect: number, command = false) {
    const between = this.live.filter((p) => p.time < time - 5)
    this.live = this.live.filter((p) => p.time > time + 5)

    const tip = points[8]
    const palm = this.gesture.palmWidth
    const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, (a.y - b.y) / aspect)
    const last = this.preview
    let confirmed = false
    if (!points.length && this.last && time > this.time && time - this.time <= 200) {
      const match = this.motion.predict(video, time)
      if (match) {
        const p = { x: 1 - match.x, y: match.y }
        const step = distance(p, last ?? this.last)
        if (step <= Math.min(0.34, palm + 0.004 * (time - this.matchedAt))) {
          this.pending.push(p)
          this.matchedAt = time
        }
      }
    } else if (tip && last && this.last && time - this.matchedAt <= 75) {
      const end = { x: 1 - tip.x, y: tip.y }
      const gap = distance(end, last)
      // Reject excursions to a similar-looking patch far from both ends.
      const span = distance(this.last, end)
      confirmed =
        gap <= Math.min(0.28, palm * 0.65 + 0.0035 * (time - this.matchedAt)) &&
        this.pending.every(
          (p) => distance(this.last!, p) + distance(p, end) <= span + Math.max(0.11, 1.4 * palm),
        )
    }
    const hand = this.gesture.update(
      points,
      time,
      aspect,
      points.length ? confirmed : !!this.preview && time - this.matchedAt <= 60,
      command,
    )
    if (!hand) {
      if (!this.waitingForHand) this.reset()
      return null
    }
    const bridge = hand.down && !hand.breakStroke && confirmed ? this.pending : []
    // Keep bends sampled between two inferences. Discard excursions during
    // release or if the local patch jumped to an unrelated part of the image.
    if (hand.down && !hand.breakStroke && this.last && !this.pending.length && between.length) {
      const from = this.last
      const span = distance(from, hand)
      if (
        span > 0.012 &&
        between.every(
          (p) => distance(from, p) + distance(p, hand) <= span + Math.max(0.04, palm * 0.6),
        )
      )
        bridge.push(...between.map(({ x, y }) => ({ x, y })))
    }
    this.pending = []
    if (hand.down && tip) {
      this.motion.observe(video, tip, this.gesture.palmWidth, time)
      this.last = { x: hand.x, y: hand.y }
      this.time = this.matchedAt = time
    } else {
      this.last = undefined
      this.live = []
      this.motion.reset()
    }
    return { ...hand, bridge }
  }
}
