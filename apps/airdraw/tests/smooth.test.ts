import { expect, it } from 'vitest'
import { smoothStroke } from '../src/smooth'

const line = Array.from({ length: 101 }, (_, i) => ({
  x: i * 3,
  y: 30 + Math.sin(i * 2.4) * 3 + Math.sin(i * 0.3) * 1.4,
}))

it('returns independent copies in raw mode, including dots and empty strokes', () => {
  expect(smoothStroke([], 0.65)).toEqual([])
  expect(smoothStroke([{ x: 1, y: 2 }], 1)).toEqual([{ x: 1, y: 2 }])
  const copy = smoothStroke(line, 0)
  expect(copy).toEqual(line)
  expect(copy[0]).not.toBe(line[0])
})

it('straightens a long trembling line with minimal endpoint shift', () => {
  const out = smoothStroke(line, 0.65)
  expect(out.length).toBeLessThan(8)
  expect(out[0]!.x).toBeLessThan(2)
  expect(out.at(-1)!.x).toBeGreaterThan(298)
  expect(Math.max(...out.map((p) => Math.abs(p.y - 30)))).toBeLessThan(2)
})

it('drops short spikes but preserves an intentional right angle', () => {
  const out = smoothStroke(
    [
      { x: 0, y: 0 },
      { x: 30, y: 0 },
      { x: 30, y: 9 },
      { x: 31, y: 0 },
      { x: 60, y: 0 },
      { x: 60, y: 60 },
    ],
    0.65,
  )
  expect(out.filter((p) => p.x < 60).every((p) => p.y === 0)).toBe(true)
  expect(out).toContainEqual({ x: 60, y: 0 })
  expect(out).toContainEqual({ x: 60, y: 7 })
})

it('keeps small closed loops legible', () => {
  const loop = Array.from({ length: 41 }, (_, i) => ({
    x: 12 * Math.cos((i * Math.PI) / 20),
    y: 12 * Math.sin((i * Math.PI) / 20),
  }))
  const out = smoothStroke(loop, 0.65)
  expect(out.length).toBeGreaterThan(5)
  expect(Math.min(...out.map((p) => p.x))).toBeLessThan(-8)
  expect(Math.max(...out.map((p) => p.y))).toBeGreaterThan(8)
})

it('does not flatten a sparse curve or duplicate a stationary sample', () => {
  const sparse = [
    { x: 0, y: 0 },
    { x: 30, y: 20 },
    { x: 60, y: 30 },
    { x: 90, y: 20 },
    { x: 120, y: 0 },
  ]
  expect(smoothStroke(sparse, 0.65)).toEqual(sparse)
  expect(smoothStroke(Array(100).fill(sparse[0]), 1)).toEqual([sparse[0]])
})
