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
    { id: 'pink', name: 'ピンク', price: 15000, mode: 0, base: 0xe86aa0, a: 0xb83c74, b: 0xf7b6d0 },
    { id: 'digital', name: '電子迷彩', price: 20000, mode: 2, base: 0x6d7446, a: 0x333b24, b: 0xa99a6c },
    { id: 'splinter', name: '切り紙迷彩', price: 30000, mode: 3, base: 0x7f8a72, a: 0x3a4438, b: 0xb9b08c },
    { id: 'night', name: '夜戦の黒', price: 50000, mode: 0, base: 0x23262b, a: 0x101215, b: 0x343a44 },
    { id: 'crimson', name: '真紅', price: 100000, mode: 1, base: 0xa01c1c, a: 0x2a0a0a, b: 0x2a0a0a },
    { id: 'gold', name: '黄金', price: 500000, mode: 0, base: 0xd8ad33, a: 0xc4952a, b: 0xecca5c, metal: 0.55 },
    { id: 'master', name: '熟練迷彩', mastery: true, mode: 1, base: 0x2f3b4c, a: 0xc8a545, b: 0xc8a545 }      // 売らない。熟練★3の車両だけ（campaign/mastery.js）
  ];
  const get = id => LIST.find(c => c.id === id) || null;
  const owned = () => TK.campaign.state().camos || [];
  function buy(id) {
    const c = get(id), st = TK.campaign.state();
    if (!c || owned().includes(id)) return true;
    if (c.mastery) return '熟練★3の車両で使えます';
    if (c.rival) return 'ライバル敵を倒すと手に入ります';
    if (st.money < c.price) return '資金が足りません';
    st.money -= c.price; st.camos = owned().concat(id); TK.campaign.save(); return true;
  }
  const can = (g, id) => get(id) && get(id).mastery ? TK.mastery.stars(g.id) >= 3 : owned().includes(id);
  // camo が '' なら元の塗装に戻す
  function set(uid, id) {
    const g = TK.campaign.tankOf(uid);
    if (!g || id && !can(g, id)) return '持っていない迷彩です';
    if (id) g.camo = id; else delete g.camo;
    TK.campaign.save(); return true;
  }

  // ---- 車両の絵: 塗った色の絵（サムネイルと見本）と、まだ買えない車両の影
  //  画面は img に data-paint / data-preview / data-shadow を付けて描くだけ。出来た絵はその img の src に差し込む（画面は描き直さない）
  const W = 384, H = 240, BG = 0x93a0aa;                 // 大きさ・背景・向き・光は店の絵（tools/shop_img.py）と同じ
  const BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
  let renderer = null, broken = false, busy = false;
  const made = {};                                        // 'paint|chiha:sand' などの鍵 → 絵
  const stock = id => (TK.SHOPIMG && TK.SHOPIMG[id]) || BLANK;
  function tag(kind, key, cls, first) {
    const got = made[kind + '|' + key];
    return '<img class="' + (cls || '') + '" alt="" src="' + (got || first) + '"' + (got ? '' : ' data-' + kind + '="' + key + '"') + '>';
  }
  // 車庫や編成の絵。塗っていなければ店の絵のまま
  const img = (id, cls, camo) => !(TK.SHOPIMG && TK.SHOPIMG[id]) ? '' : camo && get(camo) ? tag('paint', id + ':' + camo, cls, stock(id)) : '<img class="' + (cls || '') + '" alt="" src="' + stock(id) + '">';
  // まだ買えない車両は影だけ（元の絵は出さない）
  const shadow = (id, cls) => tag('shadow', id, cls, BLANK);

  async function render(id, camo, near) {
    if (!await TK.models.loadFar(id)) return null;      // 読み込めないときは、簡易な形を描いて残さない
    if (near) await TK.models.loadNear(id);
    if (document.body.classList.contains('playing')) return null;      // 戦いが始まったら描かない（描く道具も作り直さない）
    if (!renderer) {
      try { renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); }
      catch (e) { broken = true; return null; }           // 2つ目の描画を作れない端末では、元の絵のまま
      renderer.setSize(W, H); renderer.outputEncoding = THREE.sRGBEncoding;
    }
    const scene = new THREE.Scene(); scene.background = new THREE.Color(BG);
    const sun = new THREE.DirectionalLight(0xfff1d6, 1.4); sun.position.set(5, 9, 6); scene.add(sun, new THREE.HemisphereLight(0xdfeaff, 0x6a604c, 1.05));
    const v = TK.models.build(id); if (near) TK.models.detail(v, true); TK.models.paint(v, camo); v.root.rotation.y = 0.85; scene.add(v.root);
    v.root.updateMatrixWorld(true);
    // 頂点を画面に映して、縦横とも枠に収まる距離と中心を探す
    const pts = [];
    for (const m of v.meshes) {
      const a = m.geometry.attributes.position, step = Math.max(1, Math.floor(a.count / 3000));
      for (let i = 0; i < a.count; i += step) pts.push(new THREE.Vector3().fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld));
    }
    const cam = new THREE.PerspectiveCamera(20, W / H, 0.1, 500);
    const dir = new THREE.Vector3(0, 0.29, 1).normalize(), look = new THREE.Box3().setFromPoints(pts).getCenter(new THREE.Vector3());
    let dist = 40;
    for (let k = 0; k < 6; k++) {
      cam.position.copy(look).addScaledVector(dir, dist); cam.lookAt(look); cam.updateMatrixWorld(true);
      let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
      for (const p of pts) { const q = p.clone().project(cam); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
      const th = Math.tan(10 * Math.PI / 180) * dist, right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), up = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
      look.addScaledVector(right, (x0 + x1) / 2 * th * W / H).addScaledVector(up, (y0 + y1) / 2 * th);
      dist *= Math.max((x1 - x0) / 2, (y1 - y0) / 2) / 0.92;
    }
    cam.position.copy(look).addScaledVector(dir, dist); cam.lookAt(look);
    renderer.render(scene, cam);
    for (const m of new Set(v.meshes.map(x => x.material))) m.dispose();
    return renderer.domElement.toDataURL('image/webp', 0.85);
  }
  // 店の絵の背景を外側から塗り抜き、残り（車両）を暗い1色にする
  function cut(src) {
    return new Promise((done, fail) => {
      const im = new Image();
      im.onerror = fail;
      im.onload = () => {
        const c = document.createElement('canvas'), w = c.width = im.width, h = c.height = im.height, g = c.getContext('2d');
        g.drawImage(im, 0, 0);
        const d = g.getImageData(0, 0, w, h), p = d.data, ref = [p[0], p[1], p[2]], back = new Uint8Array(w * h), todo = [];
        const visit = i => { if (!back[i] && Math.abs(p[i * 4] - ref[0]) + Math.abs(p[i * 4 + 1] - ref[1]) + Math.abs(p[i * 4 + 2] - ref[2]) < 16) { back[i] = 1; todo.push(i); } };
        for (let x = 0; x < w; x++) { visit(x); visit((h - 1) * w + x); }
        for (let y = 0; y < h; y++) { visit(y * w); visit(y * w + w - 1); }
        while (todo.length) { const i = todo.pop(), x = i % w; if (x) visit(i - 1); if (x < w - 1) visit(i + 1); if (i >= w) visit(i - w); if (i < w * (h - 1)) visit(i + w); }
        for (let i = 0; i < w * h; i++) if (!back[i]) { p[i * 4] = 28; p[i * 4 + 1] = 33; p[i * 4 + 2] = 36; }
        g.putImageData(d, 0, 0);
        done(c.toDataURL());
      };
      im.src = src;
    });
  }
  // 画面に出た順に1枚ずつ作る
  const failed = new Set();
  async function fill() {
    if (busy) return;
    busy = true;
    for (;;) {
      if (document.body.classList.contains('playing')) break;
      let next = null;
      for (const e of document.querySelectorAll('img[data-paint],img[data-preview],img[data-shadow]')) {
        const kind = e.dataset.paint ? 'paint' : e.dataset.preview ? 'preview' : 'shadow', key = kind + '|' + e.dataset[kind];
        if (made[key]) { e.src = made[key]; delete e.dataset[kind]; continue; }
        if (failed.has(key) || kind === 'shadow' && stock(e.dataset.shadow) === BLANK || kind !== 'shadow' && broken) continue;
        next = { kind, key, arg: e.dataset[kind] }; break;
      }
      if (!next) break;
      try {
        const [id, camo] = next.arg.split(':');
        const url = next.kind === 'shadow' ? await cut(stock(id)) : await render(id, camo || '', next.kind === 'preview');
        if (url) made[next.key] = url; else failed.add(next.key);
        if (!url && document.body.classList.contains('playing')) failed.delete(next.key);
      } catch (e) { failed.add(next.key); }
    }
    busy = false;
  }
  let timer = 0;
  new MutationObserver(() => { if (!timer) timer = setTimeout(() => { timer = 0; fill(); }, 0); }).observe(document.documentElement, { childList: true, subtree: true });

  // ---- 塗装の欄（車庫と編成の画面で共用）。see: 見ている迷彩（null は今の塗装、'' は元の塗装）。acts: ボタンの操作名
  function panel(g, see, acts) {
    const cur = g.camo || '', at = see === null ? cur : see, c = get(at), money = TK.campaign.state().money;
    const yen = n => n.toLocaleString('ja-JP') + ' 円';
    const chips = [{ id: '', name: '元の塗装' }].concat(LIST.filter(x => !x.rival || owned().includes(x.id))).map(x => {      // ライバルの迷彩は手に入れた分だけ
      const color = x.base === undefined ? '' : '<i style="background:linear-gradient(135deg,#' + x.base.toString(16).padStart(6, '0') + ' 55%,#' + x.a.toString(16).padStart(6, '0') + ' 55%)"></i>';
      return '<button data-act="' + acts.see + '" data-v="' + x.id + '"' + (at === x.id ? ' class="on"' : '') + '>' + color + x.name + (cur === x.id ? '✓' : '') + '</button>';
    }).join('');
    const go = at === cur ? '<button class="cGo" disabled>この塗装です</button>'
      : !at || can(g, at) ? '<button class="cGo" data-act="' + acts.set + '" data-v="' + at + '">この車両に塗る</button>'
        : c.mastery ? '<button class="cGo" disabled>熟練★3で塗れます</button>'
        : c.rival ? '<button class="cGo" disabled>ライバル「' + TK.rivals.LIST[c.rival].name + '」を倒すと手に入ります</button>'
        : '<button class="cGo" data-act="' + acts.buy + '" data-v="' + at + '"' + (money < c.price ? ' disabled' : '') + '>' + yen(c.price) + ' で買って塗る</button>';
    return '<h4>迷彩（見た目だけ。買った迷彩はどの車両にも塗れます）　資金 ' + yen(money) + '</h4>' +
      (see === null ? '<p class="dim">名前を押すと、この車両に塗った見本が出ます</p>' : broken ? '<p class="dim">この端末では見本を出せません</p>' : tag('preview', g.id + ':' + at, 'camoPic', stock(g.id))) +
      '<div class="camoList">' + chips + '</div>' + go;
  }
  // 戦いの間は絵を描く道具を手放す（スマホのメモリのため）
  function release() { if (renderer) { renderer.dispose(); renderer.forceContextLoss(); renderer = null; } }
  return { LIST, get, owned, buy, set, img, shadow, panel, release };
})();
