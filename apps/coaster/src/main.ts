import * as T from 'three'
import { frame, length as trackLength, sample, lap } from './track'
import { gallery } from './gallery'
import { steel } from './steel'
import { lake } from './lake'
import { destinations } from './destinations'
import { car } from './car'

const el = (id: string) => document.getElementById(id)!
const canvas = document.querySelector('canvas')!
const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(70, 1, 0.04, 4800)
const { clock, setDestination } = lake(scene, renderer)
const selector = el('place') as HTMLSelectElement
for (const place of destinations) selector.add(new Option(place.label, place.id))
const saved = new URL(location.href).searchParams.get('scene')
let chosen = destinations.find((p) => p.id === saved) ?? destinations[0]!
selector.value = chosen.id
setDestination(chosen)
steel(scene, trackLength, frame)
gallery(scene)
scene.traverse((obj) => {
  if (obj instanceof T.Mesh && obj.material instanceof T.MeshPhongMaterial) {
    obj.castShadow = obj.receiveShadow = true
  }
})
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFShadowMap
renderer.shadowMap.autoUpdate = false
renderer.shadowMap.needsUpdate = true
const seat = new T.Group()
seat.add(camera, car())
scene.add(seat)
function resize() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6, Math.sqrt(2400000 / innerWidth / innerHeight)))
  renderer.setSize(innerWidth, innerHeight, false)
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
}
resize()
window.addEventListener('resize', resize)

const sound = new Audio(import.meta.env.BASE_URL + 'rail.mp3')
sound.loop = true
sound.preservesPitch = false
sound.volume = 0.1
let muted = false,
  playing = false,
  time = 0,
  previous = 0,
  lastAction = 0
const seek = el('seek') as HTMLInputElement
seek.max = String(lap)
seek.step = 'any'
seek.oninput = () => {
  time = Number(seek.value)
  play(false)
}
let drag = false,
  yaw = 0,
  pitch = 0,
  x = 0,
  y = 0
const wake = () => {
  lastAction = performance.now()
  document.body.classList.remove('idle')
}
function play(active: boolean) {
  if (active && time >= lap) time = 0
  if (active && !playing) previous = performance.now()
  invalidate()
  playing = active
  wake()
  if (active && !muted) void sound.play().catch(() => {})
  else sound.pause()
  el('icon').setAttribute('d', active ? 'M6 4h3v16H6ZM15 4h3v16h-3Z' : 'M6 4 20 12 6 20Z')
  el('label').textContent = active ? '暂停' : time === 0 ? '开始乘坐' : time >= lap ? '再乘一次' : '继续乘坐'
}
el('play').onclick = () => play(!playing)
el('reset').onclick = () => {
  time = yaw = pitch = sound.currentTime = 0
  play(false)
}
el('sound').onclick = () => {
  muted = !muted
  el('waves').setAttribute('d', muted ? 'M16 9l6 6m0-6-6 6' : 'M16 8q4 4 0 8M19 5q7 7 0 14')
  play(playing)
}
el('full').onclick = () =>
  document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
if (!document.fullscreenEnabled) el('full').style.display = 'none'
function choose(id: string) {
  const next = destinations.find((p) => p.id === id)
  if (!next || next === chosen) return
  setDestination(next)
  chosen = next
  selector.value = id
  const url = new URL(location.href)
  url.searchParams.set('scene', id)
  history.replaceState(null, '', url)
  previous = performance.now()
  wake()
  invalidate()
}
selector.onchange = () => {
  choose(selector.value)
  selector.blur()
}
selector.onfocus = wake
selector.onblur = wake
document.addEventListener('keydown', (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.target === selector) return
  const place = destinations[Number(e.key) - 1]
  if (place && !e.repeat) choose(place.id)
  if (e.repeat) return
  if (e.code === 'Space' && e.target instanceof HTMLButtonElement) e.target.blur()
  const id = ({ Space: 'play', KeyR: 'reset', KeyM: 'sound', KeyF: 'full' } as Record<string, string>)[e.code]
  if (id) {
    e.preventDefault()
    el(id).click()
  }
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) play(false)
})
document.addEventListener('pointermove', wake)
canvas.onpointerdown = (e) => {
  drag = true
  wake()
  x = e.clientX
  y = e.clientY
  canvas.setPointerCapture(e.pointerId)
}
canvas.onpointermove = (e) => {
  if (!drag) return
  yaw = T.MathUtils.clamp(yaw + (e.clientX - x) * 0.004, -1.45, 1.45)
  pitch = T.MathUtils.clamp(pitch + (e.clientY - y) * 0.004, -0.72, 0.95)
  x = e.clientX
  y = e.clientY
}
canvas.onlostpointercapture = () => (drag = false)
function draw(now: number) {
  // Sampling an absolute trajectory needs no timestep cap. A slow frame
  // skips intermediate poses, never metres or seconds of travel.
  const dt = Math.max(0, (now - previous) * 0.001)
  previous = Math.max(previous, now)
  if (playing) {
    time = Math.min(lap, time + dt)
    if (time >= lap) play(false)
    if (!drag && document.activeElement !== selector && now - lastAction > 2000)
      document.body.classList.add('idle')
  }
  const { s, v } = sample(time)
  const { p, right, up, dir } = frame(s)
  const forward = frame(s + Math.min(6, 1 + v * 0.14)).dir
  const rate = Math.min(1, v / 43.2)
  seat.position.copy(p).addScaledVector(up, 1.32)
  seat.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(right, up, dir.negate()))
  if (!drag) {
    yaw *= Math.exp(-dt * 6)
    pitch *= Math.exp(-dt * 6)
  }
  const shake = rate * rate * (0.0019 * Math.sin(s * 2.9) + 0.0012 * Math.sin(s * 5))
  camera.position.y = shake * 2
  camera.rotation.set(
    pitch + forward.dot(up) * 0.43 - 0.035 + shake,
    yaw - forward.dot(right) * 0.44,
    shake * 0.4,
    'YXZ',
  )
  const fov = 68 + rate * 14
  camera.fov = fov
  camera.updateProjectionMatrix()
  clock.value = time * 0.44
  sound.volume = Math.min(1, rate * 12) * (0.14 + 0.77 * rate)
  const playback = 0.58 + 0.78 * rate
  if (Math.abs(sound.playbackRate - playback) > 0.008) sound.playbackRate = playback
  el('speed').textContent = String(playing || (time > 0 && time < lap) ? Math.round(v * 3.6) : 0)
  el('height').textContent = String(Math.round(p.y))
  seek.value = String(time)
  el('progress').style.width = (time / lap) * 100 + '%'
  renderer.render(scene, camera)
  if (playing || drag || Math.abs(yaw) + Math.abs(pitch) > 0.0001) requestAnimationFrame(draw)
  else pending = false
}
let pending = true
function invalidate() {
  if (!pending) {
    pending = true
    previous = performance.now()
    requestAnimationFrame(draw)
  }
}
for (const event of ['click', 'pointerdown', 'resize', 'input', 'keydown'])
  window.addEventListener(event, invalidate)
draw(performance.now())
el('loading').remove()
