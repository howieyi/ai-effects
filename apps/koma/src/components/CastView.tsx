import React from "react";
import { KOMA_CAST } from "../data/cast.js";
import { money, pad2, type CharacterSnapshot } from "../ui/types.js";

interface CastViewProps {
  active: number;
  snapshots: CharacterSnapshot[];
  /** 名字翻牌动画的触发序号（变化时重新播放） */
  rollKey: number;
  onStep: (dir: number) => void;
  onGoTo: (index: number) => void;
  onStepIn: () => void;
  onShopLook: () => void;
}

/** THE CAST：转盘。 */
export const CastView: React.FC<CastViewProps> = ({
  active,
  snapshots,
  rollKey,
  onStep,
  onGoTo,
  onStepIn,
  onShopLook,
}) => {
  const character = KOMA_CAST[active] ?? KOMA_CAST[0]!;
  const shots = snapshots[active];

  return (
    <section className="view view-cast" aria-label="The cast">
      <div className="cast-copy">
        <p className="mono label">THE CAST — 06 CHARACTERS</p>
        <p className="body">
          Pick a character. Step in. Wear the look they walked off the page in.
        </p>
      </div>
      <p className="mono cast-hint">
        DRAG TO TURN THE STAGE
        <br />
        CLICK A MODEL TO STEP IN
      </p>
      <div className="avatars" id="avatars" role="tablist" aria-label="Characters">
        {KOMA_CAST.map((c, i) => (
          <button
            key={c.id}
            role="tab"
            data-i={i}
            aria-label={c.name}
            title={c.name}
            aria-selected={i === active}
            className={i === active ? "is-on" : ""}
            onClick={() => onGoTo(i)}
          >
            <img alt="" src={snapshots[i]?.avatar || undefined} />
          </button>
        ))}
      </div>
      <button
        className="arrow prev"
        id="castPrev"
        aria-label="Previous character"
        onClick={() => onStep(-1)}
      >
        ←
      </button>
      <button
        className="arrow next"
        id="castNext"
        aria-label="Next character"
        onClick={() => onStep(1)}
      >
        →
      </button>
      <div className="cast-foot">
        <p className="mono idx">
          <span id="castIdx">{pad2(active + 1)}</span> / {pad2(KOMA_CAST.length)} —{" "}
          <span id="castCapsule">{character.capsule}</span>
        </p>
        <h1 className="big-name roll" id="castName" key={rollKey}>
          {character.name}
        </h1>
      </div>
      <div className="tags" id="castTags">
        {character.products.slice(0, 2).map((p) => (
          <div className="tag" key={p.id}>
            <div className="thumb">
              <img alt="" src={shots?.thumbs[p.id] || undefined} />
            </div>
            <div className="name">
              {p.name}
              <br />
              <span className="price">{money(p.price)}</span>
            </div>
          </div>
        ))}
      </div>
      <div className="cast-actions">
        <button className="pill solid" id="stepIn" onClick={onStepIn}>
          STEP IN <i>→</i>
        </button>
        <button className="pill solid" id="shopLook" onClick={onShopLook}>
          SHOP THE LOOK <i>✦</i>
        </button>
      </div>
    </section>
  );
};
