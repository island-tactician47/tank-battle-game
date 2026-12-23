// 四式中戦車 チトの諸元。数値は公開資料の概数で、図面や公式資料との照合はしていない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）。貫徹は 500m で垂直の板に対する値(mm)。rof は毎分の発射数
// 行末の「推定」は、資料で確かめられなかった・資料で値がばらつく項目
// 量産前に終戦を迎え、完成は試作を含め数両
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['chito'] = {
  ton: 30.0,
  gun: { name: '五式七糎半戦車砲', round: '一式徹甲弾', cal: 75, pen: 100, v0: 865, rof: 10 },   // 推定: 貫徹, 発射数
  move: { off: 25, hp: 412, trav: 24 },   // 不整地の最高速 km/h・エンジン馬力・砲塔が一周する秒数（実車）。推定: 不整地の速さ
  armor: {
    hull:   { front: [75, 20], side: [35, 0], rear: [50, 0], top: [12, 90] },   // 推定: 前の傾き, 横, 後ろ, 上
    turret: { front: [75, 10], side: [50, 10], rear: [50, 10], top: [12, 90] },   // 推定: 前の傾き, 横, 後ろ, 上
  },
  est: ['gun.pen', 'gun.rof', 'hull.front.slope', 'hull.side', 'hull.rear', 'hull.top', 'turret.front.slope', 'turret.side', 'turret.rear', 'turret.top']   // 推定の項目（上の印と同じ）
};
