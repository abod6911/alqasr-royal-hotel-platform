import React from "react";

export const OBSIDIAN_ARCH_VIEWBOX = "0 0 100 120";

/**
 * Exact faceted architectural archway portal geometry shared 1:1 between
 * the resting header BrandLogo and the CinematicLogoIntro flight SVG.
 */
export const OBSIDIAN_BASE_FACETS = [
  // Deep obsidian-bronze lower structural wedges
  "M 11,115 L 25,115 L 25,75 L 11,55 Z",
  "M 89,115 L 75,115 L 75,75 L 89,55 Z",
] as const;

export const OBSIDIAN_PILLAR_FACETS = [
  // Left chamfered champagne-gold pillar strip (outer & inner planes)
  {
    d: "M 11,55 L 25,75 L 25,68 Q 25,38 50,28 L 41,17 L 19,24 Z",
    fill: "url(#obsidian-gold-pillar)",
  },
  // Right chamfered champagne-gold pillar strip (outer & inner planes)
  {
    d: "M 89,55 L 75,75 L 75,68 Q 75,38 50,28 L 59,17 L 81,24 Z",
    fill: "url(#obsidian-gold-pillar-r)",
  },
] as const;

export const OBSIDIAN_CROWN_FACETS = [
  // Left upper shoulder facet
  {
    d: "M 19,24 L 50,5 L 35,23 Z",
    fill: "url(#obsidian-gold-shoulder)",
  },
  // Right upper shoulder facet
  {
    d: "M 81,24 L 50,5 L 65,23 Z",
    fill: "url(#obsidian-gold-shoulder)",
  },
  // Central vaulted crown apex diamond
  {
    d: "M 50,5 L 65,23 L 50,28 L 35,23 Z",
    fill: "url(#obsidian-gold-crown)",
  },
] as const;

export const OBSIDIAN_SPANDREL_FACETS = [
  // Left curved vault spandrel (deep obsidian hollow for crystalline contrast)
  "M 11,55 L 19,24 L 35,23 L 50,28 Q 25,38 25,68 Z",
  // Right curved vault spandrel
  "M 89,55 L 81,24 L 65,23 L 50,28 Q 75,38 75,68 Z",
] as const;

export const OBSIDIAN_PILLAR_STRIPS = [
  // Left lower gold vertical facet rising beside base wedge
  {
    d: "M 11,55 L 25,75 L 25,115 L 18,115 L 11,92 Z",
    fill: "url(#obsidian-gold-lower)",
  },
  // Right lower gold vertical facet rising beside base wedge
  {
    d: "M 89,55 L 75,75 L 75,115 L 82,115 L 89,92 Z",
    fill: "url(#obsidian-gold-lower)",
  },
] as const;

export const OBSIDIAN_WIREFRAME_PATHS = [
  // Outer architectural silhouette
  "M 11,115 L 25,115 L 25,72 Q 25,37 50,28 Q 75,37 75,72 L 75,115 L 89,115 L 89,54 L 81,24 L 50,5 L 19,24 L 11,54 Z",
  // Cross vault ribs intersecting at apex
  "M 19,24 L 50,28 L 81,24",
  "M 35,23 L 50,5 L 65,23",
  "M 11,54 L 35,23",
  "M 89,54 L 65,23",
  "M 11,54 L 25,75",
  "M 89,54 L 75,75",
  // Sweeping inner vault ribs framing the arch
  "M 25,72 Q 30,30 50,20 Q 70,30 75,72",
  "M 19,24 Q 36,36 50,28",
  "M 81,24 Q 64,36 50,28",
] as const;

export const OBSIDIAN_BASE_LINE = "M 10,115 L 26,115 M 74,115 L 90,115";

interface ObsidianSvgDefsProps {
  idPrefix: string;
}

export function ObsidianSvgDefs({ idPrefix }: ObsidianSvgDefsProps) {
  return (
    <defs>
      <linearGradient id={`${idPrefix}-gold-crown`} x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#F0D78C" />
        <stop offset="50%" stopColor="#D4AF37" />
        <stop offset="100%" stopColor="#B88E3E" />
      </linearGradient>
      <linearGradient id={`${idPrefix}-gold-shoulder`} x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#DCBC68" />
        <stop offset="100%" stopColor="#9C7830" />
      </linearGradient>
      <linearGradient id={`${idPrefix}-gold-pillar`} x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#D4AF37" />
        <stop offset="60%" stopColor="#B58E43" />
        <stop offset="100%" stopColor="#7C5E26" />
      </linearGradient>
      <linearGradient id={`${idPrefix}-gold-pillar-r`} x1="100%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#E4C674" />
        <stop offset="60%" stopColor="#C5A059" />
        <stop offset="100%" stopColor="#856529" />
      </linearGradient>
      <linearGradient id={`${idPrefix}-gold-lower`} x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#C5A059" />
        <stop offset="100%" stopColor="#6D5220" />
      </linearGradient>
      <linearGradient id={`${idPrefix}-base-dark`} x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#262118" />
        <stop offset="100%" stopColor="#12100C" />
      </linearGradient>
    </defs>
  );
}

interface BrandLogoProps {
  /** Rendered height in px (width maintains exact 100:120 architectural ratio). */
  size?: number;
  className?: string;
  introTarget?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 36,
  className = "",
  introTarget,
}) => {
  const width = Math.round((size * 100) / 120);
  const idPrefix = introTarget ? `obsidian-logo-${introTarget}` : "obsidian-logo";

  return (
    <span
      data-intro-logo-target={introTarget}
      className={`inline-flex shrink-0 items-center justify-center ${className}`}
      style={{ width, height: size }}
      aria-hidden="true"
    >
      <svg
        width={width}
        height={size}
        viewBox={OBSIDIAN_ARCH_VIEWBOX}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{ display: "block", width: "100%", height: "100%" }}
      >
        <ObsidianSvgDefs idPrefix={idPrefix} />

        {/* Deep base wedges */}
        {OBSIDIAN_BASE_FACETS.map((d, i) => (
          <path key={`base-${i}`} d={d} fill={`url(#${idPrefix}-base-dark)`} />
        ))}

        {/* Spandrel hollow facets */}
        {OBSIDIAN_SPANDREL_FACETS.map((d, i) => (
          <path key={`sp-${i}`} d={d} fill="#14120E" fillOpacity="0.88" />
        ))}

        {/* Pillar vertical champagne-gold facets */}
        {OBSIDIAN_PILLAR_STRIPS.map((f, i) => (
          <path
            key={`low-${i}`}
            d={f.d}
            fill={f.fill.replace("#obsidian-", `#${idPrefix}-`)}
            fillOpacity="0.92"
          />
        ))}
        {OBSIDIAN_PILLAR_FACETS.map((f, i) => (
          <path
            key={`pil-${i}`}
            d={f.d}
            fill={f.fill.replace("#obsidian-", `#${idPrefix}-`)}
          />
        ))}

        {/* Upper crown & shoulder facets */}
        {OBSIDIAN_CROWN_FACETS.map((f, i) => (
          <path
            key={`crn-${i}`}
            d={f.d}
            fill={f.fill.replace("#obsidian-", `#${idPrefix}-`)}
          />
        ))}

        {/* Crisp metallic bronze-gold architectural ribs */}
        {OBSIDIAN_WIREFRAME_PATHS.map((d, i) => (
          <path
            key={`wire-${i}`}
            d={d}
            stroke="#D4AF37"
            strokeOpacity={i === 0 ? 0.92 : 0.72}
            strokeWidth={i === 0 ? 1.85 : 1.15}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        ))}
      </svg>
    </span>
  );
};
