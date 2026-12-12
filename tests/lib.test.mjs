// Tests for lib/hazel.js (server helpers)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as lib from '../lib/hazel.js';

test('checkPin: sahi PIN pass, galat/missing/empty-env fail', () => {
  assert.equal(lib.checkPin({ 'x-hazel-pin': '4321' }, '4321'), true);
  assert.equal(lib.checkPin({ 'X-Hazel-Pin': '4321' }, '4321'), true);
  assert.equal(lib.checkPin({ 'x-hazel-pin': '1111' }, '4321'), false);
  assert.equal(lib.checkPin({}, '4321'), false);
  assert.equal(lib.checkPin({ 'x-hazel-pin': '' }, ''), false);
  assert.equal(lib.checkPin(undefined, '4321'), false);
});

test('escapeXml', () => {
  assert.equal(lib.escapeXml(`a&b<c>"d'`), 'a&amp;b&lt;c&gt;&quot;d&apos;');
});

test('buildCallTwiml: greeting, message twice, bye, escaped', () => {
  const xml = lib.buildCallTwiml('khana & chai bana lena', { owner: 'Harshita', voice: 'Polly.Kajal-Neural' });
  assert.match(xml, /^<\?xml/);
  assert.match(xml, /Namaste! Main Hazel hoon, Harshita ki AI assistant\. Harshita ne aapko ye message diya hai: khana &amp; chai bana lena\./);
  assert.match(xml, /Main dobara bolti hoon: khana &amp; chai bana lena\./);
  assert.match(xml, /Dhanyavaad! Aapka din accha ho\. Bye bye!/);
  assert.match(xml, /voice="Polly\.Kajal-Neural"/);
  assert.match(xml, /language="hi-IN"/);
  assert.match(xml, /<Pause length="1"\/>/);
  assert.equal(xml.match(/khana &amp; chai/g).length, 2);
});

test('validateParsed: good object', () => {
  const r = lib.validateParsed({ intent: 'schedule_call', contact: 'Mummy', message: 'khana bana lena',
    when: '2026-12-12T18:00:00+05:30', phone: null });
  assert.equal(r.ok, true);
  assert.equal(r.value.contact, 'Mummy');
});

test('validateParsed: rejects bad intent, long message, when without offset', () => {
  assert.equal(lib.validateParsed({ intent: 'dance' }).ok, false);
  assert.equal(lib.validateParsed({ intent: 'call_now', message: 'x'.repeat(301) }).ok, false);
  assert.equal(lib.validateParsed({ intent: 'schedule_call', when: '2026-12-12T18:00:00' }).ok, false);
  assert.equal(lib.validateParsed(null).ok, false);
});

test('validateParsed: missing optional fields become null', () => {
  const r = lib.validateParsed({ intent: 'list_calls' });
  assert.deepEqual(r.value, { intent: 'list_calls', contact: null, message: null, when: null, phone: null, lang: 'hi' });
});

test('buildParsePrompt: includes transcript, time, contacts and rules', () => {
  const p = lib.buildParsePrompt({ transcript: 'mummy ko 6 baje call karna', nowIso: '2026-12-12T19:00:00+05:30',
    contactNames: ['Mummy', 'Papa'] });
  assert.match(p, /mummy ko 6 baje call karna/);
  assert.match(p, /2026-12-12T19:00:00\+05:30/);
  assert.match(p, /Mummy, Papa/);
  assert.match(p, /shaam/);
  assert.ok((p.match(/Input:/g) || []).length >= 20, 'needs >= 20 few-shot examples');
});

test('explainTwilioError: known + default', () => {
  assert.match(lib.explainTwilioError(21219), /verify/i);
  assert.match(lib.explainTwilioError(21215), /India/);
  assert.match(lib.explainTwilioError(21211), /number/i);
  assert.match(lib.explainTwilioError(99999), /99999/);
});

test('buildCallTwiml: English when lang=en', () => {
  const xml = lib.buildCallTwiml('I will be late', { owner: 'Harshita', voice: 'Polly.Kajal-Neural', lang: 'en' });
  assert.match(xml, /Hello! I am Hazel, Harshita's AI assistant\. Harshita has a message for you: I will be late\./);
  assert.match(xml, /language="en-IN"/);
  assert.doesNotMatch(xml, /Namaste/);
});

test('validateParsed: lang en kept, anything else → hi', () => {
  assert.equal(lib.validateParsed({ intent: 'bye', lang: 'en' }).value.lang, 'en');
  assert.equal(lib.validateParsed({ intent: 'bye', lang: 'fr' }).value.lang, 'hi');
});

test('buildParsePrompt: has English examples + lang rule', () => {
  const p = lib.buildParsePrompt({ transcript: 'x', nowIso: '2026-12-12T15:00:00+05:30', contactNames: [] });
  assert.match(p, /Call Mom at 6 pm/);
  assert.match(p, /"lang": "en" if she spoke in English/);
});

test('twilioCreateCall: posts form with basic auth, returns sid', async () => {
  let seen;
  const fetchImpl = async (url, opts) => { seen = { url, opts }; return { ok: true, json: async () => ({ sid: 'CA123' }) }; };
  const sid = await lib.twilioCreateCall({ sid: 'AC1', token: 'tok', from: '+1555', to: '+919876543210', url: 'https://x/api/twiml?a=1', fetchImpl });
  assert.equal(sid, 'CA123');
  assert.equal(seen.url, 'https://api.twilio.com/2010-04-01/Accounts/AC1/Calls.json');
  assert.equal(seen.opts.headers.Authorization, 'Basic ' + Buffer.from('AC1:tok').toString('base64'));
  const form = new URLSearchParams(seen.opts.body);
  assert.equal(form.get('To'), '+919876543210');
  assert.equal(form.get('Url'), 'https://x/api/twiml?a=1');
  assert.equal(form.get('Twiml'), null);
});

test('twilioCreateCall: error carries Twilio code', async () => {
  const fetchImpl = async () => ({ ok: false, status: 400, text: async () => JSON.stringify({ code: 21219, message: 'unverified' }) });
  await assert.rejects(lib.twilioCreateCall({ sid: 'A', token: 't', from: 'f', to: 't', url: 'x', fetchImpl }), (e) => e.code === 21219);
});

test('twilioFetchCall: status + numeric duration', async () => {
  const fetchImpl = async () => ({ ok: true, json: async () => ({ status: 'completed', duration: '21' }) });
  assert.deepEqual(await lib.twilioFetchCall({ sid: 'A', token: 't', callSid: 'CA1', fetchImpl }), { status: 'completed', duration: 21 });
});

test('twilioCreds: API key preferred, else account SID + auth token', () => {
  assert.deepEqual(lib.twilioCreds({ TWILIO_ACCOUNT_SID: 'AC1', TWILIO_API_KEY: 'SK1', TWILIO_API_SECRET: 's', TWILIO_AUTH_TOKEN: 't' }),
    { sid: 'AC1', user: 'SK1', token: 's' });
  assert.deepEqual(lib.twilioCreds({ TWILIO_ACCOUNT_SID: 'AC1', TWILIO_AUTH_TOKEN: 't' }), { sid: 'AC1', user: 'AC1', token: 't' });
});

test('twilioCreateCall: API key user in auth, account SID in URL', async () => {
  let seen;
  const fetchImpl = async (url, opts) => { seen = { url, opts }; return { ok: true, json: async () => ({ sid: 'CA9' }) }; };
  await lib.twilioCreateCall({ sid: 'AC1', user: 'SK1', token: 'sec', from: 'f', to: 't', url: 'x', fetchImpl });
  assert.match(seen.url, /Accounts\/AC1\/Calls\.json$/);
  assert.equal(seen.opts.headers.Authorization, 'Basic ' + Buffer.from('SK1:sec').toString('base64'));
});

test('twilioCreateCall: non-JSON error keeps raw text', async () => {
  const fetchImpl = async () => ({ ok: false, status: 400, text: async () => 'Bad things' });
  await assert.rejects(lib.twilioCreateCall({ sid: 'A', token: 't', from: 'f', to: 't', url: 'x', fetchImpl }),
    (e) => e.code === 400 && /Bad things/.test(e.message));
});

test('buildTwimlUrl + readTwimlQuery: round trip, tamper, expiry', () => {
  const now = 1_800_000_000_000;
  const url = lib.buildTwimlUrl('https://h', { message: 'khana & paani', lang: 'en', secret: 's3', now });
  const q = Object.fromEntries(new URL(url).searchParams);
  assert.deepEqual(lib.readTwimlQuery(q, { secret: 's3', now }), { message: 'khana & paani', lang: 'en' });
  assert.equal(lib.readTwimlQuery({ ...q, m: 'hacked' }, { secret: 's3', now }), null);
  assert.equal(lib.readTwimlQuery(q, { secret: 'other', now }), null);
  assert.equal(lib.readTwimlQuery(q, { secret: 's3', now: now + 25 * 3600 * 1000 }), null);
  assert.equal(lib.readTwimlQuery({}, { secret: 's3', now }), null);
});
