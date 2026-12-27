/* 第一人稱能看到身體的視角。每個視角是一組獨立素材，角度不能互相混用。 */
export const BODY_VIEWS = {
  hands:    { name: '眼前的手', needs: ['hand', 'sleeve', 'nails', 'ring', 'wrist'] },
  lapSit:   { name: '坐著低頭', needs: ['torso', 'thighs', 'hand', 'sleeve', 'bottom', 'shoes'] },
  standDown:{ name: '站著低頭', needs: ['torso', 'legs', 'bottom', 'shoes'] },
  mirror:   { name: '照鏡子', needs: ['full'] }
};
