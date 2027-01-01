// 戦車戦 - 車両ごとの熟練。迎撃戦・8人戦などの作戦・キャンペーンで、自分が乗った車種ごとに点がたまる。報酬は見た目と勲章だけ（性能は変わらない）
//  点 = 自分の与ダメージ（敵1両を削り切って1）＋ 自分の功績値 ＋ 勝ち2（戦っていない戦いは0）。日替わり・史実・対戦・サンドボックスは数えない
//  記録は専用の鍵に保存する（引き継ぎコードには入れない）。進み具合をやり直しても、星の勲章は二度もらえない
window.TK = window.TK || {};

TK.mastery = (function () {
  const KEY = 'tankwar.mastery.v1', WIN = 2;
  // [必要な点（累計）, 勲章, 報酬の名前]
  const STARS = [[10, 10, '称号「乗りこなし」'], [30, 20, '撃破マーク'], [70, 30, '熟練迷彩'], [150, 50, '車体の紋章'], [300, 80, '金の銘板と称号「名人」']];
  const num = (v, max) => Number.isFinite(v) && v > 0 ? Math.min(v, max) : 0;
  let cars = null;
  function load() {
    if (cars) return cars;
    cars = {};
    try {
      const d = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (d && d.cars && typeof d.cars === 'object') for (const id of Object.keys(d.cars)) {
        const c = d.cars[id];
        if (TK.byId[id] && c) cars[id] = { pts: num(c.pts, 1e7), paid: Math.floor(num(c.paid, STARS.length)) };
      }
    } catch (e) { /* 壊れた記録は最初から */ }
    return cars;
  }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ v: 1, cars })); } catch (e) { /* 保存できない端末では今回だけ */ } };
  const get = id => (Object.prototype.hasOwnProperty.call(load(), id) ? load()[id] : null) || { pts: 0, paid: 0 };
  const starsOf = pts => STARS.filter(s => pts >= s[0]).length;
  const stars = id => Math.max(get(id).paid, starsOf(get(id).pts));
  // 引き継ぎコードには、勲章を受け取り済みの星の数だけを入れる（移した先で同じ勲章を二度もらわないように。点は移らない）
  const dump = () => Object.keys(load()).filter(id => load()[id].paid).map(id => [id, load()[id].paid]);
  function restore(rows) {
    for (const [id, n] of rows) {
      const c = get(id), paid = Math.max(c.paid, n);
      load()[id] = { pts: Math.max(c.pts, paid ? STARS[paid - 1][0] : 0), paid };
    }
    save();
  }

  // 戦いの終わりに1回だけ呼ぶ。勲章は進み具合に足す（保存は呼んだ側の K.save でも行われる）
  function record(B) {
    const P = B.player;
    if (!P || !TK.byId[P.id] || B.reason === 'idle' || B.reason === 'net') return null;
    const hold = B.mission && B.mission.kind === 'hold';      // 防衛線は拠点にいるだけで功績が付くので、功績だけでは戦ったと数えない
    const dealt = num(P.dealt, 1000), merit = num(P.merit, 1000);
    if (!(dealt > 0 || P.kills > 0 || !hold && merit >= 1)) return null;
    const gain = Math.round((dealt + merit + (B.state === 'win' ? WIN : 0)) * 10) / 10;
    if (!gain) return null;
    const c = Object.assign({}, get(P.id));
    c.pts = Math.round((c.pts + gain) * 10) / 10;
    let medals = 0;
    const got = [];
    while (c.paid < starsOf(c.pts)) { medals += STARS[c.paid][1]; got.push(STARS[c.paid][2]); c.paid++; }
    load()[P.id] = c; save();
    if (medals) { TK.campaign.state().medals += medals; TK.campaign.save(); }
    return { id: P.id, gain, pts: c.pts, stars: c.paid, got, medals };
  }
  const mark = n => '★'.repeat(n) + '☆'.repeat(STARS.length - n);
  const title = id => stars(id) >= 5 ? '名人' : stars(id) >= 1 ? '乗りこなし' : '';
  // 結果の画面の行
  function lines(r) {
    if (!r) return [];
    const next = STARS[r.stars];
    const L = ['熟練 ' + TK.byId[r.id].name + ' ' + mark(r.stars) + '　+' + r.gain + '点（' + (next ? r.pts + '／' + next[0] : r.pts) + '）'];
    if (r.got.length) L.push('★ 熟練の星が増えた: ' + r.got.join('・') + '　勲章 +' + r.medals);
    return L;
  }
  // 車庫の詳しい表示
  function info(id) {
    const c = get(id), n = stars(id), next = STARS[n], t = title(id);
    return '<small>この車種の熟練（自分が乗って戦うとたまる） ' + mark(n) + (t ? '　' + t : '') + '　' + (next ? Math.floor(c.pts) + '／' + next[0] + '点（次の星: ' + next[2] + '・勲章' + next[1] + '）' : Math.floor(c.pts) + '点') + '</small>';
  }

  // ---- 自分の戦車に付ける飾り: ★2 撃破マーク（砲身の帯。砲身が無ければ砲塔の横）、★4 紋章、★5 金の銘板
  const cache = {};
  function flat(key, draw) {
    if (cache[key]) return cache[key];
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; draw(cv.getContext('2d'));
    return cache[key] = new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2 });
  }
  const emblem = gold => flat('emblem' + gold, x => {
    x.fillStyle = gold ? '#d8ad33' : '#e8e4d6'; x.beginPath(); x.arc(32, 32, 30, 0, 7); x.fill();
    x.fillStyle = '#8a1f1a'; x.beginPath();
    for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? 11 : 26; x.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); }
    x.fill();
  });
  const plate = () => flat('plate', x => { x.fillStyle = '#d8ad33'; x.fillRect(0, 16, 64, 32); x.strokeStyle = '#6d5210'; x.lineWidth = 4; x.strokeRect(3, 19, 58, 26); x.fillStyle = '#6d5210'; x.fillRect(12, 28, 40, 3); x.fillRect(18, 35, 28, 3); });
  const tally = () => flat('tally', x => { x.fillStyle = '#f1eee2'; for (let i = 0; i < 5; i++) x.fillRect(6 + i * 12, 14, 6, 36); });
  const ringMat = new THREE.MeshStandardMaterial({ color: 0xf1eee2, roughness: 0.6 });
  const shared = new THREE.PlaneGeometry(1, 1), band = new THREE.CylinderGeometry(1, 1, 0.07, 10, 1, true);
  // mesh の横の面を、左右から線を当てて探す（浮かないように）
  function onSide(mesh, side, y, z, w, h, mat) {
    const g = mesh.geometry; if (!g.boundingBox) g.computeBoundingBox();
    const probe = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    const hit = new THREE.Raycaster(new THREE.Vector3(side * 30, y, z), new THREE.Vector3(-side, 0, 0)).intersectObject(probe)[0];
    probe.material.dispose();
    if (!hit) return null;
    const m = new THREE.Mesh(shared, mat);
    const n = hit.face.normal.clone(); if (n.x * side < 0) n.negate();
    m.position.copy(hit.point).addScaledVector(n, 0.03); m.lookAt(m.position.clone().add(n)); m.scale.set(w, h, 1);
    mesh.add(m);
    return m;
  }
  function decorate(v, n) {
    const out = [];
    if (v.decor) for (const d of v.decor) d.parent.remove(d);      // 近景と遠景が入れ替わったら付け直す
    v.decor = null; v.decorN = n;
    if (n < 2) return;
    const fly = TK.byId[v.id].fly;      // ヘリは turret の節がローターなので、胴体に付ける（砲身の帯は無し）
    const turret = v.meshes[fly ? 0 : 1], barrel = v.barrel, tg = turret.geometry, bg = barrel.geometry;
    if (!tg.boundingBox) tg.computeBoundingBox();
    if (!bg.boundingBox) bg.computeBoundingBox();
    const tb = tg.boundingBox, bb = bg.boundingBox, len = bb.max.z - bb.min.z;
    // 高さは砲塔の高さから決める（形の外枠はアンテナの分だけ高くなる）
    const th = fly ? tb.max.y - tb.min.y : v.p.th, y = fly ? (tb.min.y + tb.max.y) * 0.45 : th * 0.45, z = fly ? (tb.min.z + tb.max.z) / 2 : 0, k = Math.max(0.35, Math.min(1.1, th * 0.55));
    // 砲身の先の近くの太さを測って、帯を巻く
    // 頂点は砲身の両端にしか無いことがあるので、上下から線を当てて測る
    const at = bb.max.z - 0.9, cx = (bb.min.x + bb.max.x) / 2;
    const probe = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    const cast = dir => new THREE.Raycaster(new THREE.Vector3(cx, -dir * 30, at), new THREE.Vector3(0, dir, 0)).intersectObject(probe)[0];
    const top = cast(-1), bottom = cast(1);
    probe.material.dispose();
    const r = top && bottom ? (top.point.y - bottom.point.y) / 2 : 0;
    // 砲塔の横。砲塔が細くて当たらない車両は、車体の横に付ける
    const side = (s, dz, w, h, mat) => onSide(turret, s, y, z + k * dz, k * w, k * h, mat) || onSide(v.meshes[0], s, v.p.deck * (fly ? 0.5 : 0.7), k * dz, k * w, k * h, mat);
    if (!fly && len > 1.4 && r > 0.02 && r < 0.3) for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(band, ringMat);
      ring.scale.set(r + 0.012, 1, r + 0.012);
      ring.rotation.x = Math.PI / 2; ring.position.set(cx, (top.point.y + bottom.point.y) / 2, at - i * 0.16); barrel.add(ring); out.push(ring);
    } else for (const s of [1, -1]) out.push(side(s, -0.9, 0.8, 0.5, tally()));
    if (n >= 4) for (const s of [1, -1]) out.push(side(s, 0, 0.7, 0.7, emblem(n >= 5)));
    if (n >= 5) for (const s of [1, -1]) out.push(side(s, 0.75, 0.6, 0.6, plate()));
    v.decor = out.filter(Boolean);
  }

  return { dump, restore, STARS, record, stars, title, lines, info, decorate, mark, KEY };
})();
