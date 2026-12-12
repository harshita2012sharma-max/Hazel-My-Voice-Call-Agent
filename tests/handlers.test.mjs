// Vercel API handlers ko nakli (mock) request/response + nakli fetch ke saath chala ke check karo.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import call from '../api/call.js';
import status from '../api/status.js';

const fakeRes = () => {
  const r = { code: 200, body: null };
  r.status = (c) => { r.code = c; return r; };
  r.json = (b) => { r.body = b; return r; };
  return r;
};
const req = (pin, body, method = 'POST') => ({ method, headers: pin ? { 'x-hazel-pin': pin } : {}, body });
let calls;
beforeEach(() => {
  Object.assign(process.env, { HAZEL_PIN: '4321', TWILIO_ACCOUNT_SID: 'AC1', TWILIO_AUTH_TOKEN: 'tok', TWILIO_FROM_NUMBER: '+15550001111' });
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
  assert.match(form.get('Twiml'), /khana bana lena/);
  assert.match(form.get('Twiml'), /Namaste/);
  assert.equal(form.get('From'), '+15550001111');
});

test('lang=en → English greeting', async () => {
  const res = fakeRes(); await call(req('4321', { to: '+919876543210', message: 'I am late', lang: 'en' }), res);
  assert.match(new URLSearchParams(calls[0].opts.body).get('Twiml'), /Hello! I am Hazel/);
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
