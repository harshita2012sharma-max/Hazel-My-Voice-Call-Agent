// Tests: contacts.js, confirm.js, timefmt.js, scheduler.js, lines.js (app ka "dimaag")
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizePhone, matchContacts, upsertContact } from '../web/js/contacts.js';
import { classifyYesNo } from '../web/js/confirm.js';
import { describeWhen, nowIstIso } from '../web/js/timefmt.js';
import { newCall, dueCalls, missedCalls, outcomeFromStatus, applyOutcome, findDuplicate, upcoming, updateCall } from '../web/js/scheduler.js';
import { L } from '../web/js/lines.js';

const IST = (s) => new Date(`${s}+05:30`);

// ---------- contacts ----------
test('normalizePhone: Indian formats → +91XXXXXXXXXX (Review Focus 3)', () => {
  assert.equal(normalizePhone('9876543210'), '+919876543210');
  assert.equal(normalizePhone('098765 43210'), '+919876543210');
  assert.equal(normalizePhone('+91-98765-43210'), '+919876543210');
  assert.equal(normalizePhone('91 98765 43210'), '+919876543210');
  assert.equal(normalizePhone('+1 415 555 0000'), '+14155550000');
  assert.equal(normalizePhone('12345'), null);
  assert.equal(normalizePhone(''), null);
  assert.equal(normalizePhone(null), null);
});

const CONTACTS = [
  { name: 'Mummy', aliases: ['Maa', 'Mom', 'मम्मी'], phone: '+919000000001' },
  { name: 'Papa', aliases: ['पापा'], phone: '+919000000002' },
  { name: 'Rahul Sharma', aliases: [], phone: '+919000000003' },
  { name: 'Rahul Verma', aliases: [], phone: '+919000000004' },
];

test('matchContacts: exact name / alias, case-insensitive', () => {
  assert.deepEqual(matchContacts('mummy', CONTACTS).map((c) => c.name), ['Mummy']);
  assert.deepEqual(matchContacts('MAA', CONTACTS).map((c) => c.name), ['Mummy']);
});

test('matchContacts: Devanagari alias (Review Focus 1)', () => {
  assert.deepEqual(matchContacts('मम्मी', CONTACTS).map((c) => c.name), ['Mummy']);
});

test('matchContacts: 2 matches → both, none → []', () => {
  assert.deepEqual(matchContacts('Rahul', CONTACTS).map((c) => c.name), ['Rahul Sharma', 'Rahul Verma']);
  assert.deepEqual(matchContacts('Bhaiya', CONTACTS), []);
  assert.deepEqual(matchContacts('', CONTACTS), []);
});

test('upsertContact: adds new, updates existing by name', () => {
  const a = upsertContact(CONTACTS, { name: 'Didi', aliases: [], phone: '+919000000009' });
  assert.equal(a.length, 5);
  const b = upsertContact(CONTACTS, { name: 'mummy', phone: '+919111111111' });
  assert.equal(b.length, 4);
  assert.equal(b.find((c) => c.name === 'Mummy').phone, '+919111111111');
  assert.deepEqual(b.find((c) => c.name === 'Mummy').aliases, ['Maa', 'Mom', 'मम्मी']);
  assert.equal(CONTACTS[0].phone, '+919000000001', 'original not mutated');
});

// ---------- confirm ----------
test('classifyYesNo: yes', () => {
  for (const t of ['haan', 'Haan ji', 'ha', 'yes', 'theek hai', 'sahi hai', 'ok kar do', 'हाँ', 'bilkul']) {
    assert.equal(classifyYesNo(t), 'yes', t);
  }
});
test('classifyYesNo: no', () => {
  for (const t of ['nahi', 'Nahin', 'no', 'galat hai', 'mat karo', 'cancel', 'नहीं']) {
    assert.equal(classifyYesNo(t), 'no', t);
  }
});
test('classifyYesNo: mixed / unrelated → unclear (Review Focus 5)', () => {
  for (const t of ['haan nahi', 'nahi sahi hai', 'pata nahi haan', 'kya?', '', null]) {
    assert.equal(classifyYesNo(t), 'unclear', String(t));
  }
});

// ---------- timefmt ----------
test('describeWhen: aaj / kal / parso + parts of day', () => {
  const now = IST('2026-12-12T15:00:00');
  assert.equal(describeWhen(IST('2026-12-12T15:00:30'), now), 'abhi');
  assert.equal(describeWhen(IST('2026-12-12T18:00:00'), now), 'aaj shaam 6 baje');
  assert.equal(describeWhen(IST('2026-12-13T09:30:00'), now), 'kal subah 9:30 baje');
  assert.equal(describeWhen(IST('2026-12-14T14:00:00'), now), 'parso dopahar 2 baje');
  assert.equal(describeWhen(IST('2026-12-12T21:00:00'), now), 'aaj raat 9 baje');
  assert.equal(describeWhen(IST('2026-12-13T00:00:00'), now), 'kal raat 12 baje');
  assert.equal(describeWhen(IST('2026-12-16T10:05:00'), now), '16 Dec ko subah 10:05 baje');
});
test('describeWhen: "6 baje" said at 7pm → kal subah (Review Focus 2)', () => {
  assert.equal(describeWhen(IST('2026-12-13T06:00:00'), IST('2026-12-12T19:00:00')), 'kal subah 6 baje');
});
test('nowIstIso formats with +05:30', () => {
  assert.equal(nowIstIso(new Date('2026-12-12T09:30:05Z')), '2026-12-12T15:00:05+05:30');
});

// ---------- scheduler ----------
const NOW = IST('2026-12-12T18:00:00');
const mk = (over) => ({ ...newCall({ contact: CONTACTS[0], message: 'khana', when: '2026-12-12T18:00:00+05:30' }), ...over });

test('newCall shape', () => {
  const c = newCall({ contact: CONTACTS[0], message: 'khana', when: '2026-12-12T18:00:00+05:30' });
  assert.equal(c.contactName, 'Mummy');
  assert.equal(c.phone, '+919000000001');
  assert.equal(c.status, 'pending');
  assert.equal(c.retryDone, false);
  assert.equal(c.callSid, null);
  assert.ok(c.id);
});

test('dueCalls: pending & time reached & ≤ 2 min late; ignores calling (Review Focus 4)', () => {
  const calls = [
    mk({ id: 'a', when: '2026-12-12T17:59:00+05:30' }),
    mk({ id: 'b', when: '2026-12-12T18:01:00+05:30' }),
    mk({ id: 'c', when: '2026-12-12T17:50:00+05:30' }),
    mk({ id: 'd', when: '2026-12-12T17:59:30+05:30', status: 'calling', callSid: 'CA1' }),
    mk({ id: 'e', when: '2026-12-12T17:58:30+05:30' }),
  ];
  assert.deepEqual(dueCalls(calls, NOW).map((c) => c.id), ['e', 'a']);
  assert.deepEqual(missedCalls(calls, NOW).map((c) => c.id), ['c']);
});

test('outcomeFromStatus', () => {
  assert.equal(outcomeFromStatus({ status: 'completed', duration: 20 }), 'delivered');
  assert.equal(outcomeFromStatus({ status: 'completed', duration: 15 }), 'delivered');
  assert.equal(outcomeFromStatus({ status: 'completed', duration: 8 }), 'no_answer');
  assert.equal(outcomeFromStatus({ status: 'no-answer', duration: 0 }), 'no_answer');
  assert.equal(outcomeFromStatus({ status: 'busy', duration: 0 }), 'no_answer');
  assert.equal(outcomeFromStatus({ status: 'failed', duration: 0 }), 'failed');
  assert.equal(outcomeFromStatus({ status: 'canceled', duration: 0 }), 'failed');
  assert.equal(outcomeFromStatus({ status: 'ringing', duration: 0 }), null);
  assert.equal(outcomeFromStatus({ status: 'in-progress', duration: 3 }), null);
});

test('applyOutcome: no_answer adds one retry after 10 min, only once', () => {
  const first = applyOutcome([mk({ id: 'a', status: 'calling' })], 'a', 'no_answer', NOW);
  assert.equal(first.length, 2);
  assert.equal(first[0].status, 'no_answer');
  assert.equal(first[1].status, 'pending');
  assert.equal(first[1].retryDone, true);
  assert.equal(new Date(first[1].when).getTime(), NOW.getTime() + 10 * 60 * 1000);
  const second = applyOutcome(first, first[1].id, 'no_answer', NOW);
  assert.equal(second.length, 2, 'no second retry');
  const ok = applyOutcome([mk({ id: 'a' })], 'a', 'delivered', NOW);
  assert.equal(ok.length, 1);
  assert.equal(ok[0].status, 'delivered');
});

test('findDuplicate: same contact within 15 min', () => {
  const calls = [mk({ id: 'a' })];
  assert.equal(findDuplicate(calls, 'mummy', '2026-12-12T18:10:00+05:30').id, 'a');
  assert.equal(findDuplicate(calls, 'Mummy', '2026-12-12T18:30:00+05:30'), null);
  assert.equal(findDuplicate(calls, 'Papa', '2026-12-12T18:00:00+05:30'), null);
});

test('upcoming: pending + calling sorted; updateCall patches', () => {
  const calls = [mk({ id: 'b', when: '2026-12-12T20:00:00+05:30' }), mk({ id: 'a', when: '2026-12-12T19:00:00+05:30' }),
    mk({ id: 'x', status: 'delivered' })];
  assert.deepEqual(upcoming(calls, NOW).map((c) => c.id), ['a', 'b']);
  assert.equal(updateCall(calls, 'a', { status: 'cancelled' }).find((c) => c.id === 'a').status, 'cancelled');
});

// ---------- lines ----------
test('lines: every line is a non-empty string', () => {
  const sample = { confirm: ['Mummy', 'khana', 'aaj shaam 6 baje'], delivered: ['Mummy'], noAnswer: ['Mummy'],
    failed: ['x'], whichOne: [['A', 'B']], askMessage: ['Mummy'], missed: ['Mummy', 'aaj 6 baje'],
    list: [[{ contactName: 'Mummy', whenText: 'aaj 6 baje' }]], duplicate: ['Mummy', 'aaj 6 baje'],
    contactSaved: ['Didi'], cancelled: ['Mummy'], callingNow: ['Mummy'], confirmContact: ['Didi', '+919876543210'] };
  for (const [k, v] of Object.entries(L)) {
    const s = typeof v === 'function' ? v(...(sample[k] || [])) : v;
    assert.equal(typeof s, 'string', k);
    assert.ok(s.length > 0, k);
  }
});

// ---- Task 5: bilingual + wake word ----
import { EN, lines } from '../web/js/lines.js';
import { describeWhenEn, whenText } from '../web/js/timefmt.js';
import { isWakeWord } from '../web/js/listen.js';

test('lines: English has every Hinglish key, lines(lang) picks right one', () => {
  assert.deepEqual(Object.keys(EN).sort(), Object.keys(L).sort());
  assert.equal(lines('en'), EN);
  assert.equal(lines('hi'), L);
  assert.equal(lines(undefined), L);
  assert.match(EN.confirm('Mummy', 'I am late', 'now'), /call Mummy now/);
});

test('describeWhenEn: today / tomorrow / date / now', () => {
  const now = new Date('2026-12-12T15:00:00+05:30');
  assert.equal(describeWhenEn(new Date('2026-12-12T18:00:00+05:30'), now), 'today at 6 PM');
  assert.equal(describeWhenEn(new Date('2026-12-13T09:30:00+05:30'), now), 'tomorrow at 9:30 AM');
  assert.equal(describeWhenEn(new Date('2026-12-16T18:00:00+05:30'), now), 'on 16 Dec at 6 PM');
  assert.equal(describeWhenEn(new Date('2026-12-12T15:00:30+05:30'), now), 'now');
  assert.equal(whenText(new Date('2026-12-12T18:00:00+05:30'), 'hi', now), 'aaj shaam 6 baje');
});

test('isWakeWord: hears Hazel spellings, ignores others', () => {
  for (const t of ['hey Hazel', 'Hazal', 'hey hejal', 'हेज़ल']) assert.ok(isWakeWord(t), t);
  for (const t of ['hello', 'hazelnut cake', '']) assert.ok(!isWakeWord(t), t);
});

test('newCall keeps lang; retry call keeps lang', () => {
  const c = newCall({ contact: { name: 'Papa', phone: '+919000000002' }, message: 'hi', when: '2026-12-12T18:00:00+05:30', lang: 'en' });
  assert.equal(c.lang, 'en');
  const after = applyOutcome([c], c.id, 'no_answer', new Date('2026-12-12T18:01:00+05:30'));
  assert.equal(after[1].lang, 'en');
});
