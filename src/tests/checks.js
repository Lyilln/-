/* 引擎檢查。電腦（node）跟手機（測試面板）跑的是同一份。 */
import * as C from '../core/clock.js';
import { createWorld, act, advance, stateAt, meltStage, condition } from '../core/world.js';
import { ITEMS } from '../data/items.js';
import { pack, unpack } from '../core/save.js';
import { frameAt } from '../npc/clip.js';
import { resolve } from '../npc/look.js';
import { blinkPlan, eyesAt } from '../npc/perform.js';
import { createActor, changeLook } from '../npc/actor.js';
import { compose } from '../body/compose.js';
import { createPlayer, wear, takeOff } from '../body/player.js';
import { snap, apply, between } from '../body/geometry.js';
import { retone } from '../body/color.js';
import { sample, compile } from '../ui/motion.js';
import { MIGRATIONS } from '../core/save.js';
import { level, pourAngle, CUP } from '../ui/cup3d.js';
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
    ok(unpack(t.replace(/"v":\d+/, '"v":99')).newer, '沒發現是新版');
  }],
  ['舊版存檔會一版一版升級', () => {
    const one = x => pack(x, 1, T0).replace(/"v":\d+/, '"v":1'), r = unpack(one({ a: 1 }), { 1: d => ({ ...d, b: 2 }), 2: d => ({ ...d, c: d.b + 1 }) }, 3); ok(r.data.a === 1 && r.data.c === 3 && r.from === 1, '升級結果不對');
    ok(unpack(one({}), {}, 2).error, '沒有升級方式時應該擋下');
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
  }],
  ['巧克力一塊一塊少，拿過的不能再拿', () => {
    const w = createWorld(T0); act(w, T0, 'add', { kind: 'choco', at: 'table', id: 'c' }); const c = w.state.items.c; ok(c.pieces.length === 8, '不是 8 塊');
    act(w, T0, 'take', { id: 'c', piece: 3 }); act(w, T0, 'take', { id: 'c', piece: 3 }); ok(c.left === 7 && !c.pieces.includes(3), '數量不對'); for (const p of [0, 1, 2, 4, 5, 6, 7]) act(w, T0, 'take', { id: 'c', piece: p }); ok(c.left === 0 && condition(w.state, c)[0] === '吃完了', '吃完沒有歸零');
  }],
  ['牛奶液面只會下降，溫度和新鮮度不受影響', () => {
    const w = createWorld(T0); act(w, T0, 'add', { kind: 'milk', at: 'table', id: 'm' }); act(w, T0 + 30 * MIN, 'drink', { id: 'm', to: .6 }); const m = w.state.items.m, t = m.s.temp; ok(m.vol === .6 && t > 10, '液面或溫度不對');
    act(w, T0 + 30 * MIN, 'drink', { id: 'm', to: .9 }); ok(m.vol === .6, '液面變高了'); act(w, T0 + 30 * MIN, 'drink', { id: 'm', to: .01 }); ok(m.vol === 0 && m.left === 0 && m.s.temp === t, '沒有喝完');
  }],
  ['舊存檔升級後，剩的份量一樣', () => {
    const it = (kind, left) => ({ id: kind, kind, left, place: { at: 'table', slot: 'bl' }, since: T0, at: T0, s: { temp: 4, fresh: 1 } });
    const d = MIGRATIONS[1]({ clock: {}, world: { v: 1, state: { t: T0, room: 25, dry: .5, tune: { melt: [5, 15, 35] }, seq: 2, items: { choco: it('choco', 1), milk: it('milk', 1) } }, log: [{ type: 'eat', id: 'milk', t: T0 }], snaps: [], n: 1 } });
    ok(d.world.state.items.choco.pieces.length === 4 && d.world.state.items.milk.vol === .5, '份量變了'); act(d.world, T0 + MIN, 'take', { id: 'choco', piece: 4 }); ok(stateAt(d.world, T0 + MIN).items.choco.left === 3, '升級後不能回溯');
  }],
  ['動作中途打斷再接下一段，不會跳位', () => {
    const up = [[0, null], [1, 1]], mid = sample(compile({ up }, { up: 0 }).up, .4), back = compile({ up: [[0, null], [1, 0]] }, { up: mid }).up; near(sample(back, 0), mid, '接點'); near(sample(back, 1), 0, '終點'); ok(sample([[0, 0], [.5, 1], [1, 1]], .7) === 1, '停留');
  }],
  ['袖口、手錶跟著手腕移動和旋轉', () => {
    const from = { x: 50, y: 20, angle: 10, size: 40 }, to = { x: 300, y: 500, angle: 100, size: 80 }, m = snap(from, to), [x, y] = apply(m, 50, 20); near(x, 300, 'x'); near(y, 500, 'y'); const [a, b] = apply(m, 50 + 40 * Math.cos(10 * Math.PI / 180), 20 + 40 * Math.sin(10 * Math.PI / 180)); near(a, 300 + 80 * Math.cos(100 * Math.PI / 180), '方向 x'); near(b, 500 + 80 * Math.sin(100 * Math.PI / 180), '方向 y'); near(between({ ...from, angle: 170 }, { ...from, angle: -170 }, .5).angle, 180, '跨 180 度');
  }],
  ['穿搭決定看得到什麼：長袖蓋手錶、短袖露手臂、沒穿的不出現', () => {
    const P = { x: 0, y: 0, angle: 0, size: 10 }, art = n => ({ pinch: { src: n, point: P } }), bodies = { b1: { tone: [200, 160, 140], poses: { pinch: { front: 'hand', back: 'fingers', shows: .5, points: { wrist: P, index: P, grip: P } } } } };
    const G = { knit: { sleeve: 'long', art: art('knit') }, tee: { sleeve: 'short', art: art('tee') }, coat: { sleeve: 'long', art: art('coat') }, dress: { sleeve: 'long', pattern: 'knit' }, watch: { on: 'wrist', art: art('watch') }, ring: { on: 'finger', art: art('ring') }, cape: { sleeve: 'long' } };
    const p = createPlayer(), go = () => compose({ player: p, bodies, garments: G, pose: 'pinch' }), names = r => r.layers.map(l => l.src).join();
    ok(!go().complete && go().missing[0].what === 'hand', '還沒設定身體就不該顯示'); p.body.base = 'b1'; wear(p, { id: 'watch' }); wear(p, { id: 'ring', finger: 'index' }); wear(p, { id: 'tee' });
    ok(names(go()) === 'fingers,hand,ring,watch', '短袖：' + names(go())); wear(p, { id: 'knit' }); ok(names(go()) === 'fingers,hand,ring,knit' && go().bare === null, '長袖：' + names(go())); wear(p, { id: 'coat' }); ok(names(go()).endsWith('knit,coat'), '外套要在外層');
    takeOff(p, 'ring'); ok(!names(go()).includes('ring'), '拿掉的戒指還在'); takeOff(p, 'coat'); takeOff(p, 'knit'); wear(p, { id: 'dress' }); ok(names(go()).endsWith('knit'), '同版型沒有共用'); wear(p, { id: 'cape' }); ok(!go().complete && !go().layers.length && go().missing[0].garment === 'cape', '缺素材時不該硬畫');
  }],
  ['手上的東西夾在手指和手掌之間', () => {
    const P = { x: 0, y: 0, angle: 0, size: 10 }, p = createPlayer(); p.body.base = 'b'; const r = compose({ player: p, garments: {}, pose: 'cup', held: { id: 'milk', src: 'glass', grips: { cup: P } }, bodies: { b: { poses: { cup: { back: 'palm', front: 'fingers', shows: .5, points: { grip: P } } } } } }); ok(r.layers.map(l => l.src).join() === 'palm,glass,fingers', '順序錯了');
  }],
  ['換膚色保留明暗，反光不變色', () => {
    const q = retone(new Uint8ClampedArray([210, 170, 150, 255, 105, 85, 75, 255, 255, 255, 255, 255, 9, 9, 9, 0]), [210, 170, 150], [120, 80, 60]); ok(Math.abs(q[0] - 120) < 3 && Math.abs(q[2] - 60) < 3 && q[4] < q[0] && q[8] === 255 && q[12] === 9, '膚色結果不對：' + [...q]);
  }],
  ['杯子傾斜時牛奶體積不變，越少要傾越多才喝得到', () => {
    near(level(0, 1), CUP.fullH, '直立滿杯的液面', .02); const R = Math.PI / 180, a = pourAngle(1), b = pourAngle(.5), c = pourAngle(.1); ok(a > 5 && a < b && b < c && c <= 82, `角度 ${a} ${b} ${c}`);
    /* 用另一種算法（細格子）核對傾 40 度時的體積 */
    const v = (t, lv) => { let s = 0; for (let h = 2; h < CUP.H; h += 5) { const r = CUP.in[0] + CUP.in[1] * h; for (let f = -r; f < r; f += 5) if (h * Math.cos(t * R) - f * Math.sin(t * R) < lv) s += Math.sqrt(r * r - f * f); } return s; };
    for (const q of [.3, .5]) near(v(40, level(40, q)), v(0, level(0, q)), '傾斜前後體積', .03);
  }]
];

export function runChecks() {
  return CHECKS.map(([name, fn]) => { try { fn(); return { name, ok: true }; } catch (e) { return { name, ok: false, why: e.message }; } });
}
