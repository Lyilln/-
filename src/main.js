import * as C from './core/clock.js';
import { createWorld, act, advance, meltStage, condition, amountText, PLACES } from './core/world.js';
import { ITEMS } from './data/items.js';
import { SaveStore, pack, unpack } from './core/save.js';
import { RIGS } from './data/rigs.js';
import { createPlayer } from './body/player.js';
import { TableView, freeSlot } from './ui/table.js';
import { Sprite } from './ui/sprite.js';
import { ActorView } from './ui/actor-view.js';
import lookA from './data/looks/test-a.js';

const $ = id => document.getElementById(id), store = new SaveStore();
const set = (el, v) => { if (el.textContent !== v) el.textContent = v; };
let actor = null, clock, world, player, view, picked = null, ready = false;

const now = () => C.worldNow(clock, Date.now());
const data = () => ({ clock, world, player });
const dur = ms => { const m = Math.round(ms / 6e4), h = m / 60 | 0, d = h / 24 | 0; return d ? `${d} 天 ${h % 24} 小時` : h ? `${h} 小時 ${m % 60} 分` : m ? `${m} 分鐘` : `${Math.round(ms / 1000)} 秒`; };

function fresh() {
  const t = Date.now(); clock = C.createClock(t); world = createWorld(t); player = createPlayer(); setTable();
}
function setTable() {
  const t = now();
  for (const id of Object.keys(world.state.items)) act(world, t, 'remove', { id });
  act(world, t, 'add', { kind: 'iceMint', at: 'table', slot: 'fl' });
  act(world, t, 'add', { kind: 'iceVanilla', at: 'table', slot: 'fr' });
  act(world, t, 'add', { kind: 'choco', at: 'table', slot: 'bl' });
  act(world, t, 'add', { kind: 'milk', at: 'table', slot: 'br' });
  act(world, t, 'add', { kind: 'grape' }); act(world, t, 'add', { kind: 'gimbap' });
}

function doIt(type, args) { act(world, now(), type, args); draw(); save(); }
let saveT = 0;
function save(now_) { clearTimeout(saveT); if (!ready) return; const go = () => store.save(data()).then(() => set($('sv'), store.status)); if (now_) return go(); saveT = setTimeout(go, 150); }

/* ---- 畫面：每 1/4 秒看一次世界狀態，有變才改那一個地方 ---- */
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const MODE = () => clock.kind === 'paused' ? '已暫停' : clock.kind === 'live' ? '與現實同步' : clock.rate === 1 ? '一般速度' : `${clock.rate} 倍速`;
function draw() {
  const t = now(); advance(world.state, t);
  const d = new Date(t), h = d.getHours() + d.getMinutes() / 60;
  set($('time'), `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`);
  set($('date'), `${d.getMonth() + 1} 月 ${d.getDate()} 日・${MODE()}`);
  view.light(h < 12 ? 1 - smooth(6, 7.5, h) : smooth(17, 18.5, h));
  view.update(world.state); actor?.light(view.tint);
  if (picked) world.state.items[picked]?.place.at === 'table' ? set($('cs'), condition(world.state, world.state.items[picked]).join('・')) : close();
  if (!$('panel').hidden) panel(t);
}

/* ---- 點物品：小卡出現在它上面 ---- */
function pick(id, el) {
  if (!id || picked === id) return close();
  picked = id; const it = world.state.items[id], def = ITEMS[it.kind], r = el.getBoundingClientRect(), c = $('card');
  set($('cn'), def.name); set($('cs'), condition(world.state, it).join('・'));
  $('ca').innerHTML = (it.left ? [['fridge', '放冷藏'], ['freezer', '放冷凍']] : [['sink', '收走']]).map(([k, n]) => `<button data-do="${k}">${n}</button>`).join('');
  const tip = !it.left ? '' : !RIGS[it.kind].ready ? '吃的動作還在製作' : it.pieces ? '點其中一塊就會拿起來吃' : '按住杯子喝，放開放回桌上'; set($('ct'), tip); $('ct').hidden = !tip;
  c.hidden = false; const w = c.offsetWidth, hh = c.offsetHeight;
  c.style.left = Math.max(12, Math.min(innerWidth - w - 12, r.left + r.width / 2 - w / 2)) + 'px';
  c.style.top = Math.max(70, r.top - hh - 8) + 'px';
}
function close() { picked = null; $('card').hidden = true; }

/* ---- 測試面板 ---- */
const rows = new Map();
function panel(t) {
  const s = world.state, diff = t - Date.now();
  set($('gap'), Math.abs(diff) < 1500 ? '世界時間和現實一致' : `世界時間比現實${diff > 0 ? '快' : '慢'} ${dur(Math.abs(diff))}`);
  document.querySelectorAll('[data-mode]').forEach(b => { const [k, r] = b.dataset.mode.split(':'); b.setAttribute('aria-pressed', clock.kind === k && (k !== 'run' || clock.rate === +r)); });
  document.querySelectorAll('[data-off]').forEach(b => b.setAttribute('aria-pressed', clock.offline === b.dataset.off));
  for (const [id, r] of rows) if (!s.items[id] || s.items[id].place.at === 'sink') { r.remove(); rows.delete(id); }
  for (const it of Object.values(s.items)) {
    const def = ITEMS[it.kind]; if (it.place.at === 'sink' || !def) continue;
    let r = rows.get(it.id);
    if (!r) { r = document.createElement('div'); r.className = 'row'; r.innerHTML = '<b></b><span></span><button>放餐桌</button>'; r.lastChild.onclick = () => { const slot = freeSlot(world.state); slot ? doIt('move', { id: it.id, at: 'table', slot }) : say('餐桌滿了，先收走一樣'); }; rows.set(it.id, r); $('list').append(r); }
    set(r.children[0], def.name);
    set(r.children[1], `${PLACES[it.place.at].name}・${amountText(it)}・${it.s.temp.toFixed(1)} 度・${condition(s, it).join('、')}${def.melts ? `（融化 ${it.s.melt.toFixed(1)} 分，M${meltStage(s, it)}）` : ''}・放了 ${dur(s.t - it.since)}`);
    r.lastChild.hidden = it.place.at === 'table';
  }
}
function fillInputs() { world.state.tune.melt.forEach((v, i) => { $('m' + (i + 1)).value = v; }); $('room').value = world.state.room; }
let sayT; function say(m, ms = 3200) { set($('say'), m); $('say').hidden = false; clearTimeout(sayT); sayT = setTimeout(() => { $('say').hidden = true; }, ms); }

let sure = null;
function twice(b, msg) { if (sure === b) { sure = null; b.textContent = b.dataset.t; return true; } if (sure) sure.textContent = sure.dataset.t; sure = b; b.dataset.t = b.textContent; b.textContent = msg; setTimeout(() => { if (sure === b) { sure = null; b.textContent = b.dataset.t; } }, 5000); return false; }

function bind() {
  $('chip').onclick = () => { $('panel').hidden = !$('panel').hidden; close(); fillInputs(); draw(); };
  $('px').onclick = () => { $('panel').hidden = true; };
  $('stage').addEventListener('click', e => { if (!e.target.closest('.it')) { close(); } });
  $('ca').onclick = e => { const k = e.target.dataset.do, id = picked; if (!k) return; close(); doIt('move', { id, at: k }); if (k === 'fridge' || k === 'freezer') say(`已放進${PLACES[k].name}，從上方時間面板拿回餐桌`); };
  document.querySelectorAll('[data-mode]').forEach(b => { b.onclick = () => {
    const [kind, r] = b.dataset.mode.split(':'), gap = kind === 'live' && clock.kind !== 'live' ? C.liveGap(clock, Date.now()) : 0;
    if (gap > 60000 && !twice(b, `會往前 ${dur(gap)}，再按一次`)) return;
    C.setMode(clock, Date.now(), { kind, rate: r ? +r : clock.rate }); draw(); save(); }; });
  document.querySelectorAll('[data-off]').forEach(b => { b.onclick = () => { C.setOffline(clock, { offline: b.dataset.off }); draw(); save(); }; });
  document.querySelectorAll('[data-skip]').forEach(b => { b.onclick = () => { C.skip(clock, Date.now(), +b.dataset.skip * 6e4); if (clock.kind === 'live') C.setMode(clock, Date.now(), { kind: 'run', rate: 1 }); draw(); save(); }; });
  $('tune').onclick = () => { const m = [1, 2, 3].map(i => +$('m' + i).value); if (!(m[0] > 0 && m[0] < m[1] && m[1] < m[2])) return say('三個時間要由小到大'); doIt('tune', { melt: m }); doIt('room', { temp: +$('room').value }); fillInputs(); say('設定好了'); };
  $('again').onclick = () => { if (!twice($('again'), '會清掉現在的食物，再按一次')) return; setTable(); draw(); save(); };
  $('copy').onclick = async () => { const t = pack(data(), store.rev, Date.now()); try { await navigator.clipboard.writeText(t); say('存檔已複製，貼到備忘錄就是備份'); } catch { $('io').value = t; $('io').select(); say('請長按複製下面的文字'); } };
  $('load').onclick = async () => { const r = unpack($('io').value.trim()); if (r.error) return say(r.error); if (!twice($('load'), '會取代現在的進度，再按一次')) return;
    await store.keep('before-import', pack(data(), store.rev, Date.now())); ({ clock, world, player } = r.data); player ??= createPlayer(); C.wake(clock, Date.now()); $('io').value = ''; fillInputs(); draw(); await save(true); say('存檔已讀入'); };
  document.querySelectorAll('[data-face]').forEach(b => { b.onclick = () => { const k = b.dataset.face; if (k === 'off') { actor?.remove(); actor = null; return; } if (!actor) { actor = new ActorView($('stage'), lookA); actor.light(view.tint); actor.start().catch(() => say('人物圖片沒有載入')); } if (k === 'front' || k === 'left') actor.set({ eyes: k }); if (k === 'open' || k === 'rest') actor.set({ mouth: k }); $('panel').hidden = true; }; });
  $('check').onclick = check;
  const hide = () => { if (!ready || clock.asleep != null) return; view.settle(); const t = Date.now(); advance(world.state, now()); C.sleep(clock, t); store.save(data(), t); };
  const back = () => { if (!ready || clock.asleep == null) return; const g = C.wake(clock, Date.now()); draw(); save(); if (g > 6e4) say(`你離開時，世界過了 ${dur(g)}`, 5000); };
  document.addEventListener('visibilitychange', () => document.hidden ? hide() : back());
  addEventListener('pagehide', hide); addEventListener('pageshow', back);
}

/* 在這支手機上實際檢查：引擎規則＋存檔寫讀＋換圖順不順 */
async function check() {
  const out = $('res'); out.textContent = '檢查中…'; $('check').disabled = true;
  try {
    const { runChecks } = await import('./tests/checks.js'), r = runChecks();
    await save(true); const w = await store.busy; r.push({ name: '這支手機可以寫入存檔', ok: w === true && !!store.db, why: store.status });
    const f = await fps(); r.push({ name: `換圖時每秒 ${f.avg} 格，最慢一格 ${f.worst} 毫秒`, ok: f.avg >= 50, why: '低於 50 格' });
    out.replaceChildren(...[{ name: `通過 ${r.filter(x => x.ok).length}／${r.length}`, ok: r.every(x => x.ok) }, ...r].map(x => { const p = document.createElement('p'); p.className = x.ok ? 'y' : 'n'; p.textContent = (x.ok ? '✓ ' : '✗ ') + x.name + (x.ok ? '' : `：${x.why || ''}`); return p; }));
  } catch (e) { out.textContent = '檢查中斷：' + e.message; }
  $('check').disabled = false;
}
async function fps() {
  const u = (l, m) => `assets/items/iceMint_${l}_${m}.webp`, S = [0, 1, 2, 3].map(() => new Sprite(document.createElement('canvas')));
  await Promise.all(S.map(s => s.show(u(2, 0)))); await Promise.all([1, 2, 3].map(m => import('./ui/sprite.js').then(x => x.pixels(u(2, m)))));
  for (const m of [1]) await Promise.all(S.map(s => s.show(u(2, m), 2000)));
  return new Promise(ok => { let a = 0, p = 0, n = 0, w = 0; const f = t => { if (!a) a = t; else { w = Math.max(w, t - p); n++; } p = t; t - a < 1900 ? requestAnimationFrame(f) : ok({ avg: Math.round(n * 1000 / (t - a)), worst: Math.round(w) }); }; requestAnimationFrame(f); });
}

async function start() {
  await store.init(); const r = await store.load(); let gap = 0;
  if (r?.data) { ({ clock, world, player } = r.data); player ??= createPlayer(); if (clock.asleep == null) C.sleep(clock, r.savedAt); gap = C.wake(clock, Date.now()); } else fresh();
  view = new TableView(document, { pick, act: doIt, hint: say }); bind(); ready = true; fillInputs(); draw(); save();
  if (store.locked) say(store.locked, 9000); else if (r?.recovered) say('最近的存檔有缺損，已從備份救回', 7000); else if (gap > 6e4) say(`你離開時，世界過了 ${dur(gap)}`, 5000);
  setInterval(() => { if (!document.hidden) draw(); }, 250);
  setInterval(() => { if (!document.hidden) save(true); }, 5000);
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
start().catch(e => { $('say').hidden = false; $('say').textContent = '開啟失敗：' + e.message; });
