// 戦車戦 - 画面（メニュー・描画・照準カメラ・情報表示）
window.TK = window.TK || {};

TK.game = (function () {
  const V3 = THREE.Vector3, W = TK.world, B = TK.combat, C = TK.controls, FX = TK.fx, A = TK.audio;
  const $ = id => document.getElementById(id);
  let renderer, scene, camera, sun, mini, nukeSeen = 0;
  const views = new Map();
  const cam = { yaw: 0, pitch: -0.08 };
  let net = null;                         // 通信プレイ中はその設定（js/net/）
  let camp = null, campDone = false;      // キャンペーン・史実モードの出撃中はその設定（自由戦では null）。史実は camp.history がある
  let running = false, paused = false, last = 0, acc = 0, spectate = null, msgTimer = 0, hurtTimer = 0, hurtAng = 0, dustT = 0, shake = 0, endTimer = 0, hurtSize = 1, death = null, watched = null, faceAhead = false, salvoHit = { from: null, at: 0, dmg: 0 };
  const sel = { mode: 'team', stage: 'plain', size: 5, difficulty: 'normal', era: 'ww2', nation: 'de', tank: 'tiger', enemyNation: '' };

  // ------------------------------------------------ 準備
  let hemi = null;
  // 時間帯と天気の光を当てる（空と霧は world.js の build）
  function sky(key) {
    TK.weather.set(scene, key);
    const k = TK.weather.kind, L = k.hemi;
    sun.color.setHex(k.sun || TK.world.stage.sun); sun.intensity = k.power;
    hemi.color.setHex(L[0]); hemi.groundColor.setHex(L[1]); hemi.intensity = L[2];
  }
  function init() {
    renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(62, 1, 0.3, 1500);
    scene.add(hemi = new THREE.HemisphereLight(0xdfeaff, 0x6a604c, 0.95));
    sun = new THREE.DirectionalLight(0xfff1d6, 1.35);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1536, 1536);
    const s = sun.shadow.camera; s.left = s.bottom = -45; s.right = s.top = 45; s.near = 10; s.far = 260;
    sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
    scene.add(sun, sun.target);
    mini = $('mini').getContext('2d');
    FX.init(scene);
    C.init();
    C.hooks.canLock = () => running && !paused && B.state === 'fight' && (!!eye || !!B.player && !B.player.dead);
    C.hooks.onLockLost = () => { if (running && !paused && B.state === 'fight') pause(true); };      // やられた後でも Esc でメニューが開く
    for (const b of $('watchBar').querySelectorAll('[data-up]')) { b.addEventListener('pointerdown', () => { eyeUp = +b.dataset.up; }); for (const e of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(e, () => { eyeUp = 0; }); }
    TK.campaignUI.init(); TK.historyUI.init(); TK.siegeUI.init(); TK.transferUI.init(); TK.netUI.init(); TK.sandboxUI.init(); TK.dailyUI.init(); TK.profile.state();
    orders();
    events();
    menu();
    if (TK.campaign.state().cleared < 5) TK.campaignUI.open();            // まだキャンペーンだけのときは、始めからキャンペーンの画面
    resize(); addEventListener('resize', resize);
    document.addEventListener('visibilitychange', () => { if (document.hidden && running && !net) pause(true); else if (document.hidden) A.engine(-1); });      // 通信中は止めないが、隠れている間の走行音は消す
    requestAnimationFrame(loop);
  }
  function resize() {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    $('rotate').classList.toggle('show', innerHeight > innerWidth * 1.1);
  }

  // ------------------------------------------------ メニュー
  // キャンペーン以外は、決まった面数をクリアすると開く
  // 8人戦は、迎撃戦と同じ面数に加えて、車両を8両持っていると開く
  const open = mode => mode === 'daily' || mode === 'shop' || mode === 'team' || mode === 'zukan' || mode === 'settings' || (mode === 'campaign' || mode === 'front' ? mode === 'campaign' || TK.campaign.state().cleared >= TK.CAMPAIGN.UNLOCK.siege && TK.campaign.eightOwned() >= 8 : TK.campaign.state().cleared >= TK.CAMPAIGN.UNLOCK[mode]);      // 日替わりは貸し出しなので、最初から遊べる
  // 各モードは別の画面（キャンペーン・迎撃戦・史実・サンドボックス・通信プレイ）。ここは選ぶだけ
  const MODES = [['campaign', 'キャンペーン', () => TK.campaignUI], ['siege', '迎撃戦', () => ({ open: () => TK.siegeUI.open('sortie') })], ['front', '8人戦', () => ({ open: () => TK.siegeUI.open('front') })], ['daily', '日替わり作戦', () => TK.dailyUI], ['history', '史実モード', () => TK.historyUI],
    ['sandbox', 'サンドボックス', () => TK.sandboxUI], ['net', '通信プレイ', () => TK.netUI], ['shop', 'ショップ', () => ({ open: () => TK.campaignUI.open('shop') })], ['team', '編成', () => ({ open: () => TK.campaignUI.open('team') })], ['zukan', '図鑑', () => ({ open: () => TK.campaignUI.open('zukan') })], ['settings', '設定', () => ({ open: () => TK.game.volume(true) })]];
  function menu() {
    const el = $('mMode'); el.innerHTML = '';
    for (const [mode, label, ui] of MODES) {
      const b = document.createElement('button');
      b.textContent = label; b.dataset.v = mode;
      if (!open(mode)) { b.disabled = true; b.textContent = '🔒 ' + label + (mode === 'front' ? '（' + TK.CAMPAIGN.UNLOCK.siege + '面クリア・車両8両 ' + Math.min(8, TK.campaign.eightOwned()) + '/8）' : '（' + TK.CAMPAIGN.UNLOCK[mode] + '面クリア）'); }
      b.onclick = () => ui().open();
      el.appendChild(b);
    }
  }

  const husks = [], HUSK_HOLD = 30;          // 復活した後に残る焼けた車体と、撃破から残る秒数
  // ------------------------------------------------ 出来事
  // 車両の形と材質は共有なので残し、1両ごとに作った目印と焼けた材質だけ捨てる
  const wreck = new THREE.MeshStandardMaterial({ color: 0x1c1a18, roughness: 1 });
  function drop(v) { if (v.base) { v.base.geometry.dispose(); v.base.userData.mat.dispose(); } scene.remove(v.root); v.marker.geometry.dispose(); v.marker.material.dispose(); if (v.hullMat) v.hullMat.dispose(); if (v.paintMat) v.paintMat.dispose(); for (const s of [v.bar, v.name]) if (s) { s.material.map.dispose(); s.material.dispose(); } }
  function events() {
    B.on.world = () => {
      for (const v of husks.splice(0)) drop(v);
      for (const v of views.values()) drop(v);
      views.clear(); FX.clear(); TK.missionView.detach(); TK.foeView.clear();
      TK.hmapView.restore(scene);
      sky(B.weather);
      W.build(scene);
    };
    const addView = t => {
      const v = TK.models.build(t.id);
      TK.models.loadNear(t.id);
      v.marker = marker(t);
      v.root.add(v.marker);
      if (!t.isPlayer) { v.bar = hpBar(); v.root.add(v.bar); }   // 自分の耐久は左上に出ている
      views.set(t, v); scene.add(v.root);
      if (t.camo) TK.models.paint(v, t.camo);
      if (t.isPlayer && camp && (camp.campaign || camp.siege && !camp.siege.daily)) TK.mastery.decorate(v, TK.mastery.stars(t.id));      // 熟練の飾り（自分の画面の自分の車両だけ）
      if (t.spec.naval) TK.missionView.naval(v);
    };
    B.on.spawn = addView;
    // 復活: 焼けた表示を作り直す（spawn・remove は通信で配られるので、ここでは使わない）
    B.on.revive = t => {
      const v = views.get(t);
      if (v) {
        // 防衛線・侵攻戦: 復活しても、焼けた車体は決まった秒数までその場に残す（見た目だけで、当たり判定は無い）。8対8は復活（8秒）で消える
        const keep = B.mission && (B.mission.kind === 'hold' || B.mission.kind === 'assault') ? HUSK_HOLD : 0;
        if (v.deadAt != null && B.time - v.deadAt < keep) { v.until = v.deadAt + keep; if (v.bar) v.bar.visible = false; if (v.shield) v.shield.visible = false; husks.push(v); }
        else drop(v);
        views.delete(t);
      }
      addView(t);
      t.myHit = 0;
      if (t.isPlayer) { faceAhead = true; spectate = null; death = null; watched = null; say('復活した', 'pen'); C.reset(); if (!paused) C.lock(); }      // 撃破の間に残った押しっぱなしの扱いを消す
    };
    B.on.reequip = t => {      // 日替わり作戦の乗り換え
      const v = views.get(t);
      if (v) { drop(v); views.delete(t); }
      addView(t); t.myHit = 0;
      if (!t.isPlayer) return;
      C.state.scope = false; $('scope').classList.remove('on'); C.state.he = false; top = null; lastTop = null;
      $('scope').textContent = t.spec.arty ? '上から狙う' : '照準鏡'; $('myName').textContent = t.spec.name;
      banner('次の車両: ' + t.spec.name, 2.8);
    };
    B.on.remove = t => { const v = views.get(t); if (v) { drop(v); views.delete(t); } };
    const vol = p => Math.max(0, 1 - camera.position.distanceTo(p) / 320);
    B.on.fire = (t, pos, dir) => {
      dir = dir.clone().normalize();      // 渡ってくるのは弾の速度。向きだけにしないと、閃光や光の筋が遠くに出る
      const sp = t.spec.sp;      // 報酬の近未来戦車: レーザーの光は beam で描く。ガトリングは機関砲と同じ小さな閃光
      if (sp === 'laser') { if (B.time - (t.lasShow === undefined ? -9 : t.lasShow) > 0.45) { t.lasShow = B.time; A.rail((t.isPlayer ? 1 : vol(pos)) * 0.3); } return; }
      if (sp === 'plasma') { FX.plasma(pos, dir); A.rail(t.isPlayer ? 1 : vol(pos)); A.cannon((t.isPlayer ? 1 : vol(pos)) * 0.5, t.spec.cal); return; }
      if (sp === 'gatling') { t.gatShow = B.time; FX.muzzle(pos, dir, 0.3); A.mg(t.isPlayer ? 1 : vol(pos)); return; }      // 対空砲と同じ発射音を、撃つ間隔のまま鳴らす
      const big = !!t.spec.crusher || t.spec.foe === 'fort' || t.spec.foe === 'train' || t.spec.foe === 'dora' || !!TK.HE.table[t.id] && t.spec.cal >= 150;
      if (t.spec.emg) {
        // 弾はすぐ着くので、当たる所まで光の筋を引く
        const far = pos.clone().addScaledVector(dir, 700); let k = Math.min(1, TK.world.rayShell(pos, far, t.pos));
        for (const o of B.tanks) if (o !== t) { const h = B.hitTank(o, pos, far); if (h && h.t < k) k = h.t; }
        FX.emg(pos, dir); FX.beam(pos, pos.clone().lerp(far, k), true); A.rail(t.isPlayer ? 1 : vol(pos)); return; }
      if (t.spec.atgm) { FX.muzzle(pos, dir, 0.7); A.rocket(t.isPlayer ? 1 : vol(pos)); return; }
      // 人が撃つ連射砲と弾幕は小さな閃光。AI の機関砲（敵の合図になる）は閃光の大きさを変えず、音だけ機関砲にする
      if (t.spec.barrage || t.spec.rapid && (t.isPlayer || t.human)) { FX.muzzle(pos, dir, 0.35); A.mg(t.isPlayer ? 1 : vol(pos)); return; }
      if (!big && (t.spec.cal < 30 || t.spec.rapid && t.spec.cal < 60)) { FX.muzzle(pos, dir, 0.6 + t.spec.cal / 160); A.mg(t.isPlayer ? 1 : vol(pos)); return; }
      FX.muzzle(pos, dir, (0.6 + t.spec.cal / 160) * (big ? 1.6 : 1));
      if (big) A.heavy(t.isPlayer ? 1 : Math.max(0.3, vol(pos))); else A.cannon(t.isPlayer ? 1 : vol(pos) * 0.8, t.spec.cal);
    };
    B.on.beam = (t, from, to) => FX.beam(from, to, t.spec.sp === 'betelgeuse' ? 'nova' : false);
    // 報酬の近未来戦車の知らせ（自分だけ）: レーザーの過熱、ガトリングの弾倉の交換
    B.on.special = (t, what) => { if (t.isPlayer) say(what === 'hot' ? '過熱！冷めるまで撃てない' : '弾倉を交換中', 'bounce'); };
    // ドリルの体当たり: 火花と衝突音。自分がぶつけた・ぶつけられたときは数字も出す
    B.on.drill = (t, o, r) => {
      t.drillShow = B.time;                   // 刃を速く回す間（削りは0.5秒ごと。通信のゲストにも届く知らせで覚える）
      FX.impact(r.at, 'pen'); for (let i = 0; i < 3; i++) FX.impact(r.at, 'armor');
      const v = t.isPlayer || o.isPlayer ? 1 : vol(r.at); A.clang(v); A.thud(v);
      if (t.isPlayer) { say((r.fresh ? 'ドリル激突！ ' : 'ドリル ') + o.spec.name + ' −' + r.dmg, 'pen'); shake = Math.max(shake, r.fresh ? 0.5 : 0.15); }
      else if (o.isPlayer) { say(t.spec.name + ' のドリルを受けた −' + r.dmg, 'pen'); shake = 0.6; hurtTimer = 1.2; hurtAng = Math.atan2(t.pos.x - o.pos.x, t.pos.z - o.pos.z); }
    };
    B.on.shipMg = from => { if (Math.random() < 0.6) FX.muzzle(from, camera.position.clone().sub(from).normalize(), 0.25); A.mg(vol(from)); };   // 大和の機銃
    B.on.subFire = (t, pos, dir) => {
      if (t.spec.fly) { FX.muzzle(pos, dir, 0.3); A.mg(vol(pos)); return; }
      FX.muzzle(pos, dir, 0.6); A.cannon(vol(pos) * 0.5, 50);
    };
    B.on.impact = (p, kind, from) => {
      FX.impact(p, kind);
      // 小さな弾は短い音のまま。自分の弾の当たりは、遠くても聞き分けられる大きさを保つ
      const s = from && from.spec, small = !!s && (s.fly || s.cal < 30 || s.cal < 60 && !!(s.rapid || s.barrage)), metal = kind !== 'ground' && kind !== 'water' && kind !== 'dud';
      const v = metal && from && from.isPlayer ? Math.max(0.75, vol(p)) : vol(p);
      if (kind === 'water') A.thud(v); else if (small) { if (metal) A.tink(v); else A.thud(v); }
      else if (!metal) A.ground(v); else if (kind === 'armor' || kind === 'bounce' || kind === 'partial') A.ric(v); else A.pen(v);      // 浅い当たり（抜けていない）は弾かれた音
    };
    // 対戦車ミサイルが撃てない・不発の理由（本人にだけ出す）
    B.on.atgm = (t, why) => { if (t.isPlayer) say(why === 'move' ? '停車してから撃つ' : '近すぎて不発（最短射程 ' + (t.spec.atgm || TK.byId[t.id].msl.atgm).min + 'm）', 'bounce'); };
    B.on.shipHit = (from, r) => {
      if (!from.isPlayer) return;
      say(r.gone ? '壊れた履帯（効かない）' : (r.far ? '遠すぎて効かない' : { pen: '命中！', partial: '浅い', bounce: '弾かれた' }[r.kind]) + ' ' + r.part.name + (r.dmg ? ' −' + r.dmg : ''), r.kind);
      if (r.broke) feed('★ ' + r.part.name + ' 破壊', 'good');
    };
    B.on.sunk = b => { banner(b.spec.name + (b.land ? ' 撃破！' : ' 撃沈！'), 3); A.boom(1); };
    // 陸上大和にぶつかった: 衝突音と画面の揺れ
    B.on.ram = (t, dmg) => {
      const v = t.isPlayer ? 1 : vol(t.pos);
      A.clang(v); A.thud(v);
      if (!t.isPlayer) return;
      shake = 0.7; say('大和にぶつかった！ −' + dmg, 'pen');
    };
    B.on.hit = (t, from, r) => {
      const hv = views.get(t); if (hv) TK.hitfx.mark(hv, t, r);
      const face = { front: '正面', side: '側面', rear: '背面', top: '上面' }[r.face];
      const word = { pen: '貫通！', partial: '浅い', bounce: '跳弾' }[r.kind];
      if (r.core) { if (from.isPlayer) say(r.core === 'shield' ? 'シールド −' + r.dmg : r.dmg ? '司令部に −' + r.dmg : '司令部はまだ撃てない', r.core === 'shield' ? 'partial' : 'pen'); return; }
      if (from.isPlayer && t.team !== from.team) { TK.juice.hit(r.kind); t.shotAt = B.time; if (r.dmg) t.myHit = B.time; say(word + ' ' + face + ' −' + r.dmg, r.kind); if (r.cut) feed('★ ' + t.spec.name + ' の履帯を切った', 'good'); }
      else if (from.isPlayer && t !== from) say('味方を爆風に巻き込んだ −' + r.dmg, 'bounce');
      if (t.isPlayer && !r.ram && r.dmg) {      // 削れない弾を弾いても揺らさない
        const f0 = salvoHit.from, same = !!f0 && (f0 === from || !f0.nid && !from.nid && f0.spec.name === from.spec.name) && B.time - salvoHit.at < 2;               // 斉射の連続した被弾は合計で出す
        salvoHit = { from, at: B.time, dmg: (same ? salvoHit.dmg : 0) + r.dmg };
        say((t === from ? '自分の爆風に巻き込まれた −' : from.spec.name + (from.spec.boomer ? 'の爆発を受けた −' : from.spec.blast || r.own ? 'に巻き込まれた −' : (r.arty ? ' の砲撃' : ' の弾') + 'を受けた −')) + salvoHit.dmg, 'pen');   // 何にやられたかを必ず出す
        hurtTimer = 1.2;
        hurtAng = Math.atan2(from.pos.x - t.pos.x, from.pos.z - t.pos.z);
        const part = r.dmg / t.spec.hp;
        hurtSize = 1 + Math.min(0.5, part * 1.5);
        shake = Math.max(shake, Math.min(0.45, 0.22 + part * 0.6));      // 被弾の揺れ。連射を受けても積み重ならない
      }
    };
    // 大口径榴弾の炸裂（口径に合わせて大きく。予告の印は出さない）
    B.on.canister = (t, from, dir, range) => { FX.canister(from, dir, range); };
    B.on.flame = (t, from, to) => { FX.flame(from, to); A.flame(t.isPlayer ? 0.8 : vol(from)); };
    B.on.jet = (t, from, to) => { FX.jet(from, to); const v = t.isPlayer ? 1 : vol(from); A.flame(v); A.rotor(v * 0.8); if (t.isPlayer) shake = Math.max(shake, 0.12); };
    B.on.burst = (from, p, r) => {
      FX.burst(p, r);
      const v = Math.max(0.3, vol(p));
      if (r >= 6) { A.blast(v, 0.75); shake = Math.max(shake, 0.5 * v); } else if (r >= 3.5) A.blast(v); else A.heavy(v);
    };
    // 自走砲: 撃った音と煙。落ちる所の印や文字の警告は出さない。弾と音で分かるようにする
    B.on.artyFire = a => {
      const at = new V3(a.sx, a.sy, a.sz);
      if (a.salvo) { TK.foeView.rocket(FX, at); A.rocket(Math.max(0.3, vol(at))); return; }
      if (!(a.from && a.from.offMap)) TK.foeView.launch(FX, at);                  // 地図の外の砲は発砲炎を出さない
      A.heavy(Math.max(0.35, vol(at)));
    };
    B.on.artyBoom = a => { if (a.nuke) return nukeBlast(a); TK.foeView.boom(FX, a); const v = Math.max(0.3, vol(TK.foeView.point(a))); const big = TK.foeView.big(a); if (!a.salvo || big) A.blast(v, big || a.r >= 12 ? 0.75 : 1); if (a.salvo) A.thud(v); if (big) { shake = Math.max(shake, 0.5 * v); } };
    killedBy = ''; TK.juice.reset();
    B.on.kill = (t, from) => {
      if (t.isPlayer) {
        death = { t: 0, from: from && from !== t ? from : null, shown: false }; watched = t;
        if (from && from.spec) {
          // 倒した相手の名前・車両と、撃破した時の距離・相手の残り耐久
          const n = from === t ? '' : TK.scoreboard.nameOf(from), note = [];
          if (from !== t && from.pos && !from.offMap) note.push(Math.round(Math.hypot(from.pos.x - t.pos.x, from.pos.z - t.pos.z)) + 'm');
          if (from !== t && from.hp > 0 && from.spec.hp) note.push('残り耐久 ' + Math.ceil(Math.min(1, from.hp / from.spec.hp) * 100) + '%');
          killedBy = from === t ? '自分の爆風で' : (n ? n + '（' + from.spec.name + '）' : from.spec.name) + (note.length ? '［' + note.join('・') + '］' : '') + ' に';
        }
      }
      FX.destroy(t.pos.clone(), t.spec); A.boom(t.isPlayer ? 1 : vol(t.pos));
      if (FX.fancy()) shake = Math.max(shake, 0.8 * Math.max(0, 1 - camera.position.distanceTo(t.pos) / 90));
      if (t.isPlayer) TK.juice.died();
      else if (from.isPlayer && t.team !== from.team) { if (TK.juice.kill(t.spec.name, B.time)) shake = Math.max(shake, 0.35); }
      else if (B.player && from.team === B.player.team && t.team !== B.player.team && t.myHit && B.time - t.myHit < 15) TK.juice.assist(t.spec.name);
      const v = views.get(t);
      if (v) {
        for (const m of v.meshes) m.material = wreck;
        if (v.decor) for (const d of v.decor) d.visible = false;
        if (v.wreck) v.wreck(wreck);                        // 艦砲塔の砲台は足した形も焼けた色にする
        if (!TK.models.fixedHouse(t.id)) { v.turret.rotation.z = (Math.random() - 0.5) * 0.25; v.turret.position.y += 0.06; }
        if (!v.p.tiltY) v.gun.rotation.x = 0.12;
        v.marker.visible = false;
        v.deadAt = B.time;
        TK.hitfx.kill(v, t);
      }
      // 図鑑: 自分の側が倒した車両。サンドボックス（好きな車両を並べられる）は数えない
      // ライバル敵: 倒すと迷彩と通算の勝ち。自分がやられると通算の負け（迎撃戦と8対8だけ。enemy/rivals.js）
      if (camp && camp.siege) {
        const down = rivalOf(t), by = t === B.player && !rivalLost && rivalOf(from);
        if (down && !t.rivalDown) { t.rivalDown = true; const r = TK.rivals.beaten(down, from === B.player); rivalNotes.push('★ ライバル「' + TK.rivals.LIST[down].name + '」を倒した' + (r.gift ? '。迷彩が手に入った' : '') + '（通算 ' + r.rec.win + '勝 ' + r.rec.lose + '敗）'); }
        if (by) { rivalLost = true; const r = TK.rivals.lostTo(by); rivalNotes.push('ライバル「' + TK.rivals.LIST[by].name + '」にやられた（通算 ' + r.win + '勝 ' + r.lose + '敗）'); }
      }
      if (B.player && from.team === B.player.team && t.team !== from.team && !(net ? net.from === 'sandbox' : !camp && sel.foes)) TK.zukan.kill(t.id);
      feed((from.isPlayer && t.team !== from.team ? '★ ' : '') + t === from && t.spec.boomer ? t.spec.name + ' が爆発' : from.spec.name + ' → ' + t.spec.name + ' 撃破', t.team === 0 ? 'bad' : 'good');
    };
    B.on.wave = (n, count) => banner(B.mission ? '敵の増援 ' + count + ' 両が北から来る！' : '第' + n + 'ウェーブ　敵 ' + count + ' 両', 2.4);
    B.on.blast = p => {                                              // 橋の爆破
      TK.hmapView.blow();
      for (let i = 0; i < 7; i++) FX.explode(new V3(p.x + (Math.random() - 0.5) * 8, p.y + Math.random() * 2, p.z + (Math.random() - 0.5) * 9));
      A.boom(1); A.boom(Math.max(0.6, vol(p))); shake = Math.max(shake, 0.6);
    };
    B.on.craft = c => {                                              // 駐機した機体の爆発（軍事基地）
      const base = new V3(c.x, TK.world.height(c.x, c.z) + 2, c.z);
      const o = TK.world.obstacles.find(o => o.craft === o && !o.dead && Math.abs(o.x - c.x) < 0.5 && Math.abs(o.z - c.z) < 0.5);
      if (o) { o.dead = true; if (o.burn) o.burn(); }                 // 通信の参加者の画面でも焼く
      for (let i = 0; i < 6; i++) FX.explode(new V3(c.x + (Math.random() - 0.5) * 4, base.y + Math.random() * 2, c.z + (Math.random() - 0.5) * 11));
      A.boom(Math.max(0.6, vol(base))); if (B.player && base.distanceTo(B.player.pos) < 60) shake = Math.max(shake, 0.5);
    };
    B.on.mission = m => TK.missionView.attach(scene, m);              // 任務の円・旗（mission/mission_view.js）
    B.on.objective = text => banner(text, 2);
    B.on.cleared = () => banner('撃退！　修理して次へ', 2.4);
    B.on.end = () => { endTimer = B.yamato && B.yamato.dead ? 7 : B.mission && B.mission.core && B.mission.core.some(c => c.unit.dead) ? 3.5 : B.player && B.player.dead && death && death.t < 1 ? 3.2 : 2.2; };      // 撃破で決着したときは、相手を映す間を取る      // 大和の撃破は、壊れていくのを見せてから結果へ
    TK.landship.onBoom = (pos, big) => { A.boom(big ? Math.max(0.5, vol(pos)) : vol(pos) * 0.6); if (big) shake = Math.max(shake, 0.6); };
  }
  // 頭上の目印: 敵は全部赤の逆三角、味方は青。旗艦と部隊長は大きさだけ変える
  function marker(t) {
    const g = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.8, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: t.team === 0 ? 0x49b6ff : 0xff5540, depthTest: false, transparent: true, fog: false }));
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
  // 通信の仲間が操作する戦車の名前（HPバーのすぐ上に小さく出す）
  function nameTag(text) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 40;
    const g = c.getContext('2d'); g.font = 'bold 28px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 6; g.strokeStyle = 'rgba(0,0,0,.8)'; g.strokeText(text, 128, 21, 250); g.fillStyle = '#fff'; g.fillText(text, 128, 21, 250);
    const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, depthWrite: false, transparent: true, fog: false }));
    s.renderOrder = 6; s.center.set(0.5, 0);
    return s;
  }
  function paintBar(v, t) {
    const b = v.bar, left = t.core !== undefined ? TK.front.coreLeft(t) : null, max = left === null ? t.spec.hp : 1000, hp = Math.max(0, Math.ceil(left === null ? t.hp : left * 1000));
    if (b.userData.hp === hp && b.userData.max === max) return;   // 最大値が後から届くことがある（通信ゲストのラーテ）
    b.userData.hp = hp; b.userData.max = max;
    const tex = b.material.map, g = tex.image.getContext('2d'), r = Math.min(1, hp / max);
    g.clearRect(0, 0, 128, 14);
    g.fillStyle = 'rgba(0,0,0,.7)'; g.fillRect(0, 0, 128, 14);
    g.fillStyle = r > 0.5 ? '#6fd25a' : r > 0.25 ? '#e8b53a' : '#e5483a'; g.fillRect(3, 3, 122 * r, 8);
    tex.needsUpdate = true;
  }
  const fwd = new THREE.Vector3();
  const depthOf = (x, y, z) => { camera.getWorldDirection(fwd); return Math.max(0.5, (x - camera.position.x) * fwd.x + (y - camera.position.y) * fwd.y + (z - camera.position.z) * fwd.z); };
  function updateBar(v, t) {
    const b = v.bar;
    const d = camera.position.distanceTo(t.pos);
    // 大人数の戦闘はバーで埋まるので、近い戦車・照準を合わせている戦車・直前に自分が当てた戦車に絞る
    const mate = !!(net && t.human && t.team === 0 && !t.isPlayer);      // 通信の仲間は、大人数でも隠さない
    if (v.name) v.name.visible = !t.dead;
    b.visible = !t.dead && (mate || views.size <= 16 || d < (camera.fov < 40 ? 300 : 120) || t === aimed || B.time - (t.shotAt || -99) < 4);
    if (!b.visible) return;
    paintBar(v, t);
    // 画面の高さに対する割合で大きさを決める（照準鏡の拡大も打ち消す）。遠い戦車ほど細くして、隣と重ならないようにする
    //  大きさはカメラの向きに沿った奥行きで決める（直線距離だと、画面の端のすぐ近くの戦車ほど大きく映る）
    //  近くの戦車は画面をふさがないように上限を付け、大人数の戦闘では味方のバーを小さくする
    const e = depthOf(t.pos.x, t.pos.y + v.marker.position.y + 0.6, t.pos.z), own = t.team === 0 && views.size > 16 ? 0.65 : 1;
    const unit = 2 * e * Math.tan(camera.fov * Math.PI / 360), h = unit * 0.05 * own * Math.max(0.3, Math.min(1, e / (camera.fov < 40 ? 8 : 24))), w = h * 128 / 48 * Math.max(0.27, Math.min(1, 80 * Math.tan(31 * Math.PI / 180) / (d * Math.tan(camera.fov * Math.PI / 360))));   // 照準鏡では広くする
    b.scale.set(w, h * 14 / 48, 1);
    b.position.y = v.marker.position.y + 0.45 * v.marker.scale.y + 0.1;
    if (mate) {
      if (!v.name) { v.name = nameTag(t.vsName || ''); v.root.add(v.name); }
      const nh = unit * 0.028;
      v.name.scale.set(nh * 256 / 40, nh, 1); v.name.position.y = b.position.y + b.scale.y;
    }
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
  const REASON = { draw: '時間切れ。引き分け', wiped: '復活を使い切って、隊が全滅した', knockout: '敵が先に40両を撃破した（ノックアウト）', kills: '時間切れ。撃破数で負けた', core: '時間切れ。司令部に与えたダメージが少なかった', coreko: '味方の司令部の耐久を削り切られた（ノックアウト）', carried: '敵がビーコンを運び込んだ', depth: '時間切れ。敵より深く運べなかった', train: '敵が装甲列車を味方の陣地まで走らせた', trainfar: '時間切れ。列車を敵より先へ進められなかった', zones: '敵が地点の過半数を持ち続けた', points: '時間切れ。得点で負けた', overrun: '中央の拠点が占拠された', hq: '味方の司令部を壊された', lives: '残機がなくなった（3回やられた）', idle: '自分の砲弾が1発も当たっていない', lead: '隊長車がやられ、隊は撤退した', captured: '拠点を奪われた', absent: '拠点を守り切れなかった（拠点にいた時間が足りない）', convoy: 'トラックを2台失った', engineers: '工兵のトラックを失い、橋を落とせなかった', breach: '陣地を突破された', late: '時間切れ', surrounded: '退路を断たれ、包囲された', net: 'ホストとの通信が切れた' };
  function banner(text, sec) { $('banner').textContent = text; $('banner').classList.add('show'); bannerT = sec; }

  // ------------------------------------------------ 開始と終了
  // opt.campaign があればキャンペーンの出撃（sel は自由戦の選択なので書き換えない）
  // 在庫の車両が出る戦いは、遠景を読み終えてから始める。読む物がなければ、すぐ始まる
  let netWaiting = 0;
  let waiting = 0;
  function start(opt) {
    rivalNotes = []; rivalSaid = false; rivalLost = false;
    const netGo = !!(opt && opt.net), ticket = ++waiting, netTicket = netGo ? ++netWaiting : 0;
    const what = opt || { tank: sel.tank };
    // 通信の部屋を開いている部屋主が出撃したら、部屋の全員の戦いにする（net 付きの設定は、配られて戻ってきたもの）
    const room = TK.net && TK.net.session.state;
    if (opt && !opt.net && room && room.role === 'guest' && room.players.length > 1) { TK.netUI.open('部屋にいる間は、部屋主の出撃で始まります（自分だけで遊ぶときは部屋を出てください）'); return; }
    if (opt && !opt.net && room && room.role === 'host' && room.players.length > 1) {
      const why = TK.net.session.launch(opt);
      if (why || room.preparing) TK.netUI.open(why || '車両を読み込んでいます…');
      return;
    }
    if (TK.stock && TK.stock.need(what).length) {
      const screens = () => ['menu', 'camp', 'hist', 'siege', 'result'].map(i => $(i).hidden).join(), was = screens();
      TK.stock.prepare(what, !!(opt && opt.net && opt.net.role === 'guest')).then(() => { if (netGo ? netTicket === netWaiting : ticket === waiting && (net || screens() === was)) begin(opt); });
      return;
    }
    begin(opt);
  }
  // 戦歴: 出撃と、その結果（1回の出撃で1回だけ数える）
  function profileStart(opt) {
    if (TK.playlog) TK.playlog.begin(B, opt);
    const n = opt && opt.net, o = opt || {};
    if (n && n.role === 'guest' && n.reward === false) return;      // 同じパソコンの窓同士は保存が共通なので、部屋主の分だけ
    const mode = n ? (n.from || 'vs') : o.campaign ? 'campaign' : o.siege ? 'siege' : o.history ? 'history' : 'sandbox';
    TK.profile.start(TK.profile.MODES[mode] ? mode : 'sandbox', B.player.spec.id);
  }
  function profileEnd() {
    if (TK.playlog) TK.playlog.end(B.state);
    if (!B.player || B.state === 'idle') return;
    const done = B.reason !== 'net' && (B.state === 'win' || B.state === 'lose');
    const team = B.tanks.reduce((n, t) => n + (t.team === B.player.team ? t.kills || 0 : 0), 0);
    TK.profile.end(done ? B.state : 'quit', B.kills, B.player.dealt, B.time, team);
  }
  // ------------------------------------------------ 観戦（サンドボックス）: 自分の車両は出さず、全部を AI に任せて上から見る
  let eye = null, eyeUp = 0;           // eye: カメラの位置 {x, z, h: 地面からの高さ}。eyeUp: 画面の上昇・下降ボタン
  function watchCamera(dt) {
    const sens = 0.0052 * (900 / Math.max(500, innerWidth)), d = C.drive();
    cam.yaw -= C.state.look.x * sens;
    cam.pitch = Math.max(-1.5, Math.min(0.4, cam.pitch - C.state.look.y * sens));
    C.state.look.x = C.state.look.y = 0; C.state.scope = false;      // Shift は下降に使う
    const s = Math.sin(cam.yaw), c = Math.cos(cam.yaw), v = (45 + eye.h * 0.4) * dt;
    const up = Math.max(-1, Math.min(1, (C.held(' ') ? 1 : 0) - (C.held('shift') ? 1 : 0) + eyeUp));
    eye.x = Math.max(-W.WIDE - 40, Math.min(W.WIDE + 40, eye.x + (s * d.y - c * d.x) * v));
    eye.z = Math.max(-W.HALF - 40, Math.min(W.HALF + 40, eye.z + (c * d.y + s * d.x) * v));
    eye.h = Math.max(6, Math.min(220, eye.h + up * (25 + eye.h * 0.5) * dt));
    camera.fov = 62; camera.updateProjectionMatrix();
    camera.position.set(eye.x, Math.max(0, W.height(eye.x, eye.z)) + eye.h, eye.z);
    camera.lookAt(eye.x + s * Math.cos(cam.pitch), camera.position.y + Math.sin(cam.pitch), eye.z + c * Math.cos(cam.pitch));
    // 影と地面の細かい模様は、見ている先に合わせる
    const far = Math.min(eye.h * 2, eye.h / Math.max(0.25, -Math.sin(cam.pitch))), fx = eye.x + s * far, fz = eye.z + c * far, o = TK.weather.kind.off;
    sun.position.set(fx + o[0], o[1], fz + o[2]); sun.target.position.set(fx, 0, fz); TK.fieldGround.focus.value.set(fx, fz);
  }
  function watchHud(dt) {
    const alive = B.alive || [1, 1];
    if (!roster()) $('count').innerHTML = '<b class="good">味方 ' + alive[0] + '</b>　<b class="bad">敵 ' + alive[1] + '</b>';      // 8対8のルールは、戦う時と同じアイコン
    msgTimer -= dt; if (msgTimer <= 0) $('msg').className = '';
    bannerT -= dt; if (bannerT <= 0) $('banner').classList.remove('show');
    drawMini({ pos: { x: eye.x, z: eye.z } });
  }

  function begin(opt) {
    profileEnd();
    squadShown = null;
    net = opt && opt.net || null;
    if (net) camp = net.reward ? opt : null;              // 通信プレイ: 報酬はホストだけ（net/ui.js が決める）
    else if (opt && (opt.campaign || opt.history || opt.siege)) camp = opt; else if (opt) { camp = null; sel.allies = sel.foes = sel.weather = sel.bots = sel.watch = sel.sandbox = sel.mission = sel.roster = sel.front = sel.pool = sel.even = null; Object.assign(sel, opt); }
    songOpt = net ? opt : camp;
    campDone = false;
    A.unlock(); C.reset(); camera.clearViewOffset(); C.state.scope = false; $('scope').classList.remove('on'); C.state.he = false;
    $('feed').innerHTML = ''; $('msg').className = ''; $('banner').classList.remove('show'); nextTip = '';
    if (net) { B.start(opt); TK.net.session.began(opt); if (camp && camp.siege && !isGuest()) TK.siege.begin(camp.siege); }   // 種は全員で同じ
    else if (camp && camp.siege) { B.start(camp); TK.siege.begin(camp.siege); }
    else if (camp) B.start(Object.assign({}, camp, { seed: Math.floor(Math.random() * 1e9) + 1 }));
    else if (sel.sandbox && sel.front) B.start(Object.assign({}, sel));      // サンドボックスの8対8のルール
    else B.start({ mode: sel.mode, stage: sel.stage, size: +sel.size, difficulty: sel.difficulty, tank: sel.tank, enemyNation: sel.enemyNation, seed: sel.seed, allies: sel.allies, foes: sel.foes, bots: sel.bots, weather: sel.weather, sandbox: sel.sandbox });
    B.alliesOnly = !!(opt && (opt.campaign || opt.siege && !(opt.siege.front && TK.front.duel(opt.siege.front))));      // キャンペーンと迎撃戦の結果表は味方だけ（通信の参加者も同じ）
    eye = !net && !camp && sel.watch ? { x: 0, z: -110, h: 70 } : null; eyeUp = 0;
    document.body.classList.toggle('watching', !!eye); $('watchBar').hidden = !eye;
    document.body.classList.remove('dead', 'scoped'); $('count').classList.remove('roster');      // 前の戦いの表示を残さない
    if (!eye) profileStart(opt || { tank: sel.tank });
    TK.camo.release();
    for (const t of B.tanks) { const v = views.get(t); if (v && t.camo) TK.models.paint(v, t.camo); }   // 買った迷彩
    cam.yaw = B.map || (net && B.player) ? B.player.heading : 0; cam.pitch = -0.1;   // 固定地図と通信プレイは自分の車両の向きから始める
    if (eye) { cam.yaw = 0; cam.pitch = -0.6; }
    TK.juice.reset(); killedBy = ''; spectate = null; death = null; watched = null; blend = null; faceAhead = false; shake = 0; top = null; lastTop = null; endTimer = 0; hurtTimer = 0; acc = 0;
    $('scope').textContent = B.player && B.player.spec.arty ? '上から狙う' : '照準鏡';
    battleSong = '';
    running = true; paused = false;
    document.body.classList.add('playing');
    $('menu').hidden = true; $('camp').hidden = true; $('sandbox').hidden = true; $('hist').hidden = true; $('siege').hidden = true; $('daily').hidden = true; $('net').hidden = true; $('result').hidden = true; $('pauseBox').hidden = true; $('volBox').hidden = true;
    $('myName').textContent = B.player ? B.player.spec.name : '';
    if (net) banner(net.title + (B.mission ? '　' + (TK.front.KINDS[B.mission.kind] ? TK.front.KINDS[B.mission.kind].short : B.mission.goal) : B.vsKind === 'vs-royale' ? '　最後の1両まで生き残れ' : '　敵チームを全滅させろ'), 3.2);
    else if (camp && camp.history && B.map) banner(TK.HISTORY[camp.history.battle].name + '　' + (B.mission && TK.hmap.data.banner || 'まず町を川まで取り返せ'), 3.6);   // 任務の全文は長いので出さない（説明画面にある）
    else if (camp && camp.history) banner(TK.HISTORY[camp.history.battle].name + '　' + B.mission.goal, 3.6);
    else if (camp && camp.siege && camp.siege.front) banner(B.mission.name + '　' + TK.front.KINDS[B.mission.kind].short, 2.6);
    else if (camp && camp.siege) banner((camp.siege.daily ? '日替わり作戦' : '迎撃戦') + '　第1波: ' + camp.waves[0].name, 3.2);
    else if (camp) banner(TK.CAMPAIGN.STAGES[camp.campaign.stage].name + '　' + (B.mission ? B.mission.goal : '敵 ' + camp.roster.foes.length + ' 両を全滅させろ'), 3.2);
    else if (eye) banner('観戦　移動: スティック（WASD）　上下: ▲▼（スペース・Shift）', 4);
    else if (sel.mode === 'team') banner('敵チームを全滅させろ', 2.4);
    if (camp && camp.campaign) nextTip = TK.CAMPAIGN.STAGES[camp.campaign.stage].tip;   // 新しい敵が出る面は、続けて倒し方を1行
    $('mission').hidden = !B.mission; missionT = 0;
    const front = camp && camp.siege && camp.siege.front;
    $('orders').hidden = !(camp && !isGuest() && camp.roster.allies.length) || TK.front.duel(front); orderLabels(front);      // 8対8は命令なし（味方は自分で人に合わせる）
    setOrder(front || B.mission && B.mission.vsf ? 'auto' : 'follow', true);      // 対戦の8対8も、味方の AI は指揮役に任せる
    $('sbBtn').hidden = !(!net && !camp && sel.sandbox);      // サンドボックスは、組み直しに戻るボタンも出す
    $('againBtn').textContent = net ? (net.role === 'host' && net.from ? { campaign: 'キャンペーンへ', siege: camp && camp.siege && camp.siege.front ? '8人戦の画面へ' : '迎撃戦の画面へ', history: '史実モードへ', sandbox: 'サンドボックスへ' }[net.from] : '部屋へ戻る') : camp ? (camp.history ? '史実モードへ' : camp.siege ? (camp.siege.daily ? '日替わりの画面へ' : camp.siege.front ? '8人戦の画面へ' : '迎撃戦の画面へ') : 'キャンペーンへ') : 'もう一度';
    C.lock();
  }
  // この戦いのライバル敵（出撃の設定で決めた1両だけ。味方や対戦相手が同じ迷彩を塗っていても数えない）
  const rivalOf = t => camp && camp.rival && t && t.team === 1 && t.camo === 'rv_' + camp.rival.key ? TK.rivals.keyOf(t) : null;
  let rivalSaid = false, rivalLost = false;
  let rivalNotes = [];                      // この戦いのライバルとの勝敗（結果の画面に出す）
  let killedBy = '';                        // 自分を倒した相手（観戦の帯に出す）
  const isGuest = () => !!net && net.role === 'guest';
  // 迎撃戦: 勝敗が決まった後、結果が出る前に抜けても、その勝敗を数える
  function keepResult() {
    if (B.reason === 'net') return;      // 通信が切れた戦いは数えない
    if (camp && camp.siege && !campDone && (B.state === 'win' || B.state === 'lose')) { campDone = true; TK.siege.finish(B, camp.siege, isGuest()); }
    if (net && camp && camp.campaign && !campDone && (B.state === 'win' || B.state === 'lose')) { campDone = true; TK.campaign.finish(B, camp.campaign.stage, isGuest()); }
    if (camp && camp.history && !campDone && B.state === 'win') { campDone = true; TK.history.finish(B, camp.history.battle, isGuest()); }   // 勝ってすぐ抜けても記録と報酬を残す
  }
  // キャンペーン中はキャンペーンの画面へ戻る（main のときはモード選択のメニューへ）
  function toMenu(main) {
    waiting++;
    keepResult();
    if (net) {   // 通信プレイ: 部屋主は選んだモードの画面へ戻り、ほかは部屋の画面へ（部屋は残る）
      const ui = !main && net.role === 'host' && { campaign: TK.campaignUI, siege: TK.siegeUI, history: TK.historyUI, sandbox: TK.sandboxUI }[net.from];
      net = null; camp = null; TK.net.session.endGame(); stop(); (ui || TK.netUI).open(); return;
    }
    const c = camp, was = running; camp = null; stop();
    if (main && TK.netUI.inRoom()) { TK.netUI.open(); return; }      // 部屋にいる間は、トップではなく部屋の画面へ
    if (c && !main) (c.history ? TK.historyUI.open() : c.siege ? (c.siege.daily ? TK.dailyUI.open() : TK.siegeUI.open()) : TK.campaignUI.open()); else if (was && !c && !main && sel.foes) TK.sandboxUI.open(); else { menu(); $('menu').hidden = false; }
  }
  // 履帯の音を鳴らさない車両のうち、諸元に装輪の目印が無いもの（トラック・牽引砲など）
  const NO_TRACK = new Set(['bm13', 'bm21', 'mgtruck', 'zu23', 'at3in', 'm42at', 'pak40', 'm57', 'panjan', 'truck']);
  // プラズマ砲の臨界とレーザーの熱: 火花は見えている全員に、画面の紫・揺れ・警告音は自分だけに
  let meltBeep = 0;
  const melt = spv => { const c = TK.special.PLASMA.crit; return Math.min(1, ((spv - 100) / 100 - c) / (1 - c)); };      // 臨界の進み（0 以下は、まだ静か）
  function meltdownView(B, p) {
    if (B.state !== 'fight' || paused) { meltOff(); return; }      // 決着した後は消す
    for (const t of B.tanks) if (!t.dead && !t.hidden && !t.gone && !t.riding && t.spec.sp === 'plasma' && melt(t.spv) > 0) FX.meltdown(t.pos, melt(t.spv));
    // ノヴァキャノンの溜め: 砲口が光る（見えている全員に）。音は自分だけ
    for (const t of B.tanks) if (!t.dead && !t.hidden && !t.gone && t.spec.sp === 'betelgeuse' && t.spv > 0) FX.nova(TK.combat.muzzlePoint(t).pos, t.spv / 100);
    if (!p.dead && p.spec.sp === 'betelgeuse' && p.spv > 0 && performance.now() / 1000 - meltBeep > 0.5 - p.spv * 0.004) { meltBeep = performance.now() / 1000; A.rail(0.15 + p.spv * 0.004); }
    // レーザーの熱（50% から。緊急冷却中は、冷めるにつれて薄くなる）
    for (const t of B.tanks) {
      if (t.dead || t.hidden || t.gone || t.riding || t.spec.sp !== 'laser' || !t.spv) continue;
      const cold = t.spv >= 1000, h = (t.spv % 1000) / 100;
      if (cold || h > 0.5) FX.overheat(new V3(0, t.p.deck + t.p.gunY, t.p.tz + 2.5).applyQuaternion(t.quat).add(t.pos), cold ? h : (h - 0.5) * 2, cold);
    }
    const mine = !p.dead && !p.riding && p.spv > 0 ? p.spec.sp : null, cold = mine === 'laser' && p.spv >= 1000;
    const k = mine === 'betelgeuse' ? 0 : mine === 'plasma' ? melt(p.spv) : mine === 'laser' ? cold ? (p.spv - 1000) / 100 : Math.min(1, (p.spv / 100 - 0.5) * 2) : 0;
    if (!(k > 0)) { meltOff(); return; }
    const box = $('meltdown'), now = performance.now() / 1000;
    box.hidden = false; box.className = mine === 'laser' ? 'heat' : ''; box.style.setProperty('--k', k.toFixed(2));
    const shake = cold ? 0 : mine === 'plasma' ? 2 + k * k * 22 : k * k * 10, j = () => ((Math.random() - 0.5) * shake).toFixed(1);
    $('view').style.transform = shake ? 'scale(1.04) translate(' + j() + 'px,' + j() + 'px)' : '';
    if (!cold && (mine === 'plasma' || k > 0.4) && now - meltBeep > 0.6 - k * 0.48) { meltBeep = now; A.rail(0.2 + k * (mine === 'plasma' ? 0.8 : 0.4)); }
  }
  function meltOff() { if ($('meltdown').hidden) return; $('meltdown').hidden = true; $('view').style.transform = ''; }
  function stop() { profileEnd(); $('cooling').hidden = true; meltOff(); eye = null; document.body.classList.remove('watching'); $('watchBar').hidden = true; if (scene) TK.dora.view(scene, { dora: null }); TK.landship.view(scene, { yamato: null });
    C.unlock(); TK.foeView.clear();
    running = false; paused = false; B.state = 'idle'; A.engine(-1); TK.missionView.detach(); $('mission').hidden = true; aimRing();
    document.body.classList.remove('playing');
    $('result').hidden = true; $('pauseBox').hidden = true; $('volBox').hidden = true; $('spectate').hidden = true; $('orders').hidden = true;
  }
  function pause(on) {
    if (!running) return;
    paused = on; C.reset(); $('pauseBox').hidden = !on; if (on) meltOff();
    if (!on) $('volBox').hidden = true;
    if (on) { C.unlock(); A.engine(-1); } else C.lock();
  }
  function result() {
    profileEnd();
    $('cooling').hidden = true; meltOff();
    $('pauseBox').hidden = true; $('volBox').hidden = true;      // 通信では一時停止中に決着することがある
    const win = B.state === 'win';
    const held = B.mission && B.mission.kind === 'hold';
    $('resTitle').textContent = held ? (win ? '防衛成功　全' + B.mission.wave + '波を守り切った' : '防衛失敗　第' + B.mission.wave + '波') : win ? '勝利' : '敗北';
    $('resTitle').className = win ? 'good' : 'bad';
    if (eye) $('resTitle').textContent = win ? '味方の勝ち' : '敵の勝ち';
    $('resText').textContent = (eye ? '決着まで ' : '撃破 ' + B.kills + ' 両　／　') + Math.floor(B.time / 60) + '分' + Math.floor(B.time % 60) + '秒' + (B.mode === 'solo' ? '　／　第' + B.wave + 'ウェーブ' : '');
    if (camp && !campDone && B.reason !== 'net') {                        // キャンペーン: 報酬・昇進・仲間の成長
      campDone = true;
      $('resText').innerHTML = (REASON[B.reason] ? REASON[B.reason] + '<br>' : '') + (camp.history ? TK.historyUI.result(TK.history.finish(B, camp.history.battle, isGuest()))
        : camp.siege ? TK.siegeUI.result(TK.siege.finish(B, camp.siege, isGuest())) : TK.campaignUI.result(TK.campaign.finish(B, camp.campaign.stage, isGuest())));
    }
    if (net && B.reason === 'draw') { $('resTitle').textContent = '引き分け'; $('resText').insertAdjacentHTML('afterbegin', REASON.draw + '<br>'); }
    if (rivalNotes.length) $('resText').insertAdjacentHTML('beforeend', '<br>' + rivalNotes.join('<br>'));
    // 撃破されたときは、何にやられたかを結果にも出す
    const P = B.player, by = P && P.dead && (P.ownBlast || P.lastHitBy);
    if (by && by.spec) $('resText').insertAdjacentHTML('afterbegin', (by === P ? '自分の爆風に巻き込まれて' : P.ownBlast ? by.spec.name + ' の爆風に巻き込まれて' : P.ramHit !== undefined && P.ramHit === P.lastHitAt ? by.spec.name + ' に轢かれて' : by.spec.name + (by.spec.blast ? 'に巻き込まれて' : (by.spec.arty ? ' の砲撃' : ' の弾') + 'で')) + '撃破された<br>');
    $('rematchBtn').hidden = !(!net && camp && camp.siege && camp.siege.front && TK.front.duel(camp.siege.front));
    $('resBoard').innerHTML = TK.scoreboard.html(B);           // 参加者ごとの撃破・キルレ・貢献度と表彰（scoreboard.js）
    C.unlock();
    $('result').hidden = false;
    A.engine(-1);
  }

  // ------------------------------------------------ 防衛線・侵攻戦・陣取り戦: 画面の上端の編成（車種の印と、誰が落ちているか）
  const MARK = {                                   // 20×20 の絵
    tank: '<path d="M2 13h16l-2 4H4zM6 9h7v4H6zM12 10h7v2h-7z"/>',
    spg: '<path d="M2 13h16l-2 4H4zM4 9h7v4H4zM9 10l8-7 1.5 1.5-8 7z"/>',
    rocket: '<path d="M2 12h16v3H2zM3 9l11-6 3 4-11 6z"/><circle cx="5" cy="16.5" r="2"/><circle cx="15" cy="16.5" r="2"/>',
    wheel: '<path d="M3 8h11l4 4v3H2v-3zM6 5h6v3H6zM11 6h8v1.5h-8z"/><circle cx="4.5" cy="16" r="2.2"/><circle cx="10" cy="16" r="2.2"/><circle cx="15.5" cy="16" r="2.2"/>',
    td: '<path d="M1 13h17l-2 4H3zM2 13l4-6h6l3 6zM13 9h7v2h-7z"/>',
    gun: '<path d="M3 14h12l-1.5 3h-9zM5 10h6v4H5zM10 9l9-4 .6 1.3-9 4zM10 12l9-4 .6 1.3-9 4z"/>',
    heli: '<path d="M1 3.5h18v1.6H1zM9.2 5h1.6v3H9.2zM4 8h9l4 3v3l-3 1.5H8L3 12zM1 8.5h1.6V14H1zM2 11h3v1.6H2zM7 17h10v1.4H7zM9 15h1.4v2H9zM13 15h1.4v2H13z"/>',
    other: '<path d="M10 2l2.4 5.4 5.6.6-4.2 3.9 1.2 5.8L10 14.8 5 17.7l1.2-5.8L2 8l5.600-.6z"/>'
  };
  const MARK_NAME = { tank: '戦車', spg: '自走砲', rocket: 'ロケット', wheel: '装輪', td: '駆逐戦車', gun: '機関銃', heli: 'ヘリ', other: 'その他' };
  const markOf = t => { const s = t.spec; return s.fly ? 'heli' : s.boomer || s.fixed || s.foe === 'boss' ? 'other' : s.arty ? (s.arty.n ? 'rocket' : 'spg') : s.rapid ? 'gun' : s.wheels ? 'wheel' : s.casemate || (TK.byId[t.id] && TK.byId[t.id].m.tt === 'casemate' && !s.jet) ? 'td' : 'tank'; };
  const icon = k => '<svg viewBox="0 0 20 20">' + MARK[k] + '</svg>';
  function roster() {
    const M = B.mission, on = !!(M && TK.front.KINDS[M.kind]), el = $('count');
    el.classList.toggle('roster', on);
    if (!on) { el.dataset.k = ''; return false; }
    const hauler = M.beacon ? TK.front.carrier() : null;
    const cell = t => '<i class="' + (t.dead ? 'down' : '') + (t === hauler ? ' haul' : '') + (t.safeUntil > B.time && !t.dead ? ' safe' : '') + (t.isPlayer ? ' me' : '') + (t.human && !t.isPlayer && t.team === 0 ? ' man' : '') + '" title="' + MARK_NAME[markOf(t)] + '">' + icon(markOf(t)) +
      (t.dead ? '<b>' + (t.down > 0 ? Math.ceil(t.down) : '×') + '</b>' : '') + '</i>';
    const side = n => B.tanks.filter(t => t.team === n && !t.hidden && t.core === undefined && !t.post && !(t.hq && t.team === 0)).sort((a, b) => a.nid - b.nid).map(cell).join('');
    let mid, right;
    if (M.kind === 'zone') { mid = '<span><em class="good">' + Math.floor(M.score[0]) + '</em>:<em class="bad">' + Math.floor(M.score[1]) + '</em></span>'; right = '<span class="foe">' + side(1) + '</span>'; }
    else if (M.kind === 'train') { mid = TK.trainUI.head(M); right = '<span class="foe">' + side(1) + '</span>'; }
    else if (M.kind === 'dm') { mid = '<span><em class="good">' + M.kills[0] + '</em>:<em class="bad">' + M.kills[1] + '</em></span>'; right = '<span class="foe">' + side(1) + '</span>'; }
    else if (M.kind === 'core') { mid = '<span><em class="good">' + Math.floor(M.core[1].hurt) + '</em>:<em class="bad">' + Math.floor(M.core[0].hurt) + '</em></span>'; right = '<span class="foe">' + side(1) + '</span>'; }
    else if (M.kind === 'beacon') { mid = '<span><em class="good">' + TK.front.pct(0) + '%</em>:<em class="bad">' + TK.front.pct(1) + '%</em></span>'; right = '<span class="foe">' + side(1) + '</span>'; }
    else {
      // 敵は数が多いので、種類ごとの印と両数
      const n = {};
      for (const t of B.tanks) if (t.team === 1 && !t.dead && !t.hidden && !t.dorm && !t.hq) n[markOf(t)] = (n[markOf(t)] || 0) + 1;
      mid = ''; right = '<span class="foe kinds">' + Object.keys(MARK).filter(k => n[k]).map(k => '<i title="' + MARK_NAME[k] + '">' + icon(k) + '</i><u>' + n[k] + '</u>').join('') + '</span><span class="bad">敵 ' + ((B.alive || [0, 0])[1]) + (B.lives != null && !B.endless ? '　<b>残機 ' + B.lives + '</b>' : '') + '</span>';
    }
    const html = '<span class="ally">' + side(0) + '</span>' + mid + right;
    if (el.dataset.k !== html || !el.querySelector('.ally')) { el.dataset.k = html; el.innerHTML = html; }
    return true;
  }
  // 出撃前の画面に出す、印の見方
  const legend = () => '<p class="dim legend">' + Object.keys(MARK).map(k => icon(k) + MARK_NAME[k]).join('　') + '</p>';

  // ------------------------------------------------ キャンペーンの仲間への命令（ボタンと 1・2・3 キー）
  function setOrder(kind, quiet) {
    if (!TK.squad.ORDERS[kind]) return;
    if (B.state === 'fight' && B.lead) TK.squad.order(kind);
    for (const b of $('orders').children) b.classList.toggle('on', b.dataset.o === kind);
    const b = [...$('orders').children].find(x => x.dataset.o === kind);
    if (!quiet) banner('命令: ' + (b ? b.firstChild.textContent : TK.squad.ORDERS[kind]), 1.2);
  }
  // 命令のボタン。防衛線・侵攻戦・陣取り戦は「おまかせ／集合／攻撃／防衛」、ほかは「続け／待て／突撃」
  let orderKeys = ['follow', 'hold', 'charge'];
  function orderLabels(front) {
    orderKeys = front ? ['auto', 'follow', 'charge', 'hold'] : ['follow', 'hold', 'charge'];
    const names = front ? { auto: 'おまかせ', follow: '集合', charge: '攻撃', hold: front === 'assault' ? '待て' : '防衛' } : TK.squad.ORDERS;
    for (const b of [...$('orders').children]) b.hidden = !orderKeys.includes(b.dataset.o);
    orderKeys.forEach((k, i) => { const b = $('orders').querySelector('[data-o=' + k + ']'); b.innerHTML = names[k] + '<small>' + (i + 1) + '</small>'; $('orders').appendChild(b); });
  }
  function orders() {
    for (const b of $('orders').children) b.addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); setOrder(b.dataset.o); });
    addEventListener('keydown', e => {
      if (!camp || !running || paused || $('orders').hidden) return;
      const k = orderKeys[['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(e.code)];
      if (k) setOrder(k);
    });
  }

  // ------------------------------------------------ 照準カメラ
  const look = new V3();
  let aimed = null;                        // 照準の先にある戦車
  // 自走砲は照準鏡のかわりに「上から狙う」: 着弾点を地面の上で直接動かす（低い視点だと丘や木で遠くを狙えない）
  let top = null, lastTop = null;          // { x, z, yaw } 狙っている地点と、画面の上の向き。lastTop: 閉じたときの地点（開き直すとそこから）
  const topAiming = () => !!(C.state.scope && B.player && !B.player.dead && !B.player.riding && B.player.spec.arty);
  // 初めて開くときは、届く中でいちばん近い敵の所から。いなければ向いている先の 250m
  function openTop(t) {
    const a = TK.foes.range(t), far = o => Math.hypot(o.pos.x - t.pos.x, o.pos.z - t.pos.z);
    const e = B.tanks.filter(o => o.team !== t.team && !o.dead && !o.gone && !o.hidden && far(o) >= a.min && far(o) <= a.max).sort((p, q) => far(p) - far(q))[0];
    const p = lastTop || (e ? e.pos : { x: t.pos.x + Math.sin(cam.yaw) * 250, z: t.pos.z + Math.cos(cam.yaw) * 250 });
    return { x: p.x, z: p.z, yaw: Math.atan2(p.x - t.pos.x, p.z - t.pos.z) };
  }
  function moveTop(t) {
    if (!top) top = openTop(t);
    const m = 190 / Math.max(400, innerHeight), dx = C.state.look.x * m, dz = -C.state.look.y * m, s = Math.sin(top.yaw), c = Math.cos(top.yaw);
    C.state.look.x = C.state.look.y = 0;
    top.x += -c * dx + s * dz; top.z += s * dx + c * dz;
    const d = Math.hypot(top.x - t.pos.x, top.z - t.pos.z) || 1, k = Math.max(TK.foes.range(t).min, Math.min(t.spec.arty.max, d)) / d;     // 届く距離に収める
    top.x = t.pos.x + (top.x - t.pos.x) * k; top.z = t.pos.z + (top.z - t.pos.z) * k;
  }
  let hissT = 0;                           // ミサイルの飛ぶ音を鳴らす間隔
  function aimPoint(t) {
    if (topAiming() && top) {
      const r = t.spec.arty.hr + (t.spec.arty.spread || 0);
      aimed = B.tanks.find(o => o.team !== t.team && !o.dead && !o.gone && !o.hidden && Math.hypot(o.pos.x - top.x, o.pos.z - top.z) < r) || null;
      return new V3(top.x, W.height(top.x, top.z) + 1, top.z);
    }
    const from = camera.position, start = from.distanceTo(t.pos) + 3;
    const a = from.clone().addScaledVector(look, C.state.scope ? 4 : start), b = from.clone().addScaledVector(look, B.yamato ? 1000 : 600);
    let k = W.rayWorld(a, b);
    if (B.yamato) k = Math.min(k, TK.landship.ray(a, b));
    aimed = null;
    for (const o of B.tanks) {
      if (o === t) continue;
      const h = B.shotHit(o, a, b, t);      // 敵の司令部のシールドは、見えている丸屋根で照準が止まる
      if (h && h.t < k) { k = h.t; aimed = o; }
    }
    return a.lerp(b, Math.min(1, k));
  }
  // 撃破された後: 1秒は自分の車両を映し、次に倒した相手へ、カットせずに素早く動く。見る相手が替わるときも同じ
  const WRECK_SEC = 1, MOVE_SEC = 0.45;
  let blend = null;
  const seen = new V3(), sunAt = new V3();
  const watchable = o => !!o && !o.dead && !o.gone && !o.hidden && views.has(o);
  function watch(p, dt) {
    if (death) death.t += dt;
    if (death && death.t < WRECK_SEC) return p;
    if (death && !death.shown) {
      death.shown = true;
      if (watchable(death.from)) {
        spectate = death.from;
        cam.yaw = Math.atan2(p.pos.x - spectate.pos.x, p.pos.z - spectate.pos.z); cam.pitch = -0.12;      // 相手の後ろから、撃たれた自分の方を向く
      }
    }
    if (!watchable(spectate)) spectate = B.tanks.find(o => o.team === 0 && !o.post && !o.hq && watchable(o)) || p;
    return spectate;
  }
  function jolt(dt) {      // placeCamera は1コマに2回（dt と 0）呼ばれる。消える速さは dt の2倍（前の 1/60 を2回と同じ）
    if (shake > 0) { camera.position.x += (Math.random() - 0.5) * shake; camera.position.y += (Math.random() - 0.5) * shake; shake = Math.max(0, shake - dt * 2); }
  }
  function placeCamera(dt) {
    if (eye) { watchCamera(dt); return; }
    const p = B.player;
    let t = p;
    if (p && p.dead) {
      t = watch(p, dt);
      if (watched && t !== watched) {      // 今の画面の位置と向きから動かし始める
        camera.getWorldDirection(seen);
        blend = { k: 0, pos: camera.position.clone(), yaw: Math.atan2(seen.x, seen.z), pitch: Math.asin(Math.max(-1, Math.min(1, seen.y))), sun: sun.target.position.clone() };
      }
      watched = t;
    } else blend = null;
    if (!t) return;
    if (faceAhead && !p.dead) { faceAhead = false; cam.yaw = p.heading; cam.pitch = -0.1; }      // 復活したら車両の向きへ（通信の参加者は向きが後から届くので、ここで合わせる）
    const above = t === p && topAiming(), zoom = !above && C.state.scope && t === p && !p.dead;
    if (p && p.dead) { C.state.scope = false; const mine = views.get(p); if (mine) for (const m of mine.meshes) m.visible = true; }
    const fov = above ? 50 : zoom ? 22 : 62;
    camera.fov += (fov - camera.fov) * Math.min(1, dt * 12); camera.updateProjectionMatrix();
    if (above) {
      moveTop(t); cam.yaw = top.yaw;                      // ミニマップや音の左右は画面の向きに合わせる
      const y = W.height(top.x, top.z), v = views.get(t);
      if (v) for (const m of v.meshes) m.visible = true;
      camera.position.set(top.x - Math.sin(top.yaw) * 45, y + 100, top.z - Math.cos(top.yaw) * 45);
      camera.lookAt(top.x, y, top.z);
      jolt(dt);
      { const o = TK.weather.kind.off; sun.position.set(top.x + o[0], y + o[1], top.z + o[2]); } sun.target.position.set(top.x, y, top.z); TK.fieldGround.focus.value.set(top.x, top.z);
      return;
    }
    if (top) { cam.yaw = Math.atan2(top.x - t.pos.x, top.z - t.pos.z); cam.pitch = -0.1; lastTop = top; top = null; }     // 戻ったら、狙っていた方を向く
    const sens = 0.0052 * camera.fov / 62 * (900 / Math.max(500, innerWidth));
    cam.yaw -= C.state.look.x * sens;
    cam.pitch = Math.max(-0.55, Math.min(0.4, cam.pitch - C.state.look.y * sens));
    C.state.look.x = C.state.look.y = 0;
    look.set(Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(cam.yaw) * Math.cos(cam.pitch));
    const v = views.get(t);
    if (zoom) {
      camera.position.copy(t.pos); camera.position.y += t.riding ? 6.2 : t.spec.H + 0.45;      // 列車では屋根の上から
      if (v) for (const m of v.meshes) m.visible = false;
    } else {
      if (v) for (const m of v.meshes) m.visible = true;
      const pivot = new V3(t.pos.x, t.pos.y + (t.riding ? 8.6 : t.spec.H + 1.3), t.pos.z);
      const big = t.spec.foe === 'super';      // 八咫烏は回転翼と尾が大きいので、引いて少し上から
      const want = pivot.clone().addScaledVector(look, t.riding ? -24 : big ? -23 : t.spec.crusher ? -Math.max(20, t.spec.L * 1.2) : -13);   // 大きい車体は少し引く
      want.y += big ? 3.6 : 1.2;
      const low = new V3(t.pos.x, t.pos.y + t.spec.H * 0.8, t.pos.z);
      const k = Math.min(W.rayObstacles(pivot, want), B.yamato ? TK.landship.ray(pivot, want) : 2);      // 大和の中にも入らない
      if (k <= 1) want.lerpVectors(pivot, want, Math.max(0.1, k - 0.06));
      // 建物が車体を隠すか、カメラのすぐ下にあるときは近寄る
      const under = new V3();
      for (let i = 0; i < 8 && (W.rayObstacles(low, want) <= 1 || W.rayObstacles(want, under.copy(want).setY(want.y - 4.5)) <= 1); i++) want.lerp(pivot, 0.22);
      want.y = Math.max(want.y, W.height(want.x, want.z) + 0.8);
      camera.position.copy(want);
    }
    sunAt.copy(t.pos);
    let yaw = cam.yaw, pitch = cam.pitch;
    if (blend) {
      const far = blend.pos.distanceTo(camera.position);
      blend.k = Math.min(1, blend.k + dt / (MOVE_SEC + Math.min(0.35, far / 900)));      // 遠い相手へは少しだけ長く
      const e = blend.k * blend.k * (3 - 2 * blend.k);
      camera.position.lerpVectors(blend.pos, camera.position, e);
      camera.position.y += Math.sin(Math.PI * e) * Math.min(10, far * 0.05);      // 途中は少し高く通って、丘や建物をくぐらない
      camera.position.y = Math.max(camera.position.y, W.height(camera.position.x, camera.position.z) + 1.5);
      yaw = blend.yaw + Math.atan2(Math.sin(yaw - blend.yaw), Math.cos(yaw - blend.yaw)) * e;      // 向きは左右と上下を別々に回す（真下を向かない）
      pitch = blend.pitch + (pitch - blend.pitch) * e;
      sunAt.lerpVectors(blend.sun, t.pos, e);
      if (blend.k >= 1) blend = null;
    }
    camera.lookAt(seen.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).add(camera.position));
    jolt(dt);
    const o = TK.weather.kind.off; sun.position.set(sunAt.x + o[0], sunAt.y + o[1], sunAt.z + o[2]); sun.target.position.copy(sunAt); TK.fieldGround.focus.value.set(sunAt.x, sunAt.z);
  }

  // 自分が自走砲のときの着弾点の輪（緑は撃てる、赤は砲が向くまで待つ）
  //  上から狙う視点では、画面の中心の十字が狙いで、輪は砲が向いている所。黄色の間は十字を追いかけていて、重なると緑
  let artyRing = null;
  function aimRing() {
    const p = B.player, on = running && B.state === 'fight' && p && !p.dead && !p.riding && p.spec.arty;
    if (!on) { if (artyRing) artyRing.visible = false; return; }
    if (!artyRing) {
      artyRing = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.8, depthTest: false, fog: false }));
      artyRing.renderOrder = 4; scene.add(artyRing);
    }
    const above = topAiming() && top, a = above ? TK.foes.gunPoint(p) : TK.foes.aimAt(p);
    artyRing.visible = true; artyRing.position.set(a.x, W.height(a.x, a.z) + 0.4, a.z);
    const nk = p.nukeLeft > 0 && p.input.he;
    artyRing.scale.setScalar(nk ? TK.NUKE.r : p.spec.arty.hr + (p.spec.arty.spread || 0));   // 斉射はばらける広さまで
    artyRing.material.color.setHex((p.off || 0) > TK.foes.OFF ? (above ? 0xffd34d : 0xff5040) : 0x6fff8a);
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
      if ((C.state.fire || C.state.mouseFire || C.state.tap) && (p.reload <= 0 || p.spec.rapid || p.spec.flame || p.spec.sp === 'laser' || p.spec.fly && !C.state.he)) p.input.fire = true;      // ヘリの機銃は、ロケットの装填中も撃てる
      C.state.tap = false;
      if (p.stash && p.mslLeft !== undefined && !(p.mslLeft > 0) && !B.shells.some(s => s.from === p && s.guide)) C.state.he = false;      // ミサイルを撃ち切ったら、最後の1発が当たった後に機関砲に戻る
      if (p.nukeLeft === 0 || p.nukeLeft < nukeSeen) C.state.he = false;      // 1発撃つたびに、ふつうの弾へ戻る
      nukeSeen = p.nukeLeft;
      p.input.he = C.state.he && (!!p.stash || p.nukeLeft > 0 || !!p.spec.fly || TK.HE.canSwitch(p));
    }
    B.update(dt);
    if (TK.playlog) TK.playlog.tick(dt);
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
  // 切れた履帯: 切れた側の前から、板の帯が地面に垂れて伸びる
  const linkGeo = new THREE.BoxGeometry(1, 0.07, 0.2), linkMat = new THREE.MeshLambertMaterial({ color: 0x141311 });
  function brokenTrack(v, t) {
    const s = t.spec, w = Math.min(0.66, s.W * 0.17), x = (t.cut === 'L' ? 1 : -1) * (s.W / 2 - w / 2 + 0.12), g = new THREE.Group();
    for (let i = 0; i < 10; i++) {
      const m = new THREE.Mesh(linkGeo, linkMat);
      m.scale.x = w; m.position.set(x + Math.sin(i * 2.1) * 0.05, i < 3 ? [0.55, 0.3, 0.12][i] : 0.05, s.L / 2 - 0.35 + i * 0.23);
      m.rotation.set(i < 3 ? [0.9, 0.7, 0.35][i] : 0, Math.sin(i * 1.3) * 0.08 * Math.min(1, i / 3), 0);
      g.add(m);
    }
    v.root.add(g); v.broke = g;
  }
  // 地雷原の地雷（enemy/ambush.js）。掘り返した土の輪の上に、平たい地雷を置く。吹き飛んだものは消す
  let mineOf = null, mineViews = [];
  function syncMines() {
    if (mineOf !== B.ambush) {
      for (const [g] of mineViews) scene.remove(g);
      mineOf = B.ambush; mineViews = [];
      const part = (r0, r1, h, y, color) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, 12), new THREE.MeshLambertMaterial({ color })); m.position.y = y; return m; };
      for (const f of mineOf ? mineOf.fields : []) for (const n of f.mines) {
        const g = new THREE.Group();
        g.add(part(0.75, 0.9, 0.06, 0.03, 0x5a4a32), part(0.45, 0.5, 0.18, 0.13, 0x3d4226), part(0.16, 0.16, 0.08, 0.26, 0x1d1e16));
        g.position.set(n.x, W.height(n.x, n.z), n.z);
        scene.add(g); mineViews.push([g, n]);
      }
    }
    for (const [g, n] of mineViews) g.visible = n.live;
  }
  // 復活直後の無敵: 車体を包む青白い膜（面と網目）。内側からは見えないので、自分の照準の邪魔にならない
  const shieldGeo = new THREE.IcosahedronGeometry(1, 2);
  const shieldMat = new THREE.MeshBasicMaterial({ color: 0x3fd4ff, transparent: true, opacity: 0.28, depthWrite: false, fog: false, blending: THREE.AdditiveBlending });
  const shieldWire = new THREE.MeshBasicMaterial({ color: 0xbff2ff, transparent: true, opacity: 0.75, depthWrite: false, fog: false, wireframe: true });
  const ownMat = shieldMat.clone(), ownWire = shieldWire.clone();      // 自分の膜は前が見えるように薄くする
  ownMat.opacity = 0.07; ownWire.opacity = 0.28;
  function safeShield(t, v, on) {
    if (on && !v.shield) {
      v.shield = new THREE.Group(); v.shield.add(new THREE.Mesh(shieldGeo, t.isPlayer ? ownMat : shieldMat), new THREE.Mesh(shieldGeo, t.isPlayer ? ownWire : shieldWire));
      v.shield.position.y = t.spec.H * 0.5; v.root.add(v.shield);
    }
    if (!v.shield) return;
    v.shield.visible = on;
    if (on) v.shield.scale.setScalar(t.radius * (1.25 + 0.05 * Math.sin(performance.now() / 160)));
  }
  function syncViews(dt) {
    syncMines();
    for (let i = husks.length - 1; i >= 0; i--) if (B.time >= husks[i].until) drop(husks.splice(i, 1)[0]);
    dustT -= dt;
    const emitDust = dustT <= 0; if (emitDust) dustT = 0.09;
    // 大人数の戦闘で重くならないように、細かい形にするのはカメラに近い8両まで
    const nearLimit = views.size > 8 ? Array.from(views.keys(), t => camera.position.distanceTo(t.pos)).sort((a, b) => a - b)[8] : Infinity;
    for (const [t, v] of views) {
      v.root.visible = !t.hidden && !t.riding;        // 隠れている待ち伏せの敵（enemy/ambush.js）
      safeShield(t, v, t.safeUntil > B.time && !t.dead && !t.hidden && !(t.isPlayer && C.state.scope));      // 照準鏡をのぞく間は自分の膜を消す
      if (!t.cut && v.broke) { v.root.remove(v.broke); v.broke = null; }      // 修理された
      v.root.position.copy(t.pos); v.root.quaternion.copy(t.quat);
      if (t.cut && !v.broke) brokenTrack(v, t);
      // 照準鏡で拡大しているときは遠くも細かく
      // 境目で行き来しないように、戻る距離を少し遠くする
      TK.models.detail(v, camera.position.distanceTo(t.pos) < Math.min(t === aimed ? Infinity : nearLimit, (camera.fov < 40 ? 160 : 55) + (v.detailed ? 10 : 0)));   // 照準先は上限の外
      if (t.spec.fly) {                               // ヘリ: ローターを回す（落ちたら止まる）
        if (!t.dead) { v.turret.rotation.y -= dt * 17; if (t.id === 'ka52' || t.id === 'yatagarasu') v.gun.rotation.y += dt * 17; else v.gun.rotation.x += dt * 24; }
        if (v.chin && !t.dead && t.input && t.input.aim) {          // あごの銃座は照準の方へ（上は機首に当たらない角度まで）
          const d = t.input.aim.clone().sub(v.chin.position.clone().applyQuaternion(t.quat).add(t.pos)).applyQuaternion(t.quat.clone().invert());
          v.chin.rotation.set(-Math.max(-1.1, Math.min(0.06, Math.atan2(d.y, Math.hypot(d.x, d.z)))), Math.atan2(d.x, d.z), 0);
        }
        if (v.p.tiltY && !t.dead) {                   // 速いほどナセルを前へ倒す（止まると真上、最高速でほぼ水平）
          const k = Math.max(0, Math.min(1, (t.v / TK.heli.top(t) - 0.15) / 0.75)), want = 1.43 * k * k * (3 - 2 * k), now = v.tilt || 0;
          TK.models.tilt(v, now + Math.max(-1.1 * dt, Math.min(1.1 * dt, want - now)));
        }
        if (emitDust && t.hp < t.spec.hp * 0.5 && Math.random() < 0.6) FX.smoke(t.pos.clone().setY(t.pos.y + v.p.deck * 0.6));
      } else if (t.spec.foe === 'panjan') {            // 車輪は進んだぶん回る（通信のゲストでも回るように、位置の動きから）
        if (v.last) v.turret.rotation.x += Math.min(1, v.last.distanceTo(t.pos) / 1.5);
        (v.last || (v.last = new V3())).copy(t.pos);
        if (emitDust && !t.dead && Math.random() < 0.7) FX.smoke(t.pos.clone().setY(t.pos.y + 1.5));
      } else if (!t.dead) {
        if (v.tread) roll(v, t);                      // 近くの車両だけ履帯を回す
        if (v.wheels && t.spec.spin.axis === 'z') {   // ドリルの刃はいつも回る。走ると速く、相手を削っている間はもっと速く
          const busy = TK.combat.time - (t.drillShow === undefined ? -9 : t.drillShow) < 0.7;
          for (const w of v.wheels) w.rotation.z += dt * (busy ? 22 : 5 + Math.min(9, Math.abs(t.v) * 0.8));
        } else if (v.wheels) {                        // 大きな車輪は進んだぶん回る（下がると逆）
          const last = v.last || (v.last = t.pos.clone()), d = (t.pos.x - last.x) * Math.sin(t.heading) + (t.pos.z - last.z) * Math.cos(t.heading);
          for (const w of v.wheels) w.rotation.x += Math.max(-1, Math.min(1, d / t.spec.spin.r));
          last.copy(t.pos);
        }
        TK.models.lay(v, t.ty, t.pitch, TK.models.fixedHouse(t.id));
        if (v.subs && t.subs) t.subs.forEach((m, i) => { v.subs[i].turret.rotation.y = m.ty; v.subs[i].gun.rotation.x = -(m.pitch || 0); });
        v.barrel.position.z = -t.recoil * t.recoil * 0.45;
        if (t.spec.sp === 'gatling') {      // 撃っている間は束ねた砲身が回る（速すぎると止まって見えるので、毎秒3回転まで）
          v.rs = (v.rs || 0) + ((B.time - (t.gatShow === undefined ? -9 : t.gatShow) < 0.35 ? 20 : 0) - (v.rs || 0)) * Math.min(1, dt * 4);
          v.barrel.rotation.z += v.rs * dt;
        }
        if (emitDust && Math.abs(t.v) > 2 && camera.position.distanceTo(t.pos) < 120) {
          const back = new V3((Math.random() - 0.5) * t.spec.W, 0.3, -t.spec.L / 2 * Math.sign(t.v)).applyQuaternion(t.quat).add(t.pos);
          FX.dust(back, W.stage.high);
        }
        if (emitDust && t.hp < t.spec.hp * 0.4 && Math.random() < 0.35) FX.smoke(t.pos.clone().setY(t.pos.y + v.p.deck));
      }
      if (t.id === 'hq') TK.missionView.hq(v, t, dt, !!B.player && t.team === B.player.team);      // 司令部: レーダーを回し、陣営の色の灯りをつける（壊れたら消す）
      TK.hitfx.update(v, t, dt, emitDust, camera.position.distanceTo(t.pos));    // 弾痕の表示、残骸の炎と煙、飛んだ砲塔
      if (v.marker.visible) { const md = depthOf(t.pos.x, t.pos.y + 3, t.pos.z); v.marker.scale.setScalar(Math.max(1, md / 55) * Math.min(1, Math.max(0.4, md / 26)) * (t.flag || t.leader ? 2 : 1)); }   // 近くの目印が画面をふさがないように小さくする
      if (v.bar) updateBar(v, t);
    }
  }
  // 仲間の耐久: 左上の自分の下に小さく並べる（仲間のいる戦いだけ。多い時は8両まで）
  let squadShown = null;
  function squadHud(p) {
    const list = B.tanks.filter(t => t !== p && t.team === p.team && (t.crew || t.human || t.vsName) && t.id !== 'truck').slice(0, 8);
    const key = list.map(t => t.id + ':' + Math.max(0, Math.ceil(t.hp)) + (t.dead ? 'x' : '')).join();
    if (key === squadShown) return;
    squadShown = key;
    $('squad').innerHTML = list.map(t => {
      const r = t.dead ? 0 : Math.max(0, Math.min(1, t.hp / t.spec.hp));
      return '<div class="' + (t.dead ? 'down' : '') + '"><span>' + (t.dead ? '✕ ' : '') + t.spec.name + '</span><b><i style="width:' + r * 100 + '%;background:' + (r > 0.5 ? '#6fd25a' : r > 0.25 ? '#e8b53a' : '#e5483a') + '"></i></b></div>';
    }).join('');
    $('feed').style.top = ($('status').offsetTop + $('status').offsetHeight + 6) + 'px';   // 撃破の知らせは一覧の下へ
  }
  // 速さ（時速）。設定でオンにしたときだけ。装甲列車に乗っている間は列車の速さ
  let speedOn = false;
  try { speedOn = localStorage.getItem('tk-speed') === '1'; } catch (e) {}
  function speedHud(p) {
    const el = $('spdText'), T = p.riding && B.mission && B.mission.train;
    el.hidden = !speedOn || p.dead;
    if (!el.hidden) el.innerHTML = '<b>' + Math.round(Math.abs(T ? T.v : p.v) * 3.6) + '</b>km/h';
  }
  // 履帯が切れている間は、速さの表示の右隣に知らせと修理までの秒数を出す。直る決まりは8人戦だけ（他では秒数を出さない）
  function trackHud(p) {
    const el = $('trkText'), on = !!p.cut && !p.dead && !p.riding;      // 列車に乗っている間は修理が進まないので出さない
    const fix = on && B.mission && TK.front.KINDS[B.mission.kind] ? Math.max(0, Math.ceil(p.cutSince + TK.front.repairSec() - B.time)) : null;
    const key = on ? 'cut' + fix : '';
    if (el.dataset.k === key) return;
    el.dataset.k = key; el.hidden = !on;
    if (on) el.innerHTML = '<strong>履帯切れ</strong>' + (fix === null ? '' : '<div><span>修理まで</span> <b>' + fix + '</b><span>秒</span></div>');
  }
  // ヘリの弾のボタン。機銃のときは、ロケット弾の装填の進み具合も出す
  function heliAmmo(am, p) {
    const left = Math.ceil(p.reload), done = p.reload <= 0, key = C.state.he ? 'rk' : 'mg' + left;
    if (am.dataset.k !== key) {
      am.dataset.k = key;
      am.innerHTML = C.state.he ? '<span>ロケット弾</span>' : '<span>機銃</span><small class="rkLoad' + (done ? ' ok' : '') + '"><span>ロケット</span> <b>' + (done ? 'OK' : left) + '</b><i></i></small>';
    }
    const bar = am.querySelector('i');
    if (bar) bar.style.width = Math.round(100 * (1 - Math.max(0, p.reload) / Math.max(0.1, p.spec.reload))) + '%';
  }

  function hud(dt) {
    const p = B.player;
    if (!p) { if (eye) watchHud(dt); return; }
    const r = p.hp / p.spec.hp;
    $('hpBar').style.width = r * 100 + '%';
    $('hpBar').style.background = r > 0.5 ? '#6fd25a' : r > 0.25 ? '#e8b53a' : '#e5483a';
    const safe = !p.dead && p.safeUntil > B.time;      // 復活直後の無敵は、耐久の表示でも知らせる
    if (safe) $('hpBar').style.background = '#3fd4ff';
    $('hpText').textContent = p.hp + ' / ' + p.spec.hp + (safe ? '　無敵' : '');
    squadHud(p);
    speedHud(p);
    // 自分の履帯が切れた時と直った時の知らせ（通信の参加者にも出る）
    if (p.dead) p.cutShown = false;      // 復活で直った時は知らせない
    else if (!!p.cut !== !!p.cutShown) {
      p.cutShown = !!p.cut;
      p.cutSince = B.time;
      const text = p.cut ? '履帯を切られた' : '履帯を修復した'; say(text, p.cut ? 'bounce' : 'pen'); feed(text, p.cut ? 'bad' : 'good');
    }
    trackHud(p);
    const alive = B.alive || [1, 1];
    if (!roster()) {
    $('count').innerHTML = B.rules ? B.rules.hud(B) : B.mode === 'team' ? '<b class="good">味方 ' + alive[0] + '</b>　<b class="bad">敵 ' + alive[1] + '</b>' : 'ウェーブ ' + B.wave + '/' + B.waves + '　<b class="bad">敵 ' + alive[1] + '</b>　撃破 ' + B.kills;
    if (B.lives != null && !B.endless) $('count').innerHTML += '　<b>残機 ' + B.lives + '</b>';
    }
    const load = 1 - p.reload / p.reloadMax;
    $('fire').style.setProperty('--load', (load * 360) + 'deg');
    $('fire').classList.toggle('ready', p.reload <= 0);
    // 弾の切り替え（撃ち分けられる車両だけ）
    const am = $('ammo'), can = TK.HE.canSwitch(p);
    const nk = p.nukeLeft > 0;
    am.hidden = !can && !p.stash && !nk && !p.spec.fly; if (p.spec.fly) heliAmmo(am, p); else am.dataset.k = '', am.textContent = nk ? (C.state.he ? '核砲弾 ' + p.nukeLeft : '榴弾') : TK.HE.canister[p.id] ? (C.state.he ? '散弾' : TK.HE.table[p.id] ? '榴弾' : '徹甲弾') : p.stash ? (p.mslLeft === undefined ? (C.state.he ? '火炎' : '75mm砲') : C.state.he ? 'ミサイル ' + p.mslLeft : '機関砲') : can && C.state.he ? '榴弾' : TK.HE.mainName(p); am.classList.toggle('on', (can || !!p.stash || nk || !!p.spec.fly) && C.state.he);
    // 多砲塔: 砲ごとの印（撃てる・装填中・その向きには撃てない）
    const guns = !p.dead && !topAiming() && B.guns(p), gd = $('guns');
    gd.hidden = !guns;
    if (guns) gd.innerHTML = guns.map((x, i) => '<i class="' + (!x.bear ? 'no' : x.reload <= 0 && x.aligned ? 'on' : '') + '">' + Math.floor(i ? p.spec.subs.cal : p.spec.cal) + '</i>').join('');
    // 弾倉式（AMX-50）: 弾倉に残っている発数を同じ場所に出す
    const clip = !guns && !p.dead && B.clipLeft(p);
    if (clip != null && clip !== false) { gd.hidden = false; gd.innerHTML = '<i class="' + (clip ? 'on' : '') + '">弾倉 ' + clip + '/' + p.spec.clip.n + '</i>'; }
    // ためて撃つ（AMX-13改）: ためた発数。撃っている間は残りの発数
    const cg = !p.dead && p.spec.charge;
    if (cg) {
      const v = p.spv || 0, k = v > 100 ? v - 100 : v > 0 ? cg.min + Math.floor(v / 100 * (cg.max - cg.min) + 1e-6) : 0;
      gd.hidden = false; gd.innerHTML = '<i class="' + (k || p.reload <= 0 ? 'on' : '') + '">' + (v > 100 ? '連射 残り' + k : k ? 'ため ' + k + '/' + cg.max + '発' : p.reload > 0 ? '装填中' : '長押しでためる') + '</i>';
    }
    // 報酬の近未来戦車: レーザーの熱・プラズマ砲の溜め・ガトリングの弾倉
    const spx = !guns && !p.dead && p.spec.sp && TK.special.hud(p);
    if (spx) { gd.hidden = false; gd.innerHTML = '<i class="' + (spx.on ? 'on' : spx.danger ? spx.hot ? 'danger heat' : 'danger' : '') + '"' + (spx.color ? ' style="color:' + spx.color + ';border-color:' + spx.color + '"' : '') + '>' + spx.text + '</i>'; }
    const cooling = !p.dead && !p.riding && p.spec.sp === 'laser' && (p.spv || 0) >= 1000;
    $('cooling').hidden = !cooling;
    if (cooling) $('coolPct').textContent = (p.spv - 1000) + '%';
    meltdownView(B, p);
    const msl = p.spec.atgm, flying = (msl || p.stash) && B.shells.some(s => s.from === p && s.guide), moving = (msl || flying) && Math.abs(p.v) > 0.5;      // 持ち替えても、誘導中は知らせる
    const act = flying ? 'guide' : p.reload > 0 ? 'load' : moving ? 'stop' : 'shot';      // ボタンは絵で知らせる（装填中だけ残り秒数）
    const mg = p.spec.fly && !C.state.he || p.spec.sp === 'laser' && !p.riding && (p.spv || 0) < 1000;      // 機銃は装填を待たない
    if (mg) { $('fire').style.setProperty('--load', '360deg'); $('fire').classList.add('ready'); }
    $('fire').dataset.s = mg ? 'shot' : act; $('fireText').textContent = !mg && act === 'load' ? p.reload.toFixed(1) : '';
    // 砲が今向いている先
    const g = $('gunmark');
    if (!p.dead && !topAiming()) {
      const ride = p.riding && TK.trainRide.gun(p), v0 = ride ? ride.shell : p.spec.shell;      // 列車に乗っている間は、次に撃つ列車の砲
      const m = ride ? TK.trainRide.muzzle(p, ride) : B.muzzlePoint(p), d = Math.max(8, m.pos.distanceTo(p.input.aim)), tm = d / v0 / (p.spec.fixShell ? Math.max(0.5, Math.hypot(m.dir.x, m.dir.z)) : 1);      // 臼砲は山なりなので、水平の距離で数える
      const end = m.pos.clone().addScaledVector(m.dir, tm * v0); if (!msl) end.y -= 4.9 * tm * tm;
      // 途中の地面や建物に当たるなら、当たる所に赤い印を出す（照準の先は見えていても、砲の高さからは届かない）
      let blocked = false;
      if (!p.spec.arty && !msl) for (let k = 1, a = m.pos; k <= 4; k++) {
        const u = k / 4, b = m.pos.clone().addScaledVector(m.dir, tm * u * v0); b.y -= 4.9 * tm * tm * u * u;
        const h = W.rayShell(a, b, p.pos);
        if (h < 1) { const at = a.clone().lerp(b, h); if (at.distanceTo(m.pos) < d - 6) { end.copy(at); blocked = true; } break; }
        a = b;
      }
      // ヘリの印は弾の行き先そのもの: 機銃は狙った所、ロケットは機首の前の範囲（丸い照準になる）
      if (p.spec.fly) { end.copy(C.state.he ? TK.heli.rocketAt(p) : p.input.aim); blocked = false; }
      g.classList.toggle('rkt', !!p.spec.fly && C.state.he);
      g.classList.toggle('blocked', blocked);
      end.project(camera);
      g.style.display = end.z < 1 ? 'block' : 'none';
      g.style.left = (end.x * 0.5 + 0.5) * innerWidth + 'px';
      g.style.top = (-end.y * 0.5 + 0.5) * innerHeight + 'px';
      // 列車の上は砲塔の向き終わり、ヘリは武器ごと（機銃はいつでも、ロケットは装填済み）
      const aimed2 = p.riding ? TK.trainRide.offAim(p) < 0.03 && p.reload <= 0 : p.spec.fly ? !C.state.he || p.reload <= 0 : p.off < 0.02 && p.reload <= 0;
      g.classList.toggle('on', !blocked && aimed2 && !flying && !moving);      // 緑は、狙いが定まって装填も済んだとき
    } else g.style.display = 'none';
    $('cross').style.display = p.dead ? 'none' : 'block';
    const tilt = !p.dead && !p.riding && p.pblock;
    if (tilt || $('tiltHint')) {
      let h = $('tiltHint');
      if (!h) { h = document.createElement('div'); h.id = 'tiltHint'; $('cross').parentNode.appendChild(h); }
      h.textContent = tilt ? '主砲はこれ以上' + (tilt > 0 ? '上げられない' : '下げられない') : ''; h.hidden = !tilt;
    }
    $('spectate').hidden = !(p.dead && B.state === 'fight');
    if (p.dead) { const text = killedBy + (p.down > 0 ? 'やられた。復活まで ' + Math.ceil(p.down) + ' 秒' : '撃破された。味方の戦いを観戦中'), n = $('spectate').firstChild; if (n.textContent !== text) n.textContent = text; }
    if (p.dead) C.unlock();                                    // 観戦中はメニューのボタンを押せるように
    document.body.classList.toggle('dead', p.dead);
    document.body.classList.toggle('scoped', C.state.scope && !p.dead && !p.spec.arty);
    msgTimer -= dt; if (msgTimer <= 0) $('msg').className = '';
    bannerT -= dt; if (bannerT <= 0) { $('banner').classList.remove('show'); if (nextTip) { banner(nextTip, 4.5); nextTip = ''; } }
    hurtTimer -= dt;
    const h = $('hurt');
    h.style.opacity = Math.max(0, Math.min(1, hurtTimer));
    // 画面の上が正面。世界の角は左回りが正、画面の回転は右回りが正
    h.style.transform = 'translate(-50%,-50%) rotate(' + (cam.yaw - hurtAng) + 'rad) scale(' + hurtSize + ')';
    drawMini(p);
  }
  const MINI_LONG = 550;                                       // 縦長の戦場のミニマップに入る半径（m）。自陣からは敵の復活地点が外れる
  function drawMini(p) {
    const long = W.WIDE < W.HALF;                              // 縦長の戦場は全体を出さず、自分を中心に拡大する
    const c = mini.canvas, n = c.width, s = n / (long ? MINI_LONG * 2 : W.HALF * 2 * 1.42), edge = W.HALF * s;      // 正方形は、回しても四隅まで入る縮尺
    mini.clearRect(0, 0, n, n);
    mini.save();
    mini.translate(n / 2, n / 2); mini.rotate(cam.yaw);          // 見ている方向が上
    const X = x => -x * s, Y = z => -z * s;
    if (long) mini.translate(-X(p.pos.x), -Y(p.pos.z));
    if (B.map) TK.hmapView.mini(mini, X, Y, s);
    mini.fillStyle = 'rgba(200,200,190,.45)';
    for (const o of W.obstacles) if (!o.ghost && o.kind !== 'water') mini.fillRect(X(o.x) - o.hx * s, Y(o.z) - o.hz * s, o.hx * 2 * s, o.hz * 2 * s);
    mini.fillStyle = 'rgba(70,130,190,.6)';
    for (const o of W.obstacles) if (o.kind === 'water') mini.fillRect(X(o.x) - o.hx * s, Y(o.z) - o.hz * s, o.hx * 2 * s, o.hz * 2 * s);
    mini.strokeStyle = 'rgba(255,211,77,.9)'; mini.lineWidth = 2; mini.strokeRect(-W.WIDE * s, -edge, W.WIDE * s * 2, edge * 2); mini.lineWidth = 1;      // 戦場の端
    TK.missionMini.draw(mini, X, Y, s, cam.yaw);              // 任務の目標と範囲円（mission/mini_map.js）
    if (B.mission && B.mission.items) { mini.fillStyle = '#4dff6a'; for (const it of B.mission.items) { mini.fillRect(X(it.x) - 5, Y(it.z) - 1.5, 10, 3); mini.fillRect(X(it.x) - 1.5, Y(it.z) - 5, 3, 10); } }
    if (B.train) { mini.strokeStyle = 'rgba(70,50,40,.9)'; mini.lineWidth = 2; mini.beginPath(); mini.moveTo(-edge, Y(B.train.z)); mini.lineTo(edge, Y(B.train.z)); mini.stroke(); mini.lineWidth = 1; }
    if (B.yamato) TK.landship.mini(mini, X, Y, s);
    for (const t of B.tanks) {
      if (t.dead || t.hidden) continue;
      const foe = t.team !== 0;
      mini.fillStyle = t.isPlayer ? '#fff' : foe ? '#ff5540' : '#49b6ff';
      mini.save(); mini.translate(X(t.pos.x), Y(t.pos.z)); mini.rotate(foe ? -cam.yaw : -t.heading); if (t.flag || t.leader) mini.scale(1.8, 1.8);
      mini.beginPath();
      if (t.isPlayer) { mini.moveTo(0, -6); mini.lineTo(4.5, 5); mini.lineTo(-4.5, 5); }
      else if (foe) { mini.moveTo(-4, -3.5); mini.lineTo(4, -3.5); mini.lineTo(0, 4.5); mini.closePath(); }      // 敵は逆三角
      else { mini.moveTo(0, -5); mini.lineTo(3.5, 4); mini.lineTo(-3.5, 4); }
      mini.fill(); mini.restore();
    }
    // 自走砲の上からの視点: 狙っている所は白い十字と自分からの線、砲が向いている所は着弾の円で出す（色は地面の円と同じ）
    if (topAiming() && top) {
      const nk = p.nukeLeft > 0 && p.input.he, r = nk ? TK.NUKE.r : p.spec.arty.hr + (p.spec.arty.spread || 0), x = X(top.x), y = Y(top.z), gp = TK.foes.gunPoint(p), gx = X(gp.x), gy = Y(gp.z);      // 白い十字が狙い。円は砲が向いている所で、後から追いかける
      mini.strokeStyle = 'rgba(255,255,255,.6)'; mini.beginPath(); mini.moveTo(X(p.pos.x), Y(p.pos.z)); mini.lineTo(x, y); mini.stroke();
      mini.strokeStyle = (p.off || 0) > TK.foes.OFF ? '#ffd34d' : '#6fff8a'; mini.lineWidth = 2.5; mini.beginPath(); mini.arc(gx, gy, Math.max(6, r * s), 0, Math.PI * 2); mini.stroke(); mini.lineWidth = 1;
      mini.strokeStyle = '#fff'; mini.beginPath(); mini.moveTo(x - 5, y); mini.lineTo(x + 5, y); mini.moveTo(x, y - 5); mini.lineTo(x, y + 5); mini.stroke();
    }
    mini.restore();
  }

  // 核砲弾の炸裂: 画面が白く光り、火の玉ときのこ雲が上がり、遅れて轟音と揺れが来る
  function nukeBlast(a) {
    const at = new V3(a.x, W.height(a.x, a.z), a.z), rnd = k => (Math.random() - 0.5) * k;
    const up = (y, r) => new V3(at.x + rnd(r), at.y + y, at.z + rnd(r));
    const flash = document.createElement('div');
    flash.style.cssText = 'position:fixed;inset:0;background:#ffe9c0;pointer-events:none;z-index:30;opacity:.35;transition:opacity 1s ease-out';
    document.body.appendChild(flash);
    setTimeout(() => { flash.style.opacity = '0'; }, 80); setTimeout(() => flash.remove(), 1300);
    FX.burst(at.clone(), 8);
    for (let i = 0; i < 26; i++) FX.puff(up(10, 40), i % 3 ? 0xe07818 : 0xffb040, 36 + Math.random() * 20, 1 + Math.random(), new V3(rnd(12), 8 + Math.random() * 8, rnd(12)), { opacity: 0.95, grow: 1.5 });      // 火の玉
    for (let i = 0; i < 40; i++) FX.puff(up(i * 2.6, 12), 0x6a5c4c, 17 + Math.random() * 8, 6 + Math.random() * 2, new V3(rnd(2), 3 + Math.random() * 2, rnd(2)), { opacity: 0.85, grow: 1.5 });                      // 柄
    for (let i = 0; i < 60; i++) { const q = Math.random() * Math.PI * 2, d = Math.random() * 50; FX.puff(new V3(at.x + Math.cos(q) * d, at.y + 108 + rnd(22), at.z + Math.sin(q) * d), i % 4 ? 0x4a4038 : 0xd87828, 30 + Math.random() * 16, 6 + Math.random() * 2, new V3(Math.cos(q) * 5, 3, Math.sin(q) * 5), { opacity: 0.85, grow: 1.6 }); }   // 傘
    for (let i = 0; i < 48; i++) { const q = i / 48 * Math.PI * 2; FX.puff(new V3(at.x + Math.cos(q) * 8, at.y + 2, at.z + Math.sin(q) * 8), 0xb8a888, 8, 2.2, new V3(Math.cos(q) * 30, 0.5, Math.sin(q) * 30), { opacity: 0.6, grow: 2 }); }   // 地を走る衝撃波
    const wait = Math.min(1500, camera.position.distanceTo(at) / 340 * 1000);
    setTimeout(() => { A.boom(1); shake = Math.max(shake, 1.6); setTimeout(() => A.boom(1), 250); setTimeout(() => A.boom(0.8), 600); }, wait);
  }
  function frame(dt) {
    if (running && (!paused || net)) {                     // 通信プレイは一時停止しても戦いは続く
      acc = Math.min(acc + dt, 0.2);
      placeCamera(dt);
      while (acc >= STEP) { tick(STEP); acc -= STEP; }
      placeCamera(0);
      syncViews(dt);
      if (!rivalSaid && B.time > 4) for (const t of B.tanks) {      // ライバル敵が戦場に現れたら1回だけ知らせる
        const rk = !t.hidden && !t.dead && rivalOf(t);
        if (rk) { rivalSaid = true; TK.rivals.met(rk); banner('ライバル「' + TK.rivals.LIST[rk].name + '」が現れた　' + t.spec.name + '（' + TK.rivals.LIST[rk].note + '）', 3.2); break; }
      }
      if (B.mission) { TK.missionView.update(); missionT -= dt; if (missionT <= 0) { missionT = 0.25; $('mission').textContent = B.netStatus != null ? B.netStatus : TK.missions.status(); } }
      if (B.map) TK.hmapView.update(scene, B, dt);
      TK.dora.view(scene, TK.combat); TK.landship.view(scene, TK.combat, renderer); TK.foeView.update(scene, B);
      // 落ちてくる弾の音は、自分の近くに落ちるものほど大きい
      for (const a of B.arty) if (a.t >= 0 && !(a.salvo || a).heard && a.dur - a.t <= 1.8 && B.player && !B.player.dead) {
        const c = a.salvo || a;                                // 斉射は1回だけ鳴らす
        c.heard = true;
        const dx = c.x - B.player.pos.x, dz = c.z - B.player.pos.z, d = Math.hypot(dx, dz);
        A.whistle(a.dur - a.t, 1 - d / 90, d < 1 ? 0 : -Math.sin(Math.atan2(dx, dz) - cam.yaw));
      }
      for (const t of B.tanks) if (t.burning && !t.dead && !t.gone && Math.random() < dt * 14) FX.burning(t.pos);
      FX.update(dt, B.shells);
      // ミサイルの飛ぶ音: 自分の戦車からの距離で大きさ、向きで左右
      if ((hissT -= dt) <= 0 && B.player) {
        hissT = 0.2;
        for (const s of B.shells) if (s.atgm || s.guide || !s.train && s.from && s.from.spec.atgm && !s.from.stash) {
          const dx = s.pos.x - B.player.pos.x, dz = s.pos.z - B.player.pos.z, d = Math.hypot(dx, dz);
          A.hiss(1 - d / 220, d < 1 ? 0 : -Math.sin(Math.atan2(dx, dz) - cam.yaw));
        }
      }
      hud(dt); TK.trainUI.hud();
      const p = B.player;
      // ヘリの羽音: いちばん近いヘリとの距離で大きさを決める
      let air = 0; for (const o of B.tanks) if (o.spec.fly && !o.dead && !o.hidden) air = Math.max(air, 1 - camera.position.distanceTo(o.pos) / 320);
      if (air > 0 && B.state === 'fight') A.rotor(air);
      const s = p && p.spec, tracked = !!s && !(s.onWheels || s.wheels || s.fly || s.rail || s.foe === 'wheeled' || NO_TRACK.has(s.id));
      A.engine(p && !p.dead && !p.riding && B.state === 'fight' ? Math.min(1, Math.abs(p.v) / p.spec.speed + Math.abs(p.input.steer) * 0.3) : -1, tracked);
      if (endTimer > 0) { endTimer -= dt; if (endTimer <= 0) result(); }
    } else if (!running) {
      // メニューの後ろで選んだ車両を回して見せる
      showcase(dt);
    }
    TK.weather.update(camera, dt, C.state.scope); renderer.render(scene, camera);
  }
  let show = null, showId = '', showStage = '', spin = 0;
  function dropShow() { scene.remove(show.root); if (show.hullMat) show.hullMat.dispose(); if (show.paintMat) show.paintMat.dispose(); }
  // いまの場面の曲。毎コマ呼ぶ（同じ曲なら何もしない）
  // 戦闘の曲は1戦につき1曲（途中で切り替えない）。録音の11曲（music/）から、場面で決める
  //  キャンペーンは面ごとに大戦・冷戦・現代のどれか、史実モードは戦いごとに史実の曲かその3曲のどれか（どちらも決まっていて、毎回同じ）
  let battleSong = '', songOpt = null;       // songOpt: 曲を選ぶための出撃の設定（同じ PC の窓のゲストは camp が無いので別に持つ）
  const ERA_SONGS = ['ww2', 'cold', 'modern'];
  // 面ごとの曲の並び。でたらめに見えて、隣の面とは重ならない（戦いの乱数は使わない。通信がずれるため）
  const stageSong = stage => {
    let k = 0, r = 20270101;
    for (let i = 0; i <= stage; i++) { r = r * 48271 % 2147483647; k = (k + 1 + (r >> 8) % 2) % 3; }
    return ERA_SONGS[k];
  };
  const bossHere = () => B.tanks.some(t => !t.dead && t.spec.foe === 'boss');
  // 迎撃戦・8対8の曲は地形で選ぶ（雪原・砂漠・市街）。どれでもなければ null
  const landSong = () => {
    const w = TK.world.stage;
    return !w ? null : w.snowy || w.ground === 'snow' ? 'snow' : w.ground === 'sand' ? 'desert' : w.town || w.longTown || /市街|街区|旧市街|下町|路地/.test(w.name) || /_city$/.test(w.fieldMap || '') ? 'town' : null;
  };
  const COMMON = ['siege', '8vs8', 'odd', 'scope', 'blitz', 'wave', 'giant'];
  let turn = 0;       // 地形の曲が無い戦いは、出撃のたびに順番に回す
  function pickSong() {
    const stage = songOpt && songOpt.campaign ? songOpt.campaign.stage : -1, S = stage >= 0 ? TK.CAMPAIGN.STAGES[stage] : null;
    const boss = S && (S.mission === 'yamato' || S.mission === 'dora') || bossHere();
    if (boss) return 'mp3:boss';
    if (S) return 'mp3:' + stageSong(stage);
    if (songOpt && songOpt.history) return 'mp3:' + ['history', ...ERA_SONGS][[...String(songOpt.history.battle)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 0) % 4];
    // 迎撃戦・防衛線・侵攻戦・日替わり・8対8・サンドボックス・通信対戦は共通。地形の曲が無ければ、COMMON を順番に
    return 'mp3:' + (landSong() || COMMON[turn++ % COMMON.length]);
  }
  function song() {
    if (running) {
      if (!$('result').hidden) return B.state === 'win' ? 'win' : 'lose';
      if (!battleSong) battleSong = pickSong();
      else if (battleSong !== 'mp3:boss' && bossHere()) battleSong = 'mp3:boss';      // 迎撃戦の途中の波で親玉が出たら切り替える
      return battleSong;
    }
    if (!$('camp').hidden) return $('camp').classList.contains('inShop') ? 'shop' : 'menu';   // 起動して最初に出る画面はメインテーマ
    if (!$('siege').hidden && $('siege').classList.contains('inShop')) return 'shop';
    if (!$('siege').hidden || !$('sandbox').hidden || !$('daily').hidden) return 'lounge';      // 迎撃戦・8人戦・サンドボックスのメニューは明るい曲（史実モードは変えない）
    return !$('hist').hidden ? 'base' : 'menu';
  }
  function showcase(dt) {
    if (showStage !== sel.stage) {
      for (const v of views.values()) drop(v);
      views.clear(); FX.clear();
      showStage = sel.stage; TK.hmapView.restore(scene); W.generate(sel.stage, 7); sky('clear'); W.build(scene);
    }
    // 回すのは、今の自分の戦車（部屋にいる間は、部屋で乗る車両）。迷彩と熟練の飾りも戦闘と同じ
    const own = TK.campaign.state(), room = TK.netUI.tank();
    const mine = room && TK.campaign.tankOf(own.player).id !== room ? own.garage.find(g => g.id === room) : TK.campaign.tankOf(own.player);
    const id = mine && TK.byId[mine.id] ? mine.id : sel.tank, camo = mine && mine.camo, stars = TK.mastery.stars(id), key = [id, camo, stars].join();
    if (showId !== key || (show && !show.root.parent)) {
      if (show) dropShow();
      show = TK.models.build(id); showId = key; scene.add(show.root);
      if (camo) TK.models.paint(show, camo);
      TK.mastery.decorate(show, stars);
      if (TK.byId[id].naval) TK.missionView.naval(show);
      const rough = TK.models.proto(id).fallback;
      TK.models.loadNear(id).then(() => { if (rough && showId === key && !TK.models.proto(id).fallback) showId = ''; });
    }
    TK.models.detail(show, true);
    spin += dt * 0.35;
    const y = W.height(0, 0);
    show.root.position.set(0, y, 0); show.root.rotation.y = spin;
    camera.fov = 40;
    const panel = innerWidth > innerHeight ? document.querySelector('.sheet').offsetWidth : 0;
    camera.setViewOffset(innerWidth, innerHeight, -panel / 2, 0, innerWidth, innerHeight);
    // 大きい車両は、はみ出さないように離して見る（普通の戦車は今までの構図）
    const big = TK.byId[id].L > 9 ? TK.byId[id].L / 6.4 : 1, k = Math.max(1, 1.5 / camera.aspect) * big;
    camera.position.set(9 * k, y + 5.2 * k, 11 * k);
    camera.lookAt(0, y + 1.0 * big, 0);
    sun.position.set(60, y + 100, 35); sun.target.position.set(0, y, 0); TK.fieldGround.focus.value.set(0, 0);
  }
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.1, (now - last) / 1000 || 0.016);
    last = now;
    const playing = running;
    frame(dt);
    const me = B.player;
    TK.juice.low(running && B.state === 'fight' && me && !me.dead ? me.hp / me.spec.hp : 1);
    A.bgm(song());
    if (playing && show) { dropShow(); show = null; showId = ''; showStage = ''; }
  }

  return { markLegend: legend,
    init, start, toMenu, quit: () => toMenu(!!net || TK.netUI.inRoom()), pause, sel,
    cancelNet: () => { netWaiting++; }, keep: () => { if (net) keepResult(); },      // keep: 次の出撃が届く前に、決着した戦いの記録を残す
    // メニューの大きいボタン
    go() { TK.campaignUI.open(); },
    rematch() { keepResult(); const s = camp.siege; $('result').hidden = true; start(TK.siege.frontOpt(s.front, s.fixed ? s.gauge : undefined, s.pure)); },
    again() { keepResult(); if (net) toMenu(); else if (camp && campDone) toMenu(); else start(camp && camp.siege && camp.siege.front ? TK.siege.frontOpt(camp.siege.front, camp.siege.fixed ? camp.siege.gauge : undefined, camp.siege.pure) : camp && camp.siege && camp.siege.daily ? TK.daily.battleOpt() : camp && camp.siege ? TK.siege.battleOpt(camp.siege.fixed ? { level: camp.siege.gauge } : undefined) : camp || undefined); },      // 迎撃戦のやり直しは負けに数えて編成も引き直す
    profile(open) { if (open) $('profBody').innerHTML = TK.profile.view(); $('profBox').hidden = !open; if (open && TK.playlog) TK.playlog.view(); },
    volume(open) {
      for (const i of document.querySelectorAll('#volBox input')) {
        const show = () => { i.nextElementSibling.textContent = i.value; };
        i.value = A.volume(i.dataset.vol); i.oninput = () => { A.setVolume(i.dataset.vol, i.value); show(); }; show();
      }
      // 言語を変えると読み直すので、戦いの最中と通信の部屋では出さない
      $('langBlock').hidden = running || !!(TK.netUI && TK.netUI.inRoom());
      $('spdBtn').textContent = speedOn ? '速度表示 ON' : '速度表示 OFF';
      $('boomBtn').textContent = FX.fancy() ? '撃破の演出: 派手' : '撃破の演出: 以前';
      $('volBox').hidden = !open;
    },
    speed() {
      speedOn = !speedOn;
      try { localStorage.setItem('tk-speed', speedOn ? '1' : '0'); } catch (e) {}
      $('spdBtn').textContent = speedOn ? '速度表示 ON' : '速度表示 OFF';
      if (B.player) speedHud(B.player);
    },
    boomFx() {
      FX.setFancy(!FX.fancy());
      $('boomBtn').textContent = FX.fancy() ? '撃破の演出: 派手' : '撃破の演出: 以前';
    },
    sound() {
      const label = A.toggle() ? '音 ON' : '音 OFF';
      for (const b of document.querySelectorAll('.soundBtn')) b.textContent = label;
    },
    watchUp: v => { eyeUp = v; },
    cam, get camera() { return camera; }, get renderer() { return renderer; }
  };
})();

TK.game.init();
