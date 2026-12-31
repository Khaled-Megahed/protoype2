/**
 * Theme-aware SVG <defs> for SIMULAR's procedural 3D Isometric Studio Engine.
 * Every ID is scoped by `idPrefix` (from React `useId()`) so side-by-side
 * stages in Compare Mode never collide.
 */
const MATERIALS = ['neutral', 'brand', 'push', 'pop', 'signal', 'dim', 'error', 'plinth', 'chip'];
const PLATE_PALETTES = [0, 1, 2, 3, 4];
const OUTFIT_PALETTES = [0, 1, 2, 3, 4, 5];
const SKIN_PALETTES = [0, 1, 2, 3];
const HAIR_PALETTES = [0, 1, 2, 3];

export function IsoDefs({ idPrefix = 'v3d' }) {
  return (
    <defs>
      {/* Multi-tier studio shadow filters */}
      <filter id={`${idPrefix}-shadow`} x="-40%" y="-40%" width="180%" height="190%">
        <feGaussianBlur stdDeviation="4.5" />
      </filter>

      <filter id={`${idPrefix}-shadow-soft`} x="-45%" y="-45%" width="190%" height="200%">
        <feGaussianBlur stdDeviation="6.2" />
      </filter>

      <filter id={`${idPrefix}-shadow-tight`} x="-40%" y="-40%" width="180%" height="190%">
        <feGaussianBlur stdDeviation="2.4" />
      </filter>

      {/* Soft ambient bloom for inspected/found hero items */}
      <filter id={`${idPrefix}-glow`} x="-40%" y="-40%" width="180%" height="180%">
        <feGaussianBlur stdDeviation="4.5" result="blur" />
        <feMerge>
          <feMergeNode in="blur" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>

      {/* Studio floor radial spotlight */}
      <radialGradient id={`${idPrefix}-spotlight`} cx="50%" cy="54%" r="52%">
        <stop offset="0%" stopColor="var(--v3d-spotlight-a)" />
        <stop offset="60%" stopColor="var(--v3d-spotlight-b)" />
        <stop offset="100%" stopColor="var(--v3d-spotlight-c)" />
      </radialGradient>

      {/* Isometric 30° diamond floor grid */}
      <pattern
        id={`${idPrefix}-grid-pat`}
        width="58.89"
        height="34"
        patternUnits="userSpaceOnUse"
      >
        <path
          d="M29.445 0 L58.89 17 L29.445 34 L0 17 Z"
          fill="none"
          stroke="var(--v3d-grid-line)"
          strokeWidth="0.95"
        />
      </pattern>

      <radialGradient id={`${idPrefix}-grid-fade`} cx="50%" cy="52%" r="56%">
        <stop offset="0%" stopColor="#fff" stopOpacity="0.95" />
        <stop offset="66%" stopColor="#fff" stopOpacity="0.48" />
        <stop offset="100%" stopColor="#fff" stopOpacity="0" />
      </radialGradient>

      <mask id={`${idPrefix}-grid-mask`}>
        <rect x="-1400" y="-900" width="2800" height="1800" fill={`url(#${idPrefix}-grid-fade)`} />
      </mask>

      {/* Tactile risograph diagonal hatches */}
      <pattern
        id={`${idPrefix}-hatch`}
        width="6"
        height="6"
        patternUnits="userSpaceOnUse"
        patternTransform="rotate(32)"
      >
        <line x1="0" y1="0" x2="0" y2="6" stroke="var(--v3d-hatch-ink)" strokeWidth="1.15" />
      </pattern>

      <pattern
        id={`${idPrefix}-hatch-light`}
        width="6"
        height="6"
        patternUnits="userSpaceOnUse"
        patternTransform="rotate(-34)"
      >
        <line x1="0" y1="0" x2="0" y2="6" stroke="rgba(255,255,255,0.2)" strokeWidth="1.05" />
      </pattern>

      {/* Arrowhead markers */}
      <marker
        id={`${idPrefix}-arrow`}
        viewBox="0 0 10 10"
        refX="7"
        refY="5"
        markerWidth="6"
        markerHeight="6"
        orient="auto-start-reverse"
      >
        <path d="M0,1.5 L8.5,5 L0,8.5 z" fill="var(--v3d-flow-ink)" />
      </marker>

      <marker
        id={`${idPrefix}-arrow-signal`}
        viewBox="0 0 10 10"
        refX="7"
        refY="5"
        markerWidth="6"
        markerHeight="6"
        orient="auto-start-reverse"
      >
        <path d="M0,1.5 L8.5,5 L0,8.5 z" fill="var(--accent-signal)" />
      </marker>

      {/* Warm walnut / ceramic coaster pedestal gradients */}
      <linearGradient id={`${idPrefix}-wood-top`} x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="var(--v3d-wood-top-a)" />
        <stop offset="100%" stopColor="var(--v3d-wood-top-b)" />
      </linearGradient>
      <linearGradient id={`${idPrefix}-wood-side`} x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="var(--v3d-wood-side-a)" />
        <stop offset="30%" stopColor="var(--v3d-wood-side-b)" />
        <stop offset="72%" stopColor="var(--v3d-wood-side-c)" />
        <stop offset="100%" stopColor="var(--v3d-wood-side-a)" />
      </linearGradient>

      {/* Brushed brass stanchion post gradient */}
      <linearGradient id={`${idPrefix}-brass-post`} x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="var(--v3d-brass-a)" />
        <stop offset="35%" stopColor="var(--v3d-brass-hi)" />
        <stop offset="78%" stopColor="var(--v3d-brass-mid)" />
        <stop offset="100%" stopColor="var(--v3d-brass-lo)" />
      </linearGradient>

      {/* 5 Artisan Ceramic Plate Glaze Palettes */}
      {PLATE_PALETTES.map((k) => (
        <g key={`plate-grad-${k}`}>
          {/* 5-stop curved bowl belly: bounce → key → mid → core shadow → bounce */}
          <linearGradient id={`${idPrefix}-plate-${k}-belly`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={`var(--v3d-plate-${k}-bounce)`} />
            <stop offset="22%" stopColor={`var(--v3d-plate-${k}-key)`} />
            <stop offset="52%" stopColor={`var(--v3d-plate-${k}-mid)`} />
            <stop offset="82%" stopColor={`var(--v3d-plate-${k}-deep)`} />
            <stop offset="100%" stopColor={`var(--v3d-plate-${k}-mid)`} />
          </linearGradient>
          {/* Rolled rim lip */}
          <linearGradient id={`${idPrefix}-plate-${k}-rim`} x1="12%" y1="0%" x2="88%" y2="100%">
            <stop offset="0%" stopColor={`var(--v3d-plate-${k}-rim-a)`} />
            <stop offset="58%" stopColor={`var(--v3d-plate-${k}-rim-b)`} />
            <stop offset="100%" stopColor={`var(--v3d-plate-${k}-mid)`} />
          </linearGradient>
          {/* Inverted gradient for concave recessed inner well */}
          <linearGradient id={`${idPrefix}-plate-${k}-well`} x1="12%" y1="8%" x2="88%" y2="92%">
            <stop offset="0%" stopColor={`var(--v3d-plate-${k}-well-dark)`} />
            <stop offset="55%" stopColor={`var(--v3d-plate-${k}-well-mid)`} />
            <stop offset="100%" stopColor={`var(--v3d-plate-${k}-well-lit)`} />
          </linearGradient>
        </g>
      ))}

      {/* 6 Stylized Queue Character Outfit Gradients */}
      {OUTFIT_PALETTES.map((k) => (
        <linearGradient key={`outfit-${k}`} id={`${idPrefix}-outfit-${k}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={`var(--v3d-outfit-${k}-a)`} />
          <stop offset="48%" stopColor={`var(--v3d-outfit-${k}-b)`} />
          <stop offset="100%" stopColor={`var(--v3d-outfit-${k}-c)`} />
        </linearGradient>
      ))}

      {/* 4 Spherical Skin Radial Gradients */}
      {SKIN_PALETTES.map((k) => (
        <radialGradient key={`skin-${k}`} id={`${idPrefix}-skin-${k}`} cx="35%" cy="30%" r="68%">
          <stop offset="0%" stopColor={`var(--v3d-skin-${k}-hi)`} />
          <stop offset="68%" stopColor={`var(--v3d-skin-${k}-mid)`} />
          <stop offset="100%" stopColor={`var(--v3d-skin-${k}-lo)`} />
        </radialGradient>
      ))}

      {/* 4 Hair Gradients */}
      {HAIR_PALETTES.map((k) => (
        <linearGradient key={`hair-${k}`} id={`${idPrefix}-hair-${k}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={`var(--v3d-hair-${k}-a)`} />
          <stop offset="100%" stopColor={`var(--v3d-hair-${k}-b)`} />
        </linearGradient>
      ))}

      {/* Standard Block Material Gradients */}
      {MATERIALS.map((mat) => (
        <g key={mat}>
          <linearGradient id={`${idPrefix}-${mat}-top`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={`var(--v3d-${mat}-top-a)`} />
            <stop offset="100%" stopColor={`var(--v3d-${mat}-top-b)`} />
          </linearGradient>
          <linearGradient id={`${idPrefix}-${mat}-left`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={`var(--v3d-${mat}-left-a)`} />
            <stop offset="100%" stopColor={`var(--v3d-${mat}-left-b)`} />
          </linearGradient>
          <linearGradient id={`${idPrefix}-${mat}-right`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={`var(--v3d-${mat}-right-a)`} />
            <stop offset="100%" stopColor={`var(--v3d-${mat}-right-b)`} />
          </linearGradient>
        </g>
      ))}
    </defs>
  );
}
