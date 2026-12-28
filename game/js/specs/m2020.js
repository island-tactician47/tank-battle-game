// M2020（北朝鮮、2020年の閲兵式に出た試作）の諸元。125mm 砲（2A46 系とみられる）だけを主砲として扱う（砲塔の上のミサイル筒は飾り）。性能はほぼ推定
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）。貫徹は 500m で垂直の板に対する値(mm)。rof は毎分の発射数
// est は「推定」の項目（資料で確かめられなかった・資料で値がばらつく）。数値は公開資料の概数で、一次資料とは照合していない
// 出典: https://en.wikipedia.org/wiki/Cheonma-2 （ほとんどの値は推定。寸法・速さは公開されていない）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['m2020'] = {
  ton: 55,
  gun: { name: '125mm 戦車砲', round: 'APFSDS', cal: 125, pen: 500, v0: 1700, rof: 7 },   // 推定: 全部
  move: { off: 40, hp: 1200, trav: 10 },   // 推定: 全部
  armor: {
    hull:   { front: [600, 0], side: [80, 0], rear: [45, 0], top: [30, 90] },
    turret: { front: [700, 0], side: [250, 0], rear: [80, 0], top: [40, 90] },
  },
  est: ['ton', 'gun', 'move', 'armor', 'L', 'W', 'H', 'kmh']
};
