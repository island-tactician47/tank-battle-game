// 戦車戦 - 史実モードの固定地図「73イースティング」（1991年2月26日、E中隊の正面）。資料: 史実資料/gulf.md の候補A
//  米軍は西（x が正）から東へ。村を回り込み、わずかな稜線を越えると、掩体に入った戦車の列がある。距離は実際（約1400m）より縮めた
(function () {
  const { u, row, bump, waves, smooth, N, S, W, E } = TK.hmapUtil;
  const line = (id, n, x, z, dz, unit) => row(id, n, x, z, 0, dz, W, 'hold', { unit });
  const tanks = line('t72', 10, -56, -126, 27, '共和国防衛隊 タワカルナ師団').concat(line('t72', 9, -78, -112, 27, '共和国防衛隊 タワカルナ師団'));
  const bmps = line('bmp1', 5, -60, -112, 54, '歩兵戦闘車').concat(line('bmp1', 5, -82, -98, 54, '歩兵戦闘車'));
  const to = (z, far) => ({ path: [[66, z], [16, z], [-24, z * 0.9], [far, z * 0.8]] });

  TK.HMAPS.gulf = {
    id: 'gulf', half: 200, stage: 'gulf', sight: [260, 100],          // 砂嵐: 米軍は熱線映像で遠くまで見え、イラク軍は近くしか見えない（gulf.md §7。距離は推定）
    kindName: '砂嵐の中の遭遇戦', banner: '村を回り込み、稜線の向こうの敵を撃て',
    goal: '掩体の戦車列を崩し、敵が残り4両以下になったら自分が停止線（黄色の円）まで進む（10分以内）',
    limit: 600, rim: 3, stop: 140,
    terrain(x, z) {
      let h = 3 + waves(x, z, 0.35);
      h += 2.6 * Math.exp(-(((x + 8) / 13) ** 2)) * (1 - smooth(140, 185, Math.abs(z)));     // ほとんど分からないほどの稜線（敵はその裏側）
      h += bump(x, z, 30, 120, 40, 30, 2.5);
      return h;
    },
    roadColor: 0x8d7a55,
    roads: [{ w: 6, pts: [[196, -70], [90, -66], [44, -62], [-20, -40], [-196, -36]] }],
    buildings: [[52, -78, 5, 4, 4, 'block'], [38, -80, 4, 4, 3.5, 'block'], [28, -68, 4, 5, 3.5, 'block'], [50, -50, 4, 4, 4, 'block'], [34, -46, 5, 4, 3.5, 'block'], [20, -52, 3.5, 3.5, 3, 'block'], [62, -64, 4, 4, 3.5, 'block']],
    walls: [[41, -92, 20, 0.5], [14, -74, 0.5, 9], [72, -52, 0.5, 8]],
    tint: [[0, 0, 260, 200, 0xc2a46a, 0.25], [-70, 0, 30, 150, 0x8a744a, 0.35]],
    berms: tanks.concat(bmps).map(t => [t.x + 4.6, t.z, 1.1, 3.6, 1.2]),
    crew: [u('m1a1', 150, 34, E, 'lead'), u('m1a1', 164, 20, E), u('m1a1', 164, 48, E), u('m1a1', 178, 34, E)],
    friends: [].concat(
      row('m1a1', 9, 128, -20, 0, 14, E, 'advance', (i, x, z) => Object.assign({ unit: '第2機甲騎兵連隊 E中隊', hunt: true }, to(z, -118))),
      row('m3a2', 6, 112, -130, 3, 13, E, 'advance', (i, x, z) => Object.assign({ unit: '偵察小隊', hunt: true, stop: 110 }, to(z, -40))),
      row('m3a2', 6, 112, 70, 3, 13, E, 'advance', (i, x, z) => Object.assign({ unit: '偵察小隊', hunt: true, stop: 110 }, to(z, -40)))
    ),
    foes: [].concat(
      tanks,
      [u('t72', 6, -8, W, 'ambush', { unit: '前哨の戦車' })],
      bmps,
      [u('zsu234', -44, -148, W, 'hold', { unit: '対空機関砲' })],
      [u('mgtruck', 44, -68, W, 'hold', { unit: '村の機関銃車' }), u('mgtruck', 22, -62, W, 'hold', { unit: '村の機関銃車' }), u('mgtruck', 56, -58, N, 'hold', { unit: '村の機関銃車' })]
    ),
    phases: [
      { label: '① 掩体の戦車列を撃て', clear: 12, time: 170 },
      { label: '② 停止線まで進め', text: '停止線まで進め', goto: { x: -122, z: 0, r: 24, left: 4 } }
    ]
  };
})();
