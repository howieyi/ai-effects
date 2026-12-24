import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { frame } from './track'

// Covered avalanche gallery. Independently level the shell so the train
// banks inside it. The open side gives alternating bands of sun and shade.
export function gallery(scene: T.Scene) {
  const parts: T.BufferGeometry[] = []
  function panel(s: number, x: number, y: number, w: number, h: number, d: number, color: number) {
    const { p, dir } = frame(s)
    const side = dir
      .clone()
      .cross(new T.Vector3(0, 1, 0))
      .normalize()
    const m = new T.Matrix4().makeBasis(side, side.clone().cross(dir), dir.negate())
    const g = new T.BoxGeometry(w, h, d)
    g.translate(x, y, 0).applyMatrix4(m.setPosition(p))
    const tint = new T.Color(color)
    const colors = []
    for (let i = 0; i < g.attributes.position!.count; i++) colors.push(...tint.toArray())
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    parts.push(g)
  }
  for (let i = 0; i < 40; i++) {
    const s = 1188 + i * 3
    panel(s, 0, 5, 8, 0.38, 3.18, 0x858078)
    panel(s, 0, -1.27, 8, 0.52, 3.18, 0x383e42)
    panel(s, 3.75, 1.9, 0.44, 6.3, 3.18, 0x53595e)
    for (const side of [-1, 1]) {
      panel(s, side * 3.46, 1.8, 0.45, 6.15, 0.48, 0x888788)
      panel(s, side * 3.25, 0.14, 0.19, 0.5, 3.15, 0x25272b)
      panel(s, side * 3.12, 0.14, 0.09, 0.14, 2.9, 0xffaa21)
      panel(s, side * 2.3, 4.34, 0.26, 0.1, 1.98, 0xfff3ce)
    }
    panel(s, 0, 4.68, 7, 0.42, 0.52, 0x484a4b)
  }
  const mesh = new T.Mesh(
    mergeGeometries(parts),
    new T.MeshPhongMaterial({ vertexColors: true, specular: 0x161616 }),
  )
  scene.add(mesh)
}
