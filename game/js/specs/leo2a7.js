// レオパルト2A7（2014年）の諸元。2A6 の型違い（新しい受動装甲と車体の追加装甲）。重さは 2A7V の値
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）。貫徹は 500m で垂直の板に対する値(mm)。rof は毎分の発射数
// est は「推定」の項目（資料で確かめられなかった・資料で値がばらつく）。数値は公開資料の概数で、一次資料とは照合していない
// 出典: https://en.wikipedia.org/wiki/Leopard_2
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['leo2a7'] = {
  ton: 66.5,
  gun: { name: '120mm Rh-120 L55', round: 'DM53 APFSDS', cal: 120, pen: 760, v0: 1750, rof: 8 },   // 推定: 貫徹, 発射数（2A6 と同じ）
  move: { off: 50, hp: 1500, trav: 9 },   // 推定: 不整地の速さ, 砲塔
  armor: {
    hull:   { front: [700, 0], side: [100, 0], rear: [40, 0], top: [30, 90] },   // 推定: 全部（2A6 より厚い）
    turret: { front: [950, 0], side: [300, 0], rear: [60, 0], top: [40, 90] },
  },
  est: ['ton', 'gun.pen', 'gun.rof', 'move.off', 'move.trav', 'armor', 'L', 'W', 'H']
};
