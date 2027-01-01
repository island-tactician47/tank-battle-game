// 戦車戦 - 時間帯と天気。戦場（stages.js）はそのままで、空・霧・光・降るものだけを上から重ねる
//  決め方は戦場の配置の種から（乱数を増やさないので、配置も日替わりの中身も変わらない。通信プレイは両方同じになる）
//  史実の固定地図は、戦いごとに決めた時刻と天気を掛ける（history.js の skyOf）。lit: 雲と日の明るさ。sight: AI が見つけられる距離（人も霧で見えないので、同じだけ縮める）
window.TK = window.TK || {};

TK.weather = (function () {
  const HEMI = [0xdfeaff, 0x6a604c, 0.95];
  const KINDS = {
    clear: { name: '晴れ', power: 1.35, hemi: HEMI, off: [60, 100, 35] },
    dusk: { name: '夕焼け', sky: 0xd9906a, sun: 0xff9a52, power: 1.3, hemi: [0xc4a6c4, 0x6a4632, 0.75], off: [95, 42, 35], lit: 0.85 },
    night: { name: '夜', sky: 0x1b2740, sun: 0x93acec, power: 0.6, hemi: [0x7186b8, 0x2a2e38, 0.72], off: [60, 100, 35], lit: 0.22 },
    rain: { name: '雨', sky: 0x7c878f, sun: 0xc8d2dc, power: 0.55, hemi: [0xc2ccd6, 0x54524a, 0.95], off: [60, 100, 35], lit: 0.55, near: 0.7, far: 0.85,
      fall: { n: 1400, len: 1.1, vel: [3, -26, 1], color: 0xc2d2e0, alpha: 0.42 } },
    blizzard: { name: '吹雪', sky: 0xaab6c4, sun: 0xdfe8f4, power: 0.42, hemi: [0xc8d4e4, 0x767c88, 0.85], off: [60, 100, 35], lit: 0.6, fog: [45, 360], sight: 320,
      fall: { n: 3000, len: 0.3, vel: [15, -5, 6], color: 0xffffff, alpha: 0.85, sway: 3 } },
    sand: { name: '砂嵐', sky: 0xc4a574, sun: 0xf2d9a4, power: 0.8, hemi: [0xf0dcb4, 0x7a6038, 0.9], off: [60, 100, 35], lit: 0.45, fog: [45, 360], sight: 320,
      fall: { n: 1800, len: 0.7, vel: [24, -1.2, 9], color: 0xe2c48c, alpha: 0.4, sway: 2 } }
  };
  const OK = /^(plain|forest|marsh|town|night_town|desert|snow|takasaki|isesaki|base|port|bridge|trench|valley|zone\w*|(beacon|core)_\w+|\w+_field)$/;
  const wet = st => st.snowy ? 'blizzard' : st.ground === 'sand' ? 'sand' : 'rain';
  // この戦場で選べる天気
  const allowed = key => OK.test(key) && TK.STAGES[key] ? TK.STAGES[key].night ? ['night'] : ['clear', 'dusk', 'night', wet(TK.STAGES[key])] : ['clear'];
  // おまかせ: 晴れ 55%・夕焼け 15%・夜 10%・雨（雪は吹雪、砂は砂嵐）20%
  function pick(key, seed, want) {
    const list = allowed(key);
    if (list.includes(want)) return want;
    if (list.length < 2) return list[0];
    const h = (Math.imul(seed | 0, 2654435761) >>> 8) % 100;
    return list[h < 55 ? 0 : h < 70 ? 1 : h < 80 ? 2 : 3];
  }

  let now = 'clear', drops = null, scene = null;
  const K = () => KINDS[now];
  // 戦場の見た目に天気を重ねたもの（world.js の空と霧）
  function look(stage) {
    const k = K();
    if (now === 'clear') return stage;
    const fog = k.fog || [stage.fog[0] * (k.near || 1), stage.fog[1] * (k.far || 1)];
    return Object.assign({}, stage, { sky: k.sky, sun: k.sun, fog, lit: k.lit });
  }
  function clear() {
    if (!drops) return;
    scene.remove(drops.mesh); drops.mesh.geometry.dispose(); drops.mesh.material.dispose(); drops = null;
  }
  const BOX = [56, 26, 56];
  // 天気を切り替える。降るものはカメラの周りだけ（線をまとめて1回で描く）
  function set(sc, key) {
    clear(); scene = sc; now = KINDS[key] ? key : 'clear';
    const f = K().fall;
    if (!f) return;
    const n = matchMedia('(pointer:coarse)').matches ? f.n >> 1 : f.n;
    const at = new Float32Array(n * 3), pos = new Float32Array(n * 6);
    for (let i = 0; i < n * 3; i++) at[i] = Math.random() * BOX[i % 3];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    const mesh = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: f.color, transparent: true, opacity: f.alpha, depthWrite: false, fog: false }));
    mesh.frustumCulled = false; mesh.renderOrder = 3;
    scene.add(mesh);
    drops = { mesh, at, n, t: 0 };
  }
  const wrap = (v, size) => ((v % size) + size) % size;
  // 毎フレーム。zoom: 照準鏡の中は半分に減らす
  function update(camera, dt, zoom) {
    if (!drops) return;
    const f = K().fall, v = f.vel, speed = Math.hypot(v[0], v[1], v[2]), c = camera.position, at = drops.at, p = drops.mesh.geometry.attributes.position.array;
    const n = zoom ? drops.n >> 1 : drops.n, t = drops.t += dt;
    for (let i = 0; i < n; i++) {
      const sway = f.sway ? Math.sin(t * 2.3 + i) * f.sway * dt : 0;
      at[i * 3] += v[0] * dt + sway; at[i * 3 + 1] += v[1] * dt; at[i * 3 + 2] += v[2] * dt - sway;
      for (let a = 0; a < 3; a++) {
        const base = c.getComponent(a) - BOX[a] * (a === 1 ? 0.4 : 0.5), x = base + wrap(at[i * 3 + a] - base, BOX[a]);
        p[i * 6 + a] = x; p[i * 6 + 3 + a] = x - v[a] / speed * f.len;
      }
    }
    drops.mesh.geometry.setDrawRange(0, n * 2);
    drops.mesh.geometry.attributes.position.needsUpdate = true;
  }
  return { KINDS, allowed, pick, set, look, update, get now() { return now; }, get kind() { return K(); } };
})();
