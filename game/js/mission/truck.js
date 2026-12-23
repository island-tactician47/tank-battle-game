// 戦車戦 - 車列護衛の輸送トラック。武器はなく、薄い鉄板だけ。戦車の一覧（TK.TANKS）には入れない
window.TK = window.TK || {};

(function () {
  const plate = { mm: 6, slope: 0 };
  const plates = {};
  for (const part of ['hull', 'turret']) { plates[part] = {}; for (const f of ['front', 'side', 'rear', 'top']) plates[part][f] = plate; }
  TK.byId.truck = {
    id: 'truck', nation: '', era: '', year: 1940, name: '輸送トラック', L: 6.4, W: 2.4, H: 2.9, kmh: 45, gunL: 0, trav: 0,
    m: { ts: [0.1, 0.1, 0.1], color: 0x55583e },
    ton: 6, gun: { name: 'なし', round: '', cal: 0, pen: 0, v0: 0, rof: 1 }, cal: 0, pen: 0, plates, armor: [6, 6, 6, 6, 6, 6],
    hp: 80, dmg: 0, reload: 999, shell: 200, rico: 70,
    off: 30, hpt: 25, speedRoad: 40 / 3.6, speed: 30 / 3.6, accel: 1.4, brake: 3, turn: 0.55, turnAcc: 1.6, unarmed: true
  };

  // 形: 運転台・荷台（幌）・6輪。部品をつなげて1つの形にする（色は頂点の色）
  function geo() {
    const parts = [];
    const lin = h => new THREE.Color(h).convertSRGBToLinear();
    const put = (g, color, x, y, z) => { g.translate(x, y, z); parts.push([g.toNonIndexed(), lin(color)]); };
    const OD = 0x55583e, CANVAS = 0x7a7558, TIRE = 0x1e1e1c, GLASS = 0x2a3338;
    put(new THREE.BoxGeometry(2.3, 1.0, 1.9), OD, 0, 1.15, 2.05);          // ボンネットと運転台の下
    put(new THREE.BoxGeometry(2.2, 0.95, 1.4), OD, 0, 2.05, 1.6);          // 運転台
    put(new THREE.BoxGeometry(2.0, 0.5, 0.05), GLASS, 0, 2.15, 2.31);       // 窓
    put(new THREE.BoxGeometry(2.4, 0.35, 3.8), OD, 0, 1.0, -1.05);          // 荷台の床
    put(new THREE.BoxGeometry(2.3, 1.3, 3.7), CANVAS, 0, 1.8, -1.05);                // 荷台の幌
    for (const z of [2.1, -0.4, -1.9]) for (const s of [-1, 1]) put(new THREE.CylinderGeometry(0.5, 0.5, 0.34, 12).rotateZ(Math.PI / 2), TIRE, s * 1.05, 0.5, z);
    let n = 0; for (const [g] of parts) n += g.attributes.position.count;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
    let o = 0;
    for (const [g, c] of parts) {
      pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
      for (let i = 0; i < g.attributes.position.count; i++) col.set([c.r, c.g, c.b], (o + i) * 3);
      o += g.attributes.position.count;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    out.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return out;
  }
  const empty = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(0), 3)); return g; };
  TK.models.register('truck', () => ({
    hull: geo(), turret: empty(), gun: empty(),
    mat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }),
    deck: 2.6, th: 0, tz: 0, gunY: 0, gunZ: 0, muzzle: 0.1, box: [[-0.01, 0, -0.01], [0.01, 0.01, 0.01]]
  }));
})();
