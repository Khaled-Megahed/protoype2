/**
 * Binary Search coding challenge definition and JavaScript reference solution.
 *
 * Input format: "3,7,11,15,19,22,30|19"
 *  - Comma-separated sorted integers (empty before '|' represents [])
 *  - Pipe '|' followed by integer target
 *
 * Output: exact index (int) of target in nums, or -1 if absent.
 */

export const BINARY_SEARCH_SAMPLE_INPUTS = [
  '3,7,11,15,19,22,30|19',
  '2,5,8,12,16,23,38,56|2',
  '2,5,8,12,16,23,38,56|56',
  '4,9,14,21,29,35|18',
  '4,9,14,21,29,35|1',
  '42|42',
  '|5',
];

export function parseBinarySearchInput(text) {
  if (typeof text !== 'string') return { nums: [], target: 0 };
  const [rawNums = '', rawTarget = '0'] = text.split('|');
  const nums = rawNums
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && /^-?\d+$/.test(s))
    .map(Number);
  const parsedTarget = Number.parseInt(rawTarget.trim(), 10);
  return {
    nums,
    target: Number.isFinite(parsedTarget) ? parsedTarget : 0,
  };
}

export function solveBinarySearchReference(text) {
  const { nums, target } = parseBinarySearchInput(text);
  let low = 0;
  let high = nums.length - 1;

  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    if (nums[mid] === target) {
      return mid;
    }
    if (nums[mid] < target) {
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  return -1;
}

export const BINARY_SEARCH_TESTS = BINARY_SEARCH_SAMPLE_INPUTS.map((input, index) => ({
  id: `bstest-${index + 1}`,
  input,
  expected: solveBinarySearchReference(input),
}));

export const BINARY_SEARCH_TASK = {
  id: 'binary-search-challenge',
  titleAr: 'تحدي برمجي: البحث الثنائي O(log n)',
  titleEn: 'Binary Search O(log n) Challenge',
  descriptionAr:
    'اكتب دالة بايثون solve(text) تبحث عن target داخل مصفوفة مرتّبة باستخدام المتغيرات low و mid و high بزمن O(log n). أعد فهرس العنصر عند إيجاده، أو -1 إذا لم يكن موجوداً.',
  descriptionEn:
    'Write a Python function solve(text) that finds target inside a sorted array using low, mid, and high in O(log n) time. Return its index, or -1 if absent.',
  signature: 'solve(text)',
  inputPlaceholder: '3,7,11,15,19,22,30|19',
  helperTokens: 'low, mid, high, O(log n)',
  examples: [
    { input: '3,7,11,15,19,22,30|19', output: '4' },
    { input: '2,5,8,12,16,23,38,56|2', output: '0' },
    { input: '2,5,8,12,16,23,38,56|56', output: '7' },
    { input: '4,9,14,21,29,35|18', output: '-1' },
    { input: '42|42', output: '0' },
    { input: '|5', output: '-1' },
  ],
  defaultInput: '3,7,11,15,19,22,30|19',
  scaffoldCode: `def solve(text):
    raw_nums, raw_target = text.split("|")
    nums = [int(x.strip()) for x in raw_nums.split(",") if x.strip()]
    target = int(raw_target.strip())

    # STEP 1: Initialize search window bounds
    low = 0
    high = len(nums) - 1

    # STEP 2: Loop while window is non-empty (watch out for < vs <=!)
    while low <= high:
        mid = (low + high) // 2
        # STEP 3: Compare nums[mid] with target and narrow low or high
        pass

    return -1
`,
  solutionCode: `def solve(text):
    raw_nums, raw_target = text.split("|")
    nums = [int(x.strip()) for x in raw_nums.split(",") if x.strip()]
    target = int(raw_target.strip())

    low = 0
    high = len(nums) - 1

    while low <= high:
        mid = (low + high) // 2
        if nums[mid] == target:
            return mid
        elif nums[mid] < target:
            low = mid + 1
        else:
            high = mid - 1

    return -1
`,
  starterCode: `def solve(text):
    raw_nums, raw_target = text.split("|")
    nums = [int(x.strip()) for x in raw_nums.split(",") if x.strip()]
    target = int(raw_target.strip())

    low = 0
    high = len(nums) - 1

    while low <= high:
        mid = (low + high) // 2
        if nums[mid] == target:
            return mid
        elif nums[mid] < target:
            low = mid + 1
        else:
            high = mid - 1

    return -1
`,
  tests: BINARY_SEARCH_TESTS,
};
