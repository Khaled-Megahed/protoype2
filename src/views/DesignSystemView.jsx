import { SimoOwl } from '../components/brand/SimoOwl';
import { SimularLogo } from '../components/brand/SimularLogo';
import { CodeToken } from '../components/ui/CodeToken';

const SWATCHES = [
  { name: 'Parchment / Warm Obsidian', token: '--bg-canvas', lightHex: '#FAF7F2', darkHex: '#141210' },
  { name: 'Surface Card', token: '--bg-surface', lightHex: '#FFFFFF', darkHex: '#1C1916' },
  { name: 'Deep Nile / Refined Teal', token: '--brand-primary', lightHex: '#0F5257', darkHex: '#3AA69E' },
  { name: 'Brass / Burnished Brass', token: '--accent-signal-fill', lightHex: '#C88224', darkHex: '#D99B3C' },
  { name: 'Mutate / Verified', token: '--state-push', lightHex: '#16795A', darkHex: '#48B084' },
  { name: 'Pop / Terracotta', token: '--state-pop', lightHex: '#C24B2C', darkHex: '#DF6B4D' },
  { name: 'Invariant Check', token: '--state-check', lightHex: '#6342A8', darkHex: '#B395E6' },
  { name: 'Rule Fault', token: '--state-error', lightHex: '#B8293D', darkHex: '#E56B78' },
];

export function DesignSystemView({ lang = 'ar', theme = 'light', onToggleTheme }) {
  const isAr = lang === 'ar';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <span className="section-kicker">
            <span className="diamond-bullet" />
            <span>{isAr ? 'الهوية العربية ونظام التصميم' : 'Arabic Brand Identity & Design System'}</span>
          </span>
          <h1 style={{ margin: '4px 0 0', fontSize: '1.5rem' }}>
            {isAr ? 'سيميولار — المختبر الخوارزمي المعاصر' : 'SIMULAR — Modern Arabic Computational Craft'}
          </h1>
        </div>
        <button type="button" className="btn btn--primary" onClick={onToggleTheme}>
          {theme === 'light'
            ? isAr
              ? 'معاينة حِبر المخطوط (داكن)'
              : 'Preview Warm Obsidian Dark'
            : isAr
            ? 'معاينة ورق المخطوط (نهاري)'
            : 'Preview Parchment Light'}
        </button>
      </div>

      <div className="two-col-grid">
        <div className="card card--padded" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <strong style={{ fontSize: '0.96rem' }}>
            {isAr ? '1. شعار رأس البومة الذكية سيمو (Simo Head Logo)' : '1. Simo Head (Idle) Logo Variations'}
          </strong>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="arabesque-stage" style={{ padding: 14, borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
              <SimularLogo variant="full" size={36} lang={lang} />
            </div>
            <div className="arabesque-stage" style={{ padding: 14, borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
              <SimularLogo variant="compact" size={32} lang={lang} />
            </div>
            <div className="arabesque-stage" style={{ padding: 14, borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)', display: 'flex', alignItems: 'center', gap: 10 }}>
              <SimularLogo variant="mark" size={34} />
              <span style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>Favicon / Mark</span>
            </div>
            <div className="arabesque-stage" style={{ padding: 14, borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
              <SimularLogo variant="compact" size={30} mono lang={lang} />
            </div>
          </div>
        </div>

        <div className="card card--padded" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <strong style={{ fontSize: '0.96rem' }}>
            {isAr ? '2. شخصية البومة الذكية سيمو (Simo Cyborg Owl)' : '2. Simo the Cyborg Owl States'}
          </strong>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-around', flexWrap: 'wrap', gap: 12, padding: '8px 0' }}>
            {['idle', 'predict', 'verified', 'diagnose', 'thinking'].map((mood) => (
              <div key={mood} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                <SimoOwl mood={mood} size={48} />
                <span className="badge badge--mono">{mood}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="card card--padded" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <strong style={{ fontSize: '0.96rem' }}>
          {isAr ? '3. لوحة الألوان (ورق المخطوط النهاري / حِبر المخطوط الداكن)' : '3. Color Palette (Parchment Light / Warm Obsidian Dark)'}
        </strong>
        <div className="swatch-grid">
          {SWATCHES.map((sw) => (
            <div
              key={sw.token}
              style={{
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-sm)',
                overflow: 'hidden',
                background: 'var(--bg-subtle)',
              }}
            >
              <div style={{ height: 46, background: `var(${sw.token})`, borderBottom: '1px solid var(--border-subtle)' }} />
              <div style={{ padding: '8px 10px' }}>
                <div style={{ fontWeight: 700, fontSize: '0.8rem' }}>{sw.name}</div>
                <div dir="ltr" className="font-mono" style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>
                  {theme === 'dark' ? sw.darkHex : sw.lightHex}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="two-col-grid">
        <div className="card card--padded" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <strong style={{ fontSize: '0.96rem' }}>
            {isAr ? '4. الأزرار والحالات' : '4. Buttons & Badges'}
          </strong>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn--primary">Nile Primary</button>
            <button type="button" className="btn btn--signal">Brass Action</button>
            <button type="button" className="btn">Secondary</button>
            <button type="button" className="btn btn--subtle">Subtle</button>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <span className="badge badge--mono badge--push">PUSH</span>
            <span className="badge badge--mono badge--pop">POP</span>
            <span className="badge badge--mono badge--peek">PEEK</span>
            <span className="badge badge--mono badge--predict">PREDICT</span>
            <span className="badge badge--mono badge--check">IS_EMPTY</span>
            <span className="badge badge--mono badge--error">UNDERFLOW</span>
          </div>
        </div>

        <div className="card card--padded" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <strong style={{ fontSize: '0.96rem' }}>
            {isAr ? '5. الطباعة وعزل الكود (Bidi)' : '5. Bilingual Bidi Typography'}
          </strong>
          <div style={{ fontSize: '0.92rem' }}>
            {isAr ? (
              <>
                عند تنفيذ <CodeToken tone="brand">push(35)</CodeToken> ثم{' '}
                <CodeToken tone="signal">pop()</CodeToken> تبقى الأقواس منضبطة بتعقيد{' '}
                <CodeToken>O(1)</CodeToken>.
              </>
            ) : (
              <>
                Calling <CodeToken tone="brand">push(35)</CodeToken> and{' '}
                <CodeToken tone="signal">pop()</CodeToken> runs in{' '}
                <CodeToken>O(1)</CodeToken>.
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
