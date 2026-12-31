import { motion } from 'motion/react';
import { formatPythonValue } from '../../../utils/formatters';

/**
 * Stylized sculptural 3D human figurine anchored at feet (0, 0), facing 3/4 front-left
 * toward the FRONT of the queue. Designed to feel warm, friendly, modern, and cohesive
 * with SIMULAR's editorial aesthetic.
 */
export function QueuePerson3D({
  value,
  index = 0,
  personId = 1,
  isFront = false,
  isRear = false,
  isSelected = false,
  isHighlighted = false,
  isWalking = false,
  pulseKey = 0,
  scale = 1,
  idPrefix = 'v3d',
  reducedMotion = false,
  onClick = null,
}) {
  const numericSeed = (() => {
    const m = String(personId).match(/\d+/g);
    return m ? Number(m[m.length - 1]) : index;
  })();

  const outfitIdx = ((numericSeed % 6) + 6) % 6;
  const skinIdx = ((numericSeed % 4) + 4) % 4;
  const hairIdx = (((numericSeed * 3 + 1) % 4) + 4) % 4;
  const valStr = formatPythonValue(value);
  const pillW = Math.max(30, Math.min(64, valStr.length * 7.4 + 14));

  const walkTrans = {
    duration: 0.42,
    ease: [0.22, 1, 0.36, 1],
  };

  const handleKeyDown = (e) => {
    if (!onClick) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onClick(e);
    }
  };

  const ringColor = isSelected || isHighlighted
    ? 'var(--accent-signal-fill)'
    : isFront
    ? 'var(--state-push)'
    : 'var(--brand-primary)';

  return (
    <g
      className={`v3d-interactive v3d-person ${isFront ? 'is-front' : ''} ${isSelected ? 'is-selected' : ''}`}
      data-idx={index}
      transform={`scale(${scale})`}
      role="button"
      tabIndex={0}
      aria-label={`queue[${index}] = ${valStr}${isFront ? ' FRONT' : ''}${isRear ? ' REAR' : ''}`}
      aria-pressed={isSelected}
      onClick={onClick}
      onKeyDown={handleKeyDown}
    >
      {/* Layer 1: Ground contact shadow ellipse */}
      <ellipse
        cx={2}
        cy={2}
        rx={isWalking ? 13 : 15}
        ry={6.5}
        fill="var(--v3d-shadow-color)"
        opacity={isWalking ? 0.18 : 0.25}
        filter={`url(#${idPrefix}-shadow-tight)`}
        pointerEvents="none"
      />

      {/* Layer 2: Illuminated isometric floor spotlight halo (Front / Highlight / Selected) */}
      {(isFront || isHighlighted || isSelected) && (
        <ellipse
          cx={0}
          cy={1.5}
          rx={isHighlighted || isSelected ? 21 : 18}
          ry={isHighlighted || isSelected ? 9.5 : 8}
          fill={isHighlighted || isSelected ? 'var(--accent-signal-soft)' : 'var(--state-push-soft)'}
          stroke={ringColor}
          strokeWidth={isHighlighted || isSelected ? 2 : 1.4}
          opacity={0.92}
          pointerEvents="none"
        />
      )}

      {/* Subtle walking bob & attentive bounce body wrapper */}
      <motion.g
        key={pulseKey ? `bounce-${pulseKey}` : 'steady'}
        style={{ transformOrigin: '0px 0px' }}
        initial={false}
        animate={
          reducedMotion
            ? { y: 0 }
            : isWalking
            ? { y: [0, -3.5, 0, -2.5, 0] }
            : isHighlighted
            ? { y: [0, -7, 0] }
            : { y: 0 }
        }
        transition={{ duration: isWalking ? 0.44 : 0.36, ease: [0.22, 1, 0.36, 1] }}
      >
        {/* Layer 3: Articulated legs & rounded shoes */}
        <motion.g
          style={{ transformOrigin: '-4.2px -18px' }}
          initial={false}
          animate={
            isWalking && !reducedMotion
              ? { rotate: [0, -16, 12, -8, 0] }
              : { rotate: 0 }
          }
          transition={walkTrans}
        >
          <rect x={-7.5} y={-19} width={6.4} height={16.5} rx={3.1} fill="var(--v3d-pants-a)" stroke="var(--v3d-person-outline)" strokeWidth="0.9" />
          <ellipse cx={-5.8} cy={-1.8} rx={4.6} ry={2.7} fill="var(--v3d-shoe)" stroke="var(--v3d-person-outline)" strokeWidth="0.8" />
        </motion.g>

        <motion.g
          style={{ transformOrigin: '4px -18px' }}
          initial={false}
          animate={
            isWalking && !reducedMotion
              ? { rotate: [0, 15, -13, 9, 0] }
              : { rotate: 0 }
          }
          transition={walkTrans}
        >
          <rect x={1} y={-19} width={6.4} height={16.5} rx={3.1} fill="var(--v3d-pants-b)" stroke="var(--v3d-person-outline)" strokeWidth="0.9" />
          <ellipse cx={2.7} cy={-1.5} rx={4.6} ry={2.7} fill="var(--v3d-shoe)" stroke="var(--v3d-person-outline)" strokeWidth="0.8" />
        </motion.g>

        {/* Layer 4: Back arm swinging opposite front leg */}
        <motion.g
          style={{ transformOrigin: '-10.5px -36px' }}
          initial={false}
          animate={
            isWalking && !reducedMotion
              ? { rotate: [0, 14, -10, 6, 0] }
              : { rotate: 0 }
          }
          transition={walkTrans}
        >
          <rect x={-13.2} y={-37} width={5.4} height={16} rx={2.7} fill={`url(#${idPrefix}-outfit-${outfitIdx})`} stroke="var(--v3d-person-outline)" strokeWidth="0.85" />
          <circle cx={-10.5} cy={-20.5} r={2.4} fill={`url(#${idPrefix}-skin-${skinIdx})`} stroke="var(--v3d-person-outline)" strokeWidth="0.65" />
        </motion.g>

        {/* Layer 5: Tapered rounded 3D coat / sweater torso */}
        <path
          d="M -10.5,-35.5 C -10.5,-40.5 -5.8,-42.5 0,-42.5 C 6.2,-42.5 10.8,-40.2 10.8,-35 L 11.4,-19.5 C 11.4,-16.8 6.8,-15.6 0,-15.6 C -6.8,-15.6 -11.2,-16.8 -11.2,-19.5 Z"
          fill={`url(#${idPrefix}-outfit-${outfitIdx})`}
          stroke="var(--v3d-person-outline)"
          strokeWidth="1"
          strokeLinejoin="round"
        />
        {/* Lit upper-left shoulder specular edge */}
        <path
          d="M -8.6,-36 C -8.6,-39 -4.8,-40.8 0,-40.8"
          fill="none"
          stroke="rgba(255,255,255,0.44)"
          strokeWidth="1.5"
          strokeLinecap="round"
          pointerEvents="none"
        />
        {/* Crisp shirt collar V detail */}
        <path
          d="M -4,-41.8 L 0,-36.8 L 4,-41.8"
          fill="var(--v3d-collar)"
          stroke="var(--v3d-person-outline)"
          strokeWidth="0.7"
          strokeLinejoin="round"
          pointerEvents="none"
        />

        {/* Layer 6: Front arm */}
        <motion.g
          style={{ transformOrigin: '10.6px -35.5px' }}
          initial={false}
          animate={
            isWalking && !reducedMotion
              ? { rotate: [0, -14, 10, -6, 0] }
              : isHighlighted && !reducedMotion
              ? { rotate: [0, -18, 0] }
              : { rotate: 0 }
          }
          transition={walkTrans}
        >
          <rect x={8} y={-36.5} width={5.4} height={16} rx={2.7} fill={`url(#${idPrefix}-outfit-${outfitIdx})`} stroke="var(--v3d-person-outline)" strokeWidth="0.85" />
          <circle cx={10.7} cy={-20} r={2.45} fill={`url(#${idPrefix}-skin-${skinIdx})`} stroke="var(--v3d-person-outline)" strokeWidth="0.65" />
        </motion.g>

        {/* Layer 7: Neck shadow & sculpted spherical head */}
        <rect x={-3.2} y={-46.2} width={6.4} height={5} rx={2.2} fill={`url(#${idPrefix}-skin-${skinIdx})`} />
        <ellipse cx={-0.3} cy={-42.6} rx={4.2} ry={1.7} fill="rgba(42,26,18,0.18)" pointerEvents="none" />
        <circle
          cx={-0.4}
          cy={-53.5}
          r={10.6}
          fill={`url(#${idPrefix}-skin-${skinIdx})`}
          stroke="var(--v3d-person-outline)"
          strokeWidth="1"
        />

        {/* Minimal friendly eyes angled toward FRONT (3/4 front-left) */}
        <circle cx={-4.6} cy={-53.4} r={1.25} fill="var(--v3d-eye)" pointerEvents="none" />
        <circle cx={1.1} cy={-53.2} r={1.25} fill="var(--v3d-eye)" pointerEvents="none" />
        <path
          d="M -3.8,-49.4 Q -1.6,-47.8 0.4,-49.2"
          fill="none"
          stroke="var(--v3d-eye)"
          strokeWidth="1"
          strokeLinecap="round"
          opacity={0.68}
          pointerEvents="none"
        />

        {/* Layer 8: Deterministic stylized hair silhouettes */}
        {hairIdx === 0 && (
          <path
            d="M -11,-54 C -11,-63.2 -3.6,-66 3,-64.2 C 8.4,-62.6 10.6,-58.4 10.2,-53.5 C 8.2,-57 4.4,-58.2 1,-57.4 C -2.8,-56.5 -5.8,-57.6 -11,-54 Z"
            fill={`url(#${idPrefix}-hair-${hairIdx})`}
            stroke="var(--v3d-person-outline)"
            strokeWidth="0.9"
            strokeLinejoin="round"
          />
        )}
        {hairIdx === 1 && (
          <path
            d="M -11,-53.8 C -11.6,-62.4 -4.5,-66.5 2.5,-65 C 8.6,-63.6 11.4,-58.8 10.2,-52.2 C 9.4,-54.8 7,-56.8 3.6,-57.2 C -1.4,-57.6 -6,-56.2 -11,-53.8 Z"
            fill={`url(#${idPrefix}-hair-${hairIdx})`}
            stroke="var(--v3d-person-outline)"
            strokeWidth="0.9"
            strokeLinejoin="round"
          />
        )}
        {hairIdx === 2 && (
          <g>
            <circle cx={6.2} cy={-64} r={4.6} fill={`url(#${idPrefix}-hair-${hairIdx})`} stroke="var(--v3d-person-outline)" strokeWidth="0.85" />
            <path
              d="M -10.8,-54.2 C -10.6,-63.4 -3.2,-65.6 3,-64 C 8.2,-62.5 10.8,-58 10,-53.2 C 7.6,-56.5 2.6,-57.8 -3.5,-56.8 C -7,-56.2 -9,-55.4 -10.8,-54.2 Z"
              fill={`url(#${idPrefix}-hair-${hairIdx})`}
              stroke="var(--v3d-person-outline)"
              strokeWidth="0.9"
              strokeLinejoin="round"
            />
          </g>
        )}
        {hairIdx === 3 && (
          <path
            d="M -11.4,-52 C -11.8,-62.8 -4.2,-66.2 3,-64.4 C 9.4,-62.8 12,-57 11,-48.8 C 9.6,-49.4 8.2,-51.2 7.8,-54 C 5.8,-57.4 1.6,-57.8 -4,-57 C -7.8,-56.4 -9.8,-54.6 -11.4,-52 Z"
            fill={`url(#${idPrefix}-hair-${hairIdx})`}
            stroke="var(--v3d-person-outline)"
            strokeWidth="0.9"
            strokeLinejoin="round"
          />
        )}
        {/* Hair specular highlight arc */}
        <path
          d="M -6.8,-60.4 Q -1.5,-63.6 3.5,-61.6"
          fill="none"
          stroke="rgba(255,255,255,0.28)"
          strokeWidth="1.35"
          strokeLinecap="round"
          pointerEvents="none"
        />

        {/* Layer 9: Crisp overhead floating value pill */}
        <g transform="translate(0, -76)" pointerEvents="none">
          <line
            x1={0}
            y1={6}
            x2={0}
            y2={10}
            stroke={isHighlighted || isSelected ? 'var(--accent-signal-fill)' : 'var(--border-strong)'}
            strokeWidth="1.1"
          />
          <rect
            x={-pillW / 2}
            y={-12}
            width={pillW}
            height={18}
            rx={9}
            fill={isFront ? 'var(--state-push-soft)' : isRear ? 'var(--brand-primary-soft)' : 'var(--v3d-pill-bg)'}
            stroke={
              isHighlighted || isSelected
                ? 'var(--accent-signal-fill)'
                : isFront
                ? 'var(--state-push)'
                : isRear
                ? 'var(--brand-primary)'
                : 'var(--v3d-pill-border)'
            }
            strokeWidth={isHighlighted || isSelected || isFront ? 1.5 : 1}
          />
          <text
            x={0}
            y={0.5}
            textAnchor="middle"
            className="v3d-person-value"
            direction="ltr"
          >
            {valStr}
          </text>
        </g>
      </motion.g>
    </g>
  );
}
