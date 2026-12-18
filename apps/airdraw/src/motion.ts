export type Frame = HTMLVideoElement | HTMLCanvasElement
type Point = { x: number; y: number }
type Sample = Point & { time: number }
type Candidate = Point & { error: number; rank: number }

function luma(image: ImageData) {
  const pixels = image.data
  const gray = new Uint8Array(pixels.length / 4)
  for (let i = 0; i < gray.length; i++) {
    const j = i * 4
    gray[i] = (pixels[j]! + 2 * pixels[j + 1]! + pixels[j + 2]!) >> 2
  }
  return gray
}

// Keep the last detector-confirmed patch fixed across a dropout: never train
// the template on predictions, which can drift onto another finger.
export class Motion {
  private ctx?: CanvasRenderingContext2D
  private last?: Sample
  private velocity: Point = { x: 0, y: 0 }
  private template?: Uint8Array
  private radius = 0
  private contrast = 0
  private observedAt = 0

  reset() {
    this.last = undefined
    this.template = undefined
    this.velocity = { x: 0, y: 0 }
  }

  private capture(video: Frame) {
    const width = 'videoWidth' in video ? video.videoWidth : video.width
    const height = 'videoHeight' in video ? video.videoHeight : video.height
    const scale = 160 / Math.max(width, height)
    const w = Math.round(width * scale)
    const h = Math.round(height * scale)
    if (!(w > 0 && h > 0)) return
    this.ctx ??=
      document.createElement('canvas').getContext('2d', { willReadFrequently: true }) ?? undefined
    const ctx = this.ctx
    if (!ctx) return
    if (ctx.canvas.width !== w || ctx.canvas.height !== h) {
      this.reset()
      ctx.canvas.width = w
      ctx.canvas.height = h
    }
    ctx.drawImage(video, 0, 0, w, h)
    return ctx
  }

  private advance(next: Sample) {
    const dt = next.time - (this.last?.time ?? next.time)
    if (this.last && dt > 0 && dt < 120) {
      this.velocity.x = (next.x - this.last.x) / dt
      this.velocity.y = (next.y - this.last.y) / dt
    } else this.velocity = { x: 0, y: 0 }
    this.last = next
  }

  observe(video: Frame, tip: Point, palmWidth: number, time: number): void {
    this.template = undefined
    if (!Number.isFinite(tip.x + tip.y + time + palmWidth) || palmWidth <= 0) return
    try {
      const ctx = this.capture(video)
      if (!ctx) return
      const { width: w, height: h } = ctx.canvas
      const x = Math.round(tip.x * w),
        y = Math.round(tip.y * h)
      const r = Math.min(9, Math.max(4, Math.round(palmWidth * w * 0.25)))
      if (x < r || y < r || x + r >= w || y + r >= h) return
      this.advance({ x, y, time })
      const patch = luma(ctx.getImageData(x - r, y - r, 2 * r + 1, 2 * r + 1))
      const mean = patch.reduce((sum, v) => sum + v, 0) / patch.length
      this.contrast = patch.reduce((sum, v) => sum + Math.abs(v - mean), 0) / patch.length
      if (this.contrast < 9) return
      this.observedAt = time
      this.radius = r
      this.template = patch
    } catch {
      // Readback may be unavailable. Landmark tracking remains independent.
      this.reset()
    }
  }

  predict(video: Frame, time: number, advance = true): Point | null {
    if (!this.template || !this.last || !(time > this.last.time && time - this.observedAt <= 200))
      return null
    try {
      const ctx = this.capture(video)
      if (!ctx || !this.template || !this.last) return null
      const { width: w, height: h } = ctx.canvas
      const image = luma(ctx.getImageData(0, 0, w, h))
      const best = this.match(image, w, h, this.template, this.last, time)
      if (!best) return null
      if (advance) this.advance({ x: best.x, y: best.y, time })
      return { x: best.x / w, y: best.y / h }
    } catch {
      this.reset()
      return null
    }
  }

  private match(
    image: Uint8Array,
    w: number,
    h: number,
    patch: Uint8Array,
    last: Sample,
    time: number,
  ) {
    const r = this.radius,
      side = 2 * r + 1
    const dt = time - last.time
    const range = Math.min(56, Math.ceil(10 + dt * 0.8))
    const expectedX = last.x + this.velocity.x * dt,
      expectedY = last.y + this.velocity.y * dt
    const left = Math.max(r, last.x - range),
      right = Math.min(w - r - 1, last.x + range)
    const top = Math.max(r, last.y - range),
      bottom = Math.min(h - r - 1, last.y + range)
    // Velocity is only a tie-breaker. Confidence and uniqueness use raw
    // appearance error, so a motion prior alone cannot produce a point.
    const score = (x: number, y: number, step: number): Candidate => {
      let total = 0
      for (let j = 0; j < side; j += step) {
        const start = (y - r + j) * w + x - r
        for (let i = 0; i < side; i += step)
          total += Math.abs(image[start + i]! - patch[j * side + i]!)
      }
      const error = total / Math.ceil(side / step) ** 2
      const prior = Math.min(3, Math.hypot(x - expectedX, y - expectedY) * 0.08)
      return { x, y, error, rank: error + prior }
    }
    // Shortlist distinct coarse minima before comparing full patches. Also
    // refine competing candidates to reject repeated textures on odd pixels.
    const coarse: Candidate[] = []
    for (let y = top; y <= bottom; y += 2)
      for (let x = left; x <= right; x += 2) coarse.push(score(x, y, 2))
    coarse.sort((a, b) => a.rank - b.rank)
    const refined: Candidate[] = []
    for (const c of coarse) {
      if (refined.some((p) => Math.hypot(p.x - c.x, p.y - c.y) < r)) continue
      let best = score(c.x, c.y, 1)
      for (let y = Math.max(top, c.y - 1); y <= Math.min(bottom, c.y + 1); y++)
        for (let x = Math.max(left, c.x - 1); x <= Math.min(right, c.x + 1); x++) {
          const candidate = score(x, y, 1)
          if (candidate.rank < best.rank) best = candidate
        }
      refined.push(best)
      if (refined.length === 6) break
    }
    refined.sort((a, b) => a.rank - b.rank)
    const best = refined[0]
    if (!best || best.error > Math.min(28, this.contrast * 0.62)) return null
    if (refined.slice(1).some((c) => c.error <= best.error * 1.12 + 2)) return null
    return best
  }
}
