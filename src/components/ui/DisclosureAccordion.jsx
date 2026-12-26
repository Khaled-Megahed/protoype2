import { useState } from 'react';
import { ChevronDown } from 'lucide-react';

export function DisclosureAccordion({
  title,
  subtitle = '',
  badge = null,
  defaultOpen = false,
  children,
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="ref-disclosure">
      <button
        type="button"
        className="ref-disclosure-trigger"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <div className="ref-disclosure-copy">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <strong>{title}</strong>
            {badge}
          </div>
          {subtitle && <span>{subtitle}</span>}
        </div>
        <ChevronDown
          size={18}
          className={`ref-disclosure-chevron ${open ? 'is-open' : ''}`}
          aria-hidden="true"
        />
      </button>
      {open && <div className="ref-disclosure-body">{children}</div>}
    </div>
  );
}
