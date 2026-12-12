/**
 * POST /api/call — asli phone call lagata hai.
 *
 * App bhejti hai:   { "to": "+91XXXXXXXXXX", "message": "khana bana lena", "lang": "hi" | "en" }
 * Yeh lautata hai:  { "callSid": "CA..." }   (callSid = call ka ID, status poochne ke kaam aata hai)
 *
 * Flow: PIN check → input check → TwiML script banao → Twilio REST se call → callSid wapas
 */
import { guard, MAX_MESSAGE, buildCallTwiml, twilioCreateCall, explainTwilioError } from '../lib/hazel.js';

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
      sid: env.TWILIO_ACCOUNT_SID,
      token: env.TWILIO_AUTH_TOKEN,
      from: env.TWILIO_FROM_NUMBER,
      to: String(to),
      twiml: buildCallTwiml(msg, { owner: env.OWNER_NAME || 'Harshita', voice: env.HAZEL_VOICE || 'Polly.Kajal-Neural', lang }),
    });
    return res.status(200).json({ callSid });
  } catch (err) {
    return res.status(502).json({ error: 'twilio', code: err.code, message: explainTwilioError(err.code) });
  }
}
