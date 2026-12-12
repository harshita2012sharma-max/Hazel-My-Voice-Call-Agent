// confirm.js — "haan" ya "nahi"? Bina AI ke, sirf words dekh ke (fast + free).
// Dono mile ("haan nahi") ya koi na mile → "unclear" → Hazel dobara poochti hai. Galti se call kabhi nahi lagegi.

const YES = ['haan', 'haa', 'ha', 'han', 'haanji', 'hanji', 'ji', 'yes', 'yeah', 'yup', 'sahi', 'theek', 'thik', 'ok', 'okay',
  'okk', 'bilkul', 'done', 'kar do', 'हाँ', 'हां', 'हा', 'जी', 'सही', 'ठीक', 'बिल्कुल'];
const NO = ['nahi', 'nahin', 'nai', 'na', 'no', 'nope', 'galat', 'mat', 'cancel', 'rehne do', 'ruko',
  'नहीं', 'नही', 'ना', 'गलत', 'मत'];

function has(text, words) {
  const padded = ` ${text} `;
  return words.some((w) => padded.includes(` ${w} `));
}

/** @returns {'yes'|'no'|'unclear'} */
export function classifyYesNo(text) {
  if (!text) return 'unclear';
  const t = String(text).toLowerCase().replace(/[.,!?।"']/g, ' ').replace(/\s+/g, ' ').trim();
  const y = has(t, YES);
  const n = has(t, NO);
  if (y && !n) return 'yes';
  if (n && !y) return 'no';
  return 'unclear';
}
