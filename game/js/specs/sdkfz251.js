// Sd.Kfz.251/1 D型（ドイツの半装軌装甲車）の諸元。史実モードだけに出る。数値は render/stock_specs（公開資料の概数）を写した。一次資料とは照合していない
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）。武装は機関銃だけ（威力と発射間隔は tanks.js の fixDmg・fixReload）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['sdkfz251'] = {
  ton: 7.81,
  gun: { name: '7.92mm MG34', round: 'SmK 徹甲弾', cal: 8, pen: 8, v0: 755, rof: 600 },
  move: { off: 25, hp: 100, trav: 9 },
  armor: {
    hull:   { front: [15, 30], side: [8, 30], rear: [8, 35], top: [6, 90] },
    turret: { front: [10, 15], side: [1, 0], rear: [1, 0], top: [1, 90] },
  },
  est: ['gun.pen', 'gun.rof', 'move.off', 'move.trav', 'armor', 'gun.v0']
};
