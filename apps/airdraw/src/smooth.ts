type Point = { x: number; y: number }

function distance(a: Point, b: Point) {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

function mix(a: Point, b: Point, t: number): Point {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
}

// Fold short out-and-back excursions. Only remove the turning point if the
// return lands near the approach, so tight corners and small loops survive.
function clean(points: readonly Point[], radius: number) {
  const path: Point[] = []
  for (const p of points) {
    while (path.length >= 2) {
      const a = path[path.length - 2]!,
        b = path[path.length - 1]!
      if (distance(a, p) > radius || distance(b, p) > radius * 3) break
      if (distance(a, p) >= distance(a, b)) break
      path.pop()
    }
    if (!path.length || distance(path[path.length - 1]!, p) > radius * 0.45) path.push(p)
  }
  return path
}

// Match samples by distance travelled, not by frame count. Slow writing
// receives more filtering than a fast pass over the same number of frames.
function filter(path: Point[], radius: number) {
  return path.map((p, i) => {
    let x = p.x,
      y = p.y,
      weight = 1
    for (const direction of [-1, 1]) {
      let span = 0
      for (let j = i + direction; j >= 0 && j < path.length; j += direction) {
        span += distance(path[j - direction]!, path[j]!)
        if (span >= radius) break
        const w = 1 - (span / radius) ** 2
        x += w * path[j]!.x
        y += w * path[j]!.y
        weight += w
      }
    }
    const avg = { x: x / weight, y: y / weight }
    // Keep stroke endpoints and isolated vertices close to the actual tip.
    const cap = radius * (i === 0 || i === path.length - 1 ? 0.08 : 0.18)
    return mix(p, avg, Math.min(1, cap / (distance(avg, p) || 1)))
  })
}

// Iterative Douglas–Peucker. Distance to the finite segment preserves
// backtracking marks and strokes whose start and end meet.
function simplify(path: Point[], tolerance: number) {
  const result: Point[] = [path[0]!]
  const pending = [path.length - 1]
  let start = 0
  while (pending.length) {
    const end = pending[pending.length - 1]!
    const a = path[start]!,
      b = path[end]!
    const dx = b.x - a.x,
      dy = b.y - a.y
    const length2 = dx * dx + dy * dy
    let max = tolerance * tolerance,
      split = -1
    for (let i = start + 1; i < end; i++) {
      const x = path[i]!.x - a.x,
        y = path[i]!.y - a.y
      const t = length2 ? Math.max(0, Math.min(1, (x * dx + y * dy) / length2)) : 0
      const error = (x - t * dx) ** 2 + (y - t * dy) ** 2
      if (error > max) {
        max = error
        split = i
      }
    }
    if (split >= 0) pending.push(split)
    else {
      result.push(b)
      start = end
      pending.pop()
    }
  }
  return result
}

// Midpoint quadratic rendering otherwise rounds a sharp vertex over half
// of each adjoining line. Keep its control handles local to the corner.
function protectCorners(path: Point[]) {
  const result = [path[0]!]
  for (let i = 1; i < path.length - 1; i++) {
    const a = path[i - 1]!,
      b = path[i]!,
      c = path[i + 1]!
    const left = distance(a, b),
      right = distance(b, c)
    const sharp = (b.x - a.x) * (c.x - b.x) + (b.y - a.y) * (c.y - b.y) < 0.55 * left * right
    if (sharp && left > 16) result.push(mix(b, a, 7 / left))
    result.push(b)
    if (sharp && right > 16) result.push(mix(b, c, 7 / right))
  }
  result.push(path[path.length - 1]!)
  return result
}

/** CSS-pixel stroke samples. Always return fresh points so resize never mutates the source. */
export function smoothStroke(points: readonly Point[], strength: number): Point[] {
  if (!(strength > 0) || points.length < 3) return points.map((p) => ({ ...p }))
  // A fixed tremor radius can erase marks at small handwriting scales.
  let minX = Infinity,
    maxX = -Infinity,
    minY = Infinity,
    maxY = -Infinity
  for (const p of points) {
    minX = Math.min(minX, p.x)
    maxX = Math.max(maxX, p.x)
    minY = Math.min(minY, p.y)
    maxY = Math.max(maxY, p.y)
  }
  const extent = Math.max(maxX - minX, maxY - minY)
  const level = Math.min(1, strength) * Math.min(1, Math.max(0.32, extent / 60))
  const path = clean(points, 6 * level)
  if (path.length < 3) return path.map((p) => ({ ...p }))
  const filtered = filter(path, 26 * level)
  return protectCorners(simplify(filtered, 4.5 * level))
}
