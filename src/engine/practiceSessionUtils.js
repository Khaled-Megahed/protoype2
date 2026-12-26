/**
 * Pure, zero-DOM utilities for Practice & Timed Exam session navigation,
 * countdown ticking, and deterministic session grading.
 */

export function clampQuestionIndex(index, total) {
  const safeTotal = Number.isFinite(total) && total > 0 ? Math.floor(total) : 0;
  if (safeTotal === 0) return 0;
  const num = Number.isFinite(index) ? Math.floor(index) : 0;
  return Math.max(0, Math.min(safeTotal - 1, num));
}

export function stepQuestionIndex(current, delta, total) {
  return clampQuestionIndex((Number(current) || 0) + (Number(delta) || 0), total);
}

export function tickCountdown(secondsLeft) {
  const safe = Number.isFinite(secondsLeft) ? Math.floor(secondsLeft) : 0;
  if (safe <= 1) {
    return { nextSeconds: 0, expired: true };
  }
  return { nextSeconds: safe - 1, expired: false };
}

export function gradePracticeSession(
  session,
  selectedByQ = {},
  { elapsedSec = 0, timedOut = false, completedAt = null } = {}
) {
  const questions = Array.isArray(session?.questions) ? session.questions : [];
  const familyBreakdown = {};
  const questionOutcomes = [];
  let correct = 0;
  let answeredCount = 0;

  for (const q of questions) {
    const rawChoice = selectedByQ ? selectedByQ[q.id] : null;
    const chosenOptionId =
      typeof rawChoice === 'string' && rawChoice.trim() ? rawChoice.trim() : null;
    const answered = chosenOptionId !== null;
    const isCorrect = answered && chosenOptionId === q.correctOptionId;

    if (answered) answeredCount += 1;
    if (isCorrect) correct += 1;

    if (!familyBreakdown[q.family]) {
      familyBreakdown[q.family] = { correct: 0, total: 0, answered: 0 };
    }
    familyBreakdown[q.family].total += 1;
    if (answered) familyBreakdown[q.family].answered += 1;
    if (isCorrect) familyBreakdown[q.family].correct += 1;

    questionOutcomes.push({
      questionId: q.id,
      family: q.family,
      difficulty: q.difficulty,
      seed: q.seed,
      conceptKey: q.conceptKey,
      mistakeCode: q.mistakeCode,
      chosenOptionId,
      answered,
      isCorrect,
    });
  }

  const total = questions.length;
  const unansweredCount = Math.max(0, total - answeredCount);
  const safeElapsed = Number.isFinite(elapsedSec) && elapsedSec >= 0 ? Math.round(elapsedSec) : 0;

  return {
    sessionId: session?.sessionId || '',
    seed: session?.seed || '',
    mode: session?.mode === 'exam' ? 'exam' : 'guided',
    difficulty: session?.difficulty || 'exam',
    mistakeCode: session?.mistakeCode || null,
    correct,
    total,
    answeredCount,
    unansweredCount,
    accuracyPct: total > 0 ? Math.round((correct / total) * 100) : 0,
    elapsedSec: safeElapsed,
    timedOut: Boolean(timedOut),
    completedAt: completedAt || new Date().toISOString(),
    familyBreakdown,
    questionOutcomes,
  };
}
