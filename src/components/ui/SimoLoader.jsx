import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { SimoOwl } from '../brand/SimoOwl';

const LOADING_MOODS = ['idle', 'thinking', 'predict', 'diagnose', 'verified'];
const MOOD_GLOWS = {
  idle: '#2DD4BF',
  predict: '#F5B747',
  verified: '#34D399',
  diagnose: '#FB7185',
  thinking: '#A78BFA',
};

function useCyclingMood() {
  const [moodIdx, setMoodIdx] = useState(0);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    const intervalMs = prefersReduced ? 950 : 380;
    const id = setInterval(() => {
      setMoodIdx((prev) => (prev + 1) % LOADING_MOODS.length);
    }, intervalMs);
    return () => clearInterval(id);
  }, []);

  const activeMood = LOADING_MOODS[moodIdx];
  return {
    moodIdx,
    activeMood,
    activeGlow: MOOD_GLOWS[activeMood] || MOOD_GLOWS.idle,
  };
}

export function SimoLoader({
  variant = 'page',
  lang = 'ar',
  label = null,
  compact = false,
}) {
  const isAr = lang === 'ar';
  const { moodIdx, activeMood, activeGlow } = useCyclingMood();
  const ariaLabel = label || (isAr ? 'جاري التحميل' : 'Loading');

  if (variant === 'inline') {
    return (
      <span
        className={`simo-loader-inline ${compact ? 'is-compact' : ''}`}
        role="status"
        aria-live="polite"
        aria-label={ariaLabel}
      >
        <motion.span
          style={{ display: 'inline-flex', alignItems: 'center' }}
          animate={{ rotate: moodIdx % 2 === 0 ? -5 : 5 }}
          transition={{ type: 'spring', stiffness: 320, damping: 20 }}
        >
          <SimoOwl headOnly={true} mood={activeMood} size={compact ? 18 : 22} />
        </motion.span>
      </span>
    );
  }

  if (variant === 'splash') {
    return (
      <motion.div
        key="simo-boot-splash"
        className="simo-loader-splash"
        role="status"
        aria-live="polite"
        aria-label={ariaLabel}
        initial={{ opacity: 1 }}
        exit={{ opacity: 0, transition: { duration: 0.34, ease: [0.22, 1, 0.36, 1] } }}
      >
        <motion.div
          className="simo-loader-owl-halo is-splash"
          style={{ '--simo-loader-glow': activeGlow }}
          animate={{
            y: [0, -5, 0],
            rotate: moodIdx % 2 === 0 ? -5 : 5,
            scale: [1, 1.03, 1],
          }}
          transition={{
            y: { duration: 1.9, repeat: Infinity, ease: 'easeInOut' },
            rotate: { type: 'spring', stiffness: 280, damping: 18 },
            scale: { duration: 0.34, ease: 'easeOut' },
          }}
        >
          <SimoOwl headOnly={true} mood={activeMood} size={72} />
        </motion.div>
      </motion.div>
    );
  }

  const isPanel = variant === 'panel';

  return (
    <div
      className={isPanel ? 'simo-loader-panel' : 'simo-loader-page'}
      role="status"
      aria-live="polite"
      aria-label={ariaLabel}
    >
      <motion.div
        className={`simo-loader-owl-halo ${isPanel ? 'is-panel' : ''}`}
        style={{ '--simo-loader-glow': activeGlow }}
        animate={{
          y: [0, -4, 0],
          rotate: moodIdx % 2 === 0 ? -5 : 5,
        }}
        transition={{
          y: { duration: 1.9, repeat: Infinity, ease: 'easeInOut' },
          rotate: { type: 'spring', stiffness: 280, damping: 18 },
        }}
      >
        <SimoOwl headOnly={true} mood={activeMood} size={isPanel ? 44 : 60} />
      </motion.div>
    </div>
  );
}
