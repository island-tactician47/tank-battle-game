// プログヴェイT（T-54/55 の車体に、MiG-15 の VK-1 ジェットエンジンを載せた地雷処理車）。砲は無い
// 出典（資料により車体や数値が違う。一次資料とは照合していない）:
// https://quto.ru/journal/articles/obekt-604-i-progrev-t-zachem-v-sssr-postroili-tank-s-dvigatelem-ot-istrebitelya.htm
// https://war-russia.info/index.php/nomenklatura-vooruzhenij/21-sukhoputnye-vojska/32-inzhenernaya-tekhnika/441-inzhenernaya-tekhnika-razminirovaniya/3023-t
// jet の range（届く距離）・angle（左右の広がり）・reload（戦車を削る間隔。噴射は押している間ずっと）はゲームの値。gun の欄は画面の表と性能の式に使うだけの仮の値
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['progvev'] = {
  ton: 37,
  gun: { name: 'VK-1 ジェット噴射', round: '爆風', cal: 20, pen: 1, v0: 600, rof: 24 },
  jet: { range: 40, angle: 14, reload: 2.5 },
  move: { off: 30, hp: 500, trav: 21 },
  armor: {
    hull:   { front: [100, 60], side: [80, 0], rear: [60, 0], top: [30, 90] },
    turret: { front: [50, 0], side: [30, 0], rear: [30, 0], top: [20, 90] },
  },
  est: ['ton', 'gun', 'jet', 'move', 'armor', '寸法']
};
