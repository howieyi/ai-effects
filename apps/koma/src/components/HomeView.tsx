import React from "react";

interface HomeViewProps {
  /** 悬停名牌是否显示（仅首页） */
  hoverOn: boolean;
  hoverName: string;
  hoverTagRef: React.RefObject<HTMLDivElement | null>;
  onMeetCast: () => void;
  onBrowseWardrobe: () => void;
}

/** 首页：六位模特列队。 */
export const HomeView: React.FC<HomeViewProps> = ({
  hoverOn,
  hoverName,
  hoverTagRef,
  onMeetCast,
  onBrowseWardrobe,
}) => {
  return (
    <section className="view view-home" aria-label="Home">
      <div className="home-cta">
        <button className="pill solid" data-go="cast" onClick={onMeetCast}>
          MEET THE CAST <i>→</i>
        </button>
        <button className="pill ghost" data-go="look" onClick={onBrowseWardrobe}>
          BROWSE THE WARDROBE
        </button>
      </div>
      <div className="home-copy">
        <p className="mono label">KOMMA 01 — SIX CHARACTERS</p>
        <p className="body">
          So anime models stepped off the page and into your wardrobe. Pick a character. Wear the look.
        </p>
      </div>
      <p className="mono home-hint">
        TAP A MODEL TO SEE THE LOOK.
        <br />
        SO DRAG TO MEET THE CAST.
      </p>
      <div className="marquee mono" aria-hidden="true">
        <div className="marquee-track">
          <span>SCROLL TO MEET THE CAST</span>
          <span>✦</span>
          <span>SIX CHARACTERS · SIX LOOKS</span>
          <span>✦</span>
          <span>CHARACTER COUTURE · S01</span>
          <span>✦</span>
          <span>SCROLL TO MEET THE CAST</span>
          <span>✦</span>
          <span>SIX CHARACTERS · SIX LOOKS</span>
          <span>✦</span>
          <span>CHARACTER COUTURE · S01</span>
          <span>✦</span>
        </div>
      </div>
      <div className={`hover-tag ${hoverOn ? "is-on" : ""}`} id="hoverTag" ref={hoverTagRef}>
        <span className="mono" id="hoverName">
          {hoverName}
        </span>
        <i>VIEW →</i>
      </div>
    </section>
  );
};
