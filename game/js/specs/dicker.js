// 10.5cm K 自走砲（ディッカー・マックス）の諸元。試作2両（1941年）。上の開いた戦闘室で、砲は左右に8度ずつ振れる。ゲームでは曲射ではなく直射の駆逐戦車として扱う
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）。貫徹は 500m で垂直の板に対する値(mm)。rof は毎分の発射数
// est は「推定」の項目（資料で確かめられなかった・資料で値がばらつく）。数値は公開資料の概数で、一次資料とは照合していない
// 出典: https://en.wikipedia.org/wiki/Dicker_Max
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['dicker'] = {
  ton: 22,
  gun: { name: '10.5cm K18 L/52', round: '徹甲弾', cal: 105, pen: 130, v0: 835, rof: 6 },   // 推定: 貫徹, 初速, 発射数
  move: { off: 20, hp: 180, trav: 72 },   // 推定: 速さ, 馬力（HL66P）
  armor: {
    hull:   { front: [50, 15], side: [20, 0], rear: [20, 0], top: [10, 90] },   // 推定: 後ろ, 上
    turret: { front: [50, 15], side: [20, 0], rear: [10, 0], top: [5, 90] },    // 戦闘室（上は開いている）。推定: 横, 後ろ
  },
  est: ['ton', 'gun.pen', 'gun.v0', 'gun.rof', 'move.off', 'move.hp', 'hull.rear', 'hull.top', 'turret.side', 'turret.rear', 'L', 'W', 'H']
};
