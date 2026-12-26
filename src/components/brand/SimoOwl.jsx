function renderVisorEyes(mood, glow) {
  if (mood === 'idle') {
    return (
      <>
        <circle cx="24.5" cy="25.2" r="3.4" fill={glow} />
        <circle cx="39.5" cy="25.2" r="3.4" fill={glow} />
        <circle cx="25.5" cy="24.1" r="1.1" fill="#FFFFFF" />
        <circle cx="40.5" cy="24.1" r="1.1" fill="#FFFFFF" />
      </>
    );
  }
  if (mood === 'predict') {
    return (
      <>
        <circle cx="24.5" cy="25.2" r="3.6" fill={glow} />
        <circle cx="25.4" cy="24.1" r="1.1" fill="#FFFFFF" />
        <rect x="35.5" y="24" width="8" height="2.5" rx="1.25" fill={glow} />
      </>
    );
  }
  if (mood === 'verified') {
    return (
      <>
        <path
          d="M20.5 27L24.5 23L28.5 27"
          stroke={glow}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M35.5 27L39.5 23L43.5 27"
          stroke={glow}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </>
    );
  }
  if (mood === 'diagnose') {
    return (
      <>
        <path
          d="M21 22.5L27 28M27 22.5L21 28"
          stroke={glow}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <circle cx="39.5" cy="25.2" r="3.2" fill={glow} />
      </>
    );
  }
  if (mood === 'thinking') {
    return (
      <>
        <rect x="20" y="24" width="5" height="2.6" rx="1.3" fill={glow} />
        <rect x="29.5" y="24" width="5" height="2.6" rx="1.3" fill={glow} />
        <rect x="39" y="24" width="5" height="2.6" rx="1.3" fill={glow} />
      </>
    );
  }
  return null;
}

export function SimoOwl({
  mood = 'idle',
  size = 44,
  label = 'Simo the Cyborg Owl',
  headOnly = false,
}) {
  const glowMap = {
    idle: '#2DD4BF',
    predict: '#F5B747',
    verified: '#34D399',
    diagnose: '#FB7185',
    thinking: '#A78BFA',
  };

  const glow = glowMap[mood] || glowMap.idle;

  if (headOnly) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="6 -3 52 52"
        fill="none"
        role="img"
        aria-label={label}
        style={{ flexShrink: 0, display: 'block' }}
      >
        {/* Ear Tufts & Signal Antenna */}
        <path d="M16 18L11 9L22 14Z" fill="#0F5257" stroke="#162127" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M48 18L53 9L42 14Z" fill="#0F5257" stroke="#162127" strokeWidth="1.5" strokeLinejoin="round" />
        <line x1="32" y1="6" x2="32" y2="11" stroke="#6E7A82" strokeWidth="2" strokeLinecap="round" />
        <circle cx="32" cy="5" r="2.8" fill={glow} />

        {/* Rounded Owl Head Dome */}
        <rect
          x="12"
          y="11.5"
          width="40"
          height="31"
          rx="15.5"
          fill="#136A70"
          stroke="#0B3F43"
          strokeWidth="1.8"
        />

        {/* Sleek Cyborg Visor Frame */}
        <rect
          x="15.5"
          y="18"
          width="33"
          height="14.5"
          rx="7.2"
          fill="#101726"
          stroke={glow}
          strokeWidth="1.7"
        />
        {/* Ear-Piece Accents */}
        <rect x="11" y="22.5" width="4" height="5.5" rx="2" fill="#F5B747" />
        <rect x="49" y="22.5" width="4" height="5.5" rx="2" fill="#F5B747" />

        {/* Expressive Glowing LED Visor Eyes */}
        {renderVisorEyes(mood, glow)}

        {/* Gold Beak */}
        <polygon points="32,35.5 28.5,30.5 35.5,30.5" fill="#F5B747" stroke="#B5741E" strokeWidth="1" strokeLinejoin="round" />
      </svg>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      role="img"
      aria-label={label}
      style={{ flexShrink: 0 }}
    >
      {/* Cute Cyborg Ear Tufts & Signal Antenna */}
      <path d="M16 18L11 9L22 14Z" fill="#0F5257" stroke="#162127" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M48 18L53 9L42 14Z" fill="#0F5257" stroke="#162127" strokeWidth="1.5" strokeLinejoin="round" />
      <line x1="32" y1="6" x2="32" y2="11" stroke="#6E7A82" strokeWidth="2" strokeLinecap="round" />
      <circle cx="32" cy="5" r="2.6" fill={glow} />

      {/* Rounded Owl Body */}
      <rect
        x="12"
        y="12"
        width="40"
        height="44"
        rx="19"
        fill="#136A70"
        stroke="#0B3F43"
        strokeWidth="1.8"
      />

      {/* Warm Cream Belly */}
      <ellipse cx="32" cy="43" rx="12" ry="10.5" fill="#FAF7F2" />
      {/* Subtle Belly Feather Scallops */}
      <path
        d="M26.5 41.5Q29 44 31.5 41.5M32.5 41.5Q35 44 37.5 41.5M29 46.5Q32 49 35 46.5"
        stroke="#D7CBB8"
        strokeWidth="1.6"
        strokeLinecap="round"
        fill="none"
      />

      {/* Cute Side Wings with Subtle Circuit Trace */}
      <path
        d="M12 31C8.5 33 7.5 40 10.5 44.5C12.5 47 14 44.5 14 40"
        fill="#0F5257"
        stroke="#0B3F43"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M52 31C55.5 33 56.5 40 53.5 44.5C51.5 47 50 44.5 50 40"
        fill="#0F5257"
        stroke="#0B3F43"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle cx="10.5" cy="38.5" r="1.4" fill={glow} />
      <circle cx="53.5" cy="38.5" r="1.4" fill={glow} />

      {/* Sleek Cyborg Visor Frame */}
      <rect
        x="15.5"
        y="18"
        width="33"
        height="14.5"
        rx="7.2"
        fill="#101726"
        stroke={glow}
        strokeWidth="1.6"
      />
      {/* Left Ear-Piece Accent */}
      <rect x="11" y="22.5" width="4" height="5.5" rx="2" fill="#F5B747" />
      <rect x="49" y="22.5" width="4" height="5.5" rx="2" fill="#F5B747" />

      {/* Expressive Glowing LED Visor Eyes */}
      {renderVisorEyes(mood, glow)}

      {/* Cute Gold Beak */}
      <polygon points="32,34.5 28.5,30 35.5,30" fill="#F5B747" stroke="#B5741E" strokeWidth="1" strokeLinejoin="round" />

      {/* Cute Feet */}
      <path d="M24 55.5V58.5M27 55.5V58.5M37 55.5V58.5M40 55.5V58.5" stroke="#F5B747" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}
