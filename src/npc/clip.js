/* 一段演出素材。動作引擎只說「要做什麼」，不知道素材是哪一種，所以靜態圖以後可以直接換成逐幀動畫。
   still   一張圖              { type:'still', src }
   frames  逐幀動作            { type:'frames', src:['a.webp',…], fps, loop, hold }   hold 是停在第幾格等待（例如撐著下巴）
   sheet   一張大圖切成很多格   { type:'sheet', src, cols, count, fps, loop, w, h } */
export const TYPES = {
  still:  { length: () => 0, at: c => ({ src: c.src }) },
  frames: { length: c => c.src.length / c.fps * 1000, at: (c, i) => ({ src: c.src[i] }) },
  sheet:  { length: c => c.count / c.fps * 1000, at: (c, i) => ({ src: c.src, x: i % c.cols * c.w, y: (i / c.cols | 0) * c.h, w: c.w, h: c.h }) }
};
export function frameAt(clip, ms, leaving = false) {
  const t = TYPES[clip.type]; if (!t) throw new Error('沒有這種素材：' + clip.type);
  const len = t.length(clip); if (!len) return { ...t.at(clip, 0), done: true };
  const n = clip.type === 'sheet' ? clip.count : clip.src.length;
  let i = Math.floor(Math.max(0, ms) / 1000 * clip.fps + 1e-6);
  const done = !clip.loop && i >= n - 1;
  i = clip.loop ? i % n : Math.min(i, n - 1);
  if (clip.hold != null && !leaving) i = Math.min(i, clip.hold);
  return { ...t.at(clip, i), index: i, done };
}
