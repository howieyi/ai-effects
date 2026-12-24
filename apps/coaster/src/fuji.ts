import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const tau = Math.PI * 2
const smooth = T.MathUtils.smoothstep

// Circular rows share a seam. The high-resolution rings are concentrated
// at the summit on Fuji, and at the tree line on the surrounding hills.
function rings(
  cols: number,
  rows: number,
  vertex: (angle: number, t: number) => [number, number, number, T.Color],
) {
  const points: number[] = [],
    colors: number[] = [],
    index: number[] = []
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i < cols; i++) {
      const [x, y, z, c] = vertex((i / cols) * tau, j / rows)
      points.push(x, y, z)
      colors.push(c.r, c.g, c.b)
      if (j) {
        const a = (j - 1) * cols + i,
          b = (j - 1) * cols + ((i + 1) % cols)
        index.push(a, a + cols, b, b, a + cols, b + cols)
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

function volcano(random: () => number) {
  const g = rings(464, 104, (a, t) => {
    const r = 2 + t * 902
    const b = a + 0.02 * Math.sin(a * 8 + t * 5) + 0.006 * Math.sin(t * 15 + a * 7)
    const ledge =
      (Math.sin(b * 28) + Math.sin(b * 55) * 0.6 + Math.sin(b * 87) * 0.25 + Math.sin(b * 140) * 0.25) * 0.56
    const base = T.MathUtils.clamp((r - 62) / 840, 0, 1)
    const slope = Math.pow(1 - base, 1.48)
    const y =
      -14 +
      600 * slope -
      62 * (1 - smooth(r, 0, 59)) +
      (Math.sin(a * 7) * 3 + Math.cos(a * 4) * 4 + Math.sin(a * 15) * 2) * (1 - t) +
      (ledge * 17 + Math.sin(a * 9) * 12) * Math.sin(t * Math.PI) +
      random() * 2
    const snow = smooth(y - ledge * 91 + random() * 28 + 20 * Math.sin(a * 9), 340, 399)
    const rock = new T.Color(0x24324d).lerp(new T.Color(0x4b5573), smooth(y, 80, 430))
    const c = rock.lerp(new T.Color(0xfdfcff), snow)
    const light =
      0.72 -
      0.28 * Math.sin(a) +
      0.11 * Math.sin(b * 48) +
      0.1 * Math.sin(b * 112) +
      0.065 * Math.cos(b * 182)
    c.multiplyScalar(light + 0.14 * random())
    c.b += 0.092 * snow
    return [r * Math.sin(a), y, r * Math.cos(a) - 1290, c]
  })
  return new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true }))
}

function torii() {
  const parts: T.BufferGeometry[] = []
  const red = 0xec3510,
    ink = 0x25222b,
    gold = 0xeeb757
  function add(g: T.BufferGeometry, color: number, x: number, y: number, z = 0) {
    const c = new T.Color(color)
    const colors = new Float32Array(g.getAttribute('position').count * 3)
    for (let i = 0; i < colors.length; i += 3) c.toArray(colors, i)
    g.setAttribute('color', new T.BufferAttribute(colors, 3))
    parts.push(g.translate(x, y, z))
  }
  for (const side of [-1, 1]) {
    const post = (y: number, h: number, r: number, c: number) =>
      add(new T.CylinderGeometry(r * 0.96, r, h, 24).rotateZ(side * 0.06), c, side * (19 - y * 0.06), y)
    post(21, 46, 2.12, red)
    post(2, 7, 2.28, ink)
    post(5.5, 0.35, 2.36, gold)
    post(42.5, 1.3, 2.5, ink)
    post(43.2, 0.45, 2.61, gold)
  }
  add(new T.BoxGeometry(55, 2.65, 2), red, 0, 34.2)
  add(new T.BoxGeometry(4, 10, 1.5), red, 0, 39)
  add(new T.BoxGeometry(4.8, 6.1, 0.75), gold, 0, 39.6, 1.1)
  add(new T.BoxGeometry(4.3, 5.6, 0.8), ink, 0, 39.6, 1.2)
  // Upturned kasagi and its dark coping.
  for (let j = -16; j <= 16; j++) {
    const x = j * 2,
      offset = 0.000095 * Math.pow(Math.abs(x), 3),
      angle = 0.000285 * x * Math.abs(x)
    add(new T.BoxGeometry(2.12, 2.65, 4.8).rotateZ(angle), red, x, 44.6 + offset)
    add(new T.BoxGeometry(2.15, 1.6, 5.45).rotateZ(angle), ink, x, 46.6 + offset)
  }
  const gate = new T.Mesh(mergeGeometries(parts), new T.MeshLambertMaterial({ vertexColors: true }))
  gate.position.set(-111, 0, -263)
  gate.rotation.y = 0.29
  return gate
}

function orchard(random: () => number, blossom: boolean) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 384
  const ctx = canvas.getContext('2d')!
  ctx.lineCap = 'round'
  const branches: number[][] = []
  function branch(x: number, y: number, l: number, a: number, n: number) {
    const u = x + l * Math.sin(a),
      v = y - l * Math.cos(a)
    ctx.lineWidth = 1 + n * n * 0.7
    ctx.strokeStyle = '#413030'
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(u, v)
    ctx.stroke()
    if (n === 0) {
      branches.push([u, v])
      return
    }
    for (let i = -1; i <= 1; i++)
      branch(u, v, l * (0.55 + 0.15 * random()), a + i * 0.55 + random() * 0.55 - 0.275, n - 1)
  }
  branch(192, 390, 110, 0, 4)
  branches.sort((a, b) => b[1]! - a[1]!)
  for (const [u, v] of branches) {
    for (let k = 0; k < 120; k++) {
      const a = random() * tau,
        r = Math.sqrt(random()) * 42
      const x = u! + r * Math.sin(a),
        y = v! + r * Math.cos(a)
      const light = (v! - y) * 0.38 + random() * 22 + (175 - v!) * 0.07
      ctx.fillStyle = blossom ? 'hsl(345,76%,' + (68 + light) + '%)' : 'hsl(110,35%,' + (15 + light) + '%)'
      ctx.beginPath()
      ctx.arc(x, y, 1 + random() * 5, 0, tau)
      ctx.fill()
    }
  }
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const mesh = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1).translate(0, 0.5, 0),
    new T.MeshBasicMaterial({ map, alphaTest: 0.38, side: T.DoubleSide }),
    14000,
  )
  mesh.count = 0
  return mesh
}

export function fuji(scene: T.Scene): void {
  let seed = 845032
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const green = orchard(random, false),
    pink = orchard(random, true)
  const obj = new T.Object3D()
  const hills = rings(416, 109, (a, t) => {
    const u = Math.sin(a),
      v = Math.cos(a)
    const edge = 1 / Math.pow((u / 191) ** 6 + (v / 301) ** 6, 1 / 6)
    const d = 960 * t ** 2 - 18
    const r = edge + d + Math.sin(13 * a) * 7 + Math.sin(a * 31) * 3
    const x = u * r,
      z = v * r
    const rough =
      Math.cos(x * 0.018) + Math.sin(z * 0.03) + 0.5 * Math.sin(0.04 * x + 0.044 * z) + random() * 0.24
    const prominence = 1 - 0.81 * smooth(-v, 0.69, 1)
    const ridge = 1 + Math.cos(0.019 * d + Math.sin(a * 6))
    const y =
      Math.min(d * 0.42, 4) +
      Math.sin(a * 35) * 1.1 +
      smooth(d, 8, 140) * (45 + rough * 14 + ridge * 18) * prominence +
      smooth(d, 170, 770) * (190 + rough * 25 + ridge * 52 + Math.cos(a * 11) * 36) * prominence
    if (d > 5 && d < 325 && random() < 0.3) {
      const blossom = d < 58 && random() < 0.54 + 0.37 * Math.sin(a * 17)
      const trees = blossom ? pink : green
      const size = (blossom ? 14 : 18) + random() * 12
      obj.position.set(x, y - 2, z)
      obj.scale.set(size, size * (blossom ? 0.9 : 1.15), 1)
      const angle = random() * Math.PI,
        shade = 0.67 + random() * 0.42
      for (let i = 0; i < 2 && trees.count < trees.instanceMatrix.count; i++) {
        obj.rotation.y = angle + (i * Math.PI) / 2
        obj.updateMatrix()
        trees.setMatrixAt(trees.count, obj.matrix)
        trees.setColorAt(trees.count++, new T.Color(shade, shade, shade))
      }
    }
    const c = new T.Color(0xb49a82).lerp(new T.Color(0x335643), smooth(y, 1, 6))
    c.lerp(new T.Color(0x1d3a47), smooth(d, 150, 520)).multiplyScalar(0.76 + 0.13 * rough + 0.32 * random())
    return [x, y, z, c]
  })
  scene.add(
    new T.Mesh(hills, new T.MeshBasicMaterial({ vertexColors: true })),
    green,
    pink,
    volcano(random),
    torii(),
  )
}
