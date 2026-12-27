/* 餐桌近景。只新增、移走、更新有變的那一個物品，不重畫整頁。座標是底圖 941×1672 的像素。
   物品的消耗和移動一律是真的位移：拿走、舉起、放下、搬走，沒有淡出。 */
import { ITEMS } from '../data/items.js';
import { RIGS } from '../data/rigs.js';
import { meltStage, condition, amountText } from '../core/world.js';
import { Sprite, pixels } from './sprite.js';
import { VIEWS } from './views.js';
import { Mover } from './motion.js';

export const SLOTS = { fl: [290, 1500, 1], fr: [650, 1500, 1], bl: [300, 1165, .74], br: [640, 1165, .74] };
const W = 941, H = 1672, MOUTH = [470, 1700];
const url = (def, left, stage) => `assets/items/${def.view.art}_${left}_${left && def.melts ? stage : 0}.webp`;
export const freeSlot = s => { const used = new Set(Object.values(s.items).filter(i => i.place.at === 'table').map(i => i.place.slot)); return Object.keys(SLOTS).find(k => !used.has(k)) || null; };
const tag = (n, c) => { const e = document.createElement(n); if (c) e.className = c; return e; };

export class TableView {
  constructor(root, { pick, act, hint }) {
    this.stage = root.querySelector('#stage'); this.night = root.querySelector('#night'); this.box = root.querySelector('#items');
    this.nodes = new Map(); this.level = -1; this.tint = [1, 1, 1]; this.pick = pick; this.act = act; this.hint = hint; this.first = true;
    this.box.addEventListener('contextmenu', e => e.preventDefault());
    this.fit(); addEventListener('resize', () => this.fit());
  }
  fit() {
    const vw = innerWidth, vh = innerHeight, k = this.k = Math.max(vw / W, vh / H);
    this.stage.style.transform = `translate(${(vw - W * k) / 2}px,${(vh - H * k) * .8}px) scale(${k})`;
  }
  /* 0 白天 ~ 1 晚上，分 40 段，變了才重畫 */
  light(level) {
    const q = Math.round(level * 40) / 40; if (q === this.level) return; this.level = q;
    this.night.style.opacity = q; const m = (d, n) => d + (n - d) * q; this.tint = [m(1, .96), m(1, .83), m(1, .65)];
    for (const n of this.nodes.values()) n.setTint(this.tint);
  }
  update(s) {
    this.s = s;
    for (const [id, n] of this.nodes) if (s.items[id]?.place.at !== 'table') { this.nodes.delete(id); this.carryOut(n); }
    for (const it of Object.values(s.items)) {
      const def = ITEMS[it.kind]; if (it.place.at !== 'table' || !def?.view || !SLOTS[it.place.slot]) continue;
      let n = this.nodes.get(it.id);
      if (!n) { n = this.make(it, def); this.nodes.set(it.id, n); }
      n.show(it);
      const label = `${def.name}，${amountText(it)}，${condition(s, it).join('、')}`; if (label !== n.label) n.el.setAttribute('aria-label', n.label = label);
    }
    this.first = false;
  }
  make(it, def) {
    const [x, y, k] = SLOTS[it.place.slot], w = def.view.w * k, rig = RIGS[it.kind], View = VIEWS[rig.view];
    const el = tag('button', 'it'), shade = tag('i'), b = tag('div', 'b'), n = { el, b, shade, id: it.id, x, y, w, rig, def };
    el.dataset.id = it.id; el.style.cssText = `left:${x - w / 2}px;bottom:${H - y}px;width:${w}px;z-index:${y}`;
    if (View) {
      const v = n.view = new View(rig); v.tint = this.tint; b.append(v.c); const want = i => rig.view === 'pieces' ? i.pieces : n.live ?? i.vol;
      n.show = i => v.draw(want(i)); n.setTint = t => v.setTint(t); v.load().then(() => { const i = this.s.items[it.id]; if (i) n.show(i); }).catch(() => this.hint('圖片沒有載入，請重新整理'));
    } else {
      const c = tag('canvas'), sp = new Sprite(c); sp.tint = this.tint; b.append(c); n.setTint = t => sp.setTint(t);
      n.show = i => { const u = url(def, i.left, meltStage(this.s, i)); if (u !== n.url) { n.url = u; sp.show(u, 1500).catch(() => { n.url = ''; }); } };
      if (def.melts) for (const m of [0, 1, 2, 3]) pixels(url(def, it.left || 2, m)).catch(() => {});
    }
    el.append(shade, b);
    /* up：0 在桌上、1 拿到嘴邊；away：往右搬離畫面 */
    n.move = new Mover({ up: 0, away: 0 }, p => {
      const dx = (MOUTH[0] - x) * p.up + 1000 * p.away, dy = (MOUTH[1] - y) * p.up - 70 * Math.sin(Math.min(1, p.up) * Math.PI) - 90 * Math.sin(Math.min(1, p.away * 1.6) * Math.PI / 2), sc = 1 + (330 / w - 1) * p.up;
      b.style.transform = p.up || p.away ? `translate(${dx}px,${dy}px) scale(${sc})` : ''; /* 影子跟著東西在桌面上走，離桌面越高越淡越散 */ shade.style.opacity = Math.max(0, 1 - p.up * 1.5 - Math.min(.55, p.away * 3)); shade.style.transform = `translateX(${dx * (p.away ? 1 : .4)}px) scale(${1 + Math.max(p.up, Math.min(.3, p.away * 2)) * .3})`; el.style.zIndex = p.up > .02 ? 2500 : y;
    });
    this.touch(n); this.box.append(el);
    if (!this.first) { n.move.set({ away: 1 }); n.move.play({ ms: 720, tracks: { away: [[0, 1], [1, 0, 'out']] } }); }
    return n;
  }
  carryOut(n) { n.el.style.pointerEvents = 'none'; n.stop?.(); n.move.play({ ms: 640, tracks: { up: [[0, null], [.4, 0]], away: [[0, 0], [1, 1, 'in']] } }).then(() => n.el.remove()); }

  touch(n) {
    const it = () => this.s.items[n.id], { el, rig } = n;
    if (rig.view === 'liquid') this.touchCup(n, it);
    el.addEventListener('click', e => {
      if (n.skip) { n.skip = false; return; }
      if (rig.view === 'pieces' && it()?.pieces.length && e.detail !== 0) {
        const r = n.view.c.getBoundingClientRect(), p = n.view.hit((e.clientX - r.left) / r.width * rig.size[0], (e.clientY - r.top) / r.height * rig.size[1], it().pieces);
        if (p != null) return this.takePiece(n, p);
      }
      this.pick(n.id, el);
    });
  }

  /* 拿一塊：那一塊離開盤子、舉起來、送到嘴邊。中途再點別塊不會打架 */
  takePiece(n, i) {
    if (!n.view.ok) return;
    const { c, box: [bx, by, bw, bh] } = n.view.lift(i), k = n.w / n.rig.size[0], f = tag('div', 'fly'), sh = tag('i'), x = n.x - n.w / 2 + (bx + bw / 2) * k, y = n.y - n.rig.size[1] * k + (by + bh / 2) * k;
    f.style.cssText = `left:${x - bw * k / 2}px;top:${y - bh * k / 2}px;width:${bw * k}px`; f.append(sh, c); this.box.append(f);
    this.act('take', { id: n.id, piece: i });
    const m = new Mover({ lift: 0, go: 0 }, p => { c.style.transform = `translate(${(MOUTH[0] - x) * p.go}px,${(MOUTH[1] + 140 - y) * p.go - 46 * p.lift}px) rotate(${-7 * p.lift + 5 * p.go}deg) scale(${1 + .16 * p.lift + 1.7 * p.go})`; sh.style.opacity = Math.max(0, .8 - p.lift * .45 - p.go * 3); sh.style.transform = `scale(${1 + p.lift * .35})`; });
    m.play(n.rig.take).then(() => f.remove());
  }

  /* 按住：拿起杯子喝，液面一直降；放開：放回桌上 */
  touchCup(n, it) {
    const { el, rig } = n; let timer, last, raf, down = false;
    const sip = t => { if (!down) return; const dt = Math.min(60, t - (last ?? t)); last = t; n.live = Math.max(0, n.live - rig.sip / rig.ml * dt / 1000); n.view.draw(n.live); if (n.live > 0) raf = requestAnimationFrame(sip); else stop(); };
    const start = async () => { const i = it(); if (!i || !(i.vol > 0) || !n.view.ok) return; n.skip = true; down = true; n.live = i.vol; last = null; this.pick(null); if (await n.move.play(rig.raise) && down) raf = requestAnimationFrame(sip); };
    const stop = n.stop = () => { clearTimeout(timer); if (!down) return; down = false; cancelAnimationFrame(raf); const to = n.live; n.live = undefined; this.act('drink', { id: n.id, to }); n.move.play(rig.lower); };
    el.addEventListener('pointerdown', e => { if (e.button) return; n.skip = false; el.setPointerCapture?.(e.pointerId); timer = setTimeout(start, 220); });
    for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(k, stop);
  }
  /* 切到背景：正在喝的先放下並存好 */
  settle() { for (const n of this.nodes.values()) n.stop?.(); }
}
