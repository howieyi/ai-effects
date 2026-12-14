import * as THREE from "three";

const tau = Math.PI * 2;
const radius = 0.84;
const lower = -1.6;
const upper = 1.51;

// 纵剖面从罐底向上绕制，接缝放在背面。
function lathe(profile: [number, number][], segments = 96) {
  return new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    segments,
    -Math.PI,
  );
}

function addLid(can: THREE.Group, alloy: THREE.Material) {
  const top = lathe([
    [0.83, upper],
    [0.827, 1.53],
    [0.815, 1.56],
    [0.74, 1.663],
    [0.716, 1.7],
    [0.713, 1.72],
    [0.717, 1.73],
    [0.736, 1.735],
    [0.745, 1.748],
    [0.745, 1.774],
    [0.738, 1.79],
    [0.72, 1.8],
    [0.697, 1.798],
    [0.681, 1.783],
    [0.677, 1.76],
    [0.666, 1.708],
    [0.65, 1.696],
    [0.632, 1.697],
    [0.616, 1.714],
    [0.612, 1.734],
    [0.6, 1.742],
    [0.585, 1.743],
    [0.563, 1.738],
    [0.55, 1.732],
    [0.536, 1.732],
    [0.526, 1.738],
    [0.515, 1.74],
    [0, 1.74],
  ]);
  can.add(new THREE.Mesh(top, alloy));

  // 冲压开口的刻痕和内层凸缘。
  const score = new THREE.Mesh(
    new THREE.TorusGeometry(0.205, 0.006, 6, 48),
    new THREE.MeshStandardMaterial({
      color: 0x575755,
      metalness: 0.68,
      roughness: 0.4,
    }),
  );
  score.rotation.x = -Math.PI / 2;
  score.position.set(0, 1.742, 0.307);
  score.scale.x = 1.26;
  can.add(score);
  const panel = new THREE.Mesh(
    lathe(
      [
        [0.19, 1.739],
        [0.175, 1.75],
        [0.148, 1.753],
        [0.133, 1.744],
        [0, 1.744],
      ],
      48,
    ),
    alloy,
  );
  panel.position.z = 0.307;
  panel.scale.x = 1.26;
  can.add(panel);

  const tab = new THREE.Shape();
  tab.moveTo(-0.18, 0.07);
  tab.bezierCurveTo(-0.22, 0.49, 0.22, 0.49, 0.18, 0.07);
  tab.lineTo(0.155, -0.126);
  tab.bezierCurveTo(0.147, -0.197, -0.147, -0.197, -0.155, -0.126);
  tab.closePath();
  const hole = new THREE.Path();
  hole.absellipse(0, 0.194, 0.113, 0.1, 0, tau, true);
  tab.holes.push(hole);
  const ring = new THREE.Mesh(
    new THREE.ExtrudeGeometry(tab, {
      depth: 0.014,
      bevelThickness: 0.007,
      bevelSize: 0.009,
      bevelSegments: 3,
    }),
    alloy,
  );
  ring.rotation.x = -Math.PI / 2 + 0.025;
  ring.position.y = 1.759;
  can.add(ring);
  can.add(
    new THREE.Mesh(
      lathe(
        [
          [0.074, 1.768],
          [0.074, 1.782],
          [0.06, 1.793],
          [0.041, 1.794],
          [0.029, 1.789],
          [0, 1.789],
        ],
        32,
      ),
      alloy,
    ),
  );
}

// 半透明水珠贴在罐壁上。用视空间法线模拟柔光箱的高光和水珠底部的聚光。
function condensation() {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vEye;
      void main() {
        mat3 basis = mat3(instanceMatrix);
        vec3 n = normal / vec3(dot(basis[0],basis[0]), dot(basis[1],basis[1]), dot(basis[2],basis[2]));
        vNormal = normalMatrix * basis * n;
        vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.);
        vEye = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying vec3 vNormal;
      varying vec3 vEye;
      void main() {
        vec3 n = normalize(vNormal);
        vec3 v = normalize(vEye);
        vec3 r = reflect(-v, n);
        float rim = pow(1.0 - clamp(dot(n,v), 0., 1.), 2.);
        float bright = smoothstep(.80, .98, dot(r, normalize(vec3(-.58,.72,.5))));
        float strip = smoothstep(.82, .98, dot(r, normalize(vec3(.91,.32,.3))));
        float glow = smoothstep(.38, .82, -n.y);
        float light = min(1., bright + .66 * strip + .58 * glow);
        float shade = .06 + .2 * max(0.,n.y) + .25 * rim;
        gl_FragColor = vec4(vec3(light), mix(shade, 1., light));
        #include <colorspace_fragment>
      }
    `,
  });
  const drops = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 8, 6),
    material,
    840,
  );
  const dummy = new THREE.Object3D();
  let seed = 97;
  function random() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  for (let i = 0; i < drops.count; i++) {
    const angle = tau * random();
    const y = random() * 2.92 - 1.5;
    const size = 0.007 + 0.039 * random() ** 4;
    const r = radius + size * 0.12;
    dummy.position.set(r * Math.sin(angle), y, r * Math.cos(angle));
    dummy.rotation.y = angle;
    dummy.scale.set(size, size * (1 + random() * 0.37), size * 0.68);
    dummy.updateMatrix();
    drops.setMatrixAt(i, dummy.matrix);
  }
  return drops;
}

export function createCan(map: THREE.Texture): THREE.Group {
  const can = new THREE.Group();
  const alloy = new THREE.MeshStandardMaterial({
    color: 0xc1c2c4,
    metalness: 0.91,
    roughness: 0.19,
  });
  const bottom = lathe([
    [0, -1.635],
    [0.18, -1.641],
    [0.35, -1.658],
    [0.51, -1.699],
    [0.563, -1.73],
    [0.58, -1.775],
    [0.595, -1.795],
    [0.62, -1.8],
    [0.647, -1.798],
    [0.662, -1.78],
    [0.671, -1.752],
    [0.685, -1.731],
    [0.78, -1.648],
    [0.81, -1.621],
    [0.824, lower],
  ]);
  can.add(new THREE.Mesh(bottom, alloy));
  const body = lathe([
    [0.824, lower],
    [0.833, -1.578],
    [0.839, -1.55],
    [radius, -1.52],
    [radius, -1.46],
    [radius, 1.378],
    [radius, 1.438],
    [0.838, 1.476],
    [0.83, upper],
  ]);
  // 按实际高度分配纹理，避免肩部的密集剖面挤压印刷图案。
  const { position, uv } = body.attributes;
  for (let i = 0; i < position!.count; i++) {
    uv!.setY(i, (position!.getY(i) - lower) / (upper - lower));
  }
  const label = new THREE.Mesh(
    body,
    new THREE.MeshStandardMaterial({
      map,
      roughness: 0.3,
      metalness: 0.24,
    }),
  );
  label.name = "label";
  can.add(label);
  addLid(can, alloy);
  can.add(condensation());
  return can;
}
