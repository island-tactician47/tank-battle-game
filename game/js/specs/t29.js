// T29 重戦車（試作、1944〜47年）の諸元。105mm T5E2、幅の広い砲塔に測距儀
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）。貫徹は 500m で垂直の板に対する値(mm)。rof は毎分の発射数
// est は「推定」の項目（資料で確かめられなかった・資料で値がばらつく）。数値は公開資料の概数で、一次資料とは照合していない
// 出典: https://en.wikipedia.org/wiki/T29_heavy_tank
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['t29'] = {
  ton: 64,
  gun: { name: '105mm T5E2', round: 'T32 被帽徹甲弾', cal: 105, pen: 240, v0: 914, rof: 4 },   // 推定: 貫徹（資料は高速徹甲弾で 360mm）, 発射数（分離装薬）
  move: { off: 20, hp: 750, trav: 30 },   // 推定: 不整地の速さ, 砲塔
  armor: {
    hull:   { front: [102, 54], side: [76, 0], rear: [51, 10], top: [25, 90] },   // 推定: 後ろの傾き, 上
    turret: { front: [279, 0], side: [158, 0], rear: [102, 0], top: [38, 90] },   // 前は 203〜305mm（防盾 305mm）の間。推定: 前の値, 上
  },
  est: ['gun.pen', 'gun.rof', 'move.off', 'move.trav', 'hull.rear.slope', 'hull.top', 'turret.front', 'turret.top']
};
