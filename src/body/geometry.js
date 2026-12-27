/* 對位。每張素材都標出手腕、手肘或手指根部在哪裡：{ x, y, angle（度）, size }。
   袖口、手錶、戒指用這個點貼到目前動作的同一個點，所以手怎麼移、怎麼轉、怎麼換幀都跟著走。 */
const R = Math.PI / 180;
export function snap(from, to) {
  const s = to.size / from.size, a = (to.angle - from.angle) * R, c = Math.cos(a) * s, n = Math.sin(a) * s;
  return [c, n, -n, c, to.x - (c * from.x - n * from.y), to.y - (n * from.x + c * from.y)];   /* canvas setTransform 的順序 */
}
export const apply = ([a, b, c, d, e, f], x, y) => [a * x + c * y + e, b * x + d * y + f];
/* 逐幀之間的對位點也要平滑，不然袖口會抖 */
export function between(p, q, t) { const d = ((q.angle - p.angle + 540) % 360) - 180, m = (u, v) => u + (v - u) * t; return { x: m(p.x, q.x), y: m(p.y, q.y), angle: p.angle + d * t, size: m(p.size, q.size) }; }
