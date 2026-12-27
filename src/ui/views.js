/* 物品的呈現方式。每一種只看狀態畫圖，不自己存資料：draw(狀態) 一定畫得出一樣的畫面。 */
import { drawCup, warm, CUP } from './cup3d.js';
const A = n => `assets/items/${n}.webp`, imgs = new Map();
export function image(n) { if (!imgs.has(n)) { const i = new Image(); i.src = A(n); imgs.set(n, i.decode().then(() => i, e => { imgs.delete(n); throw e; })); } return imgs.get(n); }
export function tintInto(ctx, w, h, [r, g, b], mask) {
  if (r === 1 && g === 1 && b === 1) return;
  ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = `rgb(${r * 255 | 0},${g * 255 | 0},${b * 255 | 0})`; ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'destination-in'; ctx.drawImage(mask, 0, 0, w, h); ctx.restore();
}
class Base {
  constructor(rig) { this.rig = rig; this.c = document.createElement('canvas');[this.c.width, this.c.height] = rig.size; this.x = this.c.getContext('2d'); this.tint = [1, 1, 1]; this.key = ''; }
  setTint(t) { this.tint = t; this.key = ''; if (this.last !== undefined && this.ok) this.draw(this.last); }
}

/* 分件：盤子＋還在的每一塊。拿走的那塊由 lift() 變成一個獨立物件移動，原地就真的少一塊 */
export class PiecesView extends Base {
  async load() { [this.base, this.sheet] = await Promise.all([image(this.rig.base), image(this.rig.sheet)]); this.ok = true; }
  draw(list) {
    this.last = list; const k = list.join(); if (!this.ok || k === this.key) return; this.key = k;
    const { x, c, rig } = this; x.clearRect(0, 0, c.width, c.height); x.drawImage(this.base, 0, 0);
    x.save(); x.shadowColor = 'rgba(45,25,12,.42)'; x.shadowBlur = 9; x.shadowOffsetX = 3; x.shadowOffsetY = 5;
    for (const i of list) { const b = rig.boxes[i]; x.drawImage(this.sheet, ...b, ...b); } x.restore();
    tintInto(x, c.width, c.height, this.tint, this.base);
  }
  hit(px, py, list) { let best = null, d = 26; for (const i of list) { const [x, y, w, h] = this.rig.boxes[i], q = Math.hypot(Math.max(x - px, 0, px - x - w), Math.max(y - py, 0, py - y - h)); if (q < d) { d = q; best = i; } } return best; }
  lift(i) {
    const [x, y, w, h] = this.rig.boxes[i], c = document.createElement('canvas'), m = document.createElement('canvas'); c.width = m.width = w; c.height = m.height = h;
    m.getContext('2d').drawImage(this.sheet, x, y, w, h, 0, 0, w, h); const g = c.getContext('2d'); g.drawImage(m, 0, 0); tintInto(g, w, h, this.tint, m); return { c, box: [x, y, w, h] };
  }
}

/* 杯裝液體：杯子可以傾斜，液面永遠水平（畫法在 cup3d.js） */
export class LiquidView extends Base {
  constructor(rig) { super(rig); this.c.width = 523; this.c.height = 1209; this.c.style.marginTop = `${-CUP.top / CUP.w * 100}%`; this.pose = { tilt: 0, slosh: 0 }; }
  async load() { const [full, half, empty] = await Promise.all([this.rig.full, this.rig.half, this.rig.empty].map(image)); this.set = { full, half, empty }; this.ok = true; warm(); }
  draw(vol, pose = this.pose) {
    this.last = vol; this.pose = pose; const v = Math.round(Math.max(0, Math.min(1, vol)) * 1000) / 1000, k = [v, pose.tilt.toFixed(1), pose.slosh.toFixed(1)].join(); if (!this.ok || k === this.key) return; this.key = k;
    drawCup(this.x, this.set, { vol: v, tilt: pose.tilt, slosh: pose.slosh, tint: this.tint });
  }
}
export const VIEWS = { pieces: PiecesView, liquid: LiquidView };
