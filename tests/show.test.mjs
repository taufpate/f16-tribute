import test from 'node:test'; import assert from 'node:assert/strict'; import { register } from 'node:module'; import { Vector3 } from 'three';
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s,c,n){ if(s.startsWith('.')&&!/\\.[a-z]+$/.test(s)) s+='.ts'; return n(s,c); }`), import.meta.url);
const { MANEUVERS, DT } = await import('../src/engine/show/maneuvers.ts');
const V = process.env.VER; const F = new Vector3(-1, 0, 0);
for (const m of MANEUVERS) test(`acrobacia ${m.id}`, () => {
  const s = m.build(), T = Object.values(s), n = T[0].length; assert.ok(T.every((t) => t.length === n), 'duraciones distintas');
  let low = 1e9, high = 0, near = 1e9, nt = 0, gmax = 0, jump = 0, slip = 0, crowd = 1e9;
  for (let i = 0; i < n; i++) for (let a = 0; a < T.length; a++) { const k = T[a][i]; low = Math.min(low, k.p.y); high = Math.max(high, k.p.y); crowd = Math.min(crowd, Math.hypot(k.p.x, k.p.y, k.p.z - 457)); if (i) { const d = k.p.clone().sub(T[a][i - 1].p); jump = Math.max(jump, d.length() / DT); }
    if (i > 1 && i < n) { const b = T[a][i - 1].p, c = T[a][i - 2].p; const acc = k.p.clone().sub(b).sub(b.clone().sub(c)).divideScalar(DT * DT); acc.y += 9.81; gmax = Math.max(gmax, acc.length() / 9.81); }
    for (let b = a + 1; b < T.length; b++) { const d = k.p.distanceTo(T[b][i].p); if (d < near) { near = d; nt = i * DT; } } }
  if (V) console.log(m.id.padEnd(20), (n * DT).toFixed(0) + 's', 'h', low.toFixed(0), high.toFixed(0), 'v', jump.toFixed(0), 'g', gmax.toFixed(1), 'sep', T.length > 1 ? near.toFixed(1) + '@' + nt.toFixed(1) : '-', 'pub', crowd.toFixed(0), 'fin', T.map((t) => { const e = t[n - 1], f = F.clone().applyQuaternion(e.q); return `${Math.round(e.p.x)},${Math.round(e.p.y)},${Math.round(e.p.z)}/${f.x.toFixed(1)},${f.y.toFixed(1)},${f.z.toFixed(1)}`; }).slice(0, 6).join(' '));
  assert.ok(low > 9, `demasiado bajo: ${low}`); assert.ok(high < 4600, `demasiado alto: ${high}`); assert.ok(near > 8, `colisión: ${near} a los ${nt}`); assert.ok(jump < 340, `salto: ${jump}`); assert.ok(gmax < 10.5, `g: ${gmax}`); assert.ok(crowd > 150, `sobre el público: ${crowd}`);
});
