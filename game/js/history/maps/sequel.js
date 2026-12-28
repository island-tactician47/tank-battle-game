// 戦車戦 - 史実モードの続編の固定地図（物量に押し切られた6つの戦い）。資料: 史実資料/sequel.md
//  地形・布陣・両数はゲーム用の値（史実どおりの図ではない）。方角は画面の都合で、敵が来る側を北（z が正）か南（z が負）に置いた
(function () {
  const { u, bump, waves, smooth, N, S, E, W } = TK.hmapUtil;
  const ridge = (z, at, half, h) => h * Math.exp(-(((z - at) / half) ** 2));

  // 北の端から来る波。ids を順に使って n 両を横一列（2段）に並べ、少しずつ動き出す。goal は進む先の z
  const fromNorth = (wave, n, ids, goal, width) => Array.from({ length: n }, (_, i) => {
    const x = Math.round(((i + 0.5) / n - 0.5) * (width || 340)), z = 186 + (i % 2) * 18;
    return u(ids[i % ids.length], x, z, S, 'advance', { wave, unit: '第' + wave + '波', hunt: true, delay: (i % 4) * 4, path: [[Math.round(x * 0.7), 70], [Math.round(x * 0.4), goal]] });
  });
  const crewAt = (ids, x, z, h) => [u(ids, x, z, h, 'lead'), u(ids, x - 16, z - 12, h), u(ids, x + 16, z - 12, h), u(ids, x, z - 24, h)];
  const hold = (id, x, z, h, unit) => u(id, x, z, h, id === 'pak40' || id === 'm42at' || id === 'm57' ? 'gun' : 'hold', { unit });

  // ---------------------------------------------------------------- 1940年6月 フランス（ウェイガン線の村の全周防御）
  const fr = ['pz3n', 'lt38', 'sdkfz251', 'pz3n', 'pz4d'];
  TK.HMAPS.seq_france = {
    id: 'seq_france', half: 220, stage: 'seq_france', tidy: true,
    kindName: '全周防御', banner: '村の陣地を守り抜け',
    goal: '300秒持ちこたえ、そのあいだに村の陣地（黄色の円）の中で合わせて90秒戦う。敵を全滅させても勝ち',
    limit: 420, rim: 6, stop: 120,
    terrain(x, z) {
      return 3 + waves(x, z, 0.9) + bump(x, z, 0, -40, 90, 60, 3) + bump(x, z, -150, 60, 60, 30, 4) + bump(x, z, 140, 40, 60, 30, 4)
        + ridge(z, 150, 12, 4) * (1 - 0.8 * Math.exp(-((x / 30) ** 2)));
    },
    roadColor: 0x8d8473,
    roads: [{ w: 7, pts: [[0, 216], [4, 80], [-2, -30], [0, -216]] }, { w: 5, pts: [[-216, -40], [-2, -30], [216, -46]] }],
    buildings: [[-34, -12, 6, 5, 4.5, 'block'], [30, -8, 5, 6, 4, 'block'], [-44, -58, 5, 5, 4, 'block'], [38, -62, 7, 4, 4.5, 'block'], [-16, -82, 4, 4, 3.5, 'block'], [18, -90, 5, 4, 3.5, 'block']],
    walls: [[-24, 8, 12, 0.5], [26, 10, 12, 0.5], [-60, -30, 0.5, 10], [60, -30, 0.5, 10]],
    tint: [[0, 0, 440, 440, 0x8a8b45, 0.18]],
    crew: crewAt('s35', 0, -36, N),
    friends: [hold('s35', -52, 2, N, '戦車の生き残り'), hold('s35', 52, 2, N, '戦車の生き残り'), hold('m42at', -20, 20, N, '対戦車砲'), hold('m42at', 20, 20, N, '対戦車砲')],
    foes: [].concat(fromNorth(1, 8, fr, -10), fromNorth(2, 10, fr, -30), fromNorth(3, 12, fr, -40), fromNorth(4, 14, fr, -40)),
    survive: { t: 300, need: 90, x: 0, z: -36, r: 45 },
    phases: [
      { label: '① 村の陣地を守れ', time: 70, clear: 2 },
      { label: '② 第2波', text: '北から第2波！', wave: 2, time: 70, clear: 2, heal: 0.2 },
      { label: '③ 第3波', text: '第3波が来る！', wave: 3, time: 70, clear: 2, heal: 0.2 },
      { label: '④ 最後の波', text: '敵の主力だ！　持ちこたえろ', wave: 4, heal: 0.2 }
    ]
  };

  // ---------------------------------------------------------------- 1944年6月 バグラチオン（ベレジナ川へ向けた包囲突破）
  const barrier = (line, z, ids) => ids.map((id, i) => u(id, (i - (ids.length - 1) / 2) * 40, z + (i % 2 ? 9 : -6), S, 'hold', { unit: '第' + line + 'の封鎖線', line, wave: line }))
    .concat([-130, 130].map(x => u('m42at', x, z - 4, S, 'gun', { unit: '第' + line + 'の封鎖線', wave: line })));
  const T = 't34', Z = 'su85', I = 'is2';
  TK.HMAPS.seq_bagration = {
    id: 'seq_bagration', half: 220, stage: 'seq_bagration',
    kindName: '包囲突破', banner: '3本の封鎖線を破り、西の友軍へ抜けろ',
    goal: '3本の封鎖線を順に破り、友軍（黄色の円）まで脱出する（12分以内）。後ろからは追手が来続ける',
    limit: 720, rim: 6, stop: 130,
    terrain(x, z) {
      return 3 + waves(x, z, 0.8) + bump(x, z, -90, -30, 45, 22, 3.5) + bump(x, z, 80, 62, 50, 24, 3.5) + bump(x, z, -50, 150, 40, 20, 3)
        - bump(x, z, 70, -110, 60, 14, 2) + 5 * Math.exp(-(((z + 128) / 9) ** 2)) * (1 - smooth(110, 160, Math.abs(x)));
    },
    roadColor: 0x9c8a66,
    roads: [{ w: 7, pts: [[8, -216], [-6, -90], [10, 20], [-4, 110], [0, 216]] }],
    buildings: [[-96, -52, 5, 4, 3.5, 'block'], [38, 52, 5, 4, 3.5, 'block'], [58, 26, 4, 5, 3.5, 'block'], [-30, 128, 5, 4, 3.5, 'block']],
    walls: [[-25, -48, 14, 0.5], [30, 70, 12, 0.5]],
    tint: [[0, 0, 440, 440, 0x6f7a3a, 0.22]],
    crew: crewAt('tiger', 0, -172, N),
    friends: [],
    foes: [].concat(barrier(1, -20, [T, T, Z, T, T, Z]), barrier(2, 45, [T, T, I, I, T, T]), barrier(3, 130, [I, Z, I, I, Z, I])),
    pursue: { after: 45, every: 20, n: 3, cap: 6, total: 72, ids: [T, T, Z] },
    phases: [
      { label: '① 第1の封鎖線を破れ', line: 1, clear: 2 },
      { label: '② 第2の封鎖線を破れ', text: '第1の封鎖線を突破！　次の線へ', wave: 2, line: 2, clear: 2, heal: 0.35 },
      { label: '③ 第3の封鎖線を破れ', text: '第2の封鎖線を突破！　重戦車の列が待っている', wave: 3, line: 3, clear: 2, heal: 0.35 },
      { label: '④ 友軍へ走れ', text: '最後の線を突破！　黄色の円まで走れ', goto: { x: 0, z: 192, r: 28, left: 999 }, heal: 0.35 }
    ]
  };

  // ---------------------------------------------------------------- 1945年4月 ゼーロウ高地（高台の防御と後退）
  const se = ['t34', 't34', 'su76', 't34', 'is2', 'su100'];
  TK.HMAPS.seq_seelow = {
    id: 'seq_seelow', half: 220, stage: 'seq_seelow', tidy: true,
    kindName: '高地の防御', banner: '高地の上で波を食い止めろ',
    goal: '高地で4つの波をしのぎ、最後に後ろ（黄色の円）まで下がる（12分以内）',
    limit: 720, rim: 6, stop: 130,
    terrain(x, z) {
      // 南が高台、北がオーデル川の低地。高台の縁は z = -20 あたりの斜面
      return 2 + 12 * (1 - smooth(-30, 20, z)) * (1 - 0.5 * smooth(110, 190, -z)) + waves(x, z, 0.5) + bump(x, z, -80, -40, 40, 18, 2) + bump(x, z, 90, -44, 40, 18, 2);
    },
    roadColor: 0x8d8473,
    roads: [{ w: 7, pts: [[0, 216], [-8, 60], [6, -30], [0, -216]] }],
    buildings: [[-40, -88, 5, 4, 4, 'block'], [34, -96, 6, 4, 4, 'block'], [-70, 70, 5, 4, 3.5, 'block'], [80, 90, 4, 5, 3.5, 'block']],
    walls: [[-44, -34, 14, 0.5], [40, -34, 14, 0.5], [-110, -36, 12, 0.5], [110, -36, 12, 0.5]],
    tint: [[0, 100, 440, 220, 0x5c5134, 0.3]],
    crew: crewAt('tiger2', 0, -54, N),
    friends: [hold('tiger2', -50, -44, N, '重戦車大隊の生き残り'), hold('panther', 52, -44, N, '装甲部隊'), hold('panther', -96, -46, N, '装甲部隊'), hold('hetzer', 98, -46, N, '駆逐戦車'), hold('hetzer', -134, -48, N, '駆逐戦車'), hold('pak40', -20, -36, N, '対戦車砲'), hold('pak40', 24, -36, N, '対戦車砲'), hold('pak40', 136, -48, N, '対戦車砲')],
    foes: [].concat(fromNorth(1, 14, se, -30), fromNorth(2, 16, se, -40), fromNorth(3, 18, se, -50), fromNorth(4, 20, se, -60)),
    phases: [
      { label: '① 高地を守れ', hold: [0, -54], time: 100, clear: 3 },
      { label: '② 第2波', text: '低地の向こうから第2波！', wave: 2, hold: [0, -54], time: 100, clear: 3, heal: 0.25 },
      { label: '③ 第3波', text: '第3波が斜面を登ってくる！', wave: 3, hold: [0, -54], time: 100, clear: 3, heal: 0.25 },
      { label: '④ 第4波', text: '敵の主力だ！', wave: 4, hold: [0, -54], time: 90, clear: 5, heal: 0.25 },
      { label: '⑤ 後ろへ下がれ', text: '高地は持ちきれない。黄色の円まで下がれ！', goto: { x: 0, z: -196, r: 28, left: 999 }, heal: 0.25 }
    ]
  };

  // ---------------------------------------------------------------- 1945年4月末 ベルリン市街（四方から来る敵）
  const be = ['t34', 't34', 'is2', 't34', 'su152'];
  // 端の4方向から来る波。side: 0=北 1=南 2=東 3=西
  const around = (wave, n, sides) => Array.from({ length: n }, (_, i) => {
    const side = sides[i % sides.length], k = Math.floor(i / sides.length), per = Math.ceil(n / sides.length);
    const off = per > 1 ? Math.round((k / (per - 1) - 0.5) * 60) : 0, deep = 178 + (k % 2) * 20;
    const [x, z, h, mx, mz] = side === 0 ? [off, deep, S, 0, 70] : side === 1 ? [off, -deep, N, 0, -70] : side === 2 ? [-deep, off, W, -70, 0] : [deep, off, E, 70, 0];
    return u(be[i % be.length], x, z, h, 'advance', { wave, unit: '第' + wave + '波', hunt: true, delay: (k % 3) * 5, path: [[mx, mz], [0, 0]] });
  });
  // 街の区画: 大通り（十字）と、その間の通りを空けて建物を並べる
  const blocks = [];
  for (const x of [-150, -100, -50, 50, 100, 150]) for (const z of [-150, -100, -50, 50, 100, 150]) blocks.push([x, z, 14, 14, 7 + ((x * 7 + z * 3) % 5 + 5) % 5, 'block']);
  TK.HMAPS.seq_berlin = {
    id: 'seq_berlin', half: 220, stage: 'seq_berlin', tidy: true,
    kindName: '市街の全周防御', banner: '四方から来る敵を防げ',
    goal: '360秒持ちこたえ、そのあいだに中央の広場（黄色の円）の中で合わせて100秒戦う。敵を全滅させても勝ち',
    limit: 480, rim: 6, stop: 90,
    terrain(x, z) { return 3 + waves(x, z, 0.15); },
    roadColor: 0x55534e,
    roads: [{ w: 14, pts: [[0, 216], [0, -216]] }, { w: 14, pts: [[-216, 0], [216, 0]] }, { w: 8, pts: [[-216, 75], [216, 75]] }, { w: 8, pts: [[-216, -75], [216, -75]] }, { w: 8, pts: [[-75, 216], [-75, -216]] }, { w: 8, pts: [[75, 216], [75, -216]] }],
    buildings: blocks,
    walls: [[-20, 20, 7, 0.6], [22, -34, 7, 0.6]],
    tint: [[0, 0, 440, 440, 0x6e6a64, 0.3]],
    crew: crewAt('tiger2', 0, -8, N),
    friends: [hold('tiger2', 0, 34, N, '最後の戦車隊'), hold('pz4h', 34, 0, W, '最後の戦車隊'), hold('pz4h', -34, 0, E, '最後の戦車隊'), hold('stug3', -24, -44, S, '突撃砲'), hold('pak40', 10, 22, N, '対戦車砲')],
    foes: [].concat(around(1, 12, [0, 2]), around(2, 14, [1, 3]), around(3, 16, [0, 1, 2, 3]), around(4, 18, [0, 1, 2, 3])),
    survive: { t: 360, need: 100, x: 0, z: 0, r: 46 },
    phases: [
      { label: '① 広場を守れ', time: 80, clear: 3 },
      { label: '② 南と西からも来た', text: '南と西から敵！', wave: 2, time: 80, clear: 3, heal: 0.2 },
      { label: '③ 四方を囲まれた', text: '四方から敵が来る！', wave: 3, time: 90, clear: 3, heal: 0.25 },
      { label: '④ 総攻撃', text: '総攻撃が始まった！', wave: 4, heal: 0.25 }
    ]
  };

  // ---------------------------------------------------------------- 1945年8月 満州・牡丹江の手前（遅らせる戦い）
  const ma = ['t34', 'su152', 't34', 'su100', 'is2', 't34'];
  TK.HMAPS.seq_manchuria = {
    id: 'seq_manchuria', half: 220, stage: 'seq_manchuria', tidy: true,
    kindName: '遅滞防御', banner: '敵を後ろへ通すな',
    goal: '4つの波をすべて倒す（12分以内）。敵10両に後ろの線まで抜けられたら負け',
    limit: 720, rim: 6, stop: 120,
    terrain(x, z) {
      // 道を挟む丘と、陣地の前の低い尾根
      return 3 + waves(x, z, 1) + bump(x, z, -130, 20, 70, 90, 9) + bump(x, z, 130, 10, 70, 90, 9) + ridge(z, -28, 14, 3) * (1 - 0.7 * Math.exp(-((x / 24) ** 2))) + ridge(z, 140, 14, 5) * (1 - 0.8 * Math.exp(-((x / 34) ** 2)));
    },
    roadColor: 0x9c8a66,
    roads: [{ w: 7, pts: [[0, 216], [10, 90], [-6, -20], [0, -216]] }],
    buildings: [[-34, -96, 5, 4, 3.5, 'block'], [30, -104, 4, 5, 3.5, 'block']],
    walls: [[-30, -44, 12, 0.5], [30, -44, 12, 0.5]],
    tint: [[0, 0, 440, 440, 0x77743c, 0.2]],
    crew: crewAt('chiha', 0, -58, N),
    friends: [hold('chiha', -40, -48, N, '戦車連隊の残り'), hold('chiha', 40, -48, N, '戦車連隊の残り'), hold('hago', -74, -50, N, '戦車連隊の残り'), hold('hago', 74, -50, N, '戦車連隊の残り'), hold('m42at', -18, -24, N, '速射砲'), hold('m42at', 20, -24, N, '速射砲')],
    foes: [].concat(fromNorth(1, 16, ma, -160, 180), fromNorth(2, 18, ma, -160, 210), fromNorth(3, 18, ma, -160, 230), fromNorth(4, 18, ma, -160, 240)),
    breach: { axis: 'z', at: -130, dir: -1, n: 10 },
    phases: [
      { label: '① 敵を止めろ', hold: [0, -58], time: 100, clear: 3 },
      { label: '② 第2波', text: '砂ぼこりの向こうから第2波！', wave: 2, hold: [0, -58], time: 100, clear: 3, heal: 0.25 },
      { label: '③ 第3波', text: '第3波！', wave: 3, hold: [0, -58], time: 100, clear: 3, heal: 0.25 },
      { label: '④ 最後の波', text: '敵の主力だ！　全部倒せ', wave: 4, heal: 0.25 }
    ]
  };

  // ---------------------------------------------------------------- 1950年7月5日 朝鮮・烏山の北（道を挟む丘）
  const ko = ['t34'], ko2 = ['t34', 't34', 't34', 'su76'];
  TK.HMAPS.seq_korea = {
    id: 'seq_korea', half: 220, stage: 'seq_korea', tidy: true,
    kindName: '遅滞戦闘', banner: 'T-34の列を足止めしろ',
    goal: '丘の間の道で4つの波をしのぎ、最後に南（黄色の円）まで下がる（12分以内）',
    limit: 720, rim: 6, stop: 120,
    terrain(x, z) {
      return 3 + waves(x, z, 0.8) + bump(x, z, -90, -20, 55, 50, 10) + bump(x, z, 90, -10, 55, 50, 10) + bump(x, z, -160, 90, 60, 60, 12) + bump(x, z, 160, 100, 60, 60, 12) + ridge(z, 148, 12, 4) * (1 - 0.85 * Math.exp(-((x / 30) ** 2)));
    },
    roadColor: 0x9c8a66,
    roads: [{ w: 7, pts: [[6, 216], [-4, 90], [4, -20], [-6, -110], [0, -216]] }],
    buildings: [[-40, -120, 5, 4, 3.5, 'block'], [34, -128, 4, 4, 3, 'block']],
    walls: [[-32, -40, 12, 0.5], [32, -40, 12, 0.5]],
    tint: [[0, 0, 440, 440, 0x4f6a34, 0.2]],
    crew: crewAt('m24', 0, -56, N),
    friends: [hold('m57', -24, -30, N, 'スミス支隊'), hold('m57', 26, -30, N, 'スミス支隊'), hold('m3half', -58, -52, N, 'スミス支隊'), hold('m3half', 60, -52, N, 'スミス支隊')],
    foes: [].concat(fromNorth(1, 8, ko, -60, 130), fromNorth(2, 12, ko, -80, 180), fromNorth(3, 13, ko, -90, 200), fromNorth(4, 30, ko2, -100, 300)),
    phases: [
      { label: '① 先頭の戦車を止めろ', hold: [0, -56], time: 80, clear: 2 },
      { label: '② 戦車の列', text: '道の先から戦車の列！', wave: 2, hold: [0, -56], time: 90, clear: 3, heal: 0.25 },
      { label: '③ まだ来る', text: 'まだ来るぞ！', wave: 3, hold: [0, -56], time: 90, clear: 3, heal: 0.25 },
      { label: '④ 後続の大部隊', text: '後続の大部隊だ！', wave: 4, hold: [0, -56], time: 100, clear: 8, heal: 0.25 },
      { label: '⑤ 南へ下がれ', text: '支えきれない。黄色の円まで下がれ！', goto: { x: 0, z: -196, r: 28, left: 999 }, heal: 0.25 }
    ]
  };

  // ---------------------------------------------------------------- 1945年5月4日 沖縄の総反撃（失敗した反撃を成功させる）
  const okLine = (line, z, ids, guns) => ids.map((id, i) => u(id, (i - (ids.length - 1) / 2) * 34, z + (i % 2 ? 10 : -6), S, 'hold', { unit: '第' + line + 'の線', line, wave: line }))
    .concat(guns.map(x => u('m57', x, z - 8, S, 'gun', { unit: '第' + line + 'の線', wave: line })));
  const attack = (id, x, z, unit) => u(id, x, z, N, 'advance', { unit, hunt: true, path: [[x, z + 70], [x * 0.6, 0]] });
  const us = ['m4', 'm4', 'm4', 'm4', 'crocodile'];
  TK.HMAPS.seq_okinawa = {
    id: 'seq_okinawa', half: 220, stage: 'seq_okinawa', tidy: true,
    kindName: '総反撃', banner: '夜明けの総反撃。丘を取り返せ',
    goal: '米軍の3本の線を破って丘を取り、反撃の波を残り3両以下まで減らして丘の上（黄色の円）にいる（12分以内）',
    limit: 720, rim: 6, stop: 120,
    terrain(x, z) {
      return 3 + waves(x, z, 0.9) + bump(x, z, 0, 118, 85, 50, 9) + bump(x, z, -140, 30, 55, 45, 7) + bump(x, z, 140, 50, 55, 45, 7) + ridge(z, -124, 10, 4.5) * (1 - smooth(110, 160, Math.abs(x)));
    },
    roadColor: 0x8a7458,
    roads: [{ w: 7, pts: [[6, -216], [-8, -80], [8, 20], [0, 118], [0, 216]] }],
    buildings: [[-72, -76, 4, 4, 3, 'block'], [78, -66, 5, 4, 3, 'block'], [-46, 58, 4, 4, 3, 'block'], [56, 70, 4, 4, 3, 'block']],
    walls: [[-30, -22, 12, 0.5], [34, -18, 12, 0.5], [-24, 66, 10, 0.5], [28, 66, 10, 0.5]],
    tint: [[0, 0, 440, 440, 0x5c5a32, 0.22]],
    crew: crewAt('chiha_kai', 0, -160, N),
    friends: [attack('chiha_kai', -40, -156, '戦車第27連隊'), attack('chiha_kai', 40, -156, '戦車第27連隊'), attack('chiha_kai', -76, -164, '戦車第27連隊'), attack('chiha_kai', 76, -164, '戦車第27連隊'), attack('chiha_kai', -112, -172, '戦車第27連隊'), attack('chiha_kai', 112, -172, '戦車第27連隊'),
      attack('hago', -58, -190, '軽戦車中隊'), attack('hago', 58, -190, '軽戦車中隊'), attack('hago', -96, -196, '軽戦車中隊'), attack('hago', 96, -196, '軽戦車中隊')],
    foes: [].concat(
      okLine(1, -40, ['m4', 'm4', 'm4', 'm4', 'm4', 'm4'], [-126, 126]),
      okLine(2, 40, ['m4', 'm4', 'crocodile', 'm4', 'crocodile', 'm4', 'm4', 'm4'], [-150, 150]),
      okLine(3, 118, ['m4', 'm4', 'm4', 'crocodile', 'm4', 'crocodile', 'm4', 'm4'], [-70, 70]),
      fromNorth(4, 18, us, 110, 300), fromNorth(5, 20, us, 110, 320)
    ),
    phases: [
      { label: '① 夜の道を進め', night: true, line: 1, clear: 1, barrage: { team: 0, every: 9, after: 6, dmg: 14, n: 4, spread: 30, from: [0, 260], name: '米軍の砲撃' } },
      { label: '② 第2の線を破れ', text: '前哨を突破！　夜が明ける', wave: 2, line: 2, clear: 2, heal: 0.35, barrage: { team: 0, every: 12, dmg: 14, n: 4, spread: 30, from: [0, 260], name: '米軍の砲撃' } },
      { label: '③ 丘の陣地を破れ', text: '丘の陣地には火炎放射戦車がいる！', wave: 3, line: 3, clear: 2, heal: 0.35 },
      { label: '④ 反撃を止めろ', text: '丘を取った！　米軍が押し返してくる', wave: 4, hold: [0, 105], clear: 3, heal: 0.4 },
      { label: '⑤ 丘を守り切れ', text: '最後の反撃だ！', wave: 5, goto: { x: 0, z: 112, r: 34, left: 3 }, heal: 0.4 }
    ]
  };
})();
