// 戦車戦 - 決まった形の戦場（軍事基地・港・大橋・塹壕戦）。stages.js の plan で選ぶ
//  layout は形だけ（通信の相手も同じになるように、当たり判定のある物は rnd だけで置く）、build は表示
//  当たり判定は軸にそろった箱だけ。obstacles: 当たる物、roads: 舗装（戦車が速い）、streets: そのうち市街の道として描く分（交差点と街灯が付く）
window.TK = window.TK || {};

TK.sites = (function () {
  const box = (kind, x, z, hx, hz, h, more) => Object.assign({ kind, x, z, hx, hz, h }, more);
  // 点対称（両軍が同じ条件）と、南北の線対称（海が片側の港）
  const turn = (list, o) => list.push(o, Object.assign({}, o, { x: -o.x, z: -o.z }));
  const flip = (list, o) => list.push(o, Object.assign({}, o, { z: -o.z }));
  const road = (x, z, hx, hz, dir, more) => Object.assign({ x, z, hx, hz, dir }, more);
  const done = (obstacles, roads, extra) => Object.assign({ obstacles, roads, streets: roads.filter(r => !r.paint), parks: [], walks: [], flats: [], props: [] }, extra);
  // 模様を実寸で貼る: 面の向きで、位置から uv を作り直す。tile は模様1枚の大きさ（m）
  function worldUV(g, tile) {
    const p = g.attributes.position, t = g.attributes.uv;
    //  貼る向きは三角形ごとに決める（頂点の法線で決めると、丸い面で向きが混ざって模様が流れる）
    for (let i = 0; i < p.count; i += 3) {
      const ux = p.getX(i + 1) - p.getX(i), uy = p.getY(i + 1) - p.getY(i), uz = p.getZ(i + 1) - p.getZ(i);
      const vx = p.getX(i + 2) - p.getX(i), vy = p.getY(i + 2) - p.getY(i), vz = p.getZ(i + 2) - p.getZ(i);
      const nx = Math.abs(uy * vz - uz * vy), ny = Math.abs(uz * vx - ux * vz), nz = Math.abs(ux * vy - uy * vx);
      const top = ny > 0.7 * Math.hypot(nx, ny, nz);
      for (let k = i; k < i + 3; k++) {
        const x = p.getX(k), y = p.getY(k), z = p.getZ(k);
        if (top) t.setXY(k, x / tile, z / tile);
        else if (nx > nz) t.setXY(k, z / tile, y / tile);
        else t.setXY(k, x / tile, y / tile);
      }
    }
    return g;
  }
  //  素材: [模様, 1枚の大きさm, 色の持ち上げ（模様の暗さを打ち消す）]
  const SOLID = { conc: ['concrete', 4, 1], metal: ['metal', 3.2, 1.12], paint: ['paint', 2.4, 1.1], sack: ['sack', 1.3, 1.15], wood: ['wood', 2.4, 1.1] };
  const PAVE = { asphalt: ['asphalt', 9, 1.22], slab: ['slab', 14, 1.18], dirt: ['dirt', 9, 1.2], wood: ['wood', 2.4, 1.12] };
  const MADE = { hangar: 'metal', container: 'metal', fuel: 'paint', crane: 'paint', pylon: 'paint', tower: 'wood', berm: 'sack', hesco: 'sack' };      // 当たる物の種類ごとの素材（ほかはコンクリート）
  const BOX = [0x8c4a34, 0x3f5c72, 0x55704a, 0xa9893a, 0x77736c, 0x8c6a4a];      // コンテナの色

  // ---- 軍事基地: 中央の滑走路（長く撃てる）と、その両脇の格納庫・兵舎・燃料タンク・防壁
  const base = {
    layout(rnd) {
      const out = [], roads = [road(0, 0, 17, 196, 'z', { paint: 'runway' })];
      for (const z of [-80, 80]) roads.push(road(0, z, 196, 6, 'x'));
      for (const x of [-90, 90]) roads.push(road(x, 0, 6, 196, 'z'));
      for (const s of [-1, 1]) {                                  // 西と東（点対称で置くので、南半分だけ考える）
        const wob = () => (rnd() - 0.5) * 6, col = () => BOX[Math.floor(rnd() * BOX.length)];
        turn(out, box('hangar', s * 58 + wob(), -38 + wob(), 18, 13, 9));
        turn(out, box('jet', s * 29, -62 + wob(), 5.5, 7.5, 3, { model: s < 0 ? 'f35b' : 'rafale' }));
        turn(out, box('jet', s * 31, -124, 5.5, 8.5, 3, { model: 'fa18e' }));
        turn(out, box('heli', s * 74, -64 + wob(), 2.2, 8, 3.6));
        turn(out, box('hesco', s * 30, -18 + wob(), 1.4, 8, 2.3));
        turn(out, box('hesco', s * 62 + wob(), -8, 9, 1.4, 2.3));
        for (let k = 0; k < 2; k++) turn(out, box('house', s * (118 + k * 34), -52 + wob(), 11, 7, 7, { style: 'flat', c: 0xa29c8a }));
        turn(out, box('house', s * 150 + wob(), -108, 14, 9, 7, { style: 'flat', c: 0x9a9684 }));
        for (let k = 0; k < 3; k++) turn(out, box('fuel', s * (112 + k * 15), -22 + wob(), 4.2, 4.2, 6.5));
        for (let k = 0; k < 4; k++) turn(out, box('container', s * (48 + k * 9) + wob(), -108 + wob() * 2, 3.2, 1.4, rnd() < 0.3 ? 5.2 : 2.6, { c: col() }));
        turn(out, box('tower', s * 100, -118, 2, 2, 11));
        turn(out, box('hesco', s * 160 + wob(), -8, 10, 1.4, 2.3));
      }
      // 滑走路の真ん中にも遮蔽（出撃してすぐ正面から撃たれない。中央の4mは車列が通る）
      turn(out, box('hesco', 9, -96, 7, 1.4, 2.3)); turn(out, box('hesco', -9, -40, 7, 1.4, 2.3));
      return done(out, roads);
    }
  };

  // 停泊する船の大きさ [幅, 長さ, 形を縮める割合]（形の実寸。タンカーの形は長さ337mと大きいので縮める）
  const FLEET = { liberty: [17.2, 139, 1], tanker: [25, 141, 0.42] };
  const moored = (model, x, z) => box('ship', x, z, FLEET[model][0] / 2, FLEET[model][1] / 2 - 5, 7, { model, scale: FLEET[model][2] });

  // ---- 港: 東が海。岸壁のクレーン、コンテナの迷路、西の倉庫
  const SHORE = 112;
  const port = {
    layout(rnd) {
      const out = [], roads = [road(0, 0, 9, 196, 'z'), road(-84, 0, 6, 196, 'z'), road(98, 0, 11, 196, 'z', { paint: 'apron' })];
      for (const z of [-92, -30, 30, 92]) roads.push(road(-42, z, 151, 6, 'x'));
      const col = () => BOX[Math.floor(rnd() * BOX.length)];
      // コンテナ置き場: 列の間（8m）は戦車が通れる。南半分を決めて北へ写す
      for (const x0 of [-66, -48, -30, 22, 40, 58, 74]) for (const z of [-75, -55, -13]) {
        if (rnd() < 0.22) continue;
        flip(out, box('container', x0, z, 3.1, 7, rnd() < 0.45 ? 5.2 : 2.6, { c: col() }));
      }
      for (const x of [-158, -116]) for (const z of [-61, -10]) flip(out, box('house', x, z, 15, z === -10 ? 8 : 19, 9 + Math.floor(rnd() * 3), { style: 'brick', c: 0xc6beb6 }));
      for (const x of [-150, 50]) flip(out, box('container', x, -112, 8, 1.4, 2.6, { c: col() }));
      // ガントリークレーン3基（脚は4本ずつ。lead の脚から上の構造をまとめて描く）
      for (const cz of [-62, 0, 62]) for (const x of [89, 109]) for (const dz of [-7, 7]) out.push(box('crane', x, cz + dz, 1.2, 1.2, 30, { lead: x < 100 && dz < 0 }));
      // 艦隊戦の輸送船（models/ships/）。岸から18m以上沖に、互いに重ならないように（x は船の中心）
      for (const [model, x, z] of [['liberty', 140, -84], ['tanker', 146, 82]]) out.push(moored(model, x, z));
      flip(out, box('container', 6, -104, 4.5, 1.4, 2.6, { c: BOX[1] })); flip(out, box('container', -6, -46, 4.5, 1.4, 5.2, { c: BOX[0] }));      // 通りの遮蔽
      return done(out, roads, { shore: SHORE });
    }
  };

  // 大橋の両脇の小橋（幅14m）の欄干
  const smallBridges = (out, x) => { for (const s of [-1, 1]) for (const e of [-1, 1]) out.push(box('rail2', s * x + e * 6.8, 0, 0.3, 30, 0.8)); };

  // ---- 大橋: 中央を東西に流れる川。真ん中の大橋と、両端の浅瀬（遅い）だけが渡れる
  const bridge = {
    layout(rnd) {
      const out = [], roads = [road(0, 0, 13, 196, 'z'), road(-140, 0, 6, 196, 'z', { paint: 'dirt' }), road(140, 0, 6, 196, 'z', { paint: 'dirt' })];
      for (const z of [-62, 62]) roads.push(road(0, z, 140, 5, 'x'));
      for (const s of [-1, 1]) {
        const wob = () => (rnd() - 0.5) * 7;
        turn(out, box('pylon', s * 17, -24, 2, 2, 30));
        turn(out, box('house', s * (36 + rnd() * 4), -84 + wob(), 9, 8, 6 + Math.floor(rnd() * 6), { style: 'brick', c: 0xd0c8c0 }));
        turn(out, box('house', s * (68 + rnd() * 4), -46 + wob(), 8, 7, 6 + Math.floor(rnd() * 4), { style: 'flat', c: 0xaaa49a }));
        turn(out, box('hesco', s * (27 + rnd() * 3), -42, 6, 1.4, 2.3));
        turn(out, box('hesco', s * 98 + wob(), -44 + wob(), 7, 1.4, 2.3));
        turn(out, box('shack', s * 108 + wob(), -88 + wob(), 4, 3.5, 3.8, { soft: 1, hp: 2, c: 0xb8ae9e }));
        turn(out, box('rubble', s * 124 + wob(), -50, 3.5, 3, 2));
        turn(out, box('house', s * 172, -70 + wob(), 9, 11, 7, { style: 'brick', c: 0xc6beb6 }));
      }
      turn(out, box('hesco', 8, -104, 6, 1.4, 2.3)); turn(out, box('hesco', -20, -54, 5, 1.4, 2.3));      // 道の真ん中と脇の遮蔽（脇の方は道に置くと裏で車両が詰まる）
      turn(out, box('barricade', -7, -8, 3.6, 1.1, 2));        // 橋の上の遮蔽
      for (const s of [-1, 1]) out.push(box('rail', s * 16.6, 0, 0.3, 30, 1));
      smallBridges(out, 140);
      return done(out, roads);
    }
  };

  // ---- 塹壕戦: 土のうの壁が3列ずつ。車体を隠して撃ち合う（席の使い方は enemy/trench.js）
  const ROWS = [-86, -52, -20];
  const trench = {
    layout(rnd) {
      const out = [];
      ROWS.forEach((z, r) => {
        for (let k = 0; k < 6; k++) for (const s of [-1, 1]) {
          if (rnd() < 0.12) continue;
          const x = s * (19 + k * 30 + (r % 2) * 8 + rnd() * 4), w = 6 + rnd() * 3;
          if (Math.abs(x) + w > 192) continue;
          turn(out, box('berm', x, z + (rnd() - 0.5) * 6, w, 0.9, 1.7));
        }
      });
      for (let k = 0; k < 7; k++) turn(out, box('rubble', (rnd() - 0.5) * 320, -6 - rnd() * 100, 2.4, 2.2, 1.6));
      return done(out, [], { rows: ROWS });
    }
  };

  // ------------------------------------------------ 表示
  // 艦隊戦の形（輸送船・航空機）。必要になってから読み込む。戦場を作り直すと形は捨てられるので、毎回ほどく
  //  頂点は位置・材質の番号・法線・陰。艦隊戦の細かい模様は使わず、材質の色（船体は水線の塗り分けも）を頂点の色にする
  //  unit: 位置の1の長さ（船は 1cm、航空機は 1mm）。only: 使う部品の名前。done には部品の名前ごとのまとまりを渡す
  function fleet(path, id, group, unit, only, done) {
    const make = () => MeshoptDecoder.ready.then(() => {
      if (!group.parent) return;                                   // 読み込みの間に戦場が変わった
      const f = TK.SHIPS[id], bin = Uint8Array.from(atob(f.data), c => c.charCodeAt(0));
      const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65, metalness: 0.15 }), parts = {};
      let at = 0;
      for (const n of f.head.nodes) {
        const pos = bin.subarray(at, at += n.v), idx = bin.subarray(at, at += n.i);
        if (only && !only.includes(n.name)) continue;
        const v = new Uint8Array(n.nv * 12), ix = new Uint8Array(n.ni * 4);
        MeshoptDecoder.decodeVertexBuffer(v, n.nv, 12, pos);
        MeshoptDecoder.decodeIndexBuffer(ix, n.ni, 4, idx);
        const s16 = new Int16Array(v.buffer), s8 = new Int8Array(v.buffer), col = new Float32Array(n.nv * 3), up = n.pos ? n.pos[1] : 0;
        for (let i = 0; i < n.nv; i++) {
          const m = f.head.mats[s16[i * 6 + 3]] || f.head.mats[0], y = s16[i * 6 + 1] * unit + up, ao = 0.5 + 0.5 * Math.max(0, s8[i * 12 + 11] / 127);
          const c = m[0] === 'hull' && y < 0.3 ? [0.12, 0.018, 0.012] : m[0] === 'hull' && y < 1.8 ? [0.008, 0.008, 0.009] : /^teak/.test(m[0]) ? [0.22, 0.15, 0.08] : m.slice(1, 4);
          for (let k = 0; k < 3; k++) col[i * 3 + k] = c[k] * ao * 1.3;
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(s16, 6), 3, 0));
        g.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(s8, 12), 3, 8, true));
        g.setAttribute('color', new THREE.BufferAttribute(col, 3));
        g.setIndex(new THREE.BufferAttribute(new Uint32Array(ix.buffer), 1));
        const mesh = new THREE.Mesh(g, mat), part = new THREE.Group();
        mesh.scale.setScalar(unit); part.add(mesh);
        if (n.pos) { part.position.fromArray(n.pos); part.rotation.y = n.rot || 0; }
        parts[n.name] = part;
      }
      done(parts);
    });
    if (TK.SHIPS && TK.SHIPS[id]) return make();
    const tag = document.createElement('script'); tag.src = path; tag.onload = make; document.head.appendChild(tag);
  }
  // 停泊する船
  function ship(o, group) {
    fleet('models/ships/' + o.model + '.js', o.model, group, 0.01, null, parts => {
      const body = new THREE.Group();
      for (const k in parts) body.add(parts[k]);
      body.rotation.y = Math.PI / 2;                               // 船の長い向き（x）を岸に沿わせる
      body.scale.setScalar(o.scale);
      body.updateMatrixWorld(true);
      const mid = new THREE.Box3().setFromObject(body).getCenter(new THREE.Vector3());      // 形の中心を、置く場所に合わせる
      body.position.set(o.x - mid.x, TK.world.stage.level, o.z - mid.z);
      group.add(body);
    });
  }
  // 駐機する戦闘機とヘリ。脚の車輪は別に描く（形は飛んでいる姿で脚が無い）。bottom: 機体の下面の高さ
  function parked(o, group, height) {
    const names = o.kind === 'heli' ? ['sh60', 'sh60_prop'] : [o.model];
    fleet('models/planes/planes_modern.js', 'planes_modern', group, 0.001, names, parts => {
      const body = new THREE.Group();
      for (const k in parts) body.add(parts[k]);
      body.rotation.y = o.z < 0 ? -Math.PI / 2 : Math.PI / 2;      // 機首は中央へ向ける
      body.updateMatrixWorld(true);
      const bb = new THREE.Box3().setFromObject(parts[names[0]]), mid = bb.getCenter(new THREE.Vector3());
      body.position.set(o.x - mid.x, height(o.x, o.z) + (o.kind === 'heli' ? 0.7 : 1.3) - bb.min.y, o.z - mid.z);
      body.traverse(q => { if (q.isMesh) q.receiveShadow = true; });
      group.add(body);
    });
  }

  //  当たる物で城壁・建物でないものと飾りは、まとめて1つの形にする（描画を増やさない）
  function build(group, data, height, lin) {
    const G = TK.fieldGround, shared = { obstacles: data.obstacles, roads: data.streets, walks: [], parks: [] };
    const debris = TK.city.build(group, shared, height, lin);
    const parts = [], flats = [], M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1);
    const at = (x, y, z, rx, ry, rz) => M4.clone().compose(P.set(x, y, z), Q.setFromEuler(E.set(rx || 0, ry || 0, rz || 0)), S);
    let made = 'conc';                                             // いま組んでいる物の素材
    let foot = null;                                               // いま組んでいる物の根元の暗がり [高さ, 幅]
    const add = (g, c, x, y, z, rx, ry, rz) => parts.push({ g, k: made, c: lin(c), m: at(x, y, z, rx, ry, rz), ao: foot });
    const cube = (w, h, d, c, x, y, z, rx, ry, rz) => add(new THREE.BoxGeometry(w, h, d), c, x, y, z, rx, ry, rz);
    // 2点を結ぶ梁・索
    const Z = new THREE.Vector3(0, 0, 1);
    const beam = (a, b, t, c) => {
      const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), g = new THREE.BoxGeometry(t, t, d.length());
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Z, d.normalize()));
      add(g, c, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    };
    const glows = [];                                              // 航空障害灯と橋の灯（いつも明るい）
    const glow = (c, x, y, z, k) => glows.push({ g: new THREE.BoxGeometry(k, k, k), c: lin(c), m: at(x, y, z) });
    const cyl = (r0, r1, h, n, c, x, y, z, rx, ry, rz) => add(new THREE.CylinderGeometry(r0, r1, h, n), c, x, y, z, rx, ry, rz);
    // 地面に沿う板（舗装と白線）
    const flat = (x, z, w, d, c, lift, kind) => {
      const g = new THREE.PlaneGeometry(w, d, Math.max(1, Math.ceil(w / 4)), Math.max(1, Math.ceil(d / 4))).rotateX(-Math.PI / 2), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const px = p.getX(i) + x, pz = p.getZ(i) + z; p.setXYZ(i, px, height(px, pz) + lift, pz); }
      flats.push({ g, k: kind || 'asphalt', c: lin(c) });
    };
    for (const r of data.roads) {
      if (r.paint === 'runway') {
        flat(r.x, r.z, r.hx * 2, r.hz * 2, 0x4a4b4c, 0.08);
        for (const s of [-1, 1]) for (let i = 0; i < 26; i++) { const k = G.hash(i, s + 3, 41), q = G.hash(i, s + 3, 42); flat(r.x + (k - 0.5) * 9, s * (r.hz - 24 - q * 55), 0.35, 5 + k * 9, 0x262628, 0.105); }      // 着陸のタイヤ跡
        for (let z = -r.hz + 8; z < r.hz - 4; z += 16) flat(r.x, z, 0.7, 8, 0xc8c8c0, 0.13);
        for (const s of [-1, 1]) { flat(r.x + s * (r.hx - 1), r.z, 0.5, r.hz * 2, 0xc8b860, 0.13); for (let k = -5; k <= 5; k++) if (k) flat(r.x + k * 2.6, s * (r.hz - 14), 1.2, 14, 0xc8c8c0, 0.13); }
      } else if (r.paint === 'apron') flat(r.x, r.z, r.hx * 2, r.hz * 2, 0x6e6c66, 0.08, 'slab');
      else if (r.paint === 'dirt') {                                 // 小橋への土の道。橋の上は板張り
        for (const s of [-1, 1]) flat(r.x, s * (r.hz + 31) / 2, r.hx * 2, r.hz - 31, 0x6e5c42, 0.08, 'dirt');
        for (let z = -30.5; z <= 30.5; z += 1.2) flat(r.x, z, 13.2, 1.1, Math.round(z / 1.2) % 2 ? 0x6a4e34 : 0x7a5c3e, 0.12, 'wood');
      }
    }
    const H = (o, k) => G.hash(Math.round(o.x * 7), Math.round(o.z * 7), k);
    for (const o of data.obstacles) {
      const { x, z, hx, hz, h } = o, y = o.y, W = hx * 2, D = hz * 2;
      made = MADE[o.kind] || 'conc';
      //  低い物（土のう・蛇籠）は幅を狭くする。機体の脚とクレーン、下へ長い橋の部品は暗くしない
      foot = /^(jet|heli|crane|rail|rail2|pylon)$/.test(o.kind) ? null : [y + 0.4, o.kind === 'hangar' ? 2.5 : Math.min(1.2, h * 0.5)];
      if (o.kind === 'hangar') { flat(x, z, W + 12, D + 8, 0x66645e, 0.045, 'slab'); }      // 格納庫のまわりの舗装
      if (o.kind === 'hangar') {                                     // かまぼこ屋根の格納庫。東西の端に大きな扉
        const wall = h * 0.55, rise = h - wall;
        cube(W, wall, D, 0x7d8078, x, y + wall / 2, z);
        const roof = new THREE.CylinderGeometry(hz, hz, W, 14, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).scale(1, rise / hz, 1);
        add(roof, 0x969a92, x, y + wall, z);
        for (const s of [-1, 1]) {
          cube(0.3, wall * 0.95, D * 0.72, 0x3c4244, x + s * (hx + 0.1), y + wall * 0.475, z);
          for (let k = -2; k <= 2; k++) cube(0.36, wall * 0.95, 0.16, 0x8a8e86, x + s * (hx + 0.14), y + wall * 0.475, z + k * D * 0.14);
          cube(0.4, 0.5, D * 0.76, 0xc8a832, x + s * (hx + 0.12), y + wall, z);
        }
        for (let k = -3; k <= 3; k++) cube(0.35, 0.5, D + 0.3, 0x6c7068, x + k * hx / 3.2, y + wall - 0.3, z);
      } else if (o.kind === 'jet' || o.kind === 'heli') {             // 駐機した機体（形は parked で読み込む）。ここは脚と車輪と車止め
        const gy = height(x, z), nose = z < 0 ? 1 : -1, heli = o.kind === 'heli', leg = heli ? 1 : 1.9;
        for (const [dx, dz] of heli ? [[-1.3, 1.5], [1.3, 1.5], [0, -5]] : [[-1.7, -1], [1.7, -1], [0, 4]]) {
          cube(0.16, leg, 0.16, 0x50545a, x + dx, gy + 0.35 + leg / 2, z + dz * nose);
          cyl(0.36, 0.36, 0.3, 8, 0x1c1c1c, x + dx, gy + 0.36, z + dz * nose, 0, 0, Math.PI / 2);
          cube(0.5, 0.2, 0.2, 0xc8a832, x + dx, gy + 0.1, z + dz * nose + 0.5);
        }
        parked(o, group, height);
      } else if (o.kind === 'berm') {                                // 土のうの壁（丸みのある袋を互い違いに積む）
        const out = Math.sign(-z) || 1, rows = 4, rh = h / rows, n = Math.max(1, Math.round(W / 1.4)), step = W / n;
        for (let j = 0; j < rows; j++) for (let i = 0; i < n + (j % 2 ? 1 : 0); i++) {
          const half = j % 2 && (i === 0 || i === n), len = half ? step / 2 : step, t = -hx + (j % 2 ? (i === 0 ? step / 4 : i === n ? W - step / 4 : i * step) : (i + 0.5) * step), k = H(o, i * 7 + j);
          const g = new THREE.CylinderGeometry(0.5, 0.5, len - 0.07, 6, 1).rotateZ(Math.PI / 2).scale(1, (rh + 0.07) / 0.95, (D - j * 0.14) / 0.975);
          add(g, k < 0.33 ? 0x8a7a54 : k < 0.66 ? 0x9c8c64 : 0x786a4a, x + t, y + rh * (j + 0.5), z + (H(o, i * 11 + j) - 0.5) * 0.1, 0, (k - 0.5) * 0.07, 0);
        }
        cube(W + 0.8, 0.5, D + 1.4, 0x4c3e2a, x, y + 0.28, z);                                 // 根元の盛り土
        for (let dx = -hx; dx <= hx; dx += 2.6) {                                              // 前の有刺鉄線の杭と線
          const pz = z + out * 5, q = height(x + dx, pz);
          made = 'wood'; cube(0.12, 1.3, 0.12, 0x4a3a2a, x + dx, q + 0.55, pz, 0, 0, (H(o, 40 + Math.round(dx)) - 0.5) * 0.5);
          made = 'conc'; if (dx + 2.6 <= hx) for (const [a, b] of [[0.95, 0.35], [0.35, 0.95]]) beam([x + dx, q + a, pz], [x + dx + 2.6, height(x + dx + 2.6, pz) + b, pz], 0.035, 0x57504a);
        }
        for (let i = 0; i < 2; i++) {                                                          // 裏を走った履帯の跡と、前の弾痕
          for (const s of [-1.3, 1.3]) flat(x + (H(o, 220 + i) - 0.5) * 4, z - out * (hz + 4.2 + i * 2.6) + s * 0.5, W * (0.6 + H(o, 222 + i) * 0.6), 0.55, 0x3a2e1e, 0.04 + i * 0.004, 'dirt');
          const cx = x + (H(o, 230 + i) - 0.5) * (W + 8), cz = z + out * (8 + H(o, 232 + i) * 6), r = 1.2 + H(o, 234 + i) * 1.4;
          for (const [rr, c, lift] of [[r, 0x6a5636, 0.05], [r * 0.62, 0x2e2418, 0.07]]) { const g = new THREE.CircleGeometry(rr, 11).rotateX(-Math.PI / 2), p = g.attributes.position; for (let q = 0; q < p.count; q++) { const px = p.getX(q) + cx, pz = p.getZ(q) + cz; p.setXYZ(q, px, height(px, pz) + lift, pz); } flats.push({ g, k: 'dirt', c: lin(c) }); }
        }
        const bz = z - out * (hz + 1.1);                                                       // 裏の足場板・支えの丸太・弾薬箱
        made = 'wood';
        for (let dx = -hx + 0.3; dx < hx - 0.2; dx += 0.62) cube(0.5, 0.09, 1.3, 0x6e5436, x + dx, height(x + dx, bz) + 0.07, bz, 0, (H(o, 200 + Math.round(dx * 3)) - 0.5) * 0.16);
        for (let dx = -hx + 1; dx <= hx - 1; dx += 3) cube(0.2, h * 0.85, 0.2, 0x55402a, x + dx, y + h * 0.42, z - out * (hz + 0.14));
        for (const s of [-1, 1]) if (H(o, s + 210) < 0.7) { const ax = x + s * (hx - 0.9), q = height(ax, bz); cube(0.9, 0.4, 0.5, 0x56603a, ax, q + 0.32, bz, 0, H(o, s + 211) - 0.5); cube(0.94, 0.07, 0.54, 0x3c442a, ax, q + 0.55, bz, 0, H(o, s + 211) - 0.5); }
        made = 'conc';
      } else if (o.kind === 'hesco') {                               // 土を詰めた箱の列
        const long = W >= D, L = long ? W : D, T = long ? D : W, n = Math.max(1, Math.round(L / 2)), step = L / n;
        for (let i = 0; i < n; i++) {
          const t = -L / 2 + (i + 0.5) * step, k = H(o, i * 7);
          cube(long ? step - 0.06 : T, h - 0.04, long ? T : step - 0.06, k < 0.5 ? 0x9c8c68 : 0x8c7e5e, x + (long ? t : 0), y + h / 2, z + (long ? 0 : t));
          cube(long ? step - 0.3 : T - 0.3, 0.06, long ? T - 0.3 : step - 0.3, 0x7a6a48, x + (long ? t : 0), y + h - 0.02, z + (long ? 0 : t));      // 上に見える土
          made = 'paint';
          for (const u of [-0.5, -0.17, 0.17, 0.5]) for (const s of [-1, 1]) cube(long ? 0.05 : 0.04, h, long ? 0.04 : 0.05, 0x55554e, x + (long ? t + u * (step - 0.1) : s * (T / 2 + 0.02)), y + h / 2, z + (long ? s * (T / 2 + 0.02) : t + u * (step - 0.1)));      // 金網の縦線
          for (const q of [0.06, 0.5, 0.96]) cube(long ? step - 0.05 : T + 0.08, 0.05, long ? T + 0.08 : step - 0.05, 0x55554e, x + (long ? t : 0), y + h * q, z + (long ? 0 : t));
          made = 'sack';
        }
      } else if (o.kind === 'fuel') {                                // 燃料タンク
        cyl(hx, hx, h - 0.6, 16, 0xb8bab2, x, y + (h - 0.6) / 2, z);
        cyl(hx * 0.2, hx, 0.8, 16, 0x9a9c94, x, y + h - 0.2, z);
        for (const k of [0.3, 0.65]) cyl(hx + 0.08, hx + 0.08, 0.22, 16, 0x8a4a3a, x, y + h * k, z);
        cube(0.5, h, 0.15, 0x50524c, x, y + h / 2, z + hz + 0.1);
      } else if (o.kind === 'container') {
        const n = Math.round(h / 2.6), long = W >= D;
        for (let j = 0; j < n; j++) {
          const c = j ? BOX[Math.floor(H(o, j) * BOX.length)] : o.c, cy = y + 2.6 * j + 1.3;
          cube(W - 0.1, 2.5, D - 0.1, c, x, cy, z);
          for (let t = -(long ? hx : hz) + 0.7; t < (long ? hx : hz) - 0.4; t += 1.2) cube(long ? 0.3 : W + 0.04, 2.3, long ? D + 0.04 : 0.3, c, x + (long ? t : 0), cy, z + (long ? 0 : t));
          cube(W, 0.14, D, 0x34322e, x, cy + 1.25, z);
        }
      } else if (o.kind === 'tower') {                               // 見張り台
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) cube(0.3, h - 3, 0.3, 0x55584a, x + sx * (hx - 0.2), y + (h - 3) / 2, z + sz * (hz - 0.2));
        for (let k = 1; k < 4; k++) { cube(W, 0.12, 0.12, 0x55584a, x, y + k * 2, z + hz - 0.2); cube(W, 0.12, 0.12, 0x55584a, x, y + k * 2, z - hz + 0.2); }
        cube(W + 1, 1.3, D + 1, 0x6a6e58, x, y + h - 2.3, z); cube(W + 1.4, 0.25, D + 1.4, 0x3e4034, x, y + h - 0.1, z);
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) cube(0.18, 1.4, 0.18, 0x3e4034, x + sx * hx, y + h - 0.9, z + sz * hz);
      } else if (o.kind === 'crane') {                               // 岸壁のガントリークレーン
        const C = 0xc8702a, DK = 0x8a4a1c, G1 = 0x3a3a38, WH = 0xe4e0d4, top = y + h;
        cube(1.3, h, 1.3, C, x, y + h / 2, z);
        for (let k = 0; k < 4; k++) cube(1.38, 0.5, 1.38, k % 2 ? WH : 0xb83a2a, x, y + 1.6 + k * 0.5, z);      // 根元の注意の縞
        cube(1.6, 0.8, 4.2, G1, x, y + 0.9, z);                       // 台車と車輪、走行レール
        for (const k of [-1.4, -0.5, 0.5, 1.4]) cyl(0.42, 0.42, 0.5, 10, 0x181818, x, y + 0.45, z + k, 0, 0, Math.PI / 2);
        if (!o.lead) continue;
        const x0 = x, x1 = x + 20, z0 = z, z1 = z + 14, zc = z + 7, B = top + 1.2;
        for (const px of [x0, x1]) cube(0.3, 0.12, 30, 0x55504a, px, height(px, zc) + 0.14, zc);
        for (const px of [x0, x1]) {                                  // 脚どうしの横梁と筋交い
          beam([px, y + 8, z0], [px, y + 8, z1], 0.8, C); beam([px, top - 1, z0], [px, top - 1, z1], 1.1, C);
          beam([px, y + 8, z0], [px, top - 1, zc], 0.45, DK); beam([px, y + 8, z1], [px, top - 1, zc], 0.45, DK);
        }
        for (const pz of [z0, z1]) {
          beam([x0, y + 12, pz], [x1, y + 12, pz], 0.8, C); beam([x0, top, pz], [x1, top, pz], 1.1, C);
          beam([x0, y + 12, pz], [(x0 + x1) / 2, top, pz], 0.45, DK); beam([x1, y + 12, pz], [(x0 + x1) / 2, top, pz], 0.45, DK);
        }
        const back = x0 - 9, tip = x1 + 32;
        for (const pz of [zc - 2.6, zc + 2.6]) {                       // 腕: 上下2本の弦を斜材でつないだトラス
          beam([back, B, pz], [tip, B, pz], 0.55, C); beam([back, B + 2.2, pz], [x1 + 6, B + 2.2, pz], 0.4, C); beam([x1 + 6, B + 2.2, pz], [tip, B + 0.5, pz], 0.4, C);
          const upper = px => px < x1 + 6 ? 2.2 : 2.2 - (px - x1 - 6) / (tip - x1 - 6) * 1.7;
          for (let px = back, i = 0; px < tip - 0.1; px += 3.05, i++) {
            const q = Math.min(tip, px + 3.05);
            beam([px, B, pz], [px, B + upper(px), pz], 0.2, C);
            beam([px, B + (i % 2 ? upper(px) : 0), pz], [q, B + (i % 2 ? 0 : upper(q)), pz], 0.2, DK);
          }
        }
        for (let px = back; px <= tip; px += 6.1) beam([px, B, zc - 2.6], [px, B, zc + 2.6], 0.3, DK);
        const apex = [x1 - 1, top + 13, zc];                          // 頂部の A 型の柱と、腕を吊る索
        for (const pz of [zc - 2.6, zc + 2.6]) {
          beam([x1, top, pz], [apex[0], apex[1], apex[2] + (pz - zc) * 0.25], 0.6, C); beam([x0 + 6, B + 2.2, pz], [apex[0], apex[1], apex[2] + (pz - zc) * 0.25], 0.45, C);
          for (const px of [x1 + 18, tip - 2]) beam(apex, [px, B + 0.8, pz], 0.16, G1);
          beam(apex, [back + 1, B + 2.2, pz], 0.16, G1);
        }
        cube(2.6, 0.5, 1.8, DK, apex[0], apex[1], zc);
        glow(0xff3020, apex[0], apex[1] + 0.7, zc, 0.6); glow(0xff3020, tip, B + 1.2, zc - 2.6, 0.45); glow(0xff3020, tip, B + 1.2, zc + 2.6, 0.45);
        cube(8, 4, 6.4, WH, back + 4, B + 4.6, zc);                    // 機械室（屋根・窓・通気口）
        cube(8.4, 0.35, 6.8, G1, back + 4, B + 6.75, zc); cube(8.1, 0.45, 6.5, 0xb83a2a, back + 4, B + 3.2, zc);
        for (let k = -2; k <= 2; k++) for (const s of [-1, 1]) cube(0.9, 1, 0.08, 0x2a3a48, back + 4 + k * 1.5, B + 5.2, zc + s * 3.23);
        cube(3.4, 1.8, 6, G1, back + 1.5, B - 1.4, zc);                // 後ろの重り
        const tx = x1 + 22 + (H(o, 3) - 0.5) * 8, drop = y + 10 + H(o, 5) * 4;      // 台車・運転室・吊り具
        cube(3.4, 0.7, 6, G1, tx, B - 0.6, zc);
        cube(2.4, 2.2, 2.2, WH, tx - 2.2, B - 2.2, zc + 1.4); cube(2.5, 1, 2.3, 0x2a3a48, tx - 2.2, B - 2.4, zc + 1.4);
        for (const sx of [-1.4, 1.4]) for (const sz of [-1.1, 1.1]) beam([tx + sx * 0.5, B - 0.9, zc + sz], [tx + sx, drop + 0.5, zc + sz], 0.09, 0x141414);
        cube(6.4, 0.45, 2.7, 0xd8b020, tx, drop + 0.3, zc);
        cube(6.2, 2.5, 2.6, BOX[Math.floor(H(o, 7) * BOX.length)], tx, drop - 1.2, zc);
        for (let k = -2.4; k <= 2.4; k += 1.2) cube(0.3, 2.3, 2.66, G1, tx + k, drop - 1.2, zc);
        for (let k = 0; k < 8; k++) { const a = y + k * 3, q = x0 - 0.9 - (k % 2) * 1.6; beam([x0 - 0.9 - (k % 2) * 1.6, a, z0], [x0 - 2.5 + (k % 2) * 1.6, a + 3, z0], 0.18, 0x55504a); cube(1.2, 0.1, 1, G1, q, a, z0); }      // 脚の外の階段
      } else if (o.kind === 'ship') {
        ship(o, group);
      } else if (o.kind === 'pylon') {                               // 大橋の塔と、そこから張った索
        const side = Math.sign(z) || 1, P1 = 0xb04a32, P2 = 0x7e3022, ST = 0x8a857a, top = y + h;
        cube(W, h, D, P1, x, y + h / 2, z);
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) cube(0.45, h, 0.45, P2, x + sx * (hx - 0.1), y + h / 2, z + sz * (hz - 0.1));      // 角の当て板
        for (let k = 4; k < h; k += 3.2) cube(W + 0.3, 0.18, D + 0.3, P2, x, y + k, z);
        cube(W + 1.4, 1.6, D + 1.4, ST, x, y + 0.8, z); cube(W + 0.8, 0.5, D + 0.8, ST, x, y + 1.85, z);
        cube(W + 0.8, 0.7, D + 0.8, P2, x, top + 0.35, z); cube(1.4, 1, 2.4, 0x3a3a38, x, top + 1.1, z); glow(0xff3020, x, top + 2, z, 0.5);
        cube(6.5, 8, 7.5, ST, x, -4.2, z); cube(5.5, 0.8, 9.5, 0x6e6a60, x, -0.6, z); cube(7.5, 1, 8.5, 0x6e6a60, x, -3.2, z);      // 水中の橋脚
        if (x > 0) {                                                  // 左右の塔を結ぶ梁と筋交い
          for (const k of [0.45, 0.72, 0.97]) { cube(x * 2 - W, 1.1, 1.3, P1, 0, y + h * k, z); cube(x * 2 - W, 0.3, 1.6, P2, 0, y + h * k - 0.6, z); }
          for (const [a, b] of [[0.45, 0.72], [0.72, 0.97]]) for (const s of [-1, 1]) {
            beam([s * (x - hx), y + h * a + 0.5, z], [0, y + h * b - 0.5, z], 0.4, P2);
            beam([0, y + h * a + 0.5, z], [s * (x - hx), y + h * b - 0.5, z], 0.4, P2);
          }
        }
        const deck = pz => height(x, pz), sag = y + 6.5;             // 主索: 塔の間はたるみ、外側は碇へ下りる
        const main = u => sag + (top + 0.8 - sag) * u * u;          // u: 中央0 → 塔1
        const N = 14;
        for (let i = 0; i < N; i++) {
          const u = i / N, v = (i + 1) / N, za = z * u, zb = z * v;
          beam([x, main(u), za], [x, main(v), zb], 0.42, P2);
          const foot = deck(za) + 0.9;
          if (i && main(u) - foot > 0.5) beam([x, foot, za], [x, main(u), za], 0.1, 0x8a2e22);
        }
        beam([x, main(0), 0], [x, main(1 / N), -z / N], 0.42, P2);
        const end = z + side * 26, down = u => deck(end) + 1.4 + (top + 0.8 - deck(end) - 1.4) * (1 - u) * (1 - u);
        for (let i = 0; i < 10; i++) {
          const u = i / 10, v = (i + 1) / 10, za = z + (end - z) * u, zb = z + (end - z) * v;
          beam([x, down(u), za], [x, down(v), zb], 0.42, P2);
          if (i && down(u) - deck(za) > 1.5 && Math.abs(za) <= 30) beam([x, deck(za) + 0.9, za], [x, down(u), za], 0.1, 0x8a2e22);
        }
        cube(3, 2.4, 4.4, ST, x, deck(end) + 0.6, end); cube(3.3, 0.4, 4.7, 0x6e6a60, x, deck(end) + 1.9, end);      // 索を留める碇
      } else if (o.kind === 'rail') {                                // 欄干・橋げた・歩道・街灯（片側ぶん）
        const s = Math.sign(x), ST = 0xa49e92, P2 = 0x7e3022, deck = pz => height(x, pz);
        for (let t = -hz; t < hz - 0.1; t += 1.5) cube(0.14, h + 0.2, 0.14, ST, x, deck(t) + (h + 0.2) / 2, z + t);
        for (const k of [0.45, h + 0.2]) for (let t = -hz; t < hz - 0.1; t += 3) beam([x, deck(t) + k, t], [x, deck(t + 3) + k, t + 3], 0.14, ST);
        flat(x - s * 2.1, z, 2.9, D + 6, 0x8a8880, 0.12); flat(x - s * 3.65, z, 0.3, D + 6, 0xc8c4b8, 0.2);
        cube(1.4, 6.6, D - 2, 0x77746a, x + s * 0.5, -3.6, z);       // 橋の側面の壁
        const out = x + s * 1.35;
        beam([out, -0.15, -hz], [out, -0.15, hz], 0.5, P2); beam([out, -1.7, -hz], [out, -1.7, hz], 0.4, P2);
        for (let t = -hz, i = 0; t < hz - 0.1; t += 3.75, i++) { beam([out, -0.15, t], [out, -1.7, t], 0.25, P2); beam([out, i % 2 ? -0.15 : -1.7, t], [out, i % 2 ? -1.7 : -0.15, t + 3.75], 0.22, P2); }
        for (const pz of [-12, 0, 12]) { cube(2.2, 7, 3, ST, x + s * 1.1, -4, pz); cube(2.6, 0.5, 3.4, 0x6e6a60, x + s * 1.1, -0.65, pz); }      // 橋脚
        for (let t = -18; t <= 18; t += 12) {                        // 街灯
          const by = deck(t);
          cube(0.18, 4.6, 0.18, 0x30343a, x - s * 0.5, by + 2.3, t); cube(1.3, 0.12, 0.12, 0x30343a, x - s * 1.1, by + 4.6, t); glow(0xffe2a8, x - s * 1.7, by + 4.45, t, 0.34);
        }
        for (let t = -24; t <= 24; t += 16) flat(0, t, 26, 0.25, 0x2c2e30, 0.16);      // 路面の継ぎ目
      } else if (o.kind === 'rail2') {                               // 小橋の欄干・側面の壁・橋脚（片側ぶん）
        const s = Math.sign(Math.abs(x) - (Math.abs(x) > 130 ? 140 : 120)) * Math.sign(x), deck = pz => height(x, pz), WD = 0x5a422c;
        for (let t = -hz; t <= hz; t += 3) cube(0.24, h + 0.35, 0.24, WD, x, deck(t) + (h + 0.35) / 2, z + t);
        for (const k of [0.45, h]) for (let t = -hz; t < hz - 0.1; t += 3) beam([x, deck(t) + k, t], [x, deck(t + 3) + k, t + 3], 0.16, 0x6a4e34);
        cube(0.9, 5.4, D - 1, 0x77746a, x + s * 0.1, -2.9, z);
        beam([x + s * 0.7, -0.1, -hz], [x + s * 0.7, -0.1, hz], 0.35, WD);
        for (const pz of [-13, 0, 13]) { cube(1.6, 6, 2.2, 0x8a857a, x + s * 0.5, -3.3, pz); cube(1.9, 0.4, 2.5, 0x6e6a60, x + s * 0.5, -0.45, pz); }
      } else if (o.kind === 'barricade') {                           // 道をふさぐバリケード: コンクリートの台と、赤白の横木
        const gy = height(x, z), n = Math.round(W / 1.8), step = W / n;
        for (let i = 0; i < n; i++) {
          const px = x - hx + (i + 0.5) * step;
          cube(step - 0.1, 0.45, D, 0x9a978e, px, gy + 0.22, z); cube(step - 0.1, 0.75, D * 0.55, 0xa8a59c, px, gy + 0.8, z); cube(step - 0.1, 0.3, D * 0.32, 0xb6b3aa, px, gy + 1.3, z);
          cube(0.14, 0.9, 0.14, 0x3a3a38, px, gy + 1.7, z);
        }
        for (const [yy, t] of [[2.05, 0.34], [1.55, 0.2]]) for (let px = -hx, i = 0; px < hx - 0.05; px += 0.72, i++) cube(Math.min(0.72, hx - px), t, 0.18, i % 2 ? 0xe8e4d8 : 0xc0302a, x + px + Math.min(0.72, hx - px) / 2, gy + yy, z);
        for (const s of [-1, 1]) glow(0xffb020, x + s * (hx - 0.3), gy + 2.35, z, 0.22);
      }
    }
    made = 'conc'; foot = null;
    const yard = [];
    if (data.shore !== undefined) {                                  // 岸壁の縁と、荷を繋ぐ杭。荷役場は舗装する
      const Q = TK.world.HALF + 10, west = -(TK.world.WIDE || TK.world.HALF);
      flat((west + data.shore) / 2, 0, data.shore - west, TK.world.HALF * 2, 0x625f58, 0.05, 'slab');
      yard.push(flats.pop());
      cube(1.6, 6, Q * 2, 0x6a675f, data.shore + 0.4, -2.7, 0);
      for (let z = 10 - Q; z <= Q - 10; z += 9) cube(0.5, 2.2, 1.4, 0x1c1c1c, data.shore + 1.35, -1.1, z);      // 岸壁の緩衝材
      for (let z = 10 - Q; z <= Q - 10; z += 12) cyl(0.35, 0.45, 0.8, 8, 0x2a2a28, data.shore - 0.9, height(data.shore - 0.9, z) + 0.4, z);
    }
    //  素材ごとに1つの形にまとめる
    const wet = TK.weather.now === 'rain';                            // 雨の舗装は濡れて照り返す（水たまりは舗装に隠れる）
    const batches = (list, table, more, shadow, dress) => {
      for (const kind in table) {
        const own = list.filter(q => q.k === kind); if (!own.length) continue;
        const [map, tile, gain] = table[kind];
        for (const q of own) q.c = q.c.clone().multiplyScalar(gain);
        const m = new THREE.Mesh(worldUV(G.merge(own), tile), dress(new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true, map: map === 'concrete' ? TK.fieldTex.concrete() : TK.fieldTex.surface(map) }, more))));
        m.receiveShadow = true; m.castShadow = shadow; group.add(m);
      }
    };
    const paved = k => ({ roughness: wet ? 0.38 : 0.95, metalness: wet ? 0.12 : 0, polygonOffset: true, polygonOffsetFactor: k, polygonOffsetUnits: k });
    batches(yard, PAVE, paved(-1), false, G.grounded);
    batches(flats, PAVE, paved(-3), false, G.grounded);
    batches(parts, SOLID, { roughness: 0.9 }, true, G.shaded);
    if (glows.length) { const m = new THREE.Mesh(G.merge(glows), new THREE.MeshBasicMaterial({ vertexColors: true })); group.add(m); }
    return debris;
  }

  // ---- 8対8の縦長版（長さ700×幅320m）: 正方形の南半分を幅に収め、同じ並びをもう一段自陣寄りに重ねて、点対称（港は南北の線対称）に写す
  const WIDE = 160, BAND = 130, KEEP = [110, 245], FIXED = { pylon: 1, barricade: 1 };
  //  出撃の広場（|z|>270 の中央）と、司令部・運び先の周りは空ける
  const clear = o => !(o.z < -262 && Math.abs(o.x) - o.hx < 62) && KEEP.every(k => Math.hypot(Math.max(0, Math.abs(o.x) - o.hx), Math.max(0, Math.abs(o.z + k) - o.hz)) > 18);
  function longOf(site, more) {
    return { build, layout(rnd) {
      const sq = site.layout(rnd), sea = sq.shore !== undefined, mirror = sea ? flip : turn, H = 350;
      const south = sq.obstacles.filter(o => o.z < 0 && !['ship', 'crane', 'rail', 'rail2'].includes(o.kind))
        .map(o => FIXED[o.kind] || sea && o.x > 0 ? o : Object.assign({}, o, { x: o.x * 0.84 }))
        .filter(o => Math.abs(o.x) + o.hx <= WIDE - 4 && clear(o));
      const out = [];
      for (const o of south) mirror(out, o);
      for (const o of south) if (o.z >= -122 && !FIXED[o.kind]) { const p = Object.assign({}, o, { z: o.z - BAND }); if (clear(p)) mirror(out, p); }
      const roads = [];
      for (const r of sq.roads) {
        if (r.dir === 'z') roads.push(Object.assign({}, r, { hz: H - 4, x: r.paint === 'dirt' ? Math.sign(r.x) * 120 : sea && r.x > 0 ? r.x - 14 : r.x * 0.84 }));
        else for (const z of [r.z, r.z - Math.sign(r.z || 1) * -BAND]) roads.push(Object.assign({}, r, { z, x: sea ? -36 : 0, hx: sea ? 120 : Math.min(r.hx, WIDE - 4) }));
      }
      const extra = more ? more(out) : {};
      return done(out, roads, Object.assign({ rows: sq.rows }, extra));
    } };
  }
  const baseL = longOf(base), trenchL = longOf(trench);
  const bridgeL = longOf(bridge, out => { for (const s of [-1, 1]) out.push(box('rail', s * 16.6, 0, 0.3, 30, 1)); smallBridges(out, 120); });
  const portL = longOf(port, out => {
    for (const cz of [-150, -62, 62, 150]) for (const x of [75, 95]) for (const dz of [-7, 7]) out.push(box('crane', x, cz + dz, 1.2, 1.2, 30, { lead: x === 75 && dz < 0 }));
    for (const [model, x, z] of [['liberty', 126, -112], ['tanker', 132, 108]]) out.push(moored(model, x, z));
    return { shore: 98 };
  });

  const all = { base, port, bridge, trench, baseL, portL, bridgeL, trenchL };
  for (const s of Object.values(all)) s.build = build;
  return Object.assign({ ROWS }, all);
})();
