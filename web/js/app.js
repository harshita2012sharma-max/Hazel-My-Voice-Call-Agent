// app.js — sab kuch jodne wali file (entry point). Abhi: face UI + debug. Voice Step 4 mein judegi.
import { setState, preloadFaces, STATES } from './state.js';
import { startTalking, stopTalking, initTilt } from './mascot.js';

preloadFaces();
initTilt();
setState('sleeping', { text: 'Mujhe tap karo ya "Hey Hazel" bolo' });

// Sheets (list / settings) khol-band
const open = (id) => { document.getElementById(id).hidden = false; };
document.getElementById('listBtn').addEventListener('click', () => open('listSheet'));
document.getElementById('settingsBtn').addEventListener('click', () => open('settingsSheet'));
document.querySelectorAll('.sheet').forEach((s) => {
  s.addEventListener('click', (e) => { if (e.target === s || e.target.closest('[data-close]')) s.hidden = true; });
});

// ?debug — har state ka button, design check karne ke liye
if (new URLSearchParams(location.search).has('debug')) {
  const box = document.getElementById('debug');
  box.hidden = false;
  for (const name of Object.keys(STATES)) {
    const b = document.createElement('button');
    b.textContent = name;
    b.onclick = () => {
      stopTalking();
      setState(name, { text: `State: ${name}`, contact: 'Mummy' });
      if (name === 'speaking') setTimeout(startTalking, 150);
      if (name === 'calling') setTimeout(() => setState('excited', { text: 'Yay! Message pahunch gaya.' }), 3000);
    };
    box.append(b);
  }
}
