import { FloorPlan, Joystick } from "./WalkControls";
import type { Location, RoomSpec } from "./three/walk";
import { ROOMS } from "./three/rooms";
import { TOWERS, TOWER_IDS, type Destination, type Shot } from "./data/towers";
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
import { TOUR_NOTE, TOUR_STOPS } from "./data/tour";
import { PearlStage, type HudState } from "./three/PearlStage";
import type { TourState } from "./three/tour";

const TIMES: { id: TimeOfDay; label: string }[] = [
  { id: "day", label: "白天" },
  { id: "dusk", label: "黄昏" },
  { id: "night", label: "夜晚" },
];

const ORDER: (FloorId | null)[] = [null, ...FLOORS.map((f) => f.id)];

/**
 * 地址栏参数（深链与截图用）：
 * ?view=skyline|pearl|jinmao|swfc|shanghai  &shot=overview|base|crown
 * &time=day|dusk|night  &ui=0 收起导览
 * &cam=theta,phi,radius,x,y,z 直接指定外观机位（弧度 / 米）
 * &tour=<站序号或 id> 自动观光，从该站开始  &hold=1 到站后暂停  &warp=<秒> 先把时间轴推进若干秒（截图用）
 */
function queryState() {
  const query = new URLSearchParams(window.location.search);
  const view = query.get("view");
  const destination: Destination =
    view === "pearl" || view === "jinmao" || view === "swfc" || view === "shanghai" ? view : "skyline";
  const shotParam = query.get("shot");
  const shot: Shot = shotParam === "base" || shotParam === "crown" ? shotParam : "overview";
  const timeParam = query.get("time");
  const time: TimeOfDay = timeParam === "dusk" || timeParam === "night" ? timeParam : "day";
  const cam = (query.get("cam") ?? "").split(",").map(Number);
  const tourParam = query.get("tour");
  const byId = tourParam === null ? -1 : TOUR_STOPS.findIndex((s) => s.id === tourParam);
  return {
    destination,
    shot,
    time,
    immersive: query.get("ui") === "0",
    cam: cam.length === 6 && cam.every((n) => Number.isFinite(n)) ? cam : null,
    tour:
      tourParam === null
        ? null
        : { index: byId >= 0 ? byId : Math.max(0, Math.min(TOUR_STOPS.length - 1, (Number(tourParam) || 1) - 1)), hold: query.get("hold") === "1" },
    warp: Math.max(0, Number(query.get("warp")) || 0),
  };
}

const INITIAL = queryState();

export function App() {
  const stageRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLDivElement>(null);
  const engine = useRef<PearlStage | null>(null);
  const [destination, setDestination] = useState<Destination>(INITIAL.destination);
  const [shot, setShot] = useState<Shot>(INITIAL.shot);
  const [inspection, setInspection] = useState<number | null>(null);
  const [room, setRoom] = useState<RoomSpec>();
  const location = useRef<Location | null>(null);
  const rooms = destination === "skyline" || destination === "pearl" ? [] : ROOMS[destination];
  const [isolated, setIsolated] = useState(false);
  const [immersive, setImmersive] = useState(INITIAL.immersive);
  const tower = destination === "skyline" || destination === "pearl" ? null : TOWERS[destination];
  const [floor, setFloor] = useState<FloorId | null>(null);
  const [mode, setMode] = useState<ViewMode>("exterior");
  const [time, setTime] = useState<TimeOfDay>(INITIAL.time);
  const [hud, setHud] = useState<HudState | null>(null);
  const tourList = useRef<HTMLElement>(null);
  const [tour, setTour] = useState<TourState | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const el = stageRef.current;
    const labels = labelRef.current;
    if (!el || !labels) return;
    const stage = new PearlStage(el, labels, {
      onPickFloor: (id) => setFloor(id),
      onLandmark:visit,
      onHud: setHud,
      onTour: setTour,
      onWalk: (pos) => {
        location.current = pos;
      },
    });
    engine.current = stage;
    stage.visit(INITIAL.destination, INITIAL.shot);
    stage.setTime(TIME_VALUE[INITIAL.time], true);
    if (INITIAL.immersive) stage.setImmersive(true);
    if (INITIAL.cam) {
      const [theta, phi, radius, x, y, z] = INITIAL.cam as [number, number, number, number, number, number];
      stage.debugShot({ theta, phi, radius, x, y, z });
    }
    if (INITIAL.tour) stage.startTour(INITIAL.tour.index, INITIAL.tour.hold);
    if (INITIAL.warp > 0) stage.advance(INITIAL.warp);
    setReady(true);
    return () => {
      stage.dispose();
      engine.current = null;
    };
  }, []);

  useEffect(() => {
    if (!engine.current?.tourActive) engine.current?.setFloor(floor);
  }, [floor]);

  useEffect(() => {
    if (!engine.current?.tourActive) engine.current?.setTime(TIME_VALUE[time]);
  }, [time]);

  useEffect(() => {
    const list = tourList.current;
    const item = list?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!list || !item) return;
    const offset = item.getBoundingClientRect().top - list.getBoundingClientRect().top;
    if (offset < 0 || offset + item.offsetHeight > list.clientHeight)
      list.scrollTop += offset - (list.clientHeight - item.offsetHeight) / 2;
  }, [tour?.index]);

  const spec = floor ? FLOOR_BY_ID[floor] : null;
  /** 手动操作任何一项都会先退出自动观光 */
  const leaveTour = () => {
    if (!engine.current?.tourActive) return;
    engine.current.stopTour();
    engine.current.setTime(TIME_VALUE[time]);
    setDestination("skyline");
    setMode("exterior");
    setShot("overview");
    setRoom(undefined);
    setFloor(null);
    setIsolated(false);
    setInspection(null);
  };

  const visit = (id: Destination, view: Shot = "overview", nextRoom?: RoomSpec) => {
    leaveTour();
    setFloor(null);
    setMode(view === "inside" || view === "special" ? "interior" : "exterior");
    setDestination(id);
    setShot(view);
    setRoom(nextRoom);
    setInspection(null);
    setIsolated(false);
    engine.current?.visit(id, view, nextRoom);
  };
  const toggle = () => {
    engine.current?.setImmersive(!immersive);
    setImmersive(!immersive);
  };
  const pick = (id: FloorId | null) => {
    leaveTour();
    setFloor(id);
    // 观景时回到全塔总览，等于离开观景层
    if (id === null && mode === "interior") setMode("exterior");
  };
  const enter = () => {
    if (!floor) return;
    leaveTour();
    engine.current?.setMode("interior");
    setMode("interior");
  };
  const exit = () => {
    leaveTour();
    engine.current?.setMode("exterior");
    setMode("exterior");
  };
  const tourTime: TimeOfDay = tour ? (tour.stop.time < 0.3 ? "day" : tour.stop.time < 0.75 ? "dusk" : "night") : time;
  const tourProgress = tour
    ? tour.index + (tour.phase === "travel" && tour.stop.view.kind !== "ferry" ? 0 : tour.progress)
    : 0;
  const phaseLabel = !tour
    ? ""
    : tour.phase === "done"
      ? "行程结束"
      : tour.paused ? "已暂停"
      : tour.phase === "travel"
        ? tour.stop.view.kind === "ferry"
          ? "乘轮渡横渡黄浦江"
          : "沿步行路线前往"
        : "到站 · 自动观景";

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (tour) {
        if (e.key === " ") {
          e.preventDefault();
          engine.current?.tourPause(!tour.paused);
        } else if (e.key === "Escape") leaveTour();
        return;
      }
      if (e.key === "Escape" && immersive) return toggle();
      if (destination !== "pearl") {
        if (e.key === "Escape" && mode === "interior") visit(destination, "crown");
        return;
      }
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
  }, [floor, mode, destination, immersive, tour]);

  return (
    <div className={`pearl${!tour && room ? " walking" : ""} mode-${mode}${immersive ? " immersive" : ""}`}>
      <div className="stage" ref={stageRef} />
      <div className="labels" ref={labelRef} />

      {!tour && tower && mode === "exterior" && !immersive && (
        <button
          className="expand isolate"
          aria-pressed={isolated}
          onClick={() => {
            setIsolated(!isolated);
            engine.current?.setIsolated(!isolated);
          }}
        >
          {isolated ? "恢复楼群" : "只看单楼"}
        </button>
      )}
      <button className="expand" onClick={toggle}>
        {immersive ? "显示导览" : "全景观看"}
      </button>
      {!tour && room && (
        <>
          <FloorPlan room={room} location={location} />
          <Joystick key={room.floor + shot} steer={(x, y) => engine.current?.steer(x, y)} />
        </>
      )}
      <aside className="panel">
        <nav className="destinations" aria-label="选择地标">
          <button aria-pressed={destination === "skyline"} onClick={() => visit("skyline")}>
            全景
          </button>
          <button aria-pressed={destination === "pearl"} onClick={() => visit("pearl")}>
            明珠
          </button>
          {TOWER_IDS.map((id) => (
            <button key={id} aria-pressed={destination === id} onClick={() => visit(id)}>
              {TOWERS[id].short}
            </button>
          ))}
        </nav>
        {tour && (
          <>
            <header className="panel-head">
              <p className="eyebrow">
                自动观光 · 第 {tour.index + 1} / {tour.total} 站
              </p>
              <h1>{tour.stop.name}</h1>
              <p className="sub">{tour.stop.en}</p>
            </header>
            <div
              className="tour-bar"
              role="progressbar"
              aria-label="观光进度"
              aria-valuemin={0}
              aria-valuemax={tour.total}
              aria-valuenow={tourProgress}
            >
              <i style={{ width: `${(tourProgress / tour.total) * 100}%` }} />
            </div>
            <section className="detail tour-detail" aria-live="polite">
              <p className="detail-tag">{phaseLabel}</p>
              <p className="detail-view">{tour.stop.summary}</p>
              <ul className="chips">
                {tour.stop.facts.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            </section>
            <nav ref={tourList} className="tour-stops" aria-label="观光站点">
              {TOUR_STOPS.map((s, i) => (
                <button
                  key={s.id}
                  type="button"
                  className={i === tour.index ? "is-active" : ""}
                  aria-current={i === tour.index}
                  onClick={() => engine.current?.tourGoTo(i)}
                >
                  <b>{i + 1}</b>
                  <span>{s.name}</span>
                </button>
              ))}
            </nav>
            <p className="tour-note">{TOUR_NOTE}</p>
            <div className="tour-controls">
              <button type="button" onClick={() => engine.current?.tourPrev()}>
                上一站
              </button>
              <button type="button" className="cta" disabled={tour.phase === "done"} onClick={() => engine.current?.tourPause(!tour.paused)}>
                {tour.phase === "done" ? "已结束" : tour.paused ? "继续" : "暂停"}
              </button>
              <button type="button" onClick={() => engine.current?.tourNext()}>
                {tour.phase === "done" ? "重新开始" : "下一站"}
              </button>
              <button type="button" onClick={() => engine.current?.tourSpeed(tour.speed >= 4 ? 1 : tour.speed * 2)}>
                {tour.speed} 倍速
              </button>
              <button type="button" onClick={leaveTour}>
                退出观光
              </button>
            </div>
          </>
        )}
        {!tour && (
          <button type="button" className="cta tour-start" onClick={() => engine.current?.startTour(0)}>
            自动观光全部景点
          </button>
        )}
        {!tour && (destination === "pearl" ? (
          <>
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
          </>
        ) : tower ? (
          <>
            <header className="panel-head">
              <p className="eyebrow">{tower.en.toUpperCase()}</p>
              <h1>{tower.name}</h1>
              <p className="sub">
                {tower.height} m · {tower.feature}
              </p>
            </header>
            <div className="times angles">
              {(["overview", "base", "crown"] as const).map((view, i) => (
                <button
                  key={view}
                  className={shot === view && inspection === null ? "is-active" : ""}
                  onClick={() => visit(destination, view)}
                >
                  {["整栋", "入口", "塔冠"][i]}
                </button>
              ))}
            </div>
            {mode === "exterior" && (
              <label className="track">
                {inspection === null ? "沿立面近看" : "近看 · " + inspection + " m"}
                <input
                  type="range"
                  min="0"
                  max={Math.floor(tower.height)}
                  step="1"
                  value={
                    inspection ??
                    (shot === "crown"
                      ? (tower.deck + tower.height) / 2
                      : shot === "base"
                        ? 10
                        : tower.height * 0.48)
                  }
                  onChange={(e) => {
                    setInspection(e.target.valueAsNumber);
                    engine.current?.inspect(e.target.valueAsNumber);
                  }}
                />
              </label>
            )}
            <section className="detail walk-detail">
              <p className="detail-tag">
                {room ? room.floor + " 层 · " + room.height + " m" : "选择楼层进入第一人称漫游"}
              </p>
              <nav className="levels" aria-label="室内漫游楼层">
                {rooms.map((r) => (
                  <button key={r.floor} aria-pressed={r === room} onClick={() => visit(destination, "inside", r)}>
                    <b>{r.floor}F</b>
                    <span>{r.name}</span>
                  </button>
                ))}
              </nav>
              {!tour && room && (
                <>
                  <p className="detail-view">{room.description}</p>
                  <div className="views">
                    <button className="cta" onClick={() => visit(destination, "crown")}>
                      返回塔外
                    </button>
                    {room.special && shot !== "special" ? (
                      <button className="cta secondary" onClick={() => visit(destination, "special", room)}>
                        {tower.special}
                      </button>
                    ) : (
                      <button className="cta secondary" onClick={() => visit(destination, "inside", room)}>
                        回到起点
                      </button>
                    )}
                  </div>
                  <p className="walk-tips">
                    WASD 或方向键行走 · 拖动环顾
                    <br />
                    Shift 快走 · Q / E 转向 · 点当前楼层复位
                  </p>
                </>
              )}
            </section>
          </>
        ) : (
          <>
            <header className="panel-head">
              <p className="eyebrow">SHANGHAI · PUDONG</p>
              <h1>陆家嘴天际线</h1>
              <p className="sub">从浦东高空，眺望黄浦江两岸</p>
            </header>
            <div className="directory">
              {TOWER_IDS.map((id) => (
                <button className="floor" key={id} onClick={() => visit(id)}>
                  <span className="floor-h">{TOWERS[id].height} m</span>
                  <span>
                    {TOWERS[id].name}
                    <small>{TOWERS[id].feature}</small>
                  </span>
                  <span>›</span>
                </button>
              ))}
              <button className="floor" onClick={() => visit("pearl")}>
                <span className="floor-h">468 m</span>
                <span>
                  东方明珠<small>从城市广场到太空舱</small>
                </span>
                <span>›</span>
              </button>
            </div>
          </>
        ))}
        <div className="times" role="group" aria-label="时间">
          {TIMES.map((t) => (
            <button
              key={t.id}
              type="button"
              className={tourTime === t.id ? "is-active" : ""}
              onClick={() => {
                leaveTour();
                setTime(t.id);
              }}
            >
              {t.label}
            </button>
          ))}
        </div>
      </aside>

      {!tour && hud && (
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
            <span>{room ? "朝向地标" : "视野内"}</span>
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
        {tour
          ? "自动观光中 · 空格暂停 · 拖动环顾 · 点站点可跳转"
          : room
            ? "摇杆行走 · 滚轮缩放 · Esc 返回"
            : mode === "interior"
              ? "拖动环顾 · 滚轮缩放视野 · Esc 返回塔外"
              : destination==="skyline"?"点楼名查看建筑 · 拖动环绕 · 滚轮缩放":destination==="pearl"?"拖动环绕 · 滚轮或双指缩放":"点击楼层标签进入漫游 · 拖动环绕 · 滚轮缩放"}
      </p>

      {!ready && <div className="loading">正在搭建场景…</div>}
    </div>
  );
}
