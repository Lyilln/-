/* 小動作的節奏：眨眼、視線、呼吸。只輸出意思，不碰圖片。同一個種子每次結果一樣，方便檢查。 */
export function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* 真人眨眼間隔不固定；累的時候眨得多、閉得久，偶爾連眨兩下 */
export function blinkPlan(seed, ms, { tired = 0 } = {}) {
  const r = rng(seed), out = []; let t = 600 + r() * 2500;
  while (t < ms) {
    const close = 110 + r() * 60 + tired * 120; out.push({ at: t, for: close });
    if (r() < .14) { t += close + 90 + r() * 80; continue; }
    t += 1400 + -Math.log(1 - r() * .98) * (2600 - tired * 1200);
  }
  return out;
}
export const eyesAt = (plan, t, gaze = 'front') => plan.some(b => t >= b.at && t < b.at + b.for) ? 'closed' : gaze;
