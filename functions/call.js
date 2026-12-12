/**
 * /call (PUBLIC) — asli phone call lagata hai.
 *
 * App bhejti hai:   { "to": "+91XXXXXXXXXX", "message": "khana bana lena" }
 * Yeh lautata hai:  { "callSid": "CA..." }   (callSid = call ka ID, status poochne ke kaam aata hai)
 *
 * Flow: PIN check → input check → TwiML script banao → Twilio se call → callSid wapas
 */
exports.handler = async function (context, event, callback) {
  const lib = require(Runtime.getFunctions()['hazel-lib'].path);
  const { send, done } = lib.begin(context, event, callback, Twilio);
  if (done) return;

  const to = String(event.to || '');
  const message = String(event.message || '').trim();
  if (!/^\+\d{10,15}$/.test(to)) return send(400, { error: 'input', message: 'Phone number galat hai.' });
  if (!message) return send(400, { error: 'input', message: 'Message khaali hai.' });
  if (message.length > lib.MAX_MESSAGE) return send(400, { error: 'input', message: 'Message bahut lamba hai.' });

  try {
    const call = await context.getTwilioClient().calls.create({
      to,
      from: context.TWILIO_FROM_NUMBER,
      twiml: lib.buildCallTwiml(message, {
        owner: context.OWNER_NAME || 'Harshita',
        voice: context.HAZEL_VOICE || 'Polly.Kajal-Neural',
      }),
      timeout: 30, // 30 sec tak ring, phir "no-answer"
    });
    return send(200, { callSid: call.sid });
  } catch (err) {
    return send(502, { error: 'twilio', code: err.code, message: lib.explainTwilioError(err.code) });
  }
};
