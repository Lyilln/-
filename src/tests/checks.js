/* 引擎檢查。電腦（node）跟手機（測試面板）跑的是同一份。 */
import * as C from '../core/clock.js';
import { createWorld, act, advance, stateAt, meltStage, condition } from '../core/world.js';
import { ITEMS } from '../data/items.js';
import { pack, unpack } from '../core/save.js';
import { frameAt } from '../npc/clip.js';
import { resolve } from '../npc/look.js';
import { blinkPlan, eyesAt } from '../npc/perform.js';
import { createActor, changeLook } from '../npc/actor.js';
import person from '../data/people/test01.js';
import lookA from '../data/looks/test-a.js';

const MIN = 60000, H = 60 * MIN, D = 24 * H, T0 = Date.UTC(2026, 11, 27, 3);
const ok = (c, m) => { if (!c) throw new Error(m); };
const near = (a, b, m, e = 1e-6) => ok(Math.abs(a - b) <= e * Math.max(1, Math.abs(b)), `${m}：${a} 不等於 ${b}`);
const ice = (at = 'table') => { const w = createWorld(T0); act(w, T0, 'add', { kind: 'iceMint', at, id: 'x' }); return w; };
const stage = (w, t) => { advance(w.state, t); return meltStage(w.state, w.state.items.x); };
const flat = s => Object.values(s.items).flatMap(i => [i.left, ...Object.values(i.s).map(Number)]);
const same = (a, b, m) => { const x = flat(a), y = flat(b); ok(x.length === y.length, m + '：數量不同'); x.forEach((v, i) => near(v, y[i], m)); };

export const CHECKS = [
  ['冷凍庫放一天，還是剛拿出來的樣子', () => ok(stage(ice('freezer'), T0 + D) === 0, '融化了')],
  ['25 度桌上，5／15／35 分鐘進下一階段', () => {
    for (const [m, s] of [[4.9, 0], [5, 1], [14.9, 1], [15, 2], [34.9, 2], [35, 3]]) { const w = ice(); ok(stage(w, T0 + m * MIN) === s, `${m} 分鐘應該是 M${s}`); ok(!condition(w.state, w.state.items.x).includes('重新結凍'), '在桌上不該顯示重新結凍'); }
  }],
  ['融化時間可以調整', () => { const w = ice(); act(w, T0, 'tune', { melt: [1, 2, 3] }); ok(stage(w, T0 + 2 * MIN) === 2, '沒有照新設定'); }],
  ['冷藏室融得比桌上慢，室溫高融得快', () => {
    ok(stage(ice('fridge'), T0 + 20 * MIN) === 0, '冷藏室太快');
    const w = ice(); act(w, T0, 'room', { temp: 35 }); ok(stage(w, T0 + 4 * MIN) === 1, '35 度沒有變快');
  }],
  ['吃掉一球，融化程度不變', () => {
    const w = ice(); act(w, T0 + 16 * MIN, 'eat', { id: 'x' }); const i = w.state.items.x;
    ok(i.left === 1 && meltStage(w.state, i) === 2, '融化被重置'); near(i.s.melt, 16, '融化數值');
  }],
  ['融化後冰回去，不會變回原形', () => {
    const w = ice(); act(w, T0 + 16 * MIN, 'move', { id: 'x', at: 'freezer' });
    ok(stage(w, T0 + 5 * H) === 2 && condition(w.state, w.state.items.x).includes('重新結凍'), '變回原形了');
  }],
  ['一次走 8 小時，跟分成 2880 次走，結果一樣', () => {
    const mk = () => { const w = createWorld(T0); Object.keys(ITEMS).forEach(kind => act(w, T0, 'add', { kind, at: 'table', id: kind })); act(w, T0, 'set', { id: 'candle', key: 'lit', value: true }); act(w, T0, 'set', { id: 'shirt', key: 'wet', value: 1 }); return w; };
    const a = mk(), b = mk(); advance(a.state, T0 + 8 * H);
    for (let i = 1; i <= 2880; i++) advance(b.state, T0 + i * 10000);
    same(a.state, b.state, '離線和在線');
    ok(a.state.items.candle.s.length === 0 && a.state.items.tea.s.temp < 26 && a.state.items.phone.s.charge < .7, '蠟燭、熱茶、手機沒有變化');
  }],
  ['暫停時，世界完全不動', () => {
    const c = C.createClock(T0); C.setMode(c, T0 + 1000, { kind: 'paused' }); const t = C.worldNow(c, T0 + 1000);
    ok(C.worldNow(c, T0 + D) === t, '時間還在走'); C.sleep(c, T0 + D); ok(C.wake(c, T0 + 3 * D) === 0 && C.worldNow(c, T0 + 4 * D) === t, '關掉後偷走');
  }],
  ['加速、換倍率時不會跳時間', () => {
    const c = C.createClock(T0); C.setMode(c, T0, { kind: 'run', rate: 60 }); near(C.worldNow(c, T0 + MIN), T0 + H, '60 倍');
    const b = C.worldNow(c, T0 + MIN); C.setMode(c, T0 + MIN, { rate: 600 }); near(C.worldNow(c, T0 + MIN), b, '切換瞬間');
  }],
  ['關掉後繼續走／關掉後停住', () => {
    let c = C.createClock(T0); C.sleep(c, T0); ok(C.worldNow(c, T0 + H) === T0, '睡著時不該走'); C.wake(c, T0 + 8 * H); ok(C.worldNow(c, T0 + 8 * H) === T0 + 8 * H, '沒有補上 8 小時');
    c = C.createClock(T0); C.setOffline(c, { offline: 'stop' }); C.sleep(c, T0); C.wake(c, T0 + 8 * H); ok(C.worldNow(c, T0 + 8 * H) === T0 && c.kind === 'run', '沒有停住');
  }],
  ['加速中關掉，離線照一般速度走', () => {
    const c = C.createClock(T0); C.setMode(c, T0, { kind: 'run', rate: 600 }); C.sleep(c, T0); C.wake(c, T0 + H); near(C.worldNow(c, T0 + H), T0 + H, '離線速度');
  }],
  ['切回現實同步，時間只會往前', () => {
    const c = C.createClock(T0); C.skip(c, T0, 30 * H); C.setMode(c, T0, { kind: 'run' }); C.setMode(c, T0, { kind: 'live' });
    const w = C.worldNow(c, T0); ok(w >= T0 + 30 * H && (w - T0) % D === 0, '倒退了，或時刻對不上');
  }],
  ['手機時鐘被往回調，世界不倒退', () => { const c = C.createClock(T0); ok(C.worldNow(c, T0 - D) === T0, '倒退了'); }],
  ['回到過去某一刻，狀態正確（回溯的底層）', () => {
    const w = ice(), rec = {}; let t = T0;
    for (let i = 0; i < 130; i++) {
      t += 7 * MIN; act(w, t, i % 9 === 4 ? 'eat' : 'move', { id: 'x', at: ['table', 'fridge', 'freezer'][i % 3] });
      if (i % 11 === 0) rec[t] = JSON.parse(JSON.stringify(w.state));
    }
    let n = 0; for (const [k, s] of Object.entries(rec)) { const p = stateAt(w, +k); if (p) { same(p, s, '回溯'); ok(p.items.x.place.at === s.items.x.place.at, '位置不對'); n++; } }
    ok(n >= 5, '可回溯的範圍太短');
  }],
  ['存檔讀回來一模一樣', () => { const w = ice(); act(w, T0 + 9 * MIN, 'eat', { id: 'x' }); const r = unpack(pack({ world: w }, 3, T0)); ok(JSON.stringify(r.data.world) === JSON.stringify(w) && r.rev === 3, '內容不同'); }],
  ['壞掉的檔、太新的檔，都不會硬讀', () => {
    const t = pack({ a: 1 }, 1, T0); ok(unpack(t.replace('\\"a\\":1', '\\"a\\":2')).error, '沒發現被改過'); ok(unpack(t.slice(0, 40)).error, '沒發現不完整');
    ok(unpack(t.replace('"v":1', '"v":99')).newer, '沒發現是新版');
  }],
  ['舊版存檔會一版一版升級', () => {
    const r = unpack(pack({ a: 1 }, 1, T0), { 1: d => ({ ...d, b: 2 }), 2: d => ({ ...d, c: d.b + 1 }) }, 3); ok(r.data.a === 1 && r.data.c === 3 && r.from === 1, '升級結果不對');
    ok(unpack(pack({}, 1, T0), {}, 2).error, '沒有升級方式時應該擋下');
  }],
  ['換人物外觀，人格、記憶、關係不變', () => {
    const a = createActor(person, 'test-a'); a.memory.push({ t: T0, what: '一起吃過冰淇淋' }); a.bonds.player = 3; const b = JSON.stringify({ ...a, look: 0 });
    changeLook(a, 'other'); ok(a.look === 'other' && JSON.stringify({ ...a, look: 0 }) === b, '換外觀動到別的資料');
    ok(!/look|webp|png/.test(JSON.stringify(person)) && !/trait|mood|memory/.test(JSON.stringify(lookA)), '人格和外觀混在一起');
  }],
  ['靜態圖、逐幀動作、大圖切格，用同一個介面', () => {
    const f = { type: 'frames', src: ['a', 'b', 'c', 'd'], fps: 10, hold: 2 };
    ok(frameAt({ type: 'still', src: 'x' }, 999).src === 'x', '靜態圖'); ok(frameAt(f, 150).src === 'b' && frameAt(f, 9999).src === 'c' && frameAt(f, 9999, true).src === 'd', '逐幀停留與離開');
    ok(frameAt({ ...f, hold: null, loop: true }, 450).src === 'a', '循環'); const g = frameAt({ type: 'sheet', src: 's', cols: 2, count: 4, fps: 10, w: 9, h: 7 }, 300); ok(g.x === 9 && g.y === 7, '切格');
  }],
  ['五官只配同一張基準圖，缺素材會退回，不硬拼', () => {
    const c = s => ({ type: 'still', src: s }), L = { ...lookA, poses: { sit: { base: 'N03', clip: c('sit') }, drink: { base: 'P1', clip: { type: 'frames', src: ['1', '2'], fps: 12 } } }, parts: { eyes: { closed: { base: 'N03', clip: c('e') } }, mouth: {} } };
    ok(resolve(L, { pose: 'sit', eyes: 'closed' }).layers.length === 2, '同基準應該能配'); ok(resolve(L, { pose: 'drink', eyes: 'closed' }).layers.length === 1, '不同基準被硬拼');
    ok(resolve(L, { pose: 'phone', eyes: 'left' }).pose === 'sit', '缺姿勢沒有退回');
  }],
  ['眨眼間隔不固定、不循環，累了眨更多', () => {
    const n = blinkPlan(7, 3e5), gaps = n.slice(1).map((b, i) => Math.round(b.at - n[i].at)); ok(n.length > 40 && n.length < 160, '次數不自然：' + n.length); ok(new Set(gaps).size > gaps.length * .8, '間隔太規律');
    ok(blinkPlan(7, 3e5, { tired: 1 }).length > n.length, '疲勞沒有影響'); ok(eyesAt(n, n[0].at + 5, 'left') === 'closed' && eyesAt(n, n[0].at - 5, 'left') === 'left', '眨眼與視線');
  }]
];

export function runChecks() {
  return CHECKS.map(([name, fn]) => { try { fn(); return { name, ok: true }; } catch (e) { return { name, ok: false, why: e.message }; } });
}
