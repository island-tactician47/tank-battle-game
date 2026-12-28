// M6A1 重戦車（試作・少数生産、実戦には出ていない）の諸元。主砲 3インチ砲 M7 と、同じ防盾に並ぶ 37mm 砲 M6（js/tanks.js の subs で撃つ）
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）。貫徹は 500m で垂直の板に対する値(mm)。rof は毎分の発射数
// est は「推定」の項目（資料で確かめられなかった・資料で値がばらつく）。数値は公開資料の概数で、一次資料とは照合していない
// 出典: https://en.wikipedia.org/wiki/M6_heavy_tank
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['m6a1'] = {
  ton: 57.4,
  gun: { name: '3インチ砲 M7（37mm砲 M6 を同軸）', round: 'M62 徹甲弾', cal: 76.2, pen: 109, v0: 792, rof: 12 },   // 推定: 貫徹, 発射速度
  move: { off: 20, hp: 825, trav: 24 },   // 推定: 不整地の速さ, 砲塔
  armor: {
    hull:   { front: [101, 30], side: [70, 0], rear: [50, 0], top: [25, 90] },    // 推定: 後ろ, 上
    turret: { front: [101, 0], side: [76, 0], rear: [76, 0], top: [25, 90] },     // 推定: 横, 後ろ, 上
  },
  est: ['gun.pen', 'gun.rof', 'move.off', 'move.trav', 'hull.rear', 'hull.top', 'turret.side', 'turret.rear', 'turret.top']
};
