// brain.js — Hazel ki baat-cheet. Ek "session" = jaagna → sunna → samajhna → confirm → kaam → so jaana.
//
//   wake()      → "Haan ji? Boliye!" → suno → handle(text)
//   handle()    → Gemini se samjho (/api/parse) → intent ke hisaab se kaam
//   Galti kabhi call na lagaye: call se pehle hamesha "Sahi hai?" aur saaf "haan" chahiye.

import { setState, setCaption } from './state.js';
import { speak, stopSpeaking } from './speak.js';
import { listenOnce, ListenError, stopAll } from './listen.js';
import { parse } from './api.js';
import { lines } from './lines.js';
import { whenText, nowIstIso } from './timefmt.js';
import { matchContacts, normalizePhone, upsertContact } from './contacts.js';
import { classifyYesNo } from './confirm.js';
import { newCall, findDuplicate, upcoming, updateCall, missedCalls } from './scheduler.js';

import { getSettings, saveSettings, getContacts, saveContacts, getCalls, saveCalls, renderContacts } from './settings.js';
import { runCall, addCall, errorLine, renderCallList, isCalling } from './calls.js';

const MAX_MESSAGE = 300;   // server bhi yahi limit rakhta hai

let lang = getSettings().lang;       // pichli baar jis language mein baat hui
let inSession = false;
export const isBusy = () => inSession || isCalling();

const T = () => lines(lang);

/** Bolo (state 'speaking'), phir wapas 'idle' */
async function say(text, state = 'speaking') {
  setState(state, { text });
  await speak(text);
}

/** Bolo aur jawab suno. '' = kuch nahi suna. */
async function ask(text) {
  await say(text);
  return hear();
}

// Type kiya hua jawab: jab Hazel sun rahi ho aur Harshita type kar de, wahi jawab maana jaata hai
let typedResolve = null;

async function hear() {
  setState('listening', { text: '… (speak or type)' });
  const typed = new Promise((r) => { typedResolve = r; });
  const spoken = listenOnce({ onPartial: (t) => setCaption(`“${t}”`) }).catch((e) => {
    if (typedResolve === null) return '';    // pehle hi type ho gaya
    throw e;
  });
  try {
    const text = await Promise.race([typed, spoken]);
    return text;
  } catch (e) {
    // Mic / speech service nahi chala → session khatam mat karo, type box khol do aur typed jawab ka intezaar karo
    if (e instanceof ListenError) {
      const why = e.kind === 'mic' ? T().micBlocked : e.kind === 'net' ? (navigator.onLine ? T().speechNet : T().noNet) : '';
      setState('listening', { text: `${why} ⌨️ Type below…`.trim() });
      document.dispatchEvent(new CustomEvent('hazel:type'));
      return await typed;   // await zaroori: warna finally pehle chalke typedResolve hata deta
    }
    return '';
  } finally {
    typedResolve = null;
  }
}

/**
 * Type bar se aaya text.
 * Hazel sun rahi hai → yahi jawab. Hazel free hai → nayi command ki tarah poora session.
 */
export function submitTyped(text) {
  const t = String(text || '').trim();
  if (!t) return;
  if (typedResolve) {
    const r = typedResolve;
    typedResolve = null;
    stopAll();
    setCaption(`“${t}”`);
    r(t);
    return;
  }
  if (isBusy()) return;
  session(() => handle(t));
}

/** Haan/nahi poochho (2 try). Return 'yes' | 'no' | 'unclear' */
async function askYesNo(question) {
  let ans = classifyYesNo(await ask(question));
  if (ans === 'unclear') ans = classifyYesNo(await ask(T().askAgainYesNo));
  return ans;
}

/** Gemini se samjho; error pe Hazel khud bata deti hai aur null deti hai */
async function understand(text) {
  setState('thinking', { text: `“${text}”` });
  try {
    const p = await parse(text, nowIstIso(), getContacts().map((c) => c.name));
    if (p.lang === 'en' || p.lang === 'hi') { lang = p.lang; saveSettings({ lang }); }
    return p;
  } catch (e) {
    await say(errorLine(e, lang), 'sad');
    return null;
  }
}

/** Naam → ek contact (zarurat ho to "kaun wale?" poochho). null = nahi mila. */
async function resolveContact(name) {
  const contacts = getContacts();
  let found = matchContacts(name, contacts);
  if (found.length > 1) {
    const answer = await ask(T().whichOne(found.map((c) => c.name)));
    const narrowed = matchContacts(answer, found);
    found = narrowed.length === 1 ? narrowed : [];
  }
  if (found.length === 1) return found[0];
  await say(T().addFirst(name || '?'), 'confused');
  return null;
}

/** call_now / schedule_call */
async function doCall(p) {
  if (!p.contact) {
    const who = await ask(T().askCommand);
    if (!who) return say(T().didntHear, 'confused');
    return handle(who);
  }
  const contact = await resolveContact(p.contact);
  if (!contact) return;

  let message = p.message;
  if (!message) {
    message = (await ask(T().askMessage(contact.name))).trim();
    if (!message) return say(T().didntHear, 'confused');
  }
  if (message.length > MAX_MESSAGE) return say(T().tooLong, 'confused');

  let when = p.intent === 'call_now' || !p.when ? new Date() : new Date(p.when);
  if (p.intent === 'schedule_call' && when.getTime() < Date.now() - 60 * 1000) {
    const answer = await ask(T().pastTime);
    if (!answer) return say(T().didntHear, 'confused');
    const p2 = await understand(`${contact.name} ko ${answer} call karna`);
    if (!p2?.when || new Date(p2.when).getTime() < Date.now() - 60 * 1000) return say(T().didntGet, 'confused');
    when = new Date(p2.when);
  }
  const now = Date.now() + 60 * 1000 >= when.getTime();
  const wText = now ? (lang === 'en' ? 'now' : 'abhi') : whenText(when, lang);

  if (!now) {
    const dup = findDuplicate(getCalls(), contact.name, when.toISOString());
    if (dup && (await askYesNo(T().duplicate(contact.name, whenText(new Date(dup.when), lang)))) !== 'yes') {
      return say(T().okNoCall, 'idle');
    }
  }

  const answer = await askYesNo(T().confirm(contact.name, message, wText));
  if (answer === 'no') {
    const again = await ask(T().whatsWrong);
    if (again) return handle(again);
    return say(T().okNoCall, 'idle');
  }
  if (answer !== 'yes') return say(T().okNoCall, 'idle');

  const call = newCall({ contact, message, when: when.toISOString(), lang });
  if (now) {
    await say(T().callingNow(contact.name), 'happy');
    await runCall(call);
  } else {
    addCall(call);
    await say(`${T().scheduled} ${T().keepOpen}`, 'happy');
    document.dispatchEvent(new Event('hazel:calls-changed'));
  }
}

async function doList() {
  const items = upcoming(getCalls()).map((c) => ({ contactName: c.contactName, whenText: whenText(new Date(c.when), lang) }));
  renderCallList();
  document.getElementById('listSheet').hidden = false;
  await say(items.length ? T().list(items) : T().listEmpty, 'idle');
}

async function doCancel(p) {
  const pending = upcoming(getCalls()).filter((c) => c.status === 'pending');
  const target = p.contact
    ? pending.find((c) => matchContacts(p.contact, [{ name: c.contactName, aliases: [] }]).length)
      || pending.find((c) => matchContacts(p.contact, getContacts()).some((k) => k.name === c.contactName))
    : pending[0];
  if (!target) return say(T().nothingToCancel, 'confused');
  saveCalls(updateCall(getCalls(), target.id, { status: 'cancelled' }));
  renderCallList();
  document.dispatchEvent(new Event('hazel:calls-changed'));
  await say(T().cancelled(target.contactName), 'happy');
}

async function doAddContact(p) {
  const phone = normalizePhone(p.phone);
  if (!p.contact) return say(T().didntGet, 'confused');
  if (!phone) return say(T().badNumber, 'confused');
  const digits = phone.replace('+91', '');
  if ((await askYesNo(T().confirmContact(p.contact, digits))) !== 'yes') return say(T().okNoCall, 'idle');
  saveContacts(upsertContact(getContacts(), { name: p.contact, phone }));
  renderContacts();
  await say(T().contactSaved(p.contact), 'happy');
}

/** Ek baat ka poora kaam */
export async function handle(text) {
  if (!text) return say(T().didntHear, 'confused');
  const p = await understand(text);
  if (!p) return;
  switch (p.intent) {
    case 'call_now':
    case 'schedule_call': return doCall(p);
    case 'list_calls': return doList();
    case 'cancel_call': return doCancel(p);
    case 'add_contact': return doAddContact(p);
    case 'bye': return say(T().bye, 'bye');
    default: return say(T().didntGet, 'confused');
  }
}

/** Jo calls app band hone se chhoot gayi, unke baare mein poochho */
async function checkMissed() {
  const missed = missedCalls(getCalls(), new Date());
  if (!missed.length) return false;
  let calls = getCalls();
  for (const m of missed) calls = updateCall(calls, m.id, { status: 'missed' });
  saveCalls(calls);
  renderCallList();
  const m = missed[missed.length - 1];
  const yes = (await askYesNo(T().missed(m.contactName, whenText(new Date(m.when), lang)))) === 'yes';
  if (yes) {
    await say(T().callNowMissed, 'happy');
    await runCall(newCall({ contact: { name: m.contactName, phone: m.phone }, message: m.message, when: new Date().toISOString(), lang: m.lang || lang }));
  }
  return true;
}

/** Ek session: busy flag + aakhir mein so jaana */
async function session(fn) {
  inSession = true;
  try {
    if (!getSettings().pin) {
      await say(T().setupNeeded, 'confused');
      document.getElementById('settingsSheet').hidden = false;
      return;
    }
    await fn();
  } catch (e) {
    console.warn('session ended', e);
  } finally {
    inSession = false;
    setTimeout(() => { if (!isBusy()) setState('sleeping', { text: sleepText() }); }, 2500);
  }
}

/** Hazel ko jagao (tap / mic / "Hey Hazel"). Ek session chalao. */
export async function wake() {
  if (isBusy()) {
    if (inSession) stopSpeaking();
    return;
  }
  await session(async () => {
    setState('surprised', { text: T().wake });
    if (await checkMissed()) return;
    const text = await ask(T().wake);
    await handle(text);
  });
}

export function sleepText() {
  const next = upcoming(getCalls()).find((c) => c.status === 'pending');
  const hint = getSettings().handsFree ? 'Say "Hey Hazel" or tap me' : 'Tap me to talk';
  return next ? `${hint} · Next: ${next.contactName}, ${whenText(new Date(next.when), 'en')}` : hint;
}
