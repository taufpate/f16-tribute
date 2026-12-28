import test from 'node:test'; import assert from 'node:assert/strict';
import { CUTS, LENGTH, Intro, frame } from '../src/engine/intro.ts';
test('la intro empieza a oscuras y termina justo como la portada', () => {
  assert.equal(frame(0).black, 1); const f = frame(LENGTH);
  assert.deepEqual(f.arrive.map((x) => Math.abs(x)), [0, 0, 0]); assert.equal(f.title, 1); assert.equal(f.black, 0); assert.equal(f.burner, 0);
  assert.equal(Math.abs(f.bank), 0); assert.ok(Math.abs(f.nozzle - 0.35) < 1e-9); assert.equal(f.env, 1); assert.equal(f.sky, 1);
});
test('ningún fotograma tiene valores rotos ni mete la cámara en el avión', () => {
  for (let t = 0; t <= LENGTH; t += 1 / 60) { const f = frame(t); JSON.stringify(f, (_k, v) => { if (typeof v === 'number') assert.ok(Number.isFinite(v)); return v; }); if (f.pos) assert.ok(Math.hypot(f.pos[1], f.pos[2]) > 2.2, `t=${t}`); assert.ok(f.burner >= 0 && f.burner <= 1 && f.black >= 0 && f.black <= 1); }
  assert.ok([...CUTS].every((c, i) => !i || c - CUTS[i - 1] > 1));
});
test('avisa del final una sola vez', () => { const i = new Intro(); let n = 0; i.onEnd = () => n++; for (let k = 0; k < 400; k++) i.next(0.05); assert.equal(n, 1); });
