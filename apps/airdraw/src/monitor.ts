import './monitor.css'

type Point = { x: number; y: number }
type Context = {
  mode: string
  left?: string
  source: string
  strength: number
  erasing: boolean
  samples?: Point[]
}
type Frame = {
  context?: Context
  time: number
  delay: number
  width: number
  height: number
  point?: Point
  raw?: Point
  down: boolean
  reason: string
  breakStroke: boolean
}

export class Trace {
  samples: number[] = []
  frames: Frame[] = []
  private prune(now: number) {
    while (this.samples.length && this.samples[0]! <= now - 20000) this.samples.shift()
    while (this.frames.length && this.frames[0]!.time <= now - 20000) this.frames.shift()
  }
  sample(time: number) {
    this.samples.push(time)
    this.prune(time)
  }
  push(frame: Frame) {
    this.frames.push(frame)
    this.prune(frame.time)
  }
  stats(now: number) {
    const active = this.frames.filter((f) => f.time + f.delay > now - 1000)
    const count = active.length
    return {
      samples: this.samples.filter((t) => t > now - 1000).length,
      count,
      loss: count
        ? Math.round((100 * active.filter((f) => !f.point && !f.raw).length) / count)
        : null,
      delay: count ? Math.round(active.reduce((s, f) => s + f.delay, 0) / count) : null,
      reason: active.at(-1)?.reason ?? '等待识别',
    }
  }
}

export function lineType(prev: Frame | undefined, f: Frame) {
  if (!prev?.point || !f.point || f.time - prev.time > 200 || f.breakStroke) return 'gap'
  return prev.down && f.down ? 'ink' : 'hover'
}

export class Monitor {
  private trace = new Trace()
  private pill = document.createElement('button')
  private panel = document.createElement('dialog')
  private timer?: number
  private raf = 0
  private boundary = true
  private running = false
  private at = 0
  private tick = 0
  private get = <T extends HTMLElement = HTMLElement>(selector: string) =>
    this.panel.querySelector<T>(selector)!
  get replaying() {
    return this.panel.open
  }

  constructor(
    private canvas: HTMLCanvasElement,
    private onReplay: (active: boolean) => void,
  ) {
    this.pill.className = 'trace-pill'
    this.pill.hidden = true
    this.pill.title = '最近一秒的采样与识别帧率、平均处理耗时、指尖未检出比例'
    this.pill.innerHTML = '<span></span><b>轨迹回放</b><em></em>'
    canvas.parentElement!.append(this.pill)
    this.panel.className = 'trace-panel'
    this.panel.setAttribute('aria-label', '轨迹回放')
    this.panel.innerHTML = `
      <div><h2>指尖轨迹</h2><button data-export>导出 JSON</button><button data-close aria-label="关闭回放">✕</button></div>
      <div class="trace-legend"><b>落笔</b>　悬停虚线　<strong>画笔补点</strong>　<i>指尖未检出</i><span></span></div>
      <canvas aria-label="指尖运动轨迹"></canvas>
      <input type="range" min="0" step="any" aria-label="回放进度">
      <div><button class="primary" data-play>暂停</button>
      <select aria-label="回放速度"><option value=".25">0.25×</option><option value=".5">0.5×</option><option value="1" selected>1×</option><option value="2">2×</option></select>
      <time></time></div>
      <p>保留最近 20 秒的追踪坐标和状态。双手和仅空格模式统计右手食指。耗时从采样算到记录轨迹，不含摄像头曝光和屏幕显示。回放期间暂停绘制。</p>`
    document.body.append(this.panel)
    this.pill.onclick = () => this.open()
    this.get('[data-close]').onclick = () => this.close()
    this.panel.oncancel = (e) => {
      e.preventDefault()
      this.close()
    }
    this.get('[data-export]').onclick = () => this.download()
    this.get('[data-play]').onclick = () => {
      if (this.raf) this.pause()
      else this.play()
    }
    const slider = this.get<HTMLInputElement>('input')
    slider.oninput = () => {
      this.pause()
      this.at = +slider.value
      this.paint()
    }
  }
  reset() {
    this.stop()
    this.trace = new Trace()
    this.boundary = true
    this.pill.hidden = true
    this.running = true
    this.timer = window.setInterval(() => this.update(), 250)
  }
  stop() {
    this.running = false
    clearInterval(this.timer)
    if (this.replaying) this.close()
    this.update()
  }
  sample(time: number) {
    if (this.running && !this.replaying) this.trace.sample(time)
  }
  record(
    time: number,
    point: Point | undefined,
    down: boolean,
    reason: string,
    breakStroke = false,
    raw?: Point,
    context?: Context,
  ) {
    if (!this.running || this.replaying) return
    this.trace.push({
      time,
      context,
      point: point && { x: point.x, y: point.y },
      raw: raw && { x: raw.x, y: raw.y },
      down,
      reason,
      delay: performance.now() - time,
      width: this.canvas.clientWidth,
      height: this.canvas.clientHeight,
      breakStroke: breakStroke || this.boundary,
    })
    this.boundary = false
  }
  private update() {
    if (this.replaying) return
    this.pill.hidden = !this.trace.samples.length && !this.trace.frames.length
    this.pill.disabled = !this.trace.frames.length
    const s = this.trace.stats(performance.now())
    this.pill.querySelector('span')!.textContent = this.running
      ? `采样 ${s.samples} · 识别 ${s.count} fps · ${s.delay ?? '–'} ms`
      : '上次测试'
    this.pill.querySelector('em')!.textContent = this.running
      ? `指尖缺失 ${s.loss ?? '–'}% · ${s.reason}`
      : ''
  }
  private open() {
    if (!this.trace.frames.length) return
    this.panel.showModal()
    this.onReplay(true)
    this.get<HTMLInputElement>('input').max = String(this.duration)
    this.at = 0
    this.paint()
    this.play()
  }
  private close() {
    this.pause()
    this.panel.close()
    this.boundary = true
    this.onReplay(false)
    this.pill.blur()
  }
  private get duration() {
    const { frames } = this.trace
    return frames.at(-1)!.time - frames[0]!.time
  }
  private pause() {
    cancelAnimationFrame(this.raf)
    this.raf = 0
    this.get('[data-play]').textContent = this.at >= this.duration ? '重播' : '播放'
  }
  private play() {
    if (this.at >= this.duration) this.at = 0
    this.get('[data-play]').textContent = '暂停'
    this.tick = performance.now()
    const speed = this.get<HTMLSelectElement>('select')
    const next = (now: number) => {
      this.at = Math.min(this.duration, this.at + Math.max(0, now - this.tick) * +speed.value)
      this.tick = now
      this.paint()
      if (this.at >= this.duration) this.pause()
      else this.raf = requestAnimationFrame(next)
    }
    this.raf = requestAnimationFrame(next)
  }
  private paint() {
    const c = this.get<HTMLCanvasElement>('canvas')
    const ctx = c.getContext('2d')!
    const w = c.clientWidth,
      h = c.clientHeight
    const dpr = Math.min(devicePixelRatio, 2)
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
      c.width = Math.round(w * dpr)
      c.height = Math.round(h * dpr)
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, w, h)
    ctx.lineCap = 'round'
    const frames = this.trace.frames
    const start = frames[0]!.time
    const until = start + this.at
    let current = frames[0]!
    let prev: Frame | undefined
    const coord = (f: Frame) => {
      const scale = Math.min(w / f.width, (h - 8) / f.height)
      return [
        (w - f.width * scale) / 2 + f.point!.x * scale,
        (h - 8 - f.height * scale) / 2 + f.point!.y * scale,
      ] as const
    }
    let lastInk: Frame | undefined
    for (const f of frames) {
      if (!f.point && !f.raw) {
        ctx.fillStyle = '#ff6777'
        ctx.fillRect(((f.time - start) * w) / (this.duration || 1) - 1, h - 5, 3, 5)
      }
      if (f.time > until) continue
      const type = lineType(prev, f)
      if (f.point) {
        ctx.strokeStyle = type === 'ink' ? '#336aff' : '#8392af'
        ctx.lineWidth = type === 'ink' ? 3 : 1.5
        ctx.setLineDash(type === 'hover' ? [4, 4] : [])
        ctx.beginPath()
        if (prev && type !== 'gap') ctx.moveTo(...coord(prev))
        else ctx.moveTo(...coord(f))
        ctx.lineTo(...coord(f))
        ctx.stroke()
        if (f.down && type !== 'ink') {
          ctx.fillStyle = '#336aff'
          ctx.beginPath()
          ctx.arc(...coord(f), 2, 0, Math.PI * 2)
          ctx.fill()
        }
      }
      // Compare the tracked path with extra samples sent to Paper, before
      // brush damping and final stroke smoothing.
      const samples = f.context?.samples
      if (samples && samples.length > 1 && lastInk && !f.breakStroke) {
        ctx.strokeStyle = '#ed8128'
        ctx.lineWidth = 1.6
        ctx.setLineDash([])
        ctx.beginPath()
        ctx.moveTo(...coord(lastInk))
        for (const point of samples) ctx.lineTo(...coord({ ...f, point }))
        ctx.stroke()
      }
      if (f.down && f.point) lastInk = f
      else if (f.breakStroke || f.point) lastInk = undefined
      current = prev = f
    }
    if (current.point) {
      ctx.fillStyle = current.down ? '#336aff' : '#8392af'
      ctx.beginPath()
      ctx.arc(...coord(current), 6, 0, Math.PI * 2)
      ctx.fill()
    }
    this.get('span').textContent = `${current.reason} · ${Math.round(current.delay)} ms`
    this.get('time').textContent =
      `${(this.at / 1000).toFixed(2)} / ${(this.duration / 1000).toFixed(2)} s`
    this.get<HTMLInputElement>('input').value = String(this.at)
  }
  private download() {
    const a = document.createElement('a')
    const json = JSON.stringify({
      units: 'performance.now ms, canvas CSS px',
      samples: this.trace.samples,
      frames: this.trace.frames,
    })
    a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
    a.download = 'AirDraw-' + Date.now() + '.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
}
