import { SimoOwl } from './brand/SimoOwl';

export function SimoChatLauncher({ lang = 'ar', onOpen, buttonRef = null, variant = 'fab', open = false }) {
  const isAr = lang === 'ar';
  const isHeader = variant === 'header';
  const label = open ? (isAr ? 'إغلاق محادثة سيمو' : 'Close Simo Chat') : isAr ? 'تحدّث مع سيمو' : 'Chat with Simo';

  return (
    <button
      ref={buttonRef}
      type="button"
      data-simo-target="simo-chat-fab"
      className={isHeader ? `btn btn--sm nav-simo-btn${open ? ' is-open' : ''}` : 'simo-chat-fab'}
      onClick={onOpen}
      aria-label={label}
      title={label}
      aria-expanded={open}
    >
      {isHeader && open ? (
        <span aria-hidden="true">✕</span>
      ) : (
        <SimoOwl mood="idle" size={isHeader ? 22 : 38} />
      )}
      {isHeader && <span className="nav-simo-label">{isAr ? 'سيمو' : 'Simo'}</span>}
    </button>
  );
}
