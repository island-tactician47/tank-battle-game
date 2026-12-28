// A39 トータス重突撃戦車の諸元。値は公開資料の概数で、一次資料とは照合していない。est は資料に無く推定した項目
// 出典: https://en.wikipedia.org/wiki/Tortoise_heavy_assault_tank
// 出典: https://en.wikipedia.org/wiki/Ordnance_QF_32-pounder
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['tortoise'] = {
  ton: 79,
  gun: { name: 'QF 32ポンド砲', round: 'APCBC 被帽徹甲弾', cal: 94, pen: 230, v0: 930, rof: 6 },
  move: { off: 6, hp: 650, trav: 45 },
  armor: {
    hull:   { front: [228, 0], side: [178, 0], rear: [178, 0], top: [33, 90] },
    turret: { front: [225, 0], side: [178, 0], rear: [102, 0], top: [33, 90] },
  },
  est: ['gun.pen', 'gun.rof', '砲の左右の射界', 'hull.side', 'hull.rear', 'turret.side', 'turret.rear', '装甲の傾き', 'gunL']
};
