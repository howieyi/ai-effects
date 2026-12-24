import {
  BoxGeometry,
  BufferGeometry,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshPhongMaterial,
  Quaternion,
  Vector3,
  type Scene,
} from 'three'

interface Section {
  p: Vector3
  right: Vector3
  up: Vector3
  dir: Vector3
}
const Y = new Vector3(0, 1, 0)
const at = (f: Section, x: number, y: number, z = 0) =>
  f.p.clone().addScaledVector(f.right, x).addScaledVector(f.up, y).addScaledVector(f.dir, z)

export function steel(scene: Scene, length: number, frame: (s: number) => Section) {
  if (!Number.isFinite(length) || length <= 0) throw new Error("Invalid track length")
  const samples = Math.ceil(length / 0.92)
  const path = Array.from({ length: samples }, (_, i) => frame((i * length) / samples))

  // Sweep seamless steel tubes, with a bright, wheel-polished contact patch
  // and progressively darker paint around the underside of each tube.
  const positions: number[] = [],
    normals: number[] = [],
    colors: number[] = [],
    indices: number[] = []
  function tube(x: number, y: number, radius: number, angles: number[], palette: number[]) {
    const offset = positions.length / 3
    const n = angles.length
    const shades = palette.map((hex) => new Color(hex))
    path.forEach((f, i) => {
      const origin = at(f, x, y)
      const fade = 0.98 + 0.02 * Math.sin(i * 6.7)
      angles.forEach((deg, j) => {
        const a = (deg * Math.PI) / 180
        const normal = f.right.clone().multiplyScalar(Math.sin(a)).addScaledVector(f.up, Math.cos(a))
        positions.push(...origin.clone().addScaledVector(normal, radius).toArray())
        normals.push(...normal.toArray())
        colors.push(...shades[j]!.clone().multiplyScalar(fade).toArray())
        const k = (j + 1) % n
        const row = offset + i * n
        const next = offset + ((i + 1) % samples) * n
        indices.push(row + j, row + k, next + j, row + k, next + k, next + j)
      })
    })
  }
  for (const side of [-0.675, 0.675]) {
    tube(
      side,
      0,
      0.083,
      [-160, -115, -70, -32, -19, -17, 0, 17, 19, 32, 70, 115, 160],
      [
        0x7d2116, 0xc83110, 0xff470c, 0xff6817, 0xdb3810, 0x9b8b78, 0xf6eee4, 0xb1a18e, 0xda3911, 0xff6817,
        0xff470c, 0xc83110, 0x7d2116,
      ],
    )
  }
  tube(
    0,
    -0.75,
    0.265,
    [-180, -135, -90, -45, 0, 45, 90, 135],
    [0x7f2318, 0xae3017, 0xe43f0e, 0xeb5013, 0xbc3610, 0xeb5013, 0xe43f0e, 0xae3017],
  )
  const track = new BufferGeometry()
  track.setAttribute('position', new Float32BufferAttribute(positions, 3))
  track.setAttribute('normal', new Float32BufferAttribute(normals, 3))
  track.setAttribute('color', new Float32BufferAttribute(colors, 3))
  track.setIndex(indices)
  scene.add(new Mesh(track, new MeshPhongMaterial({ vertexColors: true, shininess: 55, specular: 0x68645e })))

  // Batch repeated parts by cross-section; all dimensions in metres.
  function batch(geometry: BufferGeometry, sheen: number) {
    const transforms: Matrix4[] = [],
      tints: Color[] = []
    return {
      beam(a: Vector3, b: Vector3, radius: number, color: number, section?: Section, depth = radius) {
        const axis = b.clone().sub(a)
        const size = new Vector3(radius, axis.length(), depth)
        axis.normalize()
        const rotation = section
          ? new Quaternion().setFromRotationMatrix(
              new Matrix4().makeBasis(
                axis.clone().cross(section.dir).negate(),
                axis,
                section.dir.clone().negate(),
              ),
            )
          : new Quaternion().setFromUnitVectors(Y, axis)
        transforms.push(new Matrix4().compose(a.clone().lerp(b, 0.5), rotation, size))
        tints.push(new Color(color))
      },
      finish() {
        const mesh = new InstancedMesh(
          geometry,
          new MeshPhongMaterial({ specular: sheen, shininess: 38 }),
          transforms.length,
        )
        transforms.forEach((m, i) => {
          mesh.setMatrixAt(i, m)
          mesh.setColorAt(i, tints[i]!)
        })
        mesh.computeBoundingSphere()
        scene.add(mesh)
      },
    }
  }
  const plates = batch(new BoxGeometry(1, 1, 1), 0x302923)
  const hex = new CylinderGeometry(1, 1, 1, 6, 1, false)
  // Remove the six underside triangles embedded in each crossbeam.
  hex.setIndex(Array.from(hex.index!.array.slice(0, -18)))
  const bolts = batch(hex, 0x898686)
  const columns = batch(new CylinderGeometry(1, 1, 1, 12, 1, false), 0x302e2a)
  const struts = batch(new CylinderGeometry(1, 1, 1, 7, 1, true), 0x231f1b)
  const ties = Math.round(length / 1.58)
  for (let i = 0; i < ties; i++) {
    const f = frame((i * length) / ties)
    plates.beam(at(f, -0.78, -0.12), at(f, 0.78, -0.12), 0.125, 0xff5412, f, 0.205)
    for (const side of [-1, 1]) {
      plates.beam(at(f, 0.64 * side, -0.15), at(f, 0.09 * side, -0.72), 0.14, 0xd5390b, f, 0.18)
      bolts.beam(at(f, 0.48 * side, -0.062), at(f, 0.48 * side, -0.024), 0.041, 0xa1998f)
    }
  }

  // Launch stators and trackside reflectors supply close-range parallax
  // over the lake, where the horizon barely moves even at top speed.
  for (let s = 0.3; s < 21; s += 0.6) {
    const f = frame(s)
    plates.beam(at(f, -0.26, -0.015), at(f, 0.26, -0.015), 0.08, 0x243038, f, 0.57)
    for (const x of [-0.17, 0.17]) {
      plates.beam(at(f, x - 0.046, 0.04), at(f, x + 0.046, 0.04), 0.05, 0xa6afb3, f, 0.56)
    }
  }
  for (const [start, end] of [
    [3, 220],
    [430, 490],
    [752, 820],
    [1105, 1180],
    [1660, 1760],
  ] as const) {
    for (let s = start; s < end; s += 8) {
      const f = frame(s)
      for (const side of [-1, 1]) {
        const x = side * 1.78
        plates.beam(at(f, 0, -0.76), at(f, x, -0.22), 0.12, 0x22384a, f, 0.18)
        plates.beam(at(f, x, -0.24), at(f, x, 1.03), 0.115, 0x263946, f, 0.16)
        plates.beam(at(f, x, 0.68), at(f, x, 0.94), 0.13, 0xffbb26, f, 0.18)
        plates.beam(at(f, x, 0.95), at(f, x, 1.04), 0.13, 0xfffbeb, f, 0.18)
      }
    }
  }

  // Test the entire support height against the swept train envelope. This
  // permits columns under the high hills without piercing lower crossings.
  const seats = path.map((f) => at(f, 0, 1))
  function clear(a: Vector3, b: Vector3) {
    const delta = b.clone().sub(a)
    const d2 = delta.lengthSq()
    const v = new Vector3()
    return !seats.some((p) => {
      if (
        p.x < Math.min(a.x, b.x) - 2 ||
        p.x > Math.max(a.x, b.x) + 2 ||
        p.z < Math.min(a.z, b.z) - 2 ||
        p.z > Math.max(a.z, b.z) + 2
      )
        return false
      v.subVectors(p, a)
      const t = Math.max(0, Math.min(1, v.dot(delta) / d2))
      return v.addScaledVector(delta, -t).lengthSq() < 1.64 ** 2
    })
  }
  const navy = 0x253c4b,
    joint = 0x41545f

  // Lift access stairs. Keep steps horizontal even on the steepest section.
  const start = length - 85
  const end = length - 10
  const stepCount = Math.ceil((end - start) / 0.35)
  const step = (end - start) / stepCount
  const safety = 0xf8ac25
  for (let i = 0; i < stepCount; i++) {
    const f = frame(start + i * step)
    const right = f.right.clone().setY(0).normalize()
    const level = { p: f.p, right, up: Y, dir: Y.clone().cross(right) }
    // Chain trough and raised links along the powered ascent.
    plates.beam(at(f, -0.115, -0.035), at(f, 0.115, -0.035), 0.07, 0x32353b, f, step + 0.006)
    plates.beam(at(f, -0.065, 0.008), at(f, 0.065, 0.008), 0.036, 0x89857d, f, step * 0.83)
    plates.beam(at(level, -2.36, -0.28), at(level, -1.52, -0.28), 0.058, 0x697980, level, 0.35)
    if (i % 5 === 0) {
      const next = frame(start + Math.min(i + 5, stepCount) * step)
      const offset = next.right.clone().setY(0).normalize()
      const ahead = { p: next.p, right: offset, up: Y, dir: Y.clone().cross(offset) }
      for (const x of [-2.32, -1.56]) {
        struts.beam(at(level, x, -0.36), at(ahead, x, -0.36), 0.071, navy)
      }
      plates.beam(at(f, 0, -0.78), at(f, -2.35, -0.42), 0.13, navy, f, 0.14)
      struts.beam(at(level, -2.32, -0.38), at(level, -2.32, 0.83), 0.03, safety)
      for (const y of [0.27, 0.83]) {
        struts.beam(at(level, -2.32, y), at(ahead, -2.32, y), 0.03, safety)
      }
      if (i + 5 >= stepCount) struts.beam(at(ahead, -2.32, -0.38), at(ahead, -2.32, 0.83), 0.03, safety)
    }
  }

  function pier(bottom: Vector3, top: Vector3, r: number) {
    const point = (height: number) => new Vector3(bottom.x, height, bottom.z)
    columns.beam(bottom, top, r, navy)
    columns.beam(point(-0.16), point(0.12), r * 2.25, 0x554f41)
    columns.beam(point(0.12), point(0.45), r * 2.25, 0x908a7d)
    columns.beam(point(0.45), point(0.62), r * 2.25, 0xc8bdab)
    columns.beam(point(0.62), point(0.72), r * 1.55, joint)
    for (let h = 8; h < top.y - 2; h += 9) {
      const q = bottom.clone().lerp(top, h / top.y)
      columns.beam(q, q.clone().addScaledVector(Y, 0.14), r * 1.12, joint)
    }
  }
  const count = Math.round(length / 14)
  for (let i = 0; i < count; i++) {
    const f = frame((i * length) / count)
    const head = at(f, 0, -0.8)
    if (f.up.y < 0.15) continue
    const post = head.clone().setY(0)
    if (!clear(head, post)) continue
    const r = Math.min(0.5, 0.23 + head.y * 0.004)
    pier(post, head, r)
    const cap = head.clone().addScaledVector(Y, -0.34)
    columns.beam(head, cap, r * 1.17, joint)
    if (head.y < 9) continue
    // A battered second column and lattice bracing on taller trestles.
    const offset = f.right
      .clone()
      .setY(0)
      .normalize()
      .multiplyScalar((i % 2 ? 1 : -1) * (3 + head.y * 0.078))
    const foot = post.clone().add(offset)
    const shoulder = cap.clone().addScaledVector(Y, -1.6)
    if (!clear(foot, shoulder)) continue
    pier(foot, shoulder, r * 0.81)
    const panels = Math.floor(shoulder.y / 7)
    for (let j = 0; j < panels; j++) {
      const left = post
        .clone()
        .lerp(shoulder, j / panels)
        .setY(1 + (j * (shoulder.y - 1)) / panels)
      const right = foot.clone().lerp(shoulder, left.y / shoulder.y)
      const upper = left.clone().addScaledVector(Y, (shoulder.y - 1) / panels)
      if (clear(left, right)) struts.beam(left, right, r * 0.36, navy)
      if (clear(right, upper)) struts.beam(right, upper, r * 0.34, joint)
    }
  }
  plates.finish()
  bolts.finish()
  columns.finish()
  struts.finish()
}
