import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FlaskConical,
  XCircle,
} from 'lucide-react';
import { SUBJECT_CATALOG } from '../data/catalogData';
import { SimoOwl } from '../components/brand/SimoOwl';
import { SubjectSchematic } from '../components/brand/SubjectSchematic';
import { StackView } from '../components/StackView';
import { CodeToken } from '../components/ui/CodeToken';

export function LandingView({ lang = 'ar', onNavigate, onOpenLesson }) {
  const isAr = lang === 'ar';
  const [heroStack, setHeroStack] = useState([12, 24]);
  const [heroGuess, setHeroGuess] = useState(null);
  const [heroEvent, setHeroEvent] = useState(null);

  const handleHeroPredict = (choice) => {
    setHeroGuess(choice);
    if (choice === 'top-40') {
      const next = [12, 24, 40];
      setHeroStack(next);
      setHeroEvent({ step: 1, op: 'push', value: 40, stack: next, result: null });
    } else {
      setHeroStack([12, 24]);
      setHeroEvent(null);
    }
  };

  const resetHeroMiniLab = () => {
    setHeroStack([12, 24]);
    setHeroGuess(null);
    setHeroEvent(null);
  };

  const ArrowIcon = isAr ? ArrowLeft : ArrowRight;
  const featuredSubjects = SUBJECT_CATALOG.slice(0, 3);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 36 }}>
      {/* Calm Two-Column Hero */}
      <section className="hero-grid">
        <div className="hero-copy">
          <span className="section-kicker">
            <span className="diamond-bullet" />
            <span>
              {isAr
                ? 'مختبر سيميولار لعلوم الحاسب • جامعة المنصورة'
                : 'SIMULAR CS Lab • Mansoura University'}
            </span>
          </span>

          <h1 className="hero-title">
            {isAr ? 'لا تحفظ مفاهيم علوم الحاسب فقط — ' : "Don't just memorize Computer Science — "}
            <span className="hero-title-accent">
              {isAr
                ? 'توقّع، جرّب، وشاهد كيف يعمل كل مفهوم أمامك.'
                : 'predict, experiment, and see every concept come alive.'}
            </span>
          </h1>

          <p className="hero-lead">
            {isAr
              ? 'تعلّم أساسيات علوم الحاسب — من هياكل البيانات والخوارزميات إلى أنظمة التشغيل، قواعد البيانات، والشبكات — خطوة بخطوة بشرح عربي بسيط مع الحفاظ على المصطلحات الإنجليزية، ثم جرّب بحرية في المساحة الحرة واختبر فهمك مع البومة الذكية سيمو.'
              : 'Learn Computer Science — from Data Structures & Algorithms to Operating Systems, Databases, and Architecture — step by step in simple Arabic & English, experiment freely in the Workspace, and test your understanding with Simo the Cyborg Owl.'}
          </p>

          <div className="hero-cta-row">
            <button
              type="button"
              className="btn btn--lg btn--primary"
              onClick={() => onNavigate('explore')}
            >
              <span>{isAr ? 'استكشف الدروس وتعلّم خطوة بخطوة' : 'Explore Lessons Step-by-Step'}</span>
              <ArrowIcon size={17} />
            </button>

            <button
              type="button"
              className="btn btn--lg"
              onClick={() => onNavigate('workspace')}
            >
              <FlaskConical size={17} />
              <span>{isAr ? 'المساحة الحرة' : 'Free Space'}</span>
            </button>

            <button
              type="button"
              className="btn btn--lg btn--signal"
              onClick={() => onNavigate('lab')}
            >
              <span>{isAr ? 'اختبار سيمو AI' : 'Simo AI Lab'}</span>
            </button>
          </div>
        </div>

        {/* Clean Live Hero Mini-Lab */}
        <div className="hero-minilab">
          <div className="hero-minilab-bar">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <SimoOwl
                mood={
                  heroGuess === null
                    ? 'predict'
                    : heroGuess === 'top-40'
                    ? 'verified'
                    : 'diagnose'
                }
                size={36}
              />
              <strong style={{ fontSize: '0.88rem' }}>
                {isAr ? 'توقّع النتيجة قبل التشغيل' : 'Predict Before Reveal'}
              </strong>
            </div>
            {heroGuess && (
              <button type="button" className="btn btn--sm btn--subtle" onClick={resetHeroMiniLab}>
                {isAr ? 'إعادة' : 'Reset'}
              </button>
            )}
          </div>

          <div className="hero-minilab-body">
            <div style={{ fontSize: '0.88rem', fontWeight: 600 }}>
              {isAr ? 'المكدس يبدأ بـ [12, 24]. أين يذهب العنصر عند ' : 'Stack is [12, 24]. Where does 40 go on '}
              <CodeToken tone="brand">push(40)</CodeToken>؟
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`chip-btn ${heroGuess === 'top-40' ? 'is-active' : ''}`}
                onClick={() => handleHeroPredict('top-40')}
              >
                {isAr ? 'فوق 24 (يصبح Top)' : 'Above 24 (new Top)'}
              </button>
              <button
                type="button"
                className={`chip-btn ${heroGuess === 'bottom-40' ? 'is-active' : ''}`}
                onClick={() => handleHeroPredict('bottom-40')}
              >
                {isAr ? 'أسفل 12' : 'Below 12'}
              </button>
            </div>

            {heroGuess === 'top-40' && (
              <div className="alert-box alert-box--success" style={{ padding: '7px 10px' }}>
                <CheckCircle2 size={15} />
                <span style={{ fontSize: '0.82rem' }}>
                  {isAr
                    ? 'صحيح — وفق قاعدة LIFO يدخل العنصر الجديد إلى القمة مباشرة.'
                    : 'Correct — under LIFO, push(40) lands directly on Top.'}
                </span>
              </div>
            )}

            {heroGuess === 'bottom-40' && (
              <div className="alert-box alert-box--error" style={{ padding: '7px 10px' }}>
                <XCircle size={15} />
                <span style={{ fontSize: '0.82rem' }}>
                  {isAr
                    ? 'المكدس لا يضيف من القاعدة؛ جرّب الاختيار الآخر.'
                    : 'Stacks never insert at the bottom; try the other option.'}
                </span>
              </div>
            )}

            <StackView
              stack={heroStack}
              currentEvent={heroEvent}
              currentStep={heroEvent ? 1 : 0}
              totalSteps={1}
              hasExecuted={true}
              lang={lang}
            />
          </div>
        </div>
      </section>

      {/* 3 Calm Principles */}
      <section className="pillars-grid">
        <div className="card pillar-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className="diamond-bullet" />
            <span className="badge badge--predict">01</span>
          </div>
          <h3>{isAr ? 'توقّع قبل المشاهدة' : 'Predict First'}</h3>
          <p>
            {isAr
              ? 'تسجّل توقّعك أولاً ثم يكشف المحرك الانتقال الفعلي ويوضّح سبب الاختلاف.'
              : 'Commit your prediction before reveal so misconceptions surface immediately.'}
          </p>
        </div>

        <div className="card pillar-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className="diamond-bullet" />
            <span className="badge badge--push">02</span>
          </div>
          <h3>{isAr ? 'القواعد تحكم وسيمو يوجّهك' : 'Rules Decide, Simo Guides'}</h3>
          <p>
            {isAr
              ? 'محرك حتمي يحسب الصواب والخطأ بدقة؛ والبومة الذكية سيمو تختبرك في الأسئلة والرسم والكود.'
              : 'A deterministic rule engine computes truth; Simo Owl tests you across questions, visual traces, and code.'}
          </p>
        </div>

        <div className="card pillar-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className="diamond-bullet" />
            <span className="badge badge--brand">03</span>
          </div>
          <h3>{isAr ? 'كود بايثون متصل بالرسم' : 'Synced Python IDE & Lab'}</h3>
          <p>
            {isAr
              ? 'تشغيل فعلي لبايثون مع تظليل السطر المتزامن مع حركة الذاكرة أمامك.'
              : 'Live Python execution synced line-by-line with the state visualizer.'}
          </p>
        </div>
      </section>

      {/* 3 Spacious Curriculum Cards */}
      <section style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <h2 style={{ margin: 0, fontSize: '1.22rem' }}>
            {isAr ? 'المعامل المتاحة للتجربة الآن' : 'Available Interactive Labs'}
          </h2>
          <button type="button" className="btn btn--sm" onClick={() => onNavigate('explore')}>
            <span>{isAr ? 'كل المواد' : 'All Subjects'}</span>
            <ArrowIcon size={14} />
          </button>
        </div>

        <div className="pillars-grid">
          {featuredSubjects.map((subj) => {
            const primaryLesson = subj.lessons[0];
            return (
              <div key={subj.id} className="card card--interactive subject-card">
                <div className="subject-card-visual arabesque-stage">
                  <SubjectSchematic kind={subj.schematic} />
                </div>
                <div className="subject-card-body">
                  <h3 style={{ margin: 0, fontSize: '1.02rem' }}>
                    {isAr ? subj.titleAr : subj.titleEn}
                  </h3>
                  <p style={{ margin: 0, fontSize: '0.83rem', color: 'var(--ink-secondary)' }}>
                    {isAr ? subj.summaryAr : subj.summaryEn}
                  </p>
                  <div style={{ marginTop: 'auto', paddingTop: 6 }}>
                    <button
                      type="button"
                      className="btn btn--sm btn--primary"
                      onClick={() => onOpenLesson(primaryLesson.id)}
                    >
                      <span>{isAr ? 'افتح المختبر' : 'Open Lab'}</span>
                      <ArrowIcon size={13} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
