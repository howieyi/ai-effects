import { expect, it } from 'vitest'
import { Shutter } from '../src/shutter'

function hand(angle = 0, scale = 0.11, aspect = 1, mirror = 1) {
  const point = (x: number, y: number) => ({
    x: 0.5 + mirror * scale * (x * Math.cos(angle) - y * Math.sin(angle)),
    y: 0.5 + aspect * scale * (x * Math.sin(angle) + y * Math.cos(angle)),
    z: 0,
  })
  const p = Array.from({ length: 21 }, () => point(0, 0))
  p[0] = point(0, 1)
  p[2] = point(-0.55, 0.55)
  p[4] = point(-1.13, 0.28)
  for (const [i, x] of [-0.46, -0.16, 0.16, 0.46].entries()) {
    const base = 5 + i * 4
    p[base] = point(x, 0)
    p[base + 1] = point(x, -0.3)
    p[base + 3] = point(x, 0.15)
  }
  p[18] = point(0.65, -0.19)
  p[20] = point(0.91, -0.53)
  return p
}

it.each([
  [0, 0.05, 1, 1],
  [Math.PI / 2, 0.11, 1.78, -1],
  [Math.PI, 0.18, 0.56, 1],
])('fires once after holding a rotated shaka (%s radians)', (angle, scale, aspect, mirror) => {
  const s = new Shutter()
  const pose = hand(angle, scale, aspect, mirror)
  const results = Array.from({ length: 40 }, (_, i) => s.update(pose, i * 50, aspect))
  expect(results[6]?.progress).toBeCloseTo(300 / 450)
  expect(results[9]).toEqual({ fire: true, locked: true, progress: 1 })
  expect(results.filter((r) => r.fire)).toHaveLength(1)
})

it('rejects folded outer fingers, extended inner fingers and invalid landmarks', () => {
  for (const id of [4, 8, 12, 16, 20, 0]) {
    const pose = hand()
    if (id === 0) pose[0]!.z = NaN
    else if (id === 4) pose[4] = pose[2]!
    else if (id === 20) pose[20] = pose[17]!
    else pose[id]!.y = 0.39
    const s = new Shutter()
    for (let t = 0; t <= 900; t += 50) expect(s.update(pose, t, 1).progress).toBe(0)
  }
})

it('tolerates a missed frame without counting it or repeating a photo', () => {
  const s = new Shutter()
  const frame = (t: number, p = hand()) => s.update(p, t, 1)
  for (let t = 0; t <= 300; t += 50) frame(t)
  expect(frame(350, []).progress).toBeCloseTo(300 / 450)
  expect(frame(400).progress).toBeCloseTo(300 / 450)
  frame(500)
  expect(frame(550).fire).toBe(true)
  frame(600, [])
  expect(frame(650).locked).toBe(true)
  expect(frame(1500).locked).toBe(true)
  for (let t = 1550; t < 1800; t += 50) expect(frame(t, []).locked).toBe(true)
  expect(frame(1800, []).locked).toBe(false)
  for (let t = 1850; t < 2300; t += 50) expect(frame(t).fire).toBe(false)
  expect(frame(2300).fire).toBe(true)
  s.reset()
  expect(frame(2350)).toEqual({ fire: false, locked: false, progress: 0 })
})

it('drops incomplete holds after loss, time jumps and invalid timestamps', () => {
  for (const gap of [1000, 0, NaN]) {
    const s = new Shutter()
    for (let t = 0; t <= 400; t += 50) s.update(hand(), t, 1)
    expect(s.update(hand(), gap, 1).progress).toBe(0)
    s.update(hand(), gap + 100, 1)
    s.update([], gap + 150, 1)
    expect(s.update([], gap + 260, 1).progress).toBe(0)
  }
})

function photoPose(kind: 'heart' | 'ok' | 'peace' | 'palm' | 'fist') {
  const p = hand()
  function set(i: number, x: number, y: number) {
    p[i] = { x: 0.5 + 0.11 * x, y: 0.5 + 0.11 * y, z: 0 }
  }
  set(4, -0.2, 0.2)
  set(18, 0.46, -0.3)
  set(20, 0.46, 0.15)
  if (kind === 'peace' || kind === 'palm') {
    set(8, -0.68, -0.95)
    set(12, -0.06, -1.04)
  }
  if (kind === 'ok' || kind === 'heart') {
    set(3, -0.73, 0.12)
    set(4, -0.54, -0.46)
    set(8, -0.57, -0.51)
  }
  if (kind === 'palm' || kind === 'ok') {
    set(12, -0.12, -1.01)
    set(16, 0.26, -0.92)
    set(20, 0.63, -0.78)
  }
  return p
}

it.each(['peace', 'ok', 'heart'] as const)(
  'recognizes %s from either hand, including swapped detection order',
  (kind) => {
    const s = new Shutter()
    const pose = photoPose(kind).map((p) => ({ x: 1 - p.y, y: 0.5 + (p.x - 0.5) * 1.7, z: 0 }))
    const empty = photoPose('fist')
    for (let i = 0; i < 20; i++) {
      const result = s.update(i % 2 ? pose : empty, i * 50, 1.7, i % 2 ? empty : pose)
      expect(s.pose).toBe(kind)
      expect(result.fire).toBe(i === 9)
    }
  },
)
it('does not accumulate across gestures or shoot again when changing pose without release', () => {
  const s = new Shutter()
  for (let t = 0; t <= 400; t += 50) s.update(photoPose('heart'), t, 1)
  expect(s.update(photoPose('peace'), 450, 1).progress).toBe(0)
  for (let t = 500; t <= 900; t += 50)
    expect(s.update(photoPose('peace'), t, 1).fire).toBe(t === 900)
  for (let t = 950; t <= 1600; t += 50) expect(s.update(photoPose('ok'), t, 1).fire).toBe(false)
  for (let t = 1650; t <= 1900; t += 50) s.update(photoPose('palm'), t, 1)
  for (let t = 1950; t <= 2400; t += 50)
    expect(s.update(photoPose('ok'), t, 1).fire).toBe(t === 2400)
})
it('ignores a fist, open palm, closed V and a pinch against the palm', () => {
  const narrow = photoPose('peace')
  narrow[8]!.x = narrow[12]!.x
  const pinch = photoPose('heart')
  pinch[8]!.y = pinch[4]!.y = 0.51
  for (const p of [photoPose('palm'), photoPose('fist'), narrow, pinch]) {
    const s = new Shutter()
    for (let t = 0; t <= 800; t += 50) expect(s.update(p, t, 1).progress).toBe(0)
  }
})
