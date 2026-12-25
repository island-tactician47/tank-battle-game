// ショット・カル の諸元。史実モードだけに出る。数値は 史実資料/ の公開資料の概数と推定。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['shot'] = {
  ton: 51.8,
  gun: { name: '105mm L7', round: 'APDS', cal: 105, pen: 320, v0: 1478, rof: 8 },
  move: { off: 25, hp: 750, trav: 16 },
  armor: {
    hull:   { front: [76, 57], side: [51, 12], rear: [38, 0], top: [29, 90] },
    turret: { front: [152, 20], side: [89, 10], rear: [89, 0], top: [29, 90] },
  },
  est: ['gun.pen', 'gun.rof', 'move.off', 'move.trav', 'armor', 'gun.v0', 'kmh', 'L', 'W', 'H']
};
