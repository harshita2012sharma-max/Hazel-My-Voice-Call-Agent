// api.js — Hazel ke server (Vercel /api/*) se baat. App aur server same link pe hain.
// Har request ke saath PIN jaata hai. Errors ko 4 kism mein baanto taaki Hazel sahi line bole:
//   'setup' (PIN nahi daala) | 'pin' (galat PIN) | 'net' (internet nahi) | 'timeout' (der lagi) | 'server' (baaki sab)

import { getSettings } from './settings.js';

export class ApiError extends Error {
  constructor(kind, message, detail) { super(message); this.kind = kind; this.detail = detail; }
}

async function post(path, body, { timeoutMs = 20000 } = {}) {
  const { pin } = getSettings();
  if (!pin) throw new ApiError('setup', 'No PIN');
  if (!navigator.onLine) throw new ApiError('net', 'Offline');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  let r;
  try {
    r = await fetch(`/api/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-hazel-pin': pin },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
  } catch (e) {
    if (e?.name === 'AbortError') throw new ApiError('timeout', 'Too slow');
    throw new ApiError(navigator.onLine ? 'server' : 'net', 'Could not reach Hazel server');
  } finally {
    clearTimeout(timer);
  }
  let data = {};
  try { data = await r.json(); } catch { /* khaali */ }
  if (r.status === 401) throw new ApiError('pin', 'Wrong PIN');
  if (!r.ok) throw new ApiError('server', data.message || `HTTP ${r.status}`, data.detail);
  return data;
}

/** Baat samjho → { intent, contact, message, when, phone, lang } */
export const parse = (transcript, nowIso, contactNames) => post('parse', { transcript, nowIso, contactNames }, { timeoutMs: 22000 });

/** Call lagao → { callSid } */
export const placeCall = (to, message, lang) => post('call', { to, message, lang });

/** Call ka haal → { status, duration } */
export const callStatus = (callSid) => post('status', { callSid });

/** Setup check → { twilio, gemini, from, verified } */
export const health = () => post('health', {}, { timeoutMs: 20000 });
