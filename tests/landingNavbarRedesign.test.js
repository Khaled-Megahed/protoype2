import assert from 'node:assert/strict';
import fs from 'node:fs';
import { describe, it } from 'node:test';

describe('Website-Wide Reference Redesign & Landing/Navbar Regressions', () => {
  it('lazy-loads LandingView from App.jsx and wires landing-navbar.css in index.css', () => {
    const appSrc = fs.readFileSync('src/App.jsx', 'utf8');
    assert.equal(
      /^import\s+\{\s*LandingView\s*\}\s+from\s+'\.\/views\/LandingView'/m.test(appSrc),
      false,
      'LandingView must be lazy-loaded, not statically imported'
    );
    assert.match(appSrc, /const\s+LandingView\s*=\s*lazy\(/);
    assert.match(appSrc, /onOpenCertificates=/);

    const indexCss = fs.readFileSync('src/index.css', 'utf8');
    assert.match(indexCss, /@import\s+'\.\/styles\/landing-navbar\.css'/);
  });

  it('keeps zero third-party brand leaks or hardcoded reference blue across Pass 2 files', () => {
    const files = [
      'src/styles/landing-navbar.css',
      'src/components/AppHeader.jsx',
      'src/views/LandingView.jsx',
      'src/components/AppFooter.jsx',
      'src/views/ExploreView.jsx',
      'src/components/certificates/CertificateCenterPanel.jsx',
      'src/views/VerifyCertificateView.jsx',
      'src/views/AuthView.jsx',
    ];
    for (const file of files) {
      const src = fs.readFileSync(file, 'utf8');
      assert.equal(/coddy/i.test(src), false, `${file} must not leak Coddy branding`);
      assert.equal(src.includes('#0077ff'), false, `${file} must not hardcode #0077ff`);
    }
  });

  it('upgrades AppHeader with start cluster and landing CTA while keeping 4 primary nav items', () => {
    const header = fs.readFileSync('src/components/AppHeader.jsx', 'utf8');
    assert.match(header, /top-nav--landing/);
    assert.match(header, /nav-start-cluster/);
    assert.match(header, /nav-landing-cta/);
    assert.equal((header.match(/id: '(home|explore|arena|workspace)'/g) || []).length, 4);
    assert.match(header, /item\.id === 'workspace' && activeView === 'ide'/);
    assert.match(header, /الصفحة التعريفية/);
  });

  it('rebuilds LandingView with all 10 sections, live Stack mini-lab, accessible FAQ, and honest claims', () => {
    const landing = fs.readFileSync('src/views/LandingView.jsx', 'utf8');
    for (const marker of [
      'lp-hero-shell',
      'lp-hero-dome',
      'lp-topic-strip',
      'lp-roadmap-grid',
      'lp-catalog-banner',
      'lp-code-panel',
      'StackView',
      "handleHeroPredict('top-40')",
      'lp-cert-stack',
      'lp-pillar-stage',
      'lp-pager-row',
      'lp-code-line is-error',
      'lp-hint-bubble',
      'lp-showcase-static',
      'lp-subjects-mini-grid',
      'lp-faq-item',
      'aria-expanded={isOpen}',
      'lp-finale-wave',
    ]) {
      assert.equal(landing.includes(marker), true, `LandingView missing expected marker: ${marker}`);
    }
    assert.equal(/App Store|Google Play|Coddy PRO|href="#"/i.test(landing), false);
    assert.equal(landing.includes('ProgressRing'), false);
    assert.equal(landing.includes('DisclosureAccordion'), false);
  });

  it('upgrades Explore, CertificateCenter, Verify, Auth, and Arena inner tabs consistently', () => {
    const explore = fs.readFileSync('src/views/ExploreView.jsx', 'utf8');
    const certs = fs.readFileSync('src/components/certificates/CertificateCenterPanel.jsx', 'utf8');
    const verify = fs.readFileSync('src/views/VerifyCertificateView.jsx', 'utf8');
    const auth = fs.readFileSync('src/views/AuthView.jsx', 'utf8');
    const workspace = fs.readFileSync('src/components/arena/ArenaProblemWorkspace.jsx', 'utf8');

    assert.match(explore, /exp-filter-row/);
    assert.match(explore, /exp-subject-grid/);
    assert.match(explore, /exp-track-card/);
    assert.match(explore, /ProgressRing/);
    assert.match(explore, /normalizeSubjectId/);

    assert.match(certs, /ref-two-col/);
    assert.match(certs, /sim-cert-frame/);
    assert.match(certs, /sim-cert-card/);
    assert.match(certs, /DisclosureAccordion/);
    assert.match(certs, /ref-problem-table/);
    assert.match(certs, /DEVELOPMENT PREVIEW/);
    assert.match(certs, /\/api\/certificates\/overview/);

    assert.match(verify, /verify-shell/);
    assert.match(verify, /verify-hero/);
    assert.match(verify, /sim-cert-frame/);
    assert.match(verify, /\/api\/certificates\/verify/);

    assert.match(auth, /auth-shell/);
    assert.match(auth, /auth-card/);
    assert.match(auth, /AUTH_ENABLED=false/);

    assert.match(workspace, /arena-inner-tabs/);
  });

  it('keeps landing-navbar.css responsive across breakpoints with logical CSS', () => {
    const css = fs.readFileSync('src/styles/landing-navbar.css', 'utf8');
    assert.match(css, /@media\s*\(max-width:\s*1023px\)/);
    assert.match(css, /@media\s*\(max-width:\s*960px\)/);
    assert.match(css, /@media\s*\(max-width:\s*640px\)/);
    assert.match(css, /@media\s*\(max-width:\s*420px\)/);
    assert.match(css, /display:\s*contents/);
    assert.match(css, /\[data-theme='dark'\]/);
  });
});
