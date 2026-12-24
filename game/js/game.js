// 戦車戦 - 画面（メニュー・描画・照準カメラ・情報表示）
window.TK = window.TK || {};

TK.game = (function () {
  const V3 = THREE.Vector3, W = TK.world, B = TK.combat, C = TK.controls, FX = TK.fx, A = TK.audio;
  const $ = id => document.getElementById(id);
  let renderer, scene, camera, sun, mini;
  const views = new Map();
  const cam = { yaw: 0, pitch: -0.08 };
  let camp = null, campDone = false;      // キャンペーン・史実モードの出撃中はその設定（自由戦では null）。史実は camp.history がある
  let running = false, paused = false, last = 0, acc = 0, spectate = null, msgTimer = 0, hurtTimer = 0, hurtAng = 0, dustT = 0, endTimer = 0, salvoHit = { from: null, at: 0, dmg: 0 };
  const sel = { mode: 'team', stage: 'plain', size: 5, difficulty: 'normal', era: 'ww2', nation: 'de', tank: 'tiger', enemyNation: '', boss: 'yamato' };

  // ------------------------------------------------ 準備
  function init() {
    renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(62, 1, 0.3, 1500);
    scene.add(new THREE.HemisphereLight(0xdfeaff, 0x6a604c, 0.95));
    sun = new THREE.DirectionalLight(0xfff1d6, 1.35);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1536, 1536);
    const s = sun.shadow.camera; s.left = s.bottom = -45; s.right = s.top = 45; s.near = 10; s.far = 260;
    sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
    scene.add(sun, sun.target);
    mini = $('mini').getContext('2d');
    FX.init(scene);
    C.init();
    C.hooks.canLock = () => running && !paused && B.state === 'fight' && B.player && !B.player.dead;
    C.hooks.onLockLost = () => { if (C.hooks.canLock()) pause(true); };
    TK.campaignUI.init(); TK.historyUI.init(); TK.siegeUI.init(); TK.transferUI.init();
    orders();
    events();
    menu();
    if (!open('team')) TK.campaignUI.open();            // まだキャンペーンだけのときは、始めからキャンペーンの画面
    resize(); addEventListener('resize', resize);
    document.addEventListener('visibilitychange', () => { if (document.hidden && running) pause(true); });
    requestAnimationFrame(loop);
  }
  function resize() {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    $('rotate').classList.toggle('show', innerHeight > innerWidth * 1.1);
  }

  // ------------------------------------------------ メニュー
  // キャンペーン以外は、決まった面数をクリアすると開く
  const open = mode => mode === 'campaign' || TK.campaign.state().cleared >= TK.CAMPAIGN.UNLOCK[mode];
  function chips(id, items, key, onPick) {
    const el = $(id); el.innerHTML = '';
    for (const [value, label] of items) {
      const b = document.createElement('button');
      b.textContent = label; b.dataset.v = value;
      if (String(sel[key]) === String(value)) b.className = 'on';
      if (key === 'mode' && !open(value)) { b.disabled = true; b.textContent = '🔒 ' + label + '（' + TK.CAMPAIGN.UNLOCK[value] + '面クリア）'; b.className = ''; }
      b.onclick = () => { sel[key] = value; if (onPick) onPick(); menu(); };
      el.appendChild(b);
    }
  }
  function menu() {
    if (sel.mode === 'campaign') { sel.mode = 'team'; TK.campaignUI.open(); }   // キャンペーンは別の画面
    if (sel.mode === 'history') { sel.mode = 'team'; TK.historyUI.open(); }     // 史実モードも別の画面
    if (sel.mode === 'siege') { sel.mode = 'team'; TK.siegeUI.open(); }         // 迎撃戦も別の画面
    if (!open(sel.mode)) sel.mode = 'team';             // キャンペーンをやり直すとまた閉じる
    chips('mMode', [['team', 'チーム戦'], ['solo', '単独戦（5ウェーブ）'], ['raid', 'VS大和'], ['campaign', 'キャンペーン'], ['siege', '迎撃戦'], ['history', '史実モード']], 'mode');
    const raid = sel.mode === 'raid';
    // チーム戦と単独戦は、キャンペーンの車庫にある戦車だけ（VS大和は全車両）
    let list;
    if (raid) list = TK.TANKS.filter(t => t.nation === sel.nation && t.era === sel.era);
    else {
      const c = TK.campaign, st = c.state();
      list = Array.from(new Set(st.garage.map(g => g.id)), id => TK.byId[id]);      // 限定車両も出撃できる
      if (!list.some(t => t.id === sel.tank)) sel.tank = c.tankOf(st.player).id;
      sel.era = TK.byId[sel.tank].era; sel.nation = TK.byId[sel.tank].nation;   // VS大和へ切り替えても同じ戦車のまま
    }
    if (!list.some(t => t.id === sel.tank)) sel.tank = list[0].id;
    $('rowEra').hidden = !raid; $('rowNation').hidden = !raid; $('ownNote').hidden = raid;
    if (raid && sel.size > 8) sel.size = 8;            // 浜に並べられるのは8両まで
    chips('mSize', raid ? [[3, '3両'], [5, '5両'], [8, '8両']] : [[3, '3対3'], [5, '5対5'], [8, '8対8'], [30, '30対30']], 'size');
    $('rowSize').hidden = sel.mode === 'solo';
    chips('mStage', Object.entries(TK.STAGES).filter(([, v]) => !v.raid && !v.hidden).map(([k, v]) => [k, v.name]), 'stage');
    chips('mBoss', Object.values(TK.BOSSES).map(b => [b.id, b.name + (b.second ? '（2戦目・強い）' : '')]), 'boss');
    $('rowBoss').hidden = !raid; $('rowStage').hidden = raid; $('rowFoe').hidden = raid;
    chips('mDiff', [['easy', 'やさしい'], ['normal', 'ふつう'], ['hard', 'むずかしい']], 'difficulty');
    chips('mEra', Object.entries(TK.ERAS), 'era');
    chips('mNation', Object.entries(TK.NATIONS), 'nation');
    chips('mFoe', [['', 'おまかせ']].concat(Object.entries(TK.NATIONS)), 'enemyNation');
    chips('mTank', list.map(t => [t.id, t.name]), 'tank');
    const t = TK.byId[sel.tank];
    const bar = (label, v, max, text) => '<div class="stat"><span>' + label + '</span><em><i style="width:' + Math.min(100, v / max * 100) + '%"></i></em><b>' + text + '</b></div>';
    $('spec').innerHTML = '<h3>' + t.name + '<small>' + TK.NATIONS[t.nation] + '・' + t.year + '年</small></h3>' +
      bar('主砲', t.cal, 125, t.cal + 'mm') + bar('貫徹', t.pen, 800, String(t.pen)) + bar('正面装甲', t.armor[3], 950, String(t.armor[3])) +
      bar('速度', t.kmh, 72, t.kmh + 'km/h') + bar('装填', 9 - t.reload, 7, t.reload.toFixed(1) + '秒') + bar('重量', t.ton, 65, t.ton + 't');
    const free = open('team');
    for (const el of document.querySelectorAll('#menu .row:not(#rowMode), #spec')) el.classList.toggle('shut', !free);
    $('go').textContent = free ? '出撃' : 'キャンペーンへ';
  }

  // ------------------------------------------------ 出来事
  // 車両の形と材質は共有なので残し、1両ごとに作った目印と焼けた材質だけ捨てる
  const wreck = new THREE.MeshStandardMaterial({ color: 0x1c1a18, roughness: 1 });
  // 部隊長の黄色の輪（どの向きから見ても丸いようにスプライト。絵は全部で1枚）
  let ringMat = null;
  function ringSprite() {
    if (!ringMat) {
      const c = document.createElement('canvas'); c.width = c.height = 64;
      const x = c.getContext('2d'); x.strokeStyle = '#ffe000'; x.lineWidth = 9; x.beginPath(); x.arc(32, 32, 26, 0, Math.PI * 2); x.stroke();
      ringMat = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true, fog: false });
    }
    const s = new THREE.Sprite(ringMat); s.scale.setScalar(2.3); s.renderOrder = 5;
    return s;
  }
  function drop(v) { scene.remove(v.root); v.marker.geometry.dispose(); v.marker.material.dispose(); if (v.hullMat) v.hullMat.dispose(); if (v.bar) { v.bar.material.map.dispose(); v.bar.material.dispose(); } }
  function events() {
    B.on.world = () => {
      for (const v of views.values()) drop(v);
      views.clear(); FX.clear(); TK.raidView.detach(); TK.missionView.detach(); TK.foeView.clear();
      W.build(scene);
      sun.color.setHex(W.stage.sun);
    };
    B.on.spawn = t => {
      const v = TK.models.build(t.id);
      TK.models.loadNear(t.id);
      v.marker = marker(t);
      v.root.add(v.marker);
      if (!t.isPlayer) { v.bar = hpBar(); v.root.add(v.bar); }   // 自分の耐久は左上に出ている
      views.set(t, v); scene.add(v.root);
    };
    B.on.remove = t => { const v = views.get(t); if (v) { drop(v); views.delete(t); } };
    const vol = p => Math.max(0, 1 - camera.position.distanceTo(p) / 320);
    B.on.fire = (t, pos, dir) => {
      const big = t.spec.foe === 'fort' || t.spec.foe === 'train' || t.spec.foe === 'dora';
      FX.muzzle(pos, dir, (0.6 + t.spec.cal / 160) * (big ? 1.6 : 1));
      if (big) A.heavy(Math.max(0.3, vol(pos))); else A.cannon(t.isPlayer ? 1 : vol(pos) * 0.8);
    };
    B.on.impact = (p, kind) => {
      if (B.mode === 'raid') {                                            // VS大和: 海に落ちた弾は水しぶき、艦の主砲は大きな爆発
        if (kind === 'ground' && p.y <= W.SEA + 0.15) kind = 'water';
        TK.raidView.impact(p, kind);
        if (kind === 'big' || kind === 'bigwater') { A.boom(Math.max(0.35, vol(p))); return; }
      } else FX.impact(p, kind);
      if (kind === 'ground' || kind === 'water') A.thud(vol(p)); else A.clang(vol(p));
    };
    B.on.boss = b => TK.raidView.attach(scene, b);
    B.on.bossFire = (kind, turrets) => { TK.raidView.mainFire(turrets); A.boom(0.6); banner('大和型の主砲！ 赤い円から離れろ', 1.6); };
    B.on.shipHit = (from, r) => {
      if (!from.isPlayer) return;
      say({ pen: '命中！', partial: '浅い', bounce: '弾かれた' }[r.kind] + ' ' + r.part.name + ' −' + r.dmg, r.kind);
      if (r.broke) feed('★ ' + r.part.name + ' 破壊', 'good');
    };
    B.on.sunk = b => { banner(b.spec.name + ' 撃沈！', 3); A.boom(1); };
    B.on.hit = (t, from, r) => {
      const hv = views.get(t); if (hv) TK.hitfx.mark(hv, t, r);
      const face = { front: '正面', side: '側面', rear: '背面', top: '上面' }[r.face];
      const word = { pen: '貫通！', partial: '浅い', bounce: '跳弾' }[r.kind];
      if (from.isPlayer) { t.shotAt = B.time; }
      if (from.isPlayer) say(word + ' ' + face + ' −' + r.dmg, r.kind);
      if (t.isPlayer) {
        const same = salvoHit.from === from && B.time - salvoHit.at < 2;               // 斉射の連続した被弾は合計で出す
        salvoHit = { from, at: B.time, dmg: (same ? salvoHit.dmg : 0) + r.dmg };
        say(from.spec.name + (r.arty ? ' の砲撃' : ' の弾') + 'を受けた −' + salvoHit.dmg, 'pen');   // 何にやられたかを必ず出す
        hurtTimer = 1.2;
        hurtAng = Math.atan2(from.pos.x - t.pos.x, from.pos.z - t.pos.z);
      }
    };
    // 自走砲: 撃った音と煙。落ちる所の印や文字の警告は出さない。弾と音で分かるようにする
    B.on.artyFire = a => {
      const at = new V3(a.sx, a.sy, a.sz);
      if (a.salvo) { TK.foeView.rocket(FX, at); A.rocket(Math.max(0.3, vol(at))); return; }
      TK.foeView.launch(FX, at); A.heavy(Math.max(0.35, vol(at)));
    };
    B.on.artyBoom = a => { TK.foeView.boom(FX, a); const v = Math.max(0.3, vol(TK.foeView.point(a))); if (a.salvo) A.thud(v); else A.boom(v); };
    B.on.kill = (t, from) => {
      FX.explode(t.pos.clone()); A.boom(t.isPlayer ? 1 : vol(t.pos));
      const v = views.get(t);
      if (v) {
        for (const m of v.meshes) m.material = wreck;
        v.turret.rotation.z = (Math.random() - 0.5) * 0.25; v.turret.position.y += 0.06; v.gun.rotation.x = 0.12;
        v.marker.visible = false;
        TK.hitfx.kill(v, t);
      }
      feed((from.isPlayer ? '★ ' : '') + from.spec.name + ' → ' + t.spec.name + ' 撃破', t.team === 0 ? 'bad' : 'good');
      if (B.boss) for (const p of B.boss.parts) if (p.dead && !p.told) { p.told = true; feed(p.name + ' 破壊', 'good'); }
    };
    B.on.wave = (n, count) => banner(B.mission ? '敵の増援 ' + count + ' 両が北から来る！' : '第' + n + 'ウェーブ　敵 ' + count + ' 両', 2.4);
    B.on.mission = m => TK.missionView.attach(scene, m);              // 任務の円・旗（mission/mission_view.js）
    B.on.objective = text => banner(text, 2);
    B.on.cleared = () => banner('撃退！　修理して次へ', 2.4);
    B.on.end = () => { endTimer = 2.2; };
  }
  function marker(t) {
    // 要塞砲は紫の大きいひし形、自走砲は橙の丸
    const f = t.team === 0 ? null : t.spec.foe, shape = f === 'train' ? (t.spec.role === 'loco' ? new THREE.BoxGeometry(1.1, 1.1, 1.1) : new THREE.OctahedronGeometry(0.85)) : f === 'wheeled' ? new THREE.TetrahedronGeometry(0.9) : f === 'rocket' ? new THREE.ConeGeometry(0.7, 1.4, 4).rotateX(Math.PI) : f === 'fort' ? new THREE.OctahedronGeometry(0.75) : f === 'spg' ? new THREE.SphereGeometry(0.55, 10, 8) : new THREE.ConeGeometry(0.5, 0.8, 4).rotateX(Math.PI);
    const g = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ color: f === 'train' ? (t.spec.role === 'loco' ? 0xffe14a : 0xff4fa0) : f === 'fort' ? 0xd65cff : f === 'wheeled' ? 0xa8ff40 : f === 'rocket' ? 0xff3a20 : f === 'spg' ? 0xffa02a : t.team === 0 ? 0x49b6ff : 0xff5540, depthTest: false, transparent: true, fog: false }));
    g.renderOrder = 5; g.position.y = t.spec.H + 1.9;
    g.visible = !t.isPlayer;
    return g;
  }
  // 敵と味方の頭上の耐久バー。画面上の大きさはほぼ一定
  function hpBar() {
    const c = document.createElement('canvas'); c.width = 128; c.height = 14;
    const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, depthWrite: false, transparent: true, fog: false }));
    s.renderOrder = 6; s.center.set(0.5, 0);                  // 下の端を基準に、目印のすぐ上へ
    return s;
  }
  function paintBar(v, t) {
    const b = v.bar, hp = Math.max(0, Math.ceil(t.hp));
    if (b.userData.hp === hp) return;
    b.userData.hp = hp;
    const tex = b.material.map, g = tex.image.getContext('2d'), r = Math.min(1, hp / t.spec.hp);
    g.clearRect(0, 0, 128, 14);
    g.fillStyle = 'rgba(0,0,0,.7)'; g.fillRect(0, 0, 128, 14);
    g.fillStyle = r > 0.5 ? '#6fd25a' : r > 0.25 ? '#e8b53a' : '#e5483a'; g.fillRect(3, 3, 122 * r, 8);
    tex.needsUpdate = true;
  }
  function updateBar(v, t) {
    const b = v.bar;
    const d = camera.position.distanceTo(t.pos);
    // 大人数の戦闘はバーで埋まるので、近い戦車・照準を合わせている戦車・直前に自分が当てた戦車に絞る
    b.visible = !t.dead && (views.size <= 16 || d < (camera.fov < 40 ? 300 : 120) || t === aimed || B.time - (t.shotAt || -99) < 4);
    if (!b.visible) return;
    paintBar(v, t);
    // 画面の高さに対する割合で大きさを決める（照準鏡の拡大も打ち消す）。遠い戦車ほど細くして、隣と重ならないようにする
    const unit = 2 * d * Math.tan(camera.fov * Math.PI / 360), h = unit * 0.05, w = h * 128 / 48 * Math.max(0.27, Math.min(1, 80 * Math.tan(31 * Math.PI / 180) / (d * Math.tan(camera.fov * Math.PI / 360))));   // 照準鏡では広くする
    b.scale.set(w, h * 14 / 48, 1);
    b.position.y = v.marker.position.y + 0.45 * v.marker.scale.y + 0.1;
  }
  function say(text, kind) { const el = $('msg'); el.textContent = text; el.className = 'show ' + kind; msgTimer = 1.3; }
  function feed(text, kind) {
    const d = document.createElement('div'); d.textContent = text; d.className = kind;
    $('feed').prepend(d);
    while ($('feed').children.length > 4) $('feed').lastChild.remove();
    setTimeout(() => d.remove(), 6000);
  }
  let bannerT = 0, missionT = 0, nextTip = '';
  // 負けた理由（任務ごと）
  const REASON = { idle: '自分の砲弾が1発も当たっていない', lead: '隊長車がやられ、隊は撤退した', captured: '拠点を奪われた', absent: '拠点を守り切れなかった（拠点にいた時間が足りない）', convoy: 'トラックを2台失った', late: '時間切れ', surrounded: '退路を断たれ、包囲された' };
  function banner(text, sec) { $('banner').textContent = text; $('banner').classList.add('show'); bannerT = sec; }

  // ------------------------------------------------ 開始と終了
  // opt.campaign があればキャンペーンの出撃（sel は自由戦の選択なので書き換えない）
  function start(opt) {
    if (opt && (opt.campaign || opt.history || opt.siege)) camp = opt; else if (opt) { camp = null; Object.assign(sel, opt); }
    campDone = false;
    A.unlock(); C.reset(); camera.clearViewOffset(); C.state.scope = false; $('scope').classList.remove('on');
    $('feed').innerHTML = ''; $('msg').className = ''; $('banner').classList.remove('show'); nextTip = '';
    if (camp && camp.siege) { B.start(camp); TK.siege.begin(); }
    else if (camp) B.start(Object.assign({}, camp, { seed: Math.floor(Math.random() * 1e9) + 1 }));
    else B.start({ mode: sel.mode, stage: sel.stage, size: +sel.size, difficulty: sel.difficulty, tank: sel.tank, enemyNation: sel.enemyNation, seed: sel.seed, boss: sel.boss });
    cam.yaw = 0; cam.pitch = -0.1; spectate = null; endTimer = 0; hurtTimer = 0; acc = 0;
    running = true; paused = false;
    document.body.classList.add('playing');
    $('menu').hidden = true; $('camp').hidden = true; $('hist').hidden = true; $('siege').hidden = true; $('result').hidden = true; $('pauseBox').hidden = true;
    $('myName').textContent = B.player.spec.name;
    if (camp && camp.history) banner(TK.HISTORY[camp.history.battle].name + '　' + B.mission.goal, 3.6);
    else if (camp && camp.siege) banner('迎撃戦　第1波: ' + camp.waves[0].name, 3.2);
    else if (camp) banner(TK.CAMPAIGN.STAGES[camp.campaign.stage].name + '　' + (B.mission ? B.mission.goal : '敵 ' + camp.roster.foes.length + ' 両を全滅させろ'), 3.2);
    else if (sel.mode === 'team') banner('敵チームを全滅させろ', 2.4);
    if (camp && camp.campaign) nextTip = TK.CAMPAIGN.STAGES[camp.campaign.stage].tip;   // 新しい敵が出る面は、続けて倒し方を1行
    $('mission').hidden = !B.mission; missionT = 0;
    $('orders').hidden = !(camp && camp.roster.allies.length); setOrder('follow', true);
    if (sel.mode === 'raid') banner(B.boss.spec.name + 'を撃沈せよ', 2.6);
    $('againBtn').textContent = camp ? (camp.history ? '史実モードへ' : camp.siege ? '迎撃戦の画面へ' : 'キャンペーンへ') : 'もう一度';
    C.lock();
  }
  // 迎撃戦: 勝敗が決まった後、結果が出る前に抜けても、その勝敗を数える
  function keepResult() {
    if (camp && camp.siege && !campDone && (B.state === 'win' || B.state === 'lose')) { campDone = true; TK.siege.finish(B); }
  }
  // キャンペーン中はキャンペーンの画面へ戻る（main のときはモード選択のメニューへ）
  function toMenu(main) {
    keepResult();
    const c = camp; camp = null; stop();
    if (c && !main) (c.history ? TK.historyUI.open() : c.siege ? TK.siegeUI.open() : TK.campaignUI.open()); else { menu(); $('menu').hidden = false; }
  }
  function stop() { if (scene) TK.dora.view(scene, { dora: null });
    C.unlock(); TK.foeView.clear();
    running = false; paused = false; B.state = 'idle'; A.engine(-1); TK.raidView.detach(); TK.missionView.detach(); $('mission').hidden = true; aimRing();
    document.body.classList.remove('playing');
    $('result').hidden = true; $('pauseBox').hidden = true; $('spectate').hidden = true; $('orders').hidden = true;
  }
  function pause(on) {
    if (!running) return;
    paused = on; C.reset(); $('pauseBox').hidden = !on;
    if (on) { C.unlock(); A.engine(-1); } else C.lock();
  }
  function result() {
    const win = B.state === 'win';
    $('resTitle').textContent = win ? '勝利' : '敗北';
    $('resTitle').className = win ? 'good' : 'bad';
    $('resText').textContent = '撃破 ' + B.kills + ' 両　／　' + Math.floor(B.time / 60) + '分' + Math.floor(B.time % 60) + '秒' + (B.mode === 'solo' ? '　／　第' + B.wave + 'ウェーブ' : '');
    if (camp && !campDone) {                                              // キャンペーン: 報酬・昇進・仲間の成長
      campDone = true;
      $('resText').innerHTML = (REASON[B.reason] ? REASON[B.reason] + '<br>' : '') + (camp.history ? TK.historyUI.result(TK.history.finish(B, camp.history.battle))
        : camp.siege ? TK.siegeUI.result(TK.siege.finish(B)) : TK.campaignUI.result(TK.campaign.finish(B, camp.campaign.stage)));
    }
    if (B.mode === 'raid') {
      const b = B.boss, broke = b.parts.filter(q => q.dead).length;
      $('resText').textContent = (win ? b.spec.name + ' 撃沈' : b.spec.name + ' の耐久 残り' + Math.ceil(b.hp / b.hpMax * 100) + '%') + '　／　部位の破壊 ' + broke + '　／　' + Math.floor(B.time / 60) + '分' + Math.floor(B.time % 60) + '秒';
      if (win && b.spec.id === 'yamato') { sel.boss = 'musashi'; $('againBtn').textContent = '2戦目: 武蔵へ'; }   // 大和を沈めたら武蔵へ
    }
    // 撃破されたときは、何にやられたかを結果にも出す
    const P = B.player, by = P && P.dead && P.lastHitBy;
    if (by && by.spec) $('resText').insertAdjacentHTML('afterbegin', by.spec.name + (by.spec.arty ? ' の砲撃' : ' の弾') + 'で撃破された<br>');
    C.unlock();
    $('result').hidden = false;
    A.engine(-1);
  }

  // ------------------------------------------------ キャンペーンの仲間への命令（ボタンと 1・2・3 キー）
  function setOrder(kind, quiet) {
    if (!TK.squad.ORDERS[kind]) return;
    if (B.state === 'fight' && B.lead) TK.squad.order(kind);
    for (const b of $('orders').children) b.classList.toggle('on', b.dataset.o === kind);
    if (!quiet) banner('命令: ' + TK.squad.ORDERS[kind], 1.2);
  }
  function orders() {
    for (const b of $('orders').children) b.addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); setOrder(b.dataset.o); });
    addEventListener('keydown', e => {
      if (!camp || !running || paused || $('orders').hidden) return;
      const k = { Digit1: 'follow', Digit2: 'hold', Digit3: 'charge' }[e.code];
      if (k) setOrder(k);
    });
  }

  // ------------------------------------------------ 照準カメラ
  const look = new V3();
  let aimed = null;                        // 照準の先にある戦車
  function aimPoint(t) {
    const from = camera.position, start = from.distanceTo(t.pos) + 3;
    const a = from.clone().addScaledVector(look, C.state.scope ? 4 : start), b = from.clone().addScaledVector(look, B.mode === 'raid' ? 1000 : 600);
    let k = W.rayWorld(a, b);
    if (B.mode === 'raid') k = Math.min(k, TK.raid.ray(a, b));
    aimed = null;
    for (const o of B.tanks) {
      if (o === t) continue;
      const h = B.hitTank(o, a, b);
      if (h && h.t < k) { k = h.t; aimed = o; }
    }
    return a.lerp(b, Math.min(1, k));
  }
  function placeCamera(dt) {
    const p = B.player;
    let t = p;
    if (p && p.dead) {
      if (!spectate || spectate.dead) spectate = B.tanks.find(o => o.team === 0 && !o.dead) || p;
      t = spectate;
    }
    if (!t) return;
    const zoom = C.state.scope && t === p && !p.dead;
    if (p && p.dead) { C.state.scope = false; const mine = views.get(p); if (mine) for (const m of mine.meshes) m.visible = true; }
    const fov = zoom ? 22 : 62;
    camera.fov += (fov - camera.fov) * Math.min(1, dt * 12); camera.updateProjectionMatrix();
    const sens = 0.0052 * camera.fov / 62 * (900 / Math.max(500, innerWidth));
    cam.yaw -= C.state.look.x * sens;
    cam.pitch = Math.max(-0.55, Math.min(0.4, cam.pitch - C.state.look.y * sens));
    C.state.look.x = C.state.look.y = 0;
    look.set(Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(cam.yaw) * Math.cos(cam.pitch));
    const v = views.get(t);
    if (zoom) {
      camera.position.copy(t.pos); camera.position.y += t.spec.H + 0.45;
      if (v) for (const m of v.meshes) m.visible = false;
    } else {
      if (v) for (const m of v.meshes) m.visible = true;
      const pivot = new V3(t.pos.x, t.pos.y + t.spec.H + 1.3, t.pos.z);
      const want = pivot.clone().addScaledVector(look, -13);
      want.y += 1.2;
      const low = new V3(t.pos.x, t.pos.y + t.spec.H * 0.8, t.pos.z);
      const k = W.rayObstacles(pivot, want);
      if (k <= 1) want.lerpVectors(pivot, want, Math.max(0.1, k - 0.06));
      // 建物が車体を隠すか、カメラのすぐ下にあるときは近寄る
      const under = new V3();
      for (let i = 0; i < 8 && (W.rayObstacles(low, want) <= 1 || W.rayObstacles(want, under.copy(want).setY(want.y - 4.5)) <= 1); i++) want.lerp(pivot, 0.22);
      want.y = Math.max(want.y, W.height(want.x, want.z) + 0.8);
      camera.position.copy(want);
    }
    camera.lookAt(camera.position.clone().add(look));
    sun.position.set(t.pos.x + 60, t.pos.y + 100, t.pos.z + 35); sun.target.position.copy(t.pos);
  }

  // 自分が自走砲のときの着弾点の輪（緑は撃てる、赤は車体の向きを変える必要がある）
  let artyRing = null;
  function aimRing() {
    const p = B.player, on = running && B.state === 'fight' && p && !p.dead && p.spec.arty;
    if (!on) { if (artyRing) artyRing.visible = false; return; }
    if (!artyRing) {
      artyRing = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.8, depthTest: false, fog: false }));
      artyRing.renderOrder = 4; scene.add(artyRing);
    }
    const a = TK.foes.aimAt(p);
    artyRing.visible = true; artyRing.position.set(a.x, W.height(a.x, a.z) + 0.4, a.z);
    artyRing.scale.setScalar(p.spec.arty.r);
    artyRing.material.color.setHex((p.off || 0) > 0.2 ? 0xff5040 : 0x6fff8a);
  }

  // ------------------------------------------------ 毎フレーム
  const STEP = 1 / 60;
  function tick(dt) {
    const p = B.player;
    aimed = null;                            // 撃破されて観戦中は、照準先の数値を残さない
    if (p && !p.dead) {
      const d = C.drive();
      p.input.throttle = d.y; p.input.steer = d.x;
      p.input.aim.copy(aimPoint(p));
      if ((C.state.fire || C.state.mouseFire || C.state.tap) && p.reload <= 0) p.input.fire = true;
      C.state.tap = false;
    }
    B.update(dt);
    aimRing();
  }
  // 履帯は板1枚ぶんで同じ見た目に戻るので、速いと1コマで1枚近く進んで止まって（または逆回りに）見える。
  // 見た目の進みは1コマで板の35%までに抑える
  function roll(v, t) {
    const p = v.tread.pitch, max = 0.35 * p, L = t.trackL || 0, R = t.trackR || 0, was = v.rolled || (v.rolled = { L, R }), off = v.tread.off;
    off.x = (off.x + max * Math.tanh((L - was.L) / max)) % p;
    off.y = (off.y + max * Math.tanh((R - was.R) / max)) % p;
    was.L = L; was.R = R;
    v.tread.on.value = v.detailed ? 1 : 0;
  }
  function syncViews(dt) {
    dustT -= dt;
    const emitDust = dustT <= 0; if (emitDust) dustT = 0.09;
    // 大人数の戦闘で重くならないように、細かい形にするのはカメラに近い8両まで
    const nearLimit = views.size > 8 ? Array.from(views.keys(), t => camera.position.distanceTo(t.pos)).sort((a, b) => a - b)[8] : Infinity;
    for (const [t, v] of views) {
      v.root.position.copy(t.pos); v.root.quaternion.copy(t.quat);
      // 照準鏡で拡大しているときは遠くも細かく
      // 境目で行き来しないように、戻る距離を少し遠くする
      TK.models.detail(v, camera.position.distanceTo(t.pos) < Math.min(t === aimed ? Infinity : nearLimit, (camera.fov < 40 ? 160 : 55) + (v.detailed ? 10 : 0)));   // 照準先は上限の外
      if (!t.dead) {
        if (v.tread) roll(v, t);                      // 近くの車両だけ履帯を回す
        v.turret.rotation.y = t.ty;
        v.gun.rotation.x = -t.pitch;
        v.barrel.position.z = -t.recoil * t.recoil * 0.45;
        if (emitDust && Math.abs(t.v) > 2 && camera.position.distanceTo(t.pos) < 120) {
          const back = new V3((Math.random() - 0.5) * t.spec.W, 0.3, -t.spec.L / 2 * Math.sign(t.v)).applyQuaternion(t.quat).add(t.pos);
          FX.dust(back, W.stage.high);
        }
        if (emitDust && t.hp < t.spec.hp * 0.4 && Math.random() < 0.35) FX.smoke(t.pos.clone().setY(t.pos.y + v.p.deck));
      }
      TK.hitfx.update(v, t, dt, emitDust, camera.position.distanceTo(t.pos));    // 弾痕の表示、残骸の炎と煙、飛んだ砲塔
      if (t.flag) v.marker.material.color.setHex(0xffc83a);      // 敵の旗艦は金色の大きい目印
      if (t.leader && !v.ringed) {                                // 掃討の部隊長は黄色の輪を足す
        v.ringed = true;
        v.marker.add(ringSprite());
      }
      if (v.marker.visible) v.marker.scale.setScalar(Math.max(1, camera.position.distanceTo(t.pos) / 55) * (t.flag || t.leader ? 2 : 1));
      if (v.bar) updateBar(v, t);
    }
  }
  function hud(dt) {
    const p = B.player;
    if (!p) return;
    const r = p.hp / p.spec.hp;
    $('hpBar').style.width = r * 100 + '%';
    $('hpBar').style.background = r > 0.5 ? '#6fd25a' : r > 0.25 ? '#e8b53a' : '#e5483a';
    $('hpText').textContent = p.hp + ' / ' + p.spec.hp;
    const alive = B.alive || [1, 1];
    $('count').innerHTML = B.mode === 'raid' ? '<b class="good">味方 ' + alive[0] + '</b>　<b class="bad">' + B.boss.spec.name + ' ' + Math.ceil(B.boss.hp / B.boss.hpMax * 100) + '%</b>' : B.mode === 'team' ? '<b class="good">味方 ' + alive[0] + '</b>　<b class="bad">敵 ' + alive[1] + '</b>' : 'ウェーブ ' + B.wave + '/' + B.waves + '　<b class="bad">敵 ' + alive[1] + '</b>　撃破 ' + B.kills;
    const load = 1 - p.reload / p.reloadMax;
    $('fire').style.setProperty('--load', (load * 360) + 'deg');
    $('fire').classList.toggle('ready', p.reload <= 0);
    $('fireText').textContent = p.reload <= 0 ? '発射' : p.reload.toFixed(1);
    // 砲が今向いている先
    const g = $('gunmark');
    if (!p.dead) {
      const m = B.muzzlePoint(p), d = Math.max(8, m.pos.distanceTo(p.input.aim)), tm = d / p.spec.shell;
      const end = m.pos.clone().addScaledVector(m.dir, d); end.y -= 4.9 * tm * tm;
      end.project(camera);
      g.style.display = end.z < 1 ? 'block' : 'none';
      g.style.left = (end.x * 0.5 + 0.5) * innerWidth + 'px';
      g.style.top = (-end.y * 0.5 + 0.5) * innerHeight + 'px';
      g.classList.toggle('on', p.off < 0.02);
    } else g.style.display = 'none';
    $('cross').style.display = p.dead ? 'none' : 'block';
    $('spectate').hidden = !(p.dead && B.state === 'fight');
    if (p.dead) C.unlock();                                    // 観戦中はメニューのボタンを押せるように
    document.body.classList.toggle('dead', p.dead);
    document.body.classList.toggle('scoped', C.state.scope && !p.dead);
    msgTimer -= dt; if (msgTimer <= 0) $('msg').className = '';
    bannerT -= dt; if (bannerT <= 0) { $('banner').classList.remove('show'); if (nextTip) { banner(nextTip, 4.5); nextTip = ''; } }
    hurtTimer -= dt;
    const h = $('hurt');
    h.style.opacity = Math.max(0, Math.min(1, hurtTimer));
    // 画面の上が正面。世界の角は左回りが正、画面の回転は右回りが正
    h.style.transform = 'translate(-50%,-50%) rotate(' + (cam.yaw - hurtAng) + 'rad)';
    drawMini(p);
  }
  function drawMini(p) {
    const c = mini.canvas, n = c.width, s = n / (W.HALF * 2);
    mini.clearRect(0, 0, n, n);
    mini.save();
    mini.translate(n / 2, n / 2); mini.rotate(cam.yaw);          // 見ている方向が上
    const X = x => -x * s, Y = z => -z * s;
    mini.fillStyle = 'rgba(200,200,190,.45)';
    for (const o of W.obstacles) mini.fillRect(X(o.x) - o.hx * s, Y(o.z) - o.hz * s, o.hx * 2 * s, o.hz * 2 * s);
    mini.strokeStyle = 'rgba(255,255,255,.35)'; mini.strokeRect(-n / 2, -n / 2, n, n);
    if (B.mission && B.mission.items) { mini.fillStyle = '#4dff6a'; for (const it of B.mission.items) { mini.fillRect(X(it.x) - 5, Y(it.z) - 1.5, 10, 3); mini.fillRect(X(it.x) - 1.5, Y(it.z) - 5, 3, 10); } }
    if (B.train) { mini.strokeStyle = 'rgba(70,50,40,.9)'; mini.lineWidth = 2; mini.beginPath(); mini.moveTo(-n / 2, Y(B.train.z)); mini.lineTo(n / 2, Y(B.train.z)); mini.stroke(); mini.lineWidth = 1; }
    if (B.mode === 'raid') TK.raidView.mini(mini, X, Y, W.HALF);
    for (const t of B.tanks) {
      if (t.dead) continue;
      mini.fillStyle = t.isPlayer ? '#fff' : t.team === 0 ? '#49b6ff' : t.flag ? '#ffc83a' : t.spec.foe === 'train' ? (t.spec.role === 'loco' ? '#ffe14a' : '#ff4fa0') : t.spec.foe === 'fort' ? '#d65cff' : t.spec.foe === 'rocket' ? '#40e0ff' : t.spec.foe === 'wheeled' ? '#a8ff40' : t.spec.foe === 'spg' ? '#ffa02a' : t.team === 0 ? '#49b6ff' : '#ff5540';
      if (t.leader) { mini.strokeStyle = '#ffe000'; mini.lineWidth = 2; mini.beginPath(); mini.arc(X(t.pos.x), Y(t.pos.z), 7, 0, Math.PI * 2); mini.stroke(); mini.lineWidth = 1; }
      mini.save(); mini.translate(X(t.pos.x), Y(t.pos.z)); mini.rotate(-t.heading); if (t.flag) mini.scale(1.8, 1.8);
      mini.beginPath();
      if (t.isPlayer) { mini.moveTo(0, -6); mini.lineTo(4.5, 5); mini.lineTo(-4.5, 5); } else if (t.spec.foe === 'fort' || t.spec.rail) mini.rect(-4, -4, 8, 8); else if (t.spec.foe === 'rocket') { mini.moveTo(-4, -3); mini.lineTo(4, -3); mini.lineTo(0, 5); mini.closePath(); } else if (t.spec.foe === 'spg') mini.arc(0, 0, 4, 0, Math.PI * 2);
      else { mini.moveTo(0, -5); mini.lineTo(3.5, 4); mini.lineTo(-3.5, 4); }
      mini.fill(); mini.restore();
    }
    mini.restore();
  }

  function frame(dt) {
    if (running && !paused) {
      acc = Math.min(acc + dt, 0.2);
      placeCamera(dt);
      while (acc >= STEP) { tick(STEP); acc -= STEP; }
      placeCamera(0);
      syncViews(dt);
      if (B.mode === 'raid') TK.raidView.update(dt, camera);
      if (B.mission) { TK.missionView.update(); missionT -= dt; if (missionT <= 0) { missionT = 0.25; $('mission').textContent = TK.missions.status(); } }
      TK.dora.view(scene, TK.combat); TK.foeView.update(scene, B);
      // 落ちてくる弾の音は、自分の近くに落ちるものほど大きい
      for (const a of B.arty) if (a.t >= 0 && !(a.salvo || a).heard && a.dur - a.t <= 1.8 && B.player && !B.player.dead) {
        const c = a.salvo || a;                                // 斉射は1回だけ鳴らす
        c.heard = true;
        const dx = c.x - B.player.pos.x, dz = c.z - B.player.pos.z, d = Math.hypot(dx, dz);
        A.whistle(a.dur - a.t, 1 - d / 90, d < 1 ? 0 : -Math.sin(Math.atan2(dx, dz) - cam.yaw));
      }
      FX.update(dt, B.shells);
      hud(dt);
      const p = B.player;
      A.engine(p && !p.dead && B.state === 'fight' ? Math.min(1, Math.abs(p.v) / p.spec.speed + Math.abs(p.input.steer) * 0.3) : -1);
      if (endTimer > 0) { endTimer -= dt; if (endTimer <= 0) result(); }
    } else if (!running) {
      // メニューの後ろで選んだ車両を回して見せる
      showcase(dt);
    }
    renderer.render(scene, camera);
  }
  let show = null, showId = '', showStage = '', spin = 0;
  function dropShow() { scene.remove(show.root); if (show.hullMat) show.hullMat.dispose(); }
  function showcase(dt) {
    if (showStage !== sel.stage) {
      for (const v of views.values()) drop(v);
      views.clear(); FX.clear();
      showStage = sel.stage; W.generate(sel.stage, 7); W.build(scene); sun.color.setHex(W.stage.sun);
    }
    if (showId !== sel.tank || (show && !show.root.parent)) {
      if (show) dropShow();
      show = TK.models.build(sel.tank); showId = sel.tank; scene.add(show.root);
      TK.models.loadNear(sel.tank);
    }
    TK.models.detail(show, true);
    spin += dt * 0.35;
    const y = W.height(0, 0);
    show.root.position.set(0, y, 0); show.root.rotation.y = spin;
    camera.fov = 40;
    const panel = innerWidth > innerHeight ? document.querySelector('.sheet').offsetWidth : 0;
    camera.setViewOffset(innerWidth, innerHeight, -panel / 2, 0, innerWidth, innerHeight);
    const k = Math.max(1, 1.5 / camera.aspect);
    camera.position.set(9 * k, y + 5.2 * k, 11 * k);
    camera.lookAt(0, y + 1.0, 0);
    sun.position.set(60, y + 100, 35); sun.target.position.set(0, y, 0);
  }
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.1, (now - last) / 1000 || 0.016);
    last = now;
    const playing = running;
    frame(dt);
    if (playing && show) { dropShow(); show = null; showId = ''; showStage = ''; }
  }

  return {
    init, start, toMenu, pause, sel,
    // メニューの出撃ボタン（自由戦が閉じている間はキャンペーンへ）
    go() { if (open('team')) start(); else TK.campaignUI.open(); },
    again() { keepResult(); if (camp && campDone) toMenu(); else start(camp && camp.siege ? TK.siege.battleOpt() : camp || undefined); },      // 迎撃戦のやり直しは負けに数えて編成も引き直す
    sound() {
      const label = A.toggle() ? '音 ON' : '音 OFF';
      for (const b of document.querySelectorAll('.soundBtn')) b.textContent = label;
    },
    cam, get camera() { return camera; }, get renderer() { return renderer; }
  };
})();

TK.game.init();
