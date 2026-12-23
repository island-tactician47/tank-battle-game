// 74式戦車の諸元。数値は公開資料の概数で、図面や公式資料との照合はしていない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）。貫徹は 500m で垂直の板に対する値(mm)。rof は毎分の発射数
// 行末の「推定」は、資料で確かめられなかった・資料で値がばらつく項目
// 装甲の厚さは非公表で、すべて推定
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['t74'] = {
  ton: 38.0,
  gun: { name: '105mmライフル砲（L7系）', round: 'APDS', cal: 105, pen: 320, v0: 1478, rof: 10 },   // 推定: 発射数
  move: { off: 30, hp: 720, trav: 16 },   // 不整地の最高速 km/h・エンジン馬力・砲塔が一周する秒数（実車）。推定: 不整地の速さ
  armor: {
    hull:   { front: [80, 65], side: [35, 0], rear: [25, 0], top: [20, 90] },   // 推定: 前, 横, 後ろ, 上
    turret: { front: [195, 45], side: [80, 30], rear: [50, 10], top: [30, 90] },   // 推定: 前, 横, 後ろ, 上
  },
  est: ['gun.rof', 'hull.front', 'hull.side', 'hull.rear', 'hull.top', 'turret.front', 'turret.side', 'turret.rear', 'turret.top']   // 推定の項目（上の印と同じ）
};
