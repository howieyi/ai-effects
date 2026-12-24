import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

function placard() {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 224
  const g = c.getContext('2d')!
  g.fillStyle = '#17181a'
  g.beginPath()
  g.roundRect(0, 0, 1024, 224, 23)
  g.fill()
  g.fillStyle = '#ffc341'
  g.beginPath()
  g.moveTo(114, 26)
  g.lineTo(210, 192)
  g.lineTo(18, 192)
  g.fill()
  g.fillStyle = '#151619'
  g.font = '900 136px sans-serif'
  g.fillText('!', 85, 177)
  g.fillStyle = '#ffc341'
  g.font = '900 85px sans-serif'
  g.fillText('HOLD ON TIGHT', 244, 106, 740)
  g.fillStyle = '#edece2'
  g.font = '600 46px sans-serif'
  g.fillText('KEEP ARMS AND LEGS INSIDE', 248, 180, 728)
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

/** Front-row fairing, dimensions in metres relative to the rider's eyes. */
export function car(): T.Group {
  const group = new T.Group()
  const paint = new T.MeshPhysicalMaterial({
    color: 0xf34713,
    roughness: 0.28,
    clearcoat: 0.85,
    clearcoatRoughness: 0.17,
    vertexColors: true,
  })
  const metal = new T.MeshStandardMaterial({ color: 0xc6cbd1, metalness: 0.85, roughness: 0.29 })
  const pad = new T.MeshStandardMaterial({ color: 0x21242a, roughness: 0.6 })
  const trim = new T.MeshStandardMaterial({ color: 0x10141a, roughness: 0.37 })
  const dark = new T.MeshBasicMaterial({ color: 0x090a0c })
  const batches = new Map<T.Material, T.BufferGeometry[]>()
  function add(mat: T.Material, geo: T.BufferGeometry) {
    if (!batches.has(mat)) batches.set(mat, [])
    batches.get(mat)!.push(geo)
  }

  // Constant-width flat instrument panel, sweeping up into the outer shoulders.
  function profile(x: number, y: number, z: number) {
    const d = Math.max(0, Math.abs(x) - 0.18) / 0.78
    return new T.Vector3(x, y + 0.155 * d ** 2 + 0.055 * d ** 6, z + 0.24 * d ** 2)
  }
  const section = [
    // height, depth, ambient occlusion
    [-0.73, -1.085, 0.3],
    [-0.593, -1.067, 0.9],
    [-0.564, -1.058, 0.96],
    [-0.546, -1.04, 1],
    [-0.54, -1.02, 1],
    [-0.544, -1, 0.95],
    [-0.56, -0.984, 0.87],
    [-0.62, -0.944, 0.78],
    [-0.638, -0.925, 0.48],
    [-0.65, -0.894, 0.26],
    [-0.655, -0.83, 0.18],
    [-0.85, -0.75, 0.1],
  ] as const
  const pos: number[] = [],
    colors: number[] = [],
    indices: number[] = []
  const n = 80
  for (const [j, [y, z, ao]] of section.entries()) {
    for (let i = 0; i <= n; i++) {
      const x = 1.03 * ((2 * i) / n - 1)
      pos.push(...profile(x, y, z).toArray())
      const shade = ao * (1 - 0.42 * Math.exp(-(((Math.abs(x) - 0.395) / 0.14) ** 2)) * (j > 5 ? 1 : 0.15))
      colors.push(shade, shade, shade)
      if (i && j) {
        const b = j * (n + 1) + i
        indices.push(b - n - 2, b - 1, b, b - n - 2, b, b - n - 1)
      }
    }
  }
  const nose = new T.BufferGeometry()
  nose.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  nose.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  nose.setIndex(indices)
  nose.computeVertexNormals()
  add(paint, nose)

  function tube(mat: T.Material, path: T.Vector3[], radius: number, segments = 24) {
    const curve = new T.CatmullRomCurve3(path)
    add(mat, new T.TubeGeometry(curve, segments, radius, 16))
  }
  for (const [y, z, radius] of [
    [-0.638, -0.925, 0.006],
    [-0.652, -0.858, 0.023],
  ] as const) {
    tube(
      trim,
      Array.from({ length: 41 }, (_, i) => profile((i - 20) * 0.051, y, z)),
      radius,
      80,
    )
  }
  const tilt = -Math.atan2(0.04, 0.06)
  add(
    new T.MeshStandardMaterial({ map: placard(), alphaTest: 0.5, roughness: 0.45 }),
    new T.PlaneGeometry(0.248, 0.054).rotateX(tilt).translate(0, -0.589, -0.962),
  )

  // Lap restraint and knurled grips. All repeated parts are batched by finish.
  function axle(mat: T.Material, x: number, y: number, z: number, r: number, length: number) {
    add(mat, new T.CylinderGeometry(r, r, length, 32).rotateZ(Math.PI / 2).translate(x, y, z))
  }
  axle(trim, 0, -0.495, -0.66, 0.046, 1.48)
  axle(pad, 0, -0.495, -0.66, 0.057, 0.56)
  for (const sign of [-1, 1]) {
    const gripX = sign * 0.392
    const gripY = -0.423,
      gripZ = -0.766
    tube(
      metal,
      [
        [0, -0.54, -0.61],
        [0, -0.455, -0.727],
        [0.024, gripY, gripZ],
        [0.058, gripY, gripZ],
        [0.24, gripY, gripZ],
        [0.277, gripY, gripZ],
        [0.3, -0.455, -0.727],
        [0.3, -0.54, -0.61],
      ].map(([x = 0, y, z]) => new T.Vector3(gripX + sign * (x - 0.15), y, z)),
      0.017,
      36,
    )
    axle(pad, gripX, gripY, gripZ, 0.022, 0.184)
    for (let i = -10; i <= 10; i++) {
      axle(trim, gripX + i * 0.008, gripY, gripZ, 0.0226, 0.0021)
    }
    for (const end of [-1, 1]) {
      axle(trim, gripX + end * 0.091, gripY, gripZ, 0.024, 0.009)
      axle(metal, gripX + end * 0.098, gripY, gripZ, 0.022, 0.005)
    }
    axle(trim, sign * 0.273, -0.495, -0.66, 0.058, 0.016)
    for (const x of [0.154, 0.58, 0.76]) {
      const center = profile(sign * x, -0.59, -0.964)
      for (const [mat, r, depth, sides] of [
        [dark, 0.013, 0.003, 20],
        [metal, 0.0105, 0.006, 20],
        [dark, 0.0045, 0.0063, 6],
      ] as const) {
        add(
          mat,
          new T.CylinderGeometry(r, r, depth, sides)
            .rotateX(Math.PI / 2 + tilt)
            .translate(...center.toArray()),
        )
      }
    }
    tube(
      dark,
      section.slice(1, 10).map(([y, z]) => profile(sign * 0.632, y, z)),
      0.0018,
    )
  }
  for (const [material, parts] of batches) {
    group.add(new T.Mesh(parts.length === 1 ? parts[0]! : mergeGeometries(parts), material))
  }
  return group
}
