// T26E4 スーパーパーシング（1両だけの改造車）の諸元。M26 に長砲身の 90mm T15E1 と、車体前面のボイラー板2枚・防盾まわりのパンター装甲板の増加装甲（約5t）
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）。貫徹は 500m で垂直の板に対する値(mm)。rof は毎分の発射数
// est は「推定」の項目（資料で確かめられなかった・資料で値がばらつく）。数値は公開資料の概数で、一次資料とは照合していない
// 出典: https://en.wikipedia.org/wiki/Super_Pershing ・ https://en.wikipedia.org/wiki/M26_Pershing
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['spershing'] = {
  ton: 46.9,
  gun: { name: '90mm T15E1 L/73', round: 'T30E16 高速徹甲弾', cal: 90, pen: 220, v0: 1140, rof: 5 },   // 推定: 貫徹（資料は最大 260mm）, 発射数（分離装薬）
  move: { off: 17, hp: 450, trav: 20 },   // 推定: 不整地の速さ（重くなった分）
  armor: {
    hull:   { front: [178, 46], side: [76, 0], rear: [51, 10], top: [22, 90] },   // 前は 102mm＋ボイラー板 38mm×2（離して付けた板をまとめた値）。推定: 後ろの傾き
    turret: { front: [182, 20], side: [76, 0], rear: [76, 0], top: [25, 90] },    // 前は 102mm＋パンターの装甲板 80mm。推定: 前の傾き
  },
  est: ['gun.pen', 'gun.rof', 'move.off', 'hull.front', 'hull.rear.slope', 'turret.front.slope', 'ton']
};
