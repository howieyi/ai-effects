import './style.css'
import { setupStudio } from './studio'
import {
  Camera,
  createIcons,
  Undo2,
  Redo2,
  Trash2,
  Download,
  Pencil,
  Eraser,
  Video,
  MousePointer2,
  Minimize2,
  ScanFace,
  CircleHelp,
  X,
} from 'lucide'
import { AirInput } from './air-input'
import { Tracker } from './tracker'
import { Paper } from './paper'

createIcons({
  icons: {
    Camera,
    Undo2,
    Redo2,
    Trash2,
    Download,
    Pencil,
    Eraser,
    Video,
    MousePointer2,
    Minimize2,
    ScanFace,
    CircleHelp,
    X,
  },
})
const $ = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!
const canvas = $<HTMLCanvasElement>('#paper')
const paper = new Paper(canvas)
const video = $('video') as HTMLVideoElement
const dialog = $<HTMLDialogElement>('dialog')
let gesture = new AirInput()
const switcher = $('#gestureMode')
const pointing = () => gesture.mode === 'point'
switcher.onclick = (event) => {
  if (!(event.target instanceof HTMLButtonElement)) return
  if (event.target.dataset.mode === gesture.mode) return
  resetHand()
  gesture = new AirInput(pointing() ? 'pinch' : 'point')
  for (const button of switcher.querySelectorAll('button'))
    button.setAttribute('aria-pressed', String(button === event.target))
  $('#intro p').textContent = pointing()
    ? '伸出食指画画，比个 V 抬笔'
    : '拇指和食指捏合绘制，松开抬笔'
  if (mode === 'on' && !paused)
    setStatus(pointing() ? '伸出食指画画 · 比 V 抬笔' : '捏合绘制 · 松开抬笔')
  event.target.blur()
}
const stability = $<HTMLSelectElement>('#stability')
stability.onchange = () => {
  resetHand()
  stability.blur()
}
const cursor = $('#cursor')
const status = $('#status')
const camera = $('#camera')
const preview = $('aside')
const zoom = $('#expand')
const pause = $('#pause')
const bounds = $('#bounds')
let mode: 'off' | 'loading' | 'on' = 'off'
let paused = false
let pointer: number | null = null
let airDrawing = false
let erasing = false
let color = '#336aff'
let penWidth = 6,
  rubberWidth = 32
const size = () => (erasing ? rubberWidth : penWidth)
let timer: number
function notify(message: string) {
  clearTimeout(timer)
  $('#toast').textContent = message
  $('#toast').hidden = false
  timer = window.setTimeout(() => ($('#toast').hidden = true), 4500)
}

function sync() {
  const compact = paper.hasInk || mode !== 'off'
  $('main').classList.toggle('compact', compact)
  $('#intro').hidden = compact
  $<HTMLButtonElement>('#undo').disabled = !paper.canUndo
  $<HTMLButtonElement>('#redo').disabled = !paper.canRedo
  $<HTMLButtonElement>('#clear').disabled = !paper.hasInk
}
function lift() {
  paper.lift()
  airDrawing = false
}
function draw(x: number, y: number) {
  paper.draw({ x, y }, erasing ? '' : color, size())
}
function updateBounds() {
  const aspect = video.videoWidth / video.videoHeight
  const w = canvas.clientWidth,
    h = canvas.clientHeight
  const scale = Math.max(w / aspect, h) / 0.8
  bounds.style.width = (100 * w) / (aspect * scale) + '%'
  bounds.style.height = (100 * h) / scale + '%'
}
video.onresize = updateBounds
new ResizeObserver(() => {
  lift()
  paper.resize()
  if (video.videoWidth) updateBounds()
}).observe(canvas)

const range = $<HTMLInputElement>('#widths input')
function showTool() {
  lift()
  $('#pen').setAttribute('aria-pressed', String(!erasing))
  $('#eraser').setAttribute('aria-pressed', String(erasing))
  range.value = String(size())
  $('output').textContent = size() + ' px'
  $('#size b').style.width = Math.min(28, Math.max(size(), 5)) + 'px'
  for (const b of document.querySelectorAll<HTMLElement>('[data-color]')) {
    b.setAttribute('aria-pressed', String(!erasing && b.dataset.color === color))
  }
  cursor.style.setProperty('--ink', erasing ? '#77819b' : color)
  cursor.style.width = size() + 'px'
}
range.oninput = () => {
  if (erasing) rubberWidth = +range.value
  else penWidth = +range.value
  showTool()
}
$('#widths').addEventListener('toggle', () => {
  const r = $('#size').getBoundingClientRect()
  const pop = $('#widths')
  pop.style.left = Math.min(innerWidth - 220, r.right + 12) + 'px'
  pop.style.top = Math.min(innerHeight - 150, r.top - 12) + 'px'
})
$('#pen').onclick = () => {
  erasing = false
  showTool()
}
$('#eraser').onclick = () => {
  erasing = true
  showTool()
}
function select(newColor: string) {
  color = newColor
  $('#pen').click()
}
const colors = ['#192642', '#336aff', '#ff5967', '#ffb51b', '#1abd91', '#9560ed']
colors.forEach((value, i) => {
  const b = document.createElement('button')
  b.dataset.color = value
  b.style.background = value
  b.title = ['墨黑', '海蓝', '珊瑚红', '阳光黄', '薄荷绿', '葡萄紫'][i]!
  b.setAttribute('aria-label', b.title)
  b.onclick = () => select(value)
  $('#colors').append(b)
})
const custom = $<HTMLInputElement>('#custom')
custom.oninput = () => {
  custom.parentElement!.dataset.color = custom.value
  custom.parentElement!.style.setProperty('--custom', custom.value)
  select(custom.value)
}
showTool()
for (const action of ['undo', 'redo', 'clear'] as const) {
  $('#' + action).onclick = () => {
    lift()
    paper.edit(action)
    sync()
    if (action === 'clear') notify('画板已清空，可撤销恢复')
  }
}
$('#save').onclick = () => (paper.hasInk ? paper.save() : notify('先画一笔，再保存作品吧'))
$('#help').onclick = () => {
  resetHand()
  dialog.showModal()
}

function pointerDraw(e: PointerEvent) {
  const r = canvas.getBoundingClientRect()
  const samples = e.getCoalescedEvents?.()
  for (const p of samples?.length ? samples : [e]) {
    draw(p.clientX - r.left, p.clientY - r.top)
  }
}
canvas.onpointerdown = (e) => {
  if (pointer !== null || e.button !== 0 || (erasing && !paper.hasInk)) return
  resetHand()
  pointer = e.pointerId
  canvas.setPointerCapture(pointer)
  pointerDraw(e)
  sync()
}
canvas.onpointermove = (e) => {
  if (pointer === e.pointerId) pointerDraw(e)
}
canvas.onlostpointercapture = (e) => {
  if (pointer === e.pointerId) {
    pointer = null
    lift()
  }
}

function resetHand() {
  if (airDrawing) lift()
  gesture.reset()
  cursor.hidden = $('#target').hidden = true
}
document.addEventListener('visibilitychange', resetHand)
function setStatus(message: string) {
  if (status.textContent !== message) status.textContent = message
}
type Point = { x: number; y: number }
function projection() {
  const aspect = video.videoWidth / video.videoHeight
  const w = canvas.clientWidth,
    h = canvas.clientHeight
  const scale = Math.max(w / aspect, h) / 0.8
  const project = (p: { x: number; y: number }) => ({
    x: w / 2 + (p.x - 0.5) * scale * aspect,
    y: h / 2 + (p.y - 0.5) * scale,
  })
  const inside = (p: { x: number; y: number }) => p.x >= 0 && p.x <= w && p.y >= 0 && p.y <= h

  return { project, inside, aspect }
}
function showPosition(position: Point) {
  const { project, inside } = projection()
  const p = project(position)
  cursor.hidden = !inside(p)
  $('#target').hidden = false
  cursor.style.left = p.x + 'px'
  cursor.style.top = p.y + 'px'
  $('#target').style.left = position.x * 100 + '%'
  $('#target').style.top = position.y * 100 + '%'
}
function previewMotion() {
  if (!airDrawing) return
  const points = gesture.provisional
  const last = points.at(-1)
  if (!last) return
  const { project, inside } = projection()
  const samples = points.map(project)
  if (!samples.every(inside)) {
    paper.preview([])
    return
  }
  showPosition(last)
  paper.preview(samples)
}
const tracker = new Tracker(
  video,
  (points, time, frame) => {
    if (mode !== 'on' || paused || pointer !== null || dialog.open) return
    const { project, inside, aspect } = projection()
    const hand = gesture.update(frame ?? video, points, time, aspect)
    if (hand) showPosition(hand)
    if (!hand) {
      if (airDrawing && gesture.waitingForHand) return previewMotion()
      resetHand()
      setStatus('请将一只手放入画面')
      return
    }
    if (hand.breakStroke || !hand.down) lift()
    const { x, y } = project(hand)
    if (!inside({ x, y })) {
      lift()
      cursor.hidden = true
      setStatus('指尖请移回白框内')
      if (!zoom.hidden) setStatus('指尖请移向镜头中央')
      return
    }
    cursor.classList.toggle('down', hand.down)
    const hint = pointing() ? '伸出食指画画 · 比 V 抬笔' : '捏合绘制 · 松开抬笔'
    setStatus(
      hand.down
        ? (erasing ? '擦除中' : '绘制中') + (pointing() ? ' · 比 V 抬笔' : ' · 松开抬笔')
        : hint,
    )
    if (hand.down && (!erasing || paper.hasInk)) {
      const samples = airDrawing ? hand.bridge.map(project) : []
      if (!samples.every(inside)) {
        lift()
        samples.length = 0
      }
      if (!airDrawing && hand.start && inside(project(hand.start)))
        samples.push(project(hand.start))
      samples.push({ x, y })
      paper.drawSamples(samples, erasing ? '' : color, size(), Number(stability.value))
      if (!airDrawing) sync()
      airDrawing = true
      previewMotion()
    }
  },
  stopCamera,
  (time) => {
    if (!airDrawing || mode !== 'on' || paused || erasing || dialog.open || pointer !== null) return
    gesture.sample(video, time, video.videoWidth / video.videoHeight)
    previewMotion()
  },
)

function stopCamera(error?: string) {
  tracker.stop()
  resetHand()
  paused = false
  pause.hidden = true
  mode = 'off'
  preview.hidden = zoom.hidden = true
  $('#camera span').textContent = '开启摄像头'
  setStatus('摄像头未开启')
  status.classList.remove('live')
  sync()
  if (error) notify(error)
}
camera.onclick = async () => {
  if (mode !== 'off') return stopCamera()
  $('#toast').hidden = true
  mode = 'loading'
  sync()
  setStatus('正在启动摄像头与手势识别…')
  $('#camera span').textContent = '取消开启'
  try {
    await tracker.start()
    mode = 'on'
    camera.blur()
    pause.hidden = false
    pause.textContent = '暂停手势'
    updateBounds()
    preview.hidden = false
    $('#camera span').textContent = '关闭摄像头'
    status.classList.add('live')
    setStatus('请将一只手放入画面')
  } catch (e) {
    if (e instanceof Error && e.name === 'AbortError') return
    stopCamera(e instanceof Error ? e.message : '摄像头启动失败')
  }
}
$('#collapse').onclick = () => {
  preview.hidden = true
  zoom.hidden = false
}
zoom.onclick = () => {
  preview.hidden = false
  zoom.hidden = true
}

pause.onclick = () => {
  paused = !paused
  resetHand()
  pause.textContent = paused ? '继续手势' : '暂停手势'
  status.classList.toggle('live', !paused)
  setStatus(paused ? '手势已暂停' : '请将一只手放入画面')
}
const studio = setupStudio()
$('#openStudio').onclick = () => {
  stopCamera()
  studio.open()
}
function applyRoute() {
  if (location.hash === '#photo' && !studio.active) $('#openStudio').click()
  else if (location.hash !== '#photo' && studio.active) $('#backDraw').click()
}
window.addEventListener('hashchange', applyRoute)
applyRoute()
window.onkeydown = (e) => {
  if (studio.active) return
  if (dialog.open || e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement)
    return
  const key = e.key.toLowerCase()
  if (e.metaKey || e.ctrlKey) {
    if (key === 'z' || key === 'y') {
      e.preventDefault()
      $(key === 'y' || e.shiftKey ? '#redo' : '#undo').click()
    }
    return
  }
  if (key === 'b') $('#pen').click()
  if (key === 'e') $('#eraser').click()
  if (key === ' ' && mode === 'on') {
    e.preventDefault()
    if (!e.repeat) pause.click()
  }
}
