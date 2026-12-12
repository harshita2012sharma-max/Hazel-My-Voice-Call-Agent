/**
 * hazel-lib (PRIVATE function) — Hazel ke chhote helper functions.
 *
 * Twilio console mein path "/hazel-lib", visibility "Private" rakhna.
 * Doosre functions isse aise mangwaate hain:
 *    const lib = require(Runtime.getFunctions()['hazel-lib'].path);
 *
 * Yahan koi network call nahi hai — sirf "pure" functions (input → output),
 * isliye inke tests laptop pe `node --test` se chal jaate hain.
 */

const INTENTS = ['schedule_call', 'call_now', 'list_calls', 'cancel_call', 'add_contact', 'bye', 'unknown'];
const MAX_MESSAGE = 300;

/** Request headers mein sahi PIN hai? (sirf Harshita use kar paaye) */
function checkPin(headers, pin) {
  if (!pin || !headers) return false;
  const key = Object.keys(headers).find((k) => k.toLowerCase() === 'x-hazel-pin');
  return Boolean(key) && String(headers[key]) === String(pin);
}

/** Message ko XML ke andar safe banao (& < > " ' toot na jaaye) */
function escapeXml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));
}

/**
 * TwiML = Twilio ki script. Call uthate hi Twilio yahi bolta hai.
 * Greeting → message → 1 sec ruko → message dobara → bye.
 */
function buildCallTwiml(message, { owner = 'Harshita', voice = 'Polly.Kajal-Neural' } = {}) {
  const m = escapeXml(message);
  const o = escapeXml(owner);
  const say = (text) => `<Say voice="${escapeXml(voice)}" language="hi-IN">${text}</Say>`;
  return '<?xml version="1.0" encoding="UTF-8"?><Response>'
    + say(`Namaste! Main Hazel hoon, ${o} ki AI assistant. ${o} ne aapko ye message diya hai: ${m}.`)
    + '<Pause length="1"/>'
    + say(`Main dobara bolti hoon: ${m}.`)
    + say('Dhanyavaad! Aapka din accha ho. Bye bye!')
    + '</Response>';
}

/** Gemini ka jawab check karo — galat shape aaye to reject (app crash na ho) */
function validateParsed(obj) {
  if (!obj || typeof obj !== 'object') return { ok: false, error: 'not an object' };
  if (!INTENTS.includes(obj.intent)) return { ok: false, error: `bad intent: ${obj.intent}` };
  const str = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null);
  const value = {
    intent: obj.intent,
    contact: str(obj.contact),
    message: str(obj.message),
    when: str(obj.when),
    phone: str(obj.phone),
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
function buildParsePrompt({ transcript, nowIso, contactNames = [] }) {
  const ex = EXAMPLES.map(([input, out]) => {
    const full = { intent: out.intent, contact: out.contact ?? null, message: out.message ?? null,
      when: out.when ?? null, phone: out.phone ?? null };
    return `Input: ${input}\nOutput: ${JSON.stringify(full)}`;
  }).join('\n\n');
  return `You are the command parser of "Hazel", a Hinglish voice assistant that phones people for Harshita.
Read what Harshita said and return ONLY one JSON object:
{"intent": one of ${INTENTS.join(' | ')}, "contact": string|null, "message": string|null, "when": ISO-8601 with +05:30 or null, "phone": string|null}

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
- Anything not about calls / contacts / bye = "unknown".

Examples (assume current time 2026-12-12T15:00:00+05:30 for these only):

${ex}

Now parse this. Current time: ${nowIso}
Input: ${transcript}
Output:`;
}

/** Twilio error code → Hinglish mein seedha reason */
function explainTwilioError(code) {
  const map = {
    21219: 'Ye number Twilio trial mein verify nahi hai. Twilio console mein "Verified Caller IDs" mein add karo.',
    21215: 'Twilio mein India ko call karne ki permission off hai. Voice "Geo Permissions" mein India on karo.',
    21211: 'Phone number galat lag raha hai. Contacts mein number check karo.',
    21210: 'Twilio wala "from" number sahi set nahi hai (TWILIO_FROM_NUMBER).',
    20003: 'Twilio login (account) mein dikkat hai.',
    20429: 'Bahut saari calls ek saath — thoda ruk ke try karo.',
  };
  return map[code] || `Call nahi lag paayi (Twilio code ${code}).`;
}

/**
 * Har endpoint ka common shuruaati kaam:
 *  - CORS headers (sirf Harshita ki app wali website se request allowed)
 *  - OPTIONS (browser ka "pre-check") ka turant jawab
 *  - PIN check
 * Return: { res, done } — done=true matlab jawab bhej diya, aage kuch mat karo.
 */
function begin(context, event, callback, TwilioGlobal) {
  const res = new TwilioGlobal.Response();
  res.appendHeader('Access-Control-Allow-Origin', context.ALLOWED_ORIGIN || '*');
  res.appendHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.appendHeader('Access-Control-Allow-Headers', 'Content-Type, x-hazel-pin');
  res.appendHeader('Content-Type', 'application/json');
  const send = (status, body) => { res.setStatusCode(status); res.setBody(body); callback(null, res); };
  const method = event.request && event.request.method;
  if (method === 'OPTIONS') { send(204, {}); return { send, done: true }; }
  if (!checkPin(event.request && event.request.headers, context.HAZEL_PIN)) {
    send(401, { error: 'pin', message: 'PIN galat hai.' });
    return { send, done: true };
  }
  return { send, done: false };
}

module.exports = { begin, INTENTS, MAX_MESSAGE, checkPin, escapeXml, buildCallTwiml, validateParsed, buildParsePrompt, explainTwilioError };
