# Step 3 — Hazel ka chehra (Face UI) 🐥

## Files aur unka kaam

| File | Kaam |
|---|---|
| `tools/make_faces.py` | Tumhari badi PNGs (5.5 MB) → chhoti transparent WebP (248 KB). Kaala background hatata hai, aur "mouth band" wali extra image banata hai |
| `web/index.html` | Screen ka dhaancha: Hazel, caption, bottom buttons, calling screen, sheets |
| `web/style.css` | Look + animations (claymorphism = soft 3D) |
| `web/js/state.js` | **State machine**: `setState('listening')` → face + pill + animation badal jaate hain |
| `web/js/mascot.js` | `startTalking()` / `stopTalking()` (mouth hilana), `initTilt()` (3D jhukna) |
| `web/js/app.js` | Sab jodta hai |

## State machine (kaunsa face kab)

```mermaid
stateDiagram-v2
  [*] --> sleeping
  sleeping --> surprised: "Hey Hazel" / tap
  surprised --> listening
  listening --> thinking: baat khatam
  listening --> idle: 8 sec chup
  thinking --> speaking: samajh gayi
  thinking --> confused: samajh nahi aaya
  speaking --> listening: sawaal poocha (haan/nahi?)
  speaking --> happy: call set
  happy --> idle
  idle --> calling: call ka time
  calling --> excited: message pahuncha
  calling --> sad: nahi uthaya / fail
  confused --> listening
  excited --> idle
  sad --> idle
  idle --> bye: "bye Hazel"
  bye --> sleeping
```

## Trick samjho

- **Face badalna:** `body` pe `data-state="listening"` lagta hai. CSS us state ke hisaab se animation chalata hai (listening → bars, thinking → "…" bubble, sad → aansu + halka rang). JS sirf ek attribute badalti hai, baaki kaam CSS karti hai. Isliye app halki rehti hai.
- **Smooth transition:** purana face 0.12 sec mein fade out hota hai, naya face aata hai, phir `pop` (chhota bounce).
- **Mouth hilana:** `speaking.webp` (khula) ↔ `speaking-closed.webp` (band) har ~110–190 ms. Thoda random rakha hai taaki robot jaisa na lage.
- **3D feel:** (1) clay jaisi multi-layer shadows, (2) saans lena (`breathe` animation), (3) neeche floor shadow, (4) phone jhukao to Hazel 8° tak ghoomti hai (`deviceorientation`).
- **Accessibility:** phone mein "reduce motion" on hai to animations band ho jaati hain.

## Khud dekho

```powershell
python -m http.server 8000 -d web
```

Browser mein `http://localhost:8000/?debug` kholo → neeche har state ka button hai.
