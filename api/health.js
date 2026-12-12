/**
 * POST /api/health — "Check setup" button: sab kuch ek saath jaancho.
 *
 * Lautata hai: { twilio: {ok, message}, gemini: {ok, ms, message}, from: {ok}, verified: ["+91…", …] | null }
 * PIN galat ho to 401 (guard). Koi secret wapas nahi jaata — sirf ok/nahi aur verified numbers.
 */
import { guard, twilioCreds } from '../lib/hazel.js';

const TW = 'https://api.twilio.com/2010-04-01/Accounts';

export default async function handler(req, res) {
  if (guard(req, res)) return;
  const env = process.env;
  const { sid, user, token } = twilioCreds(env);
  const auth = 'Basic ' + Buffer.from(`${user}:${token}`).toString('base64');
  const out = { twilio: { ok: false }, gemini: { ok: false }, from: { ok: /^\+\d{10,15}$/.test(env.TWILIO_FROM_NUMBER || '') }, verified: null };

  // Twilio login + verified numbers
  try {
    const r = await fetch(`${TW}/${sid}/OutgoingCallerIds.json?PageSize=50`, { headers: { Authorization: auth } });
    if (r.ok) {
      out.twilio = { ok: true };
      const data = await r.json();
      out.verified = (data.outgoing_caller_ids || []).map((c) => c.phone_number);
    } else {
      const a = await fetch(`${TW}/${sid}.json`, { headers: { Authorization: auth } });
      out.twilio = a.ok ? { ok: true } : { ok: false, message: `Twilio login failed (HTTP ${a.status}). Check TWILIO_ACCOUNT_SID / API key / secret.` };
    }
  } catch (e) {
    out.twilio = { ok: false, message: e.message };
  }

  // Gemini key + speed
  const t0 = Date.now();
  try {
    const model = env.GEMINI_MODEL || 'gemini-flash-lite-latest';
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
      body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: 'Reply with OK' }] }] }),
    });
    out.gemini = r.ok ? { ok: true, ms: Date.now() - t0 }
      : { ok: false, ms: Date.now() - t0, message: r.status === 404 ? `Model ${model} not found` : `Gemini HTTP ${r.status} (check GEMINI_API_KEY)` };
  } catch (e) {
    out.gemini = { ok: false, message: e.message };
  }
  return res.status(200).json(out);
}
