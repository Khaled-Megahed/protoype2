import { useCallback, useEffect, useRef, useState } from 'react';
import { Crosshair } from 'lucide-react';

/**
 * Lightweight zero-dependency horizontal virtualized cell strip.
 * Keeps DOM size constant (~25-35 cells) even when count reaches 100,000,
 * and smoothly follows focusIndex during step-by-step search animations.
 */
export function VirtualizedCellStrip({
  count = 0,
  itemWidth = 54,
  height = 106,
  overscan = 6,
  focusIndex = null,
  renderItem,
  lang = 'ar',
  className = '',
}) {
  const isAr = lang === 'ar';
  const scrollRef = useRef(null);
  const lastFocusedRef = useRef(null);
  const lastScrollTimeRef = useRef(0);
  const [scrollLeft, setScrollLeft] = useState(0);
  const [viewportWidth, setViewportWidth] = useState(640);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return undefined;

    const updateSize = () => {
      const nextW = el.clientWidth || 640;
      setViewportWidth((prev) => (prev === nextW ? prev : nextW));
    };
    updateSize();

    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const scrollToIndex = useCallback(
    (idx, { forceCenter = false } = {}) => {
      const el = scrollRef.current;
      if (!el || count <= 0 || typeof idx !== 'number' || idx < 0 || idx >= count) return;
      const itemLeft = idx * itemWidth;
      const itemRight = itemLeft + itemWidth;
      const viewW = el.clientWidth || viewportWidth;
      const curLeft = el.scrollLeft;
      const curRight = curLeft + viewW;

      const comfortableLeft = curLeft + itemWidth;
      const comfortableRight = curRight - itemWidth;
      if (!forceCenter && itemLeft >= comfortableLeft && itemRight <= comfortableRight) {
        return;
      }

      const maxScroll = Math.max(0, count * itemWidth - viewW);
      const targetLeft = Math.max(
        0,
        Math.min(maxScroll, itemLeft - viewW / 2 + itemWidth / 2)
      );
      const delta = Math.abs(targetLeft - curLeft);
      const now = Date.now();
      const isRapid = now - lastScrollTimeRef.current < 260;
      lastScrollTimeRef.current = now;
      el.scrollTo({
        left: targetLeft,
        behavior: !isRapid && delta > 0 && delta < 1200 ? 'smooth' : 'auto',
      });
      setScrollLeft((prev) => (Math.abs(prev - targetLeft) < 0.5 ? prev : targetLeft));
    },
    [count, itemWidth, viewportWidth]
  );

  // Auto-follow focusIndex whenever the active pointer changes
  useEffect(() => {
    if (typeof focusIndex !== 'number' || focusIndex < 0 || focusIndex >= count) {
      lastFocusedRef.current = null;
      return;
    }
    if (lastFocusedRef.current === focusIndex) return;
    lastFocusedRef.current = focusIndex;
    scrollToIndex(focusIndex);
  }, [focusIndex, count, scrollToIndex]);

  const handleScroll = useCallback((e) => {
    const nextLeft = e.currentTarget.scrollLeft;
    setScrollLeft((prev) => (Math.abs(prev - nextLeft) < 0.5 ? prev : nextLeft));
  }, []);

  if (count <= 0) return null;

  const totalWidth = count * itemWidth;
  const startIdx = Math.max(0, Math.floor(scrollLeft / itemWidth) - overscan);
  const endIdx = Math.min(count - 1, Math.ceil((scrollLeft + viewportWidth) / itemWidth) + overscan);

  const visStart = Math.max(0, Math.min(count - 1, Math.floor(scrollLeft / itemWidth)));
  const visEnd = Math.max(
    visStart,
    Math.min(count - 1, Math.ceil((scrollLeft + viewportWidth) / itemWidth) - 1)
  );
  const isFocusValid =
    typeof focusIndex === 'number' && focusIndex >= 0 && focusIndex < count;
  const isFocusOffscreen =
    isFocusValid && (focusIndex < visStart || focusIndex > visEnd);

  const items = [];
  for (let i = startIdx; i <= endIdx; i += 1) {
    items.push(
      <div
        key={i}
        className="vstrip-item"
        style={{ left: `${i * itemWidth}px`, width: `${itemWidth}px`, height: `${height}px` }}
      >
        {renderItem(i)}
      </div>
    );
  }

  return (
    <div className={`vstrip-wrap ${className}`}>
      <div className="vstrip-meta">
        <span className="badge badge--mono vstrip-range-badge">
          {isAr ? (
            <>
              عرض{' '}
              <bdi dir="ltr">
                [{visStart.toLocaleString()}..{visEnd.toLocaleString()}]
              </bdi>{' '}
              من {count.toLocaleString()}
            </>
          ) : (
            `Viewing [${visStart.toLocaleString()}..${visEnd.toLocaleString()}] of ${count.toLocaleString()}`
          )}
        </span>
        {isFocusValid && isFocusOffscreen && (
          <button
            type="button"
            className="chip-btn is-active font-mono"
            style={{ padding: '2px 8px', fontSize: '0.7rem', display: 'inline-flex', alignItems: 'center', gap: 4 }}
            onClick={() => scrollToIndex(focusIndex, { forceCenter: true })}
          >
            <Crosshair size={11} />
            <span>
              {isAr
                ? `تتبّع المؤشر [${focusIndex.toLocaleString()}]`
                : `Jump to [${focusIndex.toLocaleString()}]`}
            </span>
          </button>
        )}
      </div>

      <div
        ref={scrollRef}
        className="vstrip-scroll"
        dir="ltr"
        onScroll={handleScroll}
        style={{ height: `${height + 10}px` }}
      >
        <div
          className="vstrip-track"
          style={{ width: `${totalWidth}px`, height: `${height}px` }}
        >
          {items}
        </div>
      </div>
    </div>
  );
}
