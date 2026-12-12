// settings.js — Settings sheet: PIN, sunne ki language, awaaz, hands-free + contacts + backup.
// Sab phone ke andar save hota hai (localStorage). PIN kabhi backup file mein nahi jaata.

import { load, save } from './store.js';
import { normalizePhone, upsertContact } from './contacts.js';

const K = { settings: 'hazel.settings', contacts: 'hazel.contacts', calls: 'hazel.calls' };
const DEFAULTS = { pin: '', speechLang: 'en-IN', voiceURI: '', handsFree: false, lang: 'hi' };

export const getSettings = () => ({ ...DEFAULTS, ...load(K.settings, {}) });
export const saveSettings = (patch) => save(K.settings, { ...getSettings(), ...patch });

export const getContacts = () => load(K.contacts, []);
export const saveContacts = (list) => save(K.contacts, list);

export const getCalls = () => load(K.calls, []);
export const saveCalls = (list) => save(K.calls, list);

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Contacts list dikhao (har ek ke saath delete button) */
export function renderContacts() {
  const ul = $('contactList');
  const list = getContacts();
  ul.innerHTML = list.length ? '' : '<li class="empty">No contacts yet. Add one below.</li>';
  list.forEach((c, i) => {
    const li = document.createElement('li');
    const warn = isVerified(c.phone) ? '' : '<em class="warn">⚠ Not verified in Twilio — calls will fail</em>';
    li.innerHTML = `<span>${esc(c.name)}<small>${esc(c.phone)}${c.aliases?.length ? ' · ' + esc(c.aliases.join(', ')) : ''}</small>${warn}</span>`;
    const del = document.createElement('button');
    del.className = 'x'; del.type = 'button'; del.textContent = '✕';
    del.setAttribute('aria-label', `Delete ${c.name}`);
    del.onclick = () => {
      if (!confirm(`Delete ${c.name}?`)) return;
      saveContacts(getContacts().filter((_, j) => j !== i));
      renderContacts();
    };
    li.append(del);
    ul.append(li);
  });
}

function toast(msg) {
  const t = $('formMsg');
  t.textContent = msg;
  clearTimeout(toast.t);
  toast.t = setTimeout(() => { t.textContent = ''; }, 3500);
}

/** Settings sheet ke saare buttons jodo. voices = speak.getVoices() ka result. */
export function initSettings({ voices = [], onTestVoice, onHandsFreeChange } = {}) {
  const form = $('settingsForm');
  const s = getSettings();
  form.pin.value = s.pin;
  form.speechLang.value = s.speechLang;
  form.handsFree.checked = s.handsFree;

  const sel = $('voiceSelect');
  const nice = voices.filter((v) => /^(en|hi)/i.test(v.lang));
  sel.innerHTML = '<option value="">Auto (Indian English)</option>'
    + (nice.length ? nice : voices).map((v) => `<option value="${esc(v.voiceURI)}">${esc(v.name)} (${esc(v.lang)})</option>`).join('');
  sel.value = s.voiceURI;

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const pin = form.pin.value.trim();
    if (!/^\d{4,8}$/.test(pin)) { toast('PIN should be 4–8 digits.'); return; }
    saveSettings({ pin, speechLang: form.speechLang.value, voiceURI: sel.value, handsFree: form.handsFree.checked });
    onHandsFreeChange?.(form.handsFree.checked);
    toast('Saved ✓');
  });
  $('testVoiceBtn').onclick = () => { saveSettings({ voiceURI: sel.value }); onTestVoice?.(); };

  // Contact add form
  $('contactForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target;
    const name = f.cname.value.trim();
    const phone = normalizePhone(f.cphone.value);
    if (!name) { toast('Name is empty.'); return; }
    if (!phone) { toast('Phone number looks wrong. Use 10 digits.'); return; }
    const aliases = f.caliases.value.split(',').map((x) => x.trim()).filter(Boolean);
    saveContacts(upsertContact(getContacts(), { name, phone, aliases }));
    f.reset();
    renderContacts();
    toast(`${name} saved ✓`);
  });

  // Contacts file import: [{ name, phone, aliases? }]
  $('importContacts').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const arr = JSON.parse(await file.text());
      if (!Array.isArray(arr)) throw new Error();
      let list = getContacts(); let n = 0;
      for (const c of arr) {
        const phone = normalizePhone(c?.phone);
        if (c?.name && phone) { list = upsertContact(list, { name: String(c.name), phone, aliases: Array.isArray(c.aliases) ? c.aliases.map(String) : [] }); n++; }
      }
      saveContacts(list); renderContacts();
      toast(`${n} contacts imported ✓`);
    } catch { toast('That file is not a valid contacts list.'); }
  });

  // Backup (contacts + calls + settings, PIN ke bina)
  $('exportBackup').onclick = () => {
    const { pin, ...rest } = getSettings();
    const blob = new Blob([JSON.stringify({ hazel: 1, contacts: getContacts(), calls: getCalls(), settings: rest }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'hazel-backup.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  $('importBackup').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const b = JSON.parse(await file.text());
      if (b.hazel !== 1) throw new Error();
      if (Array.isArray(b.contacts)) saveContacts(b.contacts);
      if (Array.isArray(b.calls)) saveCalls(b.calls);
      if (b.settings) { const { pin, ...rest } = b.settings; saveSettings(rest); }
      renderContacts();
      toast('Backup restored ✓');
    } catch { toast('That is not a Hazel backup file.'); }
  });

  renderContacts();
}

/** Contacts ke aage ⚠ jinka number Twilio trial mein verified nahi hai */
let verifiedSet = null;
export function setVerified(list) { verifiedSet = list ? new Set(list) : null; renderContacts(); }
export const isVerified = (phone) => !verifiedSet || verifiedSet.size === 0 || verifiedSet.has(phone);
