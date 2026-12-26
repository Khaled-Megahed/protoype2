export const ALLOWED_DIFFICULTIES = new Set(['Easy', 'Medium', 'Hard']);
export const ALLOWED_SOURCE_TYPES = new Set([
  'simular_original',
  'licensed_external',
  'external_reference_only',
]);
export const ALLOWED_PUBLISHED_STATUSES = new Set(['published', 'gated', 'deferred', 'draft']);

const FORBIDDEN_PUBLIC_FIELDS = [
  'hiddenTests',
  'hidden_tests',
  'referenceSolution',
  'reference_solution',
  'editorialAr',
  'editorial_ar',
  'editorialEn',
  'editorial_en',
  'answerKey',
];

export function validateProblemLicense(problem) {
  const lic = problem?.license;
  if (!lic || !ALLOWED_SOURCE_TYPES.has(lic.sourceType)) {
    return { ok: false, error: `Invalid or missing license.sourceType for ${problem?.slug || 'unknown'}.` };
  }
  if (!lic.licenseId || typeof lic.licenseId !== 'string') {
    return { ok: false, error: 'license.licenseId is required.' };
  }
  if (lic.sourceType === 'licensed_external') {
    if (!lic.licenseVerified) {
      return { ok: false, error: 'External licensed problem must have licenseVerified === true.' };
    }
    if (!lic.redistributionAllowed) {
      return { ok: false, error: 'External licensed problem must explicitly permit redistribution.' };
    }
    if (!lic.sourceUrl || !lic.sourceAuthor) {
      return { ok: false, error: 'External licensed problem requires sourceUrl and sourceAuthor.' };
    }
  }
  if (lic.sourceType === 'simular_original' && !lic.licenseVerified) {
    return { ok: false, error: 'Original problem must confirm licenseVerified === true.' };
  }
  return { ok: true };
}

export function validatePublicProblem(problem) {
  if (!problem || typeof problem !== 'object') {
    return { ok: false, error: 'Problem must be an object.' };
  }
  for (const field of ['id', 'slug', 'titleAr', 'titleEn', 'statementAr', 'statementEn', 'starterCode']) {
    if (!problem[field] || typeof problem[field] !== 'string') {
      return { ok: false, error: `Missing required string field: ${field}` };
    }
  }
  if (!ALLOWED_DIFFICULTIES.has(problem.difficulty)) {
    return { ok: false, error: `Invalid difficulty: ${problem.difficulty}` };
  }
  if (!ALLOWED_PUBLISHED_STATUSES.has(problem.publishedStatus)) {
    return { ok: false, error: `Invalid publishedStatus: ${problem.publishedStatus}` };
  }
  if (!Array.isArray(problem.publicSampleTests) || problem.publicSampleTests.length === 0) {
    return { ok: false, error: `Problem ${problem.slug} must provide publicSampleTests.` };
  }
  for (const forbidden of FORBIDDEN_PUBLIC_FIELDS) {
    if (forbidden in problem) {
      return { ok: false, error: `Private field "${forbidden}" leaked into public problem ${problem.slug}.` };
    }
  }
  return validateProblemLicense(problem);
}

/** Explicitly projects safe public fields only (defense-in-depth). */
export function stripToPublicProblem(problem) {
  return {
    id: problem.id,
    slug: problem.slug,
    version: problem.version,
    titleAr: problem.titleAr,
    titleEn: problem.titleEn,
    statementAr: problem.statementAr,
    statementEn: problem.statementEn,
    difficulty: problem.difficulty,
    topics: [...(problem.topics || [])],
    prerequisiteLessonIds: [...(problem.prerequisiteLessonIds || [])],
    requiredConcepts: [...(problem.requiredConcepts || [])],
    constraintsAr: [...(problem.constraintsAr || [])],
    constraintsEn: [...(problem.constraintsEn || [])],
    examples: (problem.examples || []).map((ex) => ({
      input: ex.input,
      output: ex.output,
      explanationAr: ex.explanationAr || '',
      explanationEn: ex.explanationEn || '',
    })),
    publicSampleTests: (problem.publicSampleTests || []).map((t) => ({
      id: t.id,
      input: t.input,
      expected: t.expected,
    })),
    starterCode: problem.starterCode,
    ioContract: problem.ioContract,
    languageSupport: [...(problem.languageSupport || ['python'])],
    timeLimitMs: problem.timeLimitMs,
    memoryLimitMb: problem.memoryLimitMb,
    hintsAr: [...(problem.hintsAr || [])],
    hintsEn: [...(problem.hintsEn || [])],
    publishedStatus: problem.publishedStatus,
    license: {
      sourceType: problem.license.sourceType,
      sourceUrl: problem.license.sourceUrl || null,
      sourceAuthor: problem.license.sourceAuthor,
      licenseId: problem.license.licenseId,
      licenseVerified: Boolean(problem.license.licenseVerified),
      attributionText: problem.license.attributionText,
      redistributionAllowed: Boolean(problem.license.redistributionAllowed),
      commercialUseAllowed: Boolean(problem.license.commercialUseAllowed),
      modificationAllowed: Boolean(problem.license.modificationAllowed),
    },
  };
}
