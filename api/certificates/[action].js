import { getBffRuntime, readRequestBody, sendBffReply } from '../../server/bffRuntime.js';
import {
  handleDownloadCertificatePdf,
  handleGetCertificatesOverview,
  handleIssueCertificate,
  handlePublicVerifyCertificate,
  handleReissueCertificate,
  handleRevokeCertificate,
  handleWithdrawCertificate,
} from '../../server/certificates/certificateBffCore.js';

export default async function handler(req, res) {
  const bff = getBffRuntime();
  const parsedUrl = new URL(req.url || '/', 'http://127.0.0.1');
  const query = Object.fromEntries(parsedUrl.searchParams.entries());
  const action = String(req.query?.action || parsedUrl.pathname.split('/').pop() || '').trim();

  try {
    if (action === 'overview' && req.method === 'GET') {
      return sendBffReply(res, await handleGetCertificatesOverview(req, { bff }));
    }
    if (action === 'issue' && req.method === 'POST') {
      const rawBody = await readRequestBody(req, 16 * 1024);
      return sendBffReply(res, await handleIssueCertificate(req, rawBody, { bff }));
    }
    if (action === 'revoke' && req.method === 'POST') {
      const rawBody = await readRequestBody(req, 16 * 1024);
      return sendBffReply(res, await handleRevokeCertificate(req, rawBody, { bff }));
    }
    if (action === 'withdraw' && req.method === 'POST') {
      const rawBody = await readRequestBody(req, 16 * 1024);
      return sendBffReply(res, await handleWithdrawCertificate(req, rawBody, { bff }));
    }
    if (action === 'reissue' && req.method === 'POST') {
      const rawBody = await readRequestBody(req, 16 * 1024);
      return sendBffReply(res, await handleReissueCertificate(req, rawBody, { bff }));
    }
    if (action === 'verify' && req.method === 'GET') {
      return sendBffReply(res, await handlePublicVerifyCertificate(req, query, { bff }));
    }
    if (action === 'pdf' && req.method === 'GET') {
      return sendBffReply(res, await handleDownloadCertificatePdf(req, query, { bff }));
    }
    return sendBffReply(res, {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
      body: { error: { message: 'Unknown certificate action or method.' } },
    });
  } catch (err) {
    return sendBffReply(res, {
      status: err?.code === 'PAYLOAD_TOO_LARGE' ? 413 : 500,
      headers: { 'Content-Type': 'application/json' },
      body: { error: { message: 'Certificate API error.' } },
    });
  }
}
