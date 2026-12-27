/* 世界時間
   世界時間永遠由「錨點 + 現實經過時間 × 倍率」算出來，不靠每一格累加，
   所以加速、暫停、離線、重開都走同一條公式。

   kind：'live' 跟現實同步｜'run' 自己走（倍率 rate）｜'paused' 暫停
   offline：'run' 關掉後繼續走｜'stop' 關掉後停住
   offlineRate：離線時的倍率（預設 1，避免加速中忘了關，一晚過掉好幾年）

   新增模式：在 MODES 加一筆就好。 */
export const MODES = {
  live:   { rate: () => 1 },
  run:    { rate: c => c.rate },
  paused: { rate: () => 0 }
};

export const MAX_RATE = 3600;

export function createClock(real, world = real) {
  return { kind: 'live', rate: 1, offline: 'run', offlineRate: 1, world, real, asleep: null };
}

const rateOf = c => (MODES[c.kind] || MODES.paused).rate(c);

/* 現實時鐘被往回調時，世界時間不倒退 */
export function worldNow(c, real) {
  if (c.asleep != null) return c.world;
  return c.world + Math.max(0, real - c.real) * rateOf(c);
}

function rebase(c, real) {
  c.world = worldNow(c, real);
  c.real = real;
}

/* 切到「現實同步」要往前走多少。世界比現實慢：直接追上現在。
   世界已經超前（之前加速過）：時間不能倒退，所以走到下一個「同樣的時刻」，日期會比現實多幾天。 */
export function liveGap(c, real) {
  const w = worldNow(c, real), DAY = 864e5;
  if (w <= real) return real - w;
  return (DAY - ((w - real) % DAY)) % DAY;
}

export function setMode(c, real, { kind = c.kind, rate = c.rate } = {}) {
  if (!MODES[kind]) throw new Error('沒有這種時間模式：' + kind);
  const gap = kind === 'live' && c.kind !== 'live' ? liveGap(c, real) : 0;
  rebase(c, real);
  c.world += gap;
  c.kind = kind;
  const r = Number(rate);
  c.rate = Number.isFinite(r) ? Math.min(MAX_RATE, Math.max(0.1, r)) : 1;
  return c;
}

export function setOffline(c, { offline = c.offline, offlineRate = c.offlineRate } = {}) {
  c.offline = offline === 'stop' ? 'stop' : 'run';
  c.offlineRate = Math.min(MAX_RATE, Math.max(0, Number(offlineRate) || 0));
}

/* 手動往前跳 */
export function skip(c, real, ms) {
  rebase(c, real);
  c.world += Math.max(0, ms);
}

/* 關掉、切到背景 */
export function sleep(c, real) {
  if (c.asleep != null) return;
  rebase(c, real);
  c.asleep = real;
}

/* 重新打開。回傳離線時世界走了多久 */
export function wake(c, real) {
  if (c.asleep == null) return 0;
  const gap = Math.max(0, real - c.asleep), before = c.world;
  c.asleep = null;
  c.real = real;
  if (c.kind === 'paused') return 0;
  if (c.offline === 'run') c.world += gap * (c.kind === 'live' ? 1 : c.offlineRate);
  else if (c.kind === 'live' && gap > 1000) { c.kind = 'run'; c.rate = 1; }
  return c.world - before;
}
