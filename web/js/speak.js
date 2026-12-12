// speak.js — Hazel bolti hai (phone ki apni text-to-speech awaaz). Bolte waqt mouth hilta hai.

import { startTalking, stopTalking } from './mascot.js';
import { getSettings } from './settings.js';

const synth = globalThis.speechSynthesis;

/** Phone ki saari awaazein (thoda ruk ke load hoti hain) */
export function getVoices() {
  return new Promise((resolve) => {
    if (!synth) return resolve([]);
    const v = synth.getVoices();
    if (v.length) return resolve(v);
    const done = () => resolve(synth.getVoices());
    synth.addEventListener('voiceschanged', done, { once: true });
    setTimeout(done, 1500);
  });
}

/** Settings wali awaaz, warna Indian English, warna Hindi, warna koi bhi */
async function pickVoice() {
  const voices = await getVoices();
  const { voiceURI } = getSettings();
  return voices.find((v) => v.voiceURI === voiceURI)
    || voices.find((v) => v.lang === 'en-IN' || v.lang === 'en_IN')
    || voices.find((v) => /^hi/.test(v.lang))
    || voices[0] || null;
}

/**
 * Bolo aur khatam hone tak ruko.
 * Android pe kabhi "end" event nahi aata — isliye text ki lambai se ek safety timer bhi.
 */
export async function speak(text) {
  if (!text) return;
  if (!synth) { await new Promise((r) => setTimeout(r, 800)); return; }
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  const voice = await pickVoice();
  if (voice) { u.voice = voice; u.lang = voice.lang; }
  u.rate = 1.0;
  u.pitch = 1.25;   // thodi patli, cute awaaz
  await new Promise((resolve) => {
    let finished = false;
    const end = () => { if (!finished) { finished = true; stopTalking(); resolve(); } };
    u.onstart = () => startTalking();
    u.onend = end;
    u.onerror = end;
    setTimeout(end, 2500 + text.length * 90);
    synth.speak(u);
  });
}

export function stopSpeaking() {
  synth?.cancel();
  stopTalking();
}
