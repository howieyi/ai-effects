import React from "react";
import type { BobPresetId } from "@swayline/core";

export interface PendulumBobProps {
  preset: BobPresetId;
  showShadow?: boolean;
}

export const BOB_CORD_STYLES: Record<
  BobPresetId,
  { color: string; width: number; dashed?: boolean; glow?: boolean }
> = {
  architects: { color: "#D95D48", width: 1.6 },
  "tea-house": { color: "rgba(255,255,255,0.85)", width: 1.3 },
  lighting: { color: "#1C1E26", width: 2.2 },
  "boxing-club": { color: "#D4D7DD", width: 2.6, dashed: true },
  "sleep-app": { color: "#D9B85B", width: 1.5 },
  fashion: { color: "#8E2036", width: 1.4 },
  "podcast-studio": { color: "#171A1C", width: 2.4 },
  hotel: { color: "#B83232", width: 1.5 },
};

export const PendulumBob: React.FC<PendulumBobProps> = ({ preset, showShadow = true }) => {
  const shadowStyle: React.CSSProperties = showShadow
    ? { filter: "drop-shadow(12px 18px 10px rgba(0, 0, 0, 0.28))" }
    : {};

  switch (preset) {
    case "architects":
      return (
        <svg
          width="66"
          height="112"
          viewBox="0 0 66 112"
          fill="none"
          style={shadowStyle}
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="brassBody" x1="12" y1="16" x2="54" y2="85" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#F7DC79" />
              <stop offset="35%" stopColor="#D4A638" />
              <stop offset="70%" stopColor="#9C731D" />
              <stop offset="100%" stopColor="#E4BE55" />
            </linearGradient>
            <linearGradient id="brassCap" x1="18" y1="14" x2="48" y2="30" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FCE797" />
              <stop offset="50%" stopColor="#C49328" />
              <stop offset="100%" stopColor="#825C10" />
            </linearGradient>
          </defs>
          {/* Eyelet */}
          <circle cx="33" cy="8" r="5" stroke="#C59730" strokeWidth="2.5" fill="none" />
          <rect x="29" y="11" width="8" height="5" rx="1.5" fill="#B28522" />
          {/* Knurled shoulder */}
          <path d="M18 22 C18 16, 48 16, 48 22 L51 34 L15 34 Z" fill="url(#brassCap)" />
          <rect x="14" y="33" width="38" height="5" rx="2" fill="#8E6718" />
          {/* Faceted cone */}
          <path d="M15 38 L51 38 L35 104 Q33 109 31 104 Z" fill="url(#brassBody)" />
          {/* Center highlight */}
          <path d="M26 38 L33 38 L33 104 L31 104 Z" fill="rgba(255,255,255,0.25)" />
          {/* Engraved emblem */}
          <circle cx="33" cy="52" r="5" stroke="#6E4E0D" strokeWidth="1.2" fill="rgba(110,78,13,0.18)" />
          <circle cx="33" cy="52" r="1.8" fill="#593F0A" />
        </svg>
      );

    case "tea-house":
      return (
        <svg
          width="74"
          height="92"
          viewBox="0 0 74 92"
          fill="none"
          style={shadowStyle}
          aria-hidden="true"
        >
          {/* Small paper knot/tag */}
          <path d="M35 2 C32 6, 39 11, 37 16" stroke="rgba(255,255,255,0.9)" strokeWidth="1.5" />
          <path d="M37 16 L10 30 L39 82 L64 26 Z" fill="rgba(255,255,255,0.52)" stroke="rgba(255,255,255,0.85)" strokeWidth="1.4" />
          {/* Tea leaves inside */}
          <g fill="#4E6137" opacity="0.88">
            <ellipse cx="36" cy="48" rx="9" ry="5" transform="rotate(-18 36 48)" />
            <ellipse cx="42" cy="56" rx="7" ry="4" transform="rotate(24 42 56)" />
            <ellipse cx="32" cy="58" rx="6" ry="3.5" transform="rotate(12 32 58)" />
            <circle cx="38" cy="64" r="3" />
            <circle cx="34" cy="42" r="2.5" />
            <circle cx="44" cy="47" r="2.2" />
          </g>
          {/* Mesh fold highlight */}
          <path d="M37 16 L39 82" stroke="rgba(255,255,255,0.45)" strokeWidth="1" />
        </svg>
      );

    case "lighting":
      return (
        <svg
          width="150"
          height="190"
          viewBox="0 0 150 190"
          fill="none"
          style={shadowStyle}
          aria-hidden="true"
        >
          <defs>
            <radialGradient id="lampGlow" cx="75" cy="70" r="95" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="rgba(255, 224, 150, 0.72)" />
              <stop offset="45%" stopColor="rgba(248, 206, 114, 0.25)" />
              <stop offset="100%" stopColor="rgba(248, 206, 114, 0)" />
            </radialGradient>
            <linearGradient id="ceramicShade" x1="25" y1="30" x2="125" y2="75" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="60%" stopColor="#F2EFE8" />
              <stop offset="100%" stopColor="#D7D2C6" />
            </linearGradient>
          </defs>
          {/* Warm 2700K light cone */}
          <polygon points="36,72 114,72 146,185 4,185" fill="url(#lampGlow)" />
          {/* Brass socket collar */}
          <rect x="69" y="4" width="12" height="14" rx="2" fill="#C9A347" />
          <rect x="66" y="17" width="18" height="8" rx="2" fill="#B28A2E" />
          {/* Ceramic dome */}
          <path d="M28 70 C28 36, 50 24, 75 24 C100 24, 122 36, 122 70 Z" fill="url(#ceramicShade)" />
          <ellipse cx="75" cy="70" rx="47" ry="6" fill="#FAF0D2" stroke="#D5CFC3" strokeWidth="1" />
          {/* Small badge on shade */}
          <circle cx="75" cy="50" r="4" fill="#2A2B32" />
          <circle cx="75" cy="50" r="1.5" fill="#F2EFE8" />
        </svg>
      );

    case "boxing-club":
      return (
        <svg
          width="84"
          height="168"
          viewBox="0 0 84 168"
          fill="none"
          style={shadowStyle}
          aria-hidden="true"
        >
          {/* Hanging D-ring & straps */}
          <circle cx="42" cy="8" r="6" stroke="#B6BBC4" strokeWidth="2.5" fill="none" />
          <path d="M42 14 L24 34 M42 14 L42 34 M42 14 L60 34" stroke="#9EA4AE" strokeWidth="2" />
          {/* Top cap */}
          <rect x="18" y="34" width="48" height="14" rx="6" fill="#18181A" />
          <rect x="18" y="48" width="48" height="6" fill="#EAE6DC" />
          <rect x="18" y="54" width="48" height="4" fill="#18181A" />
          {/* Main cream leather body */}
          <rect x="18" y="58" width="48" height="78" fill="#EFEBE0" />
          <rect x="18" y="58" width="11" height="78" fill="rgba(0,0,0,0.06)" />
          <rect x="55" y="58" width="11" height="78" fill="rgba(0,0,0,0.12)" />
          {/* Vertical SOUTHPAW print */}
          <text
            x="42"
            y="98"
            textAnchor="middle"
            fill="#C93A2B"
            fontSize="11.5"
            fontWeight="900"
            letterSpacing="1"
            fontFamily="system-ui, sans-serif"
            transform="rotate(-90 42 98)"
          >
            SOUTHPAW
          </text>
          {/* Bottom stripes & cap */}
          <rect x="18" y="136" width="48" height="4" fill="#18181A" />
          <rect x="18" y="140" width="48" height="5" fill="#EAE6DC" />
          <path d="M18 145 L66 145 L62 157 Q42 163 22 157 Z" fill="#18181A" />
        </svg>
      );

    case "sleep-app":
      return (
        <svg
          width="76"
          height="92"
          viewBox="0 0 76 92"
          fill="none"
          style={shadowStyle}
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="watchGold" x1="12" y1="18" x2="64" y2="82" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FAE48B" />
              <stop offset="50%" stopColor="#D3A53B" />
              <stop offset="100%" stopColor="#8C6516" />
            </linearGradient>
          </defs>
          {/* Bow & crown */}
          <circle cx="38" cy="10" r="6" stroke="#D9B85B" strokeWidth="2.5" fill="none" />
          <rect x="33" y="15" width="10" height="7" rx="2" fill="#C6982E" />
          {/* Case */}
          <circle cx="38" cy="52" r="29" fill="url(#watchGold)" />
          <circle cx="38" cy="52" r="23.5" fill="#FAF8F0" stroke="#A67E22" strokeWidth="1.5" />
          {/* Hour markers */}
          <circle cx="38" cy="32" r="1.3" fill="#2A2640" />
          <circle cx="58" cy="52" r="1.3" fill="#2A2640" />
          <circle cx="38" cy="72" r="1.3" fill="#2A2640" />
          <circle cx="18" cy="52" r="1.3" fill="#2A2640" />
          {/* Hands (~3am) */}
          <line x1="38" y1="52" x2="50" y2="52" stroke="#1E1B38" strokeWidth="2.4" strokeLinecap="round" />
          <line x1="38" y1="52" x2="31" y2="39" stroke="#1E1B38" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="38" cy="52" r="2.2" fill="#B88924" />
        </svg>
      );

    case "fashion":
      return (
        <svg
          width="68"
          height="120"
          viewBox="0 0 68 120"
          fill="none"
          style={shadowStyle}
          aria-hidden="true"
        >
          {/* Kraft hang-tag */}
          <path d="M18 14 L50 14 L58 26 L58 112 L10 112 L10 26 Z" fill="#DEC38B" stroke="#C5A66B" strokeWidth="1" />
          {/* Eyelet hole */}
          <circle cx="34" cy="24" r="4.5" fill="#6F562C" />
          <circle cx="34" cy="24" r="2.5" fill="#CBD5E1" />
          {/* Brand text */}
          <text
            x="34"
            y="48"
            textAnchor="middle"
            fill="#47361C"
            fontSize="10.5"
            fontStyle="italic"
            fontFamily="Georgia, serif"
          >
            tessuto
          </text>
          <line x1="18" y1="56" x2="50" y2="56" stroke="#AE905A" strokeWidth="0.8" />
          {/* Burgundy seal */}
          <circle cx="34" cy="76" r="6" fill="#7D182F" />
          <text x="34" y="79" textAnchor="middle" fill="#F9F4E8" fontSize="6.5" fontWeight="bold">
            T
          </text>
          {/* Barcode */}
          <g fill="#3E2E17" opacity="0.78">
            <rect x="18" y="92" width="2" height="12" />
            <rect x="22" y="92" width="1" height="12" />
            <rect x="25" y="92" width="3" height="12" />
            <rect x="30" y="92" width="1.5" height="12" />
            <rect x="33" y="92" width="2.5" height="12" />
            <rect x="38" y="92" width="1" height="12" />
            <rect x="41" y="92" width="3" height="12" />
            <rect x="46" y="92" width="2" height="12" />
          </g>
        </svg>
      );

    case "podcast-studio":
      return (
        <svg
          width="66"
          height="148"
          viewBox="0 0 66 148"
          fill="none"
          style={shadowStyle}
          aria-hidden="true"
        >
          {/* XLR strain relief & silver collar */}
          <rect x="29" y="2" width="8" height="12" rx="2" fill="#17191B" />
          <rect x="26" y="13" width="14" height="7" rx="1.5" fill="#C8CDD3" />
          {/* Tapered mic handle (inverted, hanging from cord) */}
          <path d="M26 20 L40 20 L43 92 L23 92 Z" fill="#1F2326" />
          <rect x="23" y="91" width="20" height="7" rx="1.5" fill="#D2D7DC" />
          {/* Grille ball */}
          <circle cx="33" cy="116" r="19" fill="#2C3034" stroke="#181A1C" strokeWidth="1.5" />
          <path d="M14 116 H52" stroke="#8C939A" strokeWidth="2.5" />
          <ellipse cx="33" cy="116" rx="18" ry="18" fill="rgba(255,255,255,0.06)" />
        </svg>
      );

    case "hotel":
      return (
        <svg
          width="66"
          height="112"
          viewBox="0 0 66 112"
          fill="none"
          style={shadowStyle}
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="fobBrass" x1="12" y1="18" x2="54" y2="104" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#EBD182" />
              <stop offset="50%" stopColor="#C9A344" />
              <stop offset="100%" stopColor="#947120" />
            </linearGradient>
          </defs>
          {/* Key ring */}
          <circle cx="33" cy="11" r="7" stroke="#D5DBE0" strokeWidth="2.4" fill="none" />
          {/* Oval brass fob */}
          <ellipse cx="33" cy="60" rx="23" ry="42" fill="url(#fobBrass)" stroke="#8B681B" strokeWidth="1.2" />
          <circle cx="33" cy="25" r="2.8" fill="#34553F" />
          <text
            x="33"
            y="43"
            textAnchor="middle"
            fill="#4A360B"
            fontSize="6.5"
            fontWeight="700"
            letterSpacing="1.5"
            fontFamily="system-ui, sans-serif"
          >
            ALDER
          </text>
          <text
            x="33"
            y="72"
            textAnchor="middle"
            fill="#2B1F06"
            fontSize="28"
            fontWeight="700"
            fontFamily="Georgia, serif"
          >
            7
          </text>
        </svg>
      );
  }
};
