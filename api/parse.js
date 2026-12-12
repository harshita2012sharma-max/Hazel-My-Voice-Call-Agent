/**
 * POST /api/parse — Harshita ki baat ko samajhta hai (Gemini AI se).
 *
 * App bhejti hai:   { "transcript": "Mummy ko 6 baje call karna...", "nowIso": "2026-12-12T15:00:00+05:30",
 *                     "contactNames": ["Mummy", "Papa"] }
 * Yeh lautata hai:  { "intent": "schedule_call", "contact": "Mummy", "message": "khana bana lena",
 *                     "when": "2026-12-12T18:00:00+05:30", "phone": null, "lang": "hi" }
 *
 * Gemini ka jawab galat shape mein aaye to ek baar dobara try, phir error.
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

  const model = process.env.GEMINI_MODEL || 'gemini-flash-latest';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  const request = {
    contents: [{ role: 'user', parts: [{ text: buildParsePrompt({ transcript, nowIso, contactNames }) }] }],
    // thinkingBudget 0 = Gemini seedha jawab de, "soche" nahi (2-3x tez). JSON nikaalne ke liye sochna zaroori nahi.
    generationConfig: { temperature: 0, responseMimeType: 'application/json', thinkingConfig: { thinkingBudget: 0 } },
  };

  const started = Date.now();
  let lastError = 'unknown';
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const r = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
        body: JSON.stringify(request),
      });
      if (r.status === 429) { lastError = 'quota'; continue; }
      if (!r.ok) { lastError = `gemini ${r.status}`; continue; }
      const data = await r.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const checked = validateParsed(JSON.parse(text));
      if (checked.ok) {
        console.log('parse ok', Date.now() - started, 'ms', checked.value.intent);
        return res.status(200).json(checked.value);
      }
      lastError = checked.error;
    } catch (err) {
      lastError = err.message;
    }
  }
  console.error('parse failed', Date.now() - started, 'ms', lastError);
  return res.status(502).json({ error: 'gemini', message: 'Samajhne mein dikkat hui, thoda ruk ke phir bolo.', detail: lastError });
}
