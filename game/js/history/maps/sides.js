// 戦車戦 - 史実モードの「反対側の面」と追加の面。地形は元の地図を共有し、部隊・任務だけを差し替える（地図データは複製しない）
//  進め方（scenario.js）は自分の側が team 0、相手が team 1。自分と仲間の4両（crew）は史実の部隊とは別枠で、遊ぶ側に足す
window.TK = window.TK || {};

(function () {
  const { u, row, bump, strip, N, S, W, E } = TK.hmapUtil;
  const M = TK.HMAPS;
  const variant = (base, id, more) => { const m = Object.assign({}, M[base], { id, engineers: undefined, breach: undefined, survive: undefined }, more); M[id] = m; return m; };
  // 元の地図の部隊を写して、味方と敵を入れ替えるときに使う。drop の項目は消し、more を足す
  const recast = (list, more, drop) => list.map((t, i) => {
    const o = Object.assign({}, t);
    for (const k of drop || []) delete o[k];
    return Object.assign(o, typeof more === 'function' ? more(o, i) : more);
  });
  const nearest = (list, v) => list.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a);
  const gun = t => t.role === 'gun';
  const stay = t => gun(t) ? {} : { role: 'hold' };

  // ---------------------------------------------------------------- クルスク（ドイツ軍: 高地を守る）
  const kPass = [-62.5, 2.5, 62.5];
  variant('kursk', 'kursk_de', {
    kindName: '高地の防衛', banner: '高地を守れ。壕の後ろへ抜けさせるな',
    goal: '240秒持ちこたえ、そのあいだに高地の陣地（黄色の円）の中で合わせて60秒戦う。敵を全滅させてから円に入っても勝ち。敵6両に壕の近くまで抜けられたら負け（10分以内）',
    crew: [u('pz4h', 10, -122, N, 'lead'), u('pz4h', 22, -123, N), u('pz4h', -8, -124, N), u('pz4h', 44, -123, N)],
    friends: recast(M.kursk.foes, stay, ['go', 'path']),
    foes: recast(M.kursk.friends, t => { const p = nearest(kPass, t.x); return { stop: t.id === 'su76' ? 150 : 90, path: [[t.x * 0.85, 10], [t.x * 0.7, -48], [p, -126], [p, -168]] }; }, ['hunt']),
    breach: { axis: 'z', at: -132, dir: -1, n: 6 },
    survive: { t: 240, need: 60, x: 2, z: -72, r: 24 },
    phases: [
      { label: '① 高地を守れ', clear: 14, time: 120 },
      { label: '② 後続の戦車を止めろ', text: 'ソ連の後続の戦車が来る！', wave: 2 }
    ]
  });

  // ---------------------------------------------------------------- ノモンハン（ソ連軍: 砂丘の陣地を守る）
  variant('nomonhan', 'nomonhan_su', {
    kindName: '砂丘の陣地の防衛', banner: '砂丘の陰で守り、ピアノ線で止まった敵を撃て',
    goal: '220秒持ちこたえ、そのあいだに陣地（黄色の円）の中で合わせて60秒戦う。敵を全滅させてから円に入っても勝ち。敵6両に味方の対戦車砲の後ろまで抜けられたら負け（10分以内）',
    crew: [u('bt5', 0, -172, N, 'lead'), u('bt5', -14, -176, N), u('bt5', 14, -176, N), u('bt5', 28, -172, N)],
    friends: recast(M.nomonhan.foes, stay, ['path']),
    foes: recast(M.nomonhan.friends, t => ({ stop: 80, path: t.path.concat([[t.x * 0.6, -130], [t.x * 0.6, -180]]) }), ['hunt']),
    breach: { axis: 'z', at: -122, dir: -1, n: 6 },
    survive: { t: 220, need: 60, x: 0, z: -98, r: 24 },
    stop: 80,
    phases: [
      { label: '① 装甲車の陣地を守れ', clear: 18, time: 70 },
      { label: '② 戦車旅団が到着', text: '味方の戦車旅団が着いた！', wave: 2 }
    ]
  });

  // ---------------------------------------------------------------- ノルマンディー（ドイツ軍: 装甲教導の反撃）
  variant('normandy', 'normandy_de', {
    kindName: '交差点への反撃', banner: '生け垣の畑を抜けて交差点を取れ',
    goal: '米軍の守りを崩し、敵が残り6両以下になったら自分が交差点の北（黄色の円）まで進む（10分以内）',
    crew: [u('panther', 2.5, -118, N, 'lead'), u('panther', -32.5, -126, N), u('panther', 37.5, -122, N), u('panther', -32.5, -152, N)],
    friends: recast(M.normandy.foes, { hunt: true }),
    foes: recast(M.normandy.friends, t => t.go ? { go: 2 } : {}),
    phases: [
      { label: '① 生け垣を抜けて攻めろ', clear: 8, time: 90 },
      { label: '② 新手と合わせて押せ', text: '味方の第2陣が東から回り込む', wave: 2, clear: 6, time: 120 },
      { label: '③ 交差点の北へ抜けろ', text: '交差点の北まで進め', goto: { x: 2.5, z: 40, r: 20, left: 6 } }
    ]
  });

  // ---------------------------------------------------------------- スタヴロー（ドイツ軍: 町と橋を取る）
  const st = M.stavelot;
  variant('stavelot', 'stavelot_de', {
    kindName: '町への突入', banner: '町を突き、市場の広場を取れ',
    goal: '米軍の守りを崩し、敵が残り3両以下になったら自分が市場の広場（黄色の円）まで進む（10分以内）',
    crew: [u('pz4h', 70, 34, E, 'lead'), u('pz4h', 82, 36, E), u('pz4h', 92, 37, E), u('pz4h', 70, 72, E)],
    friends: recast(st.foes, t => ({ hunt: true, delay: t.wave === 2 ? t.delay : Math.round((t.delay || 0) / 3) })),
    foes: recast(st.friends.concat(st.engineers), t => t.role === 'truck' ? { role: 'hold', path: undefined } : {}, ['unit']),
    stop: 90,
    phases: [
      { label: '① 西から町を突け', clear: 5, time: 70 },
      { label: '② 南の隊が橋を渡る', text: '南岸の味方が橋を渡って来る！', wave: 2, clear: 3, time: 100 },
      { label: '③ 市場の広場を取れ', text: '市場の広場まで進め', goto: { x: -18, z: 86, r: 18, left: 3 } }
    ]
  });

  // ---------------------------------------------------------------- 涙の谷 10月9日（シリア軍: 稜線を突破する）
  variant('golan', 'golan_sy', {
    kindName: '稜線への突撃', banner: '対戦車壕の通路を抜けて稜線を取れ',
    goal: 'イスラエルの陣地を崩し、敵が残り8両以下になったら自分が稜線の後ろ（黄色の円）まで抜ける（10分以内）',
    crew: [u('t62', -112, -62.5, W, 'lead'), u('t62', -112, -17.5, W), u('t62', -112, 27.5, W), u('t62', -112, 72.5, W)],
    friends: recast(M.golan.foes, { hunt: true, stop: 95 }),
    foes: recast(M.golan.friends, {}, ['unit']),
    breach: undefined,
    phases: [
      { label: '① 第1波で壕を越えろ', clear: 7, time: 60, barrage: { team: 1, every: 22, after: 8, dmg: 16, name: 'シリア軍の野砲', from: [-260, 0] } },
      { label: '② 第2波を送れ', text: '味方の第2波が続く', wave: 2, clear: 4, time: 60, barrage: { team: 1, every: 24, after: 10, dmg: 16, name: 'シリア軍の野砲', from: [-260, 0] } },
      { label: '③ 稜線の後ろへ抜けろ', text: '第3波とともに稜線を越えろ', wave: 3, goto: { x: 80, z: 0, r: 24, left: 8 }, barrage: { team: 1, every: 26, after: 12, dmg: 16, name: 'シリア軍の野砲', from: [-260, 0] } }
    ]
  });

  // ---------------------------------------------------------------- 涙の谷 10月6日（架橋戦車と対戦車壕の渡り）
  const DX = -37.5, BRIDGES = [-17.5, 27.5];
  const cross = (z, far) => { const p = nearest(BRIDGES, z); return [[DX - 24, p], [DX + 20, p], [20, p * 0.6], [far, z * 0.6]]; };
  const sy6 = [].concat(
    row('mtu20', 2, -82, -17.5, 0, 45, W, 'advance', { wave: 1, path: [[DX - 10, 0]], unit: '架橋戦車' }),
    row('mtu20', 2, -100, -17.5, 0, 45, W, 'advance', { wave: 2, path: [[DX - 10, 0]], unit: '架橋戦車' }),
    row('t55', 10, -112, -90, 0, 20, W, 'advance', { wave: 1, unit: 'シリア軍の戦車' }),
    row('t55', 10, -134, -92, 0, 20, W, 'advance', { wave: 2, unit: 'シリア軍の戦車' }),
    row('t55', 10, -156, -88, 0, 20, W, 'advance', { wave: 3, unit: 'シリア軍の戦車' }),
    row('dozer', 3, -124, -30, 0, 30, W, 'advance', { wave: 1, unit: '地雷処理車・ブルドーザー' }),
    row('btr50', 8, -176, -84, 0, 24, W, 'advance', { wave: 3, unit: '装甲兵員車' })
  ).map(t => t.id === 'mtu20' ? Object.assign(t, { path: [[DX - 16, t.z < 0 ? -17.5 : 27.5]] }) : Object.assign(t, { delay: Math.round(Math.abs(t.z) / 12), path: cross(t.z, 100) }));
  const il6 = row('shot', 6, 54, -62.5, 0, 25, E, 'hold', { unit: '第74戦車大隊（ナフシ隊）' });
  variant('golan', 'golan6', {
    kindName: '渡河点の防衛', banner: '壕の渡り道に敵を通すな',
    goal: '200秒持ちこたえ、そのあいだに射撃陣地（黄色の円）の中で合わせて60秒戦う。敵を全滅させてから円に入っても勝ち。敵8両に西の台地へ抜けられたら負け（10分以内）',
    pass: BRIDGES, ditches: strip('z', DX, -150, 150, 3.5, BRIDGES, 11),
    crew: [u('shot', 96, 0, E, 'lead'), u('shot', 104, -15, E), u('shot', 104, 15, E), u('shot', 112, 30, E)],
    friends: il6,
    foes: sy6,
    breach: { axis: 'x', at: 76, dir: 1, n: 8 },
    survive: { t: 200, need: 60, x: 46, z: 4, r: 24 },
    stop: 100,
    phases: [
      { label: '① 架橋戦車を撃て', clear: 4, time: 55, barrage: { team: 0, every: 26, after: 16, dmg: 14, name: 'シリア軍の野砲', from: [-260, 0] } },
      { label: '② 壕を渡る戦車を止めろ', text: 'シリア軍の後続が渡り道へ向かう！', wave: 2, clear: 8, time: 55, barrage: { team: 0, every: 28, after: 16, dmg: 14, name: 'シリア軍の野砲', from: [-260, 0] } },
      { label: '③ 最後の波を止めろ', text: '装甲兵員車も続いて来る', wave: 3 }
    ]
  });
  variant('golan', 'golan6_sy', {
    kindName: '対戦車壕の渡河', banner: '架橋戦車の渡した橋で壕を越えろ',
    goal: '壕を渡り、敵が残り2両以下になったら自分がイスラエルの射撃陣地（黄色の円）まで進む（10分以内）',
    pass: BRIDGES, ditches: strip('z', DX, -150, 150, 3.5, BRIDGES, 11),
    crew: [u('t55', -90, -17.5, W, 'lead'), u('t55', -90, -2.5, W), u('t55', -90, 12.5, W), u('t55', -90, 27.5, W)],
    friends: recast(sy6, { hunt: true, stop: 100 }),
    foes: recast(il6, {}, ['unit']),
    stop: 100,
    phases: [
      { label: '① 壕を渡れ', clear: 2, time: 45, barrage: { team: 1, every: 24, after: 8, dmg: 14, name: 'シリア軍の野砲', from: [-260, 0] } },
      { label: '② 後続と合わせて押せ', text: '味方の後続が来る', wave: 2, clear: 1, time: 45 },
      { label: '③ 射撃陣地を取れ', text: '射撃陣地まで進め', wave: 3, goto: { x: 46, z: 0, r: 24, left: 2 } }
    ]
  });

  // ---------------------------------------------------------------- 73イースティング（イラク軍: 掩体の列を守る）
  const gulfA = M.gulf;
  variant('gulf', 'gulf_iq', {
    sight: [100, 260], kindName: '掩体の防衛', banner: '砂嵐の向こうの敵を止めろ',
    goal: '150秒持ちこたえ、そのあいだに掩体の陣地（黄色の円）の中で合わせて40秒戦う。敵を全滅させてから円に入っても勝ち。敵6両に後ろへ抜けられたら負け（10分以内）',
    crew: [u('t72', -100, 4, E, 'lead'), u('t72', -100, -14, E), u('t72', -100, 22, E), u('t72', -112, 4, E)],
    friends: recast(gulfA.foes, stay),
    foes: recast(gulfA.friends, {}, ['unit']),
    breach: { axis: 'x', at: -108, dir: -1, n: 6 },
    survive: { t: 150, need: 40, x: -68, z: 0, r: 24 },
    phases: [{ label: '掩体の陣地を守れ' }]
  });

  // ---------------------------------------------------------------- 73イースティング（予備の戦車の円陣）
  const bare = { buildings: [], walls: [], roads: [], berms: [], tint: [[0, 0, 260, 200, 0xc2a46a, 0.25]] };
  const ring = Array.from({ length: 17 }, (_, i) => { const a = i / 17 * Math.PI * 2; return u('t72', Math.round(-120 + Math.sin(a) * 34), Math.round(Math.cos(a) * 34), a, 'hold', { unit: '予備の戦車の円陣' }); })
    .concat(row('bmp1', 4, -168, -30, 0, 20, W, 'hold', { unit: '奥の歩兵戦闘車' }), row('t72', 2, -176, -12, 0, 24, W, 'hold', { unit: '奥の戦車' }));
  const usB = [].concat(
    row('m1a1', 5, 52, -32, 0, 16, E, 'advance', (i, x, z) => ({ unit: 'E中隊 中隊長車と第2小隊', hunt: true, path: [[10, z], [-60, z * 0.8]] })),
    row('m3a2', 6, 66, -40, 0, 16, E, 'advance', (i, x, z) => ({ unit: '第1偵察小隊', hunt: true, stop: 110, path: [[10, z], [-50, z * 1.4]] }))
  );
  variant('gulf', 'gulf_b', Object.assign({}, bare, {
    kindName: '予備戦車の円陣への突撃', banner: '円陣が展開する前にたたけ',
    goal: '円陣の戦車を撃ち、敵が残り5両以下になったら自分が円陣のあった所（黄色の円）まで進む（10分以内）',
    crew: [u('m1a1', 92, 0, E, 'lead'), u('m1a1', 104, -14, E), u('m1a1', 104, 14, E), u('m1a1', 116, 0, E)],
    friends: usB, foes: ring, stop: 130,
    phases: [
      { label: '① 円陣を撃て', clear: 10, time: 120 },
      { label: '② 円陣の跡へ進め', text: '円陣の跡まで進め', goto: { x: -120, z: 0, r: 26, left: 5 } }
    ]
  }));
  variant('gulf', 'gulf_b_iq', Object.assign({}, bare, {
    sight: [100, 260], kindName: '円陣の防衛', banner: '円陣を解かれる前に撃ち返せ',
    goal: '140秒持ちこたえ、そのあいだに円陣の中（黄色の円）で合わせて40秒戦う。敵を全滅させてから円に入っても勝ち（10分以内）',
    crew: [u('t72', -188, -4, E, 'lead'), u('t72', -188, 12, E), u('t72', -194, -20, E), u('t72', -194, 26, E)],
    friends: recast(ring, {}), foes: recast(usB, {}, ['unit']), stop: 130,
    survive: { t: 140, need: 40, x: -120, z: 0, r: 30 },
    phases: [{ label: '円陣を守れ' }]
  }));

  // ---------------------------------------------------------------- 73イースティング（G中隊の涸れ谷）
  //  涸れ谷（南北の浅い谷）を掘り足す。米軍は西（x が正）の縁、イラク軍は谷底と対岸から
  const wadi = { terrain(x, z) { return gulfA.terrain(x, z) - 2.2 * Math.exp(-(((x + 45) / 16) ** 2)) + bump(x, z, 34, 0, 9, 160, 0.9); } };
  const usC = [].concat(
    row('m1a1', 9, 26, -96, 0, 24, E, 'hold', { unit: '第2機甲騎兵連隊 G中隊' }),
    row('m3a2', 12, 40, -110, 0, 20, E, 'hold', { unit: '偵察小隊' })
  );
  const up = t => ({ delay: (Math.round(Math.abs(t.z)) % 4) * 3, path: [[-45, t.z * 0.9], [0, t.z * 0.7], [76, t.z * 0.5]] });
  const iqC = [].concat(
    row('bmp1', 9, -92, -88, 0, 22, W, 'advance', { wave: 1, unit: '対岸と谷の装甲兵員車' }),
    row('t72', 6, -128, -70, 0, 28, W, 'advance', { wave: 2, unit: '第1波' }), row('bmp1', 4, -144, -48, 0, 32, W, 'advance', { wave: 2, unit: '第1波' }),
    row('t55', 8, -150, -84, 0, 24, W, 'advance', { wave: 3, unit: '第2波' }),
    row('t72', 5, -166, -56, 0, 28, W, 'advance', { wave: 4, unit: '第3波' }), row('mgtruck', 3, -182, -30, 0, 30, W, 'advance', { wave: 4, unit: '第3波' })
  ).map(t => Object.assign(t, up(t)));
  const waveC = (goal, [a, b, c, d]) => [
    Object.assign({ clear: 3, time: 45 }, a),
    Object.assign({ wave: 2, clear: 4, time: 45 }, b),
    Object.assign({ wave: 3, clear: 4, time: 45 }, c),
    Object.assign({ wave: 4 }, d, goal)
  ];
  variant('gulf', 'gulf_c', Object.assign({}, bare, wadi, {
    kindName: '涸れ谷の防衛', banner: '谷を登って来る敵を通すな',
    goal: '210秒持ちこたえ、そのあいだに守りの稜線（黄色の円）で合わせて60秒戦う。敵を全滅させてから円に入っても勝ち。敵6両に後ろへ抜けられたら負け（10分以内）',
    crew: [u('m1a1', 66, 0, E, 'lead'), u('m1a1', 74, -16, E), u('m1a1', 74, 16, E), u('m1a1', 82, 0, E)],
    friends: usC, foes: iqC, stop: 130,
    breach: { axis: 'x', at: 58, dir: 1, n: 6 },
    survive: { t: 210, need: 60, x: 30, z: 0, r: 26 },
    phases: waveC({}, [{ label: '① 谷から来る装甲車を撃て' }, { label: '② 第1波', text: '谷の向こうから戦車が来る！' }, { label: '③ 第2波', text: '第2波が来る！' }, { label: '④ 第3波', text: '最後の大きな波が来る！' }])
  }));
  variant('gulf', 'gulf_c_iq', Object.assign({}, bare, wadi, {
    sight: [100, 260], kindName: '涸れ谷を越える攻撃', banner: '波を重ねて稜線の敵を崩せ',
    goal: '米軍の守りを崩し、敵が残り8両以下になったら自分が米軍の稜線（黄色の円）まで進む（10分以内）',
    crew: [u('t72', -108, -20, W, 'lead'), u('t72', -108, 0, W), u('t72', -108, 20, W), u('t72', -116, 40, W)],
    friends: recast(iqC, { hunt: true }), foes: recast(usC, {}, ['unit']), stop: 110,
    phases: waveC({ goto: { x: 32, z: 0, r: 26, left: 8 } }, [{ label: '① 装甲車とともに谷を進め' }, { label: '② 第1波と進め', text: '味方の第1波が続く' }, { label: '③ 第2波と進め', text: '味方の第2波が続く' }, { label: '④ 敵の稜線を取れ', text: '最後の大きな波が出た。守りを崩して稜線を取れ' }])
  }));
})();
