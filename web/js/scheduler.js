// scheduler.js — scheduled calls ka hisaab-kitaab (pure functions, koi network nahi).
//
// Call ka shape:
// { id, contactName, phone, message, when (ISO), status, retryDone, callSid, createdAt }
// status: pending → calling → delivered | no_answer | failed      (ya missed / cancelled)

const MIN = 60 * 1000;
export const LATE_LIMIT = 2 * MIN;     // isse zyada late = "missed"
export const RETRY_AFTER = 10 * MIN;   // na uthaye to 10 min baad dobara
export const DELIVERED_SECONDS = 15;   // itni der baat chali = message pahunch gaya

const t = (iso) => new Date(iso).getTime();
const makeId = () => (globalThis.crypto?.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`);

/** Nayi call banao (contact object se) */
export function newCall({ contact, message, when, retryDone = false, lang = 'hi' }) {
  return { id: makeId(), contactName: contact.name, phone: contact.phone, message, when, lang, status: 'pending',
    retryDone, callSid: null, createdAt: new Date().toISOString() };
}

/** Kaunsi calls ka time ho gaya (aur 2 min se zyada late nahi)? Purani pehle. */
export function dueCalls(calls, now = new Date()) {
  return calls
    .filter((c) => c.status === 'pending' && t(c.when) <= now && now - t(c.when) <= LATE_LIMIT)
    .sort((a, b) => t(a.when) - t(b.when));
}

/** Kaunsi calls miss ho gayi (app band thi)? */
export function missedCalls(calls, now = new Date()) {
  return calls.filter((c) => c.status === 'pending' && now - t(c.when) > LATE_LIMIT);
}

/** Twilio status → 'delivered' | 'no_answer' | 'failed' | null (abhi call chal rahi) */
export function outcomeFromStatus({ status, duration }) {
  if (status === 'completed') return Number(duration) >= DELIVERED_SECONDS ? 'delivered' : 'no_answer';
  if (status === 'no-answer' || status === 'busy') return 'no_answer';
  if (status === 'failed' || status === 'canceled') return 'failed';
  return null;
}

/** Ek call ki kuch fields badlo (nayi list lautao) */
export function updateCall(calls, id, patch) {
  return calls.map((c) => (c.id === id ? { ...c, ...patch } : c));
}

/** Result lagao. Na uthaya + pehli baar = 10 min baad retry call jodo. */
export function applyOutcome(calls, id, outcome, now = new Date()) {
  const call = calls.find((c) => c.id === id);
  let next = updateCall(calls, id, { status: outcome });
  if (call && outcome === 'no_answer' && !call.retryDone) {
    const retry = newCall({ contact: { name: call.contactName, phone: call.phone }, message: call.message,
      when: new Date(now.getTime() + RETRY_AFTER).toISOString(), retryDone: true, lang: call.lang });
    next = [...next, retry];
  }
  return next;
}

/** Same insaan ko ±15 min mein pehle se call scheduled hai? */
export function findDuplicate(calls, contactName, when) {
  const n = String(contactName).toLowerCase();
  return calls.find((c) => c.status === 'pending' && c.contactName.toLowerCase() === n
    && Math.abs(t(c.when) - t(when)) <= 15 * MIN) || null;
}

/** Aane wali calls (pending + abhi chal rahi), time ke order mein */
export function upcoming(calls) {
  return calls.filter((c) => c.status === 'pending' || c.status === 'calling').sort((a, b) => t(a.when) - t(b.when));
}
