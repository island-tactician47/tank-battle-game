// IS-7（オブイェークト260、試作6両）の諸元。130mm S-70 と補助装填装置。実車は 6〜8発/分だが、重装甲で速いのでゲームでは装填を遅くして釣り合いを取る（js/tanks.js の fixReload）
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）。貫徹は 500m で垂直の板に対する値(mm)。rof は毎分の発射数
// est は「推定」の項目（資料で確かめられなかった・資料で値がばらつく）。数値は公開資料の概数で、一次資料とは照合していない
// 出典: https://en.wikipedia.org/wiki/IS-7 （寸法は推定）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['is7'] = {
  ton: 68,
  gun: { name: '130mm S-70', round: 'BR-482 徹甲弾', cal: 130, pen: 250, v0: 900, rof: 7 },   // 推定: 貫徹
  move: { off: 32, hp: 1050, trav: 20 },   // 推定: 不整地の速さ, 砲塔
  armor: {
    hull:   { front: [150, 65], side: [150, 0], rear: [60, 30], top: [30, 90] },    // 横は上部 150mm（下部 100mm）。推定: 後ろ, 上
    turret: { front: [250, 55], side: [185, 30], rear: [94, 0], top: [30, 90] },   // 推定: 横, 後ろ, 上
  },
  est: ['gun.pen', 'move.off', 'move.trav', 'hull.rear', 'hull.top', 'turret.side', 'turret.rear', 'turret.top', 'L', 'W', 'H']
};
