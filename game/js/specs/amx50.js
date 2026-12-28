// AMX-50 100（試作。量産されなかった）の諸元。揺動砲塔に 100mm 砲と回転弾倉の自動装填。弾倉を撃ち切ると長い装填になる（js/tanks.js の clip と fixReload）
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）。貫徹は 500m で垂直の板に対する値(mm)。rof は毎分の発射数（弾倉の中の速さ）
// est は「推定」の項目（資料で確かめられなかった・資料で値がばらつく）。数値は公開資料の概数で、一次資料とは照合していない
// 出典: https://en.wikipedia.org/wiki/AMX-50
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['amx50'] = {
  ton: 53.7,
  gun: { name: '100mm 砲（回転弾倉）', round: '徹甲弾', cal: 100, pen: 200, v0: 1000, rof: 20 },   // 推定: 貫徹, 初速, 発射速度
  move: { off: 28, hp: 850, trav: 24 },   // 推定: 不整地の速さ, 砲塔
  armor: {
    hull:   { front: [110, 45], side: [60, 0], rear: [30, 0], top: [20, 90] },    // 推定: 横, 後ろ, 上
    turret: { front: [85, 45], side: [60, 0], rear: [30, 0], top: [20, 90] },     // 推定
  },
  est: ['gun.pen', 'gun.v0', 'gun.rof', 'move.off', 'move.trav', 'hull.side', 'hull.rear', 'hull.top', 'turret.front', 'turret.side', 'turret.rear', 'turret.top', 'L', 'W', 'H']
};
