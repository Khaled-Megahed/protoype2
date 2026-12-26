import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, it } from 'node:test';
import {
  clearModelCooldowns,
  handleGeminiGenerate,
  handleGeminiStatus,
  MAX_BODY_BYTES,
  OVERLOAD_COOLDOWN_MS,
  resolveServerGeminiKey,
} from '../server/geminiProxyCore.js';

describe('geminiProxyCore security & failover', () => {
  beforeEach(() => {
    clearModelCooldowns();
  });

  it('reports configured status accurately from key resolver', () => {
    assert.deepEqual(handleGeminiStatus({ keyResolver: () => '' }), {
      status: 200,
      body: { configured: false },
    });
    assert.deepEqual(handleGeminiStatus({ keyResolver: () => 'test-server-key' }), {
      status: 200,
      body: { configured: true },
    });
  });

  it('rejects legacy VITE_GEMINI_API_KEY when allowLegacyViteKey is false', () => {
    const key = resolveServerGeminiKey({
      cwd: 'nonexistent-dir-xyz',
      env: { VITE_GEMINI_API_KEY: 'should-not-be-used' },
      allowLegacyViteKey: false,
    });
    assert.equal(key, '');

    const serverKey = resolveServerGeminiKey({
      cwd: 'nonexistent-dir-xyz',
      env: { GEMINI_API_KEY: 'server-only-key', VITE_GEMINI_API_KEY: 'legacy-key' },
      allowLegacyViteKey: false,
    });
    assert.equal(serverKey, 'server-only-key');
  });

  it('rejects unsupported models, malformed JSON, invalid payload, oversized bodies, and missing keys', async () => {
    const badJson = await handleGeminiGenerate({
      rawBody: '{bad-json',
      keyResolver: () => 'k',
    });
    assert.equal(badJson.status, 400);

    const badModel = await handleGeminiGenerate({
      rawBody: JSON.stringify({ model: 'evil-model', payload: { contents: [] } }),
      keyResolver: () => 'k',
    });
    assert.equal(badModel.status, 400);

    const badPayload = await handleGeminiGenerate({
      rawBody: JSON.stringify({ model: 'gemini-3.5-flash-lite', payload: {} }),
      keyResolver: () => 'k',
    });
    assert.equal(badPayload.status, 400);

    const tooBig = await handleGeminiGenerate({
      rawBody: 'x'.repeat(MAX_BODY_BYTES + 10),
      keyResolver: () => 'k',
    });
    assert.equal(tooBig.status, 413);

    const missingKey = await handleGeminiGenerate({
      rawBody: JSON.stringify({
        models: ['gemini-3.5-flash-lite'],
        payload: { contents: [{ role: 'user', parts: [{ text: 'hi' }] }] },
      }),
      keyResolver: () => '',
    });
    assert.equal(missingKey.status, 401);
  });

  it('sends API key via x-goog-api-key header (never URL query param)', async () => {
    let seenUrl = '';
    let seenHeader = '';
    const fakeFetch = async (url, init) => {
      seenUrl = url;
      seenHeader = init.headers['x-goog-api-key'];
      return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'OK' }] } }] }), {
        status: 200,
      });
    };

    const res = await handleGeminiGenerate({
      rawBody: JSON.stringify({
        models: ['gemini-3.5-flash-lite'],
        payload: { contents: [{ role: 'user', parts: [{ text: 'hi' }] }] },
      }),
      fetchImpl: fakeFetch,
      keyResolver: () => 'secret-header-only',
    });

    assert.equal(res.status, 200);
    assert.equal(seenHeader, 'secret-header-only');
    assert.equal(seenUrl.includes('key='), false);
    assert.equal(seenUrl.includes('secret-header-only'), false);
    assert.deepEqual(res.body._simoMeta, { model: 'gemini-3.5-flash-lite', fallbackFrom: [] });
  });

  it('fails over on HTTP 503 and puts overloaded model on cooldown', async () => {
    const calledModels = [];
    let now = 1_000_000;
    const fakeFetch = async (url) => {
      const m = url.match(/\/models\/([^:]+):generateContent/);
      const model = decodeURIComponent(m[1]);
      calledModels.push(model);
      if (model === 'gemini-3.5-flash') {
        return new Response(JSON.stringify({ error: { message: 'High demand' } }), { status: 503 });
      }
      return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'fallback ok' }] } }] }), {
        status: 200,
      });
    };

    const body = JSON.stringify({
      models: ['gemini-3.5-flash', 'gemini-3.5-flash-lite'],
      payload: { contents: [{ role: 'user', parts: [{ text: 'hi' }] }] },
    });

    const first = await handleGeminiGenerate({
      rawBody: body,
      fetchImpl: fakeFetch,
      keyResolver: () => 'k',
      nowFn: () => now,
    });
    assert.equal(first.status, 200);
    assert.deepEqual(first.body._simoMeta, {
      model: 'gemini-3.5-flash-lite',
      fallbackFrom: ['gemini-3.5-flash'],
    });
    assert.deepEqual(calledModels, ['gemini-3.5-flash', 'gemini-3.5-flash-lite']);

    // Within cooldown window, healthy model should be tried FIRST
    calledModels.length = 0;
    now += 10_000;
    const second = await handleGeminiGenerate({
      rawBody: body,
      fetchImpl: fakeFetch,
      keyResolver: () => 'k',
      nowFn: () => now,
    });
    assert.equal(second.status, 200);
    assert.deepEqual(calledModels, ['gemini-3.5-flash-lite']);

    // After cooldown expires, primary model is eligible again
    calledModels.length = 0;
    now += OVERLOAD_COOLDOWN_MS + 1000;
    await handleGeminiGenerate({
      rawBody: body,
      fetchImpl: fakeFetch,
      keyResolver: () => 'k',
      nowFn: () => now,
    });
    assert.deepEqual(calledModels, ['gemini-3.5-flash', 'gemini-3.5-flash-lite']);
  });

  it('stops immediately on HTTP 401 without hammering fallback models', async () => {
    const calledModels = [];
    const fakeFetch = async (url) => {
      calledModels.push(url);
      return new Response(JSON.stringify({ error: { message: 'Invalid API key' } }), { status: 401 });
    };

    const res = await handleGeminiGenerate({
      rawBody: JSON.stringify({
        models: ['gemini-3.5-flash', 'gemini-3.5-flash-lite'],
        payload: { contents: [{ role: 'user', parts: [{ text: 'hi' }] }] },
      }),
      fetchImpl: fakeFetch,
      keyResolver: () => 'bad-key',
    });

    assert.equal(res.status, 401);
    assert.equal(calledModels.length, 1);
  });

  it('client geminiClient.js contains no VITE_GEMINI_API_KEY or import.meta.env key reads', () => {
    const clientPath = path.resolve(process.cwd(), 'src/engine/geminiClient.js');
    const src = fs.readFileSync(clientPath, 'utf8');
    assert.equal(src.includes('VITE_GEMINI_API_KEY'), false);
    assert.equal(/import\.meta\.env/.test(src), false);
    assert.equal(/\?key=/.test(src), false);
  });
});
