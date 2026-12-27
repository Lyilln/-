/* 存檔。只存在玩家自己的手機裡，不上傳。
   ・主要放 IndexedDB，另外同步寫一份到 localStorage（App 被突然關掉時比較來得及）
   ・每次更新格式都要加 MIGRATIONS，升級前先把舊檔原封不動留一份
   ・讀到壞掉的檔會退回上一份備份；讀到比程式還新的檔，不寫入，免得蓋壞 */
export const SAVE_V = 2;
export const MIGRATIONS = {
  /* 1→2：巧克力改記「剩哪幾塊」，牛奶改記「液面多高」。舊的動作紀錄照新規則重播會算錯，所以從現在這一刻重新開始記 */
  1: d => {
    const s = d.world.state;
    for (const it of Object.values(s.items)) {
      if (it.kind === 'choco' && !it.pieces) { it.pieces = it.left >= 2 ? [0, 1, 2, 3, 4, 5, 6, 7] : it.left === 1 ? [4, 5, 6, 7] : []; it.left = it.pieces.length; }
      if (it.kind === 'milk' && it.vol == null) { it.vol = it.left / 2; it.left = it.vol; }
    }
    d.world = { v: 2, state: s, log: [], n: 0, snaps: [{ t: s.t, n: 0, state: JSON.parse(JSON.stringify(s)) }] };
    return d;
  }
};
const DB = 'life-infinity', ST = 'saves', MIRROR = 'life-infinity:save', BACKUPS = 5, BACKUP_GAP = 10 * 60000;

const sum = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };

export function pack(data, rev, savedAt) {
  const body = JSON.stringify(data);
  return JSON.stringify({ app: 'LIFE∞', v: SAVE_V, rev, savedAt, sum: sum(body), body });
}

export function unpack(text, migrations = MIGRATIONS, target = SAVE_V) {
  let o;
  try { o = JSON.parse(text); } catch { return { error: '不是存檔，或內容不完整' }; }
  if (!o || o.app !== 'LIFE∞' || typeof o.body !== 'string') return { error: '這不是 LIFE ∞ 的存檔' };
  if (sum(o.body) !== o.sum) return { error: '存檔內容有缺損' };
  if (o.v > target) return { error: '這個存檔比目前的程式新，請先更新', newer: true };
  let d = JSON.parse(o.body), v = o.v;
  while (v < target) {
    if (!migrations[v]) return { error: `缺少第 ${v} 版的升級方式` };
    d = migrations[v](d); v++;
  }
  return { data: d, rev: o.rev, savedAt: o.savedAt, from: o.v };
}

function open() {
  return new Promise((ok, no) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(ST);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
    r.onblocked = () => no(new Error('blocked'));
  });
}
const done = tx => new Promise((ok, no) => { tx.oncomplete = () => ok(); tx.onerror = tx.onabort = () => no(tx.error); });
const get = (st, k) => new Promise((ok, no) => { const r = st.get(k); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });

export class SaveStore {
  constructor() { this.db = null; this.rev = 0; this.lastBackup = 0; this.status = '準備中'; this.locked = ''; this.busy = Promise.resolve(); }

  async init() {
    try { this.db = await open(); } catch { this.db = null; }
    try { navigator.storage?.persist?.(); } catch {}
  }

  async load() {
    const found = [];
    if (this.db) {
      const st = this.db.transaction(ST).objectStore(ST);
      const list = await Promise.all(['main', ...Array.from({ length: BACKUPS }, (_, i) => 'b' + i)].map(k => get(st, k).catch(() => null)));
      list.forEach((text, i) => text && found.push({ text, main: !i }));
    }
    try { const m = localStorage.getItem(MIRROR); if (m) found.push({ text: m, main: true }); } catch {}
    if (!found.length) return null;
    const read = found.map(f => ({ ...f, r: unpack(f.text) }));
    if (read.some(x => x.r.newer)) { this.locked = '存檔比程式新，為了不蓋壞，這次不會寫入'; this.status = this.locked; }
    const good = read.filter(x => x.r.data).sort((a, b) => b.r.rev - a.r.rev);
    if (!good.length) { this.locked ||= '存檔讀不出來，為了不蓋壞，這次不會寫入'; this.status = this.locked; return null; }
    const best = good[0];
    this.rev = best.r.rev;
    if (best.r.from < SAVE_V) await this.keep('v' + best.r.from, best.text);
    return { ...best.r, recovered: read.some(x => x.main && x.r.error && !x.r.newer) };
  }

  async keep(key, text) {
    if (!this.db) return;
    const tx = this.db.transaction(ST, 'readwrite'); tx.objectStore(ST).put(text, key); await done(tx);
  }

  /* 立刻寫 localStorage，再排隊寫 IndexedDB */
  save(data, now = Date.now()) {
    if (this.locked) return Promise.resolve(false);
    const text = pack(data, ++this.rev, now), rev = this.rev;
    try {
      const old = localStorage.getItem(MIRROR), o = old && JSON.parse(old);
      if (o && o.rev >= rev) return this.lock();
      localStorage.setItem(MIRROR, text);
    } catch {}
    this.busy = this.busy.then(() => this.write(text, rev, now)).catch(e => { this.status = '沒存成功：' + (e?.message || e); return false; });
    return this.busy;
  }

  lock() { this.locked = this.status = '遊戲在別的視窗開著，這邊停止存檔，請重新整理'; return Promise.resolve(false); }

  async write(text, rev, now) {
    if (!this.db) { this.status = '已存（只有簡易儲存）'; return true; }
    const tx = this.db.transaction(ST, 'readwrite'), st = tx.objectStore(ST), old = await get(st, 'main');
    let o = null; try { o = old && JSON.parse(old); } catch {}
    if (o && o.rev >= rev) { tx.abort(); return this.lock(); }
    if (old && now - this.lastBackup > BACKUP_GAP) {
      for (let i = BACKUPS - 1; i > 0; i--) { const x = await get(st, 'b' + (i - 1)); if (x) st.put(x, 'b' + i); }
      st.put(old, 'b0'); this.lastBackup = now;
    }
    st.put(text, 'main'); await done(tx);
    this.status = '已存'; return true;
  }
}
