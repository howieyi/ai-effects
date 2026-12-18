import { smoothStroke } from './smooth'

type Point = { x: number; y: number }
type Stroke = { color: string; width: number; points: Point[]; strength: number }

export class Paper {
  private ctx: CanvasRenderingContext2D
  private history: (Stroke | null)[] = []
  private index = 0
  private width = 0
  private height = 0
  private sheetWidth = 0
  private sheetHeight = 0
  private current?: Stroke
  private tail?: Point
  private overlay?: CanvasRenderingContext2D
  private background = document.createElement('canvas')
  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!
  }

  get canUndo() {
    return this.index > 0
  }
  get canRedo() {
    return this.index < this.history.length
  }
  get hasInk() {
    return !!this.history[this.index - 1]
  }

  resize() {
    this.lift()
    const w = this.canvas.clientWidth,
      h = this.canvas.clientHeight
    if (!w || !h) return
    // Fit the entire old sheet uniformly, including redo history.
    const scale = this.sheetWidth ? Math.min(w / this.sheetWidth, h / this.sheetHeight) : 1
    this.sheetWidth *= scale
    this.sheetHeight *= scale
    for (const stroke of this.history) {
      if (!stroke) continue
      stroke.width *= scale
      for (const p of stroke.points) {
        p.x = (p.x - this.width / 2) * scale + w / 2
        p.y = (p.y - this.height / 2) * scale + h / 2
      }
    }
    this.width = w
    this.height = h
    const ratio = Math.min(devicePixelRatio, 2)
    this.canvas.width = Math.round(w * ratio)
    this.canvas.height = Math.round(h * ratio)
    this.ctx.scale(ratio, ratio)
    this.replay()
  }

  private segment(stroke: Stroke, from: Point, to: Point, c = this.ctx) {
    c.globalCompositeOperation = stroke.color ? 'source-over' : 'destination-out'
    c.strokeStyle = stroke.color || 'black'
    c.lineWidth = stroke.width
    c.lineCap = 'round'
    c.beginPath()
    c.moveTo(from.x, from.y)
    c.lineTo(to.x, to.y)
    c.stroke()
  }

  // Round gentle bends but limit the radius on corners in handwritten text.
  private paint(stroke: Stroke, c = this.ctx) {
    const { points, strength } = stroke
    const first = points[0]
    if (!first) return
    if (!strength || points.length < 3) {
      points.forEach((p, i) => this.segment(stroke, points[i - 1] ?? p, p, c))
      return
    }
    c.globalCompositeOperation = 'source-over'
    c.strokeStyle = stroke.color
    c.lineWidth = stroke.width
    c.lineCap = c.lineJoin = 'round'
    c.beginPath()
    c.moveTo(first.x, first.y)
    for (let i = 1; i < points.length - 1; i++) {
      const b = points[i]!,
        next = points[i + 1]!
      c.quadraticCurveTo(b.x, b.y, (b.x + next.x) / 2, (b.y + next.y) / 2)
    }
    const end = points.at(-1)!
    c.lineTo(end.x, end.y)
    c.stroke()
  }

  private replay() {
    this.ctx.clearRect(0, 0, this.width, this.height)
    for (let i = 0; i < this.index; i++) {
      const stroke = this.history[i]
      if (!stroke) this.ctx.clearRect(0, 0, this.width, this.height)
      else this.paint(stroke)
    }
  }

  private record(stroke: Stroke | null) {
    this.history.splice(this.index, Infinity, stroke)
    this.index++
  }

  draw(p: Point, color: string, width: number, strength = 0) {
    this.drawSamples([p], color, width, strength)
  }

  drawSamples(samples: Point[], color: string, width: number, strength: number) {
    this.preview([])
    if (!samples.length) return
    // Only expand the logical sheet when drawing, so a resize round trip
    // without edits restores the original size.
    this.sheetWidth = this.width
    this.sheetHeight = this.height
    if (!this.current) {
      this.current = { color, width, points: [], strength: color ? strength : 0 }
      if (this.current.strength) {
        // A single snapshot makes the final smoothing pass independent of
        // the number of strokes on the sheet.
        const bg = this.background
        if (bg.width !== this.canvas.width) bg.width = this.canvas.width
        if (bg.height !== this.canvas.height) bg.height = this.canvas.height
        const ctx = bg.getContext('2d')!
        ctx.globalCompositeOperation = 'copy'
        ctx.drawImage(this.canvas, 0, 0)
      }
      this.record(this.current)
    }
    const stroke = this.current
    for (const p of samples) {
      const last = stroke.points.at(-1)
      if (last && Math.hypot(last.x - p.x, last.y - p.y) < (stroke.strength ? 1.5 : 0.35)) continue
      stroke.points.push(p)
      // Bound live filtering by distance, not elapsed frames: tiny shakes
      // stay damped, while the end of a fast swipe is rendered immediately.
      const from = this.tail ?? p
      const d = Math.hypot(p.x - from.x, p.y - from.y)
      const damp = stroke.strength * 0.7 * Math.max(0, 1 - d / 14)
      this.tail = { x: p.x + damp * (from.x - p.x), y: p.y + damp * (from.y - p.y) }
      this.segment(stroke, from, this.tail)
    }
  }

  // Unconfirmed video matches never enter the bitmap, undo stack or export.
  preview(samples: Point[]) {
    const stroke = this.current
    if (!samples.length || !stroke?.color || !this.tail) {
      if (this.overlay && !this.overlay.canvas.hidden) this.overlay.canvas.hidden = true
      return
    }
    if (!this.overlay) {
      const layer = document.createElement('canvas')
      layer.setAttribute('aria-hidden', 'true')
      layer.style.pointerEvents = 'none'
      this.canvas.after(layer)
      this.overlay = layer.getContext('2d')!
    }
    const c = this.overlay
    if (c.canvas.width !== this.canvas.width) c.canvas.width = this.canvas.width
    if (c.canvas.height !== this.canvas.height) c.canvas.height = this.canvas.height
    c.canvas.hidden = false
    c.setTransform(this.ctx.getTransform())
    c.clearRect(0, 0, this.width, this.height)
    c.strokeStyle = stroke.color
    c.lineWidth = stroke.width
    c.lineCap = c.lineJoin = 'round'
    c.beginPath()
    c.moveTo(this.tail.x, this.tail.y)
    for (const point of samples) c.lineTo(point.x, point.y)
    c.stroke()
  }

  lift() {
    this.preview([])
    const stroke = this.current
    if (stroke?.strength) {
      stroke.points = smoothStroke(stroke.points, stroke.strength)
      this.ctx.save()
      this.ctx.resetTransform()
      this.ctx.globalCompositeOperation = 'copy'
      this.ctx.drawImage(this.background, 0, 0)
      this.ctx.restore()
      this.paint(stroke)
    }
    this.tail = undefined
    this.current = undefined
  }

  edit(action: 'undo' | 'redo' | 'clear') {
    this.lift()
    if (action === 'undo' && this.canUndo) this.index--
    if (action === 'redo' && this.canRedo) this.index++
    if (action === 'clear' && this.hasInk) this.record(null)
    this.replay()
  }

  save() {
    this.preview([])
    const out = document.createElement('canvas')
    out.width = this.canvas.width
    out.height = this.canvas.height
    const ctx = out.getContext('2d')!
    ctx.fillStyle = 'white'
    ctx.fillRect(0, 0, out.width, out.height)
    const stroke = this.current
    if (stroke?.strength) {
      ctx.drawImage(this.background, 0, 0)
      ctx.setTransform(this.ctx.getTransform())
      this.paint({ ...stroke, points: smoothStroke(stroke.points, stroke.strength) }, ctx)
    } else ctx.drawImage(this.canvas, 0, 0)
    out.toBlob((blob) => {
      if (!blob) return
      const link = document.createElement('a')
      link.download = 'AirDraw-' + Date.now() + '.png'
      link.href = URL.createObjectURL(blob)
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 30000)
    })
  }
}
