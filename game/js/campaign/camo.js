// 戦車戦 - 現金で買える迷彩（見た目だけで、性能は変わらない）。一度買えば、持っているどの車両にも塗れる
//  持っている迷彩は進み具合の camos、車両に塗った迷彩は車庫の1両ごとの camo
window.TK = window.TK || {};

TK.camo = (function () {
  // mode: 0 まだら、1 しま、2 四角の細かい模様、3 角ばった切り抜き。base は地の色、a・b は模様の色
  const LIST = [
    { id: 'sand', name: '砂漠色', price: 2000, mode: 0, base: 0xc2a46c, a: 0xa8844e, b: 0xd6bd8a },
    { id: 'forest', name: '森林まだら', price: 3000, mode: 0, base: 0x4d5a2e, a: 0x2b2f1c, b: 0x6e5230 },
    { id: 'winter', name: '冬季の白', price: 5000, mode: 0, base: 0xe4e6e2, a: 0xc3c9c8, b: 0x8d9391 },
    { id: 'urban', name: '市街の灰色', price: 8000, mode: 2, base: 0x8b9096, a: 0x4c5157, b: 0xc2c6ca },
    { id: 'tiger', name: '虎じま', price: 12000, mode: 1, base: 0xc08a3a, a: 0x1d1a14, b: 0x1d1a14 },
    { id: 'digital', name: '電子迷彩', price: 20000, mode: 2, base: 0x6d7446, a: 0x333b24, b: 0xa99a6c },
    { id: 'splinter', name: '切り紙迷彩', price: 30000, mode: 3, base: 0x7f8a72, a: 0x3a4438, b: 0xb9b08c },
    { id: 'night', name: '夜戦の黒', price: 50000, mode: 0, base: 0x23262b, a: 0x101215, b: 0x343a44 },
    { id: 'crimson', name: '真紅', price: 100000, mode: 1, base: 0xa01c1c, a: 0x2a0a0a, b: 0x2a0a0a },
    { id: 'gold', name: '黄金', price: 500000, mode: 0, base: 0xd8ad33, a: 0xc4952a, b: 0xecca5c, metal: 0.55 }
  ];
  const get = id => LIST.find(c => c.id === id) || null;
  const owned = () => TK.campaign.state().camos || [];
  function buy(id) {
    const c = get(id), st = TK.campaign.state();
    if (!c || owned().includes(id)) return true;
    if (st.money < c.price) return '資金が足りません';
    st.money -= c.price; st.camos = owned().concat(id); TK.campaign.save(); return true;
  }
  // camo が '' なら元の塗装に戻す
  function set(uid, id) {
    const g = TK.campaign.tankOf(uid);
    if (!g || id && !owned().includes(id)) return '持っていない迷彩です';
    if (id) g.camo = id; else delete g.camo;
    TK.campaign.save(); return true;
  }

  // 買う前に見られるように、その車両に塗った絵を描く。形を読み込んでいる間は ''（読めたら done を呼ぶ）
  let renderer = null;
  const cache = {}, ready = {};
  function preview(tank, id, done) {
    const key = tank + ':' + id;
    if (cache[key]) return cache[key];
    if (!ready[tank]) { TK.models.loadNear(tank).then(() => { ready[tank] = true; done(); }); return ''; }
    if (!renderer) {
      try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); }
      catch (e) { return null; }                       // 2つ目の描画を作れない端末では、見本なしにする
      renderer.setSize(480, 280, false); renderer.outputEncoding = THREE.sRGBEncoding;
    }
    const scene = new THREE.Scene(), sun = new THREE.DirectionalLight(0xffffff, 0.95);
    sun.position.set(5, 8, 6); scene.add(sun, new THREE.HemisphereLight(0xdfeaff, 0x6b6450, 0.75));
    const v = TK.models.build(tank); TK.models.detail(v, true); TK.models.paint(v, id); scene.add(v.root);
    const box = new THREE.Box3().setFromObject(v.root), mid = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
    const cam = new THREE.PerspectiveCamera(28, 480 / 280, 0.1, 500), far = Math.max(size.x, size.z, size.y * 2) * 1.75;
    cam.position.set(mid.x + far * 0.62, mid.y + far * 0.4, mid.z + far * 0.68); cam.lookAt(mid);
    renderer.render(scene, cam);
    for (const m of new Set(v.meshes.map(x => x.material))) m.dispose();
    return (cache[key] = renderer.domElement.toDataURL());
  }
  // 戦いの間は見本を描く道具を手放す（スマホのメモリのため）
  function release() { if (renderer) { renderer.dispose(); renderer.forceContextLoss(); renderer = null; } }
  return { LIST, get, owned, buy, set, preview, release };
})();
