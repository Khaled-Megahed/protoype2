import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import {
  handleAuthLogin,
  handleAuthLogout,
  handleAuthRecover,
  handleAuthRefresh,
  handleAuthRegister,
  handleAuthSession,
} from './server/auth/authBffCore.js';
import { handleAuthEnterDemo } from './server/auth/demoSession.js';
import { validateCsrfOrigin } from './server/auth/cookieUtils.js';
import {
  handleGetLearningState,
  handlePrototypeImport,
  handleSyncLearningState,
} from './server/auth/learningSyncCore.js';
import { resolveServerPrincipal } from './server/auth/serverPrincipalResolver.js';
import { getBffRuntime, readRequestBody, sendBffReply } from './server/bffRuntime.js';
import { enforceGuestAndIpLimit } from './server/guest/rateLimiter.js';
import {
  handleCreateIdeJob,
  handleIdeStatus,
  handleStopIdeJob,
  handleWorkspaceById,
  handleWorkspacesCollection,
} from './server/ide/ideBffCore.js';
import {
  handleCreateSubmission,
  handleGetEditorial,
  handleGetProblem,
  handleListProblems,
  handleListSubmissions,
  handleMarkHintUsed,
} from './server/arena/arenaBffCore.js';
import {
  handleGetLeaderboard,
  handleGetRankingProfile,
  handleGetRankingSummary,
  handleUpdateRankingPreferences,
} from './server/ranking/rankingBffCore.js';
import {
  handleAssessmentHistory,
  handleListBlueprints,
  handleStartAssessment,
  handleSubmitAssessment,
} from './server/assessments/assessmentBffCore.js';
import {
  handleDownloadCertificatePdf,
  handleGetCertificatesOverview,
  handleIssueCertificate,
  handlePublicVerifyCertificate,
  handleReissueCertificate,
  handleRevokeCertificate,
  handleWithdrawCertificate,
} from './server/certificates/certificateBffCore.js';
import { handleGetProfileSummary, handleUpdateProfile } from './server/profile/profileBffCore.js';
import {
  handleGeminiGenerate,
  handleGeminiStatus,
  MAX_BODY_BYTES,
  resolveServerGeminiKey,
} from './server/geminiProxyCore.js';

function simularBffPlugin() {
  const attach = (middlewares) => {
    middlewares.use(async (req, res, next) => {
      const fullUrl = new URL(req.url || '/', 'http://127.0.0.1');
      const cleanUrl = fullUrl.pathname;
      const query = Object.fromEntries(fullUrl.searchParams.entries());
      const method = String(req.method || 'GET').toUpperCase();

      if (!cleanUrl.startsWith('/api/')) {
        next();
        return;
      }

      const bff = getBffRuntime();

      try {
        // --- Retired Guest Session Route ---
        if (cleanUrl.startsWith('/api/guest/')) {
          return sendBffReply(res, {
            status: 410,
            headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
            body: {
              error: {
                code: 'GUEST_MODE_RETIRED',
                message: 'Guest session endpoint has been retired. Use /api/auth/session.',
              },
            },
          });
        }

        // --- Gemini Proxy (Unified Principal Quota + Clamped Tokens, No BYOK) ---
        if (cleanUrl === '/api/simo-gemini/status' && method === 'GET') {
          const result = handleGeminiStatus({
            keyResolver: () => resolveServerGeminiKey({ cwd: process.cwd(), allowLegacyViteKey: true }),
          });
          return sendBffReply(res, { ...result, headers: { 'Content-Type': 'application/json' } });
        }

        if (cleanUrl === '/api/simo-gemini' && method === 'POST') {
          const csrf = validateCsrfOrigin(req);
          if (!csrf.ok) {
            return sendBffReply(res, {
              status: csrf.status,
              headers: { 'Content-Type': 'application/json' },
              body: { error: { message: csrf.message } },
            });
          }
          const rawBody = await readRequestBody(req, MAX_BODY_BYTES);
          let parsedBody = null;
          try {
            parsedBody = JSON.parse(rawBody || '{}');
          } catch {
            parsedBody = null;
          }
          const principal = await resolveServerPrincipal(req, bff, { parsedBody });
          if (!principal.ok) return sendBffReply(res, principal);

          const cfg = bff.quotaConfig?.simo;
          const result = await handleGeminiGenerate({
            rawBody,
            keyResolver: () => resolveServerGeminiKey({ cwd: process.cwd(), allowLegacyViteKey: true }),
            allowByokOverride: false,
            maxOutputTokens: cfg?.maxOutputTokens || 1024,
            maxInputChars: cfg?.maxInputChars || 12000,
            quotaCheck: bff.rateLimiter
              ? () =>
                  enforceGuestAndIpLimit({
                    limiter: bff.rateLimiter,
                    scope: 'simo',
                    principalId: principal.principalId,
                    ipHash: principal.ipHash,
                    sessionLimit: cfg?.sessionDailyLimit || 15,
                    sessionWindowMs: 24 * 60 * 60 * 1000,
                    ipLimit: cfg?.ipHourlyLimit || 30,
                    ipWindowMs: 60 * 60 * 1000,
                  })
              : null,
          });
          const headers = { 'Content-Type': 'application/json', ...(result.headers || {}) };
          return sendBffReply(res, { status: result.status, headers, body: result.body });
        }

        // --- Unified Auth BFF (Mode A Development User / Mode B Real Supabase) ---
        if (cleanUrl === '/api/auth/session' && method === 'GET') {
          return sendBffReply(res, await handleAuthSession(req, bff));
        }
        if (cleanUrl === '/api/auth/register' && method === 'POST') {
          return sendBffReply(res, await handleAuthRegister(req, await readRequestBody(req, 32 * 1024), bff));
        }
        if (cleanUrl === '/api/auth/login' && method === 'POST') {
          return sendBffReply(res, await handleAuthLogin(req, await readRequestBody(req, 32 * 1024), bff));
        }
        if (cleanUrl === '/api/auth/refresh' && method === 'POST') {
          return sendBffReply(res, await handleAuthRefresh(req, bff));
        }
        if (cleanUrl === '/api/auth/logout' && method === 'POST') {
          return sendBffReply(res, await handleAuthLogout(req, bff));
        }
        if (cleanUrl === '/api/auth/demo' && method === 'POST') {
          return sendBffReply(res, await handleAuthEnterDemo(req, bff));
        }
        if (cleanUrl === '/api/auth/recover' && method === 'POST') {
          return sendBffReply(res, await handleAuthRecover(req, await readRequestBody(req, 16 * 1024), bff));
        }

        // --- Account-Only Learning Sync (Active when AUTH_ENABLED=true) ---
        if (cleanUrl === '/api/learning/state' && method === 'GET') {
          return sendBffReply(res, await handleGetLearningState(req, bff));
        }
        if (cleanUrl === '/api/learning/sync' && method === 'POST') {
          return sendBffReply(res, await handleSyncLearningState(req, await readRequestBody(req, 256 * 1024), bff));
        }
        if (cleanUrl === '/api/learning/import-prototype' && method === 'POST') {
          return sendBffReply(res, await handlePrototypeImport(req, await readRequestBody(req, 256 * 1024), bff));
        }

        // --- Workspaces & Container IDE ---
        if (cleanUrl === '/api/workspaces') {
          const rawBody = method === 'POST' ? await readRequestBody(req, 320 * 1024) : '';
          return sendBffReply(res, await handleWorkspacesCollection(req, rawBody, { bff }));
        }
        const wsMatch = cleanUrl.match(/^\/api\/workspaces\/([^/]+)$/);
        if (wsMatch) {
          const rawBody = method === 'PUT' || method === 'PATCH' ? await readRequestBody(req, 320 * 1024) : '';
          return sendBffReply(res, await handleWorkspaceById(req, decodeURIComponent(wsMatch[1]), rawBody, { bff }));
        }
        if (cleanUrl === '/api/ide/status' && method === 'GET') {
          return sendBffReply(res, await handleIdeStatus({ bff }));
        }
        if (cleanUrl === '/api/ide/jobs' && method === 'POST') {
          return sendBffReply(res, await handleCreateIdeJob(req, await readRequestBody(req, 256 * 1024), { bff }));
        }
        if (cleanUrl === '/api/ide/stop' && method === 'POST') {
          return sendBffReply(res, await handleStopIdeJob(req, await readRequestBody(req, 8 * 1024), { bff }));
        }

        // --- Arena Problem Bank & Separate Judge ---
        if (cleanUrl === '/api/arena/problems' && method === 'GET') {
          return sendBffReply(res, handleListProblems(query));
        }
        if (cleanUrl === '/api/arena/problem' && method === 'GET') {
          return sendBffReply(res, handleGetProblem(query.slug));
        }
        if (cleanUrl === '/api/arena/editorial' && method === 'GET') {
          return sendBffReply(res, await handleGetEditorial(req, query, { bff }));
        }
        if (cleanUrl === '/api/arena/submit' && method === 'POST') {
          return sendBffReply(res, await handleCreateSubmission(req, await readRequestBody(req, 80 * 1024), { bff }));
        }
        if (cleanUrl === '/api/arena/submissions' && method === 'GET') {
          return sendBffReply(res, await handleListSubmissions(req, query, { bff }));
        }
        if (cleanUrl === '/api/arena/hint-used' && method === 'POST') {
          return sendBffReply(res, await handleMarkHintUsed(req, await readRequestBody(req, 8 * 1024), { bff }));
        }

        // --- Ranking & Leaderboards ---
        if (cleanUrl === '/api/ranking/summary' && method === 'GET') {
          return sendBffReply(res, await handleGetRankingSummary(req, query, { bff }));
        }
        if (cleanUrl === '/api/ranking/leaderboard' && method === 'GET') {
          return sendBffReply(res, await handleGetLeaderboard(req, query, { bff }));
        }
        if (cleanUrl === '/api/ranking/profile' && method === 'GET') {
          return sendBffReply(res, await handleGetRankingProfile(req, query, { bff }));
        }
        if (cleanUrl === '/api/ranking/preferences' && (method === 'POST' || method === 'PUT')) {
          return sendBffReply(res, await handleUpdateRankingPreferences(req, await readRequestBody(req, 16 * 1024), { bff }));
        }

        // --- Server-Authoritative Assessments ---
        if (cleanUrl === '/api/assessments/blueprints' && method === 'GET') {
          return sendBffReply(res, handleListBlueprints());
        }
        if (cleanUrl === '/api/assessments/start' && method === 'POST') {
          return sendBffReply(res, await handleStartAssessment(req, await readRequestBody(req, 16 * 1024), { bff }));
        }
        if (cleanUrl === '/api/assessments/submit' && method === 'POST') {
          return sendBffReply(res, await handleSubmitAssessment(req, await readRequestBody(req, 32 * 1024), { bff }));
        }
        if (cleanUrl === '/api/assessments/history' && method === 'GET') {
          return sendBffReply(res, await handleAssessmentHistory(req, query, { bff }));
        }

        // --- Verifiable Certificates, Ed25519 Signing & PDF ---
        if (cleanUrl === '/api/certificates/overview' && method === 'GET') {
          return sendBffReply(res, await handleGetCertificatesOverview(req, { bff }));
        }
        if (cleanUrl === '/api/certificates/issue' && method === 'POST') {
          return sendBffReply(res, await handleIssueCertificate(req, await readRequestBody(req, 16 * 1024), { bff }));
        }
        if (cleanUrl === '/api/certificates/revoke' && method === 'POST') {
          return sendBffReply(res, await handleRevokeCertificate(req, await readRequestBody(req, 16 * 1024), { bff }));
        }
        if (cleanUrl === '/api/certificates/withdraw' && method === 'POST') {
          return sendBffReply(res, await handleWithdrawCertificate(req, await readRequestBody(req, 16 * 1024), { bff }));
        }
        if (cleanUrl === '/api/certificates/reissue' && method === 'POST') {
          return sendBffReply(res, await handleReissueCertificate(req, await readRequestBody(req, 16 * 1024), { bff }));
        }
        if (cleanUrl === '/api/certificates/verify' && method === 'GET') {
          return sendBffReply(res, await handlePublicVerifyCertificate(req, query, { bff }));
        }
        if (cleanUrl === '/api/certificates/pdf' && method === 'GET') {
          return sendBffReply(res, await handleDownloadCertificatePdf(req, query, { bff }));
        }

        // --- Learner Profile ---
        if (cleanUrl === '/api/profile/summary' && method === 'GET') {
          return sendBffReply(res, await handleGetProfileSummary(req, { bff }));
        }
        if (cleanUrl === '/api/profile/update' && (method === 'POST' || method === 'PUT')) {
          return sendBffReply(res, await handleUpdateProfile(req, await readRequestBody(req, 16 * 1024), { bff }));
        }

        return sendBffReply(res, {
          status: 404,
          headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
          body: { error: { code: 'NOT_FOUND', message: 'Unknown API route.' } },
        });
      } catch (err) {
        return sendBffReply(res, {
          status: err?.code === 'PAYLOAD_TOO_LARGE' ? 413 : 500,
          headers: { 'Content-Type': 'application/json' },
          body: { error: { message: err?.message || 'API middleware error.' } },
        });
      }
    });
  };

  return {
    name: 'simular-bff-proxy',
    configureServer(server) {
      attach(server.middlewares);
    },
    configurePreviewServer(server) {
      attach(server.middlewares);
    },
  };
}

function pyodideCacheHeadersPlugin() {
  const applyHeaders = (req, res, next) => {
    if (req.url?.startsWith('/pyodide/')) {
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.setHeader('Content-Disposition', 'inline');
      if (req.url.endsWith('.pystdlib') || req.url.endsWith('.bin')) {
        res.setHeader('Content-Type', 'application/octet-stream');
      }
    }
    next();
  };

  return {
    name: 'pyodide-cache-headers',
    configureServer(server) {
      server.middlewares.use(applyHeaders);
    },
    configurePreviewServer(server) {
      server.middlewares.use(applyHeaders);
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), pyodideCacheHeadersPlugin(), simularBffPlugin()],
  worker: {
    format: 'es',
  },
  optimizeDeps: {
    exclude: ['pyodide'],
  },
});
