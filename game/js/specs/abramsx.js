// AbramsX（2022年の技術実証車、試作）の諸元。無人砲塔に自動装填の 120mm XM360、乗員3名、ハイブリッドの機関。重さは「大きく軽くした」とだけで値は非公開
// 装甲は [厚さmm, 鉛直からの傾き度]（上面は90度）。貫徹は 500m で垂直の板に対する値(mm)。rof は毎分の発射数
// est は「推定」の項目（資料で確かめられなかった・資料で値がばらつく）。数値は公開資料の概数で、一次資料とは照合していない
// 出典: https://euro-sd.com/2022/10/news/27594/abramsx/ ・ https://en.wikipedia.org/wiki/M1_Abrams （寸法は M1A2 と同じとした推定）
window.TK = window.TK || {};
(TK.SPECS = TK.SPECS || {})['abramsx'] = {
  ton: 55,
  gun: { name: '120mm XM360', round: 'APFSDS', cal: 120, pen: 720, v0: 1700, rof: 10 },   // 推定: 全部（自動装填）
  move: { off: 48, hp: 1475, trav: 9 },   // 推定: 全部（機関は 550〜1100kW の案）
  armor: {
    hull:   { front: [600, 0], side: [70, 0], rear: [40, 0], top: [30, 90] },
    turret: { front: [850, 0], side: [250, 0], rear: [60, 0], top: [50, 90] },
  },
  est: ['ton', 'gun', 'move', 'armor', 'L', 'W', 'H']
};
