// 9P148（BRDM-2 コンクールス） の諸元。店で買える。数値は render/stock_specs（公開資料の概数）を写した。一次資料とは照合していない
// atgm は誘導ミサイル: min・max は実車の最短・最大射程（m。9M113 の 70〜4000m）、speed（m/s）と turn（曲がれる速さ rad/s）はゲームの値
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
// 出典: https://en.wikipedia.org/wiki/BRDM-2
// 出典: https://en.wikipedia.org/wiki/9M113_Konkurs
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['brdm_at'] = {
  ton: 7,
  gun: { name: '9M113 コンクールス 5連装', round: '9M113（HEAT）', cal: 135, pen: 600, v0: 208, rof: 4 },
  move: { off: 40, hp: 140, trav: 10 },
  atgm: { min: 70, max: 4000, speed: 70, turn: 0.7 },
  armor: {
    hull:   { front: [10, 45], side: [7, 0], rear: [7, 0], top: [7, 90] },
    turret: { front: [7, 0], side: [7, 0], rear: [7, 0], top: [7, 90] },
  },
  est: ['gun.pen', 'gun.rof', 'move.off', 'move.trav', 'armor', 'atgm.speed', 'atgm.turn'],
};
