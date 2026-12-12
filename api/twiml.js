/**
 * GET /api/twiml?m=...&lang=...&exp=...&sig=... — Twilio yahan se call ki script (TwiML) padhta hai.
 *
 * Koi PIN nahi (Twilio PIN nahi bhej sakta), isliye link pe signature (sig) hai jo sirf
 * /api/call bana sakta hai, aur 1 din baad expire. Galat link = 403.
 */
import { buildCallTwiml, readTwimlQuery } from '../lib/hazel.js';

export default function handler(req, res) {
  const env = process.env;
  const ok = readTwimlQuery(req.query || {}, { secret: env.HAZEL_SIGNING_SECRET || env.TWILIO_API_SECRET || env.TWILIO_AUTH_TOKEN });
  if (!ok) return res.status(403).send('Forbidden');
  res.setHeader('Content-Type', 'text/xml; charset=utf-8');
  return res.status(200).send(buildCallTwiml(ok.message, {
    owner: env.OWNER_NAME || 'Harshita', voice: env.HAZEL_VOICE || 'Polly.Kajal-Neural', lang: ok.lang,
  }));
}
