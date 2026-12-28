// T-44（T-44A）の諸元。T-34-85 と T-54 の間の中戦車。主砲は T-34-85 と同じ 85mm ZiS-S-53
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）。貫徹は 500m で垂直の板に対する値(mm)。rof は毎分の発射数
// est は「推定」の項目（資料で確かめられなかった・資料で値がばらつく）。数値は公開資料の概数で、一次資料とは照合していない
// 出典: https://en.wikipedia.org/wiki/T-44
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['t44'] = {
  ton: 31.8,
  gun: { name: '85mm ZiS-S-53', round: 'BR-365 徹甲弾', cal: 85, pen: 102, v0: 792, rof: 7 },   // 推定: 発射数（T-34-85 と同じ値）
  move: { off: 25, hp: 520, trav: 22 },   // 推定: 砲塔
  armor: {
    hull:   { front: [90, 60], side: [75, 0], rear: [45, 45], top: [15, 90] },     // 推定: 前の傾き, 後ろ, 上
    turret: { front: [120, 10], side: [75, 20], rear: [75, 20], top: [20, 90] },   // 推定: 傾き, 後ろ, 上
  },
  est: ['gun.rof', 'move.trav', 'hull.front.slope', 'hull.rear', 'hull.top', 'turret.front.slope', 'turret.side.slope', 'turret.rear', 'turret.top']
};
