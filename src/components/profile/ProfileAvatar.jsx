import { AVATAR_PRESETS, AVATAR_PRESET_MAP } from '../../profile/avatarPresets';

const PATHS = {
  'simo-owl': 'M11.5 14a2.8 2.8 0 1 0 .01 0m9 0a2.8 2.8 0 1 0 .01 0M16 17l-2.2 3h4.4zM9 9.5l3 2m11-2-3 2',
  'nile-compass': 'M16 6.5a9.5 9.5 0 1 0 .01 0M16 8l2.5 8-2.5 8-2.5-8z',
  'brass-node': 'M16 8v16M9 12l14 8M23 12l-14 8',
  'stack-tower': 'M8.5 19.5h15v3.4h-15zm0-5.4h15v3.4h-15zm0-5.4h15v3.4h-15z',
  'binary-tree': 'M16 10l-6 7m6-7 6 7m-12 0-3 5m3-5 3 5m9-5-3 5m3-5 3 5',
  'circuit-crest': 'M10.5 10.5h11v11h-11zM16 6.5v4m0 11v4M6.5 16h4m11 0h4',
};

export function ProfileAvatar({ avatarId = 'simo-owl', size = 28, title = '' }) {
  const p = AVATAR_PRESET_MAP[avatarId] || AVATAR_PRESETS[0];
  const d = PATHS[p.id] || PATHS['simo-owl'];
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" role="img" aria-label={title || p.en} style={{ borderRadius: '50%', flexShrink: 0, display: 'block' }}>
      <circle cx="16" cy="16" r="16" fill={p.bg} />
      <path d={d} fill={p.id === 'stack-tower' ? p.fg : 'none'} stroke={p.id === 'stack-tower' ? 'none' : p.accent} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="16" cy="16" r={p.id === 'brass-node' ? 3.2 : 1.6} fill={p.fg} />
    </svg>
  );
}
