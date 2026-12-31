import assert from 'node:assert/strict';
import fs from 'node:fs';
import { describe, it } from 'node:test';
import { getOfficialCurriculumStats } from '../src/data/platformStats.js';

describe('Animated Learning & Features Marquee Ticker', () => {
  const landingSrc = fs.readFileSync('src/views/LandingView.jsx', 'utf8');
  const cssSrc = fs.readFileSync('src/styles/landing-navbar.css', 'utf8');
  const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));

  it('produces all 10 required Arabic labels in exact canonical order', () => {
    const curriculum = getOfficialCurriculumStats();
    const officialLabels = curriculum.tracks.map((t) => t.shortAr);
    const labLabels = curriculum.standaloneLabs.map((l) =>
      l.id === 'cpu-scheduling' ? 'جدولة المعالج' : l.titleAr
    );
    const toolMatch = landingSrc.match(/const PLATFORM_TOOL_PREVIEW = \[([\s\S]*?)\];/);
    assert.ok(toolMatch, 'PLATFORM_TOOL_PREVIEW missing');
    const toolLabels = [...toolMatch[1].matchAll(/ar:\s*'([^']+)'/g)].map((m) => m[1]);

    const combined = [...officialLabels, ...labLabels, ...toolLabels];
    assert.deepEqual(combined, [
      'مقدمة هياكل البيانات',
      'المكدس (Stack)',
      'الطابور (Queue)',
      'مقدمة الخوارزميات',
      'البحث الخطي',
      'البحث الثنائي',
      'جدولة المعالج',
      'ساحة التحديات',
      'المساحة الحرة',
      'التدريب الذكي',
    ]);
  });

  it('renders a non-interactive duplicated track with aria-hidden clone', () => {
    const start = landingSrc.indexOf('className="lp-topic-strip"');
    assert.ok(start > 0, 'lp-topic-strip missing');
    const end = landingSrc.indexOf('</section>', start);
    const block = landingSrc.slice(start, end);

    assert.equal(block.includes('lp-marquee-viewport'), true);
    assert.equal(block.includes('lp-marquee-track'), true);
    assert.equal(block.includes('lp-marquee-group'), true);
    assert.equal(block.includes('lp-marquee-group--clone'), true);
    assert.equal(block.includes('aria-hidden="true"'), true);
    assert.equal(/<button\b|<a\b|onClick=|tabIndex=/i.test(block), false);
  });

  it('defines seamless RTL/LTR keyframes, hover pause, reduced-motion wrap, and zero external marquee libs', () => {
    assert.match(cssSrc, /@keyframes\s+lp-marquee-ltr[\s\S]*?translate3d\(-50%,\s*0,\s*0\)/);
    assert.match(cssSrc, /@keyframes\s+lp-marquee-rtl[\s\S]*?translate3d\(50%,\s*0,\s*0\)/);
    assert.match(cssSrc, /html\[dir='rtl'\]\s+\.lp-marquee-track\s*\{[\s\S]*?lp-marquee-rtl/);
    assert.match(cssSrc, /animation-play-state:\s*paused/);
    assert.match(cssSrc, /@media\s*\(prefers-reduced-motion:\s*reduce\)[\s\S]*?\.lp-marquee-group--clone\s*\{\s*display:\s*none;/);
    assert.match(cssSrc, /\.lp-topic-strip\s*\{[\s\S]*?overflow:\s*hidden;/);
    assert.equal(cssSrc.includes('.lp-topic-pill:hover'), false);

    const allDeps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
    assert.equal(
      Object.keys(allDeps).some((name) => /marquee|ticker|swiper|slick/i.test(name)),
      false,
      'Must not add external marquee libraries'
    );
  });
});
