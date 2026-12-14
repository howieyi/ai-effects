import { useEffect, useRef, useState } from "react";
import {
  compassName,
  FLOORS,
  FLOOR_BY_ID,
  TIME_VALUE,
  type FloorId,
  type TimeOfDay,
  type ViewMode,
} from "./data/floors";
import { PearlStage, type HudState } from "./three/PearlStage";

const TIMES: { id: TimeOfDay; label: string }[] = [
  { id: "day", label: "白天" },
  { id: "dusk", label: "黄昏" },
  { id: "night", label: "夜晚" },
];

const ORDER: (FloorId | null)[] = [null, ...FLOORS.map((f) => f.id)];

export function App() {
  const stageRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLDivElement>(null);
  const engine = useRef<PearlStage | null>(null);
  const [floor, setFloor] = useState<FloorId | null>(null);
  const [mode, setMode] = useState<ViewMode>("exterior");
  const [time, setTime] = useState<TimeOfDay>("day");
  const [hud, setHud] = useState<HudState | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const el = stageRef.current;
    const labels = labelRef.current;
    if (!el || !labels) return;
    const stage = new PearlStage(el, labels, {
      onPickFloor: (id) => setFloor(id),
      onHud: setHud,
    });
    engine.current = stage;
    setReady(true);
    return () => {
      stage.dispose();
      engine.current = null;
    };
  }, []);

  useEffect(() => {
    engine.current?.setFloor(floor);
  }, [floor]);

  useEffect(() => {
    engine.current?.setTime(TIME_VALUE[time]);
  }, [time]);

  const spec = floor ? FLOOR_BY_ID[floor] : null;

  const pick = (id: FloorId | null) => {
    setFloor(id);
    // 观景时回到全塔总览，等于离开观景层
    if (id === null && mode === "interior") setMode("exterior");
  };
  const enter = () => {
    if (!floor) return;
    engine.current?.setMode("interior");
    setMode("interior");
  };
  const exit = () => {
    engine.current?.setMode("exterior");
    setMode("exterior");
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const i = ORDER.indexOf(floor);
        const step = e.key === "ArrowDown" ? 1 : -1;
        pick(ORDER[(i + step + ORDER.length) % ORDER.length] ?? null);
      } else if (e.key === "Escape" && mode === "interior") {
        exit();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [floor, mode]);

  return (
    <div className={`pearl mode-${mode}`}>
      <div className="stage" ref={stageRef} />
      <div className="labels" ref={labelRef} />

      <aside className="panel">
        <header className="panel-head">
          <p className="eyebrow">上海 · 陆家嘴</p>
          <h1>东方明珠</h1>
          <p className="sub">广播电视塔 · 总高 468 m</p>
        </header>

        <nav className="floors" aria-label="楼层">
          <button
            type="button"
            className={floor === null ? "floor is-active" : "floor"}
            aria-pressed={floor === null}
            onClick={() => pick(null)}
          >
            <span className="floor-h">全塔</span>
            <span className="floor-n">外观总览</span>
          </button>
          {FLOORS.map((f) => (
            <button
              key={f.id}
              type="button"
              className={floor === f.id ? "floor is-active" : "floor"}
              aria-pressed={floor === f.id}
              onClick={() => pick(f.id)}
            >
              <span className="floor-h">{f.height} m</span>
              <span className="floor-n">{f.name}</span>
            </button>
          ))}
        </nav>

        <section className="detail" aria-live="polite">
          {spec ? (
            <>
              <p className="detail-tag">{spec.tagline}</p>
              <h2>
                {spec.name}
                <small>{spec.en}</small>
              </h2>
              <p className="detail-view">{spec.view}</p>
              <ul className="chips">
                {spec.highlights.map((h) => (
                  <li key={h}>{h}</li>
                ))}
              </ul>
              <button type="button" className="cta" onClick={mode === "interior" ? exit : enter}>
                {mode === "interior" ? "返回塔外" : "进入观景视角"}
              </button>
            </>
          ) : (
            <>
              <p className="detail-tag">3 根立柱 · 3 根斜撑 · 11 个球体</p>
              <h2>
                外观总览
                <small>Overview</small>
              </h2>
              <p className="detail-view">
                拖动环绕塔体，滚轮缩放；点塔上的楼层标签聚焦，再进入该层的观景视角。
              </p>
              <ul className="chips">
                <li>下球 50 m</li>
                <li>上球 45 m</li>
                <li>太空舱 16 m</li>
              </ul>
            </>
          )}
        </section>

        <div className="times" role="group" aria-label="时间">
          {TIMES.map((t) => (
            <button
              key={t.id}
              type="button"
              className={time === t.id ? "is-active" : ""}
              aria-pressed={time === t.id}
              onClick={() => setTime(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
      </aside>

      {mode === "interior" && hud && (
        <div className="hud">
          <div>
            <span>海拔</span>
            <b>{hud.altitude} m</b>
          </div>
          <div>
            <span>朝向</span>
            <b>{compassName(hud.heading)}</b>
          </div>
          <div className="hud-landmark">
            <span>视野内</span>
            <b>{hud.landmark ?? "—"}</b>
            {hud.landmark && (
              <small>
                {hud.note} · {hud.distance} m
              </small>
            )}
          </div>
        </div>
      )}

      <p className="hint">
        {mode === "interior" ? "拖动环顾 · 滚轮缩放视野 · Esc 返回塔外" : "拖动环绕 · 滚轮缩放 · 点击楼层标签聚焦"}
      </p>

      {!ready && <div className="loading">正在搭建场景…</div>}
    </div>
  );
}
