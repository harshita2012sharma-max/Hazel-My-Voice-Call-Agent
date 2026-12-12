# Hazel — Design Doc

Date: 2026-12-12 · Status: draft, awaiting Harshita's approval

## 1. Intent and why

Hazel is Harshita's personal, cute, Hinglish-speaking voice assistant that **places phone calls on her behalf and speaks her message** to family (e.g. "Mummy ko 6 baje call karna aur bolna ki khana bana lena").

- Personal use, **needed for ~10 days**.
- Lives on her **Android phone** as a web app. She opens it, says "Hey Hazel", and the kawaii mascot reacts with one of 10 expressions.
- **Open source**: anyone can fork and run their own Hazel. So: no secrets in the repo, clear setup guide, MIT license.
- **Learning project**: Harshita (entry-level AI/ML, knows Python) wants to understand every function. Every build step comes with a plain-Hinglish explanation and a workflow diagram.

## 2. Goals

1. Open Hazel app on phone → say "Hey Hazel" → mascot wakes (Surprised → Listening).
2. Voice command in Hinglish → Hazel extracts **who** (from contacts), **what** (message), **when** (now / "6 baje" / "kal subah" / "30 min baad").
3. Hazel speaks back a confirmation ("Okay! Mummy ko 6 baje call karungi aur bolungi ki khana bana lena. Sahi hai?") → Harshita says haan / nahi.
4. At the time, Hazel triggers a real phone call. Callee hears (Hindi voice):
   "Namaste! Main Hazel hoon, Harshita ki AI assistant. Harshita ne aapko ye message diya hai: <message>." → repeats message once → polite bye.
5. Hazel reports result: delivered / not answered / failed. On no-answer or busy: **retry once after 10 min**, then report.
6. Extra commands: list today's/upcoming calls, cancel a call ("Mummy wali call cancel karo"), call immediately ("abhi Papa ko call karo..."), add/update contact by voice, import contacts from a JSON file. If two contacts match → Hazel asks which one.
7. Only Harshita can use it (PIN).
8. 10 expressions with smooth, cute transitions + phone-style "Calling… <name>" screen.

## 3. Non-goals (decided, not building)

- Laptop floating window (dropped — phone is the face).
- Native Android / Play Store app.
- Calls while phone is off or app is closed (accepted limit, see §5).
- Indian caller number (Twilio trial gives a US +1 number; she accepted for 10 days).
- Own cloud VM (Oracle needs a card — dropped).
- Local / heavy AI models, model training, voice biometrics.
- Commands from outside the app (Telegram etc.) — optional later, not in this build.
- Multi-user.

## 4. Anti-goals (would be failure even if it "works")

- Any API key / token / PIN committed to the public repo.
- A call placed without Harshita's spoken confirmation (except none — even "abhi call karo" confirms first).
- Code she can't follow: frameworks, build tools, clever abstractions.
- Heavy app: slow on a budget Android phone, big downloads.

## 5. Constraints

- **Twilio trial** (no card): $15 credit; US number ~$1.15/mo; calls to Indian mobiles ~$0.0496/min → ~275 min available.
  - Can only call **verified** numbers (each family member verifies once via OTP/call).
  - Every trial call starts with a short Twilio English notice and the callee must **press a key** before Hazel's message plays. Upgrading (paid) removes this. Must be explained to Harshita + in README.
- **App must be open on screen at call time** (browser kills timers of closed tabs). Mitigation: Screen Wake Lock while open, phone on charger; on next open, missed calls are surfaced: "Mummy wali 6 baje ki call miss ho gayi, abhi kar doon?"
- Locked phone cannot hear "Hey Hazel" — she unlocks, taps the Hazel icon, then speaks. (Possible bonus: "Hey Google, open Hazel" may launch the installed web app — test, don't promise.)
- Mic + speech APIs need **HTTPS** → GitHub Pages gives this free.
- Target: Android + Chrome. Timezone Asia/Kolkata.
- Laptop (i3, 8 GB) is only for writing code: no Node.js/Docker required; Twilio Functions edited in the Twilio web console.
- Cost target: ₹0 (trial). Optional paid upgrade, see §7.9.
- Size: whole app on phone ≈ 2–3 MB (mostly wake-word model + face images); nothing installed on laptop.

## 6. Approaches considered

| # | Approach | Trade-off | Verdict |
|---|----------|-----------|---------|
| 1 | Phone web app + own server on Oracle Always Free VM (FastAPI, SQLite, scheduler) | Calls happen even with phone off; Python. But needs card, HTTPS setup (DuckDNS+Caddy), ~1 h server setup | Rejected: card |
| 2 | Phone web app + Render free + cron pings + external DB | No card, but many moving parts, sleeping server, data loss risk | Rejected: fragile |
| 3 | **Everything on phone + Twilio Functions as tiny secret-keeping backend** | ₹0, no card, no server to run; scheduling only while app open | **Picked by Harshita** |

## 7. Architecture (approach 3)

```mermaid
flowchart LR
  subgraph Phone["Android phone — Chrome (GitHub Pages, HTTPS)"]
    UI[Mascot UI\n10 expressions]
    WW[Wake word\n"Hey Hazel"]
    STT[Speech-to-text\nhi-IN]
    TTS[Hazel voice\nspeechSynthesis]
    SM[State machine]
    SCH[Scheduler\n+ localStorage]
  end
  subgraph TF["Twilio Functions (secrets live here)"]
    P[/parse/]
    C[/call/]
    S[/status/]
  end
  G[Gemini API]
  TW[Twilio Voice]
  F((Family phone))
  WW-->SM; STT-->SM; SM-->UI; SM-->TTS; SM-->SCH
  SM-- text + PIN -->P-->G
  SCH-- contact, message + PIN -->C-->TW-->F
  SCH-- callSid + PIN -->S-->TW
```

### 7.1 Phone web app (`web/`) — plain HTML/CSS/JS, no framework, no build step
- `index.html`, `style.css`, `manifest.json` + service worker (installable "Add to Home screen", icon = Hazel).
- JS split into small ES modules, one job each: `state.js` (state machine + expression mapping), `wake.js`, `listen.js` (STT), `speak.js` (TTS), `brain.js` (talks to /parse, confirm logic), `scheduler.js`, `contacts.js`, `api.js` (fetch wrapper adding PIN), `app.js` (wires everything).
- **Storage**: `localStorage` holds contacts, scheduled calls, call history, PIN.
- **Wake word**: Picovoice Porcupine Web (small WASM, runs on phone, custom keyword "Hey Hazel", free personal tier → needs a Picovoice account + AccessKey). Fallback always available: **tap the mascot** to wake.
- **Speech-to-text**: Chrome Web Speech API, `lang="hi-IN"` (handles Hinglish; may return Devanagari — Gemini handles both).
- **Hazel's voice to Harshita**: `speechSynthesis` with a hi-IN voice. Speaking face runs between utterance `onstart`/`onend`.
- **Confirmation (haan/nahi)**: local keyword match, no API call. Yes: haan, ha, han, yes, sahi, theek, ok, kar do. No: nahi, na, no, galat, mat, cancel. Neither → Confused + ask again (max 2 tries, then drop).
- **Wake Lock** while app is open.

### 7.2 Twilio Functions (`functions/`) — 3 endpoints, code kept in repo, pasted into Twilio console
All check header `x-hazel-pin` against env var `HAZEL_PIN`, and set CORS to allow only the GitHub Pages origin (`ALLOWED_ORIGIN`).
- **`/parse`** — input: transcript, current IST time, contact names. Calls Gemini (Flash model, JSON output) → returns:
  `{ intent: schedule_call | call_now | list_calls | cancel_call | add_contact | bye | unknown, contact: string|null, message: string|null, when: ISO-8601 IST|null, phone: string|null }`
  Gemini's message is kept in Hinglish as spoken by Harshita, converted to "bolna ki X" → "X" (third-person-to-message cleanup).
- **`/call`** — input: contact name, phone (E.164), message. Creates Twilio call with **inline TwiML** (`<Say voice="Polly.Aditi" language="hi-IN">` or best available Hindi voice): greeting → message → "Main dobara bolti hoon:" message → "Dhanyavaad, bye!". Returns `callSid`.
- **`/status`** — input: callSid → returns Twilio status + duration.

Env vars (Twilio console, never in repo): `TWILIO` account creds are built into Functions context; `TWILIO_FROM_NUMBER`, `GEMINI_API_KEY`, `HAZEL_PIN`, `ALLOWED_ORIGIN`. Repo has `.env.example` only.

### 7.3 Scheduling & results (phone)
- Scheduled call = `{ id, contactName, phone, message, when, status: pending|calling|delivered|no_answer|failed|missed|cancelled, retryDone, callSid }`.
- Every 15 s while open: due calls → `/call` → poll `/status` every 5 s until final.
- Result mapping: `completed` with duration ≥ 15 s → **delivered** (Excited); `no-answer` / `busy` / `completed` < 15 s → **no_answer** (Sad) → if `!retryDone` schedule +10 min; `failed` / `canceled` → **failed** (Sad).
  (15 s heuristic because trial callee may hang up before pressing the key. Builder may tune.)
- On app open: any `pending` call whose time passed by > 2 min → **missed** → ask "abhi kar doon?".

### 7.4 Contacts
- `contacts.json` format: `[{ "name": "Mummy", "aliases": ["Maa","Mom","मम्मी"], "phone": "+91XXXXXXXXXX" }]`. Import via file picker in a small settings panel; example file `contacts.example.json` in repo.
- Matching in `contacts.js`: Gemini returns the name; code matches case-insensitive against name + aliases; 0 matches → Confused "Ye naam contacts mein nahi mila, kaun?"; 2+ → "Kaun wale? Rahul Sharma ya Rahul Verma?".
- Add by voice: "Hazel, Didi ka number add karo 98…" → confirm → save. Phone normalized to +91 if 10 digits.

### 7.5 State machine → expression map

| State | Face | Enter when | Leaves to |
|---|---|---|---|
| sleeping | Bye (eyes closed) | app opened / after "bye Hazel" / 30 s idle | surprised (wake word / tap) |
| surprised | Surprised | wake word heard (~0.8 s) | listening |
| listening | Listening + sound bars | after surprised / after Hazel asks something | thinking (speech ended) / idle (silence 8 s) |
| thinking | Thinking + "…" bubble | transcript sent to /parse | speaking |
| speaking | Speaking (mouth anim) | any Hazel utterance | next state per flow |
| idle | Idle | awake, nothing happening | listening / sleeping |
| happy | Happy | call scheduled / contact saved / cancelled | idle (2 s) |
| confused | Confused | unknown intent, contact not found, unclear yes/no | listening |
| calling | Calling screen (phone mockup + name) | call started | excited / sad |
| excited | Excited | call delivered | idle |
| sad | Sad | no answer / failed / missed | idle |
| bye | Bye | "bye Hazel" | sleeping |

Transitions: CSS fade + small bounce (≈250 ms), `prefers-reduced-motion` respected.

### 7.6 Art
- Harshita's own images (decided: use these, personal use) are in `web/assets/source/` (separate PNGs, black background, ~800 KB each). Script `tools/make_faces.py` (Pillow) removes the black background (flood fill from edges), trims, resizes to ~360 px, saves WebP to `web/assets/faces/<state>.webp` (target < 40 KB each).
- Mapping: sleeping→`Hazel-sleeping`, idle→`Hazel-greeting-hello`, listening, speaking, surprised, thinking, confused, bye → same-named files, happy→`Hazel full with body`, excited→`hazel-happy-excited`. **Sad** has no image → confused image + CSS (blue tint, droop, tear drop); she can drop in `Hazel-sad.png` later.
- **Mouth movement**: script also makes `speaking-closed.webp` (speaking image with mouth painted closed); app flips open/closed frames ~every 140 ms while TTS plays.
- **3D feel**: CSS only — soft floor shadow, idle breathing (scale), gentle tilt following phone motion/touch, glossy glow, bounce on state change.
- Calling screen: phone-mockup UI built in HTML/CSS (no image).
- `web/assets/source/` stays out of git; README tells forkers to add their own mascot images.

### 7.0 Hosting change (2026-12-12)
Twilio "Limited trial" locks Twilio Functions. Server code moved to **Vercel serverless functions** (`api/call`, `api/status`, `api/parse`, helpers in `lib/hazel.js`, Twilio REST via `fetch`, no SDK). Vercel also hosts `web/` (replaces GitHub Pages). Same origin, so no CORS. Secrets in Vercel env vars: `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `HAZEL_PIN`, `HAZEL_VOICE`, `OWNER_NAME`. Trial = 75 free voice minutes, 30 days, up to 5 verified testers in India.

### 7.6b Language + theme (Harshita, 2026-12-12)
- On-screen UI text (labels, buttons, captions) in **English**.
- **Hazel mirrors her language**: command in English → Hazel replies in English; in Hinglish → replies in Hinglish. `/parse` returns `lang: "en" | "hi"`; `lines.js` holds both versions of every line; speech voice switches en-IN / hi-IN. The phone call greeting follows the same language.
- **Black background** theme with golden glow (light yellow/pink dropped).
- Mouth: SVG overlay with 4 shapes drawn from her 7 reference frames (frames themselves are ~116 px, too small to use directly); flap 150–250 ms.

### 7.7 Voice (cute + easy to understand)
- **On the call**: female Hindi neural voice in Twilio (candidates: Polly Kajal/Aditi, Google hi-IN neural/Chirp HD), slightly slower rate, short sentences, warm phrasing. In Step 2, generate 2–3 sample calls → Harshita picks.
- **On the phone**: best available hi-IN `speechSynthesis` voice, pitch ≈1.2, rate ≈0.95 (cute but clear). Voice picker in settings.
- Hazel's lines are short and cheerful, kept in one file (`web/js/lines.js`) so wording is easy to change.

### 7.8 Exception cases & likely mistakes (all must be handled)
Every error → a matching face + short Hinglish line, never a silent failure or crash.

| Case | Hazel does |
|---|---|
| Mic permission denied | Confused + on-screen steps to allow mic |
| No internet | Sad: "Net nahi chal raha 🥺"; due calls wait and fire when back (if > 2 min late → missed flow) |
| Empty / noise transcript, or false wake | Re-ask once; 8 s silence → idle |
| Hazel hears herself | Mic off while Hazel speaks |
| Gemini error / quota (429) / bad JSON | Retry once; then Confused "Thoda ruk ke phir bolo"; JSON validated against schema |
| "6 baje" without subah/shaam | Pick next upcoming 6:00, confirmation says it explicitly ("shaam 6 baje") so she can correct |
| Time in the past / unclear ("kabhi") | Ask "Kal 6 baje?" / "Kab karun?" |
| Message missing ("Mummy ko call karna") | Ask "Kya bolun Mummy ko?" |
| Message too long (> 300 chars) | Ask to shorten |
| Contact not found / 2+ matches / bad number | Confused + ask (see §7.4); number validated to E.164 |
| Same contact already scheduled near same time | Ask "Pehle se 6 baje ki call hai, ek aur?" |
| "Nahi" at confirm | "Kya galat hai?" → re-listen full command |
| Cancel / list ambiguous | Read options, ask which |
| Two calls due at once | Queue; one at a time |
| Twilio: unverified number (trial, 21219), no balance, India geo permission off, invalid number | Sad + exact plain reason |
| Page refreshed / tab closed mid-call | `callSid` saved; resume status polling on reopen |
| Wrong / missing PIN (401) | Open settings, ask PIN |
| localStorage cleared | Export / import backup button for contacts + calls |
| Twilio trial: callee doesn't press key | Counts as no_answer (≤ 15 s) → retry once |

### 7.9 Paid Twilio (optional upgrade)
Upgrading (min recharge ~$20) removes: verified-numbers-only rule (any number callable, no OTP) and the trial notice + key press. India must be enabled in Twilio Voice Geographic Permissions either way. Code is the same for trial and paid.

## 8. Security
- PIN entered once in settings → localStorage → sent as header; Functions reject without it.
- CORS locked to her GitHub Pages origin.
- Twilio trial can only call verified numbers → limits abuse even if PIN leaked.
- Picovoice AccessKey is client-side by design (Picovoice web SDK); stored in settings, not repo.
- `.gitignore` covers `.env`, `contacts.json`.

## 9. Build order (each step: code + Hinglish explanation + diagram; wait for her "works" before next)
1. **Accounts** — Twilio trial (verify her own number first), Gemini API key (Google AI Studio), Picovoice, GitHub.
2. **First test call** — `/call` Function in Twilio console; trigger via browser/curl → her phone rings with Hazel's message.
3. **Face app** — static page with 10 expressions, transitions, calling screen; state debug buttons; deployed to GitHub Pages, installed on phone.
4. **Voice** — wake word + tap fallback, STT, `/parse`, TTS, confirm loop, call_now.
5. **Scheduling** — scheduler, list/cancel, retry, missed-call handling, results.
6. **Contacts** — import file, add by voice, duplicate handling.
7. **README + polish** — mermaid diagrams, setup guide, costs, limits, MIT license.

## 10. Calls made by Claude (her to check)
- Picovoice Porcupine for wake word (+ tap fallback) instead of Web Speech continuous listening (Android beeps on every restart).
- Twilio console editor instead of Twilio CLI (no Node.js install on laptop).
- localStorage on phone as the only database.
- Gemini Flash model for parsing (free tier).
- 15 s duration heuristic for "delivered"; 30 s idle → sleep; 8 s silence → stop listening.
- MIT license.

## 11. Left to the builder
- Exact CSS animations, sizes, colors (from mascot palette: yellow, brown, rosy pink).
- Exact Gemini prompt wording + few-shot examples (must cover: aaj/kal/parso, subah/dopahar/shaam/raat defaults 9/14/18/21, "X min/ghante baad", "abhi", past time today → ask "kal?").
- Hindi TTS voice choice in Twilio and phone.
- File-level code structure within the modules above.
