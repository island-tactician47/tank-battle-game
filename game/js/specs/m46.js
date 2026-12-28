// M46 パットン（1949年）の諸元。M26 の発展型（新しいエンジンと変速機、排煙器付きの 90mm M3A1）
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）。貫徹は 500m で垂直の板に対する値(mm)。rof は毎分の発射数
// est は「推定」の項目（資料で確かめられなかった・資料で値がばらつく）。数値は公開資料の概数で、一次資料とは照合していない
// 出典: https://en.wikipedia.org/wiki/M46_Patton （装甲は「最大 102mm」とだけ。内訳は M26 と同じとした推定）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['m46'] = {
  ton: 44,
  gun: { name: '90mm M3A1', round: 'M82 被帽徹甲弾', cal: 90, pen: 150, v0: 853, rof: 8 },   // 推定: 貫徹, 初速, 発射数（M26 と同じ）
  move: { off: 25, hp: 810, trav: 18 },   // 推定: 不整地の速さ, 砲塔
  armor: {
    hull:   { front: [102, 46], side: [76, 0], rear: [51, 10], top: [22, 90] },
    turret: { front: [102, 20], side: [76, 0], rear: [76, 0], top: [25, 90] },
  },
  est: ['gun.pen', 'gun.v0', 'gun.rof', 'move.off', 'move.trav', 'armor', 'L']
};
