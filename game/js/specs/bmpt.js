// BMPT「ターミネーター」の諸元。30mm機関砲2門（2門ぶんを1発の威力で表す）と、誘導ミサイル4発（使い切り）
// 値は公開資料の概数で、一次資料とは照合していない。est は資料に無いか、ゲームの値にした項目
// 出典: https://en.wikipedia.org/wiki/BMPT_Terminator
// 出典: https://en.wikipedia.org/wiki/Shipunov_2A42
// 出典: https://en.wikipedia.org/wiki/9M120_Ataka
// msl は2つ目の武器。実車の最短射程は400mだがゲームの距離では使えないので、min はほかのミサイル車と同じくらいにした。speed と turn もゲームの値
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['bmpt'] = {
  ton: 48,
  gun: { name: '30mm 2A42 機関砲 2門', round: 'APDS 徹甲弾', cal: 30, pen: 70, v0: 960, rof: 600 },
  msl: { name: '9M120 アタカ-T', cal: 130, pen: 800, rof: 4, n: 4, atgm: { min: 65, max: 6000, speed: 90, turn: 0.8 } },
  move: { off: 45, hp: 1000, trav: 8 },
  armor: {
    hull:   { front: [500, 0], side: [80, 0], rear: [40, 0], top: [30, 90] },
    turret: { front: [400, 0], side: [150, 0], rear: [50, 0], top: [30, 90] },
  },
  est: ['gun.pen', 'msl.rof', 'msl.atgm', 'move.off', 'move.trav', 'armor']
};
