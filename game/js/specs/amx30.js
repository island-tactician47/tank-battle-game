// AMX-30の諸元。数値は公開資料の概数で、図面や公式資料との照合はしていない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）。貫徹は 500m で垂直の板に対する値(mm)。rof は毎分の発射数
// 行末の「推定」は、資料で確かめられなかった・資料で値がばらつく項目
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['amx30'] = {
  ton: 36.0,
  gun: { name: '105mm CN-105-F1', round: 'OCC-105-F1 対戦車榴弾（HEAT）', cal: 105, pen: 360, v0: 1000, rof: 8 },   // 推定: 貫徹, 発射数
  move: { off: 40, hp: 720, trav: 15 },   // 不整地の最高速 km/h・エンジン馬力・砲塔が一周する秒数（実車）。推定: 不整地の速さ
  armor: {
    hull:   { front: [79, 68], side: [35, 0], rear: [30, 0], top: [15, 90] },   // 推定: 前の傾き, 横, 後ろ
    turret: { front: [80, 50], side: [41, 35], rear: [30, 0], top: [20, 90] },   // 推定: 前の傾き, 横の傾き, 後ろ
  },
  est: ['gun.pen', 'gun.rof', 'hull.front.slope', 'hull.side', 'hull.rear', 'turret.front.slope', 'turret.side.slope', 'turret.rear']   // 推定の項目（上の印と同じ）
};
