import { splash } from "./splash";
import * as T from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { label } from "./label";
import { createCan } from "./can";
import { fruit } from "./fruit";
import { flavors } from "./flavors";
import { water } from "./water";

const clamp = T.MathUtils.clamp;
const smooth = (n: number) => T.MathUtils.smoothstep(n, 0, 1);
const now = () => performance.now() / 1000;
export function stage(
  canvas: HTMLCanvasElement,
  onChange: (i: number) => void,
  hit: () => void,
) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    premultipliedAlpha: false,
  });
  const scene = new T.Scene();
  const room = new RoomEnvironment();
  const pmrem = new T.PMREMGenerator(renderer);
  const env = pmrem.fromScene(room, 0.025);
  scene.environment = env.texture;
  scene.environmentIntensity = 0.54;
  room.dispose();
  pmrem.dispose();
  const soft = new T.DirectionalLight(0xfff9f4, 1.08);
  soft.position.set(-4, 6, 4);
  scene.add(soft, new T.HemisphereLight(0xffffff, 0xffdcdf, 0.27));
  const maps = flavors.map((_, i) => {
    const map = new T.CanvasTexture(label(i));
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    return map;
  });
  const can = createCan(maps[0]!);
  scene.add(can);
  const print = (
    can.getObjectByName("label") as T.Mesh<
      T.BufferGeometry,
      T.MeshStandardMaterial
    >
  ).material;
  const camera = new T.PerspectiveCamera(31, 1, 0.1, 50);
  camera.position.z = 10.82;
  renderer.setSize(144, 292, false);
  camera.aspect = 144 / 292;
  camera.fov = 20;
  camera.updateProjectionMatrix();
  can.rotation.x = 0.09;
  can.scale.set(0.855,1,0.855);
  const images = maps.map((map) => {
    print.map = map;
    renderer.render(scene, camera);
    return canvas.toDataURL();
  });
  print.map = maps[0]!;
  camera.fov = 31;
  const floating = flavors.map((_, i) => fruit(i));
  floating.forEach((parts) => scene.add(...parts));
  const drops = new T.InstancedMesh(
    new T.SphereGeometry(1, 7, 5),
    new T.MeshStandardMaterial({
      metalness: 0.35,
      roughness: 0.12,
      transparent: true,
      opacity: 0.76,
    }),
    360,
  );
  drops.frustumCulled = false;
  scene.add(drops);
  const crown = splash();
  scene.add(crown.mesh);
  const dummy = new T.Object3D();
  const jets = Array.from({ length: drops.count }, () => ({
    angle: Math.random() * 6.283,
    velocity: 1 + Math.random() * 5,
    up: 1 + Math.random() * 6.4,
    size: 0.006 + 0.026 * Math.random(),
  }));
  const target = new T.WebGLRenderTarget(1, 1, { samples: 2 });
  const uniforms = {
    time: { value: 0 },
    aspect: { value: 1 },
    soda: { value: new T.Color() },
    center: { value: new T.Vector2() },
    objects: { value: target.texture },
    flood: { value: 0 },
    impact: { value: 10 },
    energy: { value: 0 },
    scale: { value: 1 },
  };
  const pass = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms,
      fragmentShader: water,
      vertexShader:
        "varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}",
    }),
  );
  const quadCamera = new T.Camera();
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    const ratio = Math.min(
      devicePixelRatio,
      1.75,
      Math.sqrt(2600000 / (w * h)),
    );
    renderer.setSize(Math.round(w * ratio), Math.round(h * ratio), false);
    target.setSize(canvas.width, canvas.height);
    uniforms.aspect.value = camera.aspect = w / h;
    camera.updateProjectionMatrix();
    uniforms.scale.value =
      w / h < 0.93
        ? Math.min(0.78, (w / h) * 1.38)
        : Math.min(1, (w / h) * 0.79);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  let selected = 0,
    next = 0,
    start = -100,
    last = now(),
    impact = -10,
    force = 0,
    spin = 0;
  let x = 0,
    y = 0,
    dx = 0,
    dy = 0,
    dragging = false,
    ox = 0,
    oy = 0;
  const nextColor = new T.Color();
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  function select(i: number) {
    if (i === next || dragging) return;
    if (i === selected) {
      start = -100;
      next = i;
      uniforms.soda.value.set(flavors[i]!.color).convertLinearToSRGB();
      return;
    }
    next = i;
    start = now() - (reduced.matches ? 2.6 : 0);
    x = y = dx = dy = spin = 0;
    impact = -10;
  }
  uniforms.soda.value.set(flavors[0]!.color).convertLinearToSRGB();
  const pointer = (e: PointerEvent) =>
    [
      ((e.clientX - canvas.clientWidth / 2) * 6) / canvas.clientHeight,
      ((canvas.clientHeight * 0.59 - e.clientY) * 6) / canvas.clientHeight,
    ] as const;
  canvas.onpointerdown = (e) => {
    if (now() - start < 1.6 || dragging) return;
    const [a, b] = pointer(e);
    if (
      Math.abs(a - x) > 1.2 * uniforms.scale.value ||
      Math.abs(b - y) > 2 * uniforms.scale.value
    )
      return;
    dragging = true;
    ox = a - x;
    oy = b - y;
    canvas.setPointerCapture(e.pointerId);
    canvas.style.cursor = "grabbing";
  };
  canvas.onpointermove = (e) => {
    const [a, b] = pointer(e);
    if (!dragging) {
      canvas.style.cursor =
        Math.abs(a - x) < uniforms.scale.value &&
        Math.abs(b - y) < 1.8 * uniforms.scale.value
          ? "grab"
          : "default";
      return;
    }
    const bound = Math.max(0.2, camera.aspect * 3 - 0.8);
    const tx = clamp(a - ox, -bound, bound),
      ty = clamp(b - oy, -0.84, 2.5);
    dx = clamp((tx - x) * 24, -8, 8);
    dy = clamp((ty - y) * 24, -8, 8);
    force = Math.min(1, force + Math.hypot(tx - x, ty - y) * 0.4);
    spin += (tx - x) * 0.86;
    x = tx;
    y = ty;
  };
  canvas.onlostpointercapture = () => {
    if (!dragging) return;
    dragging = false;
    canvas.style.cursor = "grab";
    impact = now() + Math.max(0, y) * 0.113;
    hit();
  };
  let frame = 0;
  function animate() {
    frame = requestAnimationFrame(animate);
    const n = now(),
      rawDt = n - last,
      dt = Math.min(0.035, rawDt),
      elapsed = n - start;
    last = n;
    const s = uniforms.scale.value,
      t = reduced.matches ? 0 : n;
    const flood =
      smooth(elapsed / 0.53) * (1 - smooth((elapsed - 0.68) / 0.68));
    uniforms.flood.value = flood;
    if (selected !== next) {
      uniforms.soda.value
        .set(flavors[selected]!.color)
        .convertLinearToSRGB()
        .lerp(
          nextColor.set(flavors[next]!.color).convertLinearToSRGB(),
          smooth(elapsed / 0.33),
        );
    }
    if (elapsed >= 0.52 && selected !== next) {
      selected = next;
      print.map = maps[selected]!;
      onChange(selected);
      impact = start + 1.65;
    }
    if (elapsed >= 1.65 && elapsed - rawDt < 1.65 && !reduced.matches) hit();
    const age = n - impact;
    if (!dragging) {
      dx += (-x * 46 - 8 * dx) * dt;
      dy += (-y * 88 - 8 * dy) * dt;
      x += dx * dt;
      y += dy * dt;
      spin *= Math.exp(-3 * dt);
    }
    force *= Math.exp(-1.88 * dt);
    const kick =
      age >= 0 && age < 4 && !reduced.matches ? Math.exp(-1.36 * age) : 0;
    const entry =
      elapsed >= 0.52 && elapsed < 1.65
        ? 6 * (1 - Math.pow(Math.max(0, (elapsed - 1.15) * 2), 2))
        : 0;
    can.scale.set(0.855 * s, s, 0.855 * s);
    can.position.set(
      x,
      -0.52 +
        y +
        entry +
        (1 - s) * 0.3 +
        0.035 * Math.sin(t * 2) -
        kick * 0.48 * Math.sin(age * 9),
      0,
    );
    can.rotation.set(
      0.104 + 0.035 * Math.cos(t * 1.41) + dy * 0.02,
      spin + Math.sin(t * 0.92) * 0.125,
      -0.035 * Math.cos(t * 1.24) -
        x * 0.22 -
        dx * 0.026 +
        (selected % 2 ? 1 : -1) * kick * 0.94 * Math.sin(age * 5),
    );
    uniforms.center.value.set(
      0.5 + x / (6 * camera.aspect),
      0.5 + can.position.y / 6,
    );
    uniforms.time.value = t;
    uniforms.impact.value = kick ? age : 8;
    uniforms.energy.value = force + kick;
    canvas.parentElement!.style.setProperty(
      "--shake",
      String(force + kick * 0.5),
    );
    floating.forEach((parts, i) =>
      parts.forEach((part, j) => {
        part.visible = i === selected;
        if (!part.visible) return;
        const side = [-0.36, 0.33, -0.16, 0.21, 0.425, -0.28, 0.37, -0.433][j]!;
        const z = [0.74, -0.4, -1, 0.87, 0.25, -0.6, 1.25, 1.1][j]!;
        part.scale.setScalar(s * (0.89 + 0.23 * Math.cos(j * 5)));
        part.position.set(
          side * 6 * camera.aspect * (1 - z / 10.82) +
            s * 0.16 * Math.sin(t * 0.7 + j) +
            side * kick,
          -0.99 +
            0.19 * Math.sin(j * 17) +
            0.045 * Math.sin(t * 2 + j) +
            kick * Math.abs(Math.sin(age * 6)) * (1 + j * 0.12) +
            entry * 0.48,
          z,
        );
        part.rotation.set(
          0.32 +
            0.19 * Math.sin(t + j) +
            0.19 * Math.cos(17 * j) +
            kick * age * 9,
          j * 13 + t * 0.12,
          0.11 * Math.cos(t + j),
        );
      }),
    );
    crown.update(kick ? age : 0, x, s, uniforms.soda.value);
    drops.visible = kick > 0 && age < 1.18;
    if (drops.visible) {
      jets.forEach(({ angle, velocity, up, size }, i) => {
        const r = (0.74 + velocity * age) * s;
        const h = age * (up - 7.5 * age);
        dummy.position.set(
          x * 0.5 + r * Math.cos(angle),
          -1 + h * s,
          r * Math.sin(angle) * 0.64,
        );
        dummy.scale.setScalar(h > 0 ? size * s : 0);
        dummy.scale.y *= 1 + Math.abs(up - 15 * age) * 0.29;
        dummy.updateMatrix();
        drops.setMatrixAt(i, dummy.matrix);
      });
      drops.instanceMatrix.needsUpdate = true;
    }
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(pass, quadCamera);
  }
  animate();
  return {
    images,
    select,
    dispose() {
      cancelAnimationFrame(frame);
      observer.disconnect();
      scene.traverse((obj) => {
        if (obj instanceof T.Mesh) {
          obj.geometry.dispose();
          for (const material of [obj.material].flat()) {
            material.map?.dispose();
            material.dispose();
          }
        }
      });
      maps.forEach((m) => m.dispose());
      drops.dispose();
      env.dispose();
      pass.material.dispose();
      pass.geometry.dispose();
      target.dispose();
      renderer.dispose();
    },
  };
}
