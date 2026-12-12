// app.js — sab kuch jodne wali file (entry point).
//
//  tap Hazel / mic  ─┐
//  "Hey Hazel"      ─┴→ brain.wake() → sunna → samajhna → confirm → call / schedule
//  har 15 sec        → calls.startScheduler → time hua to call
//  screen on rakhna  → Wake Lock (jab tak koi call baaki hai)

import { setState, preloadFaces, STATES } from './state.js';
import { startTalking, stopTalking, initTilt } from './mascot.js';
import { wake, isBusy, sleepText } from './brain.js';
import { speak, getVoices } from './speak.js';
import { startWakeLoop, stopWakeLoop, canListen } from './listen.js';
import { startScheduler, renderCallList, onAfterScheduledCall } from './calls.js';
import { initSettings, getSettings, getCalls } from './settings.js';
import { upcoming } from './scheduler.js';

preloadFaces();
initTilt();
setState('sleeping', { text: sleepText() });
if (!canListen) setState('sad', { text: 'Please open Hazel in Chrome so it can hear you.' });

// --- Jagana: tap ya mic ---
document.getElementById('mascotBtn').addEventListener('click', () => { startHandsFree(); wake(); });
document.getElementById('micBtn').addEventListener('click', () => { startHandsFree(); wake(); });

// --- Hands-free "Hey Hazel" (Chrome ko pehle ek tap chahiye, isliye pehle tap ke baad shuru) ---
function startHandsFree() {
  if (getSettings().handsFree) startWakeLoop(() => { if (!isBusy()) wake(); });
}

// --- Sheets (list / settings) ---
const open = (id) => { document.getElementById(id).hidden = false; };
document.getElementById('listBtn').addEventListener('click', () => { renderCallList(); open('listSheet'); });
document.getElementById('settingsBtn').addEventListener('click', () => open('settingsSheet'));
document.querySelectorAll('.sheet').forEach((s) => {
  s.addEventListener('click', (e) => { if (e.target === s || e.target.closest('[data-close]')) s.hidden = true; });
});

getVoices().then((voices) => initSettings({
  voices,
  onTestVoice: async () => {
    setState('speaking', { text: 'Hi Harshita! Main Hazel hoon. Kya haal hai?' });
    await speak('Hi Harshita! Main Hazel hoon. Kya haal hai?');
    setState('idle', { text: sleepText() });
  },
  onHandsFreeChange: (on) => (on ? startHandsFree() : stopWakeLoop()),
}));
renderCallList();

// --- Scheduled calls ---
startScheduler({ isFree: () => !isBusy() });
onAfterScheduledCall(() => setTimeout(() => { if (!isBusy()) setState('sleeping', { text: sleepText() }); }, 3000));

// --- Screen on rakho jab koi call baaki ho (warna phone so jaata hai aur call time pe nahi lagti) ---
let lock = null;
async function keepAwake() {
  const need = upcoming(getCalls()).some((c) => c.status === 'pending');
  try {
    if (need && !lock && 'wakeLock' in navigator && document.visibilityState === 'visible') {
      lock = await navigator.wakeLock.request('screen');
      lock.addEventListener('release', () => { lock = null; });
    } else if (!need && lock) {
      await lock.release();
      lock = null;
    }
  } catch { /* battery saver etc. — chhod do */ }
}
document.addEventListener('visibilitychange', keepAwake);
document.addEventListener('hazel:calls-changed', keepAwake);
setInterval(keepAwake, 60000);
keepAwake();

// --- Offline install (PWA) ---
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

// --- ?debug — har state ka button, design check karne ke liye ---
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
    };
    box.append(b);
  }
}
