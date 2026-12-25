// 戦車戦 - 史実モードの固定地図「ノモンハン・ハルハ河東岸」（1939年7月3日）。資料: 史実資料/nomonhan.md の候補1
//  日本軍は北から南へ。緩い下り斜面の先の砂丘の陰にソ連の装甲車、その手前にピアノ線。距離は実際（射撃開始800〜1000m）より縮めた
(function () {
  const { u, row, bump, waves, smooth, N, S } = TK.hmapUtil;
  const WIRE_Z = -38, GAPS = [-37.5, 37.5];
  // 八九式の進み道: 3両に1両は線へまっすぐ突っ込み、残りは切れ目を通る
  const go = (x, i) => ({ unit: '戦車第3連隊', hunt: true, path: i % 3 ? [[x * 0.8, 20], [x < 0 ? GAPS[0] : GAPS[1], WIRE_Z], [x * 0.7, -62]] : [[x, 20], [x, -62]] });

  TK.HMAPS.nomonhan = {
    id: 'nomonhan', half: 200, stage: 'nomonhan',
    kindName: '砂丘の陣地へ攻撃', banner: 'ピアノ線を避けて砂丘の敵を撃て',
    goal: 'ソ連軍の陣地を崩し、敵が残り6両以下になったら自分が陣地の奥（黄色の円）まで進む（10分以内）',
    limit: 600, rim: 5, err: [1.7, 0.9], skill: [1.2, 0.85], stop: 70,
    // 河へ向かって南へゆっくり下る盆地。砂丘の稜線（装甲車が砲塔だけ出す）と、くぼ地
    terrain(x, z) {
      let h = 6 + z * 0.028 + waves(x, z, 0.9) * (0.4 + smooth(30, 110, Math.abs(x)));
      for (let i = 0; i < 12; i++) h += bump(x, z, -88 + i * 16, -76, 5.5, 3.4, 1.35);            // ソ連の装甲車が隠れる砂丘（1両ずつ手前に）
      h += bump(x, z, -55, 10, 22, 12, 2.2) + bump(x, z, 62, -5, 26, 11, 2.0) + bump(x, z, -110, -90, 40, 30, 4) + bump(x, z, 118, -60, 36, 40, 3.5);
      h += smooth(150, 260, x) * 16;                                                          // 西の遠くの台地（ソ連の砲兵）
      return h;
    },
    roadColor: 0x9a8656,
    roads: [{ w: 5, pts: [[20, 196], [14, 100], [-6, 30], [0, -40], [8, -120], [10, -196]] }],
    wire: [[-70, WIRE_Z, 22, 4], [0, WIRE_Z, 27, 4], [72, WIRE_Z, 24, 4]],
    tint: [[-60, 40, 50, 35, 0x6f7436, 0.55], [70, 70, 55, 40, 0x6f7436, 0.5], [0, -75, 120, 12, 0xc0a870, 0.6], [-20, 120, 60, 30, 0x70703a, 0.4]],
    bermColor: 0xb39a64,
    crew: [u('chiha', 0, 150, S, 'lead'), u('chiha', -14, 162, S), u('chiha', 14, 162, S), u('chiha', 0, 176, S)],
    friends: [].concat(
      row('type89', 8, -84, 92, 24, 0, S, 'advance', (i, x) => go(x, i)),
      row('type89', 8, -90, 112, 25, 0, S, 'advance', (i, x) => go(x, i + 1)),
      row('type89', 8, -84, 132, 24, 0, S, 'advance', (i, x) => go(x, i + 2)),
      row('chiha', 3, -36, 72, 36, 0, S, 'advance', (i, x) => go(x, 1)),
      row('type94', 3, -124, 100, 0, 18, S, 'advance', (i, x) => go(-80 - i * 10, 1)),
      row('teke', 2, 118, 104, 0, 20, S, 'advance', (i, x) => go(80 + i * 12, 1))
    ),
    foes: [].concat(
      row('ba10', 12, -88, -83, 16, 0, N, 'hold', { unit: '第9装甲車旅団' }),
      row('m42at', 4, -54, -98, 36, 0, N, 'gun', { unit: '45mm対戦車砲' }),
      row('bt5', 8, -56, -158, 16, 0, N, 'advance', (i, x) => ({ wave: 2, unit: '第11戦車旅団', path: [[x, -105], [x * 1.2, -55], [x, 10]] }))
    ),
    phases: [
      { label: '① 装甲車の陣地を撃て', clear: 9, time: 140, barrage: { team: 0, every: 32, after: 45, dmg: 16, name: '西岸のソ連砲兵', from: [260, 0] } },
      { label: '② 反撃の戦車を退けろ', text: 'ソ連の戦車が反撃に出て来た！', wave: 2, clear: 6, time: 200, barrage: { team: 0, every: 32, after: 30, dmg: 16, name: '西岸のソ連砲兵', from: [260, 0] } },
      { label: '③ 陣地の奥へ進め', text: '陣地の奥まで進め', goto: { x: 0, z: -118, r: 20, left: 6 } }
    ]
  };
})();
