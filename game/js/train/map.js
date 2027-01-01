// 戦車戦 - 装甲列車戦の戦場。どれも中央で点対称。線路の形は path.js、線路の上と脇には建物も壁も置かない
//  鉄路の争奪: 中央から両端へ、開けた平地 → 市街地 → 鉄橋 → 本拠地。線路はほぼまっすぐ南北
//  S字の大回り: 列車は戦場を横向きに始まり、S字を描いて相手の陣地へ回り込む。線路は約2倍で、列車も速い
window.TK = window.TK || {};

TK.TRAIN_MAPS = (function () {
  // 橋は線路の鉄橋（x=0）と、戦車用の x=±90
  const river = { half: 12, depth: 3, at: [-196, 196], bridges: [-90, 0, 90], bw: 10 };
  let straight = null, sweep = null;
  return [
    { id: 'train1', name: '鉄路の争奪', wall: 0x8f8a80, half: 350, wide: 150, nav: [4, 3], fieldMap: 'trainline', rivers: river,
      path: () => straight || (straight = TK.trainPath.snake(245)),
      walls: [[-0.62, -0.06, -0.42, -0.06], [-0.34, -0.17, -0.2, -0.17], [-0.85, -0.18, -0.66, -0.18], [-0.5, -0.66, -0.3, -0.66], [-0.14, -0.7, -0.14, -0.64], [0.4, -0.66, 0.62, -0.66]] },
    { id: 'train2', name: 'S字の大回り', wall: 0x8f8a80, half: 350, wide: 150, nav: [4, 3], fieldMap: 'trainsweep', rivers: null,
      gates: [120, 285, 435],
      // 中央から味方の列車が進む側: 横へ出る → 右へ曲がって前へ → 反対側へ戻る → また前へ
      path: () => sweep || (sweep = TK.trainPath.legs([[60], [20 * Math.PI, -Math.PI / 2], [60], [20 * Math.PI, -Math.PI / 2], [95], [20 * Math.PI, Math.PI / 2], [90]], Math.PI / 2)),
      walls: [[-0.95, -0.06, -0.72, -0.06], [0.3, -0.2, 0.3, -0.12], [-0.4, -0.22, -0.15, -0.22], [-0.86, -0.4, -0.66, -0.4], [0.05, -0.6, 0.3, -0.6], [-0.2, -0.66, -0.2, -0.6]] }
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
    const path = TK.TRAIN_MAPS[1].path();
    t.obstacles = t.obstacles.filter(o => TK.trainPath.near(path, o.x, o.z) > 7 + Math.max(o.hx || o.r || 0, o.hz || o.r || 0));
    for (const s of [1, -1]) {
      t.roads.push({ x: s * 80, z: s * -155, hx: 68, hz: 7, dir: 'x' });
      for (const x of [57, 109]) t.roads.push({ x: s * x, z: s * -155, hx: 5, hz: 48, dir: 'z' });
    }
    return t;
  };
  for (const m of TK.TRAIN_MAPS) {
    TK.STAGES[m.id] = Object.assign({}, TK.STAGES.zone1, { name: m.name, hidden: 1, rocks: 0, trees: 24, amp: 0.6, paths: 0, hills: null, fieldMap: m.fieldMap, river: m.rivers, trainMap: m });
  }
})();
