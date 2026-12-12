# Step 1 — Accounts banao (sab free)

Hazel ko 4 free accounts chahiye. Kisi mein card nahi lagta.

| Account | Kis kaam ka | Kya milega (save karke rakho) |
|---|---|---|
| Twilio (trial) | Asli phone call lagana | Twilio phone number (+1…) |
| Google AI Studio | Gemini AI — command samajhna | Gemini API key |
| Picovoice | "Hey Hazel" sunna (wake word) | AccessKey + 2 files (Step 4 mein) |
| GitHub | App ko internet pe daalna (free HTTPS) | Username |

> **Secret rule:** API keys, PIN, phone numbers — kabhi bhi GitHub pe, chat mein ya screenshot mein mat daalna. Sirf Twilio console ke "Environment Variables" mein ya Hazel app ki Settings mein.

```mermaid
flowchart LR
  A[Twilio signup] --> B[Apna number verify] --> C[US number lo] --> D[India geo permission ON]
  E[AI Studio] --> F[Gemini API key]
  G[Picovoice] --> H[AccessKey]
  I[GitHub] --> J[Account]
```

## 1. Twilio

1. https://www.twilio.com/try-twilio pe signup (email + apna phone number OTP se verify).
2. Console → **Phone Numbers → Manage → Buy a number** → country **United States** → "Voice" wala koi number → Buy. (Trial credit se katega, ~$1.15/mahina.)
3. Console → **Phone Numbers → Manage → Verified Caller IDs** → **Add a new Caller ID** → Mummy / Papa ka number (+91…) → unke phone pe call/OTP aayega, code daal do.
   *Trial mein sirf verified numbers pe call hoti hai. Tumhara apna number signup ke time verify ho chuka hai.*
4. Console → **Voice → Settings → Geo permissions** → **India** pe tick → Save.

## 2. Gemini API key

1. https://aistudio.google.com/apikey → Google account se login.
2. **Create API key** → copy karke kahin safe (notepad) rakho.

## 3. Picovoice (abhi sirf account)

1. https://console.picovoice.ai → signup (free personal).
2. Dashboard pe **AccessKey** dikhega — copy karke safe rakho. Baaki Step 4 mein.

## 4. GitHub

1. https://github.com/signup → account bana lo. Repo Step 7 mein banayenge.

✅ **Ho gaya?** Mujhe sirf itna batao: "Step 1 done". Keys mujhe mat bhejna.
