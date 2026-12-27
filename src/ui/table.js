/* 餐桌近景。只新增、移走、更新有變的那一個物品，不重畫整頁。座標是底圖 941×1672 的像素 */
import { ITEMS } from '../data/items.js';
import { meltStage, condition } from '../core/world.js';
import { Sprite, pixels } from './sprite.js';

export const SLOTS = { fl: [290, 1500, 1], fr: [650, 1500, 1], bl: [300, 1165, .74], br: [640, 1165, .74] };
const W = 941, H = 1672;
const url = (def, left, stage) => `assets/items/${def.view.art}_${left}_${left && def.melts ? stage : 0}.webp`;
export const freeSlot = s => { const used = new Set(Object.values(s.items).filter(i => i.place.at === 'table').map(i => i.place.slot)); return Object.keys(SLOTS).find(k => !used.has(k)) || null; };

export class TableView {
  constructor(root, onPick) {
    this.stage = root.querySelector('#stage'); this.night = root.querySelector('#night'); this.box = root.querySelector('#items'); this.nodes = new Map(); this.level = -1;
    this.box.addEventListener('click', e => { const b = e.target.closest('.it'); if (b) onPick(b.dataset.id, b); });
    this.fit(); addEventListener('resize', () => this.fit());
  }
  fit() {
    const vw = innerWidth, vh = innerHeight, k = Math.max(vw / W, vh / H);
    this.stage.style.transform = `translate(${(vw - W * k) / 2}px,${(vh - H * k) * .8}px) scale(${k})`;
  }
  /* 0 白天 ~ 1 晚上，分 40 段，變了才重畫 */
  light(level) {
    const q = Math.round(level * 40) / 40; if (q === this.level) return; this.level = q;
    this.night.style.opacity = q; const m = (d, n) => d + (n - d) * q; this.tint = [m(1, .93), m(1, .76), m(1, .54)];
    for (const n of this.nodes.values()) n.sprite.setTint(this.tint);
  }
  update(s) {
    for (const [id, n] of this.nodes) if (s.items[id]?.place.at !== 'table') { this.nodes.delete(id); n.el.classList.add('out'); setTimeout(() => n.el.remove(), 260); }
    for (const it of Object.values(s.items)) {
      const def = ITEMS[it.kind]; if (it.place.at !== 'table' || !def?.view || !SLOTS[it.place.slot]) continue;
      let n = this.nodes.get(it.id); const st = meltStage(s, it);
      if (!n) { n = this.make(it, def); this.nodes.set(it.id, n); n.sprite.tint = this.tint || [1, 1, 1]; if (def.melts) for (const l of [1, 2]) for (const m of [0, 1, 2, 3]) pixels(url(def, l, m)).catch(() => {}); else for (let l = 0; l <= def.portions; l++) pixels(url(def, l, 0)).catch(() => {}); }
      const u = url(def, it.left, st);
      if (u !== n.url) { n.sprite.show(u, n.left === it.left ? 1500 : 650).catch(() => { n.url = ''; }); n.url = u; n.left = it.left; }
      const label = def.name + '，' + condition(s, it).join('、'); if (label !== n.label) n.el.setAttribute('aria-label', n.label = label);
    }
  }
  make(it, def) {
    const [x, y, k] = SLOTS[it.place.slot], el = document.createElement('button'), c = document.createElement('canvas'), w = def.view.w * k;
    el.className = 'it'; el.dataset.id = it.id; el.style.cssText = `left:${x - w / 2}px;bottom:${H - y}px;width:${w}px;z-index:${y}`; el.append(document.createElement('i'), c); this.box.append(el);
    return { el, sprite: new Sprite(c) };
  }
}
