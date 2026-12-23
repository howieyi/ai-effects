type Landmark = { x: number; y: number; z: number }
export type GestureMode = 'point' | 'pinch' | 'dual' | 'space'
type Position = { x: number; y: number }
type Cursor = {
  breakReason?: string
  start?: Position
  x: number
  y: number
  down: boolean
  breakStroke: boolean
}

// Allow two lost 30 fps frames plus scheduling jitter, measured from the
// last observation, not from the most recent empty detector result.
const recoveryMs = 120
const visualRecoveryMs = 200
const clamp = (value: number) => Math.max(0, Math.min(1, value))

// All distances are fractions of the video width. MediaPipe z has roughly
// the scale of x, but is noisier than the image coordinates.
function distance(a: Landmark, b: Landmark, aspect: number) {
  return Math.hypot(a.x - b.x, (a.y - b.y) / aspect, (a.z - b.z) * 0.65)
}

export class Gesture {
  constructor(readonly mode: GestureMode = 'point') {}
  private contactGap = 0
  private releasePeak = 0
  private last: Cursor | null = null
  private lastTime = 0
  private closeSince: number | null = null

  private missing = false
  private previousPalm = 0
  private handAxis?: Position
  private vx = 0
  private vy = 0
  private start?: Position

  get waitingForHand() {
    return this.missing
  }

  reset() {
    this.missing = false
    this.start = undefined
    this.handAxis = undefined
    this.vx = this.vy = 0
    this.last = null
    this.lastTime = 0
    this.releasePeak = 0
    this.closeSince = null
  }

  get palmWidth() {
    return this.previousPalm
  }

  update(
    points: Landmark[],
    time: number,
    aspect: number,
    visualMatch = false,
    command = false,
  ): Cursor | null {
    const dt = time - this.lastTime
    const timeout = visualMatch ? visualRecoveryMs : recoveryMs
    const external = this.mode === 'dual' || this.mode === 'space'
    if (
      (!external || command) &&
      points.length === 0 &&
      this.last?.down &&
      dt > 0 &&
      dt <= timeout
    ) {
      this.missing = true
      return null
    }
    const wrist = points[0]
    const thumb = points[4]
    const indexBase = points[5]
    const tip = points[8]
    const middleBase = points[9]
    const pinkyBase = points[17]
    if (
      !wrist ||
      !thumb ||
      !indexBase ||
      !tip ||
      !middleBase ||
      !pinkyBase ||
      !Number.isFinite(time) ||
      !Number.isFinite(aspect) ||
      aspect <= 0 ||
      points.some((p) => !Number.isFinite(p.x + p.y + p.z))
    ) {
      this.reset()
      return null
    }

    // Taking the longer axis keeps the pinch scale usable on a rotated palm.
    const palm = Math.max(
      distance(indexBase, pinkyBase, aspect),
      distance(wrist, middleBase, aspect) * 0.9,
    )
    if (palm < 0.025) {
      this.reset()
      return null
    }

    const x = clamp(1 - tip.x)
    const y = clamp(tip.y)
    const last = this.last
    const dx = last ? x - last.x : 0
    const dy = last ? (y - last.y) / aspect : 0
    const move = Math.hypot(dx, dy)
    // A quick sweep can span several palm widths. Compare against elapsed
    // time and recent velocity instead of treating every large step as a jump.
    const speed = Math.hypot(this.vx, this.vy)
    const aligned = dx * this.vx + dy * this.vy > 0.35 * move * speed
    const reach = Math.max(0.1, palm * 1.2)
    const travel = aligned ? speed * dt * 1.6 : 0
    // A sudden acceleration can cause a missed frame before we have a
    // velocity estimate. Allow a small extra distance, bounded independently.
    const acceleration = Math.min(0.12, dt * 0.0016)
    // A fast swipe may span more than two palm widths, especially at low
    // frame rates. Accept it when the wrist and tip travelled together.
    const axis = { x: (tip.x - wrist.x) / palm, y: (tip.y - wrist.y) / (palm * aspect) }
    const together =
      this.handAxis && Math.hypot(axis.x - this.handAxis.x, axis.y - this.handAxis.y) < 0.32
    const swipe = together ? Math.min(0.46, 0.1 + dt * 0.0075) : 0
    const limit = this.missing
      ? Math.min(0.42, reach + Math.max(acceleration, travel))
      : Math.max(swipe, Math.min(0.44, reach + Math.max(dt * 0.003, travel)))
    const scaleChange = last ? palm / this.previousPalm : 1
    let breakReason: string | undefined
    if (dt <= 0 || dt > (this.missing ? timeout : 180)) breakReason = '帧间隔异常'
    else if (move > (visualMatch && this.missing ? 0.68 : limit)) breakReason = '指尖位置突变'
    else if (scaleChange < 0.55 || scaleChange > 1.8) breakReason = '手掌大小突变'
    const breakStroke = !last || !!breakReason
    if (breakStroke) this.releasePeak = 0
    const wasDown = !breakStroke && !!last?.down
    let active: boolean
    if (external) {
      active = command
    } else if (this.mode === 'point') {
      const indexJoint = points[6],
        middleJoint = points[10],
        middleTip = points[12]
      if (!indexJoint || !middleJoint || !middleTip) {
        this.reset()
        return null
      }
      // Measure extension relative to each finger's middle joint, independent
      // of hand rotation. The thumb can relax or move without affecting ink.
      const extension = (end: Landmark, joint: Landmark) =>
        (distance(end, wrist, aspect) - distance(joint, wrist, aspect)) / palm
      const index = extension(tip, indexJoint)
      const middle = extension(middleTip, middleJoint)
      // A blurred or foreshortened index can briefly look half bent. Hold
      // without drawing, but never delay an extended middle finger (V).
      const sweeping = wasDown && together && move > palm * 0.18
      if (wasDown && !sweeping && index > 0 && index <= 0.16 && middle < 0.06 && dt <= 75) {
        this.missing = true
        return null
      }
      active =
        index > (sweeping ? 0.045 : wasDown ? 0.16 : 0.21) && middle < (wasDown ? 0.06 : -0.03)
    } else {
      const gap = distance(thumb, tip, aspect) / palm
      const curled = distance(tip, wrist, aspect) < palm * 0.75
      // Follow closing motion only. A widening gap must not drag the release
      // threshold along with it, even when fingers open over many frames.
      this.contactGap = wasDown ? Math.min(this.contactGap, gap) : gap
      const limit = wasDown ? Math.min(0.31, this.contactGap + 0.065) : 0.235
      active = !curled && gap < limit
      if (wasDown && !active) this.releasePeak = gap
      // Do not re-engage inside the start threshold as the fingers drift apart.
      if (this.releasePeak) {
        this.releasePeak = Math.max(this.releasePeak, gap)
        if (gap > 0.3 || this.releasePeak - gap >= 0.05) this.releasePeak = 0
        else active = false
      }
    }
    this.missing = false
    this.handAxis = axis
    this.previousPalm = palm
    this.vx = breakStroke ? 0 : dx / dt
    this.vy = breakStroke ? 0 : dy / dt
    if (breakStroke) this.closeSince = null

    if (!active) {
      this.closeSince = null
      this.start = undefined
    } else if (this.closeSince === null) {
      // Keep the first real sample of a fast stroke, but commit it only
      // when the next observation confirms the drawing gesture.
      this.closeSince = time
      this.start = { x, y }
    }
    const down = external ? command : this.closeSince !== null && time - this.closeSince >= 12

    // Low-pass tiny tremors, shortening the time constant on larger moves.
    // Snap to the tip at contact so the hover path doesn't leak into ink.
    const motion = clamp(move / (palm * 0.09))
    const alpha =
      breakStroke || motion === 1 || (down && !wasDown)
        ? 1
        : 1 - Math.exp(-dt / (3 + 80 * (1 - motion) ** 2))
    this.last = {
      x: last ? last.x + alpha * (x - last.x) : x,
      y: last ? last.y + alpha * (y - last.y) : y,
      down,
      breakStroke,
    }
    if (last && breakReason) this.last.breakReason = breakReason
    if (!external && down && !wasDown) {
      this.last.start = this.start
      this.start = undefined
    }
    this.lastTime = time
    return this.last
  }
}
