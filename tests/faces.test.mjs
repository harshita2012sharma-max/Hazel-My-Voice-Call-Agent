// Check: make_faces.py ne saare face files banaye aur sab halke (< 40 KB) hain.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { statSync, existsSync } from 'node:fs';

const FACES = ['sleeping', 'idle', 'listening', 'speaking', 'speaking-closed', 'surprised',
  'thinking', 'confused', 'bye', 'happy', 'excited'];

for (const name of FACES) {
  test(`face ${name}.webp exists and is < 40 KB`, () => {
    const p = new URL(`../web/assets/faces/${name}.webp`, import.meta.url);
    assert.ok(existsSync(p), `${name}.webp missing`);
    assert.ok(statSync(p).size < 40 * 1024, `${name}.webp too big: ${statSync(p).size} bytes`);
  });
}

for (const size of [192, 512]) {
  test(`icon-${size}.png exists`, () => {
    assert.ok(existsSync(new URL(`../web/assets/icon-${size}.png`, import.meta.url)));
  });
}
