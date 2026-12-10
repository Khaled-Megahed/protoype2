/**
 * "The Stack from the inside" — builds a micro-step trace of a small program
 * against an array-backed Stack (fixed capacity + top index), so the UI can
 * show the caller line, the line inside the function, and memory cells in sync.
 */

export const STACK_CAPACITY = 6;
export const START_STATE = { data: [10, 20, null, null, null, null], top: 1 };

export const INTERNAL_CODE = {
  push: [
    'def push(self, value):',
    '    if self.top == len(self.data) - 1:',
    '        raise OverflowError("Stack Overflow")',
    '    self.top += 1',
    '    self.data[self.top] = value',
  ],
  pop: [
    'def pop(self):',
    '    if self.top == -1:',
    '        raise IndexError("Stack Underflow")',
    '    value = self.data[self.top]',
    '    self.data[self.top] = None',
    '    self.top -= 1',
    '    return value',
  ],
  peek: [
    'def peek(self):',
    '    if self.top == -1:',
    '        raise IndexError("Stack is empty")',
    '    return self.data[self.top]',
  ],
  is_empty: ['def is_empty(self):', '    return self.top == -1'],
};

export const DEFAULT_PROGRAM = [
  { op: 'push', arg: 30 },
  { op: 'peek' },
  { op: 'pop' },
  { op: 'is_empty' },
];

export function memoryAddress(i) {
  return '0x' + (0x1000 + i * 4).toString(16).toUpperCase();
}

export function programLineText(o) {
  if (o.op === 'push') return `s.push(${o.arg})`;
  return `s.${o.op}()`;
}

function makeEvent(base, extra) {
  return {
    kind: 'stack-internal',
    data: base.data.slice(),
    top: base.top,
    op: null,
    progIndex: -1,
    line: 0,
    hlCell: -1,
    hlTop: false,
    value: null,
    error: false,
    code: '',
    textAr: '',
    textEn: '',
    ...extra,
  };
}

function traceOne(o, b, k) {
  const events = [];
  const add = (base, extra) => events.push(makeEvent(base, { op: o.op, progIndex: k, ...extra }));
  const empty = b.top === -1;

  if (o.op === 'push') {
    const full = b.top === STACK_CAPACITY - 1;
    add(b, {
      line: 1,
      code: programLineText(o),
      textAr: `نستدعي push(${o.arg})، فينتقل التنفيذ إلى داخل الدالة.`,
      textEn: `Calling push(${o.arg}) jumps into the function.`,
    });
    add(b, {
      line: 2,
      hlTop: true,
      code: 'if self.top == len(self.data) - 1',
      textAr: full
        ? 'top يشير لآخر خانة، الـ Stack ممتلئ!'
        : `هل الـ Stack ممتلئ؟ top = ${b.top} والسعة ${STACK_CAPACITY}، إذن لا. نكمل.`,
      textEn: full
        ? 'top points at the last cell: the stack is full!'
        : `Is it full? top = ${b.top}, capacity ${STACK_CAPACITY}: no, continue.`,
    });
    if (full) {
      add(b, {
        line: 3,
        error: true,
        code: 'raise OverflowError',
        textAr: 'Stack Overflow: لا توجد خانة فارغة في الذاكرة.',
        textEn: 'Stack Overflow: no free cell left in memory.',
      });
      return { events, result: 'Error', error: true };
    }
    const t = b.top + 1;
    add({ data: b.data, top: t }, {
      line: 4,
      hlTop: true,
      code: 'self.top += 1',
      textAr: `نحرّك المؤشر top خانة لأعلى: من ${b.top} إلى ${t}.`,
      textEn: `Move top up one cell: ${b.top} → ${t}.`,
    });
    const d = b.data.slice();
    d[t] = o.arg;
    add({ data: d, top: t }, {
      line: 5,
      hlCell: t,
      code: 'self.data[self.top] = value',
      textAr: `نكتب ${o.arg} في الخانة [${t}] عند العنوان ${memoryAddress(t)}. انتهت push.`,
      textEn: `Write ${o.arg} into cell [${t}] at ${memoryAddress(t)}. push is done.`,
    });
    return { events, result: 'None' };
  }

  if (o.op === 'pop' || o.op === 'peek') {
    const isPop = o.op === 'pop';
    add(b, {
      line: 1,
      code: programLineText(o),
      textAr: `نستدعي ${o.op}()، فينتقل التنفيذ إلى داخل الدالة.`,
      textEn: `Calling ${o.op}() jumps into the function.`,
    });
    add(b, {
      line: 2,
      hlTop: true,
      code: 'if self.top == -1',
      textAr: empty ? 'top = -1، الـ Stack فارغ!' : `هل الـ Stack فارغ؟ top = ${b.top}، إذن لا. نكمل.`,
      textEn: empty ? 'top = -1: the stack is empty!' : `Is it empty? top = ${b.top}: no, continue.`,
    });
    if (empty) {
      add(b, {
        line: 3,
        error: true,
        code: 'raise IndexError',
        textAr: isPop ? 'Stack Underflow: لا يوجد عنصر لنحذفه.' : 'لا يوجد عنصر في القمة لنقرأه.',
        textEn: isPop ? 'Stack Underflow: nothing to remove.' : 'Nothing on top to read.',
      });
      return { events, result: 'Error', error: true };
    }
    const v = b.data[b.top];
    if (!isPop) {
      add(b, {
        line: 4,
        hlCell: b.top,
        value: v,
        code: 'return self.data[self.top]',
        textAr: `نقرأ ${v} من الخانة [${b.top}] ونُرجعها، دون أن نغيّر أي شيء في الذاكرة.`,
        textEn: `Read ${v} from cell [${b.top}] and return it. Memory is unchanged.`,
      });
      return { events, result: String(v) };
    }
    add(b, {
      line: 4,
      hlCell: b.top,
      value: v,
      code: 'value = self.data[self.top]',
      textAr: `نقرأ القيمة ${v} من الخانة [${b.top}] ونحفظها في المتغير value.`,
      textEn: `Read ${v} from cell [${b.top}] into value.`,
    });
    const d = b.data.slice();
    d[b.top] = null;
    add({ data: d, top: b.top }, {
      line: 5,
      hlCell: b.top,
      value: v,
      code: 'self.data[self.top] = None',
      textAr: `نمسح الخانة [${b.top}] من الذاكرة.`,
      textEn: `Clear cell [${b.top}].`,
    });
    add({ data: d, top: b.top - 1 }, {
      line: 6,
      hlTop: true,
      value: v,
      code: 'self.top -= 1',
      textAr: `نحرّك المؤشر top خانة لأسفل: من ${b.top} إلى ${b.top - 1}.`,
      textEn: `Move top down one cell: ${b.top} → ${b.top - 1}.`,
    });
    add({ data: d, top: b.top - 1 }, {
      line: 7,
      value: v,
      code: 'return value',
      textAr: `pop تُرجع ${v} لمن استدعاها. انتهت العملية.`,
      textEn: `pop returns ${v} to the caller.`,
    });
    return { events, result: String(v) };
  }

  // is_empty
  add(b, {
    line: 1,
    code: programLineText(o),
    textAr: 'نستدعي is_empty()، فينتقل التنفيذ إلى داخل الدالة.',
    textEn: 'Calling is_empty() jumps into the function.',
  });
  add(b, {
    line: 2,
    hlTop: true,
    code: 'return self.top == -1',
    textAr: `لا نلمس الخانات أبداً، فقط ننظر إلى top: قيمته ${b.top}${empty ? '، إذن الـ Stack فارغ ← True.' : '، وهو ليس -1، إذن ← False.'}`,
    textEn: `No cells are touched, only top is checked: ${b.top}${empty ? ' → True.' : ' ≠ -1 → False.'}`,
  });
  return { events, result: empty ? 'True' : 'False' };
}

/**
 * Returns { events, results } where results[k] = { atStep, value, error }.
 * atStep is 1-based to match useTimeline's currentStep.
 */
export function traceProgram(program, start = START_STATE) {
  let b = { data: start.data.slice(), top: start.top };
  let events = [];
  const results = [];
  for (let k = 0; k < program.length; k += 1) {
    const r = traceOne(program[k], b, k);
    events = events.concat(r.events);
    results.push({ atStep: events.length, value: r.result, error: Boolean(r.error) });
    const last = r.events[r.events.length - 1];
    b = { data: last.data, top: last.top };
    if (r.error) break;
  }
  return { events, results };
}
