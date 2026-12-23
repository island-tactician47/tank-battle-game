// BT-7（1937年型）の諸元。史実モードのノモンハンだけに出る車両（自由戦・キャンペーンには出ない）
// 数値は公開資料の概数で、図面や公式資料との照合はしていない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）。貫徹は 500m で垂直の板に対する値(mm)。rof は毎分の発射数
// 行末の「推定」は、資料で確かめられなかった・資料で値がばらつく項目
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['bt7'] = {
  ton: 13.8,
  gun: { name: '45mm 20-K', round: 'BR-240 徹甲弾', cal: 45, pen: 43, v0: 760, rof: 7 },   // 推定: 貫徹, 発射数
  move: { off: 30, hp: 450, trav: 20 },   // 不整地の最高速 km/h・エンジン馬力・砲塔が一周する秒数（実車）。推定: 不整地, 砲塔
  armor: {
    hull:   { front: [22, 18], side: [13, 0], rear: [13, 40], top: [10, 90] },   // 推定: 前の傾き, 後ろの傾き
    turret: { front: [15, 10], side: [15, 10], rear: [15, 10], top: [10, 90] },   // 推定: 傾き
  },
  est: ['gun.pen', 'gun.rof', 'move.off', 'move.trav', 'hull.front.slope', 'hull.rear.slope', 'turret.front.slope', 'turret.side.slope', 'turret.rear.slope']   // 推定の項目（上の印と同じ）
};
