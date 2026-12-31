// 試製電磁砲戦車（架空の車両）。実在しないので、数値はすべてゲーム用に決めた値（推定ですらない）
// 正面から抜けて弾が速いかわりに、装填が長い。時間あたりの威力は今の最強の戦車と同じくらいにしている
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['railgun'] = {
  ton: 55.0,
  gun: { name: '試製電磁投射砲（架空）', round: '超高速徹甲弾', cal: 40, pen: 1400, v0: 2500, rof: 6 },
  move: { off: 50, hp: 1500, trav: 9 },
  armor: {
    hull:   { front: [480, 0], side: [90, 0], rear: [40, 0], top: [30, 90] },
    turret: { front: [620, 0], side: [200, 0], rear: [60, 0], top: [40, 90] },
  },
  game: { dmg: 105, reload: 11, shell: 4000 },   // shell: 弾速（撃った瞬間に着く）   // 口径と発射数から出す式では合わないので直接決める
  est: ['ton', 'gun', 'move', 'hull', 'turret']
};
