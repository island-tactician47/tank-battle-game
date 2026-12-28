// ARL 44（フランス、1949〜51年に60両）の諸元。90mm DCA（艦載の対空砲の転用）
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）。貫徹は 500m で垂直の板に対する値(mm)。rof は毎分の発射数
// est は「推定」の項目（資料で確かめられなかった・資料で値がばらつく）。数値は公開資料の概数で、一次資料とは照合していない
// 出典: https://en.wikipedia.org/wiki/ARL_44
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['arl44'] = {
  ton: 48,
  gun: { name: '90mm DCA 45', round: '徹甲弾', cal: 90, pen: 190, v0: 1000, rof: 6 },   // 推定: 貫徹, 発射数
  move: { off: 20, hp: 575, trav: 40 },   // 最高速は資料で 30〜37km/h。推定: 不整地の速さ, 砲塔
  armor: {
    hull:   { front: [120, 45], side: [80, 0], rear: [30, 0], top: [20, 90] },     // 推定: 後ろ, 上
    turret: { front: [120, 30], side: [60, 10], rear: [40, 10], top: [20, 90] },   // 推定: 全部
  },
  est: ['gun.pen', 'gun.rof', 'move.off', 'move.trav', 'hull.rear', 'hull.top', 'turret']
};
