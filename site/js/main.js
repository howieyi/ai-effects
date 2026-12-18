// kim · AI Effects 作品集 —— 首屏水波、卡片实时预览与滚动显现
import * as THREE from "../vendor/three.module.js";

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* =========================================================
   1. 首屏 3D 水波
   ========================================================= */
function initWave() {
  const canvas = document.getElementById("gl");
  const hero = document.getElementById("top");
  if (!canvas || !hero) return;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  } catch {
    document.body.classList.add("no-webgl");
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 220);
  camera.position.set(0, 2.4, 12);
  camera.lookAt(0, 0.4, -8);

  const uniforms = {
    uTime: { value: 0 },
    uMouse: { value: new THREE.Vector2(0, -6) },
    uRipple: { value: 0 },
    uFade: { value: 1 },
    uColorLow: { value: new THREE.Color("#04133c") },
    uColorHigh: { value: new THREE.Color("#2f7dff") },
    uColorSky: { value: new THREE.Color("#8fdcff") },
  };

  const geometry = new THREE.PlaneGeometry(120, 70, 260, 150);
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, 0, -22);

  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform vec2 uMouse;
      uniform float uRipple;
      varying vec2 vUv;
      varying float vHeight;
      varying float vDepth;
      varying vec3 vNormal;
      varying vec3 vWorld;

      float wave(vec2 p, float t) {
        float h = 0.0;
        h += sin(p.x * 0.21 + t * 0.65) * 0.95;
        h += sin(p.y * 0.29 - t * 0.48) * 0.65;
        h += sin((p.x * 0.6 + p.y * 0.8) * 0.4 + t * 0.85) * 0.38;
        h += sin((p.x * -0.5 + p.y * 0.9) * 0.72 - t * 1.25) * 0.2;
        h += sin(p.x * 1.7 + p.y * 1.3 + t * 1.9) * 0.06;
        float d = distance(p, uMouse);
        h += sin(d * 1.3 - t * 4.2) * exp(-d * 0.14) * 1.25 * uRipple;
        return h;
      }

      void main() {
        vUv = uv;
        vec3 p = position;
        float h = wave(p.xz, uTime);
        // 有限差分求法线，水面才有明暗和高光
        float e = 0.28;
        float hx = wave(p.xz + vec2(e, 0.0), uTime);
        float hz = wave(p.xz + vec2(0.0, e), uTime);
        p.y += h;
        vHeight = h;
        vNormal = normalize(vec3(h - hx, e, h - hz));
        vec4 world = modelMatrix * vec4(p, 1.0);
        vWorld = world.xyz;
        vec4 mv = viewMatrix * world;
        vDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColorLow;
      uniform vec3 uColorHigh;
      uniform vec3 uColorSky;
      uniform float uFade;
      varying vec2 vUv;
      varying float vHeight;
      varying float vDepth;
      varying vec3 vNormal;
      varying vec3 vWorld;

      void main() {
        vec3 n = normalize(vNormal);
        vec3 v = normalize(cameraPosition - vWorld);
        float fresnel = pow(1.0 - max(dot(n, v), 0.0), 3.0);

        // 低角度的侧逆光，在朝向镜头的浪尖上打出高光
        vec3 lightDir = normalize(vec3(0.28, 0.42, -0.86));
        float spec = pow(max(dot(reflect(-lightDir, n), v), 0.0), 95.0);

        float crest = smoothstep(-1.7, 2.0, vHeight);
        vec3 color = mix(uColorLow, uColorHigh, crest * 0.8);
        color += uColorSky * fresnel * 0.5;
        color += vec3(0.86, 0.97, 1.0) * spec * 1.1;

        vec2 grid = vUv * vec2(180.0, 105.0);
        vec2 g = abs(fract(grid - 0.5) - 0.5) / fwidth(grid);
        float line = 1.0 - min(min(g.x, g.y), 1.0);
        color += uColorSky * line * 0.16;

        float edge = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x)
                   * smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.8, vUv.y);
        float fog = 1.0 - smoothstep(20.0, 70.0, vDepth);
        float nearFade = smoothstep(0.6, 5.0, vDepth);
        float alpha = (0.86 + line * 0.1) * edge * fog * nearFade * uFade;

        gl_FragColor = vec4(color, alpha);
      }
    `,
  });

  const surface = new THREE.Mesh(geometry, material);
  scene.add(surface);

  // ---- 鼠标涟漪：把指针投影到水面上 ----
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const waterPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hit = new THREE.Vector3();
  const mouseTarget = new THREE.Vector2(0, -6);
  let rippleTarget = 0;

  window.addEventListener(
    "pointermove",
    (e) => {
      ndc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      if (raycaster.ray.intersectPlane(waterPlane, hit)) {
        mouseTarget.set(hit.x, hit.z);
        rippleTarget = 1;
      }
    },
    { passive: true },
  );
  window.addEventListener("pointerleave", () => (rippleTarget = 0));

  let scrollP = 0;
  let heroH = window.innerHeight;
  function applyLayout() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // 窄屏时把镜头拉远一点，水面不至于挤成一条线
    camera.fov = w < 720 ? 54 : 42;
    camera.updateProjectionMatrix();
    heroH = hero.offsetHeight || h;
    scrollP = clamp(window.scrollY / (heroH * 0.9), 0, 1);
  }
  window.addEventListener("resize", applyLayout);
  window.addEventListener("scroll", () => (scrollP = clamp(window.scrollY / (heroH * 0.9), 0, 1)), { passive: true });
  applyLayout();

  const startedAt = performance.now();
  let last = startedAt;

  function frame(now = performance.now()) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    uniforms.uTime.value = reducedMotion ? 3 : (now - startedAt) / 1000;

    uniforms.uMouse.value.lerp(mouseTarget, 1 - Math.pow(0.001, dt));
    uniforms.uRipple.value += (rippleTarget - uniforms.uRipple.value) * (1 - Math.pow(0.02, dt));

    const fade = Math.pow(1 - scrollP, 1.4);
    uniforms.uFade.value = fade;
    surface.position.y = -scrollP * 3.2;

    renderer.render(scene, camera);
    if (!reducedMotion) requestAnimationFrame(frame);
  }

  if (reducedMotion) {
    frame();
    window.addEventListener("resize", () => frame());
    window.addEventListener("scroll", () => frame(), { passive: true });
  } else {
    requestAnimationFrame(frame);
  }
}

/* =========================================================
   2. 卡片实时预览：悬停时把独立部署的作品装进卡片
   ========================================================= */
function initPreviews() {
  // 触屏设备不做实时预览，直接给「进入体验」
  if (window.matchMedia("(hover: none)").matches) return;

  let active = null;
  let timer = 0;

  function fit(frame, box) {
    const scale = box.width / 1440;
    frame.style.transform = `scale(${scale})`;
  }

  function show(card) {
    if (active === card) return;
    hide();
    const box = card.querySelector(".work__frame");
    if (!box) return;
    const frame = document.createElement("iframe");
    frame.className = "work__preview";
    frame.src = card.dataset.demo;
    frame.title = "";
    frame.setAttribute("aria-hidden", "true");
    frame.tabIndex = -1;
    frame.setAttribute("allow", "camera; fullscreen");
    box.appendChild(frame);
    fit(frame, box.getBoundingClientRect());
    const observer = new ResizeObserver(() => fit(frame, box.getBoundingClientRect()));
    observer.observe(box);
    frame._observer = observer;
    card.classList.add("is-live");
    active = card;
  }

  function hide() {
    if (!active) return;
    const frame = active.querySelector(".work__preview");
    if (frame) {
      frame._observer?.disconnect();
      frame.remove();
    }
    active.classList.remove("is-live");
    active = null;
  }

  document.querySelectorAll(".work[data-demo]").forEach((card) => {
    card.addEventListener("pointerenter", (e) => {
      if (e.pointerType !== "mouse") return;
      clearTimeout(timer);
      timer = setTimeout(() => show(card), 160);
    });
    card.addEventListener("pointerleave", () => {
      clearTimeout(timer);
      hide();
    });
  });

  // 页面切到后台时释放预览，避免后台空跑 WebGL
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) hide();
  });
}

/* =========================================================
   3. 滚动显现与导航
   ========================================================= */
function initReveal() {
  const items = document.querySelectorAll(".reveal");
  if (reducedMotion || !("IntersectionObserver" in window)) {
    items.forEach((el) => el.classList.add("is-in"));
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-in");
        io.unobserve(entry.target);
      });
    },
    { threshold: 0.12, rootMargin: "0px 0px -8% 0px" },
  );
  items.forEach((el) => io.observe(el));
}

function initNav() {
  const nav = document.getElementById("nav");
  if (!nav) return;
  const update = () => nav.classList.toggle("is-scrolled", window.scrollY > 24);
  window.addEventListener("scroll", update, { passive: true });
  update();
}

initWave();
initPreviews();
initReveal();
initNav();
