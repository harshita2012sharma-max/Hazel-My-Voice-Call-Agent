/**
 * POST /api/status — call ka haal batata hai.
 *
 * App bhejti hai:   { "callSid": "CA..." }
 * Yeh lautata hai:  { "status": "ringing" | "in-progress" | "completed" | "no-answer" | "busy" | "failed" | ..., "duration": 23 }
 *
 * App har 5 sec yeh poochti hai jab tak status "final" na ho jaaye.
 */
import { guard, twilioFetchCall, twilioCreds, explainTwilioError } from '../lib/hazel.js';

export default async function handler(req, res) {
  if (guard(req, res)) return;
  const callSid = String((req.body || {}).callSid || '');
  if (!/^CA[0-9a-f]{32}$/i.test(callSid)) return res.status(400).json({ error: 'input', message: 'callSid galat hai.' });
  try {
    const out = await twilioFetchCall({ ...twilioCreds(process.env), callSid });
    return res.status(200).json(out);
  } catch (err) {
    console.error('twilio error', err.code, err.message);
    return res.status(502).json({ error: 'twilio', code: err.code, message: explainTwilioError(err.code), detail: err.message });
  }
}
