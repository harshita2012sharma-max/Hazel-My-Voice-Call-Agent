// Tests for functions/hazel-lib.private.js (Twilio Functions ke pure helpers)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const lib = require('../functions/hazel-lib.private.js');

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
  assert.deepEqual(r.value, { intent: 'list_calls', contact: null, message: null, when: null, phone: null });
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
