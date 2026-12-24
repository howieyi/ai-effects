import { Vector3 as V, MathUtils as M } from 'three'

// Uniform cubic B-spline. Two continuous derivatives keep the acceleration
// continuous through the transitions between the lift, dive and inclined loop.
const knots = [
  [0, 94, 140],
  [0, 94, 127],
  [0, 88, 116],
  [0, 71, 107],
  [0, 38, 96],
  [0, 16, 83],
  [0, 5, 64],
  [0, 4, 41],
  [0, 4, 15],
  [0, 4, -9],
  [0, 4, -36],
  [1, 12, -62],
  [3, 34, -78],
  [5, 57, -73],
  [7, 69, -60],
  [9, 69, -43],
  [11, 57, -30],
  [13, 34, -25],
  [15, 12, -41],
  [16, 4, -67],
  [16, 4, -87],
  [19, 8, -119],
  [31, 19, -156],
  [62, 29, -182],
  [100, 32, -178],
  [128, 27, -147],
  [133, 17, -103],
  [117, 9, -56],
  [86, 5, -26],
  [71, 5, 10],
  [70, 11, 52],
  [82, 29, 96],
  [107, 35, 133],
  [112, 28, 169],
  [89, 20, 206],
  [47, 16, 218],
  [6, 13, 203],
  [-30, 9, 166],
  [-46, 6, 119],
  [-48, 6, 78],
  [-48, 10, 34],
  [-48, 25, -10],
  [-48, 23, -45],
  [-48, 11, -79],
  [-59, 7, -117],
  [-86, 7, -131],
  [-119, 9, -115],
  [-136, 16, -77],
  [-132, 21, -29],
  [-108, 13, 16],
  [-88, 7, 64],
  [-90, 7, 112],
  [-110, 11, 156],
  [-109, 17, 195],
  [-86, 24, 225],
  [-47, 32, 233],
  [-16, 45, 218],
  [0, 62, 196],
  [0, 80, 169],
  [0, 92, 151],
].map(([x, y, z]) => new V(x, y, z))
const points: V[] = [],
  distances: number[] = []
const at = (i: number) => knots[M.euclideanModulo(i, knots.length)]!
let total = 0
const steps = 100
for (let n = 0; n <= knots.length * steps; n++) {
  const i = Math.floor(n / steps),
    t = n / steps - i
  const p = at(i - 1)
    .clone()
    .multiplyScalar((1 - t) ** 3)
    .addScaledVector(at(i), 4 - 6 * t * t + 3 * t ** 3)
    .addScaledVector(at(i + 1), 1 + 3 * t + 3 * t * t - 3 * t ** 3)
    .addScaledVector(at(i + 2), t ** 3)
    .multiplyScalar(1 / 6)
  if (n) total += p.distanceTo(points[n - 1]!)
  distances.push(total)
  points.push(p)
}
export const length = total
const marker = (k: number) => distances[k * steps]!
const returnStart = marker(52)
export function position(distance: number) {
  const s = M.euclideanModulo(distance, length)
  let low = 0,
    high = points.length - 1
  while (high - low > 1) {
    const mid = (low + high) >> 1
    if (distances[mid]! <= s) low = mid
    else high = mid
  }
  return points[low]!.clone().lerp(
    points[high]!,
    (s - distances[low]!) / (distances[high]! - distances[low]!),
  )
}
const tangent = (s: number) =>
  position(s + 0.6)
    .sub(position(s - 0.6))
    .normalize()
const vertical = new V(0, 1, 0)
export function frame(distance: number) {
  const s = M.euclideanModulo(distance, length),
    p = position(s),
    dir = tangent(s)
  const loop = s < marker(20)
  const right = loop
    ? new V(1, 0, 0).addScaledVector(dir, -dir.x).normalize()
    : dir.clone().cross(vertical).normalize()
  if (!loop) {
    const k = Math.floor(s)
    const bank = M.lerp(banks[k]!, banks[k + 1]!, s - k) * M.smoothstep(s, marker(20), marker(21))
    right.applyAxisAngle(dir, bank)
  }
  const up = right.clone().cross(dir).normalize()
  return { p, dir, right, up }
}
// Work per unit mass over each arc-length step (metres, seconds).
// The short launch stator tapers off as the train tips into the drop.
// After that only gravity, rolling resistance and drag act until the return.
export const times = [0],
  speeds = [0]
let duration = 0
for (let i = 1; i < points.length; i++) {
  const s = distances[i]!,
    ds = s - distances[i - 1]!,
    v = speeds[i - 1]!
  const dy = points[i]!.y - points[i - 1]!.y
  const launch = 6.8 * (1 - M.smoothstep(s - ds / 2, 6, 21))
  const resistance = 0.065 + 0.00017 * v * v
  let energy = (v * v) / 2 - 9.81 * dy + (launch - resistance) * ds
  if (s >= returnStart) {
    // Coast uphill first. Engage the return drive only when the train
    // would fall below 18 m/s. The final brake stops exactly at the crest.
    const drive = 18 ** 2 / 2
    const brake = 4 * (length - s)
    energy = Math.min(Math.max(energy, drive), brake)
  }
  const next = Math.sqrt(2 * energy)
  speeds.push(next)
  duration += (2 * ds) / (v + next)
  times.push(duration)
}
export const lap = duration
export function sample(t: number) {
  let i = 0,
    j = times.length - 1
  while (j - i > 1) {
    const m = (i + j) >> 1
    if (times[m]! <= t) i = m
    else j = m
  }
  const f = M.clamp((t - times[i]!) / (times[j]! - times[i]!), 0, 1)
  const v = M.lerp(speeds[i]!, speeds[j]!, f)
  return { s: distances[i]! + (speeds[i]! + v) * 0.5 * f * (times[j]! - times[i]!), v }
}

// Bank toward the centripetal acceleration. Average over the train length
// so opposite bends transition progressively instead of snapping at zero.
const target: number[] = [],
  banks: number[] = []
let index = 0
for (let s = 0; s <= Math.ceil(length); s++) {
  while (index < speeds.length - 1 && distances[index]! < s) index++
  const right = tangent(s).cross(vertical).normalize()
  const curvature =
    tangent(s + 10)
      .sub(tangent(s - 10))
      .dot(right) / 20
  target.push(Math.atan((curvature * speeds[index]! ** 2) / 9.81) * M.smoothstep(s, marker(20), marker(21)))
}
for (let s = 0; s < target.length; s++) {
  let sum = 0,
    weight = 0
  for (let j = -31; j <= 31; j++) {
    const w = Math.exp((-j * j) / 288)
    sum += (target[s + j] ?? 0) * w
    weight += w
  }
  banks.push(sum / weight)
}
