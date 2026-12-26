/**
 * Lightweight misconception routing index (zero bilingual prose).
 * Keeps the application entry bundle free of the 35 kB `misconceptionRegistry.js`
 * prose catalog while providing exact code -> conceptKey / practiceFamily lookups.
 */

export const TRACK_CHALLENGE_CODES = Object.freeze({
  stack: Object.freeze([
    'EMPTY_STACK_OP',
    'CLOSING_BRACKET_PUSHED',
    'UNCLOSED_OPENING_BRACKETS',
    'BRACKET_MISMATCH',
    'INVALID_RETURN_TYPE',
  ]),
  queue: Object.freeze([
    'EMPTY_QUEUE_OP',
    'INVALID_QUEUE_RETURN_TYPE',
    'WRONG_ROTATION_ORDER',
  ]),
  'binary-search': Object.freeze([
    'BS_INFINITE_LOOP',
    'BS_INVALID_RETURN_TYPE',
    'BS_OFF_BY_ONE_SINGLE',
  ]),
  'linear-search': Object.freeze([
    'LS_BUILTIN_INDEX',
    'LS_INVALID_RETURN_TYPE',
    'LS_EARLY_MINUS_ONE',
  ]),
});

export const CODE_TO_CONCEPT_KEY = Object.freeze({
  EMPTY_STACK_OP: 'stack-underflow',
  CLOSING_BRACKET_PUSHED: 'stack-lifo-brackets',
  UNCLOSED_OPENING_BRACKETS: 'stack-lifo-brackets',
  BRACKET_MISMATCH: 'stack-lifo-brackets',
  INVALID_RETURN_TYPE: 'stack-peek-pop',
  EMPTY_QUEUE_OP: 'queue-underflow',
  INVALID_QUEUE_RETURN_TYPE: 'queue-fifo',
  WRONG_ROTATION_ORDER: 'queue-fifo',
  BS_INFINITE_LOOP: 'bs-halving-bounds',
  BS_INVALID_RETURN_TYPE: 'bs-not-found',
  BS_OFF_BY_ONE_SINGLE: 'bs-boundary',
  LS_BUILTIN_INDEX: 'ls-sequential-scan',
  LS_INVALID_RETURN_TYPE: 'ls-not-found',
  LS_EARLY_MINUS_ONE: 'ls-not-found',
  LIFO_INSERT_AT_BOTTOM: 'stack-lifo-order',
  CONFUSE_PEEK_WITH_POP: 'stack-peek-pop',
  EMPTY_STACK_UNDERFLOW_MISS: 'stack-underflow',
  'CHECKPOINT_DSMC-1': 'ds-adt-choice',
  'CHECKPOINT_DSMC-2': 'ds-adt-choice',
  'CHECKPOINT_ALGOMC-1': 'complexity-cases',
  'CHECKPOINT_ALGOMC-2': 'complexity-cases',
  'CHECKPOINT_MC-1': 'stack-lifo-order',
  'CHECKPOINT_MC-2': 'stack-underflow',
  'CHECKPOINT_MC-3': 'memory-resize',
  'CHECKPOINT_QMC-1': 'queue-fifo',
  'CHECKPOINT_QMC-2': 'queue-underflow',
  'CHECKPOINT_QMC-3': 'memory-circular-wrap',
  'CHECKPOINT_LSMC-1': 'ls-early-exit',
  'CHECKPOINT_LSMC-2': 'complexity-growth',
  'CHECKPOINT_BSMC-1': 'bs-halving-bounds',
  'CHECKPOINT_BSMC-2': 'bs-boundary',
  'CHECKPOINT_BSMC-3': 'bs-duplicates',
  PRAC_STACK_LIFO_ORDER: 'stack-lifo-order',
  PRAC_STACK_PEEK_POP: 'stack-peek-pop',
  PRAC_STACK_UNDERFLOW: 'stack-underflow',
  PRAC_QUEUE_FIFO_ORDER: 'queue-fifo',
  PRAC_QUEUE_FRONT_DEQUEUE: 'queue-front-dequeue',
  PRAC_QUEUE_UNDERFLOW: 'queue-underflow',
  PRAC_RAM_OFFSET_STRIDE: 'memory-ram-offset',
  PRAC_CIRCULAR_MODULO_WRAP: 'memory-circular-wrap',
  PRAC_DYNAMIC_RESIZE_COPIES: 'memory-resize',
  PRAC_LS_COMPARISON_COUNT: 'ls-early-exit',
  PRAC_LS_NOT_FOUND: 'ls-not-found',
  PRAC_BS_MID_CALC: 'bs-mid-calc',
  PRAC_BS_HALVING_BOUND: 'bs-halving-bounds',
  PRAC_BS_NOT_FOUND_COLLAPSE: 'bs-not-found',
  PRAC_COMPLEXITY_GROWTH: 'complexity-growth',
  PRAC_COMPLEXITY_CASES: 'complexity-cases',
});

export const CODE_TO_PRACTICE_FAMILY = Object.freeze({
  EMPTY_STACK_OP: 'stack-trace',
  CLOSING_BRACKET_PUSHED: 'stack-trace',
  UNCLOSED_OPENING_BRACKETS: 'stack-trace',
  BRACKET_MISMATCH: 'stack-trace',
  INVALID_RETURN_TYPE: 'stack-trace',
  EMPTY_QUEUE_OP: 'queue-trace',
  INVALID_QUEUE_RETURN_TYPE: 'queue-trace',
  WRONG_ROTATION_ORDER: 'queue-trace',
  BS_INFINITE_LOOP: 'binary-search-trace',
  BS_INVALID_RETURN_TYPE: 'binary-search-trace',
  BS_OFF_BY_ONE_SINGLE: 'binary-search-trace',
  LS_BUILTIN_INDEX: 'linear-search-trace',
  LS_INVALID_RETURN_TYPE: 'linear-search-trace',
  LS_EARLY_MINUS_ONE: 'linear-search-trace',
  LIFO_INSERT_AT_BOTTOM: 'stack-trace',
  CONFUSE_PEEK_WITH_POP: 'stack-trace',
  EMPTY_STACK_UNDERFLOW_MISS: 'stack-trace',
  'CHECKPOINT_DSMC-1': 'complexity',
  'CHECKPOINT_DSMC-2': 'complexity',
  'CHECKPOINT_ALGOMC-1': 'complexity',
  'CHECKPOINT_ALGOMC-2': 'complexity',
  'CHECKPOINT_MC-1': 'stack-trace',
  'CHECKPOINT_MC-2': 'stack-trace',
  'CHECKPOINT_MC-3': 'memory-address',
  'CHECKPOINT_QMC-1': 'queue-trace',
  'CHECKPOINT_QMC-2': 'queue-trace',
  'CHECKPOINT_QMC-3': 'memory-address',
  'CHECKPOINT_LSMC-1': 'linear-search-trace',
  'CHECKPOINT_LSMC-2': 'complexity',
  'CHECKPOINT_BSMC-1': 'binary-search-trace',
  'CHECKPOINT_BSMC-2': 'binary-search-trace',
  'CHECKPOINT_BSMC-3': 'binary-search-trace',
  PRAC_STACK_LIFO_ORDER: 'stack-trace',
  PRAC_STACK_PEEK_POP: 'stack-trace',
  PRAC_STACK_UNDERFLOW: 'stack-trace',
  PRAC_QUEUE_FIFO_ORDER: 'queue-trace',
  PRAC_QUEUE_FRONT_DEQUEUE: 'queue-trace',
  PRAC_QUEUE_UNDERFLOW: 'queue-trace',
  PRAC_RAM_OFFSET_STRIDE: 'memory-address',
  PRAC_CIRCULAR_MODULO_WRAP: 'memory-address',
  PRAC_DYNAMIC_RESIZE_COPIES: 'memory-address',
  PRAC_LS_COMPARISON_COUNT: 'linear-search-trace',
  PRAC_LS_NOT_FOUND: 'linear-search-trace',
  PRAC_BS_MID_CALC: 'binary-search-trace',
  PRAC_BS_HALVING_BOUND: 'binary-search-trace',
  PRAC_BS_NOT_FOUND_COLLAPSE: 'binary-search-trace',
  PRAC_COMPLEXITY_GROWTH: 'complexity',
  PRAC_COMPLEXITY_CASES: 'complexity',
});

export function getConceptKeyForCode(code) {
  const key = String(code || '').trim().toUpperCase();
  if (!key) return null;
  return CODE_TO_CONCEPT_KEY[key] || null;
}

export function getPracticeFamilyForCode(code) {
  const key = String(code || '').trim().toUpperCase();
  if (!key) return null;
  return CODE_TO_PRACTICE_FAMILY[key] || null;
}

export function getCodesForTrackChallenge(trackId) {
  return TRACK_CHALLENGE_CODES[trackId] ? [...TRACK_CHALLENGE_CODES[trackId]] : [];
}
