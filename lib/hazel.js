/**
 * lib/hazel.js — Hazel ke helper functions (server side, Vercel pe chalte hain).
 *
 * Pure functions (input → output) + Twilio REST ke 2 chhote wrappers.
 * api/*.js files inhe import karti hain. Tests: tests/lib.test.mjs
 */

import { createHmac, timingSafeEqual } from 'node:crypto';

export const INTENTS = ['schedule_call', 'call_now', 'list_calls', 'cancel_call', 'add_contact', 'bye', 'unknown'];
export const MAX_MESSAGE = 300;

/** Request headers mein sahi PIN hai? (sirf Harshita use kar paaye) */
export function checkPin(headers, pin) {
  if (!pin || !headers) return false;
  const key = Object.keys(headers).find((k) => k.toLowerCase() === 'x-hazel-pin');
  return Boolean(key) && String(headers[key]) === String(pin);
}

/** Message ko XML ke andar safe banao (& < > " ' toot na jaaye) */
export function escapeXml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));
}

/**
 * TwiML = Twilio ki script. Call uthate hi Twilio yahi bolta hai.
 * Greeting → message → 1 sec ruko → message dobara → bye.
 * lang 'en' = English mein, 'hi' = Hinglish mein (Harshita jis language mein boli).
 */
export function buildCallTwiml(message, { owner = 'Harshita', voice = 'Polly.Kajal-Neural', lang = 'hi' } = {}) {
  const m = escapeXml(message);
  const o = escapeXml(owner);
  const en = lang === 'en';
  const say = (text) => `<Say voice="${escapeXml(voice)}" language="${en ? 'en-IN' : 'hi-IN'}">${text}</Say>`;
  const lines = en
    ? [`Hello! I am Hazel, ${o}'s AI assistant. ${o} has a message for you: ${m}.`,
      `Let me say it again: ${m}.`, 'Thank you! Have a lovely day. Bye bye!']
    : [`Namaste! Main Hazel hoon, ${o} ki AI assistant. ${o} ne aapko ye message diya hai: ${m}.`,
      `Main dobara bolti hoon: ${m}.`, 'Dhanyavaad! Aapka din accha ho. Bye bye!'];
  return '<?xml version="1.0" encoding="UTF-8"?><Response>'
    + say(lines[0]) + '<Pause length="1"/>' + say(lines[1]) + say(lines[2]) + '</Response>';
}

/** Gemini ka jawab check karo — galat shape aaye to reject (app crash na ho) */
export function validateParsed(obj) {
  if (!obj || typeof obj !== 'object') return { ok: false, error: 'not an object' };
  if (!INTENTS.includes(obj.intent)) return { ok: false, error: `bad intent: ${obj.intent}` };
  const str = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null);
  const value = {
    intent: obj.intent,
    contact: str(obj.contact),
    message: str(obj.message),
    when: str(obj.when),
    phone: str(obj.phone),
    lang: obj.lang === 'en' ? 'en' : 'hi',
  };
  if (value.message && value.message.length > MAX_MESSAGE) return { ok: false, error: 'message too long' };
  if (value.when && !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?(\.\d+)?\+05:30$/.test(value.when)) {
    return { ok: false, error: `bad when: ${value.when}` };
  }
  return { ok: true, value };
}

// Few-shot examples: Gemini inhe dekh ke seekhta hai ki kaisa JSON dena hai.
// Sab examples is "now" ke hisaab se: 2026-12-12T15:00:00+05:30 (Saturday, dopahar 3 baje)
const EXAMPLES = [
  // ---- English ----
  ['Call Mom at 6 pm and tell her I will be late', { intent: 'schedule_call', contact: 'Mummy', message: 'I will be late', when: '2026-12-12T18:00:00+05:30', lang: 'en' }],
  ['Call Papa now and tell him to pick me up from college', { intent: 'call_now', contact: 'Papa', message: 'please pick me up from college', when: null, lang: 'en' }],
  ['Remind Didi tomorrow morning to bring my charger', { intent: 'schedule_call', contact: 'Didi', message: 'please bring my charger', when: '2026-12-13T09:00:00+05:30', lang: 'en' }],
  ['What calls do I have today', { intent: 'list_calls', lang: 'en' }],
  ['Cancel the call to Mom', { intent: 'cancel_call', contact: 'Mummy', lang: 'en' }],
  ['Goodbye Hazel', { intent: 'bye', lang: 'en' }],
  // ---- Hinglish / Hindi ----
  ['Mummy ko aaj 6 baje call karna aur bolna ki khana bana lena', { intent: 'schedule_call', contact: 'Mummy', message: 'khana bana lena', when: '2026-12-12T18:00:00+05:30' }],
  ['abhi Papa ko call karo, bolna main late aaungi', { intent: 'call_now', contact: 'Papa', message: 'main late aaungi', when: null }],
  ['Didi ko kal subah call karke bolna happy birthday', { intent: 'schedule_call', contact: 'Didi', message: 'happy birthday', when: '2026-12-13T09:00:00+05:30' }],
  ['30 min baad Mummy ko bolna dawai le lena', { intent: 'schedule_call', contact: 'Mummy', message: 'dawai le lena', when: '2026-12-12T15:30:00+05:30' }],
  ['2 ghante baad Rahul ko call karke bolna meeting cancel hai', { intent: 'schedule_call', contact: 'Rahul', message: 'meeting cancel hai', when: '2026-12-12T17:00:00+05:30' }],
  ['raat ko Papa ko bolna gate band kar dena', { intent: 'schedule_call', contact: 'Papa', message: 'gate band kar dena', when: '2026-12-12T21:00:00+05:30' }],
  ['parso dopahar Nani ko call karna, bolna hum aa rahe hain', { intent: 'schedule_call', contact: 'Nani', message: 'hum aa rahe hain', when: '2026-12-14T14:00:00+05:30' }],
  ['Mummy ko 5:30 baje bolna ki main bus mein hoon', { intent: 'schedule_call', contact: 'Mummy', message: 'main bus mein hoon', when: '2026-12-12T17:30:00+05:30' }],
  ['11 baje Papa ko bolna light band kar dena', { intent: 'schedule_call', contact: 'Papa', message: 'light band kar dena', when: '2026-12-12T23:00:00+05:30' }],
  ['kal shaam 7 baje Bhaiya ko call karna, bolna ghar jaldi aana', { intent: 'schedule_call', contact: 'Bhaiya', message: 'ghar jaldi aana', when: '2026-12-13T19:00:00+05:30' }],
  ['somvar ko 10 baje Papa ko bolna bill bharna hai', { intent: 'schedule_call', contact: 'Papa', message: 'bill bharna hai', when: '2026-12-14T10:00:00+05:30' }],
  ['मम्मी को शाम 7 बजे कॉल करना और बोलना कि मैं ठीक हूं', { intent: 'schedule_call', contact: 'Mummy', message: 'मैं ठीक हूं', when: '2026-12-12T19:00:00+05:30' }],
  ['Mummy ko bolna ki khana bana le', { intent: 'call_now', contact: 'Mummy', message: 'khana bana le', when: null }],
  ['Papa ko call karo', { intent: 'call_now', contact: 'Papa', message: null, when: null }],
  ['kal subah Didi ko call karna', { intent: 'schedule_call', contact: 'Didi', message: null, when: '2026-12-13T09:00:00+05:30' }],
  ['aaj ki calls batao', { intent: 'list_calls' }],
  ['kaun kaun si calls baaki hain', { intent: 'list_calls' }],
  ['Mummy wali call cancel karo', { intent: 'cancel_call', contact: 'Mummy' }],
  ['Papa ka call hata do', { intent: 'cancel_call', contact: 'Papa' }],
  ['Didi ka number add karo 98765 43210', { intent: 'add_contact', contact: 'Didi', phone: '9876543210' }],
  ['Mummy ka naya number save karo 9123456789', { intent: 'add_contact', contact: 'Mummy', phone: '9123456789' }],
  ['bye Hazel', { intent: 'bye' }],
  ['so jao Hazel', { intent: 'bye' }],
  ['aaj mausam kaisa hai', { intent: 'unknown' }],
];

/** Gemini ko bhejne wala poora prompt banao: rules + examples + Harshita ki baat */
export function buildParsePrompt({ transcript, nowIso, contactNames = [] }) {
  const ex = EXAMPLES.map(([input, out]) => {
    const full = { intent: out.intent, contact: out.contact ?? null, message: out.message ?? null,
      when: out.when ?? null, phone: out.phone ?? null, lang: out.lang ?? 'hi' };
    return `Input: ${input}\nOutput: ${JSON.stringify(full)}`;
  }).join('\n\n');
  return `You are the command parser of "Hazel", a Hinglish voice assistant that phones people for Harshita.
Read what Harshita said and return ONLY one JSON object:
{"intent": one of ${INTENTS.join(' | ')}, "contact": string|null, "message": string|null, "when": ISO-8601 with +05:30 or null, "phone": string|null, "lang": "en" | "hi"}

Rules:
- Time zone is India (IST, +05:30). Current time: ${nowIso}
- "when" is ALWAYS a future time. Defaults: subah = 09:00, dopahar = 14:00, shaam = 18:00, raat = 21:00.
- A bare hour like "6 baje" (no subah/shaam): choose the EARLIEST future time among today h:00, today (h+12):00, tomorrow h:00.
- "aaj" = today, "kal" = tomorrow, "parso" = day after tomorrow. "X min baad" / "X ghante baad" = now + X.
- Weekday names (somvar, mangalvar, budhvar, guruvar, shukravar, shanivar, ravivar) = the next such day.
- "abhi", or a call request with no time at all = intent "call_now", when = null.
- "contact": if the person matches one of Harshita's contacts (also by Hindi / Devanagari / nickname like Maa=Mummy), return the contact name EXACTLY as written in this list: ${contactNames.join(', ') || '(no contacts yet)'}. Otherwise return the name as she said it.
- "message": only what should be told to the person, without "bolna ki", "call karke bolna", "yaad dilana". Keep her words and language (Hinglish or Devanagari). null if she gave no message.
- "phone": digits only, only for add_contact.
- "lang": "en" if she spoke in English, "hi" if she spoke Hindi or Hinglish (mixed).
- Anything not about calls / contacts / bye = "unknown".

Examples (assume current time 2026-12-12T15:00:00+05:30 for these only):

${ex}

Now parse this. Current time: ${nowIso}
Input: ${transcript}
Output:`;
}

/** Twilio error code → Hinglish mein seedha reason */
export function explainTwilioError(code) {
  const map = {
    573002: 'Ye number Twilio trial mein verified tester nahi hai. Twilio mein Try out Voice, To, Add a verified tester se add karo.',
    21219: 'Ye number Twilio trial mein verify nahi hai. Twilio console mein "Verified Caller IDs" mein add karo.',
    21215: 'Twilio mein India ko call karne ki permission off hai. Voice "Geo Permissions" mein India on karo.',
    21211: 'Phone number galat lag raha hai. Contacts mein number check karo.',
    21210: 'Twilio wala "from" number sahi set nahi hai (TWILIO_FROM_NUMBER).',
    20003: 'Twilio login (account) mein dikkat hai.',
    20429: 'Bahut saari calls ek saath — thoda ruk ke try karo.',
  };
  return map[code] || `Call nahi lag paayi (Twilio code ${code}).`;
}

// ---------------- Signed script link ----------------
const sign = (secret, payload) => createHmac('sha256', String(secret)).update(payload).digest('hex');

/** /api/twiml ka link banao. sig = sirf Hazel ka server bana sakta hai, exp = 1 din baad bekaar. */
export function buildTwimlUrl(base, { message, lang = 'hi', secret, now = Date.now() }) {
  const exp = String(Math.floor(now / 1000) + 24 * 3600);
  const q = new URLSearchParams({ m: message, lang: lang === 'en' ? 'en' : 'hi', exp });
  q.set('sig', sign(secret, q.toString()));
  return `${base}/api/twiml?${q.toString()}`;
}

/** Link asli hai? Return { message, lang } ya null. */
export function readTwimlQuery(query, { secret, now = Date.now() }) {
  const m = String(query.m || ''), lang = query.lang === 'en' ? 'en' : 'hi', exp = String(query.exp || '');
  const sig = String(query.sig || '');
  if (!secret || !m || m.length > MAX_MESSAGE || !/^\d+$/.test(exp) || Number(exp) * 1000 < now) return null;
  const want = Buffer.from(sign(secret, new URLSearchParams({ m, lang, exp }).toString()));
  const got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  return { message: m, lang };
}

// ---------------- Twilio REST (bina SDK — sirf fetch, isliye halka) ----------------
const TWILIO = 'https://api.twilio.com/2010-04-01/Accounts';
const auth = (sid, token) => 'Basic ' + Buffer.from(`${sid}:${token}`).toString('base64');

/** Twilio error ko JS error banao (code ke saath) */
async function twilioError(r) {
  let body = {};
  let text = '';
  try { text = await r.text(); body = JSON.parse(text); } catch { /* JSON nahi tha */ }
  if (!body.message && text) body.message = `Twilio HTTP ${r.status}: ${text.slice(0, 200)}`;
  const e = new Error(body.message || `Twilio HTTP ${r.status}`);
  e.code = body.code || r.status;
  return e;
}

/**
 * Login 2 tarah se ho sakta hai:
 *  - API Key (behtar): user = API Key SID ("SK…"), token = API Key Secret
 *  - Ya Account SID + Auth Token
 * URL mein hamesha Account SID ("AC…") jaata hai.
 */
export function twilioCreds(env) {
  return env.TWILIO_API_KEY && env.TWILIO_API_SECRET
    ? { sid: env.TWILIO_ACCOUNT_SID, user: env.TWILIO_API_KEY, token: env.TWILIO_API_SECRET }
    : { sid: env.TWILIO_ACCOUNT_SID, user: env.TWILIO_ACCOUNT_SID, token: env.TWILIO_AUTH_TOKEN };
}

/**
 * Call lagao. Return: callSid ("CA…")
 * Trial account "Twiml" param allow nahi karta, isliye "Url" dete hain:
 * call uthne pe Twilio us URL (/api/twiml) se script padhta hai.
 */
export async function twilioCreateCall({ sid, token, user = sid, from, to, url, fetchImpl = fetch }) {
  const r = await fetchImpl(`${TWILIO}/${sid}/Calls.json`, {
    method: 'POST',
    headers: { Authorization: auth(user, token), 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ To: to, From: from, Url: url }).toString(),
  });
  if (!r.ok) throw await twilioError(r);
  return (await r.json()).sid;
}

/** Call ka haal poochho. Return: { status, duration } */
export async function twilioFetchCall({ sid, token, user = sid, callSid, fetchImpl = fetch }) {
  const r = await fetchImpl(`${TWILIO}/${sid}/Calls/${callSid}.json`, { headers: { Authorization: auth(user, token) } });
  if (!r.ok) throw await twilioError(r);
  const c = await r.json();
  return { status: c.status, duration: Number(c.duration || 0) };
}

/**
 * Har API ka common gate: sirf POST, aur sahi PIN.
 * Return true = jawab bhej diya (error), aage mat badho.
 */
export function guard(req, res) {
  if (req.method !== 'POST') { res.status(405).json({ error: 'method', message: 'Use POST' }); return true; }
  if (!checkPin(req.headers, process.env.HAZEL_PIN)) {
    res.status(401).json({ error: 'pin', message: 'Wrong PIN.' });
    return true;
  }
  return false;
}
