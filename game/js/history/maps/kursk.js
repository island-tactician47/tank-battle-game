// 戦車戦 - 史実モードの固定地図「プロホロフカ・252.2高地」（1943年7月12日）。資料: 史実資料/kursk.md の候補A
//  ソ連軍は北から南へ突撃。高地と農場にドイツ軍、その後ろに対戦車壕、西の端に鉄道の盛土。距離は実際より縮めた
(function () {
  const { u, row, bump, waves, smooth, strip, N, S } = TK.hmapUtil;
  const PASS = [-62.5, 2.5, 62.5];
  const charge = (x, more) => Object.assign({ hunt: true, stop: 80, path: [[x * 0.85, 10], [x * 0.7, -48], [x * 0.6, -70]] }, more);
  const counter = x => [[x, -55], [x * 0.9, -20], [x * 0.8, 25]];

  TK.HMAPS.kursk = {
    id: 'kursk', half: 200, stage: 'kursk',
    kindName: '高地への突撃', banner: '全速で高地へ。近づいて横から撃て',
    goal: '252.2高地の敵を崩して反撃を退け、敵が残り5両以下になったら自分がオクチャブリスキー農場（黄色の円）へ入る（10分以内）',
    limit: 600, rim: 6, err: [1.9, 0.65], skill: [1.3, 0.65], stop: 85,
    terrain(x, z) {
      let h = 3 + waves(x, z, 0.7) + bump(x, z, 0, -78, 100, 36, 7) + bump(x, z, -30, 60, 60, 28, -1.6) + bump(x, z, -125, 30, 30, 60, -2.4);
      const e = Math.abs(x - 138);
      h += 4.6 * (1 - smooth(4, 12, e));                                                          // 鉄道の盛土
      return h;
    },
    roadColor: 0x857250,
    roads: [{ w: 6, pts: [[-12, 196], [-6, 80], [2.5, -20], [2.5, -135], [8, -196]] }, { w: 5, pts: [[2.5, -96], [-52, -108], [-130, -112]] }],
    rails: [[[138, -196], [138, 196]]],
    ditches: strip('x', -137.5, -130, 122, 3.6, PASS, 11),
    buildings: [[-34, -104, 8, 5, 4.5, 'house'], [-52, -92, 5, 4, 3.8, 'wood'], [-24, -118, 4, 4, 3.5, 'wood'], [-58, -116, 6, 4, 4, 'house'], [32, -116, 5, 4, 3.8, 'wood'], [-74, 74, 7, 5, 6, 'house'], [-56, 80, 4, 4, 4, 'house']],
    walls: [[-44, -82, 8, 0.4], [-68, -104, 0.4, 7]],
    tint: [[-40, 90, 80, 45, 0xa8914a, 0.6], [70, 40, 55, 50, 0xa8914a, 0.5], [50, -20, 40, 30, 0x55662c, 0.5], [0, -74, 60, 16, 0x6a5c3a, 0.45], [-44, -104, 30, 22, 0x6e6250, 0.6]],
    woods: [[-160, -40, 26, 90, 110, 0.15, 1], [175, 20, 18, 120, 70, 0.1, 1], [-150, 130, 40, 30, 50, 0.2, 1]],
    crew: [u('t34_76', 0, 152, S, 'lead'), u('t34_76', -14, 164, S), u('t34_76', 14, 164, S), u('t34_76', 0, 178, S)],
    friends: [].concat(
      row('t34_76', 9, -92, 92, 23, 0, S, 'advance', (i, x) => charge(x, { unit: '第32戦車旅団' })),
      row('t34_76', 9, -100, 116, 24, 0, S, 'advance', (i, x) => charge(x, { unit: '第32戦車旅団' })),
      row('su76', 8, -96, 136, 27, 0, S, 'advance', (i, x) => charge(x, { unit: '第1446自走砲連隊', stop: 150 })),
      row('t34_76', 8, -84, 176, 24, 0, S, 'advance', (i, x) => charge(x, { wave: 2, unit: '第32戦車旅団（後続）' }))
    ),
    foes: [].concat(
      row('pz4h', 7, -60, -62, 20, 0, N, 'hold', { unit: 'LSSAH 第6中隊' }),
      [u('pak40', -42, -50, N, 'gun', { unit: '対戦車砲' }), u('pak40', 24, -50, N, 'gun', { unit: '対戦車砲' }), u('pak40', 74, -58, N, 'gun', { unit: '対戦車砲' })],
      row('pz4h', 6, -52, -100, 21, 0, N, 'hold', (i, x) => ({ go: 2, unit: 'LSSAH 戦車連隊', path: counter(x + 4) })),
      row('pz3', 2, 78, -92, 14, 0, N, 'hold', (i, x) => ({ go: 2, unit: 'LSSAH 戦車連隊', path: counter(x) })),
      [u('grille', -12, -120, N, 'hold', { unit: '自走歩兵砲' }), u('grille', 18, -122, N, 'hold', { unit: '自走歩兵砲' })],
      [u('sdkfz251', -82, -100, N, 'hold', { unit: '第2装甲擲弾兵連隊' }), u('sdkfz251', 48, -108, N, 'hold', { unit: '第2装甲擲弾兵連隊' })]
    ),
    phases: [
      { label: '① 高地の敵へ突撃', clear: 11, time: 150 },
      { label: '② 反撃を退けろ', text: 'ドイツ戦車が反撃に出た！ 後続の戦車も到着', wave: 2, clear: 7, time: 160 },
      { label: '③ 農場へ入れ', text: '農場まで進め', goto: { x: -10, z: -96, r: 20, left: 5 } }
    ]
  };
})();
