export function SubjectSchematic({ kind = 'stack' }) {
  if (kind === 'stack') {
    return (
      <svg viewBox="0 0 260 110" width="215" height="92" fill="none" direction="ltr" aria-hidden="true">
        <path
          d="M72 20V86C72 90.4183 75.5817 94 80 94H156C160.418 94 164 90.4183 164 86V20"
          stroke="var(--border-strong)"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <rect x="84" y="68" width="68" height="17" rx="4" fill="var(--bg-surface)" stroke="var(--border-default)" strokeWidth="1.4" />
        <rect x="84" y="46" width="68" height="17" rx="4" fill="var(--bg-surface)" stroke="var(--border-default)" strokeWidth="1.4" />
        <rect x="84" y="24" width="68" height="17" rx="4" fill="var(--brand-primary)" />
        <text x="118" y="36" textAnchor="middle" fontSize="10" fontWeight="700" fontFamily="JetBrains Mono" fill="#FFFFFF">
          TOP: 35
        </text>
        <polygon points="190,27 195,32 190,37 185,32" fill="var(--accent-signal-fill)" />
        <line x1="184" y1="32" x2="157" y2="32" stroke="var(--accent-signal-fill)" strokeWidth="1.8" />
        <text x="202" y="36" fontSize="10" fontWeight="700" fontFamily="JetBrains Mono" fill="var(--accent-signal)">
          LIFO
        </text>
      </svg>
    );
  }

  if (kind === 'search') {
    return (
      <svg viewBox="0 0 260 110" width="215" height="92" fill="none" direction="ltr" aria-hidden="true">
        {[18, 56, 94, 132, 170, 208].map((x, idx) => {
          const isMid = idx === 3;
          const isDim = idx < 2;
          return (
            <g key={x} opacity={isDim ? 0.35 : 1}>
              <rect
                x={x}
                y="34"
                width="32"
                height="32"
                rx="5"
                fill={isMid ? 'var(--brand-primary-soft)' : 'var(--bg-surface)'}
                stroke={isMid ? 'var(--brand-primary)' : 'var(--border-default)'}
                strokeWidth={isMid ? '2' : '1.4'}
              />
              <text
                x={x + 16}
                y="54"
                textAnchor="middle"
                fontSize="11"
                fontWeight="700"
                fontFamily="JetBrains Mono"
                fill={isMid ? 'var(--brand-primary)' : 'var(--ink-primary)'}
              >
                {[3, 7, 11, 19, 25, 34][idx]}
              </text>
            </g>
          );
        })}
        <text x="148" y="22" textAnchor="middle" fontSize="9.5" fontWeight="700" fontFamily="JetBrains Mono" fill="var(--brand-primary)">
          MID
        </text>
        <text x="110" y="84" textAnchor="middle" fontSize="9" fontWeight="700" fontFamily="JetBrains Mono" fill="var(--state-push)">
          L
        </text>
        <text x="224" y="84" textAnchor="middle" fontSize="9" fontWeight="700" fontFamily="JetBrains Mono" fill="var(--accent-signal)">
          H
        </text>
      </svg>
    );
  }

  if (kind === 'cpu') {
    return (
      <svg viewBox="0 0 260 110" width="215" height="92" fill="none" direction="ltr" aria-hidden="true">
        <rect x="20" y="20" width="46" height="24" rx="4" fill="var(--bg-surface)" stroke="var(--border-default)" strokeWidth="1.4" />
        <text x="43" y="36" textAnchor="middle" fontSize="10" fontWeight="700" fontFamily="JetBrains Mono" fill="var(--ink-primary)">P2</text>
        <rect x="74" y="20" width="46" height="24" rx="4" fill="var(--bg-surface)" stroke="var(--border-default)" strokeWidth="1.4" />
        <text x="97" y="36" textAnchor="middle" fontSize="10" fontWeight="700" fontFamily="JetBrains Mono" fill="var(--ink-primary)">P3</text>
        <path d="M132 32H164" stroke="var(--brand-primary)" strokeWidth="1.8" strokeDasharray="3 3" />
        <rect x="172" y="16" width="68" height="32" rx="6" fill="var(--accent-signal-soft)" stroke="var(--accent-signal-fill)" strokeWidth="1.8" />
        <text x="206" y="36" textAnchor="middle" fontSize="10" fontWeight="700" fontFamily="JetBrains Mono" fill="var(--accent-signal)">CPU: P1</text>
        <rect x="20" y="64" width="110" height="22" rx="3" fill="var(--brand-primary)" />
        <text x="75" y="79" textAnchor="middle" fontSize="9.5" fontWeight="700" fontFamily="JetBrains Mono" fill="#FFFFFF">P1 (0 → 5)</text>
        <rect x="132" y="64" width="66" height="22" rx="3" fill="var(--state-push-soft)" stroke="var(--state-push-border)" strokeWidth="1.4" />
        <text x="165" y="79" textAnchor="middle" fontSize="9.5" fontWeight="700" fontFamily="JetBrains Mono" fill="var(--state-push)">P2 (5 → 8)</text>
        <rect x="200" y="64" width="40" height="22" rx="3" fill="var(--bg-surface)" stroke="var(--border-default)" strokeWidth="1.4" />
        <text x="220" y="79" textAnchor="middle" fontSize="9.5" fontWeight="700" fontFamily="JetBrains Mono" fill="var(--ink-muted)">P3</text>
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 260 110" width="215" height="92" fill="none" direction="ltr" aria-hidden="true">
      <path d="M36 38H84M36 72H84" stroke="var(--border-strong)" strokeWidth="2" />
      <path
        d="M84 26H122C142 26 156 39 156 55C156 71 142 84 122 84H84V26Z"
        fill="var(--bg-surface)"
        stroke="var(--brand-primary)"
        strokeWidth="2.1"
      />
      <path d="M156 55H218" stroke="var(--accent-signal-fill)" strokeWidth="2.1" />
      <polygon points="218,50 223,55 218,60 213,55" fill="var(--accent-signal-fill)" />
      <text x="116" y="59" textAnchor="middle" fontSize="10" fontWeight="700" fontFamily="JetBrains Mono" fill="var(--brand-primary)">
        AND
      </text>
    </svg>
  );
}
