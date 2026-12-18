import type { Landmark } from './detector'

export type HandState = {
  left: 'fist' | 'open' | 'neutral' | 'missing'
  right: boolean
  single?: Landmark[]
}
export type Hand = { points: Landmark[]; side: 'left' | 'right'; score: number }

export function leftPose(points: Landmark[], aspect: number): HandState['left'] {
  if (points.length !== 21 || !(aspect > 0)) return 'missing'
  const distance = (i: number, j: number) => {
    const a = points[i]!
    const b = points[j]!
    return Math.hypot(a.x - b.x, (a.y - b.y) / aspect, (a.z - b.z) * 0.65)
  }
  const palm = Math.max(distance(5, 17), distance(0, 9) * 0.9)
  if (palm < 0.025) return 'neutral'
  let folded = 0
  let extended = 0
  // Ignore thumb placement. Compare fingertip reach against the knuckle and
  // middle joint to avoid treating a pointing finger or peace sign as a fist.
  for (const base of [5, 9, 13, 17]) {
    const reach = distance(base, base + 3) / palm
    const extension = (distance(0, base + 3) - distance(0, base + 1)) / palm
    if (extension < 0.04 && reach < 0.7) folded++
    if (extension > 0.13 && reach > 0.48) extended++
  }
  if (extended >= 3) return 'open'
  if (folded >= 3 && !extended) return 'fist'
  return 'neutral'
}

// MediaPipe assumes selfie (mirrored) pixels. Only the CSS preview is
// mirrored here. Reverse the labels once, before temporal association.
export function readHands(result: {
  landmarks: Landmark[][]
  handedness: { categoryName: string; score: number }[][]
}): Hand[] {
  return result.landmarks.map((points, i) => {
    const label = result.handedness[i]?.[0]
    return {
      points,
      side: label?.categoryName === 'Left' ? 'right' : 'left',
      score: label?.score ?? 0,
    }
  })
}

export class HandRouter {
  private previous: Partial<Record<Hand['side'], Landmark>> = {}
  private lastTime = -Infinity

  update(hands: Hand[], time: number, aspect: number) {
    const chosen: Partial<Record<Hand['side'], Hand>> = {}
    for (const hand of hands) {
      const center = hand.points[9]
      if (!center || hand.points.length !== 21) continue
      let side = hand.side
      // A momentarily uncertain classification may oscillate while closing
      // a fist. Keep a nearby palm's identity, never assign by screen half.
      if (time - this.lastTime < 150 && hand.score < 0.85) {
        const distance = (p?: Landmark) =>
          p ? Math.hypot(center.x - p.x, (center.y - p.y) / aspect) : Infinity
        const left = distance(this.previous.left)
        const right = distance(this.previous.right)
        if (Math.min(left, right) < 0.09 && Math.abs(left - right) > 0.04)
          side = left < right ? 'left' : 'right'
      }
      // Duplicate labels are ambiguous: drop the weaker candidate instead
      // of guessing that it must be the other hand and starting a stroke.
      if ((chosen[side]?.score ?? -1) < hand.score) chosen[side] = hand
    }
    this.previous = { left: chosen.left?.points[9], right: chosen.right?.points[9] }
    this.lastTime = time
    const state: HandState = {
      left: leftPose(chosen.left?.points ?? [], aspect),
      right: !!chosen.right,
      single: chosen.right?.points ?? chosen.left?.points,
    }
    return { points: chosen.right?.points ?? [], state }
  }
}
