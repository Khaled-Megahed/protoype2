import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const DIST_ASSETS = path.resolve('dist/assets');
const MAX_ENTRY_RAW_BYTES = 465 * 1024;
const MAX_ENTRY_GZ_BYTES = 150 * 1024;

if (!fs.existsSync(DIST_ASSETS)) {
  console.error('FAIL: dist/assets not found. Run `npm run build` first.');
  process.exit(1);
}

const files = fs.readdirSync(DIST_ASSETS).filter((f) => f.endsWith('.js'));
const failures = [];

function findChunk(prefix) {
  return files.find((f) => f.startsWith(`${prefix}-`) && f.endsWith('.js')) || null;
}

const entryFile = findChunk('index');
if (!entryFile) {
  failures.push('Missing entry chunk index-*.js');
} else {
  const buf = fs.readFileSync(path.join(DIST_ASSETS, entryFile));
  const rawBytes = buf.length;
  const gzBytes = zlib.gzipSync(buf).length;
  const content = buf.toString('utf8');

  console.log(
    `Entry chunk ${entryFile}: ${(rawBytes / 1024).toFixed(2)} kB raw (budget ${(MAX_ENTRY_RAW_BYTES / 1024).toFixed(0)} kB), ${(gzBytes / 1024).toFixed(2)} kB gzip (budget ${(MAX_ENTRY_GZ_BYTES / 1024).toFixed(0)} kB)`
  );

  if (rawBytes > MAX_ENTRY_RAW_BYTES) {
    failures.push(`Entry raw size ${(rawBytes / 1024).toFixed(2)} kB exceeds ${(MAX_ENTRY_RAW_BYTES / 1024).toFixed(0)} kB budget`);
  }
  if (gzBytes > MAX_ENTRY_GZ_BYTES) {
    failures.push(`Entry gzip size ${(gzBytes / 1024).toFixed(2)} kB exceeds ${(MAX_ENTRY_GZ_BYTES / 1024).toFixed(0)} kB budget`);
  }

  for (const forbidden of ['generatePracticeSession', 'MISCONCEPTION_REGISTRY', 'PracticeVisualProof']) {
    if (content.includes(forbidden)) {
      failures.push(`Entry chunk leaked lazy-only symbol: ${forbidden}`);
    }
  }
}

for (const lazyPrefix of [
  'PracticeView',
  'LessonStudyView',
  'FreeWorkspaceView',
  'AiGuideDrawer',
  'AuthView',
  'ContainerIdeView',
  'ArenaView',
  'ArenaRankingPanel',
  'CertificateCenterPanel',
  'VerifyCertificateView',
  'ProfileView',
  'AppFooter',
]) {
  const chunk = findChunk(lazyPrefix);
  if (!chunk) {
    failures.push(`Missing expected lazy chunk: ${lazyPrefix}-*.js`);
  } else {
    const sizeKb = (fs.statSync(path.join(DIST_ASSETS, chunk)).size / 1024).toFixed(2);
    console.log(`Lazy chunk ${chunk}: ${sizeKb} kB`);
  }
}

for (const file of files) {
  const content = fs.readFileSync(path.join(DIST_ASSETS, file), 'utf8');
  if (/AIzaSy[0-9A-Za-z_-]{20,}/.test(content)) {
    failures.push(`Potential API key leaked in ${file}`);
  }
  if (content.includes('VITE_GEMINI_API_KEY')) {
    failures.push(`Legacy VITE_GEMINI_API_KEY reference leaked in ${file}`);
  }
  for (const priv of [
    'ARENA_PRIVATE_BANK',
    'hiddenTests',
    'referenceSolution',
    'BEGIN PRIVATE KEY',
    'CERT_SIGNING_PRIVATE_KEY',
    'CAPSTONE_PRIVATE_BANK',
    'dev-ed25519',
  ]) {
    if (content.includes(priv)) {
      failures.push(`Private/server-only symbol "${priv}" leaked in ${file}`);
    }
  }
}

if (failures.length > 0) {
  console.error('\nBundle check FAILED:');
  for (const f of failures) console.error(` - ${f}`);
  process.exit(1);
}

console.log('Bundle check PASSED: budgets, lazy boundaries, and secret scan clean.');
