import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { splitBidiSegments } from '../src/utils/bidiTokens.js';

function ltrTokens(text) {
  return splitBidiSegments(text)
    .filter((s) => s.ltr)
    .map((s) => s.text);
}

describe('splitBidiSegments', () => {
  it('isolates return -1, Big-O, O(n), and O(log n)', () => {
    assert.deepEqual(ltrTokens('يرجع return -1 عند عدم الوجود'), ['return -1']);
    assert.deepEqual(ltrTokens('يربط مع: عدّ الخطوات، Big-O، والحالات الحدّية'), ['Big-O']);
    assert.deepEqual(ltrTokens('الفحص التسلسلي O(n) وتمهيد البحث'), ['O(n)']);
    assert.deepEqual(ltrTokens('المصفوفات المرتبة O(log n)'), ['O(log n)']);
  });

  it('isolates function calls and parenthetical Latin phrases', () => {
    assert.deepEqual(ltrTokens('عملية pop() و peek() و dequeue()'), [
      'pop()',
      'peek()',
      'dequeue()',
    ]);
    assert.deepEqual(ltrTokens('يربط مع: طابور FIFO (Ready Queue)'), ['FIFO (Ready Queue)']);
    assert.deepEqual(ltrTokens('الذاكرة (Space Complexity) مهمة'), ['(Space Complexity)']);
    assert.deepEqual(ltrTokens('قاعدة (First-In, First-Out)'), ['(First-In, First-Out)']);
    assert.deepEqual(ltrTokens('هياكل البيانات: Stack (LIFO)'), ['Stack (LIFO)']);
  });

  it('isolates inequality percentages and thresholds in Arabic prose', () => {
    assert.deepEqual(ltrTokens('اجتياز اختبار المسار النهائي (≥80%) بنجاح'), ['≥80%']);
    assert.deepEqual(ltrTokens('نسبة النجاح ≥ 85% كحد أدنى'), ['≥ 85%']);
    assert.deepEqual(ltrTokens('يجب أن تكون القيمة ≤100%'), ['≤100%']);
  });

  it('leaves pure Arabic text untouched as RTL', () => {
    const segs = splitBidiSegments('تعلم علوم الحاسب خطوة بخطوة');
    assert.equal(segs.length, 1);
    assert.equal(segs[0].ltr, false);
    assert.equal(segs[0].text, 'تعلم علوم الحاسب خطوة بخطوة');
  });

  it('handles empty or nullish input cleanly', () => {
    assert.deepEqual(splitBidiSegments(''), []);
    assert.deepEqual(splitBidiSegments(null), []);
  });
});
