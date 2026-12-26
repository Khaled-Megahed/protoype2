import assert from 'node:assert/strict';
import fs from 'node:fs';
import { describe, it } from 'node:test';

const ENTRY_SIDE_FILES = [
  'src/App.jsx',
  'src/utils/trackProgress.js',
  'src/utils/mistakeTracker.js',
  'src/utils/practiceHistory.js',
];

const FORBIDDEN_STATIC_MODULES = [
  'misconceptionRegistry',
  'practiceGenerator',
  'PracticeVisualProof',
];

describe('bundle boundary hygiene (lazy-only imports)', () => {
  it('keeps heavy Wave 3A modules out of static entry-side imports', () => {
    for (const relPath of ENTRY_SIDE_FILES) {
      const source = fs.readFileSync(relPath, 'utf8');
      const staticImports = source
        .split('\n')
        .filter((line) => /^\s*import\s+/.test(line) && !line.includes('import('));

      for (const modName of FORBIDDEN_STATIC_MODULES) {
        const hit = staticImports.find((line) => line.includes(modName));
        assert.equal(hit, undefined, `Forbidden static import of ${modName} in ${relPath}: ${hit}`);
      }

      // Heavy views must only be imported via React.lazy dynamic import
      for (const lazyView of ['PracticeView', 'AuthView', 'ContainerIdeView', 'ArenaView']) {
        const staticHit = staticImports.find((line) => line.includes(lazyView));
        assert.equal(staticHit, undefined, `Static import of ${lazyView} in ${relPath}`);
      }
      // Server-only Arena private bank must NEVER be imported by frontend code
      const privHit = source.includes('hiddenBank') || source.includes('ARENA_PRIVATE_BANK');
      assert.equal(privHit, false, `Forbidden private Arena bank reference in ${relPath}`);
    }
  });
});
