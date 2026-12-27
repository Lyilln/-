/* 坐在餐桌對面的人物。照 look 給的圖層畫；換外觀不用改這裡。
   眨眼是眼皮由上往下蓋（局部遮罩），不是整張換圖，也不是半透明疊過去。 */
import { resolve } from '../npc/look.js';
import { blinkPlan } from '../npc/perform.js';
const load = async s => { const i = new Image(); i.src = s; await i.decode(); return i; };
const EDGE = 876, SCALE = .5, TOP = 404;   /* 桌子遠端邊緣；坐著時頭跟椅子的比例 */

export class ActorView {
  constructor(stage, look) { this.look = look; this.im = new Map(); this.want = { pose: 'sit', eyes: 'front', mouth: 'rest' }; this.lid = 0; this.tint = [1, 1, 1];
    this.c = document.createElement('canvas'); this.x = this.c.getContext('2d'); this.box = document.createElement('div'); this.box.className = 'actor'; this.box.style.cssText = `left:0;top:0;width:941px;height:${EDGE}px`; this.box.append(this.c); stage.insertBefore(this.box, stage.querySelector('#items')); }
  async start() {
    const all = [...Object.values(this.look.poses), ...Object.values(this.look.parts).flatMap(Object.values)]; await Promise.all(all.map(async p => this.im.set(p.clip.src, await load(p.clip.src))));
    if (this.dead) return; const p = this.look.poses.sit; [this.c.width, this.c.height] = p.size; this.c.style.cssText = `width:${p.size[0] * SCALE}px;left:${470 - p.anchor.x * SCALE}px;top:${TOP}px`; this.paint(); this.seed = Date.now(); this.t0 = performance.now(); this.plan = blinkPlan(this.seed, 6e5); this.next(); this.breathe();
  }
  paint() {
    const { x, c } = this, r = resolve(this.look, this.want); x.clearRect(0, 0, c.width, c.height);
    for (const l of r.layers) { const i = this.im.get(l.clip.src); l.box ? x.drawImage(i, l.box[0], l.box[1]) : x.drawImage(i, 0, 0); }
    if (this.lid > 0) { const p = this.look.parts.eyes.closed, [a, b] = p.lid, [bx, by, bw, bh] = p.box; x.save(); x.beginPath(); if (this.lid >= 1) x.rect(bx, by, bw, bh); else { x.rect(bx, by, bw, a - by + (b - a) * this.lid); } x.clip(); x.drawImage(this.im.get(p.clip.src), bx, by); x.restore(); }
    const [r1, g, b] = this.tint; if (r1 < 1) { x.save(); x.globalCompositeOperation = 'multiply'; x.fillStyle = `rgb(${r1 * 255},${g * 255},${b * 255})`; x.fillRect(0, 0, c.width, c.height); x.globalCompositeOperation = 'destination-in'; x.drawImage(this.im.get(this.look.poses.sit.clip.src), 0, 0); x.restore(); }
  }
  light(t) { if (t.join() === this.tint.join()) return; this.tint = t.map(v => Math.min(1, v * .97)); if (this.plan) this.paint(); }
  set(o) { Object.assign(this.want, o); if (this.plan) this.paint(); }
  next() { const now = performance.now() - this.t0, b = this.plan.find(q => q.at > now); if (!b) return; this.timer = setTimeout(() => this.blink(b.for), b.at - now); }
  blink(hold) {
    const t0 = performance.now(), down = 55, up = 95;
    const f = t => { if (this.dead) return; const e = t - t0; this.lid = e < down ? Math.max(0, e / down) : e < down + hold - 50 ? 1 : Math.max(0, 1 - (e - down - hold + 50) / up); this.paint(); if (e < down + hold + up) requestAnimationFrame(f); else { this.lid = 0; this.paint(); this.next(); } };
    requestAnimationFrame(f);
  }
  /* 呼吸：每一口長短、深淺都不同 */
  breathe() { if (this.dead) return; const d = .0022 + Math.random() * .0018, a = this.c.animate([{ transform: 'none' }, { transform: `scaleY(${1 + d})`, offset: .42 }, { transform: 'none' }], { duration: 3300 + Math.random() * 1700, easing: 'ease-in-out' }); a.onfinish = () => this.breathe(); }
  remove() { this.dead = true; clearTimeout(this.timer); this.box.remove(); }
}
