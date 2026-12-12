// listen.js — Harshita ki awaaz sunna (Chrome ka speech-to-text).
//  listenOnce(): ek baar suno, text lautao ('' = kuch nahi suna)
//  startWakeLoop(): "Hey Hazel" ka intezaar (hands-free mode)

import { getSettings } from './settings.js';

const SR = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
export const canListen = Boolean(SR);

export class ListenError extends Error {
  constructor(kind) { super(kind); this.kind = kind; }   // 'mic' | 'net' (speech service) | 'unsupported'
}

let active = null;   // ek waqt pe ek hi recognizer

function make(continuous) {
  const r = new SR();
  r.lang = getSettings().speechLang || 'en-IN';
  r.interimResults = true;
  r.continuous = continuous;
  r.maxAlternatives = 1;
  return r;
}

/**
 * Ek baar suno. onPartial(text) = bolte-bolte caption update ke liye.
 * @returns {Promise<string>}
 */
export async function listenOnce(opts = {}) {
  try {
    return await listenRaw(opts);
  } catch (e) {
    // Chrome ki speech service kabhi pehli baar fail hoti hai — ek baar chupchaap dobara try
    if (e.kind === 'net') return listenRaw(opts);
    throw e;
  }
}

function listenRaw({ onPartial, maxMs = 12000 } = {}) {
  if (!SR) return Promise.reject(new ListenError('unsupported'));
  stopAll();
  return new Promise((resolve, reject) => {
    const r = make(false);
    active = r;
    let finalText = '';
    let partial = '';
    const timer = setTimeout(() => r.stop(), maxMs);
    r.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) finalText += t; else interim += t;
      }
      partial = (finalText + ' ' + interim).trim();
      onPartial?.(partial);
    };
    r.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { clearTimeout(timer); reject(new ListenError('mic')); }
      else if (e.error === 'network') { clearTimeout(timer); reject(new ListenError('net')); }
      // 'no-speech' / 'aborted' → onend '' dega
    };
    r.onend = () => {
      clearTimeout(timer);
      if (active === r) active = null;
      resolve((finalText || partial).trim());
    };
    try { r.start(); } catch { clearTimeout(timer); resolve(''); }
  });
}

// "Hey Hazel" jaisa suna? (Chrome kabhi "hazal", "hejal", "हेज़ल" likh deta hai)
const WAKE = /\b(hazel|hazal|hejal|hezal|haze l|hey zel)\b|हेज़ल|हेजल/i;
export const isWakeWord = (text) => WAKE.test(String(text));

let wakeOn = false;

/** Hands-free: lagatar suno, "Hazel" sunte hi onWake(). Chrome beech mein rukta hai to dobara start. */
export function startWakeLoop(onWake) {
  if (!SR || wakeOn) return;
  wakeOn = true;
  const run = () => {
    if (!wakeOn) return;
    if (active) { setTimeout(run, 1000); return; }   // conversation chal rahi hai
    const r = make(true);
    active = r;
    let fired = false;
    r.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (!fired && isWakeWord(e.results[i][0].transcript)) { fired = true; r.abort(); }
      }
    };
    r.onerror = (e) => { if (e.error === 'not-allowed') wakeOn = false; };
    r.onend = () => {
      if (active === r) active = null;
      if (fired) onWake();
      else setTimeout(run, 400);
    };
    try { r.start(); } catch { active = null; setTimeout(run, 1500); }
  };
  run();
}

export function stopWakeLoop() { wakeOn = false; stopAll(); }
export const wakeLoopOn = () => wakeOn;

export function stopAll() {
  if (active) { try { active.abort(); } catch { /* */ } active = null; }
}
