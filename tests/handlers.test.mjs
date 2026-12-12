// Twilio Functions handlers ko nakli (mock) Twilio ke saath chala ke check karo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const libPath = fileURLToPath(new URL('../functions/hazel-lib.private.js', import.meta.url));

class FakeResponse {
  constructor() { this.headers = {}; this.status = 200; this.body = null; }
  appendHeader(k, v) { this.headers[k] = v; }
  setStatusCode(s) { this.status = s; }
  setBody(b) { this.body = b; }
}
globalThis.Twilio = { Response: FakeResponse };
globalThis.Runtime = { getFunctions: () => ({ 'hazel-lib': { path: libPath } }) };

const call = require('../functions/call.js');
const status = require('../functions/status.js');

function ctx(created) {
  return {
    HAZEL_PIN: '4321', ALLOWED_ORIGIN: 'https://me.github.io', TWILIO_FROM_NUMBER: '+15550001111',
    getTwilioClient: () => {
      const calls = (sid) => ({ fetch: async () => ({ status: 'completed', duration: '21', sid }) });
      calls.create = async (opts) => { created.push(opts); if (opts.to === '+910000000000') { const e = new Error('x'); e.code = 21219; throw e; } return { sid: 'CA' + 'a'.repeat(32) }; };
      return { calls };
    },
  };
}
const run = (fn, context, event) => new Promise((resolve) => fn.handler(context, event, (err, res) => resolve(res)));
const req = (pin, method = 'POST') => ({ method, headers: pin ? { 'x-hazel-pin': pin } : {} });

test('OPTIONS preflight → 204 with CORS, no PIN needed', async () => {
  const res = await run(call, ctx([]), { request: req(null, 'OPTIONS') });
  assert.equal(res.status, 204);
  assert.equal(res.headers['Access-Control-Allow-Origin'], 'https://me.github.io');
});

test('wrong PIN → 401, no call placed', async () => {
  const created = [];
  const res = await run(call, ctx(created), { request: req('0000'), to: '+919876543210', message: 'hi' });
  assert.equal(res.status, 401);
  assert.equal(created.length, 0);
});

test('good call → 200 callSid, TwiML has message', async () => {
  const created = [];
  const res = await run(call, ctx(created), { request: req('4321'), to: '+919876543210', message: 'khana bana lena' });
  assert.equal(res.status, 200);
  assert.match(res.body.callSid, /^CA/);
  assert.match(created[0].twiml, /khana bana lena/);
  assert.equal(created[0].from, '+15550001111');
});

test('bad number / empty message → 400', async () => {
  assert.equal((await run(call, ctx([]), { request: req('4321'), to: '98765', message: 'hi' })).status, 400);
  assert.equal((await run(call, ctx([]), { request: req('4321'), to: '+919876543210', message: '  ' })).status, 400);
});

test('Twilio error → 502 with Hinglish reason', async () => {
  const res = await run(call, ctx([]), { request: req('4321'), to: '+910000000000', message: 'hi' });
  assert.equal(res.status, 502);
  assert.match(res.body.message, /verify/);
});

test('status → status + numeric duration', async () => {
  const res = await run(status, ctx([]), { request: req('4321'), callSid: 'CA' + 'b'.repeat(32) });
  assert.deepEqual(res.body, { status: 'completed', duration: 21 });
});
