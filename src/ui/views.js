/* 物品的呈現方式。每一種只看狀態畫圖，不自己存資料：draw(狀態) 一定畫得出一樣的畫面。 */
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

/* 液面：杯子不動，液面照杯子的內壁形狀升降 */
export class LiquidView extends Base {
  async load() { [this.full, this.half, this.empty] = await Promise.all([this.rig.full, this.rig.half, this.rig.empty].map(image)); this.ok = true; }
  geo(vol) { const q = this.rig.cup, t = 1 - vol; return { y: q.top + q.span * t, w: q.w[0] + q.w[1] * t, h: q.h[0] + q.h[1] * t }; }
  draw(vol) {
    this.last = vol; const v = Math.round(Math.max(0, Math.min(1, vol)) * 400) / 400, k = '' + v; if (!this.ok || k === this.key) return; this.key = k;
    const { x, c, rig } = this, q = rig.cup; x.clearRect(0, 0, c.width, c.height);
    if (v >= 1) x.drawImage(this.full, 0, 0);
    else {
      x.drawImage(this.empty, 0, 0);
      if (v > 0) {
        const e = this.geo(v), [wt, wd, y0, ys] = q.wall, wall = y => wt - wd * (y - y0) / ys, yb = q.floor[0];
        if (e.y < yb) {
          x.save(); x.beginPath(); x.ellipse(q.cx, e.y, e.w, e.h, 0, Math.PI, 0, true);
          x.lineTo(q.cx + wall(yb), yb); x.ellipse(q.cx, yb, wall(yb), q.floor[1], 0, 0, Math.PI); x.closePath(); x.clip(); x.drawImage(this.full, 0, 0); x.restore();
        }
        const near = e.y - q.top < q.span * .2 ? 1 : .587, s = this.geo(near), im = near === 1 ? this.full : this.half;
        x.save(); x.beginPath(); x.ellipse(q.cx, e.y, e.w, e.h, 0, 0, 7); x.clip(); x.translate(q.cx, e.y); x.scale(e.w / s.w, e.h / s.h); x.translate(-q.cx, -s.y); x.drawImage(im, 0, 0); x.restore();
      }
    }
    tintInto(x, c.width, c.height, this.tint, this.empty);
  }
}
export const VIEWS = { pieces: PiecesView, liquid: LiquidView };
