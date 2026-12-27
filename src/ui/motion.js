/* 共用動作引擎。一個動作＝幾條軌道，每條軌道有關鍵幀 [時間0~1, 值]，可以隨時中斷、改接下一段。
   軌道名稱由物品自己決定：x、y、scale、rotate、level（液面）、open（開合角度）、mask、frame（逐幀第幾格）… */
export const EASE = {
  line: t => t, out: t => 1 - (1 - t) ** 3, in: t => t * t * t, both: t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2
};
export function sample(track, t) {
  if (t <= track[0][0]) return track[0][1];
  for (let i = 1; i < track.length; i++) {
    const [b, v, e = 'both'] = track[i], [a, u] = track[i - 1];
    if (t <= b) return u + (v - u) * (EASE[e] || EASE.both)(b === a ? 1 : (t - a) / (b - a));
  }
  return track[track.length - 1][1];
}
/* tracks 裡寫 null 代表「從現在的位置開始」，所以中途打斷再接下一段不會跳 */
export function compile(tracks, from = {}) {
  return Object.fromEntries(Object.entries(tracks).map(([k, t]) => [k, t.map(([a, v, e]) => [a, v ?? from[k] ?? 0, e])]));
}
const live = new Set(); let on = false;
function loop(t) { for (const m of [...live]) m.tick(t); if (live.size) requestAnimationFrame(loop); else on = false; }

export class Mover {
  constructor(pose, apply) { this.pose = { ...pose }; this.apply = apply; this.job = null; }
  play({ ms, tracks, marks = [] }) {
    if (this.job) this.job.end(false);
    const tr = compile(tracks, this.pose), left = [...marks].sort((a, b) => a[0] - b[0]);
    return new Promise(ok => {
      let t0 = null;
      const step = p => { for (const k in tr) this.pose[k] = sample(tr[k], p); while (left.length && p >= left[0][0]) left.shift()[1](); this.apply(this.pose, p); };
      const end = done => { if (this.job !== job) return; this.job = null; live.delete(this); ok(done); };
      const job = this.job = { end };
      this.tick = t => { t0 ??= t; const p = Math.min(1, (t - t0) / ms); step(p); if (p >= 1) end(true); };
      live.add(this); if (!on) { on = true; requestAnimationFrame(loop); }
    });
  }
  set(p) { Object.assign(this.pose, p); this.apply(this.pose, 1); }
}
