import { it, expect } from 'vitest'
import { PenControl } from '../src/pen-control'
import { Gesture } from '../src/gesture'

it('debounces only contact and bridges brief missing left frames, never an open palm', () => {
  const control = new PenControl()
  const sequence = [
    'fist',
    'open',
    'fist',
    'fist',
    'missing',
    'fist',
    'open',
    'fist',
    'fist',
    'missing',
    'missing',
    'missing',
    'missing',
  ] as const
  expect(sequence.map((pose, i) => control.update(pose, i * 33, false).down)).toEqual([
    false,
    false,
    false,
    true,
    true,
    true,
    false,
    false,
    true,
    true,
    true,
    true,
    false,
  ])
})

it('space overrides a fist, releases immediately and rejects late frames until a new gesture', () => {
  const control = new PenControl()
  control.space(true, 10)
  expect(control.update('missing', 9, false).down).toBe(false)
  expect(control.update('open', 30, false).down).toBe(true)
  expect(control.update('fist', 60, false).down).toBe(true)
  control.space(false, 80)
  for (const t of [70, 100, 130]) expect(control.update('fist', t, false).down).toBe(false)
  control.update('open', 160, false)
  control.update('fist', 190, false)
  expect(control.update('fist', 220, false).down).toBe(true)
})

it('space-only ignores left pose and resets on focus loss', () => {
  const control = new PenControl()
  for (const t of [10, 40]) expect(control.update('fist', t, true).down).toBe(false)
  control.space(true, 50)
  expect(control.update('missing', 70, true).down).toBe(true)
  control.reset(80)
  expect(control.update('missing', 100, true).down).toBe(false)
})

it('right middle finger changes do not interrupt a commanded stroke, including release during recovery', () => {
  const g = new Gesture('dual')
  const pts = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.4, z: 0 }))
  pts[0]!.y = 0.6
  pts[9]!.y = 0.5
  pts[5]!.x = 0.45
  pts[17]!.x = 0.55
  for (let i = 0; i < 60; i++) {
    pts[12]!.y = i % 2 ? 0.44 : 0.55
    pts[8]!.x = 0.23 + i * 0.008
    expect(g.update(pts, i * 33, 1, false, true)).toMatchObject({
      down: true,
      breakStroke: i === 0,
    })
  }
  g.update([], 1980, 1, false, true)
  expect(g.waitingForHand).toBe(true)
  g.update([], 2013, 1, false, false)
  expect(g.waitingForHand).toBe(false)
  expect(g.update(pts, 2046, 1, false, false)?.down).toBe(false)
})
