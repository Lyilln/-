/* 每種物品「怎麼動」的設定。新增物品時填這裡，不用另外寫程式。
   view：用哪一種呈現方式　pieces 分件｜liquid 液面｜stages 多階段形態（以後：frames 逐幀、hinge 開合）
   ready:false 代表消耗動作還沒做好，畫面上就不給吃，不拿淡出頂替。 */
export const RIGS = {
  choco: {
    view: 'pieces', ready: true, base: 'choco_0_0', sheet: 'choco_pieces', size: [490, 475],
    boxes: [[72, 119, 86, 108], [161, 121, 84, 106], [248, 123, 85, 105], [335, 120, 82, 107], [68, 238, 88, 107], [160, 239, 84, 106], [248, 240, 86, 106], [336, 239, 86, 107]],
    take: { ms: 820, tracks: { lift: [[0, 0], [.32, 1, 'out'], [1, 1]], go: [[0, 0], [.26, 0], [1, 1, 'in']] } },
    missing: ['第一人稱的手（捏取）']
  },
  milk: {
    view: 'liquid', ready: true, full: 'milk_2_0', half: 'milk_1_0', empty: 'milk_0_0', size: [418, 777],
    ml: 220, sip: 45,   /* 牛奶流到杯口以後，一秒喝幾毫升 */
    tiltSpeed: 75,      /* 一秒最多傾幾度 */
    raise: { ms: 620, tracks: { up: [[0, null], [1, 1, 'both']] } },
    lower: { ms: 980, tracks: { tilt: [[0, null], [.5, 0, 'both']], up: [[0, null], [.28, null], [1, 0, 'both']] } },
    missing: ['第一人稱的手（握杯）']
  },
  iceMint: { view: 'stages', ready: false, missing: ['挖痕', '湯匙', '手（拿湯匙）'] },
  iceVanilla: { view: 'stages', ready: false, missing: ['挖痕', '湯匙', '手（拿湯匙）'] },
  grape: { view: 'stages', ready: false, missing: ['散顆排列（素材已有，下一項製作）', '手（捏取）'] },
  gimbap: { view: 'stages', ready: false, missing: ['單塊飯捲', '筷子', '手（拿筷子）'] }
};
