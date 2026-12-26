import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { buildCanonicalProfile } from '../src/profile/profileAggregator.js';

function listSourceFiles(dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...listSourceFiles(full));
    } else if (entry.name.endsWith('.jsx') || entry.name.endsWith('.js')) {
      results.push(full);
    }
  }
  return results;
}

const BANNED_USER_FACING_PHRASES = [
  'Real Supabase authentication is enabled',
  'when accounts are enabled',
  'عند تفعيل الحسابات',
  'قبل تفعيل الحسابات',
  'إعدادات Supabase',
  'Supabase credentials',
  'للتطوير والاختبار',
  'for development and testing',
  'provider-authenticated',
  'مزوّد الهوية',
  'هوية تطوير ثابتة',
  'Development Identity',
  'Pyodide محلي',
  'Local Pyodide',
  'وضع Pyodide',
  'Pyodide mode',
  'Tier 3 فقط',
  'Tier 3 Only',
  'TIER 3 VERIFIED',
  'أدلة Tier 3',
  'Tier 3 evidence',
  'سياسة Test Out',
  'Web Worker',
  'DEMO DATA — FICTIONAL',
  'Container IDE',
  'Docker/Execution Service offline',
  'Glicko-2',
];

describe('Website Authenticity & Production-Quality Copy Regressions', () => {
  it('excludes banned internal developer and infrastructure phrases from user-facing UI modules', () => {
    const files = [
      ...listSourceFiles('src/views'),
      ...listSourceFiles('src/components'),
      'src/auth/demoSessionConfig.js',
      'src/profile/achievementCatalog.js',
    ];

    for (const file of files) {
      const raw = fs.readFileSync(file, 'utf8');
      // Strip single-line and block comments so internal source notes do not trigger UI copy checks.
      const code = raw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
      for (const phrase of BANNED_USER_FACING_PHRASES) {
        assert.equal(
          code.includes(phrase),
          false,
          `${file} must not expose internal user-facing phrase: "${phrase}"`
        );
      }
    }
  });

  it('defaults isDevelopmentIdentity to false when omitted in buildCanonicalProfile', () => {
    const realProfile = buildCanonicalProfile({
      auth: {
        user: { id: 'real-user-123', displayName: 'Sara' },
        authEnabled: true,
      },
    });
    assert.equal(realProfile.isDevelopmentIdentity, false);

    const explicitFalse = buildCanonicalProfile({
      auth: {
        user: { id: 'real-user-456', displayName: 'Omar' },
        isDevelopmentIdentity: false,
        authEnabled: true,
      },
    });
    assert.equal(explicitFalse.isDevelopmentIdentity, false);

    const explicitTrue = buildCanonicalProfile({
      auth: {
        user: { id: 'simular-development-user', displayName: 'Demo Account' },
        isDevelopmentIdentity: true,
        authEnabled: true,
      },
    });
    assert.equal(explicitTrue.isDevelopmentIdentity, true);
  });

  it('guards logged-out and error API states in ArenaRankingPanel, CertificateCenterPanel, and ArenaProblemWorkspace', () => {
    const rankingSrc = fs.readFileSync('src/components/arena/ArenaRankingPanel.jsx', 'utf8');
    const certSrc = fs.readFileSync('src/components/certificates/CertificateCenterPanel.jsx', 'utf8');
    const wsSrc = fs.readFileSync('src/components/arena/ArenaProblemWorkspace.jsx', 'utf8');

    assert.equal(rankingSrc.includes('r.status === 401'), true);
    assert.equal(rankingSrc.includes('!r.ok || !d'), true);
    assert.equal(rankingSrc.includes('authRequired'), true);

    assert.equal(certSrc.includes('!r.ok || !data || !Array.isArray(data.programs)'), true);

    assert.equal(wsSrc.includes('res.status === 401'), true);
    assert.equal(wsSrc.includes('editorialAuthRequired'), true);
    assert.equal(wsSrc.includes('submitAuthRequired'), true);
  });

  it('keeps server user-facing ranking notices and certificate disclaimers free of internal engine jargon', () => {
    const rankingBff = fs.readFileSync('server/ranking/rankingBffCore.js', 'utf8');
    const scoring = fs.readFileSync('server/ranking/scoringEngine.js', 'utf8');
    const criteria = fs.readFileSync('server/certificates/criteriaCatalog.js', 'utf8');

    assert.equal(/message(Ar|En):.*Glicko-2/.test(rankingBff), false);
    assert.equal(/lockReason(Ar|En):.*Glicko-2/.test(scoring), false);
    assert.equal(/missingReason(Ar|En):.*gVisor/.test(criteria), false);
    assert.equal(/summary(Ar|En):.*Tier 3/.test(criteria), false);
  });
});
