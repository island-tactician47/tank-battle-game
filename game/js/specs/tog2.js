// TOG II*（試作1両、1941年）の諸元。全長約10mの車体を電気式の駆動で動かす。主砲は17ポンド砲（資料によっては「17ポンド砲の尾栓と制退器を使った砲」）
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）。貫徹は 500m で垂直の板に対する値(mm)。rof は毎分の発射数
// est は「推定」の項目（資料で確かめられなかった・資料で値がばらつく）。数値は公開資料の概数で、一次資料とは照合していない
// 出典: https://en.wikipedia.org/wiki/TOG_II
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['tog2'] = {
  ton: 81.3,
  gun: { name: 'OQF 17ポンド砲', round: '被帽徹甲弾', cal: 76.2, pen: 140, v0: 884, rof: 10 },   // 推定: 貫徹, 初速, 発射数
  move: { off: 12, hp: 600, trav: 30 },   // 試験で出た最高速は 13.7km/h。推定: 不整地の速さ, 砲塔
  armor: {
    hull:   { front: [114, 0], side: [76, 0], rear: [76, 0], top: [25, 90] },     // 推定: 後ろ, 上
    turret: { front: [114, 0], side: [76, 0], rear: [76, 0], top: [25, 90] },     // 推定: 横, 後ろ, 上
  },
  est: ['gun.pen', 'gun.v0', 'gun.rof', 'move.off', 'move.trav', 'hull.rear', 'hull.top', 'turret.side', 'turret.rear', 'turret.top']
};
