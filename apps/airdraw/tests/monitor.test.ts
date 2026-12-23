import { describe, it, expect } from 'vitest'
import { Trace, lineType } from '../src/monitor'

const frame = (time: number, down = true) => ({
  time,
  down,
  point: { x: 12, y: 6 },
  width: 80,
  height: 40,
  delay: 25,
  reason: '测试',
  breakStroke: false,
})

describe('monitor', () => {
  it('counts camera samples and delivered results separately on a trailing one-second window', () => {
    const trace = new Trace()
    for (const t of [0, 100, 130, 140]) trace.sample(t)
    trace.push(frame(0))
    trace.push(frame(100))
    trace.push({ ...frame(140), point: undefined, reason: '缺失', delay: 35 })
    expect(trace.stats(1025)).toEqual({ samples: 3, count: 2, delay: 30, loss: 50, reason: '缺失' })
    expect(trace.stats(1300)).toMatchObject({ samples: 0, count: 0, loss: null, delay: null })
  })
  it('retains only 20 seconds and counts raw-only detections', () => {
    const trace = new Trace()
    trace.sample(1)
    trace.push(frame(1))
    trace.sample(20001)
    expect(trace.frames).toHaveLength(0)
    expect(trace.samples).toEqual([20001])
    trace.push({ ...frame(20001), point: undefined, raw: { x: 100, y: 6 } })
    expect(trace.stats(20100).loss).toBe(0)
  })
  it('distinguishes hover, pen-down and gaps without joining separate strokes', () => {
    expect(lineType(frame(1), frame(50))).toBe('ink')
    expect(lineType(frame(1, false), frame(50))).toBe('hover')
    expect(lineType(frame(1), frame(50, false))).toBe('hover')
    expect(lineType(frame(1), frame(202))).toBe('gap')
    expect(lineType(frame(1), { ...frame(50), breakStroke: true })).toBe('gap')
    expect(lineType({ ...frame(1), point: undefined }, frame(50))).toBe('gap')
  })
})
