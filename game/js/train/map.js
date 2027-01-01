// 戦車戦 - 装甲列車戦の戦場。どれも中央で点対称。線路の形は path.js、線路の上と脇には建物も壁も置かない
//  鉄路の争奪: 中央から両端へ、開けた平地 → 市街地 → 鉄橋 → 本拠地。線路はほぼまっすぐ南北
//  S字の大回り: 列車は戦場を横向きに始まり、S字を描いて相手の陣地へ回り込む。線路は約2倍で、列車も速い
window.TK = window.TK || {};

TK.TRAIN_MAPS = (function () {
  // 橋は線路の鉄橋（x=0）と、戦車用の x=±90
  const river = { half: 12, depth: 3, at: [-196, 196], bridges: [-90, 0, 90], bw: 10 };
  let straight = null, sweep = null, snowy = null, zig = null, woods = null, swamp = null, avenue = null;
  // スイッチバックの区間: 直線は [x, z] の2点、斜めに渡る所はなめらかな曲線
  const ease = (x0, z0, x1, z1) => { const out = []; for (let i = 0; i <= 150; i++) { const t = i / 150; out.push([x0 + (x1 - x0) * t * t * (3 - 2 * t), z0 + (z1 - z0) * t]); } return out; };
  const line = (x, z0, z1) => { const out = [], n = Math.ceil(Math.abs(z1 - z0) / 2); for (let i = 0; i <= n; i++) out.push([x, z0 + (z1 - z0) * i / n]); return out; };
  const join = (...parts) => parts.reduce((all, p) => all.concat(all.length ? p.slice(1) : p), []);
  return [
    { id: 'train1', name: '鉄路の争奪', wall: 0x8f8a80, half: 350, wide: 150, nav: [4, 3], fieldMap: 'trainline', rivers: river,
      path: () => straight || (straight = TK.trainPath.snake(245)),
      walls: [[-0.62, -0.06, -0.42, -0.06], [-0.34, -0.17, -0.2, -0.17], [-0.85, -0.18, -0.66, -0.18], [-0.5, -0.66, -0.3, -0.66], [-0.14, -0.7, -0.14, -0.64], [0.4, -0.66, 0.62, -0.66]] },
    { id: 'train2', name: 'S字の大回り', wall: 0x8f8a80, half: 350, wide: 150, nav: [4, 3], fieldMap: 'trainsweep', rivers: null,
      gates: [120, 285, 435],
      // 中央から味方の列車が進む側: 横へ出る → 右へ曲がって前へ → 反対側へ戻る → また前へ
      path: () => sweep || (sweep = TK.trainPath.legs([[60], [20 * Math.PI, -Math.PI / 2], [60], [20 * Math.PI, -Math.PI / 2], [95], [20 * Math.PI, Math.PI / 2], [65]], Math.PI / 2)),
      walls: [[-0.95, -0.06, -0.72, -0.06], [0.3, -0.2, 0.3, -0.12], [-0.4, -0.22, -0.15, -0.22], [-0.86, -0.4, -0.66, -0.4], [0.05, -0.6, 0.3, -0.6], [-0.2, -0.66, -0.2, -0.6]] },
    // 雪原: 左右へ大きく折り返す長い線路
    { id: 'train3', name: '峠の大蛇行', land: 'snow', wall: 0x8a8e94, half: 350, wide: 150, nav: [4, 3], fieldMap: 'trainpass', rivers: null,
      gates: [150, 330, 500],
      path: () => snowy || (snowy = TK.trainPath.legs([[60], [45 * Math.PI, -Math.PI], [130], [45 * Math.PI, Math.PI], [70], [20 * Math.PI, -Math.PI / 2], [25]], Math.PI / 2)),
      walls: [[-0.6, -0.17, -0.36, -0.17], [0.55, -0.4, 0.55, -0.3], [-0.2, -0.64, 0.2, -0.64], [0.86, -0.06, 0.86, -0.01]] },
    // 砂漠: 片側2回の折り返し（スイッチバック）。列車は後ろへ下がって進路を変える
    { id: 'train4', name: '折り返しの峠', land: 'desert', wall: 0xa8906a, half: 350, wide: 150, nav: [4, 3], fieldMap: 'trainswitch',
      rivers: { half: 12, depth: 3, at: [-196, 196], bridges: [-110, -55, 55, 110], bw: 10 },
      gates: [235, 325, 600],
      path: () => zig || (zig = TK.trainPath.switchback([
        join(line(-55, -155, -75), ease(-55, -75, 55, 75), line(55, 75, 155)),
        join(line(55, 155, 135), ease(55, 135, -55, -15), line(-55, -15, -40)),
        line(-55, -40, 245)
      ])),
      walls: [[-0.95, -0.1, -0.7, -0.1], [0.75, -0.3, 0.75, -0.2], [-0.15, -0.46, 0.15, -0.46], [0.6, -0.66, 0.85, -0.66], [-0.85, -0.66, -0.6, -0.66]] },
    // 森: 弓なりの線路。木が深くて遠くは見通せず、開けているのは線路沿いだけ
    { id: 'train5', name: '樹海の抜け道', land: 'forest', wall: 0x77705c, half: 350, wide: 150, nav: [4, 3], rivers: null,
      gates: [60, 130, 210],
      path: () => woods || (woods = TK.trainPath.legs([[40], [60, -0.6], [60], [60, 0.6], [40]], 0.5)),
      walls: [[-0.9, -0.16, -0.66, -0.16], [0.62, -0.3, 0.86, -0.3], [-0.85, -0.62, -0.62, -0.62]] },
    // 湿地: 線路は沼の間を通る。沼の中は遅いので、戦車の通り道が限られる（bogs: [x, z, 半径, 深さ]。点対称）
    { id: 'train6', name: '沼の堤', land: 'marsh', wall: 0x80806a, half: 350, wide: 150, nav: [4, 3], rivers: null,
      gates: [60, 120, 190], bogs: [[-100, 140, 40, 3], [65, 75, 42, 3], [80, 220, 40, 3]],
      path: () => swamp || (swamp = TK.trainPath.legs([[50], [25, -0.5], [60], [25, 0.5], [50], [25, 0.5], [30]], 0)),
      walls: [[-0.9, -0.1, -0.72, -0.1], [-0.2, -0.66, -0.2, -0.6], [0.55, -0.46, 0.85, -0.46]] },
    // 市街地: 短くてまっすぐな駅前の通り。交差する道から横撃ちできる
    { id: 'train7', name: '駅前大通り', land: 'city', wall: 0x8f8a80, half: 350, wide: 150, nav: [4, 3], fieldMap: 'trainavenue', rivers: null,
      gates: [60, 125, 180],
      path: () => avenue || (avenue = TK.trainPath.legs([[242]], 0)),
      walls: [] }
  ];
})();

(function () {
  TK.fieldMaps = TK.fieldMaps || {};
  // 街区を片側に作って、点対称に反対側へ写す
  function town(rnd, xs, zs) {
    const side = [], parks = [], obstacles = [], walks = [];
    for (const [x0, x1] of xs) for (const [z0, z1] of zs) {
      walks.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, hx: (x1 - x0) / 2, hz: (z1 - z0) / 2 });
      TK.city.block(rnd, x0 + 3, x1 - 3, z0 + 3, z1 - 3, side, parks);
    }
    for (const o of side) obstacles.push(o, Object.assign({}, o, { x: -o.x, z: -o.z }));
    for (const w of walks.slice()) walks.push({ x: -w.x, z: -w.z, hx: w.hx, hz: w.hz });
    return { obstacles, roads: [], walks, parks: [] };
  }
  // 鉄路の争奪の市街地（|z| 70〜180）
  TK.fieldMaps.trainline = rnd => {
    const t = town(rnd, [[-146, -104], [-94, -52], [-42, -14], [14, 42], [52, 94], [104, 146]], [[-180, -132], [-116, -74]]);
    for (const z of [-124, 124]) t.roads.push({ x: 0, z, hx: 148, hz: 8, dir: 'x' });
    for (const x of [-99, -47, 47, 99]) for (const z of [-127, 127]) t.roads.push({ x, z, hx: 5, hz: 53, dir: 'z' });
    return t;
  };
  // S字の大回りの町（南は x が＋の側、北はその点対称）。線路にかかる建物は建てない
  TK.fieldMaps.trainsweep = rnd => {
    const t = town(rnd, [[14, 52], [62, 104], [114, 146]], [[-200, -162], [-148, -110]]);
    const path = TK.TRAIN_MAPS.find(m => m.id === 'train2').path();
    t.obstacles = t.obstacles.filter(o => TK.trainPath.near(path, o.x, o.z) > 7 + Math.max(o.hx || o.r || 0, o.hz || o.r || 0));
    for (const s of [1, -1]) {
      t.roads.push({ x: s * 80, z: s * -155, hx: 68, hz: 7, dir: 'x' });
      for (const x of [57, 109]) t.roads.push({ x: s * x, z: s * -155, hx: 5, hz: 48, dir: 'z' });
    }
    return t;
  };
  // 線路にかかる建物は建てない
  const clear = (t, id) => { const path = TK.TRAIN_MAPS.find(m => m.id === id).path(); t.obstacles = t.obstacles.filter(o => TK.trainPath.near(path, o.x, o.z) > 7 + Math.max(o.hx || o.r || 0, o.hz || o.r || 0)); return t; };
  TK.fieldMaps.trainpass = rnd => clear(town(rnd, [[-30, 20], [30, 80], [110, 146]], [[-160, -124], [-66, -26]]), 'train3');
  TK.fieldMaps.trainswitch = rnd => clear(town(rnd, [[-146, -104], [-36, -8], [12, 38], [84, 130]], [[-170, -130], [-100, -60]]), 'train4');
  // 駅前大通り: 通りの両側のビル街。横道が交差する
  TK.fieldMaps.trainavenue = rnd => {
    const t = clear(town(rnd, [[-120, -86], [-70, -40], [-34, -10], [10, 34], [40, 70], [86, 120]], [[-74, -22], [-158, -102], [-236, -188]]), 'train7');
    for (const z of [-180, -88, 0, 88, 180]) t.roads.push({ x: 0, z, hx: 148, hz: 7, dir: 'x' });
    return t;
  };
  const LANDS = {
    forest: { sky: 0x93aec4, fog: [90, 420], sun: 0xf6efd8, low: 0x3f5a2a, high: 0x6b7340, rock: 0x6f6c60, trees: 800, leaf: 0x2f4a22, leaf2: 0x46612c, ground: 'forest', grass: 900, dense: 1 },
    marsh: { lift: 0.6, sky: 0xa3b2b8, fog: [120, 520], sun: 0xeee8d8, low: 0x56623a, high: 0x7c7c4c, rock: 0x6d6a5c, trees: 40, leaf: 0x4b5a30, ground: 'mud', grass: 900, reeds: 900, dead: 1, soft: 1 },
    city: { sky: 0xa4adb3, fog: [140, 600], sun: 0xe8e0d4, low: 0x58554d, high: 0x69655b, rock: 0x77736b, trees: 12, leaf: 0x4b5a30, ground: 'dirt', grass: 100 },
    snow: { sky: 0xbfcbd6, fog: [200, 760], sun: 0xe8eefc, low: 0xcfd6de, high: 0xf2f5f8, rock: 0x6f737a, leaf: 0x34493c, ground: 'snow', snowy: 1, grass: 0 },
    desert: { sky: 0xd9c9a4, fog: [240, 900], sun: 0xffe9bc, low: 0xb39460, high: 0xd6bb82, rock: 0x93764f, trees: 0, leaf: 0, ground: 'sand', grass: 0, track: 0x6e5a3c }
  };
  for (const m of TK.TRAIN_MAPS) {
    TK.STAGES[m.id] = Object.assign({}, TK.STAGES.zone1, { name: m.name, hidden: 1, rocks: 0, trees: 24, amp: 0.6, paths: 0, hills: null, fieldMap: m.fieldMap, river: m.rivers, bogs: m.bogs, trainMap: m }, LANDS[m.land]);
  }
})();
