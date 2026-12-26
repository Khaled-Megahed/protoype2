import assert from 'node:assert/strict';
import fs from 'node:fs';
import { describe, it } from 'node:test';

describe('Coddy-Reference Structural Redesign Regressions', () => {
  it('keeps new reusable components strictly lazy-only (zero imports from entry modules)', () => {
    const entryFiles = [
      'src/App.jsx',
      'src/components/AppHeader.jsx',
      'src/views/LandingView.jsx',
    ];
    const newComponents = [
      'ProgressRing',
      'DifficultySignal',
      'DisclosureAccordion',
      'RankTierCrestStrip',
    ];
    for (const file of entryFiles) {
      const src = fs.readFileSync(file, 'utf8');
      for (const comp of newComponents) {
        assert.equal(
          src.includes(comp),
          false,
          `${file} must not import lazy-only component ${comp}`
        );
      }
    }
    for (const path of [
      'src/components/ui/ProgressRing.jsx',
      'src/components/ui/DifficultySignal.jsx',
      'src/components/ui/DisclosureAccordion.jsx',
      'src/components/arena/RankTierCrestStrip.jsx',
    ]) {
      assert.equal(fs.existsSync(path), true, `Expected ${path} to exist`);
    }
  });

  it('wires reference-layout.css with SIMULAR tokens, logical properties, and responsive breakpoints (no Coddy leaks)', () => {
    const indexCss = fs.readFileSync('src/index.css', 'utf8');
    assert.match(indexCss, /@import\s+'\.\/styles\/reference-layout\.css'/);

    const css = fs.readFileSync('src/styles/reference-layout.css', 'utf8');
    assert.equal(css.includes('#0077ff'), false, 'Must not hardcode Coddy blue');
    assert.equal(/coddy\.tech/i.test(css), false, 'Must not reference coddy.tech URLs');
    assert.match(css, /@media\s*\(max-width:\s*1023px\)/);
    assert.match(css, /@media\s*\(max-width:\s*640px\)/);
    assert.match(css, /inset-inline-start/);
    assert.match(css, /margin-inline-start/);
    assert.match(css, /padding-inline/);
    assert.match(css, /border-inline-start/);
    assert.match(css, /text-align:\s*start/);
    assert.match(css, /\[data-theme='dark'\]/);
  });

  it('transforms all six target views structurally while preserving Phase A/B/C invariants', () => {
    const arena = fs.readFileSync('src/views/ArenaView.jsx', 'utf8');
    const ranking = fs.readFileSync('src/components/arena/ArenaRankingPanel.jsx', 'utf8');
    const profile = fs.readFileSync('src/views/ProfileView.jsx', 'utf8');
    const practice = fs.readFileSync('src/views/PracticeView.jsx', 'utf8');
    const progress = fs.readFileSync('src/views/ProgressView.jsx', 'utf8');
    const home = fs.readFileSync('src/views/StudentHomeView.jsx', 'utf8');
    const header = fs.readFileSync('src/components/AppHeader.jsx', 'utf8');

    // Arena
    assert.match(arena, /ref-seg-tabs/);
    assert.match(arena, /ref-two-col/);
    assert.match(arena, /ref-spotlight-card/);
    assert.match(arena, /ref-problem-table/);
    assert.match(arena, /ProgressRing/);
    assert.match(arena, /DifficultySignal/);
    assert.match(arena, /DisclosureAccordion/);
    assert.match(arena, /statusFilter/);
    assert.match(arena, /allProblems/);

    // Ranking
    assert.match(ranking, /ref-two-col/);
    assert.match(ranking, /ref-seg-tabs/);
    assert.match(ranking, /RankTierCrestStrip/);
    assert.match(ranking, /ref-pinned-user-row/);
    assert.match(ranking, /DisclosureAccordion/);
    assert.equal(ranking.includes('handleSavePrefs'), false, 'Phase B: no duplicate form in ArenaRankingPanel');
    assert.equal(ranking.includes('/api/ranking/preferences'), false);
    assert.equal(ranking.includes("onOpenProfileTab('settings')"), true);
    assert.equal(ranking.includes('الشهري'), true);

    // Profile
    assert.match(profile, /ref-two-col--profile/);
    assert.match(profile, /ref-profile-hero/);
    assert.match(profile, /ref-side-nav/);
    assert.match(profile, /ref-drill-row/);
    assert.match(profile, /ref-badge-row/);
    assert.match(profile, /CATEGORY_LABELS/);
    assert.equal(profile.includes('handleSaveSettings'), true, 'Sole settings form preserved');

    // Practice
    assert.match(practice, /ref-two-col/);
    assert.match(practice, /ref-hero-banner/);
    assert.match(practice, /ref-mode-stack/);
    assert.match(practice, /ProgressRing/);
    assert.match(practice, /practice-setup-card/);

    // Progress
    assert.match(progress, /ref-two-col/);
    assert.match(progress, /ref-seg-tabs/);
    assert.match(progress, /ref-milestone-row/);
    assert.match(progress, /ProgressRing/);
    assert.match(progress, /DisclosureAccordion/);
    assert.equal(progress.includes('cpuVisited ? 100 : 0'), false);
    assert.equal(progress.includes('التخزين المحلي • Development User:'), false);

    // Student Home
    assert.match(home, /ref-two-col/);
    assert.match(home, /ref-hero-banner/);
    assert.match(home, /ProgressRing/);
    assert.equal(home.includes('مرحباً بك في سيميولار • Development User'), false);

    // Four primary navigation items strictly preserved
    assert.equal((header.match(/id: '(home|explore|arena|workspace)'/g) || []).length, 4);

    // Zero Coddy leaks across modified views
    for (const [name, content] of [
      ['ArenaView', arena],
      ['ArenaRankingPanel', ranking],
      ['ProfileView', profile],
      ['PracticeView', practice],
      ['ProgressView', progress],
      ['StudentHomeView', home],
    ]) {
      assert.equal(/coddy/i.test(content), false, `${name} must not leak Coddy branding`);
      assert.equal(content.includes('#0077ff'), false, `${name} must not hardcode Coddy blue`);
    }
  });
});
