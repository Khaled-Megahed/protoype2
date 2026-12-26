/**
 * Linear Search coding challenge definition and JavaScript reference solution.
 *
 * Input format: "14,7,29,3,18,25|18"
 *  - Comma-separated integers (may be unsorted; empty before '|' represents [])
 *  - Pipe '|' followed by integer target
 *
 * Output: index (int) of the FIRST occurrence of target, or -1 if absent.
 */

export const LINEAR_SEARCH_SAMPLE_INPUTS = [
  '14,7,29,3,18,25|18',
  '14,7,29,3,18,25|14',
  '14,7,29,3,18,25|25',
  '5,9,5,2,5|5',
  '10,20,30,40|99',
  '77|77',
  '|5',
];

export function parseLinearSearchInput(text) {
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

export function solveLinearSearchReference(text) {
  const { nums, target } = parseLinearSearchInput(text);
  for (let i = 0; i < nums.length; i += 1) {
    if (nums[i] === target) {
      return i;
    }
  }
  return -1;
}

export const LINEAR_SEARCH_TESTS = LINEAR_SEARCH_SAMPLE_INPUTS.map((input, index) => ({
  id: `lstest-${index + 1}`,
  input,
  expected: solveLinearSearchReference(input),
}));

export const LINEAR_SEARCH_TASK = {
  id: 'linear-search-challenge',
  titleAr: 'تحدي برمجي: البحث الخطي O(n)',
  titleEn: 'Linear Search O(n) Challenge',
  descriptionAr:
    'اكتب دالة بايثون solve(text) تفحص عناصر القائمة بالتتابع من اليسار لليمين باستخدام حلقة for والفهرس i، وتعيد أول فهرس يطابق target (مع توقف مبكر)، أو -1 إذا لم يُعثر عليه.',
  descriptionEn:
    'Write a Python function solve(text) that scans items sequentially from left to right using a for loop and index i. Return the first index matching target (early exit), or -1 if absent.',
  signature: 'solve(text)',
  inputPlaceholder: '14,7,29,3,18,25|18',
  helperTokens: 'for i, arr[i], O(n)',
  examples: [
    { input: '14,7,29,3,18,25|18', output: '4' },
    { input: '14,7,29,3,18,25|14', output: '0' },
    { input: '14,7,29,3,18,25|25', output: '5' },
    { input: '5,9,5,2,5|5', output: '0' },
    { input: '10,20,30,40|99', output: '-1' },
    { input: '77|77', output: '0' },
    { input: '|5', output: '-1' },
  ],
  defaultInput: '14,7,29,3,18,25|18',
  scaffoldCode: `def solve(text):
    raw_nums, raw_target = text.split("|")
    nums = [int(x.strip()) for x in raw_nums.split(",") if x.strip()]
    target = int(raw_target.strip())

    # STEP 1: Scan nums sequentially from index 0 to len(nums) - 1
    for i in range(len(nums)):
        # STEP 2: If nums[i] equals target, return i immediately (early exit!)
        pass

    # STEP 3: Return -1 if the target was not found
    return -1
`,
  solutionCode: `def solve(text):
    raw_nums, raw_target = text.split("|")
    nums = [int(x.strip()) for x in raw_nums.split(",") if x.strip()]
    target = int(raw_target.strip())

    for i in range(len(nums)):
        if nums[i] == target:
            return i

    return -1
`,
  starterCode: `def solve(text):
    raw_nums, raw_target = text.split("|")
    nums = [int(x.strip()) for x in raw_nums.split(",") if x.strip()]
    target = int(raw_target.strip())

    for i in range(len(nums)):
        if nums[i] == target:
            return i

    return -1
`,
  tests: LINEAR_SEARCH_TESTS,
};
