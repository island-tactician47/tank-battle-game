// 戦車戦 - 任務の表示（拠点・偵察の旗・味方陣地の円・車列の道しるべ）
window.TK = window.TK || {};

TK.missionView = (function () {
  let group = null, scene = null, M = null, flags = [];
  const lin = h => new THREE.Color(h).convertSRGBToLinear();
  // 丘でも見えるように、円の頂点を1つずつ地面の高さに合わせる
  function drape(geo, x, z, lift) {
    const W = TK.world, p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, W.height(x + p.getX(i), z + p.getZ(i)) + lift);
    return geo;
  }
  function ring(x, z, r, color) {
    const mat = o => new THREE.MeshBasicMaterial({ color: lin(color), transparent: true, opacity: o, depthWrite: false, fog: false });
    const g = new THREE.Mesh(drape(new THREE.RingGeometry(r - 0.8, r, 96).rotateX(-Math.PI / 2), x, z, 0.35), mat(0.75));
    g.position.set(x, 0, z); g.renderOrder = 3; group.add(g);
    // 内側の塗りは、半径方向にも分けて地面に沿わせる
    const fill = new THREE.Mesh(drape(new THREE.RingGeometry(0.01, r - 0.8, 64, 12).rotateX(-Math.PI / 2), x, z, 0.3), mat(0.12));
    fill.position.set(x, 0, z); group.add(fill);
    return g;
  }
  function flag(x, z, color) {
    const W = TK.world, y = W.height(x, z);
    const g = new THREE.Group(); g.position.set(x, y, z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 6, 6).translate(0, 3, 0), new THREE.MeshStandardMaterial({ color: lin(0xdddddd) }));
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.1).translate(0.9, 5.3, 0), new THREE.MeshBasicMaterial({ color: lin(color), side: THREE.DoubleSide }));
    g.add(pole, cloth); g.userData.cloth = cloth; group.add(g);
    return g;
  }
  function attach(sc, m) {
    detach(); scene = sc; M = m; flags = [];
    group = new THREE.Group(); scene.add(group);
    if (M.kind === 'defend') ring(M.zone.x, M.zone.z, M.zone.r, 0xe8b53a);
    if (M.kind === 'recon') { for (const p of M.points) { ring(p.x, p.z, p.r, 0x49b6ff); flags.push(flag(p.x, p.z, 0x49b6ff)); } }
    if (M.kind === 'capture') for (const p of M.points) { ring(p.x, p.z, p.r, 0xe8b53a); flags.push(flag(p.x, p.z, 0xe8b53a)); }
    if (M.kind === 'withdraw') ring(M.exit.x, M.exit.z, M.exit.r, 0x6fe35a);
    if (M.kind === 'escort') {
      ring(TK.world.pathX(178), 178, 16, 0x6fe35a);                            // 到着地点
      for (let z = -100; z < 170; z += 30) flag(TK.world.pathX(z) + 7, z, 0xe8b53a).scale.setScalar(0.45);   // 道しるべ
    }
  }
  // 回復アイテム: 緑の箱に白い十字。遠くからも見えるように光の柱を立てる
  const items = new Map();
  function itemMesh(it) {
    const g = new THREE.Group(); g.position.set(it.x, TK.world.height(it.x, it.z), it.z);
    const mat = (c, o) => new THREE.MeshBasicMaterial({ color: lin(c), transparent: o < 1, opacity: o, depthWrite: o === 1, fog: false });
    const body = new THREE.Group(); body.position.y = 4.5;
    body.add(new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.8, 1.8), mat(0x2fae4a, 1)), new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.4, 1.9), mat(0xffffff, 1)), new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.3, 1.9), mat(0xffffff, 1)));
    g.add(body, new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 40, 10, 1, true).translate(0, 20, 0), mat(0x6fff8a, 0.28)));
    g.userData.body = body; group.add(g);
    return g;
  }
  function drop(g) { group.remove(g); g.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); }
  function update() {
    if (!M || !group) return;
    if (M.items) {                                             // 掃討と40面
      for (const it of M.items) { let g = items.get(it); if (!g) items.set(it, g = itemMesh(it)); g.userData.body.rotation.y = performance.now() / 600; g.position.set(it.x, TK.world.height(it.x, it.z), it.z); }
      for (const [it, g] of items) if (!M.items.includes(it)) { drop(g); items.delete(it); }
    }
    if (M.kind === 'recon' || M.kind === 'capture') M.points.forEach((p, i) => { if (p.done && flags[i]) flags[i].userData.cloth.material.color.copy(lin(0x6fe35a)); });
  }
  function detach() {
    if (group && scene) { scene.remove(group); group.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); }
    group = null; M = null; flags = []; items.clear();
  }
  return { attach, update, detach };
})();
