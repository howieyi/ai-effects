import type { Landmark } from './detector'
import { pairHeart } from './pair-heart'

export const poses = {
  peace: ['✌️', '比耶', '伸出食指和中指，分开成 V 字'],
  heart: ['🫰', '单手比心', '拇指和食指尖交叠，收起其余三指'],
  pair: ['🫶', '双手比心', '两手食指和拇指分别相接，围出爱心'],
  ok: ['👌', 'OK', '拇指食指围成圈，其余三指伸开'],
  shaka: ['🤙', '比六', '伸出拇指和小指，收起中间三指'],
} as const
type Pose = keyof typeof poses

const holdMs = 450
const jitterMs = 100
const releaseMs = 250

// Test distances in units of palm size rather than image axes, so the same
// gesture works sideways, mirrored, or on a portrait camera.
export function singlePose(points: Landmark[], aspect: number): Pose | undefined {
  if (points.length !== 21 || !Number.isFinite(aspect) || aspect <= 0) return undefined
  for (const point of points) {
    if (!point || !Number.isFinite(point.x + point.y + point.z)) return undefined
  }
  function distance(i: number, j: number) {
    const a = points[i]!
    const b = points[j]!
    return Math.hypot(a.x - b.x, (a.y - b.y) / aspect, (a.z - b.z) * 0.65)
  }
  const palm = Math.max(distance(5, 17), distance(0, 9) * 0.9)
  if (palm < 0.025) return undefined

  const extended = (base: number) =>
    distance(base, base + 3) > 0.49 * palm &&
    distance(0, base + 3) - distance(0, base + 1) > 0.12 * palm
  const folded = (base: number) =>
    distance(0, base + 3) <= distance(0, base + 1) + 0.055 * palm &&
    distance(base, base + 3) < 0.7 * palm

  if (
    extended(5) &&
    extended(9) &&
    folded(13) &&
    folded(17) &&
    distance(8, 12) > Math.max(0.34 * palm, distance(6, 10) + 0.065 * palm)
  )
    return 'peace'

  // Some depth separation is expected when the fingertips cross. Require
  // contact in the image too, so a relaxed fist alone cannot trigger.
  const thumb = points[4]!,
    index = points[8]!
  const gap = Math.hypot(thumb.x - index.x, (thumb.y - index.y) / aspect) / palm
  if (gap < 0.32 && distance(4, 8) < 0.42 * palm) {
    if (extended(9) && extended(13) && extended(17) && distance(6, 3) > 0.26 * palm) return 'ok'
    if (
      folded(9) &&
      folded(13) &&
      folded(17) &&
      distance(0, 8) > distance(0, 5) + 0.16 * palm &&
      distance(0, 4) > distance(0, 5) + 0.08 * palm &&
      distance(5, 8) > 0.28 * palm &&
      distance(2, 4) > 0.35 * palm
    )
      return 'heart'
  }

  if (![5, 9, 13].every(folded)) return undefined
  // Both outer fingers must extend away from the opposite edge of the hand.
  // A pinky held almost horizontally may move little relative to the wrist.
  const thumbOut =
    distance(2, 4) > 0.32 * palm &&
    distance(4, 17) > distance(2, 17) + 0.16 * palm &&
    distance(4, 5) > 0.43 * palm
  const pinky =
    distance(17, 20) > 0.45 * palm &&
    Math.max(distance(20, 0) - distance(18, 0), distance(20, 5) - distance(18, 5)) > 0.13 * palm
  return thumbOut && pinky && distance(4, 20) > 1.45 * palm ? 'shaka' : undefined
}

export class Shutter {
  private candidate?: Pose
  get pose() {
    return this.candidate
  }
  private held = 0
  private lastTime?: number
  private releasedAt?: number
  private locked = false

  reset() {
    this.candidate = undefined
    this.held = 0
    this.lastTime = this.releasedAt = undefined
    this.locked = false
  }

  update(points: Landmark[], time: number, aspect: number, second?: Landmark[]) {
    const dt = time - (this.lastTime ?? time)
    if (!Number.isFinite(time) || dt < 0 || dt > 180) {
      // A stalled camera proves neither a sustained pose nor a release.
      this.held = 0
      this.lastTime = this.releasedAt = undefined
    }
    let fire = false
    const first = singlePose(points, aspect)
    const other = second && singlePose(second, aspect)
    // Stable choice if the detector changes the order of two posing hands.
    const pose =
      second && pairHeart(points, second, aspect)
        ? 'pair'
        : other && other === this.candidate
          ? other
          : (first ?? other)
    if (!pose || !Number.isFinite(time)) {
      if (Number.isFinite(time)) this.releasedAt ??= time
      const gap = time - (this.releasedAt ?? time)
      if (gap >= jitterMs) this.held = 0
      if (gap >= releaseMs) {
        this.locked = false
        this.candidate = undefined
      }
    } else {
      if (!this.locked && pose !== this.candidate) {
        this.candidate = pose
        this.held = 0
        this.releasedAt = undefined
      } else if (this.releasedAt !== undefined) {
        if (time - this.releasedAt >= jitterMs) this.held = 0
        this.releasedAt = undefined
      } else if (!this.locked && this.lastTime !== undefined) {
        this.held += dt
      }
      if (!this.locked && this.held >= holdMs) {
        this.locked = true
        fire = true
      }
    }
    this.lastTime = Number.isFinite(time) ? time : undefined
    return { progress: this.locked ? 1 : this.held / holdMs, fire, locked: this.locked }
  }
}
