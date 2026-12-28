// IT-1（ミサイル戦車。1968〜70年に少数配備）の諸元。主砲はなく、砲塔から 3M7 ドラコンの誘導ミサイルを撃つ（誘導は combat.js。諸元の atgm）
// atgm は誘導ミサイル: max は実車の最大射程（m）。min は実車では 300m だが、ゲームの戦場は狭く AI が撃つ距離（270m まで）に届かないので、M901 と同じ 65m にした（ゲームの値）。speed（m/s）と turn（曲がれる速さ rad/s）もゲームの値
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）。貫徹は垂直の板に対する値(mm)。rof は毎分の発射数
// est は「推定」の項目（資料で確かめられなかった・資料で値がばらつく）。数値は公開資料の概数で、一次資料とは照合していない
// 出典: https://en.wikipedia.org/wiki/IT-1
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['it1'] = {
  ton: 34.5,
  gun: { name: '3M7 ドラコン 発射機', round: '3M7 対戦車ミサイル（HEAT）', cal: 180, pen: 500, v0: 220, rof: 3 },   // 推定: 貫徹, 速さ, 発射速度
  move: { off: 35, hp: 581, trav: 18 },   // 推定: 不整地の速さ, 砲塔
  atgm: { min: 65, max: 3300, speed: 70, turn: 0.6 },
  armor: {
    hull:   { front: [100, 60], side: [80, 0], rear: [45, 0], top: [30, 90] },    // T-62 の車体
    turret: { front: [220, 0], side: [165, 0], rear: [102, 0], top: [40, 90] },   // 推定: 上
  },
  est: ['gun.pen', 'gun.v0', 'gun.rof', 'move.off', 'move.trav', 'atgm.max', 'atgm.min', 'atgm.speed', 'atgm.turn', 'turret.top']
};
