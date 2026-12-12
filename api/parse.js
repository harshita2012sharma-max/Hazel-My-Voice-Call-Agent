/**
 * POST /api/parse — Harshita ki baat ko samajhta hai (Gemini AI se).
 *
 * App bhejti hai:   { "transcript": "Mummy ko 6 baje call karna...", "nowIso": "2026-12-12T15:00:00+05:30",
 *                     "contactNames": ["Mummy", "Papa"] }
 * Yeh lautata hai:  { "intent": "schedule_call", "contact": "Mummy", "message": "khana bana lena",
 *                     "when": "2026-12-12T18:00:00+05:30", "phone": null, "lang": "hi" }
 *
 * Pehle tez model (flash-lite, 9 sec max), fail/slow ho to gemini-2.5-flash. Dono fail = 502.
 */
import { guard, buildParsePrompt, validateParsed } from '../lib/hazel.js';

export default async function handler(req, res) {
  if (guard(req, res)) return;
  const body = req.body || {};
  const transcript = String(body.transcript || '').trim().slice(0, 500);
  const nowIso = String(body.nowIso || '');
  const contactNames = Array.isArray(body.contactNames) ? body.contactNames.map(String).slice(0, 200) : [];
  if (!transcript) return res.status(400).json({ error: 'input', message: 'Kuch suna nahi.' });
  if (!/\+05:30$/.test(nowIso)) return res.status(400).json({ error: 'input', message: 'nowIso galat hai.' });

  // Pehle tez model (flash-lite), atke to doosra. Har try max 9 sec.
  const models = [...new Set([process.env.GEMINI_MODEL || 'gemini-2.5-flash-lite', 'gemini-2.5-flash'])];
  const prompt = buildParsePrompt({ transcript, nowIso, contactNames });
  const started = Date.now();
  let lastError = 'unknown';
  for (const model of models) {
    const t0 = Date.now();
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 9000);
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          // thinkingBudget 0 = seedha jawab, "sochna" band (bahut tez)
          generationConfig: { temperature: 0, responseMimeType: 'application/json', thinkingConfig: { thinkingBudget: 0 } },
        }),
        signal: ctrl.signal,
      });
      if (!r.ok) { lastError = `${model} HTTP ${r.status}`; console.error('parse try', model, Date.now() - t0, 'ms', lastError); continue; }
      const data = await r.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const checked = validateParsed(JSON.parse(text));
      console.log('parse try', model, Date.now() - t0, 'ms', checked.ok ? checked.value.intent : checked.error);
      if (checked.ok) return res.status(200).json(checked.value);
      lastError = checked.error;
    } catch (err) {
      lastError = `${model} ${err.name === 'AbortError' ? 'timeout' : err.message}`;
      console.error('parse try', model, Date.now() - t0, 'ms', lastError);
    } finally {
      clearTimeout(timer);
    }
  }
  console.error('parse failed', Date.now() - started, 'ms', lastError);
  return res.status(502).json({ error: 'gemini', message: 'Samajhne mein dikkat hui, thoda ruk ke phir bolo.', detail: lastError });
}
