import * as T from 'three'

const clamp = (v: number) => Math.max(0, Math.min(1, v))
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

// A repeatable height field lets the treeline and scree follow the same ravines.
function noiseField(random: () => number) {
  const values = Float32Array.from({ length: 65536 }, () => random() * 2 - 1)
  const sample = (x: number, y: number) => values[(x & 255) + ((y & 255) << 8)]!
  return (x: number, y: number) => {
    const i = Math.floor(x),
      j = Math.floor(y)
    const u = smooth(0, 1, x - i),
      v = smooth(0, 1, y - j)
    return (
      (sample(i, j) * (1 - u) + sample(i + 1, j) * u) * (1 - v) +
      (sample(i, j + 1) * (1 - u) + sample(i + 1, j + 1) * u) * v
    )
  }
}

function rockMaterial(random: () => number) {
  const pixels = Uint8Array.from({ length: 256 * 256 }, () => random() * 256)
  const tex = new T.DataTexture(pixels, 256, 256, T.RedFormat)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.magFilter = T.LinearFilter
  tex.minFilter = T.LinearMipMapLinearFilter
  tex.generateMipmaps = true
  tex.needsUpdate = true
  const mat = new T.MeshBasicMaterial({ vertexColors: true })
  mat.addEventListener('dispose', () => tex.dispose())
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.grain = { value: tex }
    shader.vertexShader =
      'varying vec3 land;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n land = position;')
    shader.fragmentShader =
      'varying vec3 land; uniform sampler2D grain;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
        vec2 p = vec2(land.x + land.z * .43, land.z - land.x * .32 + land.y * 1.8);
        float chips = texture2D(grain,p*.001).r*.48 + texture2D(grain,p*.0027).r*.31 +
                      texture2D(grain,p*.008).r*.21 - .5;
        float seams = texture2D(grain,p*vec2(.0003,.0012)).r - .5;
        vec3 n = normalize(cross(dFdx(land),dFdy(land)));
        float incline = mix(n.y, vColor.r, .6);
        float sun = max(0., mix(dot(n,vec3(-.55,.38,-.72)),vColor.g,.6) + chips*.36);
        float frost = smoothstep(.08,.38,(land.y-205.)*.0021 + incline-.63 + chips*.92 + seams*.52);
        vec3 rock = vec3(.245,.222,.206) * (1.+chips*1.25+seams*.42);
        vec3 soil = mix(vec3(.044,.092,.069),vec3(.19,.21,.08),smoothstep(.0,.42,chips+seams));
        vec3 base = mix(rock,soil,vColor.b * smoothstep(.44,.75,incline+chips*.3));
        base = mix(base,vec3(.98,.99,1.), frost);
        base = mix(base,vec3(.40,.34,.24)*(1.+chips),1.-smoothstep(.5,3.6,land.y));
        diffuseColor.rgb = base*(vec3(.34,.46,.62)+vec3(1.22,.94,.59)*sun);
      `,
      )
  }
  return mat
}

// Crossed foliage cards, with an opaque cutout so the lake reflection needs
// no transparency sorting. Branches get progressively shorter near the tip.
function fir(random: () => number) {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 384
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#53443c'
  ctx.fillRect(62, 7, 4, 377)
  for (let i = 0; i < 225; i++) {
    const f = 1 - i / 225,
      y = 8 + f * 320
    const side = i % 2 ? 1 : -1
    const length = (4 + f * 55) * (0.46 + random() * 0.54)
    const drop = length * (random() * 0.6 + 0.25)
    const lum = 17 + Math.floor(random() * 29 + 16 * (1 - f) + (side < 0 ? 8 : 0))
    ctx.strokeStyle = 'hsl(' + (125 + random() * 35) + ',25%,' + lum + '%)'
    ctx.lineWidth = 2.8
    ctx.beginPath()
    for (let j = 0; j < 22; j++) {
      const t = j / 22,
        x = 64 + side * length * t,
        h = y + drop * t
      ctx.moveTo(x, h)
      ctx.lineTo(x + side * (random() * 6), h + (random() - 0.4) * (7 + 16 * f))
    }
    ctx.stroke()
  }
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  return new T.MeshBasicMaterial({ map, alphaTest: 0.34, side: T.DoubleSide, vertexColors: true })
}

export function world(scene: T.Scene): void {
  let seed = 81234
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const noise = noiseField(random)
  // Logarithmically spaced rings spend most vertices on the nearby shore.
  const segments = 640,
    rings = 140
  const terrain = new T.BufferGeometry()
  const pos: number[] = [],
    indices: number[] = []
  for (let j = 0; j <= rings; j++) {
    const r = 77 * (Math.exp(j * 0.0225) - 1) - 16
    for (let i = 0; i < segments; i++) {
      const a = (i / segments) * Math.PI * 2
      const u = Math.sin(a),
        v = -Math.cos(a)
      const edge = 1 / Math.pow((u / 152) ** 8 + (v / 249) ** 8, 1 / 8)
      const x = u * (edge + r),
        z = v * (edge + r)
      const bank = 50 + 41 * noise(x / 140, z / 140) + 16 * noise(x / 40, z / 40)
      const d = r - bank
      const ripple = noise(x / 12, z / 12) * 1.5 + noise(x / 4, z / 4) * 0.55
      const ridge = 1 - Math.abs(noise(x / 235, z / 235))
      const cut = 1 - Math.abs(noise(x / 77, z / 77))
      const spurs = noise(x / 350 + 4, z / 350 - 3)
      const cove = smooth(0, 105, d) * (37 + 25 * noise(x / 73, z / 73))
      const hill = smooth(25, 335, d) * (72 + 54 * noise(x / 152, z / 152))
      const massif =
        smooth(150, 810, d) *
        (166 +
          192 * ridge * ridge +
          115 * spurs +
          65 * cut * cut +
          30 * noise(x / 39, z / 39) +
          12 * noise(x / 21, z / 21))
      const saddle = 1 - 0.56 * smooth(0.83, 0.99, -u * 0.59 - v * 0.81)
      const h = Math.min(12, d * 0.44) + ripple + cove + (hill + massif) * saddle
      pos.push(x, Math.min(h, r * 0.9 - 2), z)
      if (j > 0) {
        const p = (j - 1) * segments + i,
          q = (j - 1) * segments + ((i + 1) % segments)
        indices.push(p, q, p + segments, q, q + segments, p + segments)
      }
    }
  }
  terrain.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  terrain.setIndex(indices)
  terrain.computeVertexNormals()
  const color: number[] = []
  const cards = new T.PlaneGeometry(2, 1)
  cards.translate(0, 0.5, 0)
  cards.setAttribute(
    'color',
    new T.Float32BufferAttribute([1, 1, 1, 1, 1, 1, 0.32, 0.32, 0.32, 0.32, 0.32, 0.32], 3),
  )
  const trees = new T.InstancedMesh(cards, fir(random), 48000)
  const stem = new T.Object3D(),
    neighbor = new T.Vector3(),
    tint = new T.Color()
  let count = 0
  const rocks: T.Matrix4[] = []
  const normal = new T.Vector3(),
    vertex = new T.Vector3(),
    sun = new T.Vector3(-0.55, 0.38, -0.72).normalize()
  const coords = terrain.getAttribute('position')
  for (let k = 0; k < coords.count; k++) {
    vertex.fromBufferAttribute(coords, k)
    normal.fromBufferAttribute(terrain.getAttribute('normal'), k)
    const { x, y, z } = vertex
    const patch = noise(x / 54, z / 54)
    const grass = smooth(2, 11, y) * (1 - smooth(118, 218, y + patch * 37))
    color.push(normal.y, Math.max(0, normal.dot(sun)), grass)
    if (y < -0.8 || y > 210) continue
    if (y < 9 && rocks.length < 1800 && random() < 0.38) {
      const scale = 0.5 + random() ** 2 * 3
      rocks.push(
        new T.Matrix4().compose(
          vertex,
          new T.Quaternion().setFromEuler(new T.Euler(random(), random() * 6, random())),
          new T.Vector3(scale, scale * (0.46 + random() * 0.5), scale * 0.85),
        ),
      )
    }
    if (
      random() > grass * smooth(0.53, 0.84, normal.y) * (0.68 + patch * 0.65) ||
      count >= trees.instanceMatrix.count ||
      k + segments >= coords.count
    )
      continue
    // Barycentric scatter prevents regular rows of trees when seen from above.
    const next = (k + 1) % segments === 0 ? k + 1 - segments : k + 1
    const weight = random()
    stem.position.copy(vertex).lerp(neighbor.fromBufferAttribute(coords, next), random())
    stem.position.lerp(neighbor.fromBufferAttribute(coords, k + segments), weight * weight)
    stem.position.y -= 1.4
    const height = (6 + random() * 12) * (1 - (0.26 * y) / 210)
    const width = height * (0.14 + random() * 0.064),
      yaw = random() * Math.PI
    const light = 0.4 + random() * 0.55 + Math.max(0, normal.dot(sun)) * 0.42
    stem.scale.set(width, height, 1)
    tint.setRGB(light * 1.28, light, light * 0.79)
    for (let side = 0; side < 2; side++) {
      stem.rotation.y = yaw + (side * Math.PI) / 2
      stem.updateMatrix()
      trees.setMatrixAt(count, stem.matrix)
      trees.setColorAt(count++, tint)
    }
  }
  trees.count = count
  terrain.setAttribute('color', new T.Float32BufferAttribute(color, 3))
  const stones = new T.InstancedMesh(
    new T.IcosahedronGeometry(1),
    new T.MeshLambertMaterial({ color: 0x81766b, flatShading: true }),
    rocks.length,
  )
  rocks.forEach((matrix, index) => stones.setMatrixAt(index, matrix))
  scene.add(new T.Mesh(terrain, rockMaterial(random)), trees, stones)
}
