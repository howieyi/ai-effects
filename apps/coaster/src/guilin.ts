import * as T from 'three'

// Li River at dawn. Each tower has its own eroded flutes and an offset crown.
// A low band of mist separates the riverbank from the receding limestone.
export function guilin(scene: T.Scene): void {
  let seed = 18267
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const tau = Math.PI * 2
  const coords: number[] = [],
    triangles: number[] = []
  const point = (x: number, y: number, z: number) => coords.push(x, y, z)
  const canopy: T.Matrix4[] = [],
    foliage: T.Color[] = []
  const pose = new T.Object3D()
  const bushes = (x: number, y: number, z: number, w: number, h: number, lean: number, hue: number) => {
    pose.position.set(x, y, z)
    pose.rotation.set(lean * (random() - 0.5), random() * tau, lean * (random() - 0.5))
    pose.scale.set(w, h, w * 0.86)
    pose.updateMatrix()
    canopy.push(pose.matrix.clone())
    foliage.push(new T.Color().setHSL(hue, 0.32 + random() * 0.13, 0.042 + random() * 0.083))
  }

  // Generate closed rings, winding the walls toward the river.
  function rings(width: number, height: number, vertex: (i: number, t: number) => void, shore = false) {
    for (let row = 0; row <= height; row++) {
      const base = coords.length / 3
      for (let i = 0; i < width; i++) {
        vertex(i, row / height)
        if (row === height) continue
        const a = base + i,
          b = base + ((i + 1) % width)
        if (shore) triangles.push(a, b, a + width, b, b + width, a + width)
        else triangles.push(a, a + width, b, b, a + width, b + width)
      }
    }
  }
  const bank = (a: number) =>
    1 / Math.pow((Math.cos(a) / 190) ** 8 + (Math.sin(a) / 315) ** 8, 1 / 8) +
    16 * Math.sin(7 * a) +
    7 * Math.sin(16 * a) +
    4 * Math.sin(31 * a)
  rings(
    420,
    12,
    (i, t) => {
      const a = (i * tau) / 420,
        d = bank(a) + t * t * 790
      const x = d * Math.cos(a),
        z = d * Math.sin(a)
      const y = t === 0 ? -4 : Math.min(22, t * 47) * (random() * 0.45 + 0.65 + Math.sin(14 * a) * 0.19)
      point(x, y, z)
      if (t > 0 && t < 0.27 && random() < 0.64) {
        const size = 3 + 4 * random()
        for (let j = 0; j < 5; j++) {
          bushes(
            x + random() * 7,
            y + 2,
            z + random() * 7,
            1 + random() * 1.9,
            size * (0.6 + random()),
            0.93,
            0.21 + random() * 0.085,
          )
        }
      }
    },
    true,
  )

  function tower(x: number, z: number, r: number, h: number, far: boolean) {
    const sides = far ? 22 : 44,
      steps = far ? 16 : 34
    const a0 = random() * tau,
      rough = 0.05 + random() * 0.09
    const lean = (random() - 0.5) * 0.66,
      width = 0.83 + 0.2 * random()
    const flutes = Array.from({ length: sides }, () => random() * 0.12)
    rings(sides, steps, (i, t) => {
      const a = (tau * i) / sides
      const flute = Math.sin(5 * a + a0 + t * 0.8) * rough + Math.sin(9 * a + t * 1.6) * 0.04 + flutes[i]!
      const shoulder = 0.51 + 0.12 * Math.sin(a0 + 4 * t) + 0.39 * Math.exp(-t * 9)
      const cap = Math.pow(1 - Math.pow(t, 4), 0.39)
      const d = r * cap * (shoulder + flute + random() * 0.043 + 0.029 * Math.sin(27 * t + 2 * a))
      const px = x + Math.cos(a) * d + r * lean * t
      const pz = z + Math.sin(a) * d * width + r * 0.14 * Math.sin(a0 + t * 4)
      const y = h * t - 4
      point(px, y, pz)
      if (
        !far &&
        t > 0.085 &&
        t < 1 &&
        random() < 0.06 &&
        (t > 0.84 || Math.sin(t * 15 + a * 2 + a0) > 0.12)
      ) {
        const scale = 2 + random() * 3.3
        bushes(px, y, pz, scale, scale * 1.09, 0.65, 0.27 + random() * 0.08)
      }
    })
  }
  // A paired silhouette behind the gap in the front range.
  tower(-182, -463, 151, 302, false)
  tower(-77, -539, 106, 219, false)
  tower(245, -495, 171, 341, false)
  tower(117, -415, 95, 158, false)
  for (let stage = 0; stage < 3; stage++) {
    const count = [15, 21, 29][stage]!
    for (let i = 0; i < count; i++) {
      const a = ((i + 0.34 + random() * 0.38) * tau) / count
      if (stage === 0 && Math.sin(a) < -0.8) continue
      const r = 85 + random() * 72 + stage * 35
      const d = bank(a) + 1.24 * r + 65 + stage * 263 + random() * 104
      const h = (stage === 0 ? 125 : 205) + random() * 167 + stage * 34
      tower(d * Math.cos(a), d * Math.sin(a), r, h, stage > 0)
    }
  }

  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
  geo.setIndex(triangles)
  geo.computeVertexNormals()
  const tex = new T.DataTexture(
    Uint8Array.from({ length: 256 * 256 }, () => random() * 256),
    256,
    256,
    T.RedFormat,
  )
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.magFilter = T.LinearFilter
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.generateMipmaps = tex.needsUpdate = true
  const rock = new T.MeshBasicMaterial({ map: tex })
  rock.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 karstPos, karstNormal;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n karstPos = position; karstNormal = normal;',
      )
    shader.fragmentShader =
      'varying vec3 karstPos, karstNormal;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
      vec3 n=normalize(karstNormal);
      vec2 p=vec2(karstPos.x+.63*karstPos.z,karstPos.z-.7*karstPos.x+karstPos.y);
      float leaves=texture2D(map,p*.003).r*.54+texture2D(map,p*.011).r*.31+texture2D(map,p*.033).r*.15;
      float flutes=texture2D(map,p*vec2(.0015,.00019)).r;
      float light=max(0.,dot(n,vec3(-.55,.38,-.72))+.45*(leaves-.5));
      float plant=smoothstep(.01,.29,n.y+.78*(leaves-.46)+.42*(flutes-.48));
      vec3 face=mix(vec3(.071,.101,.116),vec3(.48,.47,.40),flutes*.66+leaves*.34);
      vec3 grove=mix(vec3(.01,.048,.033),vec3(.13,.23,.059),leaves);
      vec3 albedo=mix(face,grove,plant);
      albedo*=vec3(.43,.63,.71)+light*vec3(1.37,1.2,.91);
      float veil=exp(-max(karstPos.y,0.)*.021)*smoothstep(265.,695.,length(karstPos.xz));
      diffuseColor.rgb=mix(albedo,vec3(.67,.8,.79),veil*.63);
    `,
      )
  }
  scene.add(new T.Mesh(geo, rock))
  const trees = new T.InstancedMesh(new T.IcosahedronGeometry(1), new T.MeshLambertMaterial(), canopy.length)
  canopy.forEach((m, i) => {
    trees.setMatrixAt(i, m)
    trees.setColorAt(i, foliage[i]!)
  })
  scene.add(trees)

  // Low bamboo rafts, arched canopies, lanterns and long steering poles.
  const pieces: { m: T.Matrix4; c: number }[] = []
  function raft(x: number, z: number, a: number) {
    function block(dx: number, y: number, dz: number, w: number, h: number, d: number, c: number, tilt = 0) {
      pose.position.set(x + dx * Math.cos(a) + dz * Math.sin(a), y, z + dz * Math.cos(a) - dx * Math.sin(a))
      pose.rotation.set(0, a, tilt, 'YXZ')
      pose.scale.set(w, h, d)
      pose.updateMatrix()
      pieces.push({ m: pose.matrix.clone(), c })
    }
    for (let j = -4; j <= 4; j++) block(0, 0.23, j * 0.34, 13, 0.31, 0.31, 0xb78b4a)
    for (const side of [-1, 1]) {
      block(side * 6.95, 0.54, 0, 1.42, 0.28, 3, 0x8e6836, side * 0.46)
      for (const k of [-1, 1]) block(side * 2.65, 1.6, k * 1.3, 0.13, 2.45, 0.13, 0x44291a)
    }
    for (let j = -4; j <= 4; j++) block(0, 3.23 - 0.043 * j * j, 0.38 * j, 6.75, 0.2, 0.43, 0x765134)
    block(-3.77, 2.19, 0, 0.12, 3.68, 0.12, 0x453620)
    block(-3.77, 3.28, 0, 0.82, 1.05, 0.82, 0xff4717)
    block(4.9, 1.9, 0, 0.14, 5.1, 0.14, 0x513820, -0.45)
  }
  raft(41, -261, 0.38)
  raft(-164, 42, 1.81)
  raft(172, 117, -1.15)
  raft(45, 264, -0.18)
  const boats = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshLambertMaterial(), pieces.length)
  pieces.forEach(({ m, c }, i) => {
    boats.setMatrixAt(i, m)
    boats.setColorAt(i, new T.Color(c))
  })
  scene.add(boats)
}
