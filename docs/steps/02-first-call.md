# Step 2: First test call through Vercel 📞

Goal: run one command on the laptop, your phone rings, and Hazel speaks the message.

> Why Vercel? The Twilio free "Limited trial" locks Twilio Functions. Vercel (Hobby plan) is free and needs no card. It hosts the Hazel app **and** the small secret-keeping server code in one place, and gives a free HTTPS link that you will later install on your phone.

## How a call happens

```mermaid
sequenceDiagram
  participant L as Laptop / Hazel app
  participant V as Vercel /api/call
  participant T as Twilio servers
  participant P as Your phone
  L->>V: POST {to, message, lang} + PIN
  V->>V: guard(): POST only, PIN check
  V->>V: buildCallTwiml(): call script
  V->>T: twilioCreateCall() (Twilio REST API)
  T-->>V: callSid
  V-->>L: { callSid }
  T->>P: 📞 Ring (from your +1 trial number)
  P->>T: Pick up (trial: press any key)
  T->>P: 🔊 Text-to-speech voice reads the script
```

**Who speaks?** Twilio does. The script (TwiML) has `<Say voice="Polly.Kajal-Neural">…</Say>`. Twilio converts that text into a natural female Indian voice (Amazon Polly "Kajal") live on the call. No recording is needed.

## Code map

| File | Job |
|---|---|
| `lib/hazel.js` | Helpers: `checkPin`, `buildCallTwiml` (Hinglish or English script), `buildParsePrompt` (30 examples for Gemini), `validateParsed`, `explainTwilioError`, `twilioCreateCall` / `twilioFetchCall` (talk to Twilio with plain `fetch`, no SDK), `guard` (POST + PIN gate) |
| `api/call.js` | Validate input, build script, place call, return `callSid` |
| `api/status.js` | Ask Twilio whether the call is ringing, answered or missed |
| `api/parse.js` | Send your words to Gemini, check the JSON, return who/what/when/lang |
| `vercel.json` | Serve the `web/` folder as the website, `api/` as server functions |

## A. Get your Twilio keys

1. Twilio console Home → copy **Account SID** (`AC…`). Not secret, but keep it handy.
2. **API keys & auth tokens → Create API key** → name `Hazel`, Key type **Standard** → Create.
3. Copy the **SID** (`SK…`) and the **Secret**. The secret is shown **only once**. Keep both in Notepad and never share them. If one leaks, delete just this key; your account stays safe.

## B. Deploy to Vercel (one time, ~5 min)

1. Sign up at https://vercel.com/signup → **Hobby** (free).
2. Open PowerShell in the Hazel folder and run:

```powershell
cd "C:\Users\HARSHITA\OneDrive\Documents\Desktop\Hazel"
```

```powershell
npx vercel@latest
```

   - "Set up and deploy?" → **Y**
   - Log in (a browser window opens) → continue
   - "Link to existing project?" → **N**
   - Project name → `hazel`
   - "In which directory is your code located?" → `./` (press Enter)
   - Any "Modify settings?" → **N**

3. Vercel dashboard → project **hazel** → **Settings → Environment Variables**. Add these (Environment: **Production + Preview**):

   | Key | Value |
   |---|---|
   | `TWILIO_ACCOUNT_SID` | AC… from step A |
   | `TWILIO_API_KEY` | SK… from step A |
   | `TWILIO_API_SECRET` | Secret from step A |
   | `TWILIO_FROM_NUMBER` | `+17372508034` (your trial number) |
   | `GEMINI_API_KEY` | key from Google AI Studio |
   | `GEMINI_MODEL` | optional, default `gemini-flash-lite-latest` (fast) |
   | `HAZEL_PIN` | your secret PIN (4–6 digits) |
   | `HAZEL_VOICE` | `Polly.Kajal-Neural` |
   | `OWNER_NAME` | `Harshita` |

4. Deploy for real (env vars apply on a new deploy):

```powershell
npx vercel@latest --prod
```

   It prints a link like `https://hazel-xxxx.vercel.app`. Save it.

## C. Test call

Replace the link, PIN and your number (+91…), then run:

```powershell
Invoke-RestMethod -Method Post -Uri "https://hazel-xxxx.vercel.app/api/call" -Headers @{ "x-hazel-pin" = "1234" } -ContentType "application/json" -Body '{"to":"+91XXXXXXXXXX","message":"Ye Hazel ka pehla test call hai"}'
```

Expected: `callSid : CA…`, then your phone rings in ~5 s. Pick up → Twilio trial notice → **press any key** → Hazel speaks.

English test: add `"lang":"en"` and an English message in the body.

## Pick a voice

Change `HAZEL_VOICE` in Vercel → run `npx vercel@latest --prod` again → repeat the test. Try:
`Polly.Kajal-Neural` · `Polly.Aditi` · `Google.hi-IN-Neural2-A`

## If something fails

| You see | Meaning / fix |
|---|---|
| `401` "Wrong PIN" | Header PIN ≠ `HAZEL_PIN`, or you forgot `--prod` deploy after adding env vars |
| "verify" in message | Number not a verified tester in Twilio (add it under "Try out Voice → To → Add a verified tester") |
| "permission off" | Twilio Voice Geo permissions → tick India |
| `20003` | Wrong Account SID / API key / secret |
| `404` | Wrong link, or `/api/call` missing in URL |
