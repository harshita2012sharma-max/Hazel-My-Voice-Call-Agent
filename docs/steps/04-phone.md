# Step 4: Hazel on your phone 📱

## Install (one time)

1. On the phone, open **Chrome** and go to **https://hazel-neon.vercel.app**
2. Chrome menu **⋮** → **Add to Home screen** → **Install**. Hazel now has her own icon.
3. Open Hazel → ⚙️ **Settings**:
   - **Secret PIN**: the same PIN you put in Vercel as `HAZEL_PIN` → **Save**
   - **I will speak in**: English / Hinglish (Roman letters)
   - **Test voice** → pick the voice you like → **Save**
   - **Contacts**: add Mummy, Papa… (name + 10-digit number + other names like "Maa, Mom")
4. Tap Hazel once. Chrome asks for the **microphone** → **Allow**.

> Twilio trial: Hazel can only call numbers you verified in Twilio (max 5). Each call starts with a short English trial notice; the person presses any key, then Hazel speaks.

## Use

```mermaid
sequenceDiagram
  participant H as Harshita
  participant Z as Hazel app
  participant G as /api/parse (Gemini)
  participant C as /api/call (Twilio)
  H->>Z: tap Hazel (or "Hey Hazel")
  Z->>H: "Haan ji? Boliye!"
  H->>Z: "Mummy ko 6 baje bolna khana bana lena"
  Z->>G: text + time + contact names
  G-->>Z: {schedule_call, Mummy, "khana bana lena", 18:00, lang hi}
  Z->>H: "Mummy ko aaj shaam 6 baje call karungi… Sahi hai?"
  H->>Z: "Haan"
  Note over Z: 6:00 PM (app open)
  Z->>C: call Mummy
  C-->>Z: ringing → completed
  Z->>H: "Yay! Mummy ne call uthaya…"
```

| Say | Hazel does |
|---|---|
| "Papa ko abhi call karo, bolna main late aaungi" | asks to confirm, calls now |
| "Call Mom at 6 pm and tell her I will be late" | schedules, replies in English |
| "aaj ki calls batao" / "What calls do I have" | reads the list |
| "Mummy wali call cancel karo" | cancels it |
| "Didi ka number save karo 98765 43210" | confirms and saves the contact |
| "bye Hazel" | goes to sleep |

Hazel replies in the language you used. If nobody picks up, she tries once more after 10 minutes.

## Rules to remember

- **Keep Hazel open** (screen on) for scheduled calls. The app keeps the screen awake while a call is pending. If the app was closed at call time, Hazel asks "missed… call now?" next time you open her.
- **Hands-free "Hey Hazel"** (Settings): works only while the app is open; Chrome may beep each time it restarts listening. Tapping always works.
- Every call needs your clear **"haan / yes"** first, so Hazel never calls by mistake.

## Code map

| File | Job |
|---|---|
| `js/brain.js` | the conversation: wake → listen → understand → confirm → act |
| `js/listen.js` | speech-to-text, "Hey Hazel" loop |
| `js/speak.js` | Hazel's voice + mouth movement |
| `js/calls.js` | place call, poll status, retry, scheduler, calls list |
| `js/api.js` | talks to `/api/*` with your PIN |
| `js/settings.js` | PIN, voice, contacts, backup (saved on the phone only) |
| `sw.js`, `manifest.json` | install as an app |
