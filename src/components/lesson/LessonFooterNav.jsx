import { ArrowLeft, ArrowRight, CheckCircle2, Lock } from 'lucide-react';

/**
 * Shared footer navigation bar for both the Hero Focus Stage (Lessons 01-11)
 * and the Code IDE Bench (Lessons 12-15), preserving the lesson-finish lock gate.
 */
export function LessonFooterNav({
  prevSubLesson,
  nextSubLesson,
  isCurrentLessonFinished,
  lockHintText,
  onSelectSubLesson,
  onGoNextLesson,
  onFinishTrack,
  lang = 'ar',
  style,
}) {
  const isAr = lang === 'ar';
  const BackIcon = isAr ? ArrowRight : ArrowLeft;
  const NextIcon = isAr ? ArrowLeft : ArrowRight;

  return (
    <div className="study-next-footer" style={style}>
      <button
        type="button"
        className="btn btn--sm"
        disabled={!prevSubLesson}
        onClick={() => prevSubLesson && onSelectSubLesson(prevSubLesson.id)}
      >
        <BackIcon size={14} />
        <span>{isAr ? 'الدرس السابق' : 'Previous Lesson'}</span>
      </button>

      <div className="lesson-next-lock-group">
        {!isCurrentLessonFinished && (
          <span className="lesson-lock-hint">
            <Lock size={12} style={{ flexShrink: 0 }} />
            <span>{lockHintText}</span>
          </span>
        )}
        {nextSubLesson ? (
          <button
            type="button"
            className="btn btn--sm btn--primary"
            disabled={!isCurrentLessonFinished}
            onClick={onGoNextLesson}
          >
            <span>
              {isAr
                ? `الدرس التالي: ${nextSubLesson.num}`
                : `Next: Lesson ${nextSubLesson.num}`}
            </span>
            {isCurrentLessonFinished ? <NextIcon size={14} /> : <Lock size={13} />}
          </button>
        ) : (
          <button
            type="button"
            className="btn btn--sm btn--signal"
            disabled={!isCurrentLessonFinished}
            onClick={onFinishTrack}
          >
            {isCurrentLessonFinished ? <CheckCircle2 size={14} /> : <Lock size={13} />}
            <span>{isAr ? 'إنهاء المسار والعودة للخريطة' : 'Finish Track & Roadmap'}</span>
          </button>
        )}
      </div>
    </div>
  );
}
