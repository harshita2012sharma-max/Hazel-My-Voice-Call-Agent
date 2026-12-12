// mascot.js — Hazel ko "zinda" dikhane wali cheezein:
//  1. Bolte waqt mouth hilana (2 images ko jaldi-jaldi badalna)
//  2. 3D tilt — phone jhukao ya ungli ghumao to Hazel thoda ghoomti hai

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let talkTimer = null;

// Mouth ke 4 shapes (Harshita ke 7 frames dekh ke): band smile, chhota "o", aadha khula, pura khula.
// Har agla shape random, par same shape do baar lagatar nahi — asli bolne jaisa lagta hai.
const SHAPES = ['closed', 'o', 'mid', 'wide'];
export const TALK_MIN_MS = 150;   // pehle 110 tha — thoda dheema kiya
export const TALK_MAX_MS = 250;   // pehle 190 tha

/** Agla mouth shape chuno (pichle se alag) */
export function nextShape(prev, rand = Math.random) {
  const options = SHAPES.filter((s) => s !== prev);
  return options[Math.floor(rand() * options.length)];
}

/** Mouth hilana shuru */
export function startTalking() {
  stopTalking();
  const mouth = document.getElementById('mouth');
  const tick = () => {
    mouth.dataset.mouth = nextShape(mouth.dataset.mouth);
    talkTimer = setTimeout(tick, TALK_MIN_MS + Math.random() * (TALK_MAX_MS - TALK_MIN_MS));
  };
  tick();
}

/** Mouth rok do, aadha-khula smile pe */
export function stopTalking() {
  if (talkTimer) clearTimeout(talkTimer);
  talkTimer = null;
  const mouth = document.getElementById('mouth');
  if (mouth) mouth.dataset.mouth = 'mid';
}

/** 3D tilt: max 14 degree + chamak (gloss) bhi saath mein khisakti hai, jaise asli roshni */
export function initTilt() {
  if (reduced()) return;
  const mascot = document.getElementById('mascot');
  const stage = document.getElementById('stage');
  const set = (x, y) => {   // x, y: -1 … 1
    mascot.style.setProperty('--ty', `${(x * 14).toFixed(1)}deg`);
    mascot.style.setProperty('--tx', `${(-y * 10).toFixed(1)}deg`);
    mascot.style.setProperty('--gx', `${(-x * 14).toFixed(1)}%`);
    mascot.style.setProperty('--gy', `${(-y * 8).toFixed(1)}%`);
  };
  stage.addEventListener('pointermove', (e) => {
    const r = stage.getBoundingClientRect();
    set((e.clientX - r.left) / r.width * 2 - 1, (e.clientY - r.top) / r.height * 2 - 1);
  });
  stage.addEventListener('pointerleave', () => set(0, 0));
  addEventListener('deviceorientation', (e) => {
    if (e.gamma == null) return;
    set(Math.max(-1, Math.min(1, e.gamma / 30)), Math.max(-1, Math.min(1, (e.beta - 40) / 30)));
  });
}
