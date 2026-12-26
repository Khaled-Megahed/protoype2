import crypto from 'node:crypto';
import http from 'node:http';
import { selectJudgeRuntime } from './judgeEngine.js';
import { JudgeQueue } from './judgeQueue.js';

const PORT = Number.parseInt(process.env.PORT || '4200', 10);
const SECRET = process.env.JUDGE_SERVICE_SECRET || '';
const MAX_BODY = 80 * 1024;

function secretEqual(a, b) {
  if (!a || !b || typeof a !== 'string' || typeof b !== 'string') return false;
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}

const queue = new JudgeQueue({
  maxQueueDepth: Number.parseInt(process.env.JUDGE_MAX_QUEUE_DEPTH || '20', 10) || 20,
});

if (!SECRET || SECRET.length < 16) {
  console.error('[judge-service] FATAL: JUDGE_SERVICE_SECRET (min 16 chars) is required.');
  process.exit(1);
}

const server = http.createServer((req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');

  if (req.url === '/health' && req.method === 'GET') {
    const rt = selectJudgeRuntime();
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: rt.ok, queueDepth: queue.getDepth(), ...rt }));
    return;
  }

  if (req.url === '/internal/judge' && req.method === 'POST') {
    if (!secretEqual(String(req.headers['x-simular-judge-secret'] || ''), SECRET)) {
      res.statusCode = 401;
      res.end(JSON.stringify({ error: { message: 'Unauthorized judge request.' } }));
      return;
    }

    let raw = '';
    let bytes = 0;
    req.on('data', (chunk) => {
      bytes += Buffer.byteLength(chunk);
      if (bytes > MAX_BODY) {
        res.statusCode = 413;
        res.end(JSON.stringify({ error: { message: 'Payload too large.' } }));
        req.destroy();
        return;
      }
      raw += chunk.toString('utf8');
    });
    req.on('end', async () => {
      let body;
      try {
        body = JSON.parse(raw || '{}');
      } catch {
        res.statusCode = 400;
        res.end(JSON.stringify({ error: { message: 'Invalid JSON.' } }));
        return;
      }
      const queued = await queue.enqueue({
        slug: body.slug,
        sourceCode: body.sourceCode,
        timeLimitMs: body.timeLimitMs,
      });
      if (!queued.ok) {
        res.statusCode = queued.status || 503;
        res.end(JSON.stringify({ error: { code: queued.errorCode, message: queued.message } }));
        return;
      }
      res.statusCode = 200;
      res.end(JSON.stringify(queued.result));
    });
    return;
  }

  res.statusCode = 404;
  res.end(JSON.stringify({ error: { message: 'Not found.' } }));
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[simular-judge-service] listening on :${PORT}`);
});
