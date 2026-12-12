// calls.js — call lagana, result batana, aur time pe scheduled calls chalana.
//
//   runCall(call)   → calling screen → /api/call → har 4 sec /api/status → result bolo
//   startScheduler  → har 15 sec dekho kisi call ka time hua? → runCall
//   renderCallList  → "Upcoming calls" sheet

import { placeCall, callStatus, ApiError } from './api.js';
import { getCalls, saveCalls } from './settings.js';
import { dueCalls, outcomeFromStatus, applyOutcome, updateCall, upcoming } from './scheduler.js';
import { setState, setCallingSub } from './state.js';
import { speak } from './speak.js';
import { lines } from './lines.js';
import { whenText } from './timefmt.js';

const POLL_MS = 4000;
const MAX_POLL_MS = 4 * 60 * 1000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let busy = false;             // ek waqt pe ek hi call
export const isCalling = () => busy;

/** Error → Hazel ki line */
export function errorLine(err, lang) {
  const T = lines(lang);
  if (err instanceof ApiError) {
    if (err.kind === 'net') return T.noNet;
    if (err.kind === 'pin') return T.pinWrong;
    if (err.kind === 'setup') return T.setupNeeded;
    if (err.kind === 'timeout') return T.serverBusy;
    return T.failed(err.message);
  }
  return T.serverBusy;
}

/** Call list mein add karo (scheduled) */
export function addCall(call) {
  saveCalls([...getCalls(), call]);
  renderCallList();
}

/**
 * Ek call poori chalao. call = scheduler.newCall(...) wala object.
 * Return: 'delivered' | 'no_answer' | 'failed'
 */
export async function runCall(call) {
  if (busy) return null;
  busy = true;
  const T = lines(call.lang);
  if (!getCalls().some((c) => c.id === call.id)) saveCalls([...getCalls(), call]);
  saveCalls(updateCall(getCalls(), call.id, { status: 'calling' }));
  renderCallList();
  let outcome = 'failed';
  let reason = '';
  try {
    setState('calling', { contact: call.contactName, sub: call.lang === 'en' ? 'Dialing…' : 'Number mila rahi hoon…' });
    const { callSid } = await placeCall(call.phone, call.message, call.lang);
    saveCalls(updateCall(getCalls(), call.id, { callSid }));
    setCallingSub(call.lang === 'en' ? 'Ringing…' : 'Ghanti ja rahi hai…');
    const start = Date.now();
    let netFails = 0;
    while (Date.now() - start < MAX_POLL_MS) {
      await sleep(POLL_MS);
      let st;
      try { st = await callStatus(callSid); netFails = 0; } catch (e) {
        if (++netFails >= 5) throw e;     // 5 baar lagatar fail = haar maano
        continue;
      }
      if (st.status === 'in-progress') setCallingSub(call.lang === 'en' ? 'Talking… Hazel is giving your message' : 'Baat ho rahi hai… Hazel message de rahi hai');
      const o = outcomeFromStatus(st);
      if (o) { outcome = o; break; }
    }
  } catch (err) {
    outcome = 'failed';
    reason = errorLine(err, call.lang);
  }

  const before = getCalls();
  const after = applyOutcome(before, call.id, outcome, new Date());
  saveCalls(after.map((c) => (c.id === call.id ? { ...c, doneAt: new Date().toISOString() } : c)));
  const retried = after.length > before.length;
  renderCallList();

  if (outcome === 'delivered') {
    setState('excited', { text: T.delivered(call.contactName) });
    await speak(T.delivered(call.contactName));
  } else if (outcome === 'no_answer') {
    const text = `${T.noAnswer(call.contactName)} ${retried ? T.retryLater : T.gaveUp}`;
    setState('sad', { text });
    await speak(text);
  } else {
    const text = reason || T.failed('');
    setState('sad', { text });
    await speak(text);
  }
  busy = false;
  return outcome;
}

let timer = null;
let canRun = () => true;

/** Har 15 sec: koi call due hai aur Hazel free hai to chala do. */
export function startScheduler({ isFree }) {
  canRun = isFree;
  const tick = async () => {
    if (busy || !canRun()) return;
    const [next] = dueCalls(getCalls(), new Date());
    if (next) {
      await runCall(next);
      afterCall?.();
    }
  };
  clearInterval(timer);
  timer = setInterval(tick, 15000);
  setTimeout(tick, 2000);
}
let afterCall = null;
export const onAfterScheduledCall = (fn) => { afterCall = fn; };

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const STATUS = { delivered: 'Delivered ✓', no_answer: 'No answer', failed: 'Failed', missed: 'Missed', cancelled: 'Cancelled', calling: 'Calling…' };

/** Upcoming + past calls sheet */
export function renderCallList() {
  const all = getCalls();
  const up = upcoming(all);
  const ul = $('callList');
  ul.innerHTML = up.length ? '' : '<li class="empty">No calls scheduled</li>';
  for (const c of up) {
    const li = document.createElement('li');
    li.innerHTML = `<span>${esc(c.contactName)}<small>${esc(whenText(new Date(c.when), 'en'))} · “${esc(c.message)}”</small></span>`;
    if (c.status === 'pending') {
      const b = document.createElement('button');
      b.className = 'chip'; b.type = 'button'; b.textContent = 'Cancel';
      b.onclick = () => { saveCalls(updateCall(getCalls(), c.id, { status: 'cancelled' })); renderCallList(); };
      li.append(b);
    }
    ul.append(li);
  }
  const pastAll = all.filter((c) => !['pending', 'calling'].includes(c.status))
    .sort((a, b) => new Date(b.doneAt || b.when) - new Date(a.doneAt || a.when));
  const past = pastAll.slice(0, 15);
  const hl = $('historyList');
  hl.innerHTML = past.length ? '' : '<li class="empty">Nothing yet</li>';
  for (const c of past) {
    const li = document.createElement('li');
    li.innerHTML = `<span>${esc(c.contactName)}<small>${esc(new Date(c.when).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' }))} · “${esc(c.message)}”</small></span><span class="tag ${esc(c.status)}">${esc(STATUS[c.status] || c.status)}</span>`;
    hl.append(li);
  }
  // purani history 100 se zyada na ho (phone ki jagah bachao)
  if (all.length > 120) saveCalls([...upcoming(all), ...pastAll.slice(0, 100)]);
}
