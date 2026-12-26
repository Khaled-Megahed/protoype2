import { Component } from 'react';
import { Home, RefreshCw, RotateCcw } from 'lucide-react';
import { SimoOwl } from '../brand/SimoOwl';

export class AppErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      prevResetKey: props.resetKey,
    };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      error: error || new Error('Unexpected rendering error.'),
    };
  }

  static getDerivedStateFromProps(props, state) {
    if (props.resetKey !== state.prevResetKey) {
      return {
        prevResetKey: props.resetKey,
        hasError: false,
        error: null,
      };
    }
    return null;
  }

  componentDidCatch(error, errorInfo) {
    console.error('[AppErrorBoundary]', error, errorInfo?.componentStack || '');
  }

  handleRetry = () => {
    this.setState({ hasError: false, error: null });
  };

  handleReload = () => {
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const docLang =
      typeof document !== 'undefined' ? document.documentElement.lang : 'ar';
    const isAr = (this.props.lang || docLang || 'ar') !== 'en';
    const scope = this.props.scope || 'view';
    const isPanel = scope === 'panel';
    const errMessage = this.state.error?.message || String(this.state.error || '');

    return (
      <div
        role="alert"
        dir={isAr ? 'rtl' : 'ltr'}
        className={scope === 'app' ? 'simo-loader-splash' : 'card card--padded'}
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          gap: isPanel ? 10 : 14,
          padding: isPanel ? '24px 16px' : '40px 24px',
          minHeight: isPanel ? 220 : scope === 'app' ? '100dvh' : 320,
          width: '100%',
        }}
      >
        <SimoOwl mood="diagnose" size={isPanel ? 40 : 54} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxWidth: 460 }}>
          <h2 style={{ margin: 0, fontSize: isPanel ? '1rem' : '1.22rem' }}>
            {isPanel
              ? isAr
                ? 'حدث خطأ أثناء عرض محرر الكود'
                : 'The code editor encountered an error'
              : isAr
              ? 'حدث خطأ غير متوقع في عرض هذه الصفحة'
              : 'Something went wrong while rendering this view'}
          </h2>
          <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--ink-secondary)', lineHeight: 1.65 }}>
            {isAr
              ? 'تقدّمك وتجاربك المحفوظة في المتصفح بأمان تام. يمكنك إعادة المحاولة أو تحديث الصفحة.'
              : 'Your saved progress and experiments remain safe in your browser. Try again or reload the page.'}
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn--sm btn--primary" onClick={this.handleRetry}>
            <RotateCcw size={14} />
            <span>{isAr ? 'إعادة المحاولة' : 'Try Again'}</span>
          </button>

          {this.props.onNavigateHome && !isPanel && (
            <button
              type="button"
              className="btn btn--sm"
              onClick={() => {
                this.setState({ hasError: false, error: null });
                this.props.onNavigateHome();
              }}
            >
              <Home size={14} />
              <span>{isAr ? 'العودة للرئيسية' : 'Back to Home'}</span>
            </button>
          )}

          {!isPanel && (
            <button type="button" className="btn btn--sm btn--subtle" onClick={this.handleReload}>
              <RefreshCw size={14} />
              <span>{isAr ? 'تحديث الصفحة' : 'Reload Page'}</span>
            </button>
          )}
        </div>

        {errMessage && (
          <details style={{ maxWidth: 520, width: '100%', marginTop: 4, textAlign: isAr ? 'right' : 'left' }}>
            <summary
              style={{
                cursor: 'pointer',
                fontSize: '0.76rem',
                color: 'var(--ink-muted)',
                userSelect: 'none',
              }}
            >
              {isAr ? 'التفاصيل التقنية' : 'Technical details'}
            </summary>
            <pre
              dir="ltr"
              className="font-mono"
              style={{
                margin: '6px 0 0',
                padding: '8px 10px',
                borderRadius: 'var(--radius-xs)',
                background: 'var(--bg-subtle)',
                border: '1px solid var(--border-subtle)',
                color: 'var(--state-error)',
                fontSize: '0.73rem',
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
              }}
            >
              {errMessage}
            </pre>
          </details>
        )}
      </div>
    );
  }
}
