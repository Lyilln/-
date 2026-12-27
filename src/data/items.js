/* 物品種類。view 是有正式素材、可以顯示的；沒有 view 的只有資料，畫面上不會出現。
   portions：一份有幾塊／幾次。amount：'pieces' 記得剩哪幾塊｜'volume' 記得液面多高（0~1）｜沒寫就是次數。start：剛拿出來時的狀態。 */
const food = (name, portions, view, more = {}) => ({ name, portions, view, start: { temp: 4, fresh: 1 }, process: { thermal: { tau: 40 }, spoil: { hours25: 48 } }, home: 'fridge', ...more });

const iceCream = (name, view) => food(name, 2, view, {
  start: { temp: -18, melt: 0, fresh: 1 },
  process: { thermal: { tau: 25 }, melt: {}, spoil: { hours25: 20 } },
  home: 'freezer', melts: true
});

export const ITEMS = {
  iceMint:    iceCream('薄荷巧克力冰淇淋', { art: 'iceMint', w: 300 }),
  iceVanilla: iceCream('香草冰淇淋', { art: 'iceVanilla', w: 300 }),
  choco:      food('薄荷巧克力', 8, { art: 'choco', w: 290 }, { amount: 'pieces', process: { thermal: { tau: 30 }, spoil: { hours25: 2000 } } }),
  grape:      food('葡萄', 2, { art: 'grape', w: 290 }, { process: { thermal: { tau: 40 }, spoil: { hours25: 72 } } }),
  gimbap:     food('紫菜飯捲', 2, { art: 'gimbap', w: 310 }, { process: { thermal: { tau: 40 }, spoil: { hours25: 10 } } }),
  milk:       food('牛奶', 1, { art: 'milk', w: 150 }, { amount: 'volume', ml: 220, process: { thermal: { tau: 35 }, spoil: { hours25: 8 } } }),

  /* 還沒有素材，只放規則，證明同一套系統裝得下 */
  tea:    { name: '熱茶', portions: 3, start: { temp: 85, fresh: 1 }, process: { thermal: { tau: 30 }, spoil: { hours25: 12 } } },
  soda:   { name: '汽水', portions: 3, start: { temp: 4, fizz: 1 }, process: { thermal: { tau: 35 }, fade: { key: 'fizz', tau: 90 } } },
  flower: { name: '鮮花', portions: 1, start: { fresh: 1 }, process: { spoil: { hours25: 120 } } },
  candle: { name: '蠟燭', portions: 1, start: { length: 1, lit: false }, process: { burn: { hours: 6 } } },
  shirt:  { name: '衣服', portions: 1, start: { wet: 0 }, process: { dry: { hours: 5 } } },
  phone:  { name: '手機', portions: 1, start: { charge: 1 }, process: { battery: { lastHours: 20, chargeHours: 2 } } }
};
