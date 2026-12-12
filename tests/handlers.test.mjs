// Vercel API handlers ko nakli (mock) request/response + nakli fetch ke saath chala ke check karo.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import call from '../api/call.js';
import status from '../api/status.js';
import twiml from '../api/twiml.js';

const fakeRes = () => {
  const r = { code: 200, body: null };
  r.status = (c) => { r.code = c; return r; };
  r.json = (b) => { r.body = b; return r; };
  return r;
};
const req = (pin, body, method = 'POST') => ({ method, headers: { host: 'hazel.test', ...(pin ? { 'x-hazel-pin': pin } : {}) }, body });
const textRes = () => { const r = fakeRes(); r.headers = {}; r.setHeader = (k, v) => { r.headers[k] = v; }; r.send = (b) => { r.body = b; return r; }; return r; };
const scriptFor = async (callBody) => {
  const q = Object.fromEntries(new URL(new URLSearchParams(callBody).get('Url')).searchParams);
  const r = textRes(); await twiml({ method: 'POST', query: q, headers: {} }, r); return r;
};
let calls;
beforeEach(() => {
  Object.assign(process.env, { HAZEL_PIN: '4321', TWILIO_ACCOUNT_SID: 'AC1', TWILIO_AUTH_TOKEN: 'tok', TWILIO_FROM_NUMBER: '+15550001111' });
  delete process.env.TWILIO_API_KEY; delete process.env.TWILIO_API_SECRET; delete process.env.HAZEL_SIGNING_SECRET;
  calls = [];
  globalThis.fetch = async (url, opts = {}) => {
    calls.push({ url, opts });
    const form = new URLSearchParams(opts.body || '');
    if (form.get('To') === '+910000000000') return { ok: false, status: 400, text: async () => JSON.stringify({ code: 21219, message: 'not verified' }) };
    if (opts.method === 'POST') return { ok: true, json: async () => ({ sid: 'CA' + 'a'.repeat(32) }) };
    return { ok: true, json: async () => ({ status: 'completed', duration: '21' }) };
  };
});

test('GET → 405', async () => {
  const res = fakeRes(); await call(req('4321', {}, 'GET'), res);
  assert.equal(res.code, 405);
});

test('wrong PIN → 401, no Twilio call', async () => {
  const res = fakeRes(); await call(req('0000', { to: '+919876543210', message: 'hi' }), res);
  assert.equal(res.code, 401);
  assert.equal(calls.length, 0);
});

test('good call → 200 callSid, TwiML has message, Hinglish default', async () => {
  const res = fakeRes(); await call(req('4321', { to: '+919876543210', message: 'khana bana lena' }), res);
  assert.equal(res.code, 200);
  assert.match(res.body.callSid, /^CA/);
  const form = new URLSearchParams(calls[0].opts.body);
  assert.match(form.get('Url'), /^https:\/\/hazel\.test\/api\/twiml\?/);
  assert.equal(form.get('Twiml'), null);
  assert.equal(form.get('From'), '+15550001111');
  const script = await scriptFor(calls[0].opts.body);
  assert.equal(script.code, 200);
  assert.match(script.body, /khana bana lena/);
  assert.match(script.body, /Namaste/);
});

test('lang=en → English greeting', async () => {
  const res = fakeRes(); await call(req('4321', { to: '+919876543210', message: 'I am late', lang: 'en' }), res);
  assert.match((await scriptFor(calls[0].opts.body)).body, /Hello! I am Hazel/);
});

test('bad number / empty message → 400', async () => {
  const a = fakeRes(); await call(req('4321', { to: '98765', message: 'hi' }), a);
  const b = fakeRes(); await call(req('4321', { to: '+919876543210', message: '  ' }), b);
  assert.equal(a.code, 400); assert.equal(b.code, 400);
});

test('Twilio error → 502 with plain reason', async () => {
  const res = fakeRes(); await call(req('4321', { to: '+910000000000', message: 'hi' }), res);
  assert.equal(res.code, 502);
  assert.match(res.body.message, /verify/);
});

test('status → status + numeric duration', async () => {
  const res = fakeRes(); await status(req('4321', { callSid: 'CA' + 'b'.repeat(32) }), res);
  assert.deepEqual(res.body, { status: 'completed', duration: 21 });
});

test('twiml: bad signature → 403', async () => {
  const r = textRes(); await twiml({ method: 'POST', query: { m: 'hi', lang: 'hi', exp: '9999999999', sig: 'nope' }, headers: {} }, r);
  assert.equal(r.code, 403);
});
