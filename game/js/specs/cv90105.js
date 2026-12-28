// CV90105（スウェーデン、CV90 の車体に 105mm 砲塔。2014年の版はコッカリル XC-8 砲塔）の諸元。量産・配備の記録は無い
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）。貫徹は 500m で垂直の板に対する値(mm)。rof は毎分の発射数
// est は「推定」の項目（資料で確かめられなかった・資料で値がばらつく）。数値は公開資料の概数で、一次資料とは照合していない
// 出典: https://en.wikipedia.org/wiki/CV90 （重さ・寸法・機関・速さは CV90 系の一般の値からの推定）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['cv90105'] = {
  ton: 30,
  gun: { name: '105mm コッカリル', round: 'APFSDS', cal: 105, pen: 400, v0: 1500, rof: 8 },   // 推定: 全部
  move: { off: 45, hp: 800, trav: 10 },   // 推定: 全部
  armor: {
    hull:   { front: [120, 0], side: [40, 0], rear: [30, 0], top: [20, 90] },
    turret: { front: [140, 0], side: [40, 0], rear: [25, 0], top: [20, 90] },
  },
  est: ['ton', 'gun', 'move', 'armor', 'L', 'H']
};
