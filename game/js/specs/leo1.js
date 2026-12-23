// レオパルト1（初期型）の諸元。数値は公開資料の概数で、図面や公式資料との照合はしていない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）。貫徹は 500m で垂直の板に対する値(mm)。rof は毎分の発射数
// 行末の「推定」は、資料で確かめられなかった・資料で値がばらつく項目
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['leo1'] = {
  ton: 42.4,
  gun: { name: '105mm L7A3', round: 'DM13 APDS', cal: 105, pen: 320, v0: 1475, rof: 9 },   // 推定: 貫徹, 発射数
  move: { off: 40, hp: 830, trav: 15 },   // 不整地の最高速 km/h・エンジン馬力・砲塔が一周する秒数（実車）
  armor: {
    hull:   { front: [70, 60], side: [35, 0], rear: [25, 0], top: [15, 90] },   // 推定: 横, 後ろ
    turret: { front: [60, 55], side: [60, 30], rear: [60, 10], top: [20, 90] },   // 推定: 前, 横, 後ろ
  },
  est: ['gun.pen', 'gun.rof', 'hull.side', 'hull.rear', 'turret.front', 'turret.side', 'turret.rear']   // 推定の項目（上の印と同じ）
};
