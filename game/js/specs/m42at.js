// 45mm対戦車砲 の諸元。史実モードだけに出る。数値は 史実資料/ の公開資料の概数と推定。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
// 性能はノモンハン（1939年）の53-Kのまま。形は render/stock の M-42（1942年型）なので、render/stock_specs の数値は写していない
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['m42at'] = {
  ton: 0.6,
  gun: { name: '45mm 53-K', round: '徹甲弾', cal: 45, pen: 55, v0: 760, rof: 14 },
  move: { off: 0, hp: 0, trav: 40 },
  armor: {
    hull:   { front: [4, 0], side: [2, 0], rear: [2, 0], top: [2, 90] },
    turret: { front: [7, 5], side: [4, 0], rear: [1, 0], top: [1, 90] },
  },
  est: ['gun.pen', 'gun.rof', 'move.off', 'move.trav', 'armor']
};
