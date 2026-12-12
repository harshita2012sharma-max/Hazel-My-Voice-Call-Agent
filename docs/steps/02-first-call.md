# Step 2 — Pehli test call 📞

Goal: laptop se ek command chalao → **tumhara phone bajega** → Hazel ki awaaz message bolegi.

## Yeh kaise kaam karta hai

```mermaid
sequenceDiagram
  participant L as Laptop (PowerShell)
  participant F as Twilio Function /call
  participant T as Twilio Voice
  participant P as Tumhara phone
  L->>F: POST {to, message} + PIN
  F->>F: checkPin() — PIN sahi?
  F->>F: buildCallTwiml() — script banao
  F->>T: calls.create(to, from, twiml)
  T-->>F: callSid (call ka ID)
  F-->>L: { callSid }
  T->>P: 📞 Ring!
  P->>T: Call uthaya (trial: koi button dabao)
  T->>P: 🔊 "Namaste! Main Hazel hoon..."
```

## Code samjho (functions/ folder)

| File | Kya karti hai |
|---|---|
| `hazel-lib.private.js` | Helpers. `checkPin` (sirf tum), `escapeXml` (message safe), `buildCallTwiml` (call ki script), `validateParsed` (AI ka jawab check), `buildParsePrompt` (AI ko instructions + 24 examples), `explainTwilioError` (error → Hinglish), `begin` (har request ka common start: CORS + PIN) |
| `call.js` | Input check → `buildCallTwiml` → `calls.create` → `callSid` wapas |
| `status.js` | `callSid` se poochta hai: ring ho raha / utha liya / nahi uthaya |
| `parse.js` | Tumhari baat Gemini ko bhejta hai, JSON wapas, check karke app ko deta hai (galat aaye to 1 retry) |

**TwiML kya hai?** Twilio ki chhoti script (XML). `<Say>` = bolo, `<Pause>` = ruko. Call uthte hi Twilio isse padhta hai.

## Setup (Twilio console mein, ~10 min)

1. Console → **Functions and Assets → Services → Create Service** → naam `hazel` → Next.
2. **Add + → Add Function** — chaar functions banao. Har ek mein repo ki file ka poora code paste karo:

   | Path | File | Visibility |
   |---|---|---|
   | `/hazel-lib` | `functions/hazel-lib.private.js` | **Private** |
   | `/call` | `functions/call.js` | **Public** |
   | `/status` | `functions/status.js` | **Public** |
   | `/parse` | `functions/parse.js` | **Public** |

   (Visibility path ke paas wale dropdown se badlo. Har file ke baad **Save**.)
3. Left side **Environment Variables** → add karo:

   | Key | Value |
   |---|---|
   | `HAZEL_PIN` | apna secret PIN, jaise `7392` (kisi ko mat batana) |
   | `TWILIO_FROM_NUMBER` | Twilio wala US number, jaise `+1415…` |
   | `GEMINI_API_KEY` | Gemini key |
   | `GEMINI_MODEL` | `gemini-2.5-flash` |
   | `HAZEL_VOICE` | `Polly.Kajal-Neural` |
   | `OWNER_NAME` | `Harshita` |
   | `ALLOWED_ORIGIN` | abhi `*` (Step 7 mein GitHub wala address) |

   "Add my Twilio Credentials to ENV" wala box **ticked** rehne do.
4. Neeche **Deploy All** → hara ✓ aane do.
5. `/call` function pe **Copy URL** → kuch aisa: `https://hazel-1234.twil.io/call`

## Test call (laptop PowerShell)

`<…>` wali jagah apni values daalo. `to` mein **apna** number (+91…):

```powershell
Invoke-RestMethod -Method Post -Uri "https://<tumhara-service>.twil.io/call" -Headers @{ "x-hazel-pin" = "<PIN>" } -ContentType "application/json" -Body '{"to":"+91<tumhara-number>","message":"Ye Hazel ka pehla test call hai, sab badhiya chal raha hai"}'
```

Expected: `callSid : CA…` print hoga, aur ~5 sec mein phone bajega. Trial mein pehle English notice → **koi bhi button dabao** → Hazel bolegi.

## Awaaz chuno (cute + saaf)

Environment Variables mein `HAZEL_VOICE` badlo → **Deploy All** → test call dobara. Ye try karo:

1. `Polly.Kajal-Neural` (soft, natural)
2. `Polly.Aditi` (thodi robotic par saaf)
3. `Google.hi-IN-Neural2-A`

Jo pasand aaye wahi rakho. Mujhe batao kaunsi.

## Galti ho to

| Dikha | Matlab / fix |
|---|---|
| `401` / "PIN galat hai" | Header ka PIN aur `HAZEL_PIN` same karo |
| "verify nahi hai" | Number Verified Caller IDs mein add karo |
| "permission off" | Geo permissions mein India tick |
| `400` "Phone number galat" | `+91` ke saath 10 digit |
| Call aayi par awaaz nahi | Trial notice ke baad button dabaya? |
