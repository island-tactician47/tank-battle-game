// 試製五式砲戦車 ホリ（ホリI）の諸元。計画のみ（105mm砲は作られて試験されたが、車両の試作車は確認されていない）。チリの車体を延ばし、後ろに固定の戦闘室を載せる
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）。貫徹は 500m で垂直の板に対する値(mm)。rof は毎分の発射数
// est は「推定」の項目（資料で確かめられなかった・資料で値がばらつく）。数値は公開資料の概数で、一次資料とは照合していない
// 出典: https://en.wikipedia.org/wiki/Type_5_Ho-Ri （ほとんどの値は推定）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['hori'] = {
  ton: 40,
  gun: { name: '試製十糎戦車砲（長）', round: '徹甲弾', cal: 105, pen: 150, v0: 900, rof: 6 },   // 推定: 貫徹, 初速, 発射数
  move: { off: 22, hp: 550, trav: 72 },   // 推定: 不整地の速さ（戦闘室は回らない）
  armor: {
    hull:   { front: [75, 20], side: [50, 0], rear: [30, 0], top: [12, 90] },   // 推定: 傾き, 後ろ, 上
    turret: { front: [125, 30], side: [50, 20], rear: [30, 10], top: [20, 90] },   // 戦闘室。推定: 全部
  },
  est: ['ton', 'gun.pen', 'gun.v0', 'gun.rof', 'move.off', 'hull.front.slope', 'hull.rear', 'hull.top', 'armor', 'L', 'gunL']
};
