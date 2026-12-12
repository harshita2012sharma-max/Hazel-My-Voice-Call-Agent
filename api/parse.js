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

  // Pehle tez "lite" model, phir normal. Model na mile (404) to agla.
  // "Sochna" band karne ke 2 tarike (naye / purane models) — jo setting model na maane (400), use chhod ke agli.
  const models = [...new Set([process.env.GEMINI_MODEL || 'gemini-flash-lite-latest', 'gemini-flash-lite-latest', 'gemini-flash-latest'])];
  const thinking = [{ thinkingLevel: 'minimal' }, { thinkingBudget: 0 }, null];
  const prompt = buildParsePrompt({ transcript, nowIso, contactNames });
  const started = Date.now();
  let lastError = 'unknown';
  for (const model of models) {
    for (const think of thinking) {
      if (Date.now() - started > 16000) break;
      const t0 = Date.now();
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 9000);
      const generationConfig = { temperature: 0, responseMimeType: 'application/json', ...(think ? { thinkingConfig: think } : {}) };
      try {
        const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
          body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig }),
          signal: ctrl.signal,
        });
        if (!r.ok) {
          lastError = `${model} ${JSON.stringify(think)} HTTP ${r.status}`;
          console.error('parse try', Date.now() - t0, 'ms', lastError);
          if (r.status === 400) continue;     // ye setting nahi chali → agli setting
          break;                              // 404/429/500 → agla model
        }
        const data = await r.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        const checked = validateParsed(JSON.parse(text));
        console.log('parse try', model, JSON.stringify(think), Date.now() - t0, 'ms', checked.ok ? checked.value.intent : checked.error);
        if (checked.ok) return res.status(200).json(checked.value);
        lastError = checked.error;
        break;
      } catch (err) {
        lastError = `${model} ${err.name === 'AbortError' ? 'timeout' : err.message}`;
        console.error('parse try', Date.now() - t0, 'ms', lastError);
        break;
      } finally {
        clearTimeout(timer);
      }
    }
  }
  console.error('parse failed', Date.now() - started, 'ms', lastError);
  return res.status(502).json({ error: 'gemini', message: 'Samajhne mein dikkat hui, thoda ruk ke phir bolo.', detail: lastError });
}
