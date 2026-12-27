/* 外觀資料。這裡不能出現個性或記憶。技術測試角色，不是最終人物。座標是基準圖 N03 的像素。 */
const still = src => ({ type: 'still', src: `assets/npc/test-a/${src}.webp` }), base = 'N03';
export default {
  id: 'test-a', test: true, defaultPose: 'sit',
  fallback: { left: 'front', right: 'front', down: 'front', wide: 'open', open: 'rest', chin: 'sit', phone: 'sit', drink: 'sit', eat: 'sit' },
  poses: { sit: { base, clip: still('sit'), size: [941, 1000], anchor: { x: 470, y: 50 } } },
  parts: {
    eyes: { closed: { base, clip: still('eyes_closed'), box: [336, 277, 278, 97], lid: [303, 350] }, left: { base, clip: still('eyes_left'), box: [336, 277, 278, 97] } },
    mouth: { open: { base, clip: still('mouth_open'), box: [382, 412, 184, 120] } },
    brows: {}
  }
};
