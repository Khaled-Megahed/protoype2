import crypto from 'node:crypto';
import { validateCsrfOrigin } from '../auth/cookieUtils.js';
import { isProductionEnv } from '../auth/cryptoVault.js';
import { resolveServerPrincipal } from '../auth/serverPrincipalResolver.js';
import { enforceGuestAndIpLimit } from '../guest/rateLimiter.js';
import { defaultRankingStore } from '../ranking/rankingStore.js';
import { JudgeQueue } from '../../judge-service/src/judgeQueue.js';
import { ARENA_PRIVATE_BANK } from './private/hiddenBank.js';
import { stripToPublicProblem } from './problemSchema.js';
import { ARENA_PUBLIC_CATALOG, ROADMAP_GATED_PROBLEMS } from './problems/publicCatalog.js';

const MAX_SOURCE_BYTES = 64 * 1024;
const MAX_SUBMISSIONS_PER_OWNER = 40;
const MAX_CONCURRENT_PER_OWNER = 2;
const MAX_IDEMPOTENCY_CACHE = 200;
const submissionLedger = []; // Server-side temporary guest/dev submission ledger
const inFlightByOwner = new Map();
const idempotencyCache = new Map();
const defaultJudgeQueue = new JudgeQueue({ maxQueueDepth: 20 });

export function resetArenaSubmissionsForTests() {
  submissionLedger.length = 0;
  inFlightByOwner.clear();
  idempotencyCache.clear();
}

export function getSubmissionsForOwner(ownerId, limit = 20) {
  const cleanOwner = String(ownerId || '');
  if (!cleanOwner) return [];
  return submissionLedger
    .filter((s) => s.ownerId === cleanOwner)
    .slice(0, Math.max(1, Math.min(50, Number(limit) || 20)));
}

function normalizeIdempotencyKey(rawKey) {
  if (typeof rawKey !== 'string') return null;
  const trimmed = rawKey.trim();
  if (!/^[A-Za-z0-9:_-]{4,128}$/.test(trimmed)) return null;
  return trimmed;
}

function jsonReply(status, body, extraHeaders = {}) {
  return {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...extraHeaders },
    body,
  };
}

function withCookie(reply, setCookie) {
  if (!setCookie) return reply;
  return { ...reply, headers: { ...(reply.headers || {}), 'Set-Cookie': setCookie } };
}

function parseJsonBody(rawBody) {
  if (rawBody && typeof rawBody === 'object' && !Buffer.isBuffer(rawBody)) {
    return { ok: true, data: rawBody };
  }
  const str = typeof rawBody === 'string' ? rawBody : '';
  if (Buffer.byteLength(str, 'utf8') > MAX_SOURCE_BYTES + 8192) {
    return { ok: false, status: 413, message: 'Submission payload exceeds limit.' };
  }
  try {
    return { ok: true, data: JSON.parse(str || '{}') };
  } catch {
    return { ok: false, status: 400, message: 'Invalid JSON body.' };
  }
}

export function handleListProblems(query = {}) {
  const difficulty = typeof query.difficulty === 'string' ? query.difficulty.trim() : '';
  const topic = typeof query.topic === 'string' ? query.topic.trim().toLowerCase() : '';
  const q = typeof query.q === 'string' ? query.q.trim().toLowerCase() : '';

  const filtered = ARENA_PUBLIC_CATALOG
    .filter((p) => p.publishedStatus === 'published')
    .filter((p) => (!difficulty || difficulty === 'All' ? true : p.difficulty === difficulty))
    .filter((p) => (!topic || topic === 'all' ? true : p.topics.includes(topic)))
    .filter((p) => {
      if (!q) return true;
      return (
        p.titleEn.toLowerCase().includes(q) ||
        p.titleAr.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q)
      );
    })
    .map(stripToPublicProblem);

  return jsonReply(200, {
    problems: filtered,
    totalPublished: ARENA_PUBLIC_CATALOG.filter((p) => p.publishedStatus === 'published').length,
    roadmap: ROADMAP_GATED_PROBLEMS,
  });
}

export function handleGetProblem(slug) {
  const cleanSlug = String(slug || '').trim();
  const found = ARENA_PUBLIC_CATALOG.find(
    (p) => p.publishedStatus === 'published' && p.slug === cleanSlug
  );
  if (!found) {
    return jsonReply(404, { error: { code: 'PROBLEM_NOT_FOUND', message: 'Published problem not found.' } });
  }
  return jsonReply(200, { problem: stripToPublicProblem(found) });
}

async function runViaJudgeBoundary({ problem, sourceCode, deps }) {
  const judgeUrl = String(deps?.judgeServiceUrl || process.env.JUDGE_SERVICE_URL || '').replace(/\/+$/, '');
  const judgeSecret = String(deps?.judgeServiceSecret || process.env.JUDGE_SERVICE_SECRET || '');

  if (judgeUrl) {
    const fetchImpl = deps?.fetchImpl || fetch;
    try {
      const res = await fetchImpl(`${judgeUrl}/internal/judge`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-simular-judge-secret': judgeSecret,
        },
        body: JSON.stringify({
          slug: problem.slug,
          sourceCode,
          timeLimitMs: problem.timeLimitMs,
        }),
        signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(10000) : undefined,
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => null);
        return {
          verdict: 'IE',
          passedCount: 0,
          totalCount: 0,
          runtimeMs: 0,
          executionIsolation: 'remote-judge-unavailable',
          productionIsolated: false,
          message: errData?.error?.message || `Judge service returned HTTP ${res.status}.`,
        };
      }
      return await res.json();
    } catch {
      return {
        verdict: 'IE',
        passedCount: 0,
        totalCount: 0,
        runtimeMs: 0,
        executionIsolation: 'remote-judge-unreachable',
        productionIsolated: false,
        message: 'Judge service is unreachable.',
      };
    }
  }

  // In production without a dedicated JUDGE_SERVICE_URL, fail closed with non-penalizing IE.
  if (isProductionEnv(process.env) && !deps?.allowLocalJudgeInTest) {
    return {
      verdict: 'IE',
      passedCount: 0,
      totalCount: 0,
      runtimeMs: 0,
      executionIsolation: 'unavailable',
      productionIsolated: false,
      message: 'Dedicated isolated Judge service is not configured in production.',
    };
  }

  const queue = deps?.judgeQueue || defaultJudgeQueue;
  const queued = await queue.enqueue({
    slug: problem.slug,
    sourceCode,
    timeLimitMs: problem.timeLimitMs,
  });
  if (!queued.ok) {
    return {
      verdict: 'IE',
      passedCount: 0,
      totalCount: 0,
      runtimeMs: 0,
      executionIsolation: 'queue-full',
      productionIsolated: false,
      message: queued.message,
      queueFull: true,
    };
  }
  return queued.result;
}

/**
 * Evaluates a submission via the separate Judge boundary and stores the
 * server-authoritative verdict scoped to the guest session (or future account).
 * NEVER trusts client-provided verdicts, passed counts, scores, XP, or tiers!
 */
export async function handleCreateSubmission(req, rawBody, deps) {
  const csrf = validateCsrfOrigin(req);
  if (!csrf.ok) return jsonReply(csrf.status, { error: { message: csrf.message } });

  const parsed = parseJsonBody(rawBody);
  if (!parsed.ok) return jsonReply(parsed.status, { error: { message: parsed.message } });

  const principal = await resolveServerPrincipal(req, deps.bff, { parsedBody: parsed.data });
  if (!principal.ok) return jsonReply(principal.status, principal.body, principal.headers);

  const slug = String(parsed.data?.slug || parsed.data?.problemSlug || '').trim();
  const sourceCode = typeof parsed.data?.sourceCode === 'string' ? parsed.data.sourceCode : '';
  const language = String(parsed.data?.language || 'python').trim().toLowerCase();
  const idempotencyKey = normalizeIdempotencyKey(
    parsed.data?.idempotencyKey ?? req.headers?.['idempotency-key']
  );
  const problem = ARENA_PUBLIC_CATALOG.find(
    (p) => p.publishedStatus === 'published' && p.slug === slug
  );
  if (!problem) {
    return withCookie(
      jsonReply(404, { error: { code: 'PROBLEM_NOT_FOUND', message: 'Published problem not found.' } }),
      principal.setCookie
    );
  }
  if (!problem.languageSupport.includes(language)) {
    return withCookie(
      jsonReply(400, {
        error: {
          code: 'UNSUPPORTED_LANGUAGE',
          message: `Language "${language}" is not supported for this problem.`,
        },
      }),
      principal.setCookie
    );
  }
  if (!sourceCode.trim() || Buffer.byteLength(sourceCode, 'utf8') > MAX_SOURCE_BYTES) {
    return withCookie(
      jsonReply(400, { error: { code: 'INVALID_SOURCE', message: 'Source code must be non-empty and under 64 KB.' } }),
      principal.setCookie
    );
  }

  const cacheKey = idempotencyKey ? `${principal.principalId}:${slug}:${idempotencyKey}` : null;
  if (cacheKey && idempotencyCache.has(cacheKey)) {
    const cached = idempotencyCache.get(cacheKey);
    return withCookie(
      jsonReply(cached.status, {
        submission: cached.submission,
        quota: cached.quota,
        deduplicated: true,
      }),
      principal.setCookie
    );
  }

  const maxConcurrent = Number(deps?.maxConcurrentPerOwner) > 0
    ? Number(deps.maxConcurrentPerOwner)
    : MAX_CONCURRENT_PER_OWNER;
  const currentInFlight = inFlightByOwner.get(principal.principalId) || 0;
  if (currentInFlight >= maxConcurrent) {
    return withCookie(
      jsonReply(429, {
        error: {
          code: 'CONCURRENT_SUBMISSION_LIMIT',
          message: 'Too many concurrent submissions in flight. Please wait for your current submission to finish.',
        },
      }),
      principal.setCookie
    );
  }

  let quotaSnapshot = null;
  const arenaCfg = deps.bff?.quotaConfig?.arena || { sessionPerHour: 25, ipPerHour: 50 };
  if (deps.bff?.rateLimiter) {
    const rate = enforceGuestAndIpLimit({
      limiter: deps.bff.rateLimiter,
      scope: 'arena',
      principalId: principal.principalId,
      ipHash: principal.ipHash || 'account',
      sessionLimit: arenaCfg.sessionPerHour,
      sessionWindowMs: 60 * 60 * 1000,
      ipLimit: arenaCfg.ipPerHour,
      ipWindowMs: 60 * 60 * 1000,
    });
    quotaSnapshot = rate.quota;
    if (!rate.allowed) {
      return withCookie(
        jsonReply(
          429,
          {
            error: {
              code: rate.reason,
              message: 'Submission quota reached. Please wait before submitting again.',
            },
            quota: rate.quota,
          },
          { 'Retry-After': String(rate.retryAfterSec || 3600) }
        ),
        principal.setCookie
      );
    }
  }

  // Evaluate via separate Judge boundary — NEVER trust client verdicts/scores/XP!
  const skipJudge = deps?.skipJudge === true;
  let judgeResult;
  inFlightByOwner.set(principal.principalId, currentInFlight + 1);
  try {
    judgeResult = skipJudge
      ? {
          verdict: 'QUEUED_PENDING_JUDGE',
          passedCount: null,
          totalCount: null,
          runtimeMs: null,
          executionIsolation: 'deferred',
          productionIsolated: false,
          message: 'Queued pending judge.',
        }
      : await runViaJudgeBoundary({ problem, sourceCode, deps });
  } finally {
    const nextInFlight = (inFlightByOwner.get(principal.principalId) || 1) - 1;
    if (nextInFlight <= 0) {
      inFlightByOwner.delete(principal.principalId);
    } else {
      inFlightByOwner.set(principal.principalId, nextInFlight);
    }
  }

  const rankingStore = deps?.rankingStore || defaultRankingStore;
  const effectiveProfile = rankingStore?.resolveEffectiveProfile
    ? rankingStore.resolveEffectiveProfile(principal.principalId, principal.user?.displayName || 'Development User')
    : { displayName: principal.user?.displayName || 'Development User' };
  const isProd = Boolean(deps?.bff?.isProd ?? isProductionEnv(process.env));
  const nowIso = new Date((deps.nowFn || Date.now)()).toISOString();
  const productionIsolated = Boolean(judgeResult.productionIsolated);
  const evidenceTier = skipJudge
    ? null
    : productionIsolated && !principal.isDemoSession && principal.principalType === 'account'
    ? 'tier3_verified'
    : 'development_unverified';
  const submission = {
    id: crypto.randomUUID(),
    ownerId: principal.principalId,
    principalType: principal.principalType,
    problemId: problem.id,
    problemSlug: problem.slug,
    problemVersion: problem.version,
    language,
    verdict: judgeResult.verdict || 'IE',
    passedCount: judgeResult.passedCount ?? null,
    totalCount: judgeResult.totalCount ?? null,
    runtimeMs: judgeResult.runtimeMs ?? null,
    failedTestNumber: judgeResult.failedTestNumber ?? null,
    isHiddenTest: judgeResult.isHiddenTest ?? null,
    errorType: judgeResult.errorType ?? null,
    message: judgeResult.message || '',
    executionIsolation: judgeResult.executionIsolation || 'unavailable',
    productionIsolated,
    evidenceTier,
    createdAt: nowIso,
    judgedAt: skipJudge ? null : nowIso,
  };

  submissionLedger.unshift(submission);
  let rankingAward = null;
  if (!skipJudge && rankingStore) {
    rankingAward = rankingStore.recordSubmissionOutcome({
      ownerId: principal.principalId,
      principalType: principal.principalType,
      displayName: effectiveProfile.displayName,
      submission,
      problem,
    });
  }
  // Bound ledger memory per owner
  let countForOwner = 0;
  for (let i = submissionLedger.length - 1; i >= 0; i -= 1) {
    if (submissionLedger[i].ownerId === principal.principalId) {
      countForOwner += 1;
    }
  }
  if (countForOwner > MAX_SUBMISSIONS_PER_OWNER) {
    const removeIdx = submissionLedger.findLastIndex((s) => s.ownerId === principal.principalId);
    if (removeIdx >= 0) submissionLedger.splice(removeIdx, 1);
  }

  const status = skipJudge ? 202 : 200;
  if (cacheKey) {
    if (idempotencyCache.size >= MAX_IDEMPOTENCY_CACHE) {
      const oldestKey = idempotencyCache.keys().next().value;
      if (oldestKey !== undefined) idempotencyCache.delete(oldestKey);
    }
    idempotencyCache.set(cacheKey, { status, submission, quota: quotaSnapshot });
  }

  const stats = rankingStore?.getArenaProgressSummary
    ? rankingStore.getArenaProgressSummary(principal.principalId, { isProd, catalog: ARENA_PUBLIC_CATALOG })
    : null;

  return withCookie(
    jsonReply(status, {
      submission,
      quota: quotaSnapshot,
      stats,
      rankingAward: rankingAward
        ? {
            awarded: Boolean(rankingAward.awarded),
            duplicate: Boolean(rankingAward.duplicate),
            evidenceTier: rankingAward.evidenceTier || null,
            alpha: rankingAward.event?.alpha ?? null,
            effectiveCredit: rankingAward.event?.effectiveCredit ?? null,
          }
        : null,
    }),
    principal.setCookie
  );
}

export async function handleListSubmissions(req, query = {}, deps) {
  const principal = await resolveServerPrincipal(req, deps.bff);
  if (!principal.ok) return jsonReply(principal.status, principal.body, principal.headers);

  const slugFilter = typeof query.slug === 'string' ? query.slug.trim() : '';
  const mine = submissionLedger
    .filter((s) => s.ownerId === principal.principalId)
    .filter((s) => !slugFilter || s.problemSlug === slugFilter);

  const rankingStore = deps?.rankingStore || defaultRankingStore;
  const isProd = Boolean(deps?.bff?.isProd ?? isProductionEnv(process.env));
  const stats = rankingStore?.getArenaProgressSummary
    ? rankingStore.getArenaProgressSummary(principal.principalId, { isProd, catalog: ARENA_PUBLIC_CATALOG })
    : null;

  return withCookie(
    jsonReply(200, {
      submissions: mine,
      stats,
      principalType: principal.principalType,
    }),
    principal.setCookie
  );
}

/**
 * Returns bilingual editorial strictly after a guest/user has submitted at least once
 * OR explicitly confirms viewing the editorial (`unlock=1`). Never shipped in public catalog!
 */
export async function handleGetEditorial(req, query = {}, deps) {
  const principal = await resolveServerPrincipal(req, deps.bff);
  if (!principal.ok) return jsonReply(principal.status, principal.body, principal.headers);

  const slug = String(query.slug || '').trim();
  const problem = ARENA_PUBLIC_CATALOG.find((p) => p.slug === slug && p.publishedStatus === 'published');
  const priv = ARENA_PRIVATE_BANK[slug];
  if (!problem || !priv) {
    return withCookie(
      jsonReply(404, { error: { code: 'PROBLEM_NOT_FOUND', message: 'Editorial not found.' } }),
      principal.setCookie
    );
  }

  const rankingStore = deps?.rankingStore || deps?.bff?.rankingStore || null;
  const persistedStatus = rankingStore?.getChallengeStatus
    ? rankingStore.getChallengeStatus(principal.principalId, slug)
    : null;
  const hasSubmitted =
    submissionLedger.some((s) => s.ownerId === principal.principalId && s.problemSlug === slug) ||
    Number(persistedStatus?.attemptsCount) > 0;
  if (!hasSubmitted && query.unlock !== '1') {
    return withCookie(
      jsonReply(403, {
        locked: true,
        error: {
          code: 'EDITORIAL_LOCKED',
          message: 'Submit an attempt first or explicitly unlock the editorial.',
        },
      }),
      principal.setCookie
    );
  }

  const effectiveRankingStore = rankingStore || defaultRankingStore;
  const hasAc =
    submissionLedger.some(
      (s) => s.ownerId === principal.principalId && s.problemSlug === slug && s.verdict === 'AC'
    ) || persistedStatus?.bestVerdict === 'AC';
  if (!hasAc && effectiveRankingStore) {
    effectiveRankingStore.markEditorialUnlockedBeforeAc(principal.principalId, slug);
  }

  return withCookie(
    jsonReply(200, {
      slug,
      editorialAr: priv.editorialAr || '',
      editorialEn: priv.editorialEn || '',
      unlockedBySubmission: hasSubmitted,
    }),
    principal.setCookie
  );
}

/**
 * Records that the signed-in user revealed hints before their first Accepted submission,
 * applying the transparent alpha=0.85 hint multiplier without penalizing debugging attempts.
 */
export async function handleMarkHintUsed(req, rawBody, deps = {}) {
  const csrf = validateCsrfOrigin(req);
  if (!csrf.ok) return jsonReply(csrf.status, { error: { message: csrf.message } });

  const parsed = parseJsonBody(rawBody);
  if (!parsed.ok) return jsonReply(parsed.status, { error: { message: parsed.message } });

  const principal = await resolveServerPrincipal(req, deps.bff, { parsedBody: parsed.data });
  if (!principal.ok) return jsonReply(principal.status, principal.body, principal.headers);

  const slug = String(parsed.data?.slug || '').trim();
  const problem = ARENA_PUBLIC_CATALOG.find(
    (p) => p.publishedStatus === 'published' && p.slug === slug
  );
  if (!problem) {
    return jsonReply(404, { error: { code: 'PROBLEM_NOT_FOUND', message: 'Published problem not found.' } });
  }

  const rankingStore = deps?.rankingStore || defaultRankingStore;
  const status = rankingStore.markHintUsedBeforeAc(principal.principalId, slug);
  return withCookie(
    jsonReply(200, {
      slug,
      hintUsedBeforeAc: Boolean(status.hintUsedBeforeAc),
      alphaPreview: status.editorialUnlockedBeforeAc ? 0.0 : status.hintUsedBeforeAc ? 0.85 : 1.0,
    }),
    principal.setCookie
  );
}
