import type { Landmark } from './detector'

// Compare only image-plane coordinates across hands. Each hand's depth is
// relative to its own wrist, so subtracting their z values is meaningless.
export function pairHeart(a: Landmark[], b: Landmark[], aspect: number): boolean {
  if (!Number.isFinite(aspect) || aspect <= 0) return false
  for (const hand of [a, b]) {
    if (hand.length !== 21) return false
    for (const p of hand) if (!p || !Number.isFinite(p.x + p.y + p.z)) return false
  }
  const distance = (p: Landmark, q: Landmark) => Math.hypot(p.x - q.x, (p.y - q.y) / aspect)
  const palm = (p: Landmark[]) => Math.max(distance(p[5]!, p[17]!), 0.9 * distance(p[0]!, p[9]!))
  const small = Math.min(palm(a), palm(b))
  const large = Math.max(palm(a), palm(b))
  if (small < 0.025 || large > 1.85 * small) return false

  // Two separate contacts, with room for small gaps or overlapping tips.
  const scale = (small + large) / 2
  if (distance(a[4]!, b[4]!) > 0.46 * scale || distance(a[8]!, b[8]!) > 0.48 * scale) return false
  const mid = (i: number) => ({
    x: (a[i]!.x + b[i]!.x) / 2,
    y: (a[i]!.y + b[i]!.y) / 2,
    z: 0,
  })
  const bottom = mid(4)
  const notch = mid(8)
  const height = distance(bottom, notch)
  if (height < 0.48 * scale || height > 1.95 * scale) return false

  // In the heart's own coordinate system both index fingers arch above the
  // notch while the wrists and knuckles stay on opposite sides of the axis.
  const ux = (notch.x - bottom.x) / height
  const uy = (notch.y - bottom.y) / (aspect * height)
  const side = (p: Landmark) => ((p.x - notch.x) * uy - ((p.y - notch.y) / aspect) * ux) / scale
  const rise = (p: Landmark) => ((p.x - notch.x) * ux + ((p.y - notch.y) / aspect) * uy) / scale
  const sign = Math.sign(side(a[5]!))
  function lobe(hand: Landmark[], direction: number) {
    const outward = (i: number) => direction * side(hand[i]!)
    return (
      outward(0) > 0.52 &&
      outward(5) > 0.36 &&
      outward(2) - outward(4) > 0.16 &&
      outward(6) - outward(8) > 0.15 &&
      Math.max(rise(hand[6]!), rise(hand[7]!)) - rise(hand[8]!) > 0.035
    )
  }
  return lobe(a, sign) && lobe(b, -sign)
}
