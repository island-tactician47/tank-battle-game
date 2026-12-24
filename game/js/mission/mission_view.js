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
  // 要塞の壁: コンクリートの区切りと、上の胸壁
  function walls(list) {
    const W = TK.world, mat = new THREE.MeshStandardMaterial({ color: lin(0x8d8a7e), roughness: 1 }), cap = new THREE.MeshStandardMaterial({ color: lin(0x6f6c62), roughness: 1 });
    for (const o of list) {
      const body = new THREE.Mesh(new THREE.BoxGeometry(o.hx * 2 - 0.15, o.h, o.hz * 2), mat); body.position.set(o.x, o.y + o.h / 2, o.z);
      body.castShadow = body.receiveShadow = true; group.add(body);
      for (let x = -o.hx + 1.2; x < o.hx; x += 3.2) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.9, o.hz * 2 - 1), cap); m.position.set(o.x + x, o.y + o.h + 0.45, o.z); m.castShadow = true; group.add(m);
      }
    }
  }
  // 艦砲塔の砲台: 車両の形を隠して、大和の主砲塔を小さくしたものと、コンクリートの台座を付ける
  let navalShip = null;
  function naval(v) {
    v.wreck = mat => { v.wrecked = mat; for (const m of v.extra) m.material = mat; };
    for (const m of v.meshes) m.visible = false;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 4.0, 1.8, 20), new THREE.MeshStandardMaterial({ color: lin(0x8d8a7e), roughness: 1 }));
    base.position.y = 0.9; base.userData.mat = base.material; v.base = base; base.castShadow = base.receiveShadow = true; v.root.add(base);
    const holder = new THREE.Group(); holder.position.y = 0.55; v.turret.add(holder);
    v.extra = [base];                                       // 撃破で焼けた色にする物と、後始末する物
    const sv = navalShip || (navalShip = TK.ship.create(TK.YAMATO));   // 大和の形は1回だけ読んで使い回す
    let shown = '', tries = 0;
    const put = () => {
      if (sv.quality !== shown && sv.turrets[0]) {
        shown = sv.quality;
        const n = sv.turrets[0].clone(); n.position.set(0, 0, 0); n.rotation.set(0, -Math.PI / 2, 0);
        holder.clear(); holder.add(n); holder.scale.setScalar(0.38);
        v.extra = [base]; n.traverse(o => { if (o.isMesh) v.extra.push(o); });
        if (v.wrecked) v.wreck(v.wrecked);
      }
      if (shown !== 'full' && ++tries < 120 && (holder.parent && v.root.parent || tries < 4)) setTimeout(put, 500);
    };
    put();
  }
  function attach(sc, m) {
    detach(); scene = sc; M = m; flags = [];
    group = new THREE.Group(); scene.add(group);
    if (M.kind === 'defend') ring(M.zone.x, M.zone.z, M.zone.r, 0xe8b53a);
    if (M.kind === 'recon') { for (const p of M.points) { ring(p.x, p.z, p.r, 0x49b6ff); flags.push(flag(p.x, p.z, 0x49b6ff)); } }
    if (M.kind === 'capture') for (const p of M.points) { ring(p.x, p.z, p.r, 0xe8b53a); flags.push(flag(p.x, p.z, 0xe8b53a)); }
    if (M.walls) walls(M.walls);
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
  return { naval, attach, update, detach };
})();
