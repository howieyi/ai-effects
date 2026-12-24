import assert from 'node:assert/strict'
import { lap, sample, length, frame, position, times } from './src/track.ts'

// Within each time interval acceleration is constant. Check the actual
// distance covered, including the interpolation between integration nodes.
let descentLength = 0
for (let i = 1; i < times.length; i++) {
  const t = times[i - 1]
  const dt = times[i] - t
  const a = sample(t)
  const b = sample(times[i])
  const ds = b.s - a.s
  const accel = (b.v - a.v) / dt
  assert(dt > 0 && ds > 0 && Number.isFinite(accel), `Invalid motion at ${t}s`)
  const mid = t + dt / 2
  const measured = (sample(mid + dt / 4).s - sample(mid - dt / 4).s) / (dt / 2)
  assert(Math.abs(measured - sample(mid).v) < 1e-6, `Speed disagrees with travel at ${t}s`)
  assert(Math.abs(ds - ((a.v + b.v) * dt) / 2) < 1e-8)

  // The steep section is unpowered: gravity supplies kinetic energy, with
  // a small loss to rolling resistance and aerodynamic drag per metre.
  if (a.s >= 55 && b.s <= 130) {
    const gravity = (9.81 * (position(a.s).y - position(b.s).y)) / ds
    const loss = gravity - accel
    const drag = 0.065 + 0.00017 * a.v ** 2
    assert(Math.abs(loss - drag) < 1e-5, `Unexpected drive or braking at ${a.s} m`)
    descentLength += ds
  }
}
assert(descentLength > 73)
assert.equal(sample(0).s, 0)
assert(Math.abs(sample(lap).s - length) < 1e-7)
let peak = 0,
  roll = 0,
  upside = false,
  maxG = 0,
  prev = 0
const velocity = (t) => {
  const { s, v } = sample(t)
  return frame(s).dir.multiplyScalar(v)
}
for (let t = 0; t < lap; t += 0.01) {
  const { s, v } = sample(t),
    f = frame(s),
    q = frame(s + 0.25)
  assert(s >= prev && (v > 0 || t === 0))
  prev = s
  assert(Math.abs(f.dir.dot(f.up)) < 1e-6)
  assert(Math.abs(f.right.length() - 1) < 1e-6)
  assert(f.p.y >= 3.9)
  peak = Math.max(peak, v * 3.6)
  roll = Math.max(roll, (f.up.angleTo(q.up) * 4 * v * 180) / Math.PI)
  if (f.up.y < -0.95) upside = true
  // Differentiate the full velocity vector so the estimated load includes
  // tangential acceleration as well as curvature, then subtract gravity.
  const start = Math.max(0, t - 0.005)
  const end = Math.min(lap, t + 0.005)
  const a = velocity(end)
    .sub(velocity(start))
    .divideScalar((end - start) * 9.81)
  a.y += 1
  maxG = Math.max(maxG, a.length())
  // On the banked turns, the apparent load must point into the seat.
  if (s > 475 && s < 1750) assert(a.dot(f.up) > 0, 'Outward bank at ' + s + ' m')
}
const launchKmh = sample(2).v * 3.6
console.log({ length, lap, launchKmh, peak, roll, maxG })
assert(lap < 75 && sample(4).v * 3.6 > 95)
assert(launchKmh > 35, 'Launch is too slow at two seconds')
assert(upside && roll < 180 && peak > 140 && maxG < 6)
assert.equal(sample(0).v, 0)
assert.equal(sample(lap).v, 0)
assert(frame(0).p.distanceTo(frame(sample(lap).s).p) < 1e-5)
