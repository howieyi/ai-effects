type Landmark = { x: number; y: number; z: number }

const holdMs = 450
const jitterMs = 100
const releaseMs = 250

// Test distances in units of palm size rather than image axes, so the same
// gesture works sideways, mirrored, or on a portrait camera.
function shaka(points: Landmark[], aspect: number) {
  if (points.length !== 21 || !Number.isFinite(aspect) || aspect <= 0) return false
  for (const point of points) {
    if (!point || !Number.isFinite(point.x + point.y + point.z)) return false
  }
  function distance(i: number, j: number) {
    const a = points[i]!
    const b = points[j]!
    return Math.hypot(a.x - b.x, (a.y - b.y) / aspect, (a.z - b.z) * 0.65)
  }
  const palm = Math.max(distance(5, 17), distance(0, 9) * 0.9)
  if (palm < 0.025) return false

  // The three central fingertips should return towards the palm. This
  // excludes an open hand, a V and the similar "I love you" sign.
  for (const base of [5, 9, 13]) {
    if (
      distance(0, base + 3) > distance(0, base + 1) + 0.025 * palm ||
      distance(base, base + 3) > 0.65 * palm
    )
      return false
  }
  // Both outer fingers must extend away from the opposite edge of the hand.
  // A pinky held almost horizontally may move little relative to the wrist.
  const thumb =
    distance(2, 4) > 0.32 * palm &&
    distance(4, 17) > distance(2, 17) + 0.16 * palm &&
    distance(4, 5) > 0.43 * palm
  const pinky =
    distance(17, 20) > 0.45 * palm &&
    Math.max(distance(20, 0) - distance(18, 0), distance(20, 5) - distance(18, 5)) > 0.13 * palm
  return thumb && pinky && distance(4, 20) > 1.45 * palm
}

export class Shutter {
  private held = 0
  private lastTime?: number
  private releasedAt?: number
  private locked = false

  reset() {
    this.held = 0
    this.lastTime = this.releasedAt = undefined
    this.locked = false
  }

  update(points: Landmark[], time: number, aspect: number) {
    const dt = time - (this.lastTime ?? time)
    if (!Number.isFinite(time) || dt < 0 || dt > 180) {
      // A stalled camera proves neither a sustained pose nor a release.
      this.held = 0
      this.lastTime = this.releasedAt = undefined
    }
    let fire = false
    const matches = Number.isFinite(time) && shaka(points, aspect)
    if (!matches) {
      if (Number.isFinite(time)) this.releasedAt ??= time
      const gap = time - (this.releasedAt ?? time)
      if (gap >= jitterMs) this.held = 0
      if (gap >= releaseMs) this.locked = false
    } else {
      if (this.releasedAt !== undefined) {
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
