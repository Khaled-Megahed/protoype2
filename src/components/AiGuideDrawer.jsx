import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Loader2,
  Play,
  RotateCcw,
  Send,
  X,
} from 'lucide-react';
import { askSimoTutor } from '../engine/aiGuideEngine';
import { checkGeminiAvailability } from '../engine/geminiClient';
import { extractVisiblePageSnapshot } from '../engine/pageContextReader';
import { SimoOwl } from './brand/SimoOwl';

function renderInlineMarkdown(line, keyPrefix) {
  const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    const key = `${keyPrefix}-${idx}`;
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={key}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code key={key} dir="ltr" className="code-token">
          {part.slice(1, -1)}
        </code>
      );
    }
    return <span key={key}>{part}</span>;
  });
}

function renderFormattedMessage(rawText = '') {
  const text = String(rawText || '');
  const segments = text.split(/(```[\s\S]*?```)/g);

  return segments.map((seg, sIdx) => {
    if (seg.startsWith('```') && seg.endsWith('```')) {
      const inner = seg.slice(3, -3).replace(/^[a-zA-Z0-9_-]*\r?\n/, '').trimEnd();
      return (
        <pre key={`code-${sIdx}`} dir="ltr" className="simo-msg-code font-mono">
          {inner}
        </pre>
      );
    }

    const lines = seg.split('\n');
    return (
      <div key={`txt-${sIdx}`} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        {lines.map((line, lIdx) => {
          const trimmed = line.trim();
          if (!trimmed) {
            return <div key={`sp-${sIdx}-${lIdx}`} style={{ height: 4 }} />;
          }
          const headingMatch = trimmed.match(/^#{1,4}\s+(.+)$/);
          if (headingMatch) {
            return (
              <strong
                key={`hd-${sIdx}-${lIdx}`}
                style={{ fontSize: '0.86rem', color: 'var(--brand-primary)', marginTop: 3 }}
              >
                {renderInlineMarkdown(headingMatch[1], `hd-${sIdx}-${lIdx}`)}
              </strong>
            );
          }
          return (
            <div key={`ln-${sIdx}-${lIdx}`} style={{ lineHeight: 1.6 }}>
              {renderInlineMarkdown(line, `ln-${sIdx}-${lIdx}`)}
            </div>
          );
        })}
      </div>
    );
  });
}

export function AiGuideDrawer({
  open,
  onClose,
  onToggle = null,
  activeView = 'landing',
  pageTitle = null,
  lessonId = null,
  subLessonTitle = null,
  lessonResources = null,
  workspaceComponent = null,
  stage = 1,
  currentEvent = null,
  lastDiagnostics = [],
  studentCode = null,
  pageState = null,
  lang = 'ar',
  onHintUsed,
  unlimited = false,
  onLaunchFlyingDemo = null,
  serverQuota = null,
  hideFloatingFab = false,
  launcherRef = null,
}) {
  const isAr = lang === 'ar';
  const [question, setQuestion] = useState('');
  const [quotaLeft, setQuotaLeft] = useState(5);
  const [messages, setMessages] = useState([]);
  const [isThinking, setIsThinking] = useState(false);
  const [hasUnreadReply, setHasUnreadReply] = useState(false);
  const [hasGeminiKey, setHasGeminiKey] = useState(false);
  const [liveQuota, setLiveQuota] = useState(null);
  const activeQuota = liveQuota || serverQuota;

  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const fabRef = useRef(null);
  const prevFocusedRef = useRef(null);
  const wasOpenRef = useRef(open);
  const openRef = useRef(open);

  useEffect(() => {
    openRef.current = open;
    if (open && !wasOpenRef.current) {
      prevFocusedRef.current = document.activeElement;
    } else if (!open && wasOpenRef.current) {
      const target =
        (hideFloatingFab ? launcherRef?.current : fabRef.current) ||
        fabRef.current ||
        launcherRef?.current ||
        (prevFocusedRef.current?.isConnected ? prevFocusedRef.current : null);
      if (target) {
        requestAnimationFrame(() => target.focus());
      }
    }
    wasOpenRef.current = open;
  }, [open, hideFloatingFab, launcherRef]);

  useEffect(() => {
    if (!open) return undefined;
    let cancelled = false;
    checkGeminiAvailability().then((available) => {
      if (!cancelled) {
        setHasGeminiKey(available);
      }
    });
    const clearUnreadTimer = setTimeout(() => setHasUnreadReply(false), 0);
    const focusTimer = setTimeout(() => inputRef.current?.focus(), 140);
    return () => {
      cancelled = true;
      clearTimeout(clearUnreadTimer);
      clearTimeout(focusTimer);
    };
  }, [open]);

  // Auto-scroll chat to newest message
  useEffect(() => {
    if (!open) return;
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [open, messages.length, isThinking]);

  // Close chat on Escape
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose?.();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const viewFallbackLabel = (() => {
    switch (activeView) {
      case 'landing':
        return isAr ? 'الصفحة الرئيسية' : 'Home';
      case 'home':
        return isAr ? 'مساحتي التعليمية' : 'Student Home';
      case 'explore':
        return isAr ? 'استكشف الدروس' : 'Explore Lessons';
      case 'progress':
        return isAr ? 'تقرير التقدّم والأخطاء' : 'Progress & Diagnosis';
      case 'workspace':
      case 'free-workspace':
        return isAr ? 'المساحة الحرة' : 'Free Space';
      case 'design-system':
        return isAr ? 'دليل التصميم' : 'Design System';
      default:
        return '';
    }
  })();

  const rawPageLabel =
    pageTitle ||
    subLessonTitle ||
    (open ? extractVisiblePageSnapshot()?.pageLabel : null) ||
    viewFallbackLabel;
  const pageLabel = rawPageLabel || '';
  const isExhausted = !unlimited && !hasGeminiKey && quotaLeft <= 0;

  const quickPrompts = (() => {
    if (activeView === 'progress' || pageState?.view === 'progress') {
      return isAr
        ? ['لخّص تقدّمي الحالي', 'ما الأخطاء التي رصدها النظام؟', 'من أين أبدأ المراجعة؟']
        : ['Summarize my current progress', 'What mistakes were diagnosed?', 'Where should I review next?'];
    }
    if (activeView === 'workspace' || pageState?.view === 'free-workspace') {
      return isAr
        ? [
            'اشرح لي Binary Search خطوة بخطوة',
            'قارن بين Linear و Binary Search',
            'اشرح لي Queue بمثال حي',
            'اشرح لي Round Robin في المعالج',
          ]
        : [
            'Explain Binary Search step by step',
            'Compare Linear vs Binary Search',
            'Explain Queue with a live demo',
            'Explain Round Robin CPU scheduling',
          ];
    }
    if (lessonResources?.explanation) {
      return isAr
        ? [
            'اشرح لي بمثال آخر خطوة بخطوة',
            'ما المطلوب مني هنا؟',
            studentCode ? 'راجع الكود الحالي' : 'ما الخطأ الشائع هنا؟',
          ]
        : [
            'Explain with another example step by step',
            'What should I do here?',
            studentCode ? 'Review my code' : 'What is a common mistake here?',
          ];
    }
    if (workspaceComponent === 'queue') {
      return isAr
        ? ['ما الفرق بين dequeue() و front()؟', 'ما قاعدة FIFO في الطابور؟', 'ما سبب Queue Underflow؟']
        : ['How does dequeue() differ from front()?', 'Explain FIFO in Queue', 'Why does Queue Underflow happen?'];
    }
    if (workspaceComponent === 'array' || lessonId === 'binary-search') {
      return isAr
        ? ['لماذا يشترط Binary Search الترتيب؟', 'ما الفرق بين O(log n) و O(n)؟', 'كيف يتغير lo و hi في Binary Search؟']
        : ['Why must Binary Search arrays be sorted?', 'O(log n) vs O(n)?', 'How do lo and hi update in Binary Search?'];
    }
    if (workspaceComponent === 'cpu' || lessonId === 'cpu-scheduling') {
      return isAr
        ? ['ما الفرق بين FCFS و Round Robin؟', 'كيف يؤثر Time Quantum على المعالج؟', 'ما هي قائمة Ready Queue؟']
        : ['FCFS vs Round Robin?', 'How does Time Quantum affect CPU?', 'What is the Ready Queue?'];
    }
    if (['landing', 'home', 'explore'].includes(activeView) && !subLessonTitle) {
      return isAr
        ? ['من أين أبدأ في المنصة؟', 'ماذا أفعل في هذه الصفحة؟', 'اشرح لي المكدس بمثال بسيط', 'لخّص تقدّمي الحالي']
        : ['Where should I start?', 'What is on this page?', 'Explain Stack simply', 'Summarize my current progress'];
    }
    return isAr
      ? [
          'اشرح لي المكدس بمثال بسيط',
          'كيف تحسب الذاكرة عنوان push؟',
          'ما الحذف الكسول و Loitering؟',
          studentCode ? 'راجع الكود الحالي' : 'Dynamic Array أم Linked List؟',
        ]
      : [
          'Explain Stack simply',
          'How does push() compute RAM?',
          'What is Lazy Deletion?',
          studentCode ? 'Review my code' : 'Dynamic Array vs Linked List',
        ];
  })();

  const handleAsk = async (textToAsk) => {
    const clean = (textToAsk ?? question).trim();
    if (!clean || isExhausted || isThinking) return;

    const historySnapshot = messages.slice(-8).map((m) => ({
      role: m.role === 'user' ? 'user' : 'model',
      text: m.text,
    }));

    setQuestion('');
    setMessages((prev) => [...prev, { role: 'user', text: clean }]);
    setIsThinking(true);

    const pageSnapshot = extractVisiblePageSnapshot();

    try {
      const reply = await askSimoTutor({
        activeView,
        lessonId,
        subLessonTitle,
        lessonResources,
        workspaceComponent,
        stage,
        currentEvent,
        lastDiagnostics,
        studentCode,
        pageState,
        pageSnapshot,
        history: historySnapshot,
        question: clean,
        lang,
      });

      if (reply.mode === 'gemini' && !hasGeminiKey) {
        setHasGeminiKey(true);
      }
      if (reply.quota) {
        setLiveQuota(reply.quota);
      }

      setMessages((prev) => [
        ...prev,
        {
          role: 'simo',
          text: reply.text,
          memoryNote: reply.memoryNote || null,
          codeSnippet: reply.codeSnippet || null,
          followUps: reply.followUps || [],
          geminiError: reply.geminiError || null,
          visualPlan: reply.visualPlan || null,
        },
      ]);

      const willAutoLaunch = Boolean(
        reply.visualPlan?.autoLaunch &&
          reply.visualPlan?.steps?.length > 0 &&
          onLaunchFlyingDemo
      );

      if (willAutoLaunch) {
        onLaunchFlyingDemo(reply.visualPlan);
      } else if (!openRef.current) {
        setHasUnreadReply(true);
      }

      if (!unlimited && !hasGeminiKey && reply.mode !== 'gemini') {
        setQuotaLeft((q) => Math.max(0, q - 1));
      }
      if (onHintUsed) onHintUsed();
    } finally {
      setIsThinking(false);
    }
  };

  return (
    <>
      {/* Sticky Bottom-Corner Simo Chat Launcher Icon (desktop only; docked in header on compact viewports) */}
      {onToggle && !hideFloatingFab && (
        <motion.button
          ref={fabRef}
          type="button"
          data-simo-target="simo-chat-fab"
          className={`simo-chat-fab ${open ? 'is-open' : ''}`}
          onClick={() => {
            if (!open) setHasUnreadReply(false);
            onToggle();
          }}
          whileHover={{ scale: 1.07 }}
          whileTap={{ scale: 0.94 }}
          aria-label={
            open
              ? isAr
                ? 'إغلاق محادثة سيمو'
                : 'Close Simo Chat'
              : isAr
              ? 'تحدّث مع سيمو'
              : 'Chat with Simo'
          }
          title={isAr ? 'تحدّث مع سيمو' : 'Chat with Simo'}
          aria-expanded={open}
        >
          {open ? (
            <X size={22} />
          ) : (
            <>
              <SimoOwl mood={isThinking ? 'thinking' : 'idle'} size={38} />
              {hasUnreadReply && <span className="simo-chat-fab-dot" aria-hidden="true" />}
            </>
          )}
        </motion.button>
      )}

      {/* Modern Floating Bottom-Corner Chat Window */}
      <AnimatePresence>
        {open && (
          <motion.section
            key="simo-chat-window"
            role="dialog"
            aria-modal="false"
            aria-label={isAr ? 'محادثة سيمو' : 'Simo Chat'}
            className="simo-chat-window"
            initial={{ opacity: 0, y: 20, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
          >
            {/* Gradient Chat Header */}
            <header className="simo-chat-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                <div className="simo-chat-header-avatar">
                  <SimoOwl mood={isThinking ? 'thinking' : 'idle'} size={34} />
                  <span className="simo-chat-online-dot" aria-hidden="true" />
                </div>
                <div style={{ minWidth: 0 }}>
                  <div className="simo-chat-header-title">
                    {isAr ? 'سيمو' : 'Simo'}
                    {activeQuota && Number.isFinite(activeQuota.remaining) && Number.isFinite(activeQuota.limit) ? (
                      <span className="simo-chat-quota" title={isAr ? 'الحصة اليومية' : 'Daily quota'}>
                        {activeQuota.remaining}/{activeQuota.limit}
                      </span>
                    ) : !unlimited && !hasGeminiKey ? (
                      <span className="simo-chat-quota">{quotaLeft}/5</span>
                    ) : null}
                  </div>
                  <div className="simo-chat-header-sub">
                    {isThinking
                      ? isAr
                        ? 'يكتب الآن...'
                        : 'Typing...'
                      : pageLabel
                      ? isAr
                        ? `السياق: ${pageLabel}`
                        : `Context: ${pageLabel}`
                      : isAr
                      ? 'متصل الآن وجاهز لمساعدتك'
                      : 'Online & ready to help'}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                {messages.length > 0 && (
                  <button
                    type="button"
                    className="simo-chat-icon-btn"
                    onClick={() => {
                      setMessages([]);
                      setHasUnreadReply(false);
                    }}
                    title={isAr ? 'محادثة جديدة' : 'New chat'}
                    aria-label={isAr ? 'محادثة جديدة' : 'Clear chat'}
                  >
                    <RotateCcw size={15} />
                  </button>
                )}
                <button
                  type="button"
                  className="simo-chat-icon-btn"
                  onClick={onClose}
                  aria-label={isAr ? 'إغلاق المحادثة' : 'Close chat'}
                >
                  <X size={17} />
                </button>
              </div>
            </header>

            {/* Chat Body */}
            <div className="simo-chat-body">
              {messages.length === 0 ? (
                <div className="simo-chat-welcome">
                  <div className="simo-chat-welcome-avatar">
                    <SimoOwl mood="idle" size={50} />
                  </div>
                  <strong>
                    {isAr ? 'أهلاً! أنا سيمو 👋' : 'Hey! I’m Simo 👋'}
                  </strong>
                  <p>
                    {isAr
                      ? 'اسألني أي سؤال عن الدرس الحالي أو اطلب مثالاً أبسط — وسأرد عليك فوراً.'
                      : 'Ask me anything about this lesson, your code, or request a simpler example.'}
                  </p>
                  <div className="simo-chat-prompts">
                    {quickPrompts.map((p) => (
                      <button
                        key={p}
                        type="button"
                        className="simo-prompt-pill"
                        disabled={isExhausted || isThinking}
                        onClick={() => handleAsk(p)}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((m, idx) => {
                  const isUser = m.role === 'user';
                  const isLastSimo = !isUser && idx === messages.length - 1;

                  return (
                    <div
                      key={idx}
                      className={`simo-msg-row ${isUser ? 'simo-msg-row--user' : 'simo-msg-row--simo'}`}
                    >
                      {!isUser && (
                        <div className="simo-msg-avatar">
                          <SimoOwl mood="idle" size={26} />
                        </div>
                      )}

                      <div className={`simo-msg-bubble ${isUser ? 'simo-msg-bubble--user' : 'simo-msg-bubble--simo'}`}>
                        <div style={{ fontSize: '0.84rem' }}>
                          {isUser ? m.text : renderFormattedMessage(m.text)}
                        </div>

                        {m.geminiError && (
                          <div className="simo-msg-note" style={{ opacity: 0.8 }}>
                            {isAr
                              ? 'تعذر الاتصال حالياً — أجبناك محلياً.'
                              : 'Live connection unavailable — answered locally.'}
                          </div>
                        )}

                        {m.memoryNote && (
                          <div className="simo-msg-memory">{m.memoryNote}</div>
                        )}

                        {m.codeSnippet && (
                          <pre dir="ltr" className="simo-msg-code font-mono">
                            {m.codeSnippet}
                          </pre>
                        )}

                        {m.visualPlan?.steps?.length > 0 && onLaunchFlyingDemo && (
                          <button
                            type="button"
                            className="simo-msg-demo-btn"
                            onClick={() => onLaunchFlyingDemo(m.visualPlan)}
                          >
                            <Play size={12} />
                            <span>
                              {m.visualPlan.steps.length > 1
                                ? isAr
                                  ? `شاهد شرح سيمو التفاعلي (${m.visualPlan.steps.length} خطوات)`
                                  : `Watch Simo's Guided Lesson (${m.visualPlan.steps.length} steps)`
                                : isAr
                                ? 'شاهد سيمو يطبّقها على المحاكي'
                                : 'Watch Simo Demonstrate Live'}
                            </span>
                          </button>
                        )}

                        {isLastSimo && m.followUps?.length > 0 && (
                          <div className="simo-chat-prompts" style={{ justifyContent: 'flex-start', marginTop: 4 }}>
                            {m.followUps.map((f) => (
                              <button
                                key={f}
                                type="button"
                                className="simo-prompt-pill"
                                disabled={isExhausted || isThinking}
                                onClick={() => handleAsk(f)}
                              >
                                {f}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}

              {isThinking && (
                <div className="simo-msg-row simo-msg-row--simo">
                  <div className="simo-msg-avatar">
                    <SimoOwl mood="thinking" size={26} />
                  </div>
                  <div className="simo-msg-bubble simo-msg-bubble--simo">
                    <div className="simo-typing-dots" aria-label={isAr ? 'سيمو يكتب' : 'Simo is typing'}>
                      <span />
                      <span />
                      <span />
                    </div>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Rounded Modern Composer */}
            <footer className="simo-chat-footer">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleAsk();
                }}
                className="simo-composer"
              >
                <input
                  ref={inputRef}
                  type="text"
                  className="simo-composer-input"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  disabled={isExhausted || isThinking}
                  placeholder={
                    isExhausted
                      ? isAr
                        ? 'انتهت حصة الأسئلة'
                        : 'Session quota reached'
                      : isAr
                      ? 'اكتب رسالتك لسيمو...'
                      : 'Message Simo...'
                  }
                />
                <button
                  type="submit"
                  className="simo-composer-send"
                  disabled={!question.trim() || isExhausted || isThinking}
                  aria-label="Send message"
                >
                  {isThinking ? <Loader2 size={15} className="spin-icon" /> : <Send size={15} />}
                </button>
              </form>
            </footer>
          </motion.section>
        )}
      </AnimatePresence>
    </>
  );
}
