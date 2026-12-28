// SMK 多砲塔重戦車（試作1両。冬戦争で試験的に出たが、地雷で動けなくなり放棄された）の諸元。上の主砲塔に 76.2mm L-11、前の低い砲塔に 45mm 20K（js/tanks.js の subs で撃つ）
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）。貫徹は 500m で垂直の板に対する値(mm)。rof は毎分の発射数
// est は「推定」の項目（資料で確かめられなかった・資料で値がばらつく）。数値は公開資料の概数で、一次資料とは照合していない
// 出典: https://en.wikipedia.org/wiki/SMK_tank
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['smk'] = {
  ton: 55,
  gun: { name: '76.2mm L-11（45mm 20K を副砲塔に）', round: 'BR-350A 徹甲弾', cal: 76.2, pen: 66, v0: 635, rof: 6 },   // 推定: 貫徹, 発射速度
  move: { off: 20, hp: 850, trav: 20 },   // 推定: 不整地の速さ, 砲塔
  armor: {
    hull:   { front: [60, 30], side: [60, 0], rear: [60, 0], top: [20, 90] },
    turret: { front: [60, 0], side: [60, 0], rear: [60, 0], top: [20, 90] },
  },
  est: ['gun.pen', 'gun.rof', 'move.off', 'move.trav', 'hull.front', 'turret.side', 'turret.rear']
};
