import { expect, it } from 'vitest'
import { Swipe } from '../src/swipe'
function palm(x: number) {
  const p = Array.from({ length: 21 }, () => ({ x, y: 0.5 }))
  p[0]!.y = 0.7
  for (const i of [8, 12, 16, 20]) p[i]!.y = 0.3
  return p
}
it('steps once per mirrored swipe, rearms after release and ignores vertical motion', () => {
  const s = new Swipe()
  expect(s.update(palm(0.2), 0, 1)).toBe(0)
  expect(s.update(palm(0.44), 100, 1)).toBe(1)
  expect(s.update(palm(0.2), 230, 1)).toBe(0)
  expect(s.update([], 600, 1)).toBe(0)
  expect(s.update(palm(0.8), 650, 1)).toBe(0)
  expect(s.update(palm(0.5), 790, 1)).toBe(-1)
  s.reset()
  s.update(palm(0.2), 0, 1)
  expect(
    s.update(
      palm(0.5).map((p) => ({ ...p, y: p.y + 0.3 })),
      200,
      1,
    ),
  ).toBe(0)
})
