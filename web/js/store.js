// store.js — phone ke browser mein data save/load (localStorage). Yahi Hazel ka "database" hai.
// Keys: 'hazel.contacts', 'hazel.calls', 'hazel.settings'

export function load(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback; // kharab data ho to crash nahi, default
  }
}

export function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
