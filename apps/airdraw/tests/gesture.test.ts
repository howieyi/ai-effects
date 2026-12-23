import { describe, expect, it } from 'vitest'
import { Gesture } from '../src/gesture'

function hand(gap: number, x = 0.3, aspect = 1, scale = 0.1) {
  const point = (dx: number, dy: number) => ({
    x: x + dx * scale,
    y: 0.4 + dy * scale * aspect,
    z: 0,
  })
  const points = Array.from({ length: 21 }, () => point(0, 0))
  points[0] = point(0, 2)
  points[5] = point(-0.5, 1)
  points[9] = point(0, 1)
  points[17] = point(0.5, 1)
  points[4] = point(0, gap)
  return points
}

describe('Gesture', () => {
  it.each([0.56, 1, 1.78])('handles pinch hysteresis at aspect %s', (aspect) => {
    const g = new Gesture('pinch')
    const frame = (gap: number, time: number) => g.update(hand(gap, 0.3, aspect), time, aspect)
    expect(frame(0.2, 0)).toEqual({ x: 0.7, y: 0.4, down: false, breakStroke: true })
    expect(frame(0.2, 30)?.down).toBe(true)
    expect(frame(0.24, 60)?.down).toBe(true)
    expect(frame(0.55, 90)?.down).toBe(false)
    expect(frame(0.4, 120)?.down).toBe(false)
  })

  it('rejects one-frame contacts, depth overlaps and curled fingers', () => {
    const g = new Gesture('pinch')
    const depth = hand(0)
    depth[4]!.z = 0.1
    const fist = hand(0)
    fist[4]!.y = fist[8]!.y = 0.56
    ;[hand(0), hand(0.8), depth, depth, fist, fist].forEach((points, i) => {
      expect(g.update(points, i * 33, 1)?.down).toBe(false)
    })
  })

  it('breaks on jumps, long stalls, tracking loss and invalid frames', () => {
    const g = new Gesture('pinch')
    g.update(hand(0), 0, 1)
    expect(g.update(hand(0), 33, 1)?.down).toBe(true)
    expect(g.update(hand(0, 0.8), 66, 1)).toMatchObject({ breakStroke: true, down: false })
    expect(g.update(hand(0, 0.8), 300, 1)?.breakStroke).toBe(true)
    for (const bad of [[], hand(NaN), hand(0, 0.3, 1, 0)]) {
      expect(g.update(bad, 333, 1)).toBeNull()
      expect(g.update(hand(0), 366, 1)).toMatchObject({ breakStroke: true, down: false })
    }
  })

  it('filters small jitter while following intentional movement', () => {
    const g = new Gesture('pinch')
    g.update(hand(0), 0, 1)
    g.update(hand(0), 33, 1)
    expect(g.update(hand(0, 0.302), 66, 1)!.x).toBeGreaterThan(0.699)
    expect(g.update(hand(0, 0.36), 99, 1)!.x).toBeCloseTo(0.64, 3)
  })
})

describe('release and free pointing', () => {
  it('lifts during opening and does not restart until a new pinch', () => {
    const g = new Gesture('pinch')
    const gaps = [0.09, 0.08, 0.08, 0.15, 0.17, 0.19, 0.21, 0.22, 0.12, 0.1]
    expect(gaps.map((gap, i) => g.update(hand(gap, 0.3 + i * 0.01), i * 33, 1)?.down)).toEqual([
      false,
      true,
      true,
      false,
      false,
      false,
      false,
      false,
      false,
      true,
    ])
  })
  it.each([0, Math.PI / 2, Math.PI])(
    'draws without thumb contact and lifts on V at rotation %s',
    (angle) => {
      const g = new Gesture()
      const frame = (i: number, middle: number, index = 0) => {
        const points = hand(i % 2 ? 0.8 : 0)
        points[6]!.y = 0.45
        points[8]!.y = 0.4 + index
        points[10]!.y = 0.45
        points[12]!.y = middle
        for (const p of points) {
          const x = p.x - 0.3,
            y = p.y - 0.4
          p.x = 0.5 + x * Math.cos(angle) - y * Math.sin(angle)
          p.y = 0.5 + x * Math.sin(angle) + y * Math.cos(angle)
        }
        return g.update(points, i * 33, 1)?.down
      }
      expect([
        frame(0, 0.4),
        frame(1, 0.53),
        frame(2, 0.53),
        frame(3, 0.53),
        frame(4, 0.44),
        frame(5, 0.4),
        frame(6, 0.53, 0.12),
        frame(7, 0.53, 0.12),
      ]).toEqual([false, false, true, true, false, false, false, false])
    },
  )
})

describe('fast stroke continuity', () => {
  function point(x: number, lift = false) {
    const points = hand(0.7, x)
    points[6]!.y = 0.45
    points[10]!.y = 0.45
    points[12]!.y = lift ? 0.4 : 0.53
    return points
  }

  it('preserves the confirmed starting point and rapid direction changes', () => {
    const g = new Gesture()
    expect(g.update(point(0.1), 0, 1)?.down).toBe(false)
    expect(g.update(point(0.29), 33, 1)).toMatchObject({ down: true, start: { x: 0.9, y: 0.4 } })
    for (const [i, x] of [0.49, 0.69, 0.89, 0.69, 0.49].entries()) {
      expect(g.update(point(x), 66 + i * 33, 1)).toMatchObject({ down: true, breakStroke: false })
    }
  })

  it('holds two empty frames without emitting ink, then resumes a fast sweep', () => {
    const g = new Gesture()
    g.update(point(0.15), 0, 1)
    g.update(point(0.28), 33, 1)
    for (const t of [66, 99]) {
      expect(g.update([], t, 1)).toBeNull()
      expect(g.waitingForHand).toBe(true)
    }
    expect(g.update(point(0.66), 132, 1)).toMatchObject({ down: true, breakStroke: false })
    expect(g.waitingForHand).toBe(false)
  })

  it('does not connect a new hand, a long gap, an explicit V or a pinch release', () => {
    for (const [x, t, up] of [
      [0.69, 99, false],
      [0.35, 160, false],
      [0.35, 99, true],
    ] as const) {
      const g = new Gesture()
      g.update(point(0.3), 0, 1)
      g.update(point(0.31), 33, 1)
      g.update([], 66, 1)
      expect(g.update(point(x, up), t, 1)?.down).toBe(false)
    }
    const g = new Gesture('pinch')
    g.update(hand(0.08), 0, 1)
    g.update(hand(0.08), 33, 1)
    g.update([], 66, 1)
    expect(g.update(hand(0.19), 99, 1)?.down).toBe(false)
  })

  it('expires repeated empty results from the last valid observation', () => {
    const g = new Gesture()
    g.update(point(0.3), 0, 1)
    g.update(point(0.31), 33, 1)
    for (const time of [66, 99, 132, 165]) g.update([], time, 1)
    expect(g.waitingForHand).toBe(false)
    expect(g.update(point(0.32), 175, 1)).toMatchObject({ breakStroke: true, down: false })
  })
})

it('recovers sudden acceleration from rest but rejects a palm scale change', () => {
  for (const scale of [0.1, 0.2]) {
    const g = new Gesture('pinch')
    g.update(hand(0.08), 0, 1)
    g.update(hand(0.08), 33, 1)
    g.update([], 66, 1)
    expect(g.update(hand(0.08, 0.51, 1, scale), 99, 1)?.down).toBe(scale === 0.1)
  }
})
