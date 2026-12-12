// mascot.js — Hazel ko "zinda" dikhane wali cheezein:
//  1. Bolte waqt mouth hilana (2 images ko jaldi-jaldi badalna)
//  2. 3D tilt — phone jhukao ya ungli ghumao to Hazel thoda ghoomti hai

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let talkTimer = null;

/** Mouth hilana shuru: speaking ↔ speaking-closed har ~140ms (thoda random, natural lagta hai) */
export function startTalking() {
  stopTalking();
  const face = document.getElementById('face');
  let open = true;
  const tick = () => {
    open = !open;
    face.src = `assets/faces/${open ? 'speaking' : 'speaking-closed'}.webp`;
    talkTimer = setTimeout(tick, 110 + Math.random() * 80);
  };
  talkTimer = setTimeout(tick, 120);
}

/** Mouth band, wapas normal speaking face */
export function stopTalking() {
  if (talkTimer) clearTimeout(talkTimer);
  talkTimer = null;
  const face = document.getElementById('face');
  if (face && face.dataset.face === 'speaking') face.src = 'assets/faces/speaking.webp';
}

/** 3D tilt: max 8 degree */
export function initTilt() {
  if (reduced()) return;
  const mascot = document.getElementById('mascot');
  const stage = document.getElementById('stage');
  const set = (x, y) => {   // x, y: -1 … 1
    mascot.style.setProperty('--ty', `${(x * 8).toFixed(1)}deg`);
    mascot.style.setProperty('--tx', `${(-y * 8).toFixed(1)}deg`);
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
