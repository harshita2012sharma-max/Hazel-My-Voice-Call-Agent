/**
 * POST /api/call — asli phone call lagata hai.
 *
 * App bhejti hai:   { "to": "+91XXXXXXXXXX", "message": "khana bana lena", "lang": "hi" | "en" }
 * Yeh lautata hai:  { "callSid": "CA..." }   (callSid = call ka ID, status poochne ke kaam aata hai)
 *
 * Flow: PIN check → input check → signed /api/twiml link banao → Twilio REST se call → callSid wapas
 *       (call uthne pe Twilio /api/twiml se script padhta hai)
 */
import { guard, MAX_MESSAGE, buildTwimlUrl, twilioCreateCall, twilioCreds, explainTwilioError } from '../lib/hazel.js';

export default async function handler(req, res) {
  if (guard(req, res)) return;
  const { to = '', message = '', lang = 'hi' } = req.body || {};
  const msg = String(message).trim();
  if (!/^\+\d{10,15}$/.test(String(to))) return res.status(400).json({ error: 'input', message: 'Phone number galat hai.' });
  if (!msg) return res.status(400).json({ error: 'input', message: 'Message khaali hai.' });
  if (msg.length > MAX_MESSAGE) return res.status(400).json({ error: 'input', message: 'Message bahut lamba hai.' });

  const env = process.env;
  try {
    const callSid = await twilioCreateCall({
      ...twilioCreds(env),
      from: env.TWILIO_FROM_NUMBER,
      to: String(to),
      url: buildTwimlUrl(`https://${req.headers.host}`, { message: msg, lang, secret: env.HAZEL_SIGNING_SECRET || env.TWILIO_API_SECRET || env.TWILIO_AUTH_TOKEN }),
    });
    return res.status(200).json({ callSid });
  } catch (err) {
    console.error('twilio error', err.code, err.message);
    return res.status(502).json({ error: 'twilio', code: err.code, message: explainTwilioError(err.code), detail: err.message });
  }
}
