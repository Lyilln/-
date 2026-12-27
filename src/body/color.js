/* 換膚色：素材用同一種基準膚色拍，照比例換到玩家的膚色，陰影和皮膚紋理留著。亮部少改，免得反光變色。 */
export function retone(px, from, to) {
  if (!from || !to) return px; const lin = v => (v / 255) ** 2.2, k = [0, 1, 2].map(i => lin(to[i]) / Math.max(1e-3, lin(from[i])));
  for (let i = 0; i < px.length; i += 4) { if (!px[i + 3]) continue; const hi = Math.max(0, (Math.min(px[i], px[i + 1], px[i + 2]) - 205) / 50); for (let c = 0; c < 3; c++) { const f = k[c] + (1 - k[c]) * hi; px[i + c] = Math.min(255, (lin(px[i + c]) * f) ** (1 / 2.2) * 255); } }
  return px;
}
