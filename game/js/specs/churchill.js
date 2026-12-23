// チャーチル Mk.VIIの諸元。数値は公開資料の概数で、図面や公式資料との照合はしていない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）。貫徹は 500m で垂直の板に対する値(mm)。rof は毎分の発射数
// 行末の「推定」は、資料で確かめられなかった・資料で値がばらつく項目
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['churchill'] = {
  ton: 40.6,
  gun: { name: '75mm QF Mk.V', round: 'M61 被帽徹甲弾', cal: 75, pen: 74, v0: 618, rof: 10 },   // 推定: 貫徹, 発射数
  move: { off: 13, hp: 350, trav: 30 },   // 不整地の最高速 km/h・エンジン馬力・砲塔が一周する秒数（実車）
  armor: {
    hull:   { front: [152, 0], side: [95, 0], rear: [50, 0], top: [20, 90] },
    turret: { front: [152, 0], side: [95, 0], rear: [95, 0], top: [20, 90] },
  },
  est: ['gun.pen', 'gun.rof']   // 推定の項目（上の印と同じ）
};
