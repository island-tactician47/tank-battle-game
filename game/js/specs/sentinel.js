// AC I センチネル（オーストラリア、1942〜43年に65両）の諸元。鋳造の一体車体で、車体前の左に機銃の丸い張り出しがある
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）。貫徹は 500m で垂直の板に対する値(mm)。rof は毎分の発射数
// est は「推定」の項目（資料で確かめられなかった・資料で値がばらつく）。数値は公開資料の概数で、一次資料とは照合していない
// 出典: https://en.wikipedia.org/wiki/Sentinel_tank
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['sentinel'] = {
  ton: 28.4,
  gun: { name: 'QF 2ポンド砲', round: '徹甲弾', cal: 40, pen: 53, v0: 792, rof: 20 },   // 推定: 貫徹, 初速, 発射数
  move: { off: 25, hp: 330, trav: 20 },   // 3基のキャデラック V8。推定: 不整地の速さ, 砲塔
  armor: {
    hull:   { front: [65, 30], side: [45, 0], rear: [45, 0], top: [20, 90] },     // 推定: 前の傾き, 上
    turret: { front: [65, 10], side: [65, 10], rear: [65, 10], top: [20, 90] },   // 推定: 傾き, 上
  },
  est: ['gun.pen', 'gun.v0', 'gun.rof', 'move.off', 'move.trav', 'hull.front.slope', 'hull.top', 'turret.front.slope', 'turret.side.slope', 'turret.rear.slope', 'turret.top']
};
