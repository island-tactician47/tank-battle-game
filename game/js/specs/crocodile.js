// チャーチル・クロコダイル（Mk.VII 車体）。75mm砲は残し、車体前面の火炎放射器と切り替える。値は公開資料の概数で、一次資料とは照合していない
// 出典: https://en.wikipedia.org/wiki/Churchill_Crocodile
// 出典: https://en.wikipedia.org/wiki/Churchill_tank
// flame は2つ目の武器。range は資料の「通常80ヤード(73m)」。angle（当たる幅）と arc（車体の正面から向けられる角度）はゲームの値
// 後ろの燃料の車（6.5トン）は見た目だけで、大きさと当たり判定に入れていない。燃料の残量は数えない
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['crocodile'] = {
  ton: 40.6,
  gun: { name: '75mm QF', round: 'M61 被帽徹甲弾', cal: 75, pen: 74, v0: 618, rof: 10 },
  flame: { name: '火炎放射器', range: 73, angle: 6, arc: 25 },
  move: { off: 13, hp: 350, trav: 30 },
  armor: {
    hull:   { front: [152, 0], side: [95, 0], rear: [51, 0], top: [20, 90] },
    turret: { front: [152, 0], side: [95, 0], rear: [95, 0], top: [20, 90] },
  },
  est: ['gun.pen', 'gun.rof', 'flame.angle', 'flame.arc', 'move.off', '装甲の上面']
};
