/**
 * SERVER-ONLY PRIVATE ARENA BANK.
 * Contains hidden test suites, verified Python reference solutions, and editorials.
 *
 * CRITICAL SECURITY INVARIANT:
 * This module MUST NEVER be imported from `src/` or shipped in `dist/assets/`.
 * It is used ONLY by the Phase 4 isolated Judge worker & automated server tests.
 */

export const ARENA_PRIVATE_BANK = Object.freeze({
  'balanced-brackets': {
    hiddenTests: [
      { input: '', expected: true },
      { input: '((((', expected: false },
      { input: '))))', expected: false },
      { input: 'hello (world) [1+{2*3}]', expected: true },
      { input: '{[(])}', expected: false },
      { input: '[]{}()'.repeat(200), expected: true },
    ],
    referenceSolution: `def solve(raw_input):
    pairs = {')': '(', ']': '[', '}': '{'}
    stack = []
    for ch in raw_input:
        if ch in '([{':
            stack.append(ch)
        elif ch in ')]}':
            if not stack or stack.pop() != pairs[ch]:
                return False
    return len(stack) == 0
`,
    editorialAr: 'ندفع أقواس الفتح في المكدس، وعند قوس الإغلاق نقارنه بأعلى المكدس مع حماية حالة الفراغ.',
    editorialEn: 'Push openers onto a stack; on each closer guard empty stack and verify the popped opener matches.',
  },
  'stack-undo-text-editor': {
    hiddenTests: [
      { input: '', expected: '' },
      { input: 'UNDO\nUNDO', expected: '' },
      { input: 'TYPE a\nTYPE b\nUNDO\nTYPE c\nUNDO\nUNDO', expected: '' },
      { input: 'TYPE hello \nTYPE world\nCLEAR\nTYPE new\nUNDO\nUNDO', expected: 'hello world' },
      { input: 'TYPE 1\nCLEAR\nCLEAR\nUNDO', expected: '' },
    ],
    referenceSolution: `def solve(raw_input):
    history = []
    text = ""
    for line in raw_input.splitlines():
        if line.startswith("TYPE "):
            history.append(text)
            text += line[5:]
        elif line == "CLEAR":
            history.append(text)
            text = ""
        elif line == "UNDO":
            if history:
                text = history.pop()
    return text
`,
    editorialAr: 'نخزن لقطة النص السابق في مكدس history قبل كل TYPE أو CLEAR ثم نستعيدها عند UNDO.',
    editorialEn: 'Snapshot the prior text onto a history stack before TYPE/CLEAR and restore on UNDO.',
  },
  'hot-potato-survivor': {
    hiddenTests: [
      { input: 'Solo|9', expected: 'Solo' },
      { input: 'Noor,Zaid,Maya|0', expected: 'Maya' },
      { input: 'P1,P2,P3,P4|3', expected: 'P2' },
      { input: 'X,Y|2', expected: 'Y' },
      { input: 'A,B,C,D,E,F|100', expected: 'B' },
    ],
    referenceSolution: `from collections import deque

def solve(raw_input):
    raw_names, raw_k = raw_input.split("|")
    names = [n.strip() for n in raw_names.split(",") if n.strip()]
    if not names:
        return ""
    k = max(0, int(raw_k.strip()))
    q = deque(names)
    while len(q) > 1:
        steps = k % len(q)
        for _ in range(steps):
            q.append(q.popleft())
        q.popleft()
    return q[0]
`,
    editorialAr: 'استخدام deque مع التدوير بمقدار k % len(q) يمنح تعقيداً أفضل وعمليات O(1).',
    editorialEn: 'Use collections.deque and rotate k % len(q) steps per elimination round.',
  },
  'circular-buffer-sim': {
    hiddenTests: [
      { input: '3\nENQ a\nENQ b\nENQ c\nDEQ\nDEQ\nENQ d\nENQ e\nDEQ\nDEQ\nDEQ\nDEQ', expected: [true, true, true, 'a', 'b', true, true, 'c', 'd', 'e', null] },
      { input: '1\nENQ 1\nENQ 2\nDEQ\nENQ 3\nFRONT', expected: [true, false, '1', true, '3'] },
      { input: '2\nFRONT\nDEQ', expected: [null, null] },
    ],
    referenceSolution: `def solve(raw_input):
    lines = [l.strip() for l in raw_input.splitlines() if l.strip()]
    cap = int(lines[0])
    buf = [None] * cap
    front = 0
    size = 0
    out = []
    for cmd in lines[1:]:
        if cmd.startswith("ENQ "):
            if size == cap:
                out.append(False)
            else:
                rear = (front + size) % cap
                buf[rear] = cmd[4:]
                size += 1
                out.append(True)
        elif cmd == "DEQ":
            if size == 0:
                out.append(None)
            else:
                val = buf[front]
                buf[front] = None
                front = (front + 1) % cap
                size -= 1
                out.append(val)
        elif cmd == "FRONT":
            out.append(None if size == 0 else buf[front])
    return out
`,
    editorialAr: 'الفهرسة الدائرية عبر % cap تعيد استخدام الخانات المحررة بدون إزاحة عناصر المصفوفة.',
    editorialEn: 'Modulo indexing wraps rear and front pointers cleanly in O(1) without array shifts.',
  },
  'linear-search-first': {
    hiddenTests: [
      { input: '10,20,30,40|99', expected: -1 },
      { input: '77|77', expected: 0 },
      { input: '77|1', expected: -1 },
      { input: '-5,-3,-3,0,2|-3', expected: 1 },
      { input: '1,2,3,4,5|5', expected: 4 },
    ],
    referenceSolution: `def solve(raw_input):
    raw_nums, raw_target = raw_input.split("|")
    nums = [int(x.strip()) for x in raw_nums.split(",") if x.strip()]
    target = int(raw_target.strip())
    for i, v in enumerate(nums):
        if v == target:
            return i
    return -1
`,
    editorialAr: 'فحص تسلسلي مع توقف مبكر عند أول تطابق.',
    editorialEn: 'Sequential O(n) scan returning immediately upon the first matching index.',
  },
  'linear-search-find-all-max': {
    hiddenTests: [
      { input: '7', expected: [0] },
      { input: '4,4,4,4', expected: [0, 1, 2, 3] },
      { input: '-10,-20,-5,-5,-30', expected: [2, 3] },
      { input: '1,2,3,4,5', expected: [4] },
      { input: '9,1,2,3,9', expected: [0, 4] },
    ],
    referenceSolution: `def solve(raw_input):
    nums = [int(x.strip()) for x in raw_input.split(",") if x.strip()]
    if not nums:
        return []
    max_val = nums[0]
    indices = [0]
    for i in range(1, len(nums)):
        if nums[i] > max_val:
            max_val = nums[i]
            indices = [i]
        elif nums[i] == max_val:
            indices.append(i)
    return indices
`,
    editorialAr: 'مرور واحد O(n) يحدّث القيمة العظمى ويحفظ جميع الفهارس المتساوية.',
    editorialEn: 'Single-pass scan resetting the index list on strictly larger values and appending ties.',
  },
  'binary-search-exact': {
    hiddenTests: [
      { input: '2,5,8,12,16,23,38,56|2', expected: 0 },
      { input: '2,5,8,12,16,23,38,56|56', expected: 7 },
      { input: '4,9,14,21,29,35|18', expected: -1 },
      { input: '4,9,14,21,29,35|1', expected: -1 },
      { input: '4,9,14,21,29,35|99', expected: -1 },
    ],
    referenceSolution: `def solve(raw_input):
    raw_nums, raw_target = raw_input.split("|")
    nums = [int(x.strip()) for x in raw_nums.split(",") if x.strip()]
    target = int(raw_target.strip())
    low, high = 0, len(nums) - 1
    while low <= high:
        mid = (low + high) // 2
        if nums[mid] == target:
            return mid
        if nums[mid] < target:
            low = mid + 1
        else:
            high = mid - 1
    return -1
`,
    editorialAr: 'تنصيف نطاق البحث في كل خطوة يضمن تعقيداً زمنياً O(log n).',
    editorialEn: 'Halving the closed interval [low, high] guarantees O(log n) lookup.',
  },
  'binary-search-first-occurrence': {
    hiddenTests: [
      { input: '|5', expected: -1 },
      { input: '2,2,2,2,2|2', expected: 0 },
      { input: '1,2,3,4,4,4|4', expected: 3 },
      { input: '1,2,3,4,5|1', expected: 0 },
      { input: '1,2,3,4,5|6', expected: -1 },
    ],
    referenceSolution: `def solve(raw_input):
    raw_nums, raw_target = raw_input.split("|")
    nums = [int(x.strip()) for x in raw_nums.split(",") if x.strip()]
    target = int(raw_target.strip())
    low, high, ans = 0, len(nums) - 1, -1
    while low <= high:
        mid = (low + high) // 2
        if nums[mid] == target:
            ans = mid
            high = mid - 1
        elif nums[mid] < target:
            low = mid + 1
        else:
            high = mid - 1
    return ans
`,
    editorialAr: 'لا نتوقف عند أول تطابق؛ نحفظ الإجابة ونضيّق نحو اليسار للعثور على أول ظهور.',
    editorialEn: 'Record matches and continue narrowing left (`high = mid - 1`) to guarantee the first occurrence.',
  },
  'ram-address-layout': {
    hiddenTests: [
      { input: '0x1000,8,0', expected: '0x1000' },
      { input: '0x1000,8,10', expected: '0x1050' },
      { input: '0x0000,1,255', expected: '0x00FF' },
      { input: '0xFFFF,4,1', expected: '0x10003' },
    ],
    referenceSolution: `def solve(raw_input):
    base_hex, size_s, idx_s = [p.strip() for p in raw_input.split(",")]
    addr = int(base_hex, 16) + int(size_s) * int(idx_s)
    return f"0x{addr:04X}"
`,
    editorialAr: 'الوصول العشوائي في المصفوفة المتصلة يتم في O(1) عبر base + index * elem_size.',
    editorialEn: 'Contiguous array indexing computes base + index * elem_size in O(1) time.',
  },
  'binary-search-insert-position': {
    hiddenTests: [
      { input: '1,3,5,6|5', expected: 2 },
      { input: '1,3,5,6|0', expected: 0 },
      { input: '10|5', expected: 0 },
      { input: '10|15', expected: 1 },
      { input: '-10,-5,0,5,10|-3', expected: 2 },
    ],
    referenceSolution: `def solve(raw_input):
    raw_nums, raw_target = raw_input.split("|")
    nums = [int(x.strip()) for x in raw_nums.split(",") if x.strip()]
    target = int(raw_target.strip())
    low, high = 0, len(nums) - 1
    while low <= high:
        mid = (low + high) // 2
        if nums[mid] == target:
            return mid
        if nums[mid] < target:
            low = mid + 1
        else:
            high = mid - 1
    return low
`,
    editorialAr: 'بعد انتهاء الحلقة يمثل low أول موقع قيمته أكبر من أو تساوي target.',
    editorialEn: 'Upon loop termination, `low` points to the exact lower-bound insertion index.',
  },
  'first-last-position': {
    hiddenTests: [
      { input: '|5', expected: [-1, -1] },
      { input: '7,7,7,7|7', expected: [0, 3] },
      { input: '1,2,2,3,4,5|2', expected: [1, 2] },
      { input: '1,2,3,4,5|1', expected: [0, 0] },
      { input: '1,2,3,4,5|5', expected: [4, 4] },
      { input: '1,2,3,4,5|9', expected: [-1, -1] },
    ],
    referenceSolution: `def solve(raw_input):
    raw_nums, raw_target = raw_input.split("|")
    nums = [int(x.strip()) for x in raw_nums.split(",") if x.strip()]
    target = int(raw_target.strip())

    def find_bound(is_first):
        low, high, ans = 0, len(nums) - 1, -1
        while low <= high:
            mid = (low + high) // 2
            if nums[mid] == target:
                ans = mid
                if is_first:
                    high = mid - 1
                else:
                    low = mid + 1
            elif nums[mid] < target:
                low = mid + 1
            else:
                high = mid - 1
        return ans

    first = find_bound(True)
    if first == -1:
        return [-1, -1]
    return [first, find_bound(False)]
`,
    editorialAr: 'بحثان ثنائيان متماثلان لتحديد الحد الأدنى والأعلى بزمن O(log n).',
    editorialEn: 'Run two symmetric binary searches to capture both the leftmost and rightmost bounds.',
  },
  'recent-calls-window': {
    hiddenTests: [
      { input: '0\n1,2,3', expected: [1, 1, 1] },
      { input: '5\n1,2,3,4,5,6,100', expected: [1, 2, 3, 4, 5, 6, 1] },
      { input: '100\n', expected: [] },
      { input: '10\n10,20,30', expected: [1, 2, 2] },
    ],
    referenceSolution: `from collections import deque

def solve(raw_input):
    lines = [l.strip() for l in raw_input.splitlines() if l.strip()]
    window = int(lines[0])
    times = [int(x.strip()) for x in lines[1].split(",") if x.strip()] if len(lines) > 1 else []
    q = deque()
    out = []
    for t in times:
        q.append(t)
        limit = t - window
        while q and q[0] < limit:
            q.popleft()
        out.append(len(q))
    return out
`,
    editorialAr: 'الطابور يحافظ على النافذة الزمنية الحديثة بمتوسط O(1) لكل طلب.',
    editorialEn: 'A FIFO deque evicts expired timestamps in amortized O(1) time per call.',
  },
});
