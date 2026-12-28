// T30 重戦車（試作2両）の諸元。T29 と同じ車体・砲塔に 155mm T7。主な弾は榴弾で、当たった所の爆風は js/he.js の表（150mm級）
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）。貫徹は 500m で垂直の板に対する値(mm)。rof は毎分の発射数
// est は「推定」の項目（資料で確かめられなかった・資料で値がばらつく）。数値は公開資料の概数で、一次資料とは照合していない
// 出典: https://en.wikipedia.org/wiki/T29_heavy_tank （T30 の節。寸法・装甲・速さは T29 の値からの推定）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['t30'] = {
  ton: 65,
  gun: { name: '155mm T7', round: '榴弾（ゲーム用の値）', cal: 155, pen: 120, v0: 700, rof: 2 },   // 推定: 貫徹, 初速, 発射数
  move: { off: 20, hp: 810, trav: 30 },   // 推定: 全部（エンジンは AV1790）
  armor: {
    hull:   { front: [102, 54], side: [76, 0], rear: [51, 10], top: [25, 90] },
    turret: { front: [279, 0], side: [158, 0], rear: [102, 0], top: [38, 90] },
  },
  est: ['ton', 'gun.pen', 'gun.v0', 'gun.rof', 'move.off', 'move.hp', 'move.trav', 'armor', 'L', 'W', 'H']
};
