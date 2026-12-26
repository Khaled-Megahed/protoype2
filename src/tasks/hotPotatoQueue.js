/**
 * Hot Potato (Round-Robin Queue Elimination) coding challenge definition
 * and JavaScript reference solution.
 *
 * Input format: "Ali,Sara,Omar,Lina|2"
 *  - Comma-separated player names (trimmed; empty entries ignored)
 *  - Pipe '|' followed by non-negative integer k (number of passes per round)
 *
 * Output: Survivor player name (string), or "" if no players are provided.
 */

export const HOT_POTATO_SAMPLE_INPUTS = [
  'Ali,Sara,Omar,Lina|2',
  'A,B,C,D,E|1',
  'Noor,Zaid,Maya|0',
  'P1,P2,P3,P4|3',
  'Solo|5',
  'X,Y|2',
  '|2',
];

export function solveHotPotatoReference(text) {
  if (typeof text !== 'string') {
    return '';
  }

  const [rawNames = '', rawK = '0'] = text.split('|');
  const names = rawNames
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  if (names.length === 0) {
    return '';
  }

  const parsedK = Number.parseInt(rawK.trim(), 10);
  const k = Number.isFinite(parsedK) && parsedK >= 0 ? parsedK : 0;

  const queue = [...names];
  let size = queue.length;

  while (size > 1) {
    for (let i = 0; i < k; i += 1) {
      queue.push(queue.shift());
    }
    queue.shift();
    size -= 1;
  }

  return queue[0];
}

export const HOT_POTATO_TESTS = HOT_POTATO_SAMPLE_INPUTS.map((input, index) => ({
  id: `qtest-${index + 1}`,
  input,
  expected: solveHotPotatoReference(input),
}));

export const HOT_POTATO_TASK = {
  id: 'hot-potato-queue',
  titleAr: 'تحدي برمجي: لعبة البطاطا الساخنة (Round-Robin Queue)',
  titleEn: 'Hot Potato (Round-Robin Queue)',
  descriptionAr:
    'اكتب دالة بايثون solve(text) تحاكي تدوير اللاعبين باستخدام الطابور (Queue) عبر الدوال enqueue و dequeue و front و is_empty. الإدخال بصيغة "أسماء مفصولة بفاصلة|عدد التمريرات k"، وأعد اسم اللاعب الناجي الأخير (أو "" إذا كان الإدخال فارغاً).',
  descriptionEn:
    'Write a Python function solve(text) that simulates Hot Potato using a FIFO Queue via enqueue, dequeue, front, and is_empty. Input format is "Name1,Name2,...|k"; return the last remaining player (or "" if empty).',
  signature: 'solve(text)',
  inputPlaceholder: 'Ali,Sara,Omar,Lina|2',
  helperTokens: 'enqueue, dequeue, front, is_empty',
  examples: [
    { input: 'Ali,Sara,Omar,Lina|2', output: '"Ali"' },
    { input: 'A,B,C,D,E|1', output: '"C"' },
    { input: 'Noor,Zaid,Maya|0', output: '"Maya"' },
    { input: 'Solo|5', output: '"Solo"' },
    { input: '|2', output: '""' },
  ],
  defaultInput: 'Ali,Sara,Omar,Lina|2',
  scaffoldCode: `def solve(text):
    raw_names, raw_k = text.split("|")
    names = [n.strip() for n in raw_names.split(",") if n.strip()]
    k = int(raw_k.strip())

    if len(names) == 0:
        return ""

    # STEP 1: Add every player to the Queue using enqueue(name)

    size = len(names)
    while size > 1:
        # STEP 2: Pass k times -> enqueue(dequeue())

        # STEP 3: Eliminate the player at the front -> dequeue()
        size -= 1

    # STEP 4: Return the last remaining player using front() (or dequeue())
    return ""
`,
  solutionCode: `def solve(text):
    raw_names, raw_k = text.split("|")
    names = [n.strip() for n in raw_names.split(",") if n.strip()]
    k = int(raw_k.strip())

    if len(names) == 0:
        return ""

    for name in names:
        enqueue(name)

    size = len(names)
    while size > 1:
        for _ in range(k):
            enqueue(dequeue())
        dequeue()
        size -= 1

    return dequeue()
`,
  starterCode: `def solve(text):
    raw_names, raw_k = text.split("|")
    names = [n.strip() for n in raw_names.split(",") if n.strip()]
    k = int(raw_k.strip())

    if len(names) == 0:
        return ""

    for name in names:
        enqueue(name)

    size = len(names)
    while size > 1:
        for _ in range(k):
            enqueue(dequeue())
        dequeue()
        size -= 1

    return dequeue()
`,
  tests: HOT_POTATO_TESTS,
};
