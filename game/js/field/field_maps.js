// 戦車戦 - 防衛線と侵攻戦の市街の地図（戦場の設定の fieldMap で選ぶ。world.js が形を作り、表示は city.js の build）
//  守り・攻めの決まり（防衛線の位置・門・司令部）は変えず、その間に建物の街区を置く。通り（門の前後）と壁・砲台・司令部のまわりは空ける
window.TK = window.TK || {};

TK.fieldMaps = (function () {
  const COLORS = { office: [0xa6a5a0, 0x989ca0, 0xaaa496], flat: [0xb6aea0, 0xaaa49a, 0xa29c92], brick: [0xd8d2cc, 0xc6beb6] };
  // x0〜x1・z0〜z1 の街区に、路地（8m）をはさんで建物を並べる
  function blocks(rnd, x0, x1, z0, z1, obstacles, walks) {
    if (x1 - x0 < 10 || z1 - z0 < 14) return;
    walks.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, hx: (x1 - x0) / 2, hz: (z1 - z0) / 2 });
    const n = Math.max(1, Math.floor((z1 - z0 + 8) / 32)), d = (z1 - z0 - 8 * (n - 1)) / n;
    for (let k = 0; k < n; k++) {
      const cx = (x0 + x1) / 2, cz = z0 + d / 2 + k * (d + 8), hx = (x1 - x0) / 2 - 3, hz = d / 2 - 2;
      const kind = ['office', 'flat', 'brick'][Math.floor(rnd() * 3)], ruin = rnd() < 0.3, floors = ruin ? 1 + Math.floor(rnd() * 2) : 2 + Math.floor(rnd() * 2);
      obstacles.push({ kind: 'house', style: kind, ruin, x: cx, z: cz, hx, hz, h: floors * 3.2 + 0.6, c: COLORS[kind][Math.floor(rnd() * COLORS[kind].length)] });
    }
  }
  const road = (roads, x, z, hx, hz, dir) => roads.push({ x, z, hx, hz, dir });

  // 防衛線の籠城: 通りは x = 0・±90・±150（門の並び）
  function hold_city(rnd) {
    const obstacles = [], roads = [], walks = [];
    for (const x of [-150, -90, 0, 90, 150]) road(roads, x, 0, x ? 9 : 11, 320, 'z');
    for (const [a, b] of [[-226, -166], [-134, -106], [-72, -34], [34, 72], [106, 134], [166, 226]])
      for (const [z0, z1] of [[6, 56], [-166, -80]]) blocks(rnd, a, b, z0, z1, obstacles, walks);
    // 北側は敵が出る所（x = 0・±150 の前後 ±30）を空ける
    for (const [a, b] of [[-226, -186], [-72, -34], [34, 72], [186, 226]]) blocks(rnd, a, b, 122, 262, obstacles, walks);
    return { obstacles, roads, parks: [], walks };
  }
  // 侵攻戦の市街: 壁は z = -290・-105・60・250、司令部は z = -185・-15・170・345。通りは x = 0・±55（門）
  function assault_city(rnd) {
    const obstacles = [], roads = [], walks = [];
    for (const x of [-55, 0, 55]) road(roads, x, 0, x ? 10 : 8, 386, 'z');
    const walls = [-290, -105, 60, 250, 396], hq = [-185, -15, 170, 345];
    for (let k = 0; k < 4; k++) for (const s of [-1, 1]) {
      const side = (a, b, z0, z1) => blocks(rnd, s > 0 ? a : -b, s > 0 ? b : -a, z0, z1, obstacles, walks);
      side(73, 106, walls[k] + 24, walls[k + 1] - 24);
      side(14, 34, walls[k] + 18, hq[k] - 46);      // 司令部のすぐ手前は空ける
      side(12, 41, hq[k] + 24, walls[k + 1] - 24);
    }
    return { obstacles, roads, parks: [], walks };
  }
  return { hold_city, assault_city };
})();
