// 戦車戦 - 遠くの景色と木（2026-12-31）。空と雲・外周の稜線と斜面の林・枝葉を描いた板の木
//  見た目だけ。当たり判定・配置・高さには触らず、戦いの乱数も使わない（形と置き場所は番号と座標から決める）
window.TK = window.TK || {};

TK.scenery = (function () {
  const V3 = THREE.Vector3;
  const lin = h => new THREE.Color(h).convertSRGBToLinear();
  const hash = (a, b, c) => TK.fieldGround.hash(a, b, c);

  // ------------------------------------------------ 空: 霧の色（地平）から上へ濃くなり、雲が出る。下の方は敵の目印が見えるように平らに
  function sky(group, stage) {
    const dense = stage.fog[1] < 600, sunny = stage.fog[1] >= 850;
    const noise = TK.fieldGround.noise();
    const m = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {
        uN: { value: noise }, uHor: { value: new THREE.Color(stage.sky) }, uSun: { value: new THREE.Color(stage.sun) },
        uCover: { value: dense ? 0.4 : sunny ? 0.53 : 0.47 }, uDeep: { value: dense ? 0.3 : 1 },
        uLit: { value: stage.lit === undefined ? 1 : stage.lit }
      },
      vertexShader: 'varying vec3 vD;\nvoid main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }',
      fragmentShader: `varying vec3 vD;
uniform sampler2D uN; uniform vec3 uHor, uSun; uniform float uCover, uDeep, uLit;
void main(){
  vec3 d = normalize(vD);
  float h = max(d.y, 0.0);
  vec3 col = mix(uHor, uHor * mix(vec3(0.82, 0.86, 0.92), vec3(0.5, 0.66, 0.92), uDeep), smoothstep(0.03, 0.55, h));
  vec2 p = d.xz / (h + 0.16);
  float n = texture2D(uN, p * 0.09).r * 0.62 + texture2D(uN, p * 0.27 + 0.3).g * 0.28 + texture2D(uN, p * 0.9).b * 0.14;
  float cl = smoothstep(uCover, uCover + 0.14, n) * smoothstep(0.025, 0.2, h);
  float thick = smoothstep(uCover + 0.05, uCover + 0.3, n);
  vec3 lit = mix(uHor, mix(uHor, vec3(1.0), 0.55) * mix(vec3(1.0), uSun, 0.5), uLit), shade = uHor * 0.82;
  col = mix(col, mix(lit, shade, thick), cl * mix(0.55, 0.9, uDeep));
  col += uSun * pow(max(dot(d, normalize(vec3(0.6, 0.4, 0.35))), 0.0), 10.0) * 0.16 * uDeep * uLit * smoothstep(0.0, 0.15, h);
  gl_FragColor = vec4(col, 1.0);
}`
    });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), m);
    mesh.frustumCulled = false; mesh.renderOrder = 1;            // ほかの物の後に描く（隠れる画素は塗らない）
    mesh.onBeforeRender = () => { const f = mesh.parent && mesh.parent.parent && mesh.parent.parent.fog; if (f) m.uniforms.uHor.value.copy(f.color); };   // 史実の夕暮れに合わせる
    mesh.userData.tex = noise;
    group.add(mesh);
    return mesh;
  }

  // ------------------------------------------------ 外周の稜線: 地面の端から先の、ぎざぎざの山並み（1回の描画。当たり判定なし）
  function ridge(group, o) {
    const { stage, half, height, mat } = o, S = half * 1.7, per = 46, N = per * 4;
    const low = o.soft ? 0.3 : stage.town ? 0.35 : stage.dunes ? 0.55 : 1;       // 市街・砂漠は低め
    const wave = (i, k) => {                                      // 一周でつながる乱れ（0〜1）
      const u = i / N * k, a = Math.floor(u), f = u - a, v = hash(a % k, k, 3), w = hash((a + 1) % k, k, 3);
      return v + (w - v) * f * f * (3 - 2 * f);
    };
    const pt = i => {
      const side = Math.floor(i / per) % 4, t = (i % per) / per * 2 - 1;
      return [[t * S, -S], [S, t * S], [-t * S, S], [-S, -t * S]][side];
    };
    const rows = [[-6, 0], [22, 0.45], [42, 0.4], [70, 1], [100, 0.82], [165, -0.6]], pos = [], uv = [], col = [], c = lin(stage.high);
    const P = [];
    for (let i = 0; i < N; i++) {
      const [x, z] = pt(i), base = height(x, z), peak = (22 + 92 * Math.pow(wave(i, 11), 1.6) + 26 * wave(i, 29) + 14 * hash(i, 1, 8)) * low * (o.openness ? o.openness(x, z) : 1);
      P.push(rows.map(([d, k], r) => {
        const j = r ? (hash(i, r, 12) - 0.5) * 16 : 0, s = 1 + (d + j) / S;
        return [x * s, r === 0 ? base - 3 : base + peak * k * (r === 3 ? 1 : 0.75 + hash(i, r, 13) * 0.5), z * s];
      }));
    }
    const push = q => { pos.push(q[0], q[1], q[2]); uv.push(q[0] / (half * 3.4) + 0.5, 0.5 - q[2] / (half * 3.4)); col.push(c.r, c.g, c.b); };
    for (let i = 0; i < N; i++) for (let r = 0; r + 1 < rows.length; r++) {
      const a = P[i][r], b = P[(i + 1) % N][r], d = P[i][r + 1], e = P[(i + 1) % N][r + 1];
      for (const q of (i + r) % 2 ? [a, b, d, b, e, d] : [a, b, e, a, e, d]) push(q);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();                                     // 頂点を共有しないので、面ごとの角張った岩肌になる
    if (mat.userData.calm) {                                      // 雪と砂の山は、角張った面の明暗が目立つので法線をならす
      const p = g.attributes.position, n = g.attributes.normal, sum = new Map(), key = i => Math.round(p.getX(i)) + ',' + Math.round(p.getZ(i));
      for (let i = 0; i < p.count; i++) { const k = key(i), v = sum.get(k) || sum.set(k, new V3()).get(k); v.x += n.getX(i); v.y += n.getY(i); v.z += n.getZ(i); }
      for (let i = 0; i < p.count; i++) { const v = sum.get(key(i)), L = v.length() || 1; n.setXYZ(i, v.x / L, v.y / L, v.z / L); }
    }
    if (g.attributes.normal.getY(1) < 0 && g.attributes.normal.getY(4) < 0) mat.side = THREE.DoubleSide;
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; group.add(m);
  }

  // ------------------------------------------------ 外周の斜面の林（遊べる範囲の外だけ。影なし）
  function farForest(group, o) {
    const { stage, half, height, patch } = o;
    if (stage.town || stage.dunes || !(stage.trees > 0 || stage.ground === 'grass' || stage.snowy)) return;
    const tri = (r, y0, y1, k) => new THREE.ConeGeometry(r, y1 - y0, 6, 1, true).translate(0, (y0 + y1) / 2, 0);
    const geo = TK.fieldGround.merge([{ g: tri(2.3, 0.5, 5.5), c: new THREE.Color(0.8, 0.8, 0.8), flat: true }, { g: tri(1.6, 3, 8), c: new THREE.Color(1.1, 1.1, 1.1), flat: true }]);
    const count = stage.dense ? 1600 : 1000;
    const mat = patch(new THREE.MeshStandardMaterial({ color: lin(stage.leaf || 0x3d5a26).multiplyScalar(stage.snowy ? 1.5 : 1), vertexColors: true, roughness: 1 }));
    const m = new THREE.InstancedMesh(geo, mat, count);
    const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new V3(), S = new V3(), tint = new THREE.Color();
    let n = 0;
    for (let i = 0; n < count && i < count * 5; i++) {
      const c = Math.floor(i / 14), cx = (hash(c, 1, 21) - 0.5) * half * 3.3, cz = (hash(c, 2, 21) - 0.5) * half * 3.3;       // 固まりで生える
      const x = cx + (hash(i, 3, 21) - 0.5) * 34, z = cz + (hash(i, 4, 21) - 0.5) * 34, e = Math.max(Math.abs(x), Math.abs(z));
      if (e < half * 1.27 && e < half + 55 || e > half * 1.69 || o.openness && o.openness(x, z) < 0.15) continue;
      const k = 0.7 + hash(i, 5, 21) * 0.8;
      m.setMatrixAt(n, M4.compose(P.set(x, height(x, z) - 0.6, z), Q, S.set(k, k * (0.8 + hash(i, 6, 21) * 0.5), k)));
      m.setColorAt(n++, tint.setScalar(0.75 + hash(c, 7, 21) * 0.5));
    }
    m.count = n; m.frustumCulled = false; group.add(m);
  }

  // ------------------------------------------------ 木の模様（1枚の絵）: 左上=針葉樹の枝、右上=葉の塊、下半分=樹皮
  let atlasCanvas = null;
  function atlas() {
    if (!atlasCanvas) {
      const c = document.createElement('canvas'); c.width = c.height = 512;
      const g = c.getContext('2d');
      let s = 5573; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
      const gray = (k, a) => 'rgba(' + (k | 0) + ',' + (k | 0) + ',' + (k * 0.94 | 0) + ',' + (a === undefined ? 1 : a) + ')';
      const line = (x0, y0, x1, y1, k, w) => { g.strokeStyle = gray(k); g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
      // 針葉樹の枝: 左が幹の側。軸から両側へ小枝と針葉。先ほど細い
      const half = x => 112 * (1 - x / 262) * (0.55 + 0.45 * Math.min(1, x / 40));
      g.lineCap = 'round';
      g.fillStyle = gray(120); g.beginPath(); g.moveTo(0, 128 - half(0) * 0.45);
      for (let x = 20; x <= 236; x += 27) g.lineTo(x, 128 - half(x) * (x % 54 > 27 ? 0.72 : 0.42));
      g.lineTo(254, 128);
      for (let x = 236; x >= 20; x -= 27) g.lineTo(x, 128 + half(x) * (x % 54 > 27 ? 0.45 : 0.75));
      g.lineTo(0, 128 + half(0) * 0.45); g.fill();
      for (let i = 0; i < 1500; i++) {
        const x = 3 + rnd() * 244, side = rnd() < 0.5 ? -1 : 1, v = Math.pow(rnd(), 0.7), y = 128 + side * v * half(x) * 0.95, l = 7 + rnd() * 12;
        line(x, y, Math.min(254, x + l * 0.85), y + side * l * 0.55, 140 + rnd() * 80 + v * 35, 2.6);
      }
      line(0, 128, 232, 128, 90, 5);
      // 葉の塊: 中ほどは詰まり、ふちは葉の形が出る
      g.fillStyle = gray(125); g.beginPath(); g.arc(384, 128, 74, 0, 7); g.fill();
      for (let i = 0; i < 620; i++) {
        const a = rnd() * 6.283, d = Math.sqrt(rnd()) * 112, x = 384 + Math.cos(a) * d, y = 128 + Math.sin(a) * d * 0.95;
        const k = 150 + rnd() * 70 + (128 - y) * 0.35;                  // 上ほど明るい
        g.fillStyle = gray(k * 0.6); g.beginPath(); g.ellipse(x + 2, y + 4, 11, 6, a, 0, 7); g.fill();
        g.fillStyle = gray(Math.min(255, k)); g.beginPath(); g.ellipse(x, y, 11, 6, a + rnd(), 0, 7); g.fill();
      }
      // 樹皮: 縦の筋
      g.fillStyle = gray(185); g.fillRect(0, 256, 512, 256);
      for (let i = 0; i < 420; i++) { const x = rnd() * 512, y = 256 + rnd() * 256; line(x, y, x + (rnd() - 0.5) * 8, Math.min(512, y + 14 + rnd() * 60), rnd() < 0.55 ? 75 + rnd() * 60 : 215 + rnd() * 40, 2 + rnd() * 4); }
      atlasCanvas = c;
    }
    const t = new THREE.CanvasTexture(atlasCanvas); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
    return t;
  }
  // 模様の中の場所 [u0, v0, u1, v1]（canvas の上下は v で逆）
  const BOUGH = [0.005, 0.505, 0.495, 0.995], CLUMP = [0.505, 0.505, 0.995, 0.995], SOLID = [0.69, 0.69, 0.81, 0.81], BARK = [0.01, 0.01, 0.99, 0.48];

  function builder() {
    const pos = [], nor = [], col = [], uv = [];
    const vert = (p, n, c, u, v) => { pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); col.push(c.r, c.g, c.b); uv.push(u, v); };
    return {
      // 三角形。v: [点, 法線, 色, u, v]
      tri(a, b, c) { vert(...a); vert(...b); vert(...c); },
      quad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); },
      // 元の形を流し込む。map: 模様の場所、paint(点, 法線) で色、normal(点) で法線を作り直す
      shape(g0, map, paint, normal) {
        const g = g0.index ? g0.toNonIndexed() : g0;
        const p = g.attributes.position, n = g.attributes.normal, t = g.attributes.uv;
        for (let i = 0; i < p.count; i++) {
          const q = new V3(p.getX(i), p.getY(i), p.getZ(i)), m = normal ? normal(q) : new V3(n.getX(i), n.getY(i), n.getZ(i));
          vert(q, m, paint(q, m), map[0] + (map[2] - map[0]) * Math.max(0, Math.min(1, t.getX(i))), map[1] + (map[3] - map[1]) * Math.max(0, Math.min(1, t.getY(i))));
        }
        g.dispose(); if (g !== g0) g0.dispose();
      },
      done() {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
        g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        g.computeBoundingSphere();
        return g;
      }
    };
  }
  // 2点を結ぶ先細りの枝（ふたなし）
  function limb(B, a, b, r0, r1, seg, color) {
    const d = b.clone().sub(a), len = d.length();
    const g = new THREE.CylinderGeometry(r1, r0, len, seg, 1, true).translate(0, len / 2, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d.normalize())).translate(a.x, a.y, a.z);
    B.shape(g, BARK, q => color.clone().multiplyScalar(0.6 + 0.5 * Math.max(0, Math.min(1, q.y / 3))));
  }

  // 針葉樹: 幹と、下がった枝の板を段に重ねる。中心に暗い芯
  function conifer(v, leaf, bark, snowy) {
    const B = builder(), snow = lin(0xf2f5f8), UP = new V3(0, 1, 0);
    limb(B, new V3(0, 0, 0), new V3(0, 4.6, 0), 0.3, 0.08, 7, bark);
    const paintCore = q => { const c = leaf.clone().multiplyScalar(0.3 + 0.09 * q.y); return snowy ? c.lerp(snow, 0.16) : c; };
    B.shape(new THREE.ConeGeometry(0.8, 3.7, 7, 1, true).translate(0, 3.95, 0), SOLID, paintCore);
    const tiers = v ? 6 : 5, nb = v ? 6 : 7;
    for (let k = 0; k < tiers; k++) {
      const f = k / tiers, y = 2.0 + k * (v ? 0.78 : 0.95), R = (v ? 1.9 : 2.15) * (1 - f * 0.72);
      for (let i = 0; i < nb; i++) {
        const a = (i + k * 0.45 + (hash(v, k, i) - 0.5) * 0.5) / nb * 6.283, len = R * (0.82 + hash(v, i, k + 9) * 0.34), droop = 0.35 + hash(v, i + 3, k) * 0.45;
        const out = new V3(Math.cos(a), 0, Math.sin(a)), sd = new V3(-out.z, 0, out.x);
        const root = out.clone().multiplyScalar(0.08).setY(y + 0.42), tip = out.clone().multiplyScalar(len).setY(y + 0.42 - droop - len * 0.22);
        const c0 = leaf.clone().multiplyScalar(0.55 + f * 0.35), c1 = leaf.clone().multiplyScalar(0.95 + f * 0.4);
        if (snowy) { c0.lerp(snow, 0.12); c1.lerp(snow, 0.5); }
        const n0 = out.clone().multiplyScalar(0.35).add(UP).normalize(), n1 = out.clone().add(UP).normalize();
        for (const s of [-1, 1]) {                                // 軸で折った2枚（横から見ても厚みがある）
          const e0 = root.clone().addScaledVector(sd, s * len * 0.2); e0.y -= 0.18;
          const e1 = tip.clone().addScaledVector(sd, s * len * 0.42); e1.y -= 0.3;
          const vm = 0.75, ve = s < 0 ? BOUGH[1] : BOUGH[3];
          B.quad([root, n0, c0, BOUGH[0], vm], [e0, n0, c0, BOUGH[0], ve], [e1, n1, c1, BOUGH[2], ve], [tip, n1, c1, BOUGH[2], vm]);
        }
      }
    }
    // てっぺん
    const top = 2.0 + tiers * (v ? 0.78 : 0.95) + 0.85, c = leaf.clone().multiplyScalar(1.15);
    if (snowy) c.lerp(snow, 0.4);
    for (let i = 0; i < 3; i++) {
      const a = i * 2.09, out = new V3(Math.cos(a), 0, Math.sin(a)), n = out.clone().add(UP).normalize(), lo = top - 1.9;
      B.tri([out.clone().multiplyScalar(0.62).setY(lo), n, c, 0.02, 0.6], [new V3(0, top, 0), n, c, 0.48, 0.75], [out.clone().multiplyScalar(-0.1).setY(lo), n, c, 0.02, 0.9]);
    }
    return B.done();
  }

  // 広葉樹: 曲がった幹と太い枝、葉の塊（芯の多面体と、まわりの葉の板）
  function broad(v, leaf, bark) {
    const B = builder();
    const clumps = v ? [[0, 4.5, 0, 1.5], [1.35, 3.6, 0.5, 1.15], [-1.25, 4.0, -0.2, 1.2], [0.1, 3.5, -1.3, 1.0], [-0.4, 5.4, 0.3, 1.0]]
      : [[0.2, 4.2, 0, 1.75], [-1.3, 3.5, 0.6, 1.1], [1.3, 3.9, -0.5, 1.2], [0.1, 5.3, 0.1, 1.1]];
    const fork = new V3(v ? 0.2 : -0.15, 2.3, 0.05);
    limb(B, new V3(0, 0, 0), fork, 0.38, 0.22, 7, bark);
    for (const [x, y, z, r] of clumps) limb(B, fork, new V3(x * 0.8, y - r * 0.2, z * 0.8), 0.17, 0.05, 4, bark);
    clumps.forEach(([x, y, z, r], k) => {
      const C = new V3(x, y, z), tone = leaf.clone().multiplyScalar(0.82 + (k % 3) * 0.14);
      const shade = q => tone.clone().multiplyScalar(0.55 + 0.6 * Math.max(0, Math.min(1, (q.y - y) / r * 0.55 + 0.55)));
      const normal = q => q.clone().sub(C).normalize().add(new V3(0, 0.45, 0)).normalize();
      B.shape(new THREE.IcosahedronGeometry(r * 0.52, 0).scale(1, 0.82, 1).translate(x, y, z), SOLID, q => shade(q).multiplyScalar(0.75), normal);
      const cards = Math.round(r * 7);
      for (let i = 0; i < cards; i++) {
        const t = (i + 0.5) / cards * 1.8 - 0.9, a = i * 2.4 + k + v, q = Math.sqrt(1 - t * t);
        const dir = new V3(Math.cos(a) * q, t * 0.85, Math.sin(a) * q), at = C.clone().addScaledVector(dir, r * 0.72), size = r * (0.6 + hash(v + 5, k, i) * 0.25);
        const side = new V3().crossVectors(dir, new V3(0.2, 1, 0.1)).normalize().multiplyScalar(size), up = new V3().crossVectors(side, dir).normalize().multiplyScalar(size);
        const p = (sx, sy) => { const w = at.clone().addScaledVector(side, sx).addScaledVector(up, sy); return [w, normal(w), shade(w), sx < 0 ? CLUMP[0] : CLUMP[2], sy < 0 ? CLUMP[1] : CLUMP[3]]; };
        B.quad(p(-1, -1), p(1, -1), p(1, 1), p(-1, 1));
      }
    });
    return B.done();
  }

  // 枯れ木: 幹と、二股に分かれる枝
  function dead(v, color) {
    const B = builder();
    const top = new V3(v ? 0.3 : -0.2, 4.4, v ? -0.15 : 0.2);
    limb(B, new V3(0, 0, 0), top, 0.32, 0.07, 6, color);
    for (let i = 0; i < 5; i++) {
      const a = i * 2.4 + v * 1.3, y = 1.9 + i * 0.5, len = 1.7 - i * 0.18;
      const from = top.clone().multiplyScalar(y / 4.4), to = from.clone().add(new V3(Math.cos(a) * len, len * (0.45 + hash(v, i, 31) * 0.4), Math.sin(a) * len));
      limb(B, from, to, 0.1, 0.03, 4, color);
      const mid = from.clone().lerp(to, 0.6);
      limb(B, mid, mid.clone().add(new V3(Math.cos(a + 1.4) * len * 0.45, len * 0.45, Math.sin(a + 1.4) * len * 0.45)), 0.05, 0.015, 3, color);
    }
    return B.done();
  }

  // 木の形（種類ごとに2つ）と材質。返り: { geos: [[針葉樹a, b], [広葉樹a, b], [枯れ木a, b]], mat }
  function trees(stage) {
    const leaf = lin(stage.leaf || 0x3d5a26), leaf2 = lin(stage.leaf2 || 0x4f6a30), bark = lin(0x6a5240), deadC = lin(0x776a5e);
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, map: atlas(), alphaTest: 0.42, side: THREE.DoubleSide, roughness: 1 });
    mat.color.setScalar(1.45);                                    // 模様の灰色で暗くなる分を戻す
    mat.onBeforeCompile = sh => {
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);')     // 裏から見ても暗くしない
        .replace('#include <alphatest_fragment>', 'diffuseColor.a *= 1.0 + 0.35 * max(0.0, log2(length(fwidth(vUv * 512.0))));\n#include <alphatest_fragment>');   // 遠くで葉がすけて消えないように
    };
    mat.customProgramCacheKey = () => 'tktree';
    return { geos: [[0, 1].map(v => conifer(v, leaf, bark, stage.snowy)), [0, 1].map(v => broad(v, leaf2, bark)), [0, 1].map(v => dead(v, deadC))], mat };
  }

  return { sky, ridge, farForest, trees };
})();
