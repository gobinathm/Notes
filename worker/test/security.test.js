import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { AIBudget } from '../src/index.js';

const origin = 'https://notes.gobinath.com';
const valid = { mode: 'qa', pageContent: 'Study notes', question: 'What is this?', turnstileToken: 'test-token' };
let ip = 1;
function request(body = valid, options = {}) {
  return new Request('https://worker.example', {
    method: 'POST',
    headers: { Origin: origin, 'Content-Type': 'application/json', 'CF-Connecting-IP': `192.0.2.${ip++}`, ...options.headers },
    body: JSON.stringify(body), ...options,
  });
}
const env = {
  ENVIRONMENT: 'production', GEMINI_API_KEY: 'test-only', TURNSTILE_SECRET_KEY: 'test-only',
  AI_BUDGET: { idFromName: name => name, get: () => ({ fetch: async () => new Response(null, { status: 204 }) }) },
};
const verified = { success: true, hostname: 'notes.gobinath.com', action: 'study-assistant' };


test('rejects lookalike origins and preflights before upstream processing', async () => {
  for (const o of [origin + '.evil.example', origin + ':8443', 'null', '']) {
    for (const method of ['POST', 'OPTIONS']) {
      const req = new Request('https://worker.example', { method, headers: { Origin: o } });
      const res = await worker.fetch(req, env);
      assert.equal(res.status, 403);
      assert.equal(res.headers.get('access-control-allow-origin'), null);
      assert.equal(res.headers.get('vary'), 'Origin');
    }
  }
});

test('allows exact production preflight, excludes development origins in production', async () => {
  const res = await worker.fetch(new Request('https://worker.example', { method: 'OPTIONS', headers: { Origin: origin } }), env);
  assert.equal(res.status, 204);
  assert.equal(res.headers.get('access-control-allow-origin'), origin);
  assert.equal((await worker.fetch(request(valid, { headers: { Origin: 'http://localhost:5173' } }), env)).status, 403);
});

test('rejects null, arrays, scalar JSON and malformed JSON without throwing', async () => {
  for (const value of [null, [], 'string', 1, false]) {
    assert.equal((await worker.fetch(request(value), env)).status, 400);
  }
  assert.equal((await worker.fetch(request(valid, { body: '{' }), env)).status, 400);
});

test('requires JSON and limits actual bytes independently of Content-Length', async () => {
  const wrong = request(valid, { headers: { Origin: origin, 'Content-Type': 'text/plain' } });
  assert.equal((await worker.fetch(wrong, env)).status, 415);
  const huge = request({ ...valid, extra: 'x'.repeat(256 * 1024) });
  assert.equal((await worker.fetch(huge, env)).status, 413);
  const bytes = new TextEncoder().encode(JSON.stringify({ ...valid, extra: 'x'.repeat(256 * 1024) }));
  const stream = new ReadableStream({ start(controller) { controller.enqueue(bytes); controller.close(); } });
  const streamed = request(valid, { body: stream, duplex: 'half' });
  assert.equal((await worker.fetch(streamed, env)).status, 413);
});

test('valid input still reaches Gemini and returns the expected answer', async (t) => {
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (url.includes('siteverify')) return Response.json(verified);
    calls++;
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'An explanation.' }] } }] }));
  });
  const res = await worker.fetch(request(), env);
  assert.equal(res.status, 200);
  assert.equal(calls, 1);
  assert.deepEqual(await res.json(), { answer: 'An explanation.', mode: 'qa' });
});


test('fails closed without a configured secret or budget', async () => {
  for (const missing of ['TURNSTILE_SECRET_KEY', 'AI_BUDGET', 'GEMINI_API_KEY']) {
    assert.equal((await worker.fetch(request(), { ...env, [missing]: undefined })).status, 503);
  }
});

test('invalid, replayed, wrong-host and wrong-action challenges never reach Gemini', async (t) => {
  for (const result of [{ success: false, 'error-codes': ['timeout-or-duplicate'] },
    { ...verified, hostname: 'evil.example' }, { ...verified, action: 'other' }]) {
    let calls = 0;
    t.mock.method(globalThis, 'fetch', async url => {
      assert.ok(url.includes('siteverify'));
      calls++;
      return Response.json(result);
    });
    assert.equal((await worker.fetch(request(), env)).status, 403);
    assert.equal(calls, 1);
    t.mock.restoreAll();
  }
  assert.equal((await worker.fetch(request({ ...valid, turnstileToken: '' }), env)).status, 400);
});

test('verification outages and exhausted shared budgets fail closed', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => { throw new Error('Unavailable'); });
  assert.equal((await worker.fetch(request(), env)).status, 503);
  t.mock.restoreAll();
  t.mock.method(globalThis, 'fetch', async url => {
    assert.ok(url.includes('siteverify'));
    return Response.json(verified);
  });
  for (const status of [429, 503]) {
    const limited = { ...env, AI_BUDGET: { idFromName: n => n, get: () => ({ fetch: async () => new Response(null, { status }) }) } };
    assert.equal((await worker.fetch(request(), limited)).status, status);
  }
});

test('global daily budget persists across instances and resets on a new UTC date', async () => {
  const records = new Map();
  const tx = { get: async k => records.get(k), put: async (k, v) => records.set(k, v) };
  const state = { storage: { transaction: fn => fn(tx) } };
  const first = new AIBudget(state, { AI_DAILY_LIMIT: '2' });
  assert.equal((await first.fetch()).status, 204);
  assert.equal((await new AIBudget(state, { AI_DAILY_LIMIT: '2' }).fetch()).status, 204);
  assert.equal((await first.fetch()).status, 429);
  records.set('daily', { day: '2000-01-01', count: 999 });
  assert.equal((await first.fetch()).status, 204);
  assert.deepEqual(Object.keys(records.get('daily')).sort(), ['count', 'day']);
  assert.equal((await new AIBudget(state, { AI_DAILY_LIMIT: 'invalid' }).fetch()).status, 503);
});


test('page content limit counts UTF-8 bytes rather than only characters', async () => {
  const res = await worker.fetch(request({ ...valid, pageContent: '漢'.repeat(18000) }), env);
  assert.equal(res.status, 400);
});
