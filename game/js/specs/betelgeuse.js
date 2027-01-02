// 試製超兵器戦車ベテルギウス（架空の車両）。架空兵器群に勝った報酬。数値はすべてゲーム用に決めた値
// ノヴァキャノン: 溜めて撃つと、直線上の敵をまとめて貫いて一撃（js/special.js）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['betelgeuse'] = {
  ton: 120.0,
  gun: { name: 'ノヴァキャノン（架空）', round: 'ノヴァ砲撃', cal: 200, pen: 2000, v0: 3000, rof: 20 },
  move: { off: 38, hp: 2400, trav: 7 },
  armor: {
    hull:   { front: [600, 0], side: [200, 0], rear: [100, 0], top: [60, 90] },
    turret: { front: [800, 0], side: [320, 0], rear: [150, 0], top: [80, 90] },
  },
  est: ['ton', 'gun', 'move', 'hull', 'turret']
};
