import { useRef, useState, useEffect, type CSSProperties } from "react";
import { createRoot } from "react-dom/client";
import { stage } from "./stage";
import { flavors } from "./flavors";
import Bag from "./Bag";
import "./style.css";

function App() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<ReturnType<typeof stage> | null>(null);
  const audio = useRef<AudioContext | null>(null);
  const [sound, setSound] = useState(false);
  const [index, setIndex] = useState(0);
  const [images, setImages] = useState<string[]>([]);
  const [cart, setCart] = useState<number[][]>([]);
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const [failed, setFailed] = useState(false);
  const f = flavors[index]!;
  function pop() {
    const ctx = audio.current;
    if (!ctx || ctx.state !== "running") return;
    for (let i = 0; i < 16; i++) {
      const osc = ctx.createOscillator(),
        gain = ctx.createGain(),
        t = ctx.currentTime + Math.random() * 0.35;
      const pitch = 320 + Math.random() * 780;
      osc.frequency.setValueAtTime(pitch, t);
      osc.frequency.exponentialRampToValueAtTime(pitch * 1.9, t + 0.055);
      gain.gain.setValueAtTime(0.043, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.083);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.09);
    }
  }
  function choose(i: number) {
    engine.current?.select(i);
    setMenu(false);
    pop();
  }
  useEffect(() => {
    try {
      engine.current = stage(canvas.current!, setIndex, pop);
      setImages(engine.current.images);
    } catch (error) {
      console.error(error);
      setFailed(true);
    }
    return () => {
      engine.current?.dispose();
      audio.current?.close();
    };
  }, []);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (open) return;
      if (e.key === "Escape") setMenu(false);
      if (e.key === "ArrowRight" || e.key === "ArrowLeft")
        choose((index + (e.key === "ArrowLeft" ? 3 : 1)) % 4);
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [index, open]);
  return (
    <main
      style={
        { "--ink": f.ink, "--tint": f.color, "--bg": f.bg } as CSSProperties
      }
    >
      <div className="poster">{f.fruit}汽水</div>
      <header>
        <strong>
          汽水铺<i>。</i>
        </strong>
        <button onClick={() => setMenu(!menu)} aria-expanded={menu}>
          全部口味 ﹀
        </button>
        <button
          className="audio"
          aria-pressed={sound}
          onClick={() => {
            const ctx = (audio.current ??= new AudioContext());
            if (sound) void ctx.suspend();
            else void ctx.resume().then(pop);
            setSound(!sound);
          }}
        >
          <span>{sound ? "ıⅠıⅠı" : "·····"}</span> 声音{sound ? "开" : "关"}
        </button>
        <button className="fridge" onClick={() => setOpen(true)}>
          冰箱 <b>{cart.length * 12}</b>
        </button>
        {menu && (
          <div className="menu">
            {flavors.map((v, i) => (
              <button key={i} onClick={() => choose(i)}>
                <img src={images[i]} alt="" />
                {v.city} · {v.brand}　{v.fruit}汽水
              </button>
            ))}
          </div>
        )}
      </header>
      <section className="copy" key={index} aria-live="polite">
        <small>●　0{index + 1} ／ 04　 —　 城市汽水系列</small>
        <h1>{f.fruit}汽水</h1>
        <em>
          {f.brand} · {f.city}
        </em>
        <div className="facts">
          <div>
            风味组合<b>{f.sub}</b>
          </div>
          <div>
            口感<b>{f.tone}</b>每罐<b>330 毫升</b>
          </div>
          <div>
            系列<b>果味汽水</b>包装<b>概念设计</b>
          </div>
        </div>
      </section>
      <section className="meter">
        <small>冰镇建议</small>
        <div>
          <b>4</b> ℃
        </div>
        <svg viewBox="0 0 210 124">
          <path
            d="M10 108 A95 95 0 0 1 200 108"
            stroke="currentColor"
            opacity=".13"
          />
          <path
            d="M10 108 A95 95 0 0 1 200 108"
            pathLength="100"
            stroke={f.color}
            strokeDasharray={[(f.fizz - 2) * 33, 100].join(" ")}
          />
          {Array.from({ length: 37 }, (_, i) => (
            <line
              key={i}
              x1="22"
              x2={i % 6 === 0 ? 34 : 27}
              y1="108"
              y2="108"
              transform={`rotate(${i * 5} 105 108)`}
              stroke="currentColor"
              opacity={i % 6 === 0 ? 0.8 : 0.4}
            />
          ))}
          <g
            style={{
              transformOrigin: "105px 108px",
              transform: `rotate(calc(${(f.fizz - 3.5) * 60}deg + var(--shake,0) * 48deg))`,
              transition: "transform .15s",
            }}
          >
            <polygon points="101 108 105 27 109 108" fill="currentColor" />
          </g>
          <circle cx="105" cy="108" r="8" fill="currentColor" />
          <circle cx="105" cy="108" r="3" fill={f.color} />
          <text x="48" y="112">
            轻柔
          </text>
          <text x="139" y="112">
            强劲
          </text>
        </svg>
        <footer>
          气泡强度 <b>{f.fizz.toFixed(1)} 级</b>
        </footer>
        <small>提起罐身，摇一摇再松手</small>
      </section>
      <canvas
        ref={canvas}
        aria-label="三维汽水罐，可拖动摇晃，左右方向键切换口味"
        onPointerDown={() => setMenu(false)}
      />
      {failed && (
        <p role="alert">无法启动三维渲染，请开启浏览器硬件加速后刷新。</p>
      )}
      <div className="note">
        {f.note}
        <small>✧　拖动罐身，搅动汽水</small>
      </div>
      <nav aria-label="切换汽水口味">
        {flavors.map((v, i) => (
          <button key={i} aria-pressed={i === index} onClick={() => choose(i)}>
            <img src={images[i]} alt="" />
            {v.fruit}
          </button>
        ))}
      </nav>
      <div className="order">
        <div>
          <small>每箱 12 罐</small>¥48
        </div>
        <button
          onClick={() => {
            setCart([...cart, Array(12).fill(index)]);
            setOpen(true);
          }}
        >
          加入一箱 <b>＋</b>
        </button>
      </div>
      <Bag
        open={open}
        close={() => setOpen(false)}
        cart={cart}
        setCart={setCart}
        images={images}
      />
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
