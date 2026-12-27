/* 物品變化規則。每一條都用「經過多久」直接算出結果，不是一格一格累加，
   所以走 1 次 8 小時，跟走 28800 次 1 秒，結果一樣。

   規則：(s 物品狀態, p 這種物品的參數, env 環境, min 經過幾分鐘) => 直接改 s
   env：{ temp 溫度, dry 乾燥程度 0~1, power 有沒有插電 }

   以後新增物品，多半只要在 data/items.js 填參數，不用改這裡。 */
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const HOUR = 60;

export const PROCESSES = {
  /* 溫度慢慢接近環境（熱茶變涼、東西冰回去） */
  thermal: (s, p, env, min) => { s.temp = env.temp + (s.temp - env.temp) * Math.exp(-min / p.tau); },

  /* 融化。單位是「在 25 度放了幾分鐘」；0 度以下不融，冰回去也不會變回原形 */
  melt: (s, p, env, min) => { s.melt = Math.min(p.max || 240, (s.melt || 0) + min * Math.max(0, env.temp) / 25); },

  /* 變質：溫度每差 10 度，速度差 2.5 倍；冷凍幾乎不變 */
  spoil: (s, p, env, min) => { if (env.temp > -10) s.fresh = clamp(s.fresh - min / (p.hours25 * HOUR) * Math.pow(2.5, (env.temp - 25) / 10)); },

  /* 氣泡、香味這類會慢慢散掉的 */
  fade: (s, p, env, min) => { s[p.key] = clamp(s[p.key]) * Math.exp(-min / p.tau); },

  /* 燃燒：點著才會變短 */
  burn: (s, p, env, min) => { if (!s.lit) return; s.length = clamp(s.length - min / (p.hours * HOUR)); if (!s.length) s.lit = false; },

  /* 晾乾 */
  dry: (s, p, env, min) => { s.wet = clamp(s.wet - min / (p.hours * HOUR) * (0.4 + env.dry * 1.2)); },

  /* 電量 */
  battery: (s, p, env, min) => { s.charge = clamp(s.charge + min / HOUR * (env.power ? 1 / p.chargeHours : -1 / p.lastHours)); }
};
