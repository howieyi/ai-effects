import { expect, it } from 'vitest'
import { HandRouter, leftPose, readHands, type Hand } from '../src/hands'

function hand(side: Hand['side'], x: number, extended = 0): Hand {
  const points = Array.from({ length: 21 }, () => ({ x, y: 0.6, z: 0 }))
  for (const [i, base] of [5, 9, 13, 17].entries()) {
    const offset = x + 0.04 * (i - 1)
    points[base] = { x: offset, y: 0.48, z: 0 }
    points[base + 1] = { x: offset, y: 0.43, z: 0 }
    points[base + 3] = { x: offset, y: i < extended ? 0.34 : 0.51, z: 0 }
  }
  return { points, side, score: 0.96 }
}

it('recognizes a fist and open palm without treating a pointing finger or V sign as a fist', () => {
  const poses = [0, 1, 2, 4].map((n) => leftPose(hand('left', 0.6, n).points, 4 / 3))
  expect(poses).toEqual(['fist', 'neutral', 'neutral', 'open'])
  expect(leftPose([], 1)).toBe('missing')
})

it('inverts the labels for raw camera pixels and follows the right hand independent of order or screen half', () => {
  const router = new HandRouter()
  const left = hand('left', 0.3)
  const right = hand('right', 0.8)
  const hands = readHands({
    landmarks: [left.points, right.points],
    handedness: [[{ categoryName: 'Right', score: 0.97 }], [{ categoryName: 'Left', score: 0.95 }]],
  })
  expect(router.update(hands, 0, 1)).toEqual({
    points: right.points,
    state: { right: true, left: 'fist', single: right.points },
  })
  expect(router.update(hands.reverse(), 30, 1).points).toBe(right.points)
  const crossed = hand('right', 0.15)
  expect(router.update([left, crossed], 60, 1).points).toBe(crossed.points)
  expect(router.update([left], 90, 1)).toEqual({
    points: [],
    state: { right: false, left: 'fist', single: left.points },
  })
})

it('resolves brief weak labels near a previously known hand without guessing missing sides', () => {
  const router = new HandRouter()
  const left = hand('left', 0.2)
  const right = hand('right', 0.7)
  router.update([left, right], 0, 1)
  const uncertain = { ...hand('left', 0.68), score: 0.6 }
  expect(router.update([uncertain, left], 40, 1).points).toBe(uncertain.points)
  expect(router.update([uncertain, left], 300, 1).points).toEqual([])
})
