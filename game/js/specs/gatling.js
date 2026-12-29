// 試製ガトリング砲戦車（架空の車両）。モードクリアの報酬。数値はすべてゲーム用に決めた値
// 回転する砲身から小口径弾を雨のように撃つ。押し続けると回転が上がって連射が速くなる。弾倉を撃ち切ると交換する
//  当たった相手は制圧されて装填が遅くなる。正面装甲は抜けないが、弾かれた弾も少し削る（js/special.js）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['gatling'] = {
  ton: 54.0,
  gun: { name: '試製30mm ガトリング砲（架空）', round: '徹甲弾', cal: 30, pen: 200, v0: 1300, rof: 600 },
  move: { off: 50, hp: 1500, trav: 18 },
  armor: {
    hull:   { front: [480, 0], side: [90, 0], rear: [40, 0], top: [30, 90] },
    turret: { front: [560, 0], side: [180, 0], rear: [60, 0], top: [40, 90] },
  },
  est: ['ton', 'gun', 'move', 'hull', 'turret']
};
