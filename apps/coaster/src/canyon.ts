import * as T from 'three'

// Contour lofts allow near-vertical faces and overhanging caps without
// spending the whole terrain budget on a densely subdivided height map.
export function canyon(scene: T.Scene): void {
  let seed = 1644
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const grain = Uint8Array.from({ length: 256 * 256 }, () => 256 * random())
  const noise = (a: number, b: number) => {
    const i = Math.floor(a),
      j = Math.floor(b)
    const x = T.MathUtils.smoothstep(a - i, 0, 1),
      y = T.MathUtils.smoothstep(b - j, 0, 1)
    const n = (s: number, t: number) => grain[((j + t) & 255) * 256 + ((i + s) & 255)]! / 127.5 - 1
    return T.MathUtils.lerp(T.MathUtils.lerp(n(0, 0), n(1, 0), x), T.MathUtils.lerp(n(0, 1), n(1, 1), x), y)
  }
  const texture = new T.DataTexture(grain, 256, 256, T.RedFormat)
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.minFilter = T.LinearMipmapLinearFilter
  texture.magFilter = T.LinearFilter
  texture.generateMipmaps = texture.needsUpdate = true
  const mat = new T.MeshBasicMaterial({ map: texture, side: T.DoubleSide })
  // Keep map on the material for disposal. Its values are noise samples,
  // never multiplied directly into the surface colour.
  mat.onBeforeCompile = (s) => {
    s.vertexShader =
      'varying vec3 rockPos; varying vec3 rockN;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n rockPos = position; rockN = normal;',
      )
    s.fragmentShader =
      'varying vec3 rockPos; varying vec3 rockN;\n' +
      s.fragmentShader.replace(
        '#include <map_fragment>',
        `
      vec3 p = rockPos;
      vec2 uv = vec2(p.x+.53*p.z, p.z-.4*p.x+p.y*.92);
      float r = texture2D(map,uv*.00068).r-.5;
      float grit = texture2D(map,uv*.0024).r*.6+texture2D(map,uv*.008).r*.4-.5;
      // Near-horizontal sediment layers with warped seams and dark runoff.
      float h = p.y+.009*p.x+.8*sin(p.z*.014)+r*1.2+grit*.54;
      float band = texture2D(map,vec2(.15,h*.00036)).r;
      float lamina = texture2D(map,vec2(.65,h*.0032)).r;
      float crack = texture2D(map,vec2(p.x*.00087+p.z*.00064,h*.00013)).r;
      float cap = smoothstep(.53,.85,band);
      vec3 base = mix(vec3(.365,.079,.033),vec3(.80,.321,.118),band);
      base=mix(base,vec3(.92,.548,.251),cap*.79);
      vec3 facet=normalize(cross(dFdx(p),dFdy(p)));
      vec3 N=normalize(mix(facet,rockN,.56));
      float sun=max(0.,dot(N,normalize(vec3(-.55,.38,-.72)))+.26*r+.25*grit);
      float ledge=smoothstep(.44,.92,N.y);
      base=mix(base,vec3(.77,.38,.153),ledge*.58);
      float streak = smoothstep(.05,.32,crack);
      float occ=.71+.29*smoothstep(0.,74.,p.y);
      vec3 fill=vec3(.54,.51,.55)+vec3(.30,.38,.47)*max(0.,N.y);
      float relief=(.72+.49*lamina+.28*r+.42*grit)*mix(.68,1.02,streak);
      diffuseColor.rgb = base * (fill*occ+vec3(1.32,.97,.57)*sun)*relief;
      diffuseColor.rgb += vec3(.046,.028,.04)*(1.-sun);
      diffuseColor.rgb *= .62+.38*smoothstep(0.,2.3,p.y);
      `,
      )
  }
  const positions: number[] = [],
    indices: number[] = []
  function loft(
    count: number,
    layers: number,
    outer: boolean,
    point: (u: number, v: number, j: number) => void,
  ) {
    const start = positions.length / 3
    for (let j = 0; j <= layers; j++) {
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2
        point(Math.sin(a), -Math.cos(a), j)
        if (j === layers) continue
        const k = start + j * count + i,
          l = start + j * count + ((i + 1) % count)
        if (outer) indices.push(k, l, k + count, l, l + count, k + count)
        else indices.push(k, k + count, l, l, k + count, l + count)
      }
    }
  }

  // Three receding ridges; leave a deep notch down the river axis.
  for (let tier = 0; tier < 3; tier++) {
    const layers = 48 - tier * 8
    loft(560 - tier * 96, layers, true, (u, v, j) => {
      const t = j / layers
      const offset = tier * 18.4
      const wall = noise(u * 6 + offset, v * 6)
      const mass = noise(u * 17, v * 17 + offset)
      const ravine = 1 - Math.abs(noise(9 * u, 9 * v + offset))
      const cut = ravine ** 5
      const opening = T.MathUtils.smoothstep(Math.abs(u + 0.1 * v), 0.04, 0.69)
      const distance = 1 / Math.max(Math.abs(u) / 165, Math.abs(v) / 262)
      const height =
        (tier === 0 ? 37 + opening * 109 : tier === 1 ? 194 + opening * 134 : 488) *
        (1 + 0.23 * wall + 0.1 * mass - 0.46 * cut)
      const shoulder =
        t * 0.48 +
        T.MathUtils.smoothstep(t, 0, 0.28) * 0.25 +
        T.MathUtils.smoothstep(t, 0.43, 0.55) * 0.17 +
        T.MathUtils.smoothstep(t, 0.72, 0.83) * 0.1
      const width = height * (tier === 0 ? 0.61 : 0.81)
      const base =
        tier === 0
          ? distance + 19 + 13 * wall + 8 * mass + cut * 45 + 90 * (1 - opening)
          : tier === 1
            ? 450 + 99 * wall + 41 * mass + 167 * cut + 260 * (1 - opening)
            : 872 + wall * 245 + mass * 108 + 201 * cut
      const edge = noise(u * 50 + t * 2, v * 50 + offset) + 0.48 * noise(u * 145, v * 145 + t * 3)
      const d = base + width * shoulder + edge * (tier + 1) * 4 + Math.sin(t * 55) * 1.1
      positions.push(u * d, height * t - 7 + edge * 1.6, v * d)
    })
  }

  // Isolated flat-topped sandstone towers. The low aprons merge into
  // neighbouring ridges; small satellites break up the skyline.
  function mesa(x: number, z: number, rx: number, rz: number, h: number) {
    const layers = 48
    loft(128, layers, false, (u, v, j) => {
      const t = j / layers
      const k = x * 0.123
      const outline = 1 / (Math.abs(u) ** 4 + Math.abs(v) ** 4) ** 0.25
      const groove =
        noise(u * 5 + k, v * 5) + 0.57 * noise(u * 13, v * 13 + k) + 0.2 * noise(u * 37 + t, v * 37)
      const small = noise(u * 21 + t * 4, v * 21 + t * 2)
      const talus = Math.max(0, 1 - t * 2.05) ** 1.43
      const bench =
        T.MathUtils.smoothstep(t, 0.49, 0.56) * 0.26 + T.MathUtils.smoothstep(t, 0.74, 0.81) * 0.12
      const r = (1.54 + talus * 1.22 - t * 0.29 - bench + groove * 0.21 + small * 0.048) * outline
      const cap = j === layers ? 0 : r
      positions.push(x + u * rx * cap, h * t - 8 + small * 1.28 + groove * 3, z + v * rz * cap)
    })
  }
  mesa(116, -555, 88, 79, 336)
  mesa(221, -509, 28, 37, 259)
  mesa(-205, -572, 100, 92, 269)
  mesa(-106, -500, 32, 51, 183)
  mesa(507, -31, 72, 130, 385)
  mesa(-550, 108, 86, 63, 362)
  mesa(-104, 575, 88, 92, 276)
  mesa(192, 624, 104, 102, 348)

  const surface = new T.BufferGeometry()
  surface.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  surface.setIndex(indices)
  surface.computeVertexNormals()
  scene.add(new T.Mesh(surface, mat))
}
