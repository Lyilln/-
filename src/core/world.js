/* 世界狀態。畫面不存任何資料，只照這裡的狀態顯示。
   所有改變都走 act()，每個動作都記下世界時間，之後做「時間回溯」就是拿快照重播。 */
import { ITEMS } from '../data/items.js';
import { PROCESSES } from './processes.js';

export const STATE_V = 2;
const MIN = 60000;
const SNAP_EVERY = 40, SNAP_KEEP = 6;
const copy = o => JSON.parse(JSON.stringify(o));

export const DEFAULT_TUNE = { melt: [5, 15, 35] };   /* 25 度下，幾分鐘進 M1、M2、M3 */

/* 地點。fixed 是固定溫度；room 跟著室溫 */
export const PLACES = {
  table:   { name: '餐桌',   room: true },
  counter: { name: '流理台', room: true },
  fridge:  { name: '冷藏室', fixed: 4 },
  freezer: { name: '冷凍庫', fixed: -18 },
  sink:    { name: '水槽',   room: true }
};

export function createWorld(t) {
  const s = { t, room: 25, dry: 0.5, tune: copy(DEFAULT_TUNE), seq: 0, items: {} };
  return { v: STATE_V, state: s, log: [], snaps: [{ t, n: 0, state: copy(s) }], n: 0 };
}

export const envOf = (s, it) => {
  const p = PLACES[it.place.at] || PLACES.table;
  return { temp: p.fixed ?? s.room, dry: s.dry, power: !!it.place.power };
};

/* 把所有物品推進到世界時間 t。環境改變一定是一個動作，動作前會先推進，所以這段時間內環境固定 */
export function advance(s, t) {
  if (t <= s.t) return s;
  for (const it of Object.values(s.items)) {
    const def = ITEMS[it.kind], min = (t - it.at) / MIN;
    if (def && min > 0) {
      const env = envOf(s, it);
      for (const [k, p] of Object.entries(def.process)) PROCESSES[k]?.(it.s, p, env, min);
    }
    it.at = t;
  }
  s.t = t;
  return s;
}

/* 一份新的有多少 */
export const fill = def => def.amount === 'pieces' ? { left: def.portions, pieces: Array.from({ length: def.portions }, (_, i) => i) } : def.amount === 'volume' ? { left: 1, vol: 1 } : { left: def.portions };
export function amountText(it) { const d = ITEMS[it.kind]; return it.pieces ? `剩 ${it.pieces.length} 塊` : it.vol != null ? `剩 ${Math.round(it.vol * d.ml)} 毫升` : `剩 ${it.left}/${d.portions}`; }

const ACTIONS = {
  add(s, { kind, at, slot = null, id }) {
    const def = ITEMS[kind];
    if (!def) return;
    const key = id || 'i' + (++s.seq);
    s.items[key] = { id: key, kind, ...fill(def), place: { at: at || def.home || 'table', slot }, since: s.t, at: s.t, s: copy(def.start) };
  },
  move(s, { id, at, slot = null, power = false }) {
    const it = s.items[id];
    if (it && PLACES[at]) { it.place = { at, slot, ...(power && { power }) }; it.since = s.t; }
  },
  /* 消耗：只動份量，不碰融化、溫度、新鮮度。拿走第幾塊、喝掉多少，都由畫面動作做到那一刻才送進來 */
  take(s, { id, piece }) { const it = s.items[id]; if (it?.pieces?.includes(piece)) { it.pieces = it.pieces.filter(p => p !== piece); it.left = it.pieces.length; } },
  drink(s, { id, to }) { const it = s.items[id]; if (it?.vol != null && to < it.vol) { it.vol = to < .015 ? 0 : Math.max(0, to); it.left = it.vol; } },
  eat(s, { id }) { const it = s.items[id]; if (it && it.left > 0) it.left--; },
  remove(s, { id }) { delete s.items[id]; },
  set(s, { id, key, value }) { const it = s.items[id]; if (it) it.s[key] = value; },
  room(s, { temp }) { s.room = Math.min(45, Math.max(-20, Number(temp))); },
  tune(s, { melt }) {
    const m = melt.map(Number);
    if (m.length === 3 && m.every(x => x > 0) && m[0] < m[1] && m[1] < m[2]) s.tune.melt = m;
  }
};

function run(s, a) {
  advance(s, a.t);
  if (!ACTIONS[a.type]) throw new Error('沒有這個動作：' + a.type);
  ACTIONS[a.type](s, a);
}

export function act(w, t, type, args = {}) {
  const a = { ...args, type, t: Math.max(t, w.state.t) };
  run(w.state, a);
  w.log.push(a);
  w.n++;
  if (w.n % SNAP_EVERY === 0) {
    w.snaps.push({ t: a.t, n: w.n, state: copy(w.state) });
    if (w.snaps.length > SNAP_KEEP) {
      w.snaps.shift();
      w.log = w.log.slice(w.log.length - (w.n - w.snaps[0].n));
    }
  }
  return w;
}

/* 過去某一刻的世界長怎樣（時間回溯的底層；現在還沒有開放給玩家） */
export function stateAt(w, t) {
  let i = w.snaps.length - 1;
  while (i > 0 && w.snaps[i].t > t) i--;
  const snap = w.snaps[i];
  if (t < snap.t) return null;
  const s = copy(snap.state), first = w.n - w.log.length;
  for (const a of w.log.slice(snap.n - first)) { if (a.t > t) break; run(s, a); }
  return advance(s, t);
}

/* ---- 給畫面看的判讀 ---- */
export function meltStage(s, it) {
  const m = it.s.melt;
  return m == null ? 0 : s.tune.melt.filter(x => m >= x - 1e-9).length;
}
export function condition(s, it) {
  const def = ITEMS[it.kind], out = [];
  if (!it.left) return ['吃完了'];
  if (def.melts) {
    out.push(['剛拿出來', '邊緣開始融化', '融化一半', '完全融化'][meltStage(s, it)]);
    if (it.s.melt >= s.tune.melt[0] && envOf(s, it).temp < 0 && it.s.temp < -5) out.push('重新結凍');
  }
  if (it.s.fresh != null) out.push(it.s.fresh > .6 ? '新鮮' : it.s.fresh > .3 ? '不太新鮮' : it.s.fresh > 0 ? '快壞了' : '壞掉了');
  return out;
}
