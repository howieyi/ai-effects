import { expect, it } from 'vitest'
import { Shutter } from '../src/shutter'
import { pairHeart } from '../src/pair-heart'

function half(side: number, aspect = 1, angle = 0, scale = 0.09) {
  const p = (x: number, y: number) => ({
    x: 0.5 + scale * (side * x * Math.cos(angle) - y * Math.sin(angle)),
    y: 0.5 + scale * aspect * (side * x * Math.sin(angle) + y * Math.cos(angle)),
    z: 0,
  })
  const hand = Array.from({ length: 21 }, () => p(0.9, 0.1))
  hand[0] = p(1.45, 0.68)
  hand[2] = p(0.7, 0.35)
  hand[4] = p(0.04, 0.58)
  hand[5] = p(0.82, -0.3)
  hand[6] = p(0.57, -0.63)
  hand[7] = p(0.29, -0.62)
  hand[8] = p(0.06, -0.41)
  hand[9] = p(1.06, -0.33)
  hand[17] = p(1.55, -0.18)
  return hand
}

it.each([
  [1, 0, 0.05],
  [16 / 9, Math.PI / 2, 0.12],
  [0.56, -2, 0.18],
])('accepts curved hearts with either hand ordering at aspect %s', (aspect, angle, scale) => {
  const a = half(-1, aspect, angle, scale)
  const b = half(1, aspect, angle, scale)
  expect(pairHeart(a, b, aspect)).toBe(true)
  expect(pairHeart(b, a, aspect)).toBe(true)
})

it('requires both contacts and a distinct opening', () => {
  for (const i of [4, 8]) {
    const b = half(1)
    b[i]!.x += 0.02
    expect(pairHeart(half(-1), b, 1)).toBe(true)
    b[i]!.x += 0.05
    expect(pairHeart(half(-1), b, 1)).toBe(false)
  }
  const a = half(-1)
  const b = half(1)
  for (const h of [a, b]) h[4] = h[8]!
  expect(pairHeart(a, b, 1)).toBe(false)
})

it('rejects overlapping palms, crossed wrists, straight fingers and malformed inputs', () => {
  const a = half(-1)
  expect(pairHeart(a, a, 1)).toBe(false)
  const crossed = half(1)
  crossed[0] = a[0]!
  expect(pairHeart(a, crossed, 1)).toBe(false)
  const flat = half(1)
  flat[6]!.y = flat[7]!.y = flat[8]!.y
  expect(pairHeart(a, flat, 1)).toBe(false)
  expect(pairHeart(a, [], 1)).toBe(false)
  expect(pairHeart(a, half(1), NaN)).toBe(false)
  a[4]!.x = Infinity
  expect(pairHeart(a, half(1), 1)).toBe(false)
})

it('counts a two-hand heart once despite detection order changes', () => {
  const shutter = new Shutter()
  for (let i = 0; i < 24; i++) {
    const side = i % 2 ? 1 : -1
    const result = shutter.update(half(side), i * 50, 1, half(-side))
    expect(shutter.pose).toBe('pair')
    expect(result.fire).toBe(i === 9)
  }
})
