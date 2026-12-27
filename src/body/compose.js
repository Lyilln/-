/* 把「身體＋動作＋穿搭＋手上的東西」排成由後到前的圖層。這裡只決定畫什麼、貼在哪，不碰圖片內容。

   手臂位置用 0（肩膀）～1（手腕）表示。衣服寫袖子到哪裡（end），就能算出哪一段皮膚、哪些飾品看得到。
   缺任何一張需要的素材，就回報 missing、complete:false，畫面不顯示，不會用別的手或別件衣服頂替。 */
import { snap } from './geometry.js';

export const SLEEVE = { none: 0, cap: .18, short: .32, elbow: .5, threeQuarter: .75, long: 1, extraLong: 1.06 };
const ORDER = { armBack: 10, fingersBack: 20, held: 30, hand: 40, nails: 50, ring: 60, wrist: 70, sleeve: 80 };
const pick = (set, pose, side) => set?.[`${pose}/${side}`] || set?.[pose];

export function compose({ player, bodies, garments, pose, side = 'right', at, held = null, raise = 0 }) {
  const missing = [], layers = [], need = (what, more = {}) => { missing.push({ what, pose, side, ...more }); };
  const art = pick(bodies[player.body.base]?.poses, pose, side);
  if (!art) { need('hand', { body: player.body.base }); return { complete: false, layers: [], missing, bare: null }; }
  const pt = k => at?.[k] || art.points[k], add = (kind, src, m, more) => layers.push({ kind, z: ORDER[kind], src, m, ...more }), self = [1, 0, 0, 1, 0, 0], tone = { from: bodies[player.body.base].tone, to: player.body.skin };

  if (art.back) add('fingersBack', art.back, self, { tone });
  add('hand', art.front, self, { tone });
  if (held) { const h = held.grips?.[pose]; h ? add('held', held.src, snap(h, pt('grip')), { id: held.id }) : need('grip', { item: held.id }); }

  const n = player.nails, nail = art.nails?.[n.length]?.[n.shape];
  if (nail) add('nails', nail, self, { color: n.color, finish: n.finish }); else if (n.length !== 'natural' || n.color) need('nails', { length: n.length, shape: n.shape });

  /* 衣服：由內而外。手舉高時寬鬆的袖子會往下滑一點 */
  const worn = player.worn.map(w => ({ ...w, g: garments[w.id] })).filter(w => w.g && (!w.side || w.side === side));
  let cover = 0;
  worn.filter(w => w.g.sleeve != null).forEach((w, i) => {
    const end = Math.max(0, (SLEEVE[w.g.sleeve] ?? w.g.sleeve) - raise * (w.g.loose || 0) * .14); if (!end || end < art.shows) return;
    cover = Math.max(cover, end);
    const s = pick(w.g.art, pose, side) || pick(garments[w.g.pattern]?.art, pose, side);   /* 同版型共用，特殊款用自己的 */
    s ? add('sleeve', s.src, snap(s.point, pt(s.on || 'wrist')), { id: w.id, z: ORDER.sleeve + i, dye: w.dye || w.g.dye, end }) : need('sleeve', { garment: w.id, pattern: w.g.pattern });
  });

  /* 飾品：被袖子蓋住的不畫；沒蓋住的貼在對應的點 */
  for (const w of worn.filter(w => w.g.on)) {
    const pos = w.g.on.startsWith('finger') ? 1.2 : w.g.pos ?? .95; if (cover > pos && !w.g.over) continue;
    const s = pick(w.g.art, pose, side), spot = w.g.on === 'finger' ? w.finger : w.g.on;
    s && pt(spot) ? add(pos > 1.1 ? 'ring' : 'wrist', s.src, snap(s.point, pt(spot)), { id: w.id, ...(w.g.over && { z: ORDER.sleeve + 9 }) }) : need('accessory', { garment: w.id, spot });
  }
  layers.sort((a, b) => a.z - b.z);
  return { complete: !missing.length, layers: missing.length ? [] : layers, missing, bare: cover >= 1 ? null : [Math.max(cover, art.shows), 1] };
}
