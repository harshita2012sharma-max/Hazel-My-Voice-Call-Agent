// contacts.js — contacts ka kaam: number saaf karna, naam se contact dhundhna, add/update.
// Contact ka shape: { name: "Mummy", aliases: ["Maa", "मम्मी"], phone: "+919876543210" }

/** Kisi bhi tarah likha number → "+91XXXXXXXXXX" (ya null agar galat) */
export function normalizePhone(raw) {
  if (!raw) return null;
  const s = String(raw).trim();
  const plus = s.startsWith('+');
  let d = s.replace(/\D/g, '');               // sirf digits rakho
  if (plus) return d.length >= 10 && d.length <= 15 ? `+${d}` : null;
  if (d.length === 11 && d.startsWith('0')) d = d.slice(1);          // 098765… → 98765…
  if (d.length === 12 && d.startsWith('91')) return `+${d}`;          // 91 98765…
  if (d.length === 10) return `+91${d}`;
  return null;
}

const norm = (s) => String(s || '').trim().toLowerCase();
const namesOf = (c) => [c.name, ...(c.aliases || [])].map(norm).filter(Boolean);

/**
 * Naam se contacts dhundo.
 * Pehle exact match (naam ya alias). Na mile to "andar hai" wala match (Rahul → Rahul Sharma, Rahul Verma).
 * Return: matching contacts ki list (0, 1 ya zyada).
 */
export function matchContacts(query, contacts) {
  const q = norm(query);
  if (!q) return [];
  const exact = contacts.filter((c) => namesOf(c).includes(q));
  if (exact.length) return exact;
  return contacts.filter((c) => namesOf(c).some((n) => n.includes(q) || q.includes(n)));
}

/** Naya contact jodo, ya same naam wala update karo. Purani list nahi badalti (nayi list lautati hai). */
export function upsertContact(contacts, contact) {
  const i = contacts.findIndex((c) => norm(c.name) === norm(contact.name));
  if (i === -1) return [...contacts, { name: contact.name, aliases: contact.aliases || [], phone: contact.phone }];
  const old = contacts[i];
  const merged = { ...old, phone: contact.phone || old.phone, aliases: contact.aliases?.length ? contact.aliases : old.aliases };
  return contacts.map((c, j) => (j === i ? merged : c));
}
