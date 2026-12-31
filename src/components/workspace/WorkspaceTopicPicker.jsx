import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import {
  findWorkstationItem,
  WORKSTATION_TOPIC_GROUPS,
} from './workstationTopics';

/**
 * Scalable searchable/categorized topic picker for the Workstation top bar.
 * Keeps a fixed compact footprint regardless of how many explained topics exist.
 */
export function WorkspaceTopicPicker({
  activeId = 'stack',
  displayLabelOverride = null,
  onSelect,
  lang = 'ar',
}) {
  const isAr = lang === 'ar';
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [popoverTop, setPopoverTop] = useState(120);
  const rootRef = useRef(null);
  const inputRef = useRef(null);

  const active = useMemo(() => findWorkstationItem(activeId), [activeId]);
  const ActiveIcon = active.icon;

  useEffect(() => {
    if (!open) return undefined;
    const focusTimer = setTimeout(() => inputRef.current?.focus(), 20);
    const onPointerDown = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      clearTimeout(focusTimer);
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const q = query.trim().toLowerCase();

  const matches = (item) => {
    if (!q) return true;
    const hay = `${item.id} ${item.ar} ${item.en} ${item.keywords || ''}`.toLowerCase();
    return hay.includes(q);
  };

  const filteredGroups = WORKSTATION_TOPIC_GROUPS.map((g) => ({
    ...g,
    items: g.items.filter(matches),
  })).filter((g) => g.items.length > 0);

  const hasAnyResult = filteredGroups.length > 0;

  const handlePick = (id) => {
    onSelect?.(id);
    setOpen(false);
    setQuery('');
  };

  return (
    <div ref={rootRef} className="ws-topic-picker">
      <button
        type="button"
        className={`ws-topic-trigger ${open ? 'is-open' : ''} ${active.isCompare ? 'is-compare' : ''}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={isAr ? 'اختر الموضوع' : 'Select topic'}
        onClick={() => {
          if (!open && rootRef.current) {
            const rect = rootRef.current.getBoundingClientRect();
            const safeTop = Math.max(12, Math.min(window.innerHeight - 180, Math.round(rect.bottom + 6)));
            setPopoverTop(safeTop);
          }
          setOpen((v) => !v);
        }}
      >
        <ActiveIcon size={15} className="ws-topic-trigger-icon" />
        <span className="ws-topic-trigger-meta">
          <span className="ws-topic-trigger-cat">{isAr ? active.groupAr : active.groupEn}</span>
          <strong className="ws-topic-trigger-name" dir="ltr">
            {displayLabelOverride || active.en}
          </strong>
        </span>
        <ChevronDown size={15} className={`ws-topic-chevron ${open ? 'is-open' : ''}`} />
      </button>

      {open && (
        <div
          className="ws-topic-popover"
          style={{ '--ws-picker-top': `${popoverTop}px` }}
          role="dialog"
          aria-label={isAr ? 'قائمة مواضيع محطة العمل' : 'Workstation Topics'}
        >
          <div className="ws-topic-search-wrap">
            <Search size={14} className="ws-topic-search-icon" />
            <input
              ref={inputRef}
              type="text"
              className="input-field ws-topic-search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={isAr ? 'ابحث...' : 'Search...'}
            />
            {query && (
              <button
                type="button"
                className="btn btn--sm btn--ghost"
                style={{ padding: 2 }}
                aria-label={isAr ? 'مسح البحث' : 'Clear search'}
                onClick={() => setQuery('')}
              >
                <X size={13} />
              </button>
            )}
          </div>

          <div className="ws-topic-list" role="listbox">
            {filteredGroups.map((group) => (
              <div key={group.id} className="ws-topic-group">
                <div className="ws-topic-group-title">{isAr ? group.ar : group.en}</div>
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeId === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      className={`ws-topic-item ${isActive ? 'is-active' : ''}`}
                      onClick={() => handlePick(item.id)}
                    >
                      <Icon size={15} className="ws-topic-item-icon" />
                      <span className="ws-topic-item-text">
                        <strong dir="ltr">{item.en}</strong>
                      </span>
                      {isActive && <Check size={14} className="ws-topic-check" />}
                    </button>
                  );
                })}
              </div>
            ))}

            {!hasAnyResult && (
              <div className="ws-topic-empty">
                {isAr ? 'لا توجد نتائج' : 'No results'}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
