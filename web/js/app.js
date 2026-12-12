// app.js — sab kuch jodne wali file (entry point).
//
//  tap Hazel / mic  ─┐
//  "Hey Hazel"      ─┴→ brain.wake() → sunna → samajhna → confirm → call / schedule
//  har 15 sec        → calls.startScheduler → time hua to call
//  screen on rakhna  → Wake Lock (jab tak koi call baaki hai)

import { setState, preloadFaces, STATES } from './state.js';
import { startTalking, stopTalking, initTilt } from './mascot.js';
import { wake, isBusy, sleepText, submitTyped } from './brain.js';
import { speak, getVoices } from './speak.js';
import { startWakeLoop, stopWakeLoop, canListen } from './listen.js';
import { startScheduler, renderCallList, onAfterScheduledCall } from './calls.js';
import { initSettings, getSettings, getCalls, getContacts, setVerified, saveSettings } from './settings.js';
import { health, ApiError } from './api.js';
import { upcoming } from './scheduler.js';

preloadFaces();
initTilt();
setState('sleeping', { text: sleepText() });
if (!canListen) setState('sad', { text: 'Please open Hazel in Chrome so it can hear you.' });

// --- Jagana: tap ya mic ---
document.getElementById('mascotBtn').addEventListener('click', () => { startHandsFree(); wake(); });
document.getElementById('micBtn').addEventListener('click', () => { startHandsFree(); wake(); });

// --- Type karke bolna (side ka keyboard button) ---
const typeForm = document.getElementById('typeForm');
const typeInput = document.getElementById('typeInput');
const typeBtn = document.getElementById('typeBtn');
const showType = (on) => {
  typeForm.hidden = !on;
  typeBtn.setAttribute('aria-expanded', String(on));
  if (on) typeInput.focus();
};
typeBtn.addEventListener('click', () => showType(typeForm.hidden));
// Mic fail ho to brain.js type box khulwata hai
document.addEventListener('hazel:type', () => showType(true));
typeForm.addEventListener('submit', (e) => {
  e.preventDefault();
  submitTyped(typeInput.value);
  typeInput.value = '';
  showType(false);       // box band, Hazel dikhe
});
typeInput.addEventListener('keydown', (e) => { if (e.key === 'Escape') showType(false); });
// bahar tap kiya aur kuch likha nahi → box band
typeInput.addEventListener('blur', () => setTimeout(() => { if (!typeInput.value.trim() && document.activeElement !== typeInput) showType(false); }, 200));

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

// --- "Check setup": PIN, Twilio, Gemini, verified numbers — sab ek tap mein ---
document.getElementById('checkBtn').addEventListener('click', async () => {
  const form = document.getElementById('settingsForm');
  const pin = form.pin.value.trim();
  if (/^\d{4,8}$/.test(pin)) saveSettings({ pin });
  const ul = document.getElementById('checkList');
  ul.hidden = false;
  ul.innerHTML = '<li>Checking…</li>';
  const row = (ok, text) => `<li class="${ok ? 'ok' : 'bad'}">${ok ? '✓' : '✗'} ${text}</li>`;
  const rows = [row(navigator.onLine, navigator.onLine ? 'Internet' : 'No internet'),
    row(canListen, canListen ? 'Microphone / speech (Chrome)' : 'This browser cannot listen — use Chrome')];
  try {
    const h = await health();
    rows.push(row(true, 'PIN'));
    rows.push(row(h.twilio.ok, h.twilio.ok ? 'Twilio login' : h.twilio.message));
    rows.push(row(h.from.ok, h.from.ok ? 'Twilio number' : 'TWILIO_FROM_NUMBER missing'));
    rows.push(row(h.gemini.ok, h.gemini.ok ? `Gemini (${(h.gemini.ms / 1000).toFixed(1)}s)` : h.gemini.message));
    if (h.verified?.length) {
      setVerified(h.verified);
      const bad = getContacts().filter((c) => !h.verified.includes(c.phone));
      rows.push(row(!bad.length, bad.length ? `Not verified in Twilio: ${bad.map((c) => c.name).join(', ')}` : 'All contacts verified in Twilio'));
    }
    if (!getContacts().length) rows.push(row(false, 'No contacts yet — add one below'));
  } catch (e) {
    const why = e instanceof ApiError ? { pin: 'Wrong PIN', setup: 'Enter your PIN first', net: 'No internet', timeout: 'Server too slow, try again' }[e.kind] || e.message : 'Check failed';
    rows.push(row(false, why));
  }
  ul.innerHTML = rows.join('');
});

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
