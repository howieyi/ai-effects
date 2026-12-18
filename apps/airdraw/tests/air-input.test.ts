import { expect, it, vi } from 'vitest'
import { AirInput } from '../src/air-input'
import { Motion } from '../src/motion'

function setup() {
  const video = {} as HTMLVideoElement
  const motion = new Motion()
  vi.spyOn(motion, 'observe').mockImplementation(() => {})
  const predict = vi.spyOn(motion, 'predict').mockReturnValue(null)
  const input = new AirInput('point', motion)
  function frame(t: number, x: number, middle = 0.53, index = 0.4) {
    const pts = Array.from({ length: 21 }, () => ({ x, y: 0.4, z: 0 }))
    pts[0]!.y = 0.6
    pts[5]!.x = x - 0.05
    pts[17]!.x = x + 0.05
    pts[9]!.y = 0.5
    pts[6]!.y = pts[10]!.y = 0.45
    pts[8]!.y = index
    pts[12]!.y = middle
    return input.update(video, pts, t, 1)
  }
  function miss(t: number, x: number, y: number) {
    predict.mockReturnValueOnce({ x, y })
    return input.update(video, [], t, 1)
  }
  frame(0, 0.24)
  expect(frame(33, 0.3)?.down).toBe(true)
  return { frame, miss, input, predict, video }
}

it('retains video-confirmed turns through an extended gap, never drawing before confirmation', () => {
  const { frame, miss } = setup()
  expect(miss(66, 0.4, 0.35)).toBeNull()
  expect(miss(99, 0.5, 0.31)).toBeNull()
  expect(miss(132, 0.6, 0.32)).toBeNull()
  expect(miss(165, 0.7, 0.38)).toBeNull()
  const result = frame(198, 0.8)
  expect(result).toMatchObject({ down: true, breakStroke: false })
  expect(result?.bridge.map((p) => p.y)).toEqual([0.35, 0.31, 0.32, 0.38])
  expect(frame(231, 0.82)?.bridge).toEqual([])
})
it('discards motion samples on V, mismatched position, timeout and reset', () => {
  for (const reason of ['V', 'jump', 'expired', 'reset']) {
    const { frame, miss, input } = setup()
    miss(66, 0.35, 0.35)
    miss(99, 0.4, 0.32)
    if (reason === 'reset') input.reset()
    const result = frame(
      reason === 'expired' ? 250 : 132,
      reason === 'jump' ? 0.92 : 0.46,
      reason === 'V' ? 0.4 : 0.53,
    )
    expect(result?.bridge).toEqual([])
    expect(result?.down).toBe(false)
  }
})
it('holds without painting during a briefly foreshortened index, then resumes', () => {
  const { frame } = setup()
  expect(frame(66, 0.36, 0.53, 0.44)).toBeNull()
  expect(frame(99, 0.42)).toMatchObject({ down: true, breakStroke: false })
  expect(frame(132, 0.45, 0.4, 0.44)?.down).toBe(false)
})

it('previews between inferences but only commits intermediate samples after confirmation', () => {
  const { frame, input, predict, video } = setup()
  predict.mockReturnValueOnce({ x: 0.375, y: 0.38 }).mockReturnValueOnce({ x: 0.51, y: 0.41 })
  input.sample(video, 49, 1)
  input.sample(video, 82, 1)
  expect(input.provisional).toHaveLength(2)
  expect(frame(66, 0.45)?.bridge).toEqual([{ x: 0.625, y: 0.38 }])
  expect(input.provisional).toHaveLength(1)
  expect(frame(99, 0.6, 0.4)?.bridge).toEqual([])
  expect(input.provisional).toHaveLength(0)
})

it('keeps fast full-hand swipes continuous and lifts immediately on V', () => {
  const { frame } = setup()
  for (const [i, x] of [0.58, 0.86, 0.58, 0.3].entries()) {
    expect(frame(66 + i * 33, x)).toMatchObject({ down: true, breakStroke: false })
  }
  expect(frame(198, 0.58, 0.4)?.down).toBe(false)
})
