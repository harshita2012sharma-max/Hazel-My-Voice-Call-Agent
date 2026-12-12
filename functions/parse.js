/**
 * /parse (PUBLIC) — Harshita ki baat ko samajhta hai (Gemini AI se).
 *
 * App bhejti hai:   { "transcript": "Mummy ko 6 baje call karna...", "nowIso": "2026-12-12T15:00:00+05:30",
 *                     "contactNames": ["Mummy", "Papa"] }
 * Yeh lautata hai:  { "intent": "schedule_call", "contact": "Mummy", "message": "khana bana lena",
 *                     "when": "2026-12-12T18:00:00+05:30", "phone": null }
 *
 * Gemini ka jawab galat shape mein aaye to ek baar dobara try, phir error.
 */
exports.handler = async function (context, event, callback) {
  const lib = require(Runtime.getFunctions()['hazel-lib'].path);
  const { send, done } = lib.begin(context, event, callback, Twilio);
  if (done) return;

  const transcript = String(event.transcript || '').trim().slice(0, 500);
  const nowIso = String(event.nowIso || '');
  let contactNames = event.contactNames || [];
  if (typeof contactNames === 'string') { try { contactNames = JSON.parse(contactNames); } catch { contactNames = []; } }
  if (!transcript) return send(400, { error: 'input', message: 'Kuch suna nahi.' });
  if (!/\+05:30$/.test(nowIso)) return send(400, { error: 'input', message: 'nowIso galat hai.' });

  const model = context.GEMINI_MODEL || 'gemini-2.5-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  const body = {
    contents: [{ role: 'user', parts: [{ text: lib.buildParsePrompt({ transcript, nowIso, contactNames }) }] }],
    generationConfig: { temperature: 0, responseMimeType: 'application/json' },
  };

  let lastError = 'unknown';
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const r = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': context.GEMINI_API_KEY },
        body: JSON.stringify(body),
      });
      if (r.status === 429) { lastError = 'quota'; continue; }
      if (!r.ok) { lastError = `gemini ${r.status}`; continue; }
      const data = await r.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const checked = lib.validateParsed(JSON.parse(text));
      if (checked.ok) return send(200, checked.value);
      lastError = checked.error;
    } catch (err) {
      lastError = err.message;
    }
  }
  return send(502, { error: 'gemini', message: 'Samajhne mein dikkat hui, thoda ruk ke phir bolo.', detail: lastError });
};
