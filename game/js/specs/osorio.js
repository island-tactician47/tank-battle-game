// EE-T1 オソリオ（ブラジル、試作2両 1985〜86年）の諸元。120mm GIAT の P2 型（105mm L7 の P1 型もあった）。装甲は複合装甲で厚さは非公開
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）。貫徹は 500m で垂直の板に対する値(mm)。rof は毎分の発射数
// est は「推定」の項目（資料で確かめられなかった・資料で値がばらつく）。数値は公開資料の概数で、一次資料とは照合していない
// 出典: https://en.wikipedia.org/wiki/EE-T1_Os%C3%B3rio （砲と装甲の値は推定）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['osorio'] = {
  ton: 43.7,
  gun: { name: '120mm GIAT G1', round: 'APFSDS', cal: 120, pen: 450, v0: 1650, rof: 8 },   // 推定: 貫徹, 初速, 発射数
  move: { off: 45, hp: 1100, trav: 9 },   // 推定: 不整地の速さ, 砲塔
  armor: {
    hull:   { front: [450, 0], side: [70, 0], rear: [40, 0], top: [30, 90] },    // 推定: 全部（複合装甲の相当厚）
    turret: { front: [550, 0], side: [200, 0], rear: [70, 0], top: [40, 90] },
  },
  est: ['gun.pen', 'gun.v0', 'gun.rof', 'move.off', 'move.trav', 'armor']
};
