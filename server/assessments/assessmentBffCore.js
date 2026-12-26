import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { validateCsrfOrigin } from '../auth/cookieUtils.js';
import { resolveServerPrincipal } from '../auth/serverPrincipalResolver.js';
import { CAPSTONE_PRIVATE_BANK, stripCapstoneForClient } from './private/capstoneBank.js';

const DEFAULT_ASSESSMENT_PATH = path.resolve(process.cwd(), '.simular-dev-data/assessments/state.json');

const FORBIDDEN_CLIENT_FIELDS = ['score', 'scorePct', 'score_pct', 'passed', 'correctCount', 'correct_count', 'evidenceTier', 'tier3'];

function emptyState() {
  return {
    version: 1,
    attempts: [], // immutable question snapshots
    results: [], // append-only server-graded results
  };
}

function atomicWriteJson(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

function jsonReply(status, body, extraHeaders = {}) {
  return {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...extraHeaders },
    body,
  };
}

function parseJsonBody(rawBody) {
  if (rawBody && typeof rawBody === 'object' && !Buffer.isBuffer(rawBody)) {
    return { ok: true, data: rawBody };
  }
  try {
    return { ok: true, data: JSON.parse(typeof rawBody === 'string' && rawBody ? rawBody : '{}') };
  } catch {
    return { ok: false, status: 400, message: 'Invalid JSON body.' };
  }
}

export class AssessmentStore {
  constructor({ filePath = DEFAULT_ASSESSMENT_PATH, persist = true, nowFn = Date.now } = {}) {
    this.filePath = filePath;
    this.persist = persist;
    this.nowFn = nowFn;
    this.state = emptyState();
    if (this.persist) this._load();
  }

  _load() {
    try {
      if (!fs.existsSync(this.filePath)) return;
      const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
      if (parsed && typeof parsed === 'object') {
        this.state = {
          version: 1,
          attempts: Array.isArray(parsed.attempts) ? parsed.attempts : [],
          results: Array.isArray(parsed.results) ? parsed.results : [],
        };
      }
    } catch {
      this.state = emptyState();
    }
  }

  _save() {
    if (!this.persist) return;
    atomicWriteJson(this.filePath, this.state);
  }

  resetForTests() {
    this.state = emptyState();
  }

  createAttempt({ ownerId, blueprint }) {
    const startedAtMs = this.nowFn();
    const attempt = {
      id: crypto.randomUUID(),
      ownerId: String(ownerId),
      blueprintId: blueprint.id,
      blueprintVersion: blueprint.version,
      status: 'in_progress',
      startedAt: new Date(startedAtMs).toISOString(),
      expiresAt: blueprint.timeLimitMinutes
        ? new Date(startedAtMs + blueprint.timeLimitMinutes * 60 * 1000).toISOString()
        : null,
      submittedAt: null,
      questionSnapshot: blueprint.questions.map((q) => ({
        id: q.id,
        promptAr: q.promptAr,
        promptEn: q.promptEn,
        optionsAr: q.optionsAr,
        optionsEn: q.optionsEn,
      })),
    };
    this.state.attempts.unshift(attempt);
    this._save();
    return attempt;
  }

  getAttempt(attemptId, ownerId) {
    return (
      this.state.attempts.find(
        (a) => a.id === String(attemptId) && a.ownerId === String(ownerId)
      ) || null
    );
  }

  gradeAttempt({ ownerId, attemptId, answers = {} }) {
    const attempt = this.getAttempt(attemptId, ownerId);
    if (!attempt) {
      return { ok: false, status: 404, code: 'ATTEMPT_NOT_FOUND', message: 'Assessment attempt not found.' };
    }
    if (attempt.status === 'graded') {
      const existing = this.state.results.find((r) => r.assessmentId === attempt.id);
      return { ok: true, result: existing, alreadyGraded: true };
    }
    if (attempt.expiresAt && Date.parse(attempt.expiresAt) < this.nowFn()) {
      attempt.status = 'expired';
      this._save();
      return { ok: false, status: 400, code: 'ATTEMPT_EXPIRED', message: 'Assessment attempt has expired.' };
    }

    const blueprint = CAPSTONE_PRIVATE_BANK[attempt.blueprintId];
    if (!blueprint) {
      return { ok: false, status: 500, code: 'BLUEPRINT_MISSING', message: 'Assessment blueprint unavailable.' };
    }

    let correctCount = 0;
    const totalCount = blueprint.questions.length;
    for (const q of blueprint.questions) {
      const submittedIdx = Number(answers?.[q.id]);
      if (Number.isInteger(submittedIdx) && submittedIdx === q.correctIndex) {
        correctCount += 1;
      }
    }

    const scorePct = Math.round((correctCount / totalCount) * 100);
    const passed = scorePct >= blueprint.passThresholdPct;
    const nowIso = new Date(this.nowFn()).toISOString();

    attempt.status = 'graded';
    attempt.submittedAt = nowIso;

    const result = {
      id: crypto.randomUUID(),
      assessmentId: attempt.id,
      ownerId: String(ownerId),
      blueprintId: blueprint.id,
      blueprintVersion: blueprint.version,
      titleAr: blueprint.titleAr,
      titleEn: blueprint.titleEn,
      correctCount,
      totalCount,
      scorePct,
      passThresholdPct: blueprint.passThresholdPct,
      passed,
      evidenceTier: 'tier3_verified', // Server-graded conceptual Capstone
      gradedAt: nowIso,
    };

    this.state.results.unshift(result);
    this._save();
    return { ok: true, result, alreadyGraded: false };
  }

  getResultsForOwner(ownerId, { blueprintId = null } = {}) {
    return this.state.results.filter(
      (r) =>
        r.ownerId === String(ownerId) &&
        (!blueprintId || r.blueprintId === blueprintId)
    );
  }

  hasPassedBlueprint(ownerId, blueprintId) {
    return this.state.results.some(
      (r) =>
        r.ownerId === String(ownerId) &&
        r.blueprintId === blueprintId &&
        r.passed === true &&
        r.evidenceTier === 'tier3_verified'
    );
  }

  getBestPassedResult(ownerId, blueprintId) {
    const passed = this.getResultsForOwner(ownerId, { blueprintId }).filter(
      (r) => r.passed && r.evidenceTier === 'tier3_verified'
    );
    if (passed.length === 0) return null;
    return passed.sort((a, b) => b.scorePct - a.scorePct)[0];
  }
}

export const defaultAssessmentStore = new AssessmentStore({ persist: true });

export function handleListBlueprints() {
  const blueprints = Object.values(CAPSTONE_PRIVATE_BANK).map(stripCapstoneForClient);
  return jsonReply(200, { blueprints });
}

export async function handleStartAssessment(req, rawBody, deps = {}) {
  const csrf = validateCsrfOrigin(req);
  if (!csrf.ok) return jsonReply(csrf.status, { error: { message: csrf.message } });

  const parsed = parseJsonBody(rawBody);
  if (!parsed.ok) return jsonReply(parsed.status, { error: { message: parsed.message } });

  const principal = await resolveServerPrincipal(req, deps.bff, { parsedBody: parsed.data });
  if (!principal.ok) return jsonReply(principal.status, principal.body, principal.headers);

  const blueprintId = String(parsed.data?.blueprintId || '').trim();
  const blueprint = CAPSTONE_PRIVATE_BANK[blueprintId];
  if (!blueprint) {
    return jsonReply(404, {
      error: {
        code: 'BLUEPRINT_NOT_FOUND',
        message: 'Published assessment blueprint not found.',
      },
    });
  }

  const store = deps.assessmentStore || defaultAssessmentStore;
  const attempt = store.createAttempt({ ownerId: principal.principalId, blueprint });

  return jsonReply(201, {
    attempt: {
      id: attempt.id,
      blueprintId: attempt.blueprintId,
      blueprintVersion: attempt.blueprintVersion,
      titleAr: blueprint.titleAr,
      titleEn: blueprint.titleEn,
      passThresholdPct: blueprint.passThresholdPct,
      startedAt: attempt.startedAt,
      expiresAt: attempt.expiresAt,
      questions: attempt.questionSnapshot,
    },
  });
}

export async function handleSubmitAssessment(req, rawBody, deps = {}) {
  const csrf = validateCsrfOrigin(req);
  if (!csrf.ok) return jsonReply(csrf.status, { error: { message: csrf.message } });

  const parsed = parseJsonBody(rawBody);
  if (!parsed.ok) return jsonReply(parsed.status, { error: { message: parsed.message } });

  const principal = await resolveServerPrincipal(req, deps.bff, { parsedBody: parsed.data });
  if (!principal.ok) return jsonReply(principal.status, principal.body, principal.headers);

  for (const field of FORBIDDEN_CLIENT_FIELDS) {
    if (field in (parsed.data || {})) {
      return jsonReply(400, {
        error: {
          code: 'CLIENT_SCORE_FORBIDDEN',
          message: `Client cannot supply assessment grading field "${field}".`,
        },
      });
    }
  }

  const attemptId = String(parsed.data?.attemptId || '').trim();
  const answers = parsed.data?.answers && typeof parsed.data.answers === 'object' ? parsed.data.answers : {};
  const store = deps.assessmentStore || defaultAssessmentStore;

  const graded = store.gradeAttempt({
    ownerId: principal.principalId,
    attemptId,
    answers,
  });
  if (!graded.ok) {
    return jsonReply(graded.status, { error: { code: graded.code, message: graded.message } });
  }
  return jsonReply(200, { result: graded.result, alreadyGraded: Boolean(graded.alreadyGraded) });
}

export async function handleAssessmentHistory(req, query = {}, deps = {}) {
  const principal = await resolveServerPrincipal(req, deps.bff);
  if (!principal.ok) return jsonReply(principal.status, principal.body, principal.headers);

  const store = deps.assessmentStore || defaultAssessmentStore;
  const blueprintId = typeof query.blueprintId === 'string' && query.blueprintId.trim() ? query.blueprintId.trim() : null;
  const results = store.getResultsForOwner(principal.principalId, { blueprintId });
  return jsonReply(200, { results });
}
