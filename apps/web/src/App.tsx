import React, { useCallback, useMemo, useState } from "react";
import { DEFAULT_SWAYLINE_CONFIG, type ApexSide, type SwaylineConfig } from "@swayline/core";
import { SwaylineStage } from "@swayline/react";
import { SWAYLINE_THEMES, type SwaylineTheme } from "./themes.js";

export const App: React.FC = () => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [rightHeadlineIndex, setRightHeadlineIndex] = useState(0);
  const [customiseOpen, setCustomiseOpen] = useState(false);

  const [config, setConfig] = useState<SwaylineConfig>({
    ...DEFAULT_SWAYLINE_CONFIG,
  });
  const [splitBgOverride, setSplitBgOverride] = useState<boolean | null>(null);
  const [showShadow, setShowShadow] = useState(true);
  const [customLeftText, setCustomLeftText] = useState("");
  const [customRightText, setCustomRightText] = useState("");

  const theme: SwaylineTheme = SWAYLINE_THEMES[activeIndex] ?? SWAYLINE_THEMES[0]!;

  const handleSelectTheme = (index: number) => {
    setActiveIndex(index);
    setRightHeadlineIndex(0);
    setSplitBgOverride(null);
    setCustomLeftText("");
    setCustomRightText("");
  };

  // Cycle the right-side question whenever the pendulum reaches the left apex
  // (when the right layer is fully hidden or just entering)
  const handleApexReached = useCallback(
    (side: ApexSide) => {
      if (side === "left") {
        setRightHeadlineIndex((prev) => (prev + 1) % theme.rightHeadlines.length);
      }
    },
    [theme.rightHeadlines.length]
  );

  const useSplitBg = splitBgOverride ?? theme.splitBackground;
  const leftText = customLeftText.trim() ? customLeftText : theme.leftHeadline;
  const rightText = customRightText.trim()
    ? customRightText
    : theme.rightHeadlines[rightHeadlineIndex % theme.rightHeadlines.length] ?? theme.rightHeadlines[0]!;

  const leftLayer = useMemo(
    () => (
      <div
        className="sway-layer"
        style={{
          background: useSplitBg ? theme.leftBg : "transparent",
        }}
      >
        <h1
          className="sway-headline"
          style={{
            color: theme.leftTextColor,
            fontFamily: theme.leftFontFamily,
            fontStyle: theme.leftFontStyle ?? "normal",
            fontWeight: theme.leftFontWeight ?? 700,
            letterSpacing: theme.leftLetterSpacing ?? "-0.02em",
          }}
        >
          {leftText}
        </h1>
        <div className="sway-footer-meta" style={{ color: theme.leftMetaColor }}>
          <div className="sway-tagline">{theme.tagline}</div>
          <div className="sway-domain">{theme.domain}</div>
        </div>
      </div>
    ),
    [theme, useSplitBg, leftText]
  );

  const rightLayer = useMemo(
    () => (
      <div
        className="sway-layer"
        style={{
          background: useSplitBg ? theme.rightBg : "transparent",
        }}
      >
        <h1
          className="sway-headline"
          style={{
            color: theme.rightTextColor,
            fontFamily: theme.rightFontFamily,
            fontStyle: theme.rightFontStyle ?? "normal",
            fontWeight: theme.rightFontWeight ?? 700,
            letterSpacing: theme.rightLetterSpacing ?? "-0.02em",
          }}
        >
          {rightText}
        </h1>
        <div className="sway-footer-meta" style={{ color: theme.rightMetaColor }}>
          <div className="sway-tagline">{theme.tagline}</div>
          <div className="sway-domain">{theme.domain}</div>
        </div>
      </div>
    ),
    [theme, useSplitBg, rightText]
  );

  return (
    <div className="sway-app">
      {/* Top Navigation Chrome */}
      <header className="sway-header">
        <div
          className="sway-brand"
          style={{
            color: theme.headerTextLight ? "#F6F5F0" : "#18191D",
          }}
        >
          <div
            className="sway-brand-badge"
            style={{
              backgroundColor: theme.brandBadgeBg,
              color: theme.brandBadgeText,
            }}
          >
            {theme.brandBadge}
          </div>
          <div className="sway-brand-text">
            <strong>{theme.brandName}</strong>
            <span>{theme.brandSub}</span>
          </div>
        </div>

        <nav className="sway-pill-nav" aria-label="Preset themes">
          {SWAYLINE_THEMES.map((item, idx) => {
            const active = idx === activeIndex;
            return (
              <button
                key={item.id}
                type="button"
                className={`sway-pill-btn ${active ? "is-active" : ""}`}
                onClick={() => handleSelectTheme(idx)}
              >
                <span
                  className="sway-pill-dot"
                  style={{ backgroundColor: item.dotColor }}
                />
                {item.navLabel}
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          className="sway-cta"
          style={{
            backgroundColor: theme.ctaBg,
            color: theme.ctaText,
          }}
          onClick={() => setCustomiseOpen((prev) => !prev)}
        >
          {theme.ctaLabel}
          <span aria-hidden="true">→</span>
        </button>
      </header>

      {/* Main Swayline Pendulum Wipe Stage */}
      <SwaylineStage
        preset={theme.id}
        baseBackground={useSplitBg ? theme.rightBg : theme.unifiedBg}
        leftLayer={leftLayer}
        rightLayer={rightLayer}
        config={config}
        showShadow={showShadow}
        onApexReached={handleApexReached}
      />

      {/* Customise Drawer */}
      {customiseOpen && (
        <aside className="sway-panel" aria-label="Customise swayline">
          <div className="sway-panel-header">
            <span>Customise Swayline</span>
            <button
              type="button"
              onClick={() => setCustomiseOpen(false)}
              style={{
                background: "transparent",
                border: 0,
                color: "rgba(255,255,255,0.65)",
                cursor: "pointer",
                fontSize: 16,
              }}
              aria-label="Close"
            >
              ×
            </button>
          </div>

          <label className="sway-control">
            <div className="sway-control-row">
              <span>Swing Speed</span>
              <span>{config.angularFrequency.toFixed(2)} rad/s</span>
            </div>
            <input
              type="range"
              min="0.4"
              max="3.2"
              step="0.05"
              value={config.angularFrequency}
              onChange={(e) =>
                setConfig((c) => ({ ...c, angularFrequency: Number(e.target.value) }))
              }
            />
          </label>

          <label className="sway-control">
            <div className="sway-control-row">
              <span>Max Angle</span>
              <span>{config.maxAngleDeg}°</span>
            </div>
            <input
              type="range"
              min="12"
              max="48"
              step="1"
              value={config.maxAngleDeg}
              onChange={(e) =>
                setConfig((c) => ({ ...c, maxAngleDeg: Number(e.target.value) }))
              }
            />
          </label>

          <label className="sway-control">
            <div className="sway-control-row">
              <span>Cord Length</span>
              <span>{Math.round(config.cableLengthRatio * 100)}%</span>
            </div>
            <input
              type="range"
              min="0.95"
              max="1.55"
              step="0.02"
              value={config.cableLengthRatio}
              onChange={(e) =>
                setConfig((c) => ({ ...c, cableLengthRatio: Number(e.target.value) }))
              }
            />
          </label>

          <label className="sway-toggle-row">
            <span>Split Background</span>
            <input
              type="checkbox"
              checked={useSplitBg}
              onChange={(e) => setSplitBgOverride(e.target.checked)}
            />
          </label>

          <label className="sway-toggle-row">
            <span>Cast Shadow</span>
            <input
              type="checkbox"
              checked={showShadow}
              onChange={(e) => setShowShadow(e.target.checked)}
            />
          </label>

          <label className="sway-control">
            <span style={{ color: "rgba(255,255,255,0.78)" }}>Left Headline</span>
            <input
              type="text"
              placeholder={theme.leftHeadline.replace(/\n/g, " ")}
              value={customLeftText}
              onChange={(e) => setCustomLeftText(e.target.value)}
            />
          </label>

          <label className="sway-control">
            <span style={{ color: "rgba(255,255,255,0.78)" }}>Right Headline</span>
            <input
              type="text"
              placeholder={(theme.rightHeadlines[0] ?? "").replace(/\n/g, " ")}
              value={customRightText}
              onChange={(e) => setCustomRightText(e.target.value)}
            />
          </label>

          <div className="sway-panel-actions">
            <button
              type="button"
              className="sway-small-btn"
              onClick={() => setConfig((c) => ({ ...c, paused: !c.paused }))}
            >
              {config.paused ? "Resume" : "Pause"}
            </button>
            <button
              type="button"
              className="sway-small-btn"
              onClick={() => {
                setConfig({ ...DEFAULT_SWAYLINE_CONFIG });
                setSplitBgOverride(null);
                setShowShadow(true);
                setCustomLeftText("");
                setCustomRightText("");
              }}
            >
              Reset
            </button>
          </div>
        </aside>
      )}

      {/* Bottom-right Customise Trigger */}
      <button
        type="button"
        className="sway-customise-btn"
        onClick={() => setCustomiseOpen((prev) => !prev)}
      >
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path
            d="M2 4.5H14M2 11.5H14"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <circle cx="5.5" cy="4.5" r="2" fill="#18191D" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="10.5" cy="11.5" r="2" fill="#18191D" stroke="currentColor" strokeWidth="1.5" />
        </svg>
        Customise
      </button>
    </div>
  );
};
