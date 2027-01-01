// 戦車戦 - 装甲列車戦の戦場。中央から両端へ、開けた平地 → 市街地 → 鉄橋 → 本拠地。南北は点対称
//  線路は x=0。線路の両脇（|x|<14）は建物も壁も置かない
window.TK = window.TK || {};

TK.TRAIN_MAPS = [
  { id: 'train1', name: '鉄路の争奪', wall: 0x8f8a80, half: 350, wide: 150, nav: [4, 3],
    walls: [[-0.62, -0.06, -0.42, -0.06], [-0.34, -0.17, -0.2, -0.17], [-0.85, -0.18, -0.66, -0.18], [-0.5, -0.66, -0.3, -0.66], [-0.14, -0.7, -0.14, -0.64], [0.4, -0.66, 0.62, -0.66]] }
];

(function () {
  // 市街地の区間（|z| 70〜180）。南を作って、点対称に北へ写す
  TK.fieldMaps = TK.fieldMaps || {};
  TK.fieldMaps.trainline = rnd => {
    const south = [], parks = [], obstacles = [], roads = [], walks = [];
    const xs = [[-146, -104], [-94, -52], [-42, -14], [14, 42], [52, 94], [104, 146]], zs = [[-180, -132], [-116, -74]];
    for (const [x0, x1] of xs) for (const [z0, z1] of zs) {
      walks.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, hx: (x1 - x0) / 2, hz: (z1 - z0) / 2 });
      TK.city.block(rnd, x0 + 3, x1 - 3, z0 + 3, z1 - 3, south, parks);
    }
    for (const o of south) obstacles.push(o, Object.assign({}, o, { x: -o.x, z: -o.z }));
    for (const w of walks.slice()) walks.push({ x: -w.x, z: -w.z, hx: w.hx, hz: w.hz });
    for (const z of [-124, 124]) roads.push({ x: 0, z, hx: 148, hz: 8, dir: 'x' });
    for (const x of [-99, -47, 47, 99]) for (const z of [-127, 127]) roads.push({ x, z, hx: 5, hz: 53, dir: 'z' });
    return { obstacles, roads, walks, parks: [] };
  };
  // 川は南北に1本ずつ。橋は線路の鉄橋（x=0）と、戦車用の x=±90
  const river = { half: 12, depth: 3, at: [-196, 196], bridges: [-90, 0, 90], bw: 10 };
  for (const m of TK.TRAIN_MAPS) {
    m.rivers = river;
    TK.STAGES[m.id] = Object.assign({}, TK.STAGES.zone1, { name: m.name, hidden: 1, rocks: 0, trees: 24, amp: 0.6, paths: 0, hills: null, fieldMap: 'trainline', river });
  }
})();
