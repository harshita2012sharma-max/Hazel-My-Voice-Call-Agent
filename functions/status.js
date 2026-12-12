/**
 * /status (PUBLIC) — call ka haal batata hai.
 *
 * App bhejti hai:   { "callSid": "CA..." }
 * Yeh lautata hai:  { "status": "ringing" | "in-progress" | "completed" | "no-answer" | "busy" | "failed" | ..., "duration": 23 }
 *
 * App har 5 sec yeh poochti hai jab tak status "final" na ho jaaye.
 */
exports.handler = async function (context, event, callback) {
  const lib = require(Runtime.getFunctions()['hazel-lib'].path);
  const { send, done } = lib.begin(context, event, callback, Twilio);
  if (done) return;

  const callSid = String(event.callSid || '');
  if (!/^CA[0-9a-f]{32}$/i.test(callSid)) return send(400, { error: 'input', message: 'callSid galat hai.' });

  try {
    const call = await context.getTwilioClient().calls(callSid).fetch();
    return send(200, { status: call.status, duration: Number(call.duration || 0) });
  } catch (err) {
    return send(502, { error: 'twilio', code: err.code, message: lib.explainTwilioError(err.code) });
  }
};
