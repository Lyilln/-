/* 一個物品的畫面。換圖時不是整張半透明疊過去，而是每個像素各自「換過去」：
   從碗底和邊緣開始往上蔓延，任何一點都只看得到新圖或舊圖，所以不會有重影。 */
const cache = new Map();
export function pixels(src) {
  if (!cache.has(src)) {
    const p = (async () => {
      const im = new Image(); im.src = src; await im.decode();
      const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
      const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0);
      return x.getImageData(0, 0, c.width, c.height);
    })();
    p.catch(() => cache.delete(src));
    cache.set(src, p);
  }
  return cache.get(src);
}

const orders = new Map();
function orderOf(w, h) {
  const k = w + 'x' + h; if (orders.has(k)) return orders.get(k);
  const G = 14, g = Float32Array.from({ length: (G + 2) * (G + 2) }, (_, i) => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5; return s - Math.floor(s); });
  const o = new Float32Array(w * h), sm = t => t * t * (3 - 2 * t); let lo = 9, hi = -9;
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
    const u = x / w * G, v = y / h * G, a = u | 0, b = v | 0, fu = sm(u - a), fv = sm(v - b), r = G + 2;
    const n = (g[b * r + a] * (1 - fu) + g[b * r + a + 1] * fu) * (1 - fv) + (g[(b + 1) * r + a] * (1 - fu) + g[(b + 1) * r + a + 1] * fu) * fv;
    const e = Math.hypot(x / w - .5, (y / h - .5) * 1.1) * 1.5;
    const q = (1 - y / h) * .5 + (1 - e) * .35 + n * .16; o[i] = q; if (q < lo) lo = q; if (q > hi) hi = q;
  }
  for (let i = 0; i < o.length; i++) o[i] = (o[i] - lo) / (hi - lo);
  orders.set(k, o); return o;
}
const EDGE = .07;

export class Sprite {
  constructor(canvas) { this.c = canvas; this.x = canvas.getContext('2d'); this.now = null; this.next = null; this.p = 1; this.want = ''; this.tint = [1, 1, 1]; }

  /* 只有真的換圖才動；沒載好之前維持原本的畫面 */
  async show(src, ms = 1300) {
    if (src === this.want) return; this.want = src;
    const im = await pixels(src);
    if (this.want !== src) return;
    if (!this.now) { this.now = im; this.c.width = im.width; this.c.height = im.height; this.buf = this.x.createImageData(im.width, im.height); this.paint(); return; }
    if (this.p < 1) { this.queue = [im, ms]; return; }
    this.start(im, ms);
  }
  start(im, ms) { this.next = im; this.ms = ms; this.p = 0; this.t0 = performance.now(); Sprite.run(this); }
  setTint(t) { if (t.every((v, i) => v === this.tint[i])) return; this.tint = t; this.pair = null; if (this.now) this.paint(); }

  step(t) {
    this.p = Math.min(1, (t - this.t0) / this.ms);
    if (this.p >= 1) { this.now = this.next; this.next = null; }
    this.paint();
    if (this.p >= 1 && this.queue) { const q = this.queue; this.queue = null; if (q[0] !== this.now) this.start(...q); }
    return this.p < 1;
  }
  /* 先把兩張圖調好光線；換圖時大部分像素直接搬，只有正在換的那一小圈要計算 */
  tinted(im) {
    const [r, g, b] = this.tint, d = new Uint8ClampedArray(im.data);
    if (r !== 1 || g !== 1 || b !== 1) for (let i = 0; i < d.length; i += 4) { d[i] *= r; d[i + 1] *= g; d[i + 2] *= b; }
    return d;
  }
  paint() {
    if (!this.next) { this.pair = null; this.buf.data.set(this.tinted(this.now)); this.x.putImageData(this.buf, 0, 0); return; }
    if (!this.pair) { const a = this.tinted(this.now), n = this.tinted(this.next); this.pair = [a, n, new Uint32Array(a.buffer), new Uint32Array(n.buffer), new Uint32Array(this.buf.data.buffer)]; }
    const [a, n, A, N, D] = this.pair, d = this.buf.data, o = orderOf(this.c.width, this.c.height), e = this.p * (1 + EDGE), f = e - EDGE;
    for (let j = 0; j < D.length; j++) {
      const q = o[j];
      if (q >= e) D[j] = A[j]; else if (q <= f) D[j] = N[j];
      else { const k = (e - q) / EDGE, m = 1 - k, i = j << 2; d[i] = a[i] * m + n[i] * k; d[i + 1] = a[i + 1] * m + n[i + 1] * k; d[i + 2] = a[i + 2] * m + n[i + 2] * k; d[i + 3] = a[i + 3] * m + n[i + 3] * k; }
    }
    this.x.putImageData(this.buf, 0, 0);
  }
  static live = new Set(); static on = false;
  static run(s) {
    Sprite.live.add(s); if (Sprite.on) return; Sprite.on = true;
    const f = t => { for (const q of Sprite.live) if (!q.step(t)) Sprite.live.delete(q); if (Sprite.live.size) requestAnimationFrame(f); else Sprite.on = false; };
    requestAnimationFrame(f);
  }
}
