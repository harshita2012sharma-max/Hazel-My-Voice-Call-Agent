// timefmt.js — time ko Hinglish mein bolna: "aaj shaam 6 baje", "kal subah 9:30 baje".
// Hamesha India time (Asia/Kolkata) — phone ki setting kuch bhi ho.

const TZ = 'Asia/Kolkata';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Date → India ke hisaab se { y, mo, d, h, mi, s } */
function istParts(date) {
  const f = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
  const p = Object.fromEntries(f.formatToParts(date).map((x) => [x.type, x.value]));
  return { y: +p.year, mo: +p.month, d: +p.day, h: +p.hour, mi: +p.minute, s: +p.second };
}

/** Din ka hissa: subah 4–11, dopahar 12–15, shaam 16–19, raat 20–3 */
function partOfDay(h) {
  if (h >= 4 && h <= 11) return 'subah';
  if (h >= 12 && h <= 15) return 'dopahar';
  if (h >= 16 && h <= 19) return 'shaam';
  return 'raat';
}

/** "aaj shaam 6 baje" jaisa text. ≤ 1 min door ho to "abhi". */
export function describeWhen(date, now = new Date()) {
  if (Math.abs(date - now) <= 60 * 1000) return 'abhi';
  const a = istParts(date);
  const b = istParts(now);
  const dayDiff = Math.round((Date.UTC(a.y, a.mo - 1, a.d) - Date.UTC(b.y, b.mo - 1, b.d)) / 86400000);
  const day = { 0: 'aaj', 1: 'kal', 2: 'parso' }[dayDiff] ?? `${a.d} ${MONTHS[a.mo - 1]} ko`;
  const h12 = a.h % 12 || 12;
  const time = a.mi ? `${h12}:${String(a.mi).padStart(2, '0')}` : `${h12}`;
  return `${day} ${partOfDay(a.h)} ${time} baje`;
}

/** English: "today at 6 PM", "tomorrow at 9:30 AM", "on 16 Dec at 6 PM", "now" */
export function describeWhenEn(date, now = new Date()) {
  if (Math.abs(date - now) <= 60 * 1000) return 'now';
  const a = istParts(date);
  const b = istParts(now);
  const dayDiff = Math.round((Date.UTC(a.y, a.mo - 1, a.d) - Date.UTC(b.y, b.mo - 1, b.d)) / 86400000);
  const day = { 0: 'today', 1: 'tomorrow' }[dayDiff] ?? `on ${a.d} ${MONTHS[a.mo - 1]}`;
  const h12 = a.h % 12 || 12;
  const time = a.mi ? `${h12}:${String(a.mi).padStart(2, '0')}` : `${h12}`;
  return `${day} at ${time} ${a.h < 12 ? 'AM' : 'PM'}`;
}

/** lang ke hisaab se time ka text */
export const whenText = (date, lang, now = new Date()) => (lang === 'en' ? describeWhenEn(date, now) : describeWhen(date, now));

/** Abhi ka time India format mein: "2026-12-12T15:00:05+05:30" (Gemini ko bhejne ke liye) */
export function nowIstIso(date = new Date()) {
  const p = istParts(date);
  const z = (n) => String(n).padStart(2, '0');
  return `${p.y}-${z(p.mo)}-${z(p.d)}T${z(p.h)}:${z(p.mi)}:${z(p.s)}+05:30`;
}
