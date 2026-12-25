// 戦車戦 - 史実モードの固定地図「涙の谷」（1973年10月9日午前）。資料: 史実資料/golan.md の案A
//  西（x が正）の稜線の射撃陣地にイスラエル、東の低地から対戦車壕を越えてシリア軍が登ってくる
(function () {
  const { u, row, bump, waves, smooth, strip, N, S, W, E } = TK.hmapUtil;
  const DITCH_X = -37.5, PASS = [-62.5, -17.5, 27.5, 72.5];
  const RAMP = Array.from({ length: 11 }, (_, i) => -112.5 + i * 22.5);        // 射撃陣地の位置（z）
  // シリア軍: 壕の通路を通り、稜線へ登って後ろまで
  const up = (z, k) => { const p = PASS.reduce((a, b) => Math.abs(b - z) < Math.abs(a - z) ? b : a); return [[DITCH_X - 24, p], [DITCH_X + 20, p], [30, z * 0.9 + k], [112, z * 0.7]]; };
  const wave = (n, id, x, z, dz, w) => row(id, n, x, z, 0, dz, W, 'advance', (i, px, pz) => ({ wave: w, delay: (i % 3) * 7, stop: 95, unit: 'シリア軍 第7歩兵師団・第81戦車旅団', path: up(pz, 0) }));

  TK.HMAPS.golan = {
    id: 'golan', half: 200, stage: 'golan',
    kindName: '射撃陣地の防衛', banner: '稜線の陣地から撃ち、突破させるな',
    goal: '3回の波を食い止め、敵が残り6両以下になったら自分が射撃陣地（黄色の円）へ戻る。敵5両に稜線の後ろへ抜けられたら負け（10分以内）',
    limit: 600, rim: 14, err: [1.3, 0.9], skill: [1.2, 0.75], stop: 100,
    breach: { axis: 'x', at: 92, dir: 1, n: 5 },
    // 東の低地から西の稜線へ登り、その後ろは少し下る。北はヘルモニット、南はブースターの丘
    terrain(x, z) {
      let h = 2 + 8 * smooth(-12, 52, x) - 4.5 * smooth(68, 128, x) + waves(x, z, 0.5) * (1 - 0.6 * smooth(20, 45, x) * (1 - smooth(70, 90, x)));
      h += bump(x, z, 50, 178, 70, 34, 16) + bump(x, z, 80, -176, 55, 34, 11) + smooth(150, 280, -x) * 10;
      // 壕の西側の土手
      if (Math.abs(z) < 150 && PASS.every(p => Math.abs(z - p) > 6)) h += 0.9 * Math.exp(-(((x - DITCH_X - 5.2) / 1.2) ** 2));
      for (const rz of RAMP) h += bump(x, z, 47, rz, 2.6, 5, 0.75);                              // 射撃陣地の土の盛り
      return h;
    },
    roadColor: 0x857055,
    roads: [{ w: 6, pts: [[118, -196], [122, -60], [108, 40], [112, 196]] }],
    ditches: strip('z', DITCH_X, -150, 150, 3.5, PASS, 11),
    rubble: [[-10, -40, 2.2], [8, 14, 1.8], [-70, 30, 2.4], [-90, -20, 2], [4, 66, 2.3], [-14, 96, 2], [-60, -88, 2.6], [20, -96, 1.8]],
    tint: [[-90, 0, 110, 180, 0x6b5a40, 0.35], [52, 0, 18, 130, 0x8c7652, 0.45], [-20, 60, 40, 40, 0x4a4438, 0.5], [10, -70, 45, 40, 0x4a4438, 0.5]],
    woods: [[150, 110, 30, 40, 26, 0, 1], [160, -100, 25, 35, 20, 0, 1]],
    crew: [u('shot', 128, 0, E, 'lead'), u('shot', 140, -15, E), u('shot', 140, 15, E), u('shot', 154, 0, E)],
    friends: [].concat(
      RAMP.map(z => u('shot', 54, z, E, 'hold', { unit: '第7機甲旅団 第77大隊' })),
      row('shot', 11, 172, -105, 0, 21, E, 'advance', (i, x, z) => ({ wave: 3, delay: (i % 3) * 5, unit: '増援の戦車', path: [[110, z], [58, z * 0.95]] }))
    ),
    foes: [].concat(
      wave(10, 't62', -132, -90, 20, 1), wave(2, 'bmp1', -154, -60, 120, 1),
      wave(10, 't62', -160, -92, 20, 2), wave(2, 'bmp1', -178, -40, 90, 2),
      wave(10, 't62', -168, -88, 19, 3)
    ),
    phases: [
      { label: '① 第1波を食い止めろ', hold: [56, 8], clear: 3, time: 100, barrage: { team: 0, every: 24, after: 14, dmg: 16, name: 'シリア軍の砲撃', from: [-260, 0] } },
      { label: '② 第2波を食い止めろ', text: '敵の第2波が壕を越えて来る！', wave: 2, hold: [56, 8], clear: 4, time: 120, barrage: { team: 0, every: 26, after: 18, dmg: 16, name: 'シリア軍の砲撃', from: [-260, 0] } },
      { label: '③ 第3波。陣地を取り戻せ', text: '増援の戦車が着いた。射撃陣地へ戻れ', wave: 3, goto: { x: 58, z: 0, r: 20, left: 6 }, barrage: { team: 0, every: 30, after: 20, dmg: 16, name: 'シリア軍の砲撃', from: [-260, 0] } }
    ]
  };
})();
