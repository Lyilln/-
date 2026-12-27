/* 玩家的身體與穿搭。角色創建、衣櫃、飾品都只改這裡；第一人稱、鏡子、低頭看都從這裡讀。
   數值是 null 代表還沒設定，不替玩家預設長相。 */
export const createPlayer = () => ({
  body: { base: null, skin: null, handedness: 'right' },             /* base：哪一套身體素材（體型、性別、年齡）；skin：膚色 [r,g,b] */
  nails: { length: 'natural', shape: 'round', color: null, finish: 'gloss' },
  worn: []                                                             /* 衣服與飾品，後面的穿在外面 { id, side? } */
});
export function wear(player, item) { player.worn = player.worn.filter(x => x.id !== item.id || x.side !== item.side); player.worn.push(item); return player; }
export function takeOff(player, id, side) { player.worn = player.worn.filter(x => x.id !== id || (side && x.side !== side)); return player; }
