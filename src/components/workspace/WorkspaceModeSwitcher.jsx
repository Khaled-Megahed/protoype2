import { FlaskConical, Terminal } from 'lucide-react';

/**
 * Compact internal switcher between Visual Lab (`/?view=workspace`) and
 * Python Container IDE (`/?view=ide`) under the single primary nav item `المساحة الحرة`.
 */
export function WorkspaceModeSwitcher({
  mode = 'workspace',
  onSwitch = null,
  lang = 'ar',
}) {
  const isAr = lang === 'ar';

  const handleSelect = (nextMode) => {
    if (nextMode === mode) return;
    onSwitch?.(nextMode);
  };

  return (
    <div
      className="segmented-control ws-mode-switcher"
      role="tablist"
      aria-label={isAr ? 'تبديل بيئة المساحة الحرة' : 'Switch Free Workspace mode'}
    >
      <button
        type="button"
        role="tab"
        aria-selected={mode === 'workspace'}
        className={`segmented-btn ${mode === 'workspace' ? 'is-active' : ''}`}
        style={{
          minHeight: 40,
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
        }}
        onClick={() => handleSelect('workspace')}
      >
        <FlaskConical size={14} />
        <span>{isAr ? 'المختبر المرئي' : 'Visual Lab'}</span>
      </button>

      <button
        type="button"
        role="tab"
        aria-selected={mode === 'ide'}
        className={`segmented-btn ${mode === 'ide' ? 'is-active' : ''}`}
        style={{
          minHeight: 40,
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
        }}
        onClick={() => handleSelect('ide')}
      >
        <Terminal size={14} />
        <span>{isAr ? 'محرر بايثون' : 'Python IDE'}</span>
      </button>
    </div>
  );
}
