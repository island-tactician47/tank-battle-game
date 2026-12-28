// 戦車戦 - 史実モードの続編の固定地図「スターリングラード包囲からの脱出」（1942年12月）。資料: 史実資料/stalingrad.md
//  実際には実行されなかった脱出作戦（雷鳴）を遊ぶ。南（z が負）の包囲の内側から北へ、3本の封鎖線を破って友軍へ抜ける（方角は画面の都合で、史実は南西）
//  後ろと横から追手が出続ける（pursue）。地形・布陣・両数はゲーム用の値
(function () {
  const { u, row, bump, waves, N, S } = TK.hmapUtil;
  // 1本の封鎖線: 戦車の列と、両脇の45mm対戦車砲。戦車（line の印）の残りが2両以下になると次の段へ進む
  const barrier = (line, z, ids) => {
    const more = { unit: '第' + line + 'の封鎖線', line, wave: line };
    return ids.map((id, i) => u(id, (i - (ids.length - 1) / 2) * 40, z + (i % 2 ? 9 : -6), S, 'hold', Object.assign({}, more)))
      .concat([-130, 130].map(x => u('m42at', x, z - 4, S, 'gun', { unit: more.unit, wave: line })));
  };
  const T = 't34_76', L = 't26', K = 'kv1';

  TK.HMAPS.stalingrad = {
    id: 'stalingrad', half: 220, stage: 'stalingrad',
    kindName: '包囲突破', banner: '3本の封鎖線を破り、北の友軍へ抜けろ',
    goal: '3本の封鎖線を順に破り、北の友軍（黄色の円）まで脱出する（12分以内）。後ろからは追手が来続ける',
    limit: 720, rim: 6, stop: 130,
    terrain(x, z) {
      let h = 3 + waves(x, z, 0.8);
      h += bump(x, z, -90, -30, 45, 22, 3.5) + bump(x, z, 80, 62, 50, 24, 3.5) + bump(x, z, -50, 150, 40, 20, 3);
      h -= bump(x, z, 70, -110, 60, 14, 2.5) + bump(x, z, -80, 70, 60, 14, 2.5);      // 雪に埋もれた涸れ谷（バルカ）
      h += 5 * Math.exp(-(((z + 128) / 9) ** 2)) * (1 - TK.hmapUtil.smooth(110, 160, Math.abs(x)));   // 出撃地点の前の雪の尾根: まっすぐの弾は止まり、曲射は越える
      return h;
    },
    roadColor: 0xaeb4ba,
    roads: [{ w: 7, pts: [[8, -216], [-6, -90], [10, 20], [-4, 110], [0, 216]] }],
    buildings: [[-96, -52, 5, 4, 3.5, 'block'], [-112, -40, 4, 4, 3, 'block'], [38, 52, 5, 4, 3.5, 'block'], [58, 40, 4, 5, 3.5, 'block'], [-30, 128, 5, 4, 3.5, 'block'], [36, -128, 4, 4, 3, 'block']],
    walls: [[-25, -48, 14, 0.5], [30, 70, 12, 0.5], [-20, 104, 10, 0.5]],
    tint: [[0, 0, 40, 440, 0x9aa1a8, 0.2]],
    crew: [u('pz4h', 0, -176, N, 'lead'), u('pz4h', -16, -188, N), u('pz4h', 16, -188, N), u('pz4h', 0, -200, N)],
    friends: [],
    foes: [].concat(
      barrier(1, -20, [T, L, L, T, L, L]),
      barrier(2, 45, [T, T, K, K, T, T]),
      barrier(3, 130, [K, T, K, K, T, K])
    ),
    // 追手: every 秒ごとに n 両。戦場にいる追手は cap 両まで、合わせて total 両
    pursue: { after: 45, every: 20, n: 3, cap: 6, total: 72, ids: [T, L, T] },
    phases: [
      { label: '① 第1の封鎖線を破れ', line: 1, clear: 2 },
      { label: '② 第2の封鎖線を破れ', text: '第1の封鎖線を突破！　次の線へ', wave: 2, line: 2, clear: 2, heal: 0.35 },
      { label: '③ 第3の封鎖線を破れ', text: '第2の封鎖線を突破！　重戦車の列が待っている', wave: 3, line: 3, clear: 2, heal: 0.35 },
      { label: '④ 北の友軍へ走れ', text: '最後の線を突破！　黄色の円まで走れ', goto: { x: 0, z: 192, r: 28, left: 999 }, heal: 0.35 }
    ]
  };
})();
