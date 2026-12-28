// M10 ブッカー（米、2023年。約26両を作って2025年に中止）の諸元。105mm M35、装甲は戦車より軽い追加装甲式
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）。貫徹は 500m で垂直の板に対する値(mm)。rof は毎分の発射数
// est は「推定」の項目（資料で確かめられなかった・資料で値がばらつく）。数値は公開資料の概数で、一次資料とは照合していない
// 出典: https://en.wikipedia.org/wiki/M10_Booker （寸法・装甲・砲の性能は推定）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['booker'] = {
  ton: 40,
  gun: { name: '105mm M35', round: 'APFSDS', cal: 105, pen: 420, v0: 1500, rof: 8 },   // 推定: 貫徹, 初速, 発射数
  move: { off: 40, hp: 800, trav: 10 },   // 推定: 不整地の速さ, 砲塔
  armor: {
    hull:   { front: [200, 0], side: [45, 0], rear: [30, 0], top: [20, 90] },     // 推定: 全部
    turret: { front: [250, 0], side: [60, 0], rear: [30, 0], top: [25, 90] },
  },
  est: ['ton', 'gun.pen', 'gun.v0', 'gun.rof', 'move.off', 'move.trav', 'armor', 'L', 'W', 'H']
};
