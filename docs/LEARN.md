# Hazel ko samjho: basics se poora system 📚

Ye guide Harshita ke liye hai: Hazel **kaise bani, kyun aise bani, kaunsi file kya karti hai, har function kya karta hai**, aur **aage kya karna hai**.

**Kaise padhein:** upar se neeche, ek baar mein ek part. Har part ke baad us file ko VS Code mein kholke saath-saath padho. Code mein bhi Hinglish comments hain.

---

## Part 0: Ek line mein Hazel

> Phone pe tum bolti ho, **phone ki app** baat sunti hai, **server** (Vercel) Gemini AI se poochhta hai ki matlab kya hai, phir Twilio se asli phone call lagwata hai, aur Twilio call pe Hazel ki awaaz mein message bolta hai.

---

## Part 1: Basics (pehle ye concepts)

### 1.1 Frontend vs Backend

| | Frontend (app) | Backend (server) |
|---|---|---|
| Kahan chalta hai | Tumhare phone ke Chrome mein | Vercel ke computer pe (cloud) |
| Folder | `web/` | `api/` + `lib/` |
| Kya karta hai | Mascot, sunna, bolna, buttons, contacts save | Secret keys rakhna, Gemini aur Twilio ko call karna |
| Kaun dekh sakta hai | Koi bhi (code browser mein khulta hai) | Koi nahi (code aur keys chhupe rehte hain) |

**Golden rule:** secret keys kabhi frontend mein nahi jaati, kyunki phone ka code koi bhi khol ke padh sakta hai. Isliye backend banaya.

### 1.2 Web app, PWA aur "install"

- Hazel ek **website** hai (HTML + CSS + JavaScript).
- **PWA** (Progressive Web App) = website jo phone pe app ki tarah install ho jaaye. Uske liye 2 files chahiye:
  - `manifest.json`: app ka naam, icon, rang
  - `sw.js` (service worker): app ko tez kholta hai aur files cache karta hai

### 1.3 API, HTTP aur JSON

- **API** = server ka ek "darwaza" jahan app sawaal bhejti hai, jaise `/api/call`.
- **HTTP POST** = data bhejne ka tarika.
- **JSON** = data likhne ka format: `{"to": "+91…", "message": "khana bana lena"}`
- **Status code** = jawab ka number: `200` theek, `400` input galat, `401` PIN galat, `404` mila nahi, `502` aage wali service (Twilio/Gemini) fail.

```mermaid
sequenceDiagram
  participant App as Phone app
  participant API as /api/call
  App->>API: POST {to, message} + header x-hazel-pin
  API-->>App: 200 {callSid: "CA…"}  ya  401 {error: "pin"}
```

### 1.4 Environment variables (secrets)

Keys code mein nahi likhte. Vercel ki **Environment Variables** mein rakhte hain, aur code unhe `process.env.GEMINI_API_KEY` se padhta hai. GitHub pe code public hai, phir bhi keys safe hain.

### 1.5 Serverless (Vercel)

Normal server 24 ghante chalta hai. **Serverless** mein `api/call.js` jaisi har file ek function hoti hai, jo sirf request aane pe chalti hai aur jawab deke so jaati hai. Free aur bina maintenance ke.

### 1.6 Twilio aur TwiML

- **Twilio** = company jiske paas phone numbers hain. Hum unke **REST API** se bolte hain "is number pe call lagao".
- **TwiML** = Twilio ki script, XML mein, jaise `<Say>Namaste…</Say>`. Call uthte hi Twilio ise padhta hai aur **text-to-speech** se bolta hai. Awaaz `Polly.Kajal-Neural` hai, Amazon ki Indian female awaaz.

### 1.7 Gemini (LLM) aur prompt

- **LLM** = AI jo text samajhta hai. Hum Gemini ko ek **prompt** bhejte hain: rules + 36 example sentences + tumhari baat.
- Gemini **JSON** lautata hai: `{"intent":"schedule_call","contact":"Mummy","message":"khana bana lena","when":"2026-12-12T18:00:00+05:30","lang":"hi"}`
- Is technique ko **few-shot prompting** kehte hain: examples dikhake sikhana.

### 1.8 Browser ki speech APIs

- **SpeechRecognition** = awaaz se text (Chrome, Google ke server se).
- **speechSynthesis** = text se awaaz (phone ki apni TTS).

### 1.9 JavaScript ke zaroori concepts

| Concept | Matlab | Hazel mein kahan |
|---|---|---|
| `import` / `export` (ES modules) | ek file ka function doosri file mein use karna | har file |
| `async` / `await` | jo kaam time lete hain (network, bolna) unka intezaar | `brain.js`, `calls.js` |
| `Promise` | "baad mein jawab milega" ka vaada | `speak()`, `listenOnce()` |
| `Promise.race` | jo pehle khatam ho wo jeete | bolna vs type karna (`hear()`) |
| `fetch` | internet pe request bhejna | `api.js`, `lib/hazel.js` |
| `localStorage` | phone ke browser mein data save | `store.js` |
| DOM | HTML elements ko JS se badalna | `state.js`, `settings.js` |
| Pure function | input se output, bahar kuch nahi badalta, isliye test karna aasaan | `scheduler.js`, `contacts.js` |

### 1.10 Git, GitHub, Vercel

```mermaid
flowchart LR
  L[Laptop pe code] -- git commit --> G1[Local history]
  G1 -- git push --> GH[GitHub repo]
  GH -- auto deploy --> V[Vercel: hazel-neon.vercel.app]
  V --> P[Phone app]
```

---

## Part 2: Humne kya kiya (journey)

| # | Step | Kya hua / kya seekha |
|---|---|---|
| 1 | Idea + design | Phone-first app, mascot ke 12 moods, PIN se lock. Spec: `docs/superpowers/specs/` |
| 2 | Faces | Tumhari PNG images se `tools/make_faces.py` ne black background hataya aur choti WebP banayi (~20 KB each) |
| 3 | Twilio account | Free "Limited trial", US number, verified testers |
| 4 | Pehla backend | Twilio Functions pe banaya, par trial mein **locked** nikla, to **Vercel** pe shift kiya |
| 5 | API key | Auth Token ki jagah **API key (SK…)**. Leak ho to sirf wo key delete karni padti hai |
| 6 | Pehli call fail | Trial `Twiml`, `Timeout`, `Method` parameters nahi maanta. Script ko apne link `/api/twiml` pe rakha (signed) |
| 7 | Voice loop | Sunna, samajhna, confirm, call, schedule, list, cancel |
| 8 | Slow jawab | Gemini 29 sec le raha tha. Tez model `flash-lite-latest` lagaya, "thinking" band kiya, ab **0.6 sec** |
| 9 | 404 | Purane model naam band ho gaye the. "-latest" naam use kiye |
| 10 | 573002 | Number trial mein verified tester nahi tha. "Check setup" button banaya |
| 11 | 3D look | 12 layers ki motai, turntable, udte Zzz, halki chamak |
| 12 | Typing | ⌨️ button, bolne ka backup |
| 13 | README + ye guide | Open source ready |

**Sabse bada sabak:** har error ke liye pehle **logs** dekho (Vercel → Logs). Wahan asli wajah likhi hoti hai.

---

## Part 3: Poora system ek nazar mein

```mermaid
flowchart TB
  subgraph PHONE["📱 web/ (frontend)"]
    app[app.js: sab jodta hai]
    brain[brain.js: baat-cheet]
    listen[listen.js: sunna]
    speak[speak.js: bolna]
    calls[calls.js: call + scheduler]
    apijs[api.js: server se baat]
    settings[settings.js: PIN, contacts]
    state[state.js + mascot.js: face, 3D, mouth]
    logic[scheduler.js, contacts.js, confirm.js, timefmt.js, lines.js: pure logic]
    store[store.js: localStorage]
  end
  subgraph SERVER["☁️ api/ + lib/ (backend)"]
    parse[parse.js]
    call[call.js]
    status[status.js]
    twiml[twiml.js]
    health[health.js]
    lib[lib/hazel.js: helpers]
  end
  app --> brain
  brain --> listen & speak & apijs & calls & logic
  calls --> apijs
  settings --> store
  apijs -->|HTTPS + PIN| parse & call & status & health
  parse --> lib --> GEM[Gemini]
  call --> lib --> TW[Twilio]
  TW -->|script padhta hai| twiml
```

---

## Part 4: Ek command ka poora safar

> "Mummy ko 6 baje call karna, bolna khana bana lena"

1. **Tap:** `app.js` mein click event aata hai, `brain.wake()` chalta hai.
2. `session()` busy flag lagata hai. `say("Haan ji? Boliye!")` mein `speak.js` bolta hai aur mouth hilta hai.
3. `hear()` mein `listen.listenOnce()` mic kholta hai. Bolte-bolte caption update hota hai.
4. `handle(text)` → `understand(text)` → `api.parse()` → server `/api/parse` → Gemini → JSON.
5. Intent `schedule_call` hai, to `doCall(p)`:
   - `resolveContact("Mummy")` contacts mein dhundhta hai. 2 mile to poochta hai "kaun wale?"
   - time beet gaya ho to `pastTime` poochta hai, aur `findDuplicate` same call pehle se hone ka check karta hai.
   - `askYesNo("…Sahi hai?")`, phir `classifyYesNo("haan")` = `yes`.
6. `newCall()` banata hai, `addCall()` save karta hai, aur Hazel bolti hai "Done!".
7. **6:00 baje:** `startScheduler` har 15 sec `dueCalls()` dekhta hai, aur call due ho to `runCall(call)`.
8. `runCall`: calling screen dikhata hai, `api.placeCall()` server ko bhejta hai, `/api/call` signed link banata hai, aur Twilio call lagata hai.
9. Twilio `/api/twiml?...&sig=...` se script padhta hai aur Mummy ko awaaz sunata hai.
10. App har 4 sec `api.callStatus()` poochti hai. `outcomeFromStatus()` batata hai `delivered`, `no_answer` ya `failed`.
11. `applyOutcome()`: na uthaya to 10 min baad ek retry call. Hazel excited ya sad face ke saath result bolti hai.

---

## Part 5: Backend, file by file

### 5.1 `lib/hazel.js`: helpers (sabse important file)

| Function | Kya karta hai | Kyun |
|---|---|---|
| `INTENTS` | 7 kaam ki list: schedule_call, call_now, list_calls, cancel_call, add_contact, bye, unknown | Gemini inke alawa kuch na de |
| `MAX_MESSAGE` | 300 | Lamba message call pe bura lagta hai |
| `checkPin(headers, pin)` | Request header `x-hazel-pin` sahi hai? | Sirf tum use kar pao |
| `escapeXml(s)` | `&`, `<`, `>` jaise characters ko safe banata hai | Message mein `&` ho to TwiML toot na jaaye (injection se bachav) |
| `buildCallTwiml(message, {owner, voice, lang})` | Call ki script: greeting, message, 1 sec pause, message dobara, bye. English ya Hinglish | Twilio yahi bolta hai |
| `validateParsed(obj)` | Gemini ka JSON check: intent sahi? time `+05:30` format? message ≤ 300? | AI galti kare to app crash na ho |
| `EXAMPLES` + `buildParsePrompt(...)` | Rules + examples + abhi ka time + contact names + tumhari baat jodke prompt | Few-shot prompting |
| `explainTwilioError(code)` | Error code se Hinglish wajah, jaise 573002 = "verified tester nahi" | Code number kisi ko samajh nahi aata |
| `sign(secret, payload)` | HMAC-SHA256 signature | Link asli hai, ye saabit karna |
| `buildTwimlUrl(base, {...})` | `/api/twiml?m=…&lang=…&exp=…&sig=…` banata hai, 24 ghante valid | Trial `Twiml` param nahi leta, isliye link dete hain |
| `readTwimlQuery(query, {...})` | Link check: signature sahi? expire to nahi? | Koi bahar wala fake script na chala sake |
| `twilioCreds(env)` | API key (SK) ho to wo, warna Auth Token | Dono tarike chalein |
| `twilioCreateCall({...})` | Twilio REST: `POST /Calls.json` with To, From, Url. `callSid` lautata hai | Asli call |
| `twilioFetchCall({...})` | `GET /Calls/CA….json` se status aur duration | Call ka haal |
| `twilioError(r)` | Twilio ka error JSON padhke `err.code` aur message banata hai | Sahi wajah dikhe |
| `guard(req, res)` | Sirf POST + sahi PIN, warna 405/401 | Har API ka darwaza |

`fetchImpl = fetch` parameter tests ke liye hai: test mein nakli `fetch` de dete hain, taaki asli call na lage.

### 5.2 `api/` files: har file ek URL

| File | URL | Input | Output | Steps |
|---|---|---|---|---|
| `parse.js` | `/api/parse` | `{transcript, nowIso, contactNames}` | `{intent, contact, message, when, phone, lang}` | guard → input check → prompt → Gemini (`flash-lite-latest`, 9 sec max, fail ho to doosra model/setting) → `validateParsed` → JSON |
| `call.js` | `/api/call` | `{to, message, lang}` | `{callSid}` | guard → number format `+91…` check → message check → `buildTwimlUrl` → `twilioCreateCall` |
| `status.js` | `/api/status` | `{callSid}` | `{status, duration}` | guard → `CA` + 32 hex check → `twilioFetchCall` |
| `twiml.js` | `/api/twiml?...` | link ki query | XML script | `readTwimlQuery` (signature) → `buildCallTwiml`. PIN nahi, kyunki Twilio PIN nahi bhej sakta. Isliye signature hai |
| `health.js` | `/api/health` | `{}` | `{twilio, gemini, from, verified}` | Twilio login + verified numbers, Gemini test + time |

### 5.3 Config files

| File | Kaam |
|---|---|
| `vercel.json` | `web/` website hai. Security headers bhi |
| `.vercelignore` | Vercel pe kya upload nahi karna (tests, source images, `.env`) |
| `.gitignore` | GitHub pe kya nahi jaana (`.env`, `contacts.json`, source images, `.vercel`) |
| `package.json` | `"type": "module"` (import/export), `npm test` |

---

## Part 6: Frontend, file by file

### 6.1 `app.js`: entry point (sab jodta hai)
- Shuru mein `preloadFaces()`, `initTilt()` aur `setState('sleeping')`.
- **Events:** mascot/mic pe tap `wake()` chalata hai. ⌨️ button `showType()` se type box kholta hai, aur submit pe `submitTyped()`.
- `startHandsFree()` setting on ho to "Hey Hazel" loop shuru karta hai.
- **Check setup** button `health()` call karke ✓/✗ list dikhata hai, aur `setVerified()` se contacts pe ⚠ lagta hai.
- `startScheduler()` har 15 sec due calls dekhta hai.
- `keepAwake()` call baaki ho to **Wake Lock** se screen on rakhta hai.
- `serviceWorker.register('sw.js')` install support deta hai.
- `?debug` har mood ka button dikhata hai.

### 6.2 `brain.js`: dimaag (baat-cheet)

| Function | Kaam |
|---|---|
| `isBusy()` | Session ya call chal rahi hai? |
| `T()` | Abhi ki language ki lines (English/Hinglish) |
| `say(text, state)` | Face badlo, caption dikhao aur bolo |
| `ask(text)` | Bolo aur jawab suno |
| `hear()` | Mic aur type box dono ka intezaar. **`Promise.race`**: jo pehle aaye wahi jawab |
| `submitTyped(text)` | Type ki hui baat: Hazel sun rahi ho to jawab, warna nayi command |
| `askYesNo(q)` | 2 baar tak haan/nahi poochho |
| `understand(text)` | `/api/parse`. Language yaad rakhti hai |
| `resolveContact(name)` | Naam se contact. Kai mile to "kaun wale?" |
| `doCall(p)` | Message/time/duplicate check, confirm, phir call now ya schedule |
| `doList()` | Aane wali calls bolo aur list kholo |
| `doCancel(p)` | Us contact ki agli pending call cancel |
| `doAddContact(p)` | Number check, confirm, save |
| `handle(text)` | Intent ke hisaab se upar wale function (switch) |
| `checkMissed()` | App band thi aur call chhoot gayi? To "abhi kar doon?" |
| `session(fn)` | Busy flag, PIN check, error handling, aakhir mein so jaana |
| `wake()` | Jaagna, phir missed check, phir "Haan ji?", phir handle |
| `sleepText()` | So rahi Hazel ke neeche ka text, aur agli call |

### 6.3 `listen.js`: sunna

| Function | Kaam |
|---|---|
| `canListen` | Browser mein SpeechRecognition hai? |
| `make(continuous)` | Recognizer banao (language `en-IN` ya `hi-IN`) |
| `listenOnce()` | Ek baar suno. Speech service fail ho to 1 baar retry |
| `listenRaw()` | Asli kaam: interim results se caption, error ke kism (`mic`, `net`) |
| `isWakeWord(text)` | "hazel / hazal / हेज़ल" suna? (regex) |
| `startWakeLoop(onWake)` | Lagatar suno. Chrome ruke to dobara start |
| `stopWakeLoop()`, `stopAll()` | Sunna band |

### 6.4 `speak.js`: bolna

| Function | Kaam |
|---|---|
| `getVoices()` | Phone ki saari awaazein (thodi der se load hoti hain) |
| `pickVoice()` | Settings wali awaaz, warna Indian English, warna Hindi |
| `speak(text)` | Bolo. Shuru pe `startTalking()`, end pe `stopTalking()`. Android pe "end" na aaye to safety timer |
| `stopSpeaking()` | Turant chup |

### 6.5 `calls.js`: call lagana + scheduler

| Function | Kaam |
|---|---|
| `errorLine(err, lang)` | Error ka kism se Hazel ki line (net, pin, timeout…) |
| `addCall(call)` | List mein jodo |
| `runCall(call)` | Calling screen, `placeCall`, phir har 4 sec `callStatus` (max 4 min), phir `applyOutcome` aur result bolo. `busy` flag se ek waqt pe ek call |
| `startScheduler({isFree})` | `setInterval` 15 sec, `dueCalls`, `runCall` |
| `renderCallList()` | "Upcoming / Past calls" sheet, Cancel button. List mein last 15 dikhte hain, history max 100 rakhte hain |

### 6.6 `api.js`: server se baat
- `post(path, body)` PIN header lagata hai, 20 sec timeout (`AbortController`), aur errors ko kism mein baanta hai: `setup`, `pin`, `net`, `timeout`, `server`.
- `parse()`, `placeCall()`, `callStatus()`, `health()` ek line ke wrappers hain.

### 6.7 `settings.js`: settings aur data
- `getSettings` / `saveSettings`, `getContacts` / `saveContacts`, `getCalls` / `saveCalls`: localStorage ke upar.
- `renderContacts()` list aur delete button. ⚠ dikhata hai agar number verified nahi.
- `initSettings()` form ke saare events: PIN (4–8 digit check), voice, contact add, JSON import, backup download/restore (**PIN backup mein nahi jaata**).
- `setVerified()` / `isVerified()`: Check setup ka result.

### 6.8 Pure logic files (tests inhi ke hain)

| File | Functions | Kaam |
|---|---|---|
| `scheduler.js` | `newCall`, `dueCalls`, `missedCalls`, `outcomeFromStatus`, `updateCall`, `applyOutcome`, `findDuplicate`, `upcoming` | Calls ka hisaab. Rules: 2 min late = missed, 15 sec baat = delivered, 10 min baad 1 retry, ±15 min = duplicate |
| `contacts.js` | `normalizePhone`, `matchContacts`, `upsertContact` | `098765…`, `91 98…`, `+91…` sabko `+91XXXXXXXXXX` banana. Exact naam pehle, phir partial |
| `confirm.js` | `classifyYesNo` | Bina AI ke haan/nahi: words ki list. Dono mile = unclear (galti se call nahi lagegi) |
| `timefmt.js` | `describeWhen`, `describeWhenEn`, `whenText`, `nowIstIso` | "aaj shaam 6 baje" / "today at 6 PM". Hamesha India time |
| `lines.js` | `L`, `EN`, `lines(lang)` | Hazel ki saari lines dono languages mein. Wording badalni ho to sirf ye file |
| `store.js` | `load`, `save` | localStorage + try/catch (kharab data pe crash nahi) |

### 6.9 Face aur 3D: `state.js`, `mascot.js`, `style.css`
- `state.js`: `STATES` (12 moods mein se har mood ka face aur label), `preloadFaces()`, `setState()` (face badlo, fade/pop, calling screen), `buildDepth()` (**12 copies** face ki, har ek 1.5px peeche aur gehri brown, ghoomne pe motai dikhti hai).
- `mascot.js`: `nextShape()` (mouth ke 4 shapes random, same shape lagatar nahi), `startTalking` / `stopTalking` (150–250 ms), `initTilt()` (phone jhukao ya ungli ghumao to 3D tilt).
- `style.css`: `@property --s` turntable (±24°), roshni aur parchhai saath chalti hai, udte Zzz, har mood ki animation, `prefers-reduced-motion` support.

### 6.10 `sw.js` aur `manifest.json`
- **Network-first:** naya version turant mile, net na ho to cache. `/api/*` kabhi cache nahi hota.
- `CACHE = 'hazel-vN'`: har badlav pe number badhao, taaki phone purani files hata de.

---

## Part 7: Tools aur tests

- `tools/make_faces.py` (Python + Pillow):
  - `remove_black_background` (flood fill), `keep_largest` (Zzz jaise alag tukde hatao), `fit` (360px canvas, neeche se aligned)
  - `erase_mouth` (speaking face se mouth hatao, SVG mouth lagane ke liye), `make_icon`
- `tests/`: **62 tests**, chalane ke liye `npm test`
  - `lib.test.mjs`: PIN, script, prompt, signed link, Twilio wrappers (nakli fetch)
  - `handlers.test.mjs`: API files nakli request/response ke saath
  - `logic.test.mjs`: scheduler, contacts, haan/nahi, time, lines
  - `faces.test.mjs`: images hain aur halki hain

---

## Part 8: Security (kya aur kyun)

| Khatra | Bachav |
|---|---|
| Koi tumhara link khol ke calls lagaye | Har API pe **PIN** (`guard`) |
| Keys chori | Keys sirf Vercel env mein, frontend mein kabhi nahi |
| Koi fake call script banaye | `/api/twiml` link pe **HMAC signature** + 24 ghante expiry |
| Message mein `<`, `&` se script todna | `escapeXml` |
| Galti se call | Hamesha "Sahi hai?" + saaf "haan" |
| Twilio key leak | API key (SK) use ki, sirf wo delete karo |
| Backup file mein PIN | PIN backup se bahar rakha |

---

## Part 9: Aage kya (next steps)

**Abhi (free trial ke saath):**
1. Mummy, Papa, Didi ke number **verified tester** banao (max 5).
2. Ek din asli use karo, aur jo ajeeb lage note karo.

**Chhote improvements (seekhne ke liye achhe):**
- `lines.js` mein Hazel ki lines apne style mein badlo. Sabse aasaan pehla change.
- `scheduler.js` mein `RETRY_AFTER` 10 se 5 minute karo, aur test bhi update karo.
- Naya intent: "Mummy ko har roz 9 baje yaad dilana" (repeat calls).
- Contacts mein photo.

**Bade upgrades:**
- **Twilio paid** (~$20): Indian caller number (KYC ke saath), trial notice gayab, kisi ko bhi call.
- **App band ho tab bhi call:** scheduler ko server pe le jao (Vercel Cron + database jaise Upstash Redis). Abhi app khuli honi chahiye, kyunki scheduler phone pe chalta hai.
- **Call pe 2-way baat:** Twilio `<Gather>` se saamne wale ka jawab sunna ("Mummy ne kaha: theek hai").
- **Better wake word:** Picovoice Porcupine se offline "Hey Hazel", bina beep.

---

## Part 10: Practice (khud karke seekho)

1. `node --test "tests/*.test.mjs"` chalao. Phir `confirm.js` mein "haan" YES list se hatao aur dekho kaunsa test fail hota hai. Wapas lagao.
2. `lines.js` mein `wake: 'Haan ji? Boliye!'` badlo, `git commit`, `git push`, aur 1 minute baad phone pe naya dekho.
3. `lib/hazel.js` ke `EXAMPLES` mein ek naya Hinglish example jodo, jaise "Nani ko raat 8 baje bolna dawai le lo".
4. Vercel → project → **Logs** kholo, Hazel se ek command bolo, aur `parse try … ms` line dhundho.
5. Browser mein `hazel-neon.vercel.app/?debug` kholo aur har mood dekho. `style.css` mein `turn 11s` ko `6s` karke dekho kya badla.

Koi part samajh na aaye to us file aur function ka naam leke poochho. 💛
