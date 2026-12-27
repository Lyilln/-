import { readFileSync, existsSync, writeFileSync } from 'node:fs';
import { runChecks } from './checks.js';
import { unpack, pack, SAVE_V } from '../core/save.js';
import { createWorld, act } from '../core/world.js';
import { createClock } from '../core/clock.js';
const r = runChecks();
/* 每一版留一個真的存檔，之後每次更新都要打得開 */
const dir = new URL('../../tests/saves/', import.meta.url), cur = new URL(`v${SAVE_V}.json`, dir), T = Date.UTC(2026, 11, 27, 12);
if (!existsSync(cur)) { const w = createWorld(T); act(w, T, 'add', { kind: 'iceMint', at: 'table', slot: 'fl' }); act(w, T + 6e5, 'eat', { id: 'i1' }); writeFileSync(cur, pack({ clock: createClock(T), world: w }, 1, T)); }
for (let v = 1; v <= SAVE_V; v++) { const x = unpack(readFileSync(new URL(`v${v}.json`, dir), 'utf8')); r.push({ name: `第 ${v} 版存檔打得開`, ok: x.data?.world.state.items.i1.left === 1, why: x.error }); }
r.forEach(x => console.log(x.ok ? '✓' : '✗', x.name, x.ok ? '' : '→ ' + x.why));
console.log(`${r.filter(x => x.ok).length}/${r.length}`);
process.exit(r.every(x => x.ok) ? 0 : 1);
