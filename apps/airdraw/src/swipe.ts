type Point = { x: number; y: number }

// Only an open palm can navigate. Require a new pose after a swipe so the
// return journey (or holding a hand up at the edge) cannot flip it back.
export class Swipe {
  private start?: Point & { time: number }
  private last = 0
  private locked = false
  reset() {
    this.start = undefined
    this.last = 0
    this.locked = false
  }
  update(points: Point[], time: number, aspect: number) {
    if (time - this.last > 300 || time < this.last) this.reset()
    const wrist = points[0],
      center = points[9]
    if (!wrist || !center) return 0
    const reach = (p: Point) => Math.hypot(p.x - wrist.x, (p.y - wrist.y) / aspect)
    const open = [8, 12, 16, 20].every(
      (i) =>
        points[i] &&
        points[i - 2] &&
        reach(points[i]!) > reach(points[i - 2]!) + reach(center) * 0.12,
    )
    if (!open) {
      if (time - this.last > 150) this.reset()
      return 0
    }
    this.last = time
    if (this.locked) return 0
    if (!this.start || time - this.start.time > 620) this.start = { ...center, time }
    const dx = center.x - this.start.x
    if (Math.abs(center.y - this.start.y) / aspect > 0.14) {
      this.start = undefined
      return 0
    }
    if (Math.abs(dx) < 0.18 || time - this.start.time < 75) return 0
    this.locked = true
    return Math.sign(dx)
  }
}
