<div align="center">

<img src="web/assets/faces/idle.webp" width="160" alt="Hazel waving hello">

# Hazel: My Voice Call Agent

**Tell Hazel who to call and what to say. She phones them and speaks your message.**

Talk in English or Hinglish, and Hazel answers in the same language.
It is a phone web app: no Play Store and no laptop needed.

![PWA](https://img.shields.io/badge/app-PWA-FFD43B?style=flat-square)
![Vercel](https://img.shields.io/badge/server-Vercel-000?style=flat-square)
![Twilio](https://img.shields.io/badge/calls-Twilio-F22F46?style=flat-square)
![Gemini](https://img.shields.io/badge/AI-Gemini-4285F4?style=flat-square)
![License](https://img.shields.io/badge/license-MIT-green?style=flat-square)

</div>

---

## What it does

> **You:** "Mummy ko shaam 6 baje call karna, bolna khana bana lena"
> **Hazel:** "Okay! Mummy ko aaj shaam 6 baje call karungi aur bolungi: khana bana lena. Sahi hai?"
> **You:** "Haan"
> *At 6:00 PM, Mummy's phone rings, and Hazel says your message twice and says bye.*
> **Hazel:** "Yay! Mummy ne call uthaya aur message pahunch gaya."

- 🎙️ **Speak or type.** Tap Hazel, say "Hey Hazel", or use the ⌨️ button.
- 🌏 **English and Hinglish.** Hazel replies in the language you used, and the phone call does too.
- ⏰ **Call now or schedule.** "abhi", "6 baje", "kal subah", "30 min baad", "somvar ko 10 baje".
- ✅ **Never calls by mistake.** Every call needs a clear "haan" or "yes" first.
- 🔁 **Retries once.** If nobody picks up, Hazel tries again after 10 minutes.
- 📋 **List and cancel.** "aaj ki calls batao", "Mummy wali call cancel karo".
- 👥 **Contacts.** Add them by voice ("Didi ka number save karo 98765 43210"), in Settings, or from a JSON file. If two names match, Hazel asks "which one?".
- 🐶 **A living mascot.** 12 moods, a 3D clay look, a talking mouth, and floating Zzz while she sleeps.
- 🔒 **Private.** A PIN guards the server. Keys never reach the phone. Contacts stay on your phone.

## How it works

```mermaid
flowchart LR
  subgraph Phone["📱 Phone (Chrome, Hazel app)"]
    M[Mascot + voice<br/>speech-to-text / text-to-speech]
    B[brain.js<br/>conversation]
    S[(localStorage<br/>contacts, calls)]
  end
  subgraph Vercel["☁️ Vercel (free)"]
    P["/api/parse"]
    C["/api/call"]
    T["/api/status"]
    X["/api/twiml"]
  end
  G[Gemini AI]
  TW[Twilio]
  R[📞 Mummy's phone]

  M --> B
  B <--> S
  B -- "PIN + words" --> P --> G
  B -- "PIN + number + message" --> C --> TW
  B -- "PIN + callSid" --> T --> TW
  TW -- "reads the call script" --> X
  TW --> R
```

**One command, step by step:**

```mermaid
sequenceDiagram
  actor H as You
  participant Z as Hazel app
  participant P as /api/parse (Gemini)
  participant C as /api/call (Twilio)
  participant R as Their phone
  H->>Z: tap / "Hey Hazel" / type
  Z->>H: "Haan ji? Boliye!"
  H->>Z: "Papa ko abhi call karo, bolna main late aaungi"
  Z->>P: words + time + contact names
  P-->>Z: {call_now, Papa, "main late aaungi", lang: hi}
  Z->>H: "Papa ko abhi call karungi… Sahi hai?"
  H->>Z: "Haan"
  Z->>C: +91… and message
  C->>R: 📞 ring
  R-->>C: picks up
  C->>R: 🔊 "Namaste! Main Hazel hoon…"
  Z->>C: status? (every 4 seconds)
  Z->>H: "Yay! Papa ne call uthaya."
```

**Hazel's moods:**

```mermaid
stateDiagram-v2
  [*] --> sleeping
  sleeping --> surprised: tap / "Hey Hazel"
  surprised --> listening
  listening --> thinking: heard you
  thinking --> speaking: confirm
  speaking --> listening: waits for haan / nahi
  speaking --> calling: haan
  calling --> excited: delivered
  calling --> sad: no answer / failed
  thinking --> confused: didn't understand
  speaking --> bye: "bye Hazel"
  excited --> sleeping
  sad --> sleeping
  confused --> sleeping
  bye --> sleeping
```

## Project map

```
api/            server functions (Vercel) that hold the secret keys
  parse.js        your words → {intent, contact, message, when, lang} via Gemini
  call.js         places the call through Twilio
  status.js       ringing / answered / missed?
  twiml.js        the call script Twilio reads (signed link)
  health.js       "Check setup" button
lib/hazel.js    shared helpers: PIN check, call script, Gemini prompt, Twilio REST
web/            the phone app (plain HTML + CSS + JavaScript, no build step)
  js/brain.js     the conversation
  js/listen.js    speech-to-text, "Hey Hazel"
  js/speak.js     Hazel's voice + mouth movement
  js/calls.js     calling, retry, scheduler, calls list
  js/settings.js  PIN, voice, contacts, backup
  js/state.js     12 moods + 3D layers
tools/make_faces.py   turns the mascot PNGs into light WebP faces
tests/          62 tests (node --test)
docs/steps/     step-by-step guides
```

## Set it up yourself

You need free accounts on [Twilio](https://www.twilio.com/try-twilio), [Google AI Studio](https://aistudio.google.com/apikey) and [Vercel](https://vercel.com/signup). No card is needed for any of them.

1. **Twilio:** get a trial number. Under **Try out Voice → To → Add a verified tester**, verify every number Hazel should call (5 at most). Create an **API key** (type Standard).
2. **Gemini:** create an API key.
3. **Deploy:** fork this repo, import it in Vercel, and add these **Environment Variables**:

   | Key | Value |
   |---|---|
   | `TWILIO_ACCOUNT_SID` | `AC…` |
   | `TWILIO_API_KEY` | `SK…` |
   | `TWILIO_API_SECRET` | API key secret |
   | `TWILIO_FROM_NUMBER` | your Twilio number, e.g. `+1…` |
   | `GEMINI_API_KEY` | Gemini key |
   | `HAZEL_PIN` | your own 4–8 digit PIN |
   | `GEMINI_MODEL` | optional, default `gemini-flash-lite-latest` |
   | `HAZEL_VOICE` | optional, default `Polly.Kajal-Neural` |
   | `OWNER_NAME` | your name, used in the call greeting |

4. **Phone:** open your Vercel link in **Chrome**, then ⋮ → **Add to Home screen**. In ⚙️ Settings, enter your PIN, tap **Check setup**, and add contacts.

**New here? Start with [LEARN.md](docs/LEARN.md)**: how Hazel is built, file by file and function by function.

Detailed guides: [accounts](docs/steps/01-accounts.md) · [first call](docs/steps/02-first-call.md) · [faces](docs/steps/03-face.md) · [phone](docs/steps/04-phone.md)

## Run the tests

```bash
npm test
```

## Good to know

- **Keep the app open** for scheduled calls. Hazel keeps the screen awake while a call is waiting. If a call was missed, she asks "call now?" the next time you open her.
- **Twilio trial:** calls come from a US number, start with a short English notice, and the person presses any key before Hazel speaks. A paid account removes all three.
- **Security:** keys live only in Vercel. Every API call needs the PIN. The call-script link is signed and expires in 24 hours. Never commit `.env` files or put keys in screenshots.

## License

[MIT](LICENSE). Made with 💛 by Harshita.
