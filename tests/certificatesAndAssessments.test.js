import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { describe, it } from 'node:test';
import { ARENA_PUBLIC_CATALOG } from '../server/arena/problems/publicCatalog.js';
import {
  AssessmentStore,
  handleStartAssessment,
  handleSubmitAssessment,
} from '../server/assessments/assessmentBffCore.js';
import { CAPSTONE_PRIVATE_BANK } from '../server/assessments/private/capstoneBank.js';
import {
  handleDownloadCertificatePdf,
  handleIssueCertificate,
  handlePublicVerifyCertificate,
  handleReissueCertificate,
  handleRevokeCertificate,
  handleWithdrawCertificate,
} from '../server/certificates/certificateBffCore.js';
import { CertificateStore } from '../server/certificates/certificateStore.js';
import { DEV_PREVIEW_WATERMARK, DISCLAIMER_AR, DISCLAIMER_EN, renderCertificatePdf } from '../server/certificates/pdfGenerator.js';
import {
  DevelopmentKeyProvider,
  ProductionKmsKeyProvider,
  signCertificate,
  verifyCertificateSignature,
} from '../server/certificates/signingService.js';
import { SlidingWindowRateLimiter } from '../server/guest/rateLimiter.js';
import { RankingStore } from '../server/ranking/rankingStore.js';

function reqWith(method, headers = {}) {
  return {
    method,
    headers: { host: 'localhost:5173', origin: 'http://localhost:5173', 'content-type': 'application/json', ...headers },
  };
}

function makeCorrectAnswers(blueprintId) {
  const ans = {};
  for (const q of CAPSTONE_PRIVATE_BANK[blueprintId].questions) {
    ans[q.id] = q.correctIndex;
  }
  return ans;
}

describe('Server Assessments, Ed25519 Certificates, PDF/QR & Public Verification', () => {
  it('blocks issuance from local progress, client scores, incomplete tracks, Skill Cert, and Gold', async () => {
    const devBff = { authEnabled: false, isProd: false, authMode: 'development', rateLimiter: new SlidingWindowRateLimiter() };
    const rankingStore = new RankingStore({ persist: false });
    const assessmentStore = new AssessmentStore({ persist: false });
    const certStore = new CertificateStore({ persist: false });
    const deps = { bff: devBff, rankingStore, assessmentStore, certificateStore: certStore };

    // Client-submitted score/tier3 assertion forbidden
    const spoofed = await handleIssueCertificate(
      reqWith('POST'),
      JSON.stringify({ criteriaId: 'course-binary-search-v1', recipientDisplayName: 'Student Name', score: 100, verified: true }),
      deps
    );
    assert.equal(spoofed.status, 400);
    assert.equal(spoofed.body.error.code, 'CLIENT_ASSERTION_FORBIDDEN');

    // No evidence -> rejected
    const uneligible = await handleIssueCertificate(
      reqWith('POST'),
      JSON.stringify({ criteriaId: 'course-binary-search-v1', recipientDisplayName: 'Student Name', preview: true }),
      deps
    );
    assert.equal(uneligible.status, 403);
    assert.equal(uneligible.body.error.code, 'ELIGIBILITY_NOT_MET');

    // Incomplete track, Skill Cert, and Gold blocked
    for (const id of ['course-stack-v1', 'course-linear-search-v1', 'course-ds-intro-v1', 'skill-cs-foundations-v1', 'achievement-gold-v1']) {
      const res = await handleIssueCertificate(
        reqWith('POST'),
        JSON.stringify({ criteriaId: id, recipientDisplayName: 'Student Name', preview: true }),
        deps
      );
      assert.equal(res.status, 403, `${id} must be blocked`);
      assert.equal(res.body.error.code, 'PROGRAM_INCOMPLETE');
    }
  });

  it('supports Test Out (no lesson clicks), enforces Capstone + 3 ACs, preview watermarking, duplicate block, revoke, withdraw, reissue & tamper detection', async () => {
    const devBff = { authEnabled: false, isProd: false, authMode: 'development', rateLimiter: new SlidingWindowRateLimiter() };
    const rankingStore = new RankingStore({ persist: false });
    const assessmentStore = new AssessmentStore({ persist: false });
    const certStore = new CertificateStore({ persist: false });
    const keyProvider = new DevelopmentKeyProvider();
    const deps = { bff: devBff, rankingStore, assessmentStore, certificateStore: certStore, keyProvider };

    // 1. Complete 3 designated Binary Search Arena problems under dev unisolated judge
    for (const slug of ['binary-search-exact', 'binary-search-first-occurrence', 'binary-search-insert-position']) {
      const prob = ARENA_PUBLIC_CATALOG.find((p) => p.slug === slug);
      rankingStore.recordSubmissionOutcome({
        ownerId: 'simular-development-user',
        principalType: 'development',
        displayName: 'Development User',
        submission: { id: `ac-${slug}`, verdict: 'AC', productionIsolated: false, evidenceTier: 'development_unverified' },
        problem: prob,
      });
    }

    // Without Capstone -> still ineligible
    const noCap = await handleIssueCertificate(
      reqWith('POST'),
      JSON.stringify({ criteriaId: 'course-binary-search-v1', recipientDisplayName: 'أحمد محمد', preview: true }),
      deps
    );
    assert.equal(noCap.status, 403);

    // 2. Start & submit server-graded Capstone (reject forged score first)
    const startRes = await handleStartAssessment(
      reqWith('POST'),
      JSON.stringify({ blueprintId: 'binary-search-capstone-v1' }),
      deps
    );
    assert.equal(startRes.status, 201);
    assert.equal(startRes.body.attempt.questions.length, 10);
    assert.equal(JSON.stringify(startRes.body).includes('correctIndex'), false, 'Answers must never leak');

    const forgedExam = await handleSubmitAssessment(
      reqWith('POST'),
      JSON.stringify({ attemptId: startRes.body.attempt.id, answers: {}, scorePct: 100 }),
      deps
    );
    assert.equal(forgedExam.status, 400);

    const submitRes = await handleSubmitAssessment(
      reqWith('POST'),
      JSON.stringify({ attemptId: startRes.body.attempt.id, answers: makeCorrectAnswers('binary-search-capstone-v1') }),
      deps
    );
    assert.equal(submitRes.status, 200);
    assert.equal(submitRes.body.result.scorePct, 100);
    assert.equal(submitRes.body.result.passed, true);

    // 3. Issue Development Preview certificate (NOT official!)
    const issued = await handleIssueCertificate(
      reqWith('POST'),
      JSON.stringify({ criteriaId: 'course-binary-search-v1', recipientDisplayName: 'أحمد محمد', preview: true }),
      deps
    );
    assert.equal(issued.status, 201);
    assert.equal(issued.body.isDevelopmentPreview, true);
    const certId = issued.body.certificate.certificateId;
    assert.match(certId, /^SIM-CERT-/);

    // Duplicate issuance blocked with 409
    const dup = await handleIssueCertificate(
      reqWith('POST'),
      JSON.stringify({ criteriaId: 'course-binary-search-v1', recipientDisplayName: 'أحمد محمد', preview: true }),
      deps
    );
    assert.equal(dup.status, 409);

    // 4. Verify public endpoint (no PII leakage)
    const vOk = await handlePublicVerifyCertificate(reqWith('GET'), { id: certId }, deps);
    assert.equal(vOk.status, 200);
    assert.equal(vOk.body.status, 'development_preview');
    assert.equal(vOk.body.signatureValid, true);
    assert.equal(vOk.body.valid, false); // dev preview is NOT an official valid credential
    assert.equal(vOk.body.watermark, DEV_PREVIEW_WATERMARK);
    assert.equal('ownerId' in vOk.body, false);
    assert.equal('email' in vOk.body, false);

    // Unknown ID -> 404
    const vMissing = await handlePublicVerifyCertificate(reqWith('GET'), { id: 'SIM-CERT-NONEXISTENT1' }, deps);
    assert.equal(vMissing.status, 404);
    assert.equal(vMissing.body.status, 'not_found');

    // 5. Render real PDF with Arabic RTL, disclaimers, watermark & QR SVG
    const pdfRes = await handleDownloadCertificatePdf(reqWith('GET'), { id: certId }, deps);
    assert.equal(pdfRes.status, 200);
    assert.equal(pdfRes.headers['Content-Type'], 'application/pdf');
    assert.ok(Buffer.isBuffer(pdfRes.body));
    assert.equal(pdfRes.body.subarray(0, 5).toString('ascii'), '%PDF-');

    const htmlCheck = await renderCertificatePdf(certStore.getById(certId), { verifyUrl: `http://localhost:5173/verify/${certId}` });
    assert.ok(htmlCheck.ok);
    assert.ok(htmlCheck.html.includes(DISCLAIMER_AR));
    assert.ok(htmlCheck.html.includes(DISCLAIMER_EN));
    assert.ok(htmlCheck.html.includes(DEV_PREVIEW_WATERMARK));
    assert.ok(htmlCheck.qrSvg.includes('<svg'));

    // 6. Withdrawn hides public recipient name
    await handleWithdrawCertificate(reqWith('POST'), JSON.stringify({ certificateId: certId, withdrawn: true }), deps);
    const vWithdrawn = await handlePublicVerifyCertificate(reqWith('GET'), { id: certId }, deps);
    assert.equal(vWithdrawn.body.status, 'withdrawn');
    assert.equal('recipientDisplayName' in vWithdrawn.body, false);

    // Restore then Reissue
    await handleWithdrawCertificate(reqWith('POST'), JSON.stringify({ certificateId: certId, withdrawn: false }), deps);
    const reissued = await handleReissueCertificate(
      reqWith('POST'),
      JSON.stringify({ certificateId: certId, recipientDisplayName: 'Ahmed Mohamed' }),
      deps
    );
    assert.equal(reissued.status, 201);
    const newId = reissued.body.certificate.certificateId;
    assert.notEqual(newId, certId);
    assert.equal(reissued.body.certificate.reissuedFromId, certId);

    // Old cert is now revoked
    const vOld = await handlePublicVerifyCertificate(reqWith('GET'), { id: certId }, deps);
    assert.equal(vOld.body.status, 'revoked');

    // Revoke explicitly
    await handleRevokeCertificate(reqWith('POST'), JSON.stringify({ certificateId: newId, reason: 'test_revoke' }), deps);
    const vRev = await handlePublicVerifyCertificate(reqWith('GET'), { id: newId }, deps);
    assert.equal(vRev.body.status, 'revoked');

    // 7. Tampered field fails Ed25519 signature verification
    certStore.tamperFieldForTests(newId, 'recipientDisplayName', 'TAMPERED NAME');
    const vTampered = await handlePublicVerifyCertificate(reqWith('GET'), { id: newId }, deps);
    assert.equal(vTampered.body.status, 'invalid_signature');
    assert.equal(vTampered.body.signatureValid, false);
  });

  it('rejects development signing keys in production and verifies production Ed25519 key rotation', () => {
    const devProvider = new DevelopmentKeyProvider();
    assert.throws(
      () => devProvider.getSigningKey({ isProd: true }),
      /DEV_KEY_FORBIDDEN_IN_PRODUCTION|strictly forbidden/
    );

    const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519', {
      publicKeyEncoding: { type: 'spki', format: 'pem' },
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    });
    const prodProvider = new ProductionKmsKeyProvider({
      CERT_SIGNING_PRIVATE_KEY_PEM: privateKey,
      CERT_SIGNING_PUBLIC_KEY_PEM: publicKey,
      CERT_SIGNING_KEY_ID: 'prod-kms-2026-01',
    });

    const signed = signCertificate(
      {
        certificateId: 'SIM-CERT-PRODTEST01',
        recipientDisplayName: 'Verified Learner',
        titleAr: 'شهادة اختبار',
        titleEn: 'Test Cert',
        category: 'course_completion',
        criteriaId: 'course-binary-search-v1',
        criteriaVersion: 1,
        criteriaHash: 'abc123',
        issuedAt: '2026-12-25T00:00:00.000Z',
        isDevelopmentPreview: false,
      },
      { keyProvider: prodProvider, isProd: true }
    );
    assert.equal(signed.isDevelopmentPreview, false);

    const valid = verifyCertificateSignature(signed, { keyProvider: prodProvider, isProd: true });
    assert.equal(valid.valid, true);

    const tampered = verifyCertificateSignature(
      { ...signed, titleEn: 'Tampered Title' },
      { keyProvider: prodProvider, isProd: true }
    );
    assert.equal(tampered.valid, false);
    assert.equal(tampered.reason, 'SIGNATURE_MISMATCH');
  });
});
