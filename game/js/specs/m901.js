// M901 ITV（TOW） の諸元。店で買える。数値は render/stock_specs（公開資料の概数）を写した。一次資料とは照合していない
// atgm は誘導ミサイル: min・max は実車の最短・最大射程（m。TOW の安全解除 65m、多くの型の 3750m）、speed（m/s）と turn（曲がれる速さ rad/s）はゲームの値
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
// 出典: https://en.wikipedia.org/wiki/M901_ITV
// 出典: https://en.wikipedia.org/wiki/BGM-71_TOW
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['m901'] = {
  ton: 12,
  gun: { name: 'TOW 2連装発射機', round: 'BGM-71 TOW（HEAT）', cal: 152, pen: 600, v0: 278, rof: 3 },
  move: { off: 30, hp: 215, trav: 12 },
  atgm: { min: 65, max: 3750, speed: 75, turn: 0.8 },
  armor: {
    hull:   { front: [38, 45], side: [44, 0], rear: [38, 8], top: [38, 90] },
    turret: { front: [10, 0], side: [10, 0], rear: [10, 0], top: [10, 90] },
  },
  est: ['gun.pen', 'gun.rof', 'move.off', 'move.trav', 'armor', 'atgm.speed', 'atgm.turn'],
};
