/* 把「想做的表演」對應到這個外觀有的素材。外觀沒有的，照 fallback 往回找，不會拿別的角度的臉硬拼：
   局部五官一定標明 base（從哪一張圖改出來的），跟目前姿勢的 base 不同就不用。 */
const pickName = (set, name, fallback = {}) => { const seen = new Set(); while (name && !seen.has(name)) { if (set[name]) return name; seen.add(name); name = fallback[name]; } return null; };

export function resolve(look, want) {
  const poseName = pickName(look.poses, want.pose, look.fallback) || look.defaultPose, pose = look.poses[poseName], layers = [{ part: 'body', name: poseName, clip: pose.clip }];
  for (const part of ['eyes', 'mouth', 'brows']) {
    const set = Object.fromEntries(Object.entries(look.parts?.[part] || {}).filter(([, p]) => p.base === pose.base));
    const name = pickName(set, want[part], look.fallback);
    if (name) layers.push({ part, name, clip: set[name].clip, box: set[name].box });
  }
  return { pose: poseName, asked: want.pose, layers, anchor: pose.anchor, move: pose.move || 'fade' };
}
