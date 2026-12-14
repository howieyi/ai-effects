import React, { Fragment } from "react";
import { KOMA_CAST } from "../data/cast.js";
import { money, pad2, type CharacterSnapshot } from "../ui/types.js";

interface LookViewProps {
  characterIndex: number;
  snapshots: CharacterSnapshot[];
  /** 名字翻牌动画的触发序号（变化时重新播放） */
  rollKey: number;
  focusKey: string | null;
  hotspotOn: boolean;
  hotspotLabel: string;
  added: Record<string, boolean>;
  bagCount: number;
  hotspotRef: React.RefObject<HTMLDivElement | null>;
  onFocus: (key: string | null) => void;
  onAdd: (key: string) => void;
  onBackToCast: () => void;
  onRotate: (delta: number) => void;
  onZoom: (factor: number) => void;
  onStepLook: (dir: number) => void;
  onBuyAll: () => void;
}

/** LOOKS：单人详情。 */
export const LookView: React.FC<LookViewProps> = ({
  characterIndex,
  snapshots,
  rollKey,
  focusKey,
  hotspotOn,
  hotspotLabel,
  added,
  bagCount,
  hotspotRef,
  onFocus,
  onAdd,
  onBackToCast,
  onRotate,
  onZoom,
  onStepLook,
  onBuyAll,
}) => {
  const character = KOMA_CAST[characterIndex] ?? KOMA_CAST[0]!;
  const shots = snapshots[characterIndex];
  const total = character.products.reduce((sum, p) => sum + p.price, 0);

  const handleListClick = (event: React.MouseEvent<HTMLUListElement>) => {
    const target = event.target as HTMLElement;
    const li = target.closest("li");
    const key = li?.dataset.key;
    if (!key) return;
    if (target.closest(".add")) {
      onAdd(key);
      return;
    }
    onFocus(focusKey === key ? null : key);
  };

  const handleListPointerOver = (event: React.PointerEvent<HTMLUListElement>) => {
    if (event.pointerType !== "mouse") return;
    const li = (event.target as HTMLElement).closest("li");
    const key = li?.dataset.key;
    if (key) onFocus(key);
  };

  return (
    <section className="view view-look" aria-label="Look">
      <div className="look-head">
        <p className="mono label" id="lookMeta">
          {`EP. ${pad2(characterIndex + 1)} — ${character.role}`}
        </p>
        <h1 className="big-name roll" id="lookName" key={rollKey}>
          {character.name}
        </h1>
        <p className="mono kana" id="lookKana">{`▣ ゴウ ${character.kana}`}</p>
      </div>
      <div className="look-info">
        <p className="lead" id="lookLead">
          {character.lead}
        </p>
        <div className="chips" id="lookChips">
          {character.chips.map((chip) => (
            <span key={chip}>{chip}</span>
          ))}
        </div>
        <dl className="specs mono" id="lookSpecs">
          {character.specs.map(([label, value]) => (
            <Fragment key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </Fragment>
          ))}
        </dl>
      </div>
      <aside className="shop" id="shop">
        <header>
          <h2>SHOP THE LOOK</h2>
          <span className="mono" id="shopCount">{`${character.products.length} PIECES`}</span>
        </header>
        <ul
          id="shopList"
          onClick={handleListClick}
          onPointerOver={handleListPointerOver}
          onPointerLeave={() => onFocus(null)}
        >
          {character.products.map((p, n) => {
            const key = `${character.id}:${p.id}`;
            return (
              <li key={p.id} data-key={key} className={focusKey === key ? "is-focus" : ""}>
                <div className="thumb">
                  <img alt="" src={shots?.thumbs[p.id] || undefined} />
                </div>
                <div className="info">
                  <p className="cat mono">
                    <span>{`${pad2(n + 1)} · ${p.cat}`}</span>
                    <span className="size">{p.size}</span>
                  </p>
                  <p className="name">{p.name}</p>
                  <p className="price">{money(p.price)}</p>
                </div>
                <button className={`add ${added[key] ? "is-added" : ""}`}>
                  {added[key] ? "ADDED" : "ADD"}
                </button>
              </li>
            );
          })}
        </ul>
      </aside>
      <button className="pill ghost back" id="backCast" onClick={onBackToCast}>
        <i>←</i> BACK TO THE CAST
      </button>
      <div className="orbit">
        <span className="mono">DRAG TO TURN</span>
        <button id="orbitL" aria-label="Rotate left" onClick={() => onRotate(-Math.PI / 4)}>
          ↺
        </button>
        <button id="orbitR" aria-label="Rotate right" onClick={() => onRotate(Math.PI / 4)}>
          ↻
        </button>
        <button id="zoomIn" aria-label="Zoom in" onClick={() => onZoom(0.82)}>
          ＋
        </button>
        <button id="zoomOut" aria-label="Zoom out" onClick={() => onZoom(1.22)}>
          －
        </button>
        <span className="pager">
          <button id="lookPrev" aria-label="Previous look" onClick={() => onStepLook(-1)}>
            ←
          </button>
          <span className="mono" id="lookPager">
            {`${pad2(characterIndex + 1)} / ${pad2(KOMA_CAST.length)}`}
          </span>
          <button id="lookNext" aria-label="Next look" onClick={() => onStepLook(1)}>
            →
          </button>
        </span>
      </div>
      <p className="mono focus-hint">
        {focusKey ? "TAP ANOTHER ITEM" : "TAP AN ITEM TO FOCUS"}
      </p>
      <div className="look-buy">
        <div>
          <span className="mono">LOOKS TOTAL</span>
          <strong id="lookTotal">{money(total)}</strong>
        </div>
        <div>
          <span className="mono">BAG</span>
          <strong id="lookBag">{bagCount}</strong>
        </div>
        <button className="pill light" id="buyAll" onClick={onBuyAll}>
          BUY
        </button>
      </div>
      <div className={`hotspot ${hotspotOn ? "is-on" : ""}`} id="hotspot" ref={hotspotRef}>
        <span className="mono" id="hotspotLabel">
          {hotspotLabel}
        </span>
      </div>
    </section>
  );
};
