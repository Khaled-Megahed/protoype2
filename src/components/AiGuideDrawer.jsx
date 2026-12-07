import { useState } from 'react';
import { Send, ShieldCheck, X } from 'lucide-react';
import { generateGroundedAiReply } from '../engine/aiGuideEngine';
import { SimoOwl } from './brand/SimoOwl';

export function AiGuideDrawer({
  open,
  onClose,
  lessonId,
  workspaceComponent = null,
  stage,
  currentEvent,
  lastDiagnostics = [],
  lang = 'ar',
  onHintUsed,
  unlimited = false,
}) {
  const isAr = lang === 'ar';
  const [question, setQuestion] = useState('');
  const [quotaLeft, setQuotaLeft] = useState(5);
  const [messages, setMessages] = useState([]);

  if (!open) return null;

  const isExhausted = !unlimited && quotaLeft <= 0;

  const quickPrompts =
    workspaceComponent === 'queue'
      ? isAr
        ? ['ما الفرق بين dequeue() و front()؟', 'ما قاعدة FIFO في الطابور؟', 'كيف أضيف عدة عناصر دفعة واحدة؟']
        : ['How does dequeue() differ from front()?', 'Explain FIFO in Queue', 'How can I enqueue multiple items?']
      : workspaceComponent === 'array'
      ? isAr
        ? ['لماذا يشترط Binary Search الترتيب؟', 'ما الفرق بين O(log n) و O(n²)؟', 'اشرح لي خطوات Bubble Sort']
        : ['Why must Binary Search arrays be sorted?', 'O(log n) vs O(n²)?', 'Explain Bubble Sort steps']
      : workspaceComponent === 'cpu'
      ? isAr
        ? ['ما الفرق بين FCFS و Round Robin؟', 'كيف يؤثر Time Quantum على المعالج؟', 'ما هي قائمة Ready Queue؟']
        : ['FCFS vs Round Robin?', 'How does Time Quantum affect CPU?', 'What is the Ready Queue?']
      : isAr
      ? [
          'اشرح لي آخر خطوة حدثت',
          'ما الفرق بين pop() و peek()؟',
          'لماذا يحدث Stack Underflow؟',
        ]
      : [
          'Explain the latest execution step',
          'How does pop() differ from peek()?',
          'Why does Stack Underflow happen?',
        ];

  const handleAsk = (textToAsk) => {
    const clean = (textToAsk ?? question).trim();
    if (!clean || isExhausted) return;

    const reply = generateGroundedAiReply({
      lessonId,
      workspaceComponent,
      stage,
      currentEvent,
      lastDiagnostics,
      question: clean,
      lang,
    });

    setMessages((prev) => [
      ...prev,
      { role: 'user', text: clean },
      { role: 'simo', text: reply.text, sourceTag: reply.sourceTag },
    ]);
    if (!unlimited) {
      setQuotaLeft((q) => Math.max(0, q - 1));
    }
    setQuestion('');
    if (onHintUsed) onHintUsed();
  };

  return (
    <div className="drawer-backdrop" role="dialog" aria-modal="true" aria-label="Simo AI Guide">
      <div className="drawer-panel">
        <div className="drawer-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <SimoOwl mood="idle" size={40} />
            <div>
              <strong style={{ fontSize: '0.96rem' }}>
                {isAr ? 'سيمو — البومة الذكية' : 'Simo — AI Guide'}
              </strong>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2, flexWrap: 'wrap' }}>
                <span className="badge badge--push">
                  <ShieldCheck size={11} />
                  <span>
                    {unlimited
                      ? isAr
                        ? 'مساعد سيمو (جاهز لربط AI)'
                        : 'Simo Helper (AI Hook Ready)'
                      : isAr
                      ? 'مقيّد بمحرك القواعد'
                      : 'Rules-Grounded'}
                  </span>
                </span>
                {!unlimited && <span className="badge badge--mono">{quotaLeft}/5</span>}
              </div>
            </div>
          </div>

          <button type="button" className="btn btn--sm btn--icon" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <div className="drawer-body">
          <div className="alert-box alert-box--info">
            <div>
              <strong>{isAr ? 'كيف يساعدك سيمو؟' : 'How Simo helps'}</strong>
              <div style={{ fontSize: '0.8rem', marginTop: 2 }}>
                {isAr
                  ? 'محرك القواعد يحسم الإجابة الصحيحة، وسيمو يشرح لك سبب الخطوة أو الخطأ بناءً على حالة التنفيذ الحالية.'
                  : 'Rule engine decides correctness; Simo explains why based on the live execution state.'}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {quickPrompts.map((p) => (
              <button
                key={p}
                type="button"
                className="chip-btn"
                disabled={isExhausted}
                onClick={() => handleAsk(p)}
              >
                {p}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {messages.length === 0 ? (
              <div className="empty-state" style={{ padding: '20px 10px' }}>
                <SimoOwl mood="predict" size={50} />
                <p>
                  {isAr
                    ? 'اختر سؤالاً أو اسأل سيمو عن أي خطوة لم تفهمها.'
                    : 'Pick a prompt or ask Simo about any step.'}
                </p>
              </div>
            ) : (
              messages.map((m, idx) => (
                <div
                  key={idx}
                  className="card card--padded"
                  style={{
                    padding: '10px 12px',
                    background:
                      m.role === 'user' ? 'var(--brand-primary-soft)' : 'var(--bg-subtle)',
                    borderColor:
                      m.role === 'user' ? 'var(--brand-primary-border)' : 'var(--border-subtle)',
                  }}
                >
                  {m.sourceTag && (
                    <span className="badge badge--brand" style={{ marginBottom: 6 }}>
                      {m.sourceTag}
                    </span>
                  )}
                  <div style={{ fontSize: '0.84rem' }}>{m.text}</div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="drawer-footer">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAsk();
            }}
            style={{ display: 'flex', gap: 8 }}
          >
            <input
              type="text"
              className="input-field"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              disabled={isExhausted}
              placeholder={
                isExhausted
                  ? isAr
                    ? 'انتهت حصة الأسئلة'
                    : 'Session quota reached'
                  : isAr
                  ? 'اسأل سيمو عن أي شيء هنا...'
                  : 'Ask Simo anything about this space...'
              }
            />
            <button
              type="submit"
              className="btn btn--primary"
              disabled={!question.trim() || isExhausted}
              aria-label="Send question"
            >
              <Send size={15} />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
