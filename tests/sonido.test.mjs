import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { PASS_AT, frame } from '../src/engine/intro.ts';
test('los audios existen, pesan poco y tienen crédito', () => {
  let n = 0; for (const f of ['vuelo', 'poscombustion', 'intro']) n += fs.statSync(`public/audio/${f}.m4a`).size; assert.ok(n < 1_100_000);
  const h = fs.readFileSync('src/views/Pages.tsx', 'utf8'); assert.match(h, /Andrew Moseley, USAF/); assert.match(h, /Leighton Lucero, USAF/); assert.match(h, /Jessel Fabara, USAF/); assert.match(h, />MKFI</);
});
test('la pasada suena cuando el avión cruza la cámara', () => { assert.ok(Math.abs(frame(PASS_AT).pos[0]) < 0.5); assert.ok(Math.abs(PASS_AT - 8.31) < 0.02, 'si cambia el corte hay que rehacer tools/audio-intro.sh'); });
