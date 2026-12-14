import React, { useCallback, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { KOMA_CAST } from "./data/cast.js";
import { KomaStage } from "./three/KomaStage.js";
import { HomeView } from "./components/HomeView.js";
import { CastView } from "./components/CastView.js";
import { LookView } from "./components/LookView.js";
import { BagDrawer } from "./components/BagDrawer.js";
import {
  money,
  type BagEntry,
  type CharacterSnapshot,
  type KomaView,
  type ResolvedFrames,
} from "./ui/types.js";

const tmp = new THREE.Vector3();

/**
 * 界面层：导航、三段视图的内容、头像栈、商品面板与购物袋。
 * 3D 舞台自己持有动画状态，这里只负责把「目标值」推进去，并接收舞台回调。
 */
export const App: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hoverTagRef = useRef<HTMLDivElement>(null);
  const hotspotRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<KomaStage | null>(null);

  const [view, setView] = useState<KomaView>("home");
  const [active, setActive] = useState(0);
  const [hoverIndex, setHoverIndex] = useState(-1);
  const [focusKey, setFocusKey] = useState<string | null>(null);
  const [hotspotOn, setHotspotOn] = useState(false);
  const [hotspotLabel, setHotspotLabel] = useState("");
  const [bag, setBag] = useState<BagEntry[]>([]);
  const [added, setAdded] = useState<Record<string, boolean>>({});
  const [bumpKey, setBumpKey] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [loaderText, setLoaderText] = useState("LOADING THE CAST");
  const [loadRatio, setLoadRatio] = useState(0);
  const [loaderError, setLoaderError] = useState<string | null>(null);
  const [snapshots, setSnapshots] = useState<CharacterSnapshot[]>([]);
  const [castRoll, setCastRoll] = useState(0);
  const [lookRoll, setLookRoll] = useState(0);
  const [booted, setBooted] = useState(false);

  const viewRef = useRef<KomaView>("home");
  const focusKeyRef = useRef<string | null>(null);
  const framesRef = useRef<ResolvedFrames[]>([]);
  const drawerRef = useRef(false);
  const toastTimer = useRef<number | null>(null);
  const flashTimers = useRef(new Map<string, number>());
  /** applyFocus 的稳定引用，供早于它定义的回调调用 */
  const applyFocusRef = useRef<(key: string | null) => void>(() => {});
  /** 单人页被「点住」的部位（单品 id）：点一下锁定推镜，再点一下取消 */
  const pinnedPartRef = useRef<string | null>(null);

  // ---------- 视图切换 ----------

  const go = useCallback((next: KomaView, index?: number) => {
    const stage = stageRef.current;
    if (!stage) return;
    const target = index ?? stage.active;

    focusKeyRef.current = null;
    setFocusKey(null);
    setHotspotOn(false);
    pinnedPartRef.current = null;
    stage.setFocus(null);
    stage.swapTo = null;
    stage.swapping = false;

    if (next === "home") {
      stage.setMode("home");
      stage.setTint(null);
      stage.setBackdrop("KOMA");
    } else if (next === "cast") {
      stage.setMode("cast", target);
      stage.setTint(null);
      stage.setBackdrop("THE CAST");
      setCastRoll((k) => k + 1);
    } else {
      const character = KOMA_CAST[target];
      if (!character) return;
      stage.setMode("look", target);
      stage.setTint(character.tint);
      stage.setBackdrop(character.name, { color: "#ffffff", dots: false });
      setLookRoll((k) => k + 1);
    }

    viewRef.current = next;
    setView(next);
    setActive(target);
    stage.hover = -1;
    setHoverIndex(-1);
  }, []);

  /** 单人页里换角色：先退回转盘让舞台转过去，再推进新角色 */
  const stepLook = useCallback((dir: number) => {
    const stage = stageRef.current;
    if (!stage || stage.swapping) return;
    const n = KOMA_CAST.length;
    const next = (stage.active + dir + n) % n;
    const character = KOMA_CAST[next];
    if (!character) return;
    stage.swapLook(next);
    stage.setBackdrop(character.name, { color: "#ffffff", dots: false });
    stage.setTint(character.tint);
    // 换人后旧角色的部位聚焦不再成立
    pinnedPartRef.current = null;
    applyFocusRef.current(null);
    setActive(next);
    setLookRoll((k) => k + 1);
  }, []);

  /** 转盘转到新模特 / 单人页换人完成 */
  const handleActive = useCallback((index: number) => {
    setActive(index);
    setCastRoll((k) => k + 1);
  }, []);

  /** 点击模特（未拖拽） */
  const handlePick = useCallback(
    (index: number) => {
      const stage = stageRef.current;
      if (!stage) return;
      if (viewRef.current === "home") {
        go("look", index);
      } else if (viewRef.current === "cast") {
        if (index === stage.active) go("look", index);
        else stage.goTo(index);
      }
    },
    [go]
  );

  /** 首页横向拖拽 → 进转盘 */
  const handleHomeDrag = useCallback(
    (dir: number) => {
      const stage = stageRef.current;
      if (!stage) return;
      go(
        "cast",
        stage.hover >= 0 ? stage.hover : dir > 0 ? 0 : KOMA_CAST.length - 1
      );
    },
    [go]
  );

  // ---------- 单品聚焦 ----------

  const applyFocus = useCallback((key: string | null) => {
    if (key === focusKeyRef.current) return;
    focusKeyRef.current = key;
    setFocusKey(key);

    const stage = stageRef.current;
    if (!stage) return;
    if (!key) {
      stage.setFocus(null);
      setHotspotOn(false);
      return;
    }
    const [cid, pid = ""] = key.split(":");
    const charIndex = KOMA_CAST.findIndex((c) => c.id === cid);
    const product = KOMA_CAST[charIndex]?.products.find((p) => p.id === pid);
    const frame = framesRef.current[charIndex]?.[pid];
    if (!product || !frame) return;
    stage.setFocus(frame, product.id);
    setHotspotLabel(`${product.name} · ${money(product.price)}`);
    setHotspotOn(true);
  }, []);

  applyFocusRef.current = applyFocus;

  /** 单人页：鼠标悬停到模特身上的部位 → 推镜到该部位并高亮对应商品 */
  const handleHoverPart = useCallback((productId: string | null) => {
    // 已经被点住时，悬停不再改变焦点
    if (pinnedPartRef.current) return;
    if (!productId) {
      // 指针离开画布：取消部位聚焦
      applyFocusRef.current(null);
      return;
    }
    const stage = stageRef.current;
    const entry = stage?.chars[stage.active];
    if (!entry) return;
    applyFocusRef.current(`${entry.def.id}:${productId}`);
  }, []);

  /** 单人页：点击模特身上的部位 = 锁定推镜，再点一次取消 */
  const handlePickPart = useCallback((productId: string | null) => {
    if (!productId) return;
    const stage = stageRef.current;
    const entry = stage?.chars[stage.active];
    if (!entry) return;
    const key = `${entry.def.id}:${productId}`;
    if (pinnedPartRef.current === productId) {
      pinnedPartRef.current = null;
      applyFocusRef.current(null);
      return;
    }
    pinnedPartRef.current = productId;
    applyFocusRef.current(key);
  }, []);

  /** 商品列表上的悬停/点击：让位给商品，解除部位的锁定 */
  const handleCardFocus = useCallback((key: string | null) => {
    pinnedPartRef.current = null;
    applyFocusRef.current(key);
  }, []);

  // ---------- 购物袋 ----------

  const openBag = useCallback(() => {
    drawerRef.current = true;
    setDrawerOpen(true);
  }, []);

  const closeBag = useCallback(() => {
    drawerRef.current = false;
    setDrawerOpen(false);
  }, []);

  const showToast = useCallback((text: string) => {
    setToast(text);
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const addToBag = useCallback((key: string) => {
    const [cid, pid] = key.split(":");
    const charIndex = KOMA_CAST.findIndex((c) => c.id === cid);
    const character = KOMA_CAST[charIndex];
    const product = character?.products.find((p) => p.id === pid);
    if (!character || !product) return;

    setBag((prev) => {
      const next = [...prev];
      const idx = next.findIndex((item) => item.key === key);
      const current = next[idx];
      if (current) next[idx] = { ...current, qty: current.qty + 1 };
      else next.push({ key, charIndex, product, look: character.name, qty: 1 });
      return next;
    });

    setAdded((prev) => ({ ...prev, [key]: true }));
    const timers = flashTimers.current;
    const pending = timers.get(key);
    if (pending !== undefined) window.clearTimeout(pending);
    timers.set(
      key,
      window.setTimeout(() => {
        setAdded((prev) => ({ ...prev, [key]: false }));
        timers.delete(key);
      }, 900)
    );

    setBumpKey((k) => k + 1);
  }, []);

  const addLook = useCallback(
    (index: number) => {
      const character = KOMA_CAST[index];
      if (!character) return;
      setBag((prev) => {
        const next = [...prev];
        for (const product of character.products) {
          const key = `${character.id}:${product.id}`;
          const idx = next.findIndex((item) => item.key === key);
          const current = next[idx];
          if (current) next[idx] = { ...current, qty: current.qty + 1 };
          else {
            next.push({
              key,
              charIndex: index,
              product,
              look: character.name,
              qty: 1,
            });
          }
        }
        return next;
      });
      setBumpKey((k) => k + 1);
      openBag();
    },
    [openBag]
  );

  const updateQty = useCallback((key: string, delta: number) => {
    setBag((prev) =>
      prev
        .map((item) =>
          item.key === key ? { ...item, qty: item.qty + delta } : item
        )
        .filter((item) => item.qty > 0)
    );
  }, []);

  const reserve = useCallback(() => {
    if (!bag.length) {
      showToast("YOUR BAG IS EMPTY");
      return;
    }
    closeBag();
    showToast("LOOK RESERVED — DEMO STOREFRONT");
  }, [bag, closeBag, showToast]);

  // ---------- 启动：等字体 → 建舞台 → 载模特 → 截图 → 进视图 ----------

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let cancelled = false;
    let raf = 0;
    let stage: KomaStage | null = null;
    let last = 0;

    const updateOverlay = (current: KomaStage) => {
      if (viewRef.current === "home" && current.hover >= 0) {
        const entry = current.chars[current.hover];
        if (entry) {
          const p = current.project(
            tmp.set(0, entry.height + 0.08, 0).applyMatrix4(entry.group.matrixWorld)
          );
          const el = hoverTagRef.current;
          if (el) {
            el.style.translate = `${p.x}px ${p.y}px`;
            el.style.transform = "translate(-50%, -100%)";
          }
        }
      }

      const key = focusKeyRef.current;
      if (key && viewRef.current === "look") {
        const entry = current.chars[current.active];
        const [cid, pid = ""] = key.split(":");
        const charIndex = KOMA_CAST.findIndex((c) => c.id === cid);
        const frame = framesRef.current[charIndex]?.[pid];
        if (entry && frame) {
          const pos = current.project(
            tmp
              .set(frame.x ?? 0, frame.y * entry.height, 0.16)
              .applyMatrix4(entry.group.matrixWorld)
          );
          const el = hotspotRef.current;
          if (el) el.style.translate = `${pos.x}px ${pos.y}px`;
        }
      }
    };

    const frame = (now: number) => {
      if (cancelled || !stage) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      stage.tick(dt);
      updateOverlay(stage);
      raf = requestAnimationFrame(frame);
    };

    const handleResize = () => stage?.resize();

    const onCanvasMove = (event: PointerEvent) => {
      if (!stage || stage.dragging) return;
      const hit = stage.pick(event.clientX, event.clientY);
      if (hit !== stage.hover) {
        stage.hover = hit;
        setHoverIndex(hit);
      }
    };
    const onCanvasLeave = () => {
      if (!stage || stage.dragging) return;
      stage.hover = -1;
      setHoverIndex(-1);
    };
    const onCanvasDown = () => setDragging(true);
    const onWindowUp = () => setDragging(false);

    const boot = async () => {
      // 背景大字与转盘刻度是画在 canvas 贴图上的，所以先等字体就绪
      try {
        await Promise.all([
          document.fonts.load('900 64px "Unbounded"'),
          document.fonts.load('700 16px "Space Mono"'),
          document.fonts.load('400 16px "Inter"'),
        ]);
      } catch {
        /* 字体加载失败时退回系统字体 */
      }
      if (cancelled) return;

      try {
        stage = new KomaStage(canvas, {
          onActive: handleActive,
          onPick: handlePick,
          onHomeDrag: handleHomeDrag,
          onHoverPart: handleHoverPart,
          onPickPart: handlePickPart,
        });
      } catch (err) {
        console.error(err);
        setLoaderError("WEBGL IS NOT AVAILABLE IN THIS BROWSER.");
        return;
      }
      stageRef.current = stage;
      (window as unknown as { __koma?: unknown }).__koma = {
        stage,
        app: {
          go,
          get view() {
            return viewRef.current;
          },
          get active() {
            return stage?.active ?? 0;
          },
        },
      };

      canvas.addEventListener("pointermove", onCanvasMove);
      canvas.addEventListener("pointerleave", onCanvasLeave);
      canvas.addEventListener("pointerdown", onCanvasDown);
      window.addEventListener("pointerup", onWindowUp);

      try {
        await stage.loadCharacters((ratio, done) => {
          setLoadRatio(ratio);
          setLoaderText(`LOADING THE CAST — ${done}/${KOMA_CAST.length}`);
        });
      } catch (err) {
        console.error(err);
        setLoaderError("A MODEL FAILED TO LOAD. CHECK THE CONSOLE.");
        return;
      }
      if (cancelled || !stage) return;

      // 头像与单品缩略图都直接从模型上截取，保证和 3D 里看到的一致
      const shots: CharacterSnapshot[] = [];
      const resolved: ResolvedFrames[] = [];
      for (const entry of stage.chars) {
        const headY = entry.character.headRatio;
        const thumbs: Record<string, string> = {};
        const frames: ResolvedFrames = {};
        const avatar = stage.snapshot(entry, { y: headY, h: 0.25, yaw: 0.3 }, 176, 176);
        for (const product of entry.def.products) {
          const frame = product.frame.head
            ? { ...product.frame, y: headY }
            : { ...product.frame, y: product.frame.y ?? 0.5 };
          frames[product.id] = frame;
          thumbs[product.id] = stage.snapshot(entry, frame, 184, 216);
        }
        shots.push({ avatar, thumbs });
        resolved.push(frames);
      }
      framesRef.current = resolved;
      setSnapshots(shots);
      setLoaderText("READY");
      setLoadRatio(1);
      setBooted(true);

      window.addEventListener("resize", handleResize);
      last = performance.now();
      raf = requestAnimationFrame(frame);

      // 调试入口：?view=cast&i=2 直接进入某个视图
      const query = new URLSearchParams(window.location.search);
      const requested = query.get("view");
      go(
        requested === "cast" || requested === "look" ? requested : "home",
        Number(query.get("i") ?? 0) || 0
      );
    };

    void boot();

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("pointerup", onWindowUp);
      canvas.removeEventListener("pointermove", onCanvasMove);
      canvas.removeEventListener("pointerleave", onCanvasLeave);
      canvas.removeEventListener("pointerdown", onCanvasDown);
      stageRef.current = null;
      stage?.dispose();
    };
  }, [go, handleActive, handlePick, handleHomeDrag, handleHoverPart, handlePickPart]);

  // ---------- 键盘：转盘页 ← → 换人、Enter 进入 LOOKS，Esc 逐级返回 ----------

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      const stage = stageRef.current;
      if (event.key === "Escape") {
        if (drawerRef.current) closeBag();
        else if (viewRef.current === "look") go("cast");
        else if (viewRef.current === "cast") go("home");
      } else if (viewRef.current === "cast" && !drawerRef.current && stage) {
        if (event.key === "ArrowLeft") stage.step(-1);
        if (event.key === "ArrowRight") stage.step(1);
        if (event.key === "Enter") go("look", stage.active);
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [go, closeBag]);

  const bagCount = bag.reduce((sum, item) => sum + item.qty, 0);
  const subtotal = bag.reduce(
    (sum, item) => sum + item.qty * item.product.price,
    0
  );
  const hoverOn = view === "home" && hoverIndex >= 0;
  const hoverName = hoverIndex >= 0 ? (KOMA_CAST[hoverIndex]?.name ?? "") : "";
  const dataView = booted ? view : "loading";

  return (
    <>
      <canvas
        id="stage"
        ref={canvasRef}
        className={[hoverIndex >= 0 ? "is-pointer" : "", dragging ? "is-drag" : ""]
          .join(" ")
          .trim()}
        aria-label="3D stage with the cast"
      />

      <div id="ui" data-view={dataView}>
        <header className="nav">
          <button
            className="brand"
            data-go="home"
            aria-label="KOMA home"
            onClick={() => go("home", 0)}
          >
            <span className="logo">KOMA</span>
            <span className="mark" aria-hidden="true">
              <i></i>
              <i></i>
            </span>
            <span className="sub mono">CHARACTER COUTURE · S01</span>
          </button>
          <nav className="tabs" aria-label="Views">
            <button
              data-tab="cast"
              className={view === "cast" ? "is-on" : ""}
              onClick={() => go("cast")}
            >
              THE CAST
            </button>
            <button
              data-tab="look"
              className={view === "look" ? "is-on" : ""}
              onClick={() => go("look")}
            >
              LOOKS
            </button>
          </nav>
          <button className="bag-btn" id="bagBtn" aria-label="Open bag" onClick={openBag}>
            <svg
              viewBox="0 0 24 24"
              width="18"
              height="18"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
            >
              <path d="M6 8h12l-1 12H7L6 8Z" />
              <path d="M9 8V6a3 3 0 0 1 6 0v2" />
            </svg>
            <span
              key={bumpKey}
              className={`count ${bumpKey > 0 ? "bump" : ""}`}
              id="bagCount"
            >
              {bagCount}
            </span>
          </button>
        </header>

        <HomeView
          hoverOn={hoverOn}
          hoverName={hoverName}
          hoverTagRef={hoverTagRef}
          onMeetCast={() => go("cast", 0)}
          onBrowseWardrobe={() => go("look", 0)}
        />

        <CastView
          active={active}
          snapshots={snapshots}
          rollKey={castRoll}
          onStep={(dir) => stageRef.current?.step(dir)}
          onGoTo={(index) => stageRef.current?.goTo(index)}
          onStepIn={() => go("look", stageRef.current?.active)}
          onShopLook={() => go("look", stageRef.current?.active)}
        />

        <LookView
          characterIndex={active}
          snapshots={snapshots}
          rollKey={lookRoll}
          focusKey={focusKey}
          hotspotOn={hotspotOn}
          hotspotLabel={hotspotLabel}
          added={added}
          bagCount={bagCount}
          hotspotRef={hotspotRef}
          onFocus={handleCardFocus}
          onAdd={addToBag}
          onBackToCast={() => go("cast")}
          onRotate={(delta) => stageRef.current?.rotateLook(delta)}
          onZoom={(factor) => stageRef.current?.zoomLook(factor)}
          onStepLook={stepLook}
          onBuyAll={() => addLook(stageRef.current?.active ?? active)}
        />

        <BagDrawer
          open={drawerOpen}
          items={bag}
          snapshots={snapshots}
          subtotal={subtotal}
          onClose={closeBag}
          onQty={updateQty}
          onReserve={reserve}
        />

        <div className={`toast mono ${toast ? "is-on" : ""}`} id="toast" role="status">
          {toast}
        </div>

        <div className="loader" id="loader">
          <div className="loader-inner">
            <p className="logo">KOMA</p>
            <p
              className={`mono ${loaderError ? "loader-error" : ""}`}
              id="loaderText"
            >
              {loaderError ?? loaderText}
            </p>
            <div className="bar" style={{ display: loaderError ? "none" : undefined }}>
              <i id="loaderBar" style={{ width: `${Math.round(loadRatio * 100)}%` }}></i>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};
