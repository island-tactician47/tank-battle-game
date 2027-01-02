// 戦車戦 - 通信プレイの進行（部屋・顔ぶれ・ホストの計算とゲストの写し）
//  ホストだけが戦いを計算する（ホスト権威）。ゲストは自分の入力を送り、ホストから届く写しを描く
//  画面には触らない（部屋の画面は net/ui.js、戦いの画面は game.js がいつもどおり描く）
window.TK = window.TK || {};
TK.net = TK.net || {};

TK.net.session = (function () {
  const L = TK.net.link, C = TK.net.codec, V3 = THREE.Vector3;
  const SNAP_SEC = 0.05, INPUT_SEC = 1 / 30, LOST_SEC = 3, HOST_LOST_SEC = 6, MAX_PLAYERS = 8;
  const RELAY = ['spawn', 'remove', 'fire', 'impact', 'hit', 'kill', 'wave', 'cleared', 'objective', 'artyFire', 'artyBoom', 'atgm', 'burst', 'canister', 'flame', 'jet', 'subFire', 'blast', 'ram', 'shipHit', 'shipMg', 'sunk', 'revive', 'beam', 'drill', 'special', 'craft'];
  const S = { role: null, room: '', link: null, me: '', host: '', players: [], setup: null, inGame: false, opt: null, on: {} };
  const tell = (name, a) => { if (S.on[name]) S.on[name](a); };
  let helloTimer = 0;

  // ------------------------------------------------ 部屋
  function host(room, me, kind) {
    leave();
    Object.assign(S, { role: 'host', room, link: L.open(kind || 'tabs', room, null, true), players: [], inGame: false });
    S.me = S.host = S.link.id;
    TK.i18n.name(me.name);
    S.players = [{ peer: S.me, name: me.name, tank: me.tank, mod: me.mod, camo: me.camo, team: 0 }];
    watch();
    S.setup = Object.assign({ kind: '', stage: 'plain', size: 3, difficulty: 'normal', fill: true }, S.setup || {});
    S.link.on = hostMsg;
    lobby();
  }
  function join(room, me, kind) {
    leave();
    Object.assign(S, { role: 'guest', room, link: L.open(kind || 'tabs', room), players: [], host: '', inGame: false, setup: null });
    S.me = S.link.id; S.mine = me;
    S.link.on = guestMsg;
    watch();
    const hello = () => { if (S.role === 'guest' && !S.players.some(p => p.peer === S.me)) S.link.send({ type: 'hello', name: me.name, tank: me.tank, mod: me.mod, camo: me.camo, ai: me.ai }); };
    hello(); helloTimer = setInterval(hello, 1000);
  }
  // つながり具合を画面へ。直結の番号はつながってから決まるので、そのたびに覚え直す
  function watch() {
    S.status = { state: 'wait', text: '' };
    S.link.onstatus = (state, text) => {
      if (S.link) S.me = S.link.id;
      if (S.role === 'host' && S.players[0]) S.host = S.players[0].peer = S.me;
      S.status = { state, text }; tell('status', S);
    };
  }
  function leave() {
    if (S.link) { S.link.send({ type: 'bye' }); S.link.close(); }
    clearInterval(helloTimer);
    endGame();
    TK.i18n.forget();
    Object.assign(S, { role: null, link: null, players: [], host: '', inGame: false, preparing: false, busy: false });
  }
  const lobby = () => { S.link.send({ type: 'lobby', players: S.players, setup: S.setup }); tell('lobby', S); };
  function setSetup(patch) { if (S.role !== 'host') return; Object.assign(S.setup, patch); lobby(); }
  // 自分の戦車とチームを変える（ゲストはホストに頼む）
  function pick(patch) {
    if (S.role === 'host') { Object.assign(S.players[0], patch); lobby(); }
    else if (S.role === 'guest') { Object.assign(S.mine, patch); S.link.send(Object.assign({ type: 'pick' }, patch)); }
  }
  function setTeam(peer, team) { const p = S.players.find(x => x.peer === peer); if (S.role === 'host' && p) { p.team = team; lobby(); } }

  // ゲストから届いた強化と迷彩は、知っている項目だけを使う
  function cleanMod(mod) {
    const out = {};
    for (const k of Object.keys(TK.siege.UPGRADES)) { const n = Math.floor(Number(mod && mod[k]) * 2) / 2; if (n > 0) out[k] = Math.min(TK.siege.LEVEL_LIMIT, n); }
    return Object.keys(out).length ? out : null;
  }
  const cleanCamo = c => typeof c === 'string' && TK.camo.get(c) ? c : null;
  // 防衛線・侵攻戦に連れて行く自分の仲間（3両まで）
  const cleanAI = list => (Array.isArray(list) ? list : []).slice(0, 3).filter(a => a && Object.prototype.hasOwnProperty.call(TK.byId, a.id) && a.id !== 'hq' && TK.campaign.aiCanRide(a.id) && !['boomer', 'fixed', 'naval', 'rail'].some(k => TK.byId[a.id][k]))
    .map(a => ({ id: a.id, mod: cleanMod(a.mod), camo: cleanCamo(a.camo), level: Math.max(1, Math.min(TK.CAMPAIGN.MAX_LEVEL || 30, Math.floor(Number(a.level)) || 1)) }));
  // 進み具合は数だけを受ける
  const cleanInfo = i => { const n = v => Math.max(0, Math.floor(Number(v)) || 0), f = i.f || {}; return { c: n(i.c), g: n(i.g), b: n(i.b), w: n(i.w), k: n(i.k), n: n(i.n), f: { hold: n(f.hold), assault: n(f.assault), zone: n(f.zone) } }; };
  function hostMsg(m) {
    const p = S.players.find(x => x.peer === m.from);
    if (m.type === 'hello' && !p && !S.inGame && !S.preparing && S.players.length < MAX_PLAYERS) {
      const ok = !!TK.byId[m.tank];
      TK.i18n.name(String(m.name || '').slice(0, 12));
      S.players.push({ peer: m.from, name: String(m.name || 'ゲスト').slice(0, 12), tank: ok ? m.tank : S.players[0].tank, mod: ok ? cleanMod(m.mod) : null, camo: ok ? cleanCamo(m.camo) : null, ai: cleanAI(m.ai), team: S.players.length % 2 });
      lobby();
    } else if (m.type === 'hello' && p) lobby();
    else if (m.type === 'hello' && (S.inGame || S.preparing)) S.link.send({ type: 'busy' }, m.from);
    else if (m.type === 'pick' && p) { if (TK.byId[m.tank]) Object.assign(p, { tank: m.tank, mod: cleanMod(m.mod), camo: cleanCamo(m.camo), ai: cleanAI(m.ai) }); if (m.info) p.info = cleanInfo(m.info); if (m.team === 0 || m.team === 1) p.team = m.team; if (typeof m.ready === 'boolean') p.ready = m.ready; lobby(); }
    else if (m.type === 'bye' && p) { S.players.splice(S.players.indexOf(p), 1); if (S.inGame) lost(m.from); else lobby(); }
    // 'in' は今の戦いのものだけ受ける: 前の戦いの入力は番号が大きく、残すと新しい入力が全部古い扱いになる
    else if (m.type === 'in' && S.inGame && m.n === round) { const r = remote[m.from]; if (r && !(m.q <= r.q)) { r.f = m.f; r.q = m.q; r.at = clock; if (m.f[5]) r.fire = true; if (m.f[7]) r.ride = m.f[7]; } }
  }
  function guestMsg(m) {
    if (m.type === 'lobby') {
      if (!S.host) S.host = m.from;
      if (m.from !== S.host) return;
      if (S.busy) { S.busy = false; S.status = { state: 'open', text: '' }; }
      for (const p of m.players) TK.i18n.name(p.name);
      S.players = m.players; S.setup = m.setup; tell('lobby', S);
    } else if (m.type === 'busy' && !S.players.some(p => p.peer === S.me)) { S.busy = true; S.status = { state: 'wait', text: '部屋は戦いの最中です。終わると自動で入ります' }; tell('status', S); }
    else if (m.from !== S.host) return;
    else if (m.type === 'start') { S.opt = m.opt; tell('start', m.opt); }
    else if (m.type === 'snap' && S.inGame) { inbox.push(m); lastSnapAt = clock; }
    else if (m.type === 'over' && S.inGame) hostGone('部屋主が戦いをやめた');
    else if (m.type === 'bye') { S.host = ''; S.players = []; tell('closed', S); if (S.inGame) hostGone(); }
  }

  // ホスト: 対戦を始める（顔ぶれと設定から。AIの戦車もここで決めてしまう）
  function start() {
    if (S.role !== 'host') return null;
    const why = S.setup.kind ? TK.modes.vs.check(S.setup, S.players) : '遊び方を選んでください';
    return why || deliver(TK.modes.vs.build(S.setup, S.players));
  }
  // ホスト: いつもの画面の出撃の設定を、部屋の全員の戦いにする（game.js の start から呼ばれる）
  function launch(base) {
    const opt = TK.modes.coop.wrap(base, S.players, S.setup.fill);
    return typeof opt === 'string' ? opt : deliver(opt);
  }
  // 出撃の準備がまだの参加者の名前（部屋主のときだけ）
  const waiting = () => S.role === 'host' ? S.players.slice(1).filter(p => !p.ready).map(p => p.name) : [];
  function deliver(opt) {
    if (S.preparing) return '前の出撃の準備中です';
    const wait = waiting();
    if (wait.length) return '出撃の準備ができていない人がいます: ' + wait.join('・') + '（部屋の画面で「出撃準備完了」を押してもらってください）';
    opt.round = Math.floor(Math.random() * 1e9) + 1;      // どの戦いの入力かを見分ける番号
    const send = () => { for (const p of S.players) p.ready = false; lobby(); S.link.send({ type: 'start', opt }); tell('start', opt); };      // 準備完了は1戦ごと
    // 読めない車両の置き換えは、配る前にホストで済ませる（ゲストと顔ぶれをそろえる）
    //  読む間は新しい参加を受けない。部屋を出て作り直したら、古い設定は配らない
    if (TK.stock && TK.stock.need(opt).length) {
      const link = S.link; S.preparing = true;
      TK.stock.prepare(opt).then(() => { if (S.link !== link) return; S.preparing = false; if (S.role === 'host' && !S.inGame) send(); });
    } else send();
    return null;
  }

  // ------------------------------------------------ 戦いの始まりと終わり（game.js が B.start の直後に呼ぶ）
  let B = null, round = 0, clock = 0, sendT = 0, snapN = 0, events = [], wrapped = null, obs0 = [], remote = {}, inbox = [], lastSnapAt = 0, byNid = new Map(), shells = new Map(), arty = new Map(), salvos = new Map(), broke = new Set(), myReal = 0;
  function began(opt) {
    B = TK.combat; S.inGame = true; round = opt.round; seq = 0; sent = new Map(); hist = []; pred = null; clock = 0; sendT = 0; events = []; inbox = []; lastSnapAt = 0; remote = {};
    obs0 = TK.world.obstacles.slice(); broke = new Set(); shells = new Map(); arty = new Map(); salvos = new Map();
    S.opt = opt;      // 部屋主の側でも、切断の引き継ぎで対戦かどうかを見る
    if (opt.coop) TK.modes.coop.after(B, opt);
    if (opt.vsf) TK.modes.vs.seatFront(B, opt);
    byNid = new Map(B.tanks.map(t => [t.nid, t]));
    myReal = B.player ? (B.player.rt != null ? B.player.rt : B.player.team) : 0;
    if (S.role === 'host') {
      for (const t of B.tanks) if (t.human && t.owner !== S.me) remote[t.owner] = { t, f: null, at: 0, fire: false };
      // 画面への出来事を横取りして、写しといっしょに配る（画面へもそのまま渡す）
      wrapped = {};
      for (const name of RELAY) {
        const f = B.on[name]; wrapped[name] = f;
        B.on[name] = (a, b, c) => { events.push([name, name === 'spawn' ? C.spawnRow(a) : C.enc(a), C.enc(b), C.enc(c)]); if (f) f(a, b, c); };
      }
    } else B.shells = [];
    B.net = { update: S.role === 'host' ? hostUpdate : guestUpdate, guest: S.role !== 'host' };
  }
  function endGame() {
    if (S.inGame && S.role === 'host' && S.link && B && B.state === 'fight') S.link.send({ type: 'over' });   // 途中でやめたらゲストの戦いも終える
    if (B && wrapped) for (const name in wrapped) B.on[name] = wrapped[name];
    wrapped = null;
    if (B && B.evenByMatch) TK.evenMatch = B.evenByMatch = false;      // 対戦で立てた公平の印は、抜けたら下ろす
    if (B) B.net = null;
    S.inGame = false;
  }

  // ------------------------------------------------ ホスト: 入力を流し込み、計算し、写しを配る
  function hostUpdate(dt, step) {
    clock += dt;
    for (const peer in remote) {
      const r = remote[peer], t = r.t;
      if (!t.human) continue;
      if (r.f) { C.writeInput(t.input, r.f); r.f = null; r.k = r.q; r.n = 0; }       // どの入力を何コマ使ったか（ゲストの先読みの答え合わせ用）
      // 装填中に届いた「撃つ」は捨てる: ゲストが自分の発射をまだ知らない間（通信の遅れ）の押下なので、残すと装填後に勝手に撃つ
      if (r.ride) {      // 装甲列車の乗り降り（次の入力で消えないように、受け取ったものを控えておく）
        if (!t.dead && B.state === 'fight' && B.mission && B.mission.train) { if (r.ride === 1 && !t.riding) TK.trainRide.board(t); else if (r.ride === 2 && t.riding) TK.trainRide.leave(t, false); }
        r.ride = 0;
      }
      if (t.dead) r.fire = false;
      if (r.fire && (t.reload <= 0 || t.spec.sp === 'laser' && t.reload <= 0.02 || t.spec.fly && !t.input.he)) { t.input.fire = true; r.fire = false; } else if (t.reload > (t.spec.subs && t.spec.subs.manual ? 0 : 0.2)) r.fire = false;      // 多砲塔は次の砲がすぐ撃てるので、残すと1回の押下で2門出る
      if (B.state === 'fight' && (r.at ? clock - r.at > LOST_SEC : clock > 15)) lost(peer);      // 始めは読み込みを待つ
    }
    step(dt);
    for (const peer in remote) if (remote[peer].k) remote[peer].n++;
    sendT += dt;
    if (sendT >= SNAP_SEC || B.state !== 'fight') {
      sendT = 0;
      // 1秒ごとに全戦車の顔ぶれも付ける（途中から写しを受け取ったゲストが、知らない戦車を作れるように）
      const all = ++snapN % 20 === 1 ? { sp: B.tanks.filter(t => !t.gone).map(C.spawnRow) } : {};
      all.ack = {}; for (const peer in remote) if (remote[peer].k) all.ack[peer] = [remote[peer].k, remote[peer].n];
      if (B.ambush) all.af = B.ambush.fields.map(f => [f.known ? 1 : 0, f.mines.map(m => m.live ? 1 : 0).join('')]);          // 踏んで分かった地雷原
      const M = B.mission && TK.missions.current;
      if (M && M.kind !== 'zone' && (M.points || M.items || M.phase != null)) all.mi = { ph: M.phase, ro: M.ringOn, ni: M.night, pd: M.points ? M.points.map(p => p.done ? 1 : 0) : null, it: M.items ? M.items.map(it => [Math.round(it.x * 10) / 10, Math.round(it.z * 10) / 10]) : null };
      if (M && TK.front.KINDS[M.kind]) all.fr = TK.front.snap();
      const big = bossOf(); if (big) all.bs = big.snap();                        // ドーラ・陸上大和
      S.link.send(Object.assign({ type: 'snap' }, C.take(B, obs0, Object.assign({ ev: events }, all))));
      events = [];
    }
  }
  const bossOf = () => B.dora ? TK.dora : B.yamato ? TK.landship : null;
  // 通信が切れたゲストの戦車は AI が引き継ぐ
  function lost(peer) {
    const r = remote[peer]; if (!r || !r.t.human) return;
    if (!B.endless) r.t.down = 0;                             // 復活待ちのまま切れたら、復活させない（何度でも復活する戦いは戻す）
    TK.modes.botify(r.t);
    if (B.mission && TK.front.KINDS[B.mission.kind]) { r.t.squad = r.t.team === 0; r.t.ai.free = true; r.t.slot = 7; TK.ace.assign(r.t, 2); }
    // 切れた席を継ぐ AI は最上位の腕前（指揮役の手駒が1両増える）。通信の対戦では装填だけは速くしない
    r.t.skill = Object.assign({}, TK.CAMPAIGN.skill(20), B.evenByMatch || S.opt && S.opt.vs ? { reload: 1 } : null);
    r.t.level = B.evenByMatch ? 0 : 20; r.t.ace = 3; r.t.smart = true;
    if (B.on.objective) B.on.objective((r.t.vsName || 'ゲスト') + ' の通信が切れた。AI が操作します');
  }

  // ------------------------------------------------ ゲスト: 入力を送り、届いた写しを描く
  const perm = r => r === myReal ? 0 : r === 0 ? myReal : r;          // 自分のチームを 0 に見せる（画面は 0 を味方として描く）
  function hostGone(why) { if (B && B.state === 'fight') { B.state = 'lose'; B.reason = 'net'; if (B.on.objective) B.on.objective(why || 'ホストとの通信が切れた'); if (B.on.end) B.on.end('lose'); } }
  // 遅れの補正:
  //  自分の戦車は先読みする。送った入力（番号つき）で手元でも動かし、ホストの写しが届いたら、
  //  ホストがまだ使っていない入力をやり直して合わせる（ずれは少しずつ消す）。砲塔は手元の狙いですぐ回す
  //  他の戦車は 0.1秒前の時刻で、届いた2つの写しの間をなめらかにつなぐ
  const INTERP = 0.1;
  let seq = 0, sent = new Map(), hist = [], pred = null, corr = new V3(), serverMine = null;
  function guestUpdate(dt) {
    clock += dt; sendT += dt;
    const p = B.player, live = p && !p.dead && B.state === 'fight';
    if (p && sendT >= INPUT_SEC) {
      sendT = 0; seq++;
      const f = C.readInput(p.input);
      sent.set(seq, f); if (sent.size > 400) sent.delete(seq - 400);
      S.link.send({ type: 'in', f, q: seq, n: round }, S.host);
      p.input.fire = false; p.input.ride = 0;
    }
    serverMine = null;
    const rode = !!(p && p.riding);
    while (inbox.length) applySnap(inbox.shift());
    const train = B.mission && B.mission.train;
    if (p && (p.riding || rode)) {      // 列車に乗っている間は先読みしない。降りたら、部屋主が置いた所から始め直す
      hist.length = 0; pred = null; corr.set(0, 0, 0);
      const r = serverMine && serverMine.r;
      if (!p.riding && r) load(p, { pos: new V3(r[1], r[2], r[3]), quat: new THREE.Quaternion(r[4], r[5], r[6], r[7]), heading: r[8], v: r[11], yaw: r[20] || 0 });
      serverMine = null;
    }
    // 決着の後も自分の戦車は予測のまま動かす（写しに切り替えると、通信の遅れの分だけ後ろへ飛ぶ）
    if (p && (p.riding || p.spec.fly)) { p.off = 0; pred = null; }      // ヘリは先読みせず、ほかの車両と同じく写しをつなぐ
    else if (live || (pred && p && !p.dead)) { if (!live) serverMine = null; predict(p, dt); } else pred = null;
    interp(dt);
    if (train) TK.trainMode.follow(dt);
    if (B.state === 'fight' && clock > HOST_LOST_SEC && clock - lastSnapAt > HOST_LOST_SEC) hostGone();
  }
  const load = (t, s) => { t.pos.copy(s.pos); t.quat.copy(s.quat); t.heading = s.heading; t.v = s.v; t.yaw = s.yaw; };
  const save = t => ({ pos: t.pos.clone(), quat: t.quat.clone(), heading: t.heading, v: t.v, yaw: t.yaw || 0 });
  function stepWith(t, tag, dt) {
    const f = sent.get(tag); if (!f) return;
    const thr = t.input.throttle, str = t.input.steer;
    const cold = t.spec.sp === 'laser' && t.hot;      // レーザーの緊急冷却の間は動かない
    t.input.throttle = cold ? 0 : f[0]; t.input.steer = cold ? 0 : f[1];
    B.move(t, dt);                      // ホストと同じに、固定戦闘室の車両は照準へ車体が回る
    if (B.versus && B.mission && TK.front.KINDS[B.mission.kind]) TK.front.fence(t);
    t.input.throttle = thr; t.input.steer = str;
  }
  function predict(p, dt) {
    if (!seq) return;
    hist.push(seq); if (hist.length > 900) hist.shift();
    if (!pred) { pred = save(p); corr.set(0, 0, 0); }
    if (serverMine) {                                    // ホストの写しから、まだ使われていない入力をやり直す
      const r = serverMine.r, [k, n] = serverMine.ack;
      let skip = n;
      hist = hist.filter(tag => tag > k || (tag === k && skip-- <= 0));
      const before = pred.pos.clone();
      load(p, { pos: new V3(r[1], r[2], r[3]), quat: new THREE.Quaternion(r[4], r[5], r[6], r[7]), heading: r[8], v: r[11], yaw: r[20] || 0 });
      for (const tag of hist.slice(0, -1)) stepWith(p, tag, 1 / 60);
      pred = save(p);
      corr.add(before.sub(pred.pos));
      if (corr.length() > 8) corr.set(0, 0, 0);           // 大きくずれたら（ぶつかったなど）すぐ合わせる
    }
    if (p.spec.sp === 'laser') { p.hot = (p.spv || 0) >= 1000; TK.special.lock(p); }      // 部屋主と同じに、走行と照準を固める
    load(p, pred);
    stepWith(p, seq, dt);
    pred = save(p);
    corr.multiplyScalar(Math.exp(-dt * 8));
    p.pos.add(corr);                                     // 見た目だけ、ずれを少しずつ消す
    p.off = B.layGun(p, dt);
  }
  const tankOf = nid => byNid.get(nid);
  function add(a) {
    const had = byNid.get(a.nid);
    const full = t => { if (a.mx && t.spec.hp !== a.mx) t.spec = Object.assign({}, t.spec, { hp: a.mx, baseHp: a.mx }); };   // 輸送部隊のトラックの耐久（ゲージの表示用）
    if (had) { full(had); if (a.flag) had.flag = a.flag; }
    if (had) { if (a.old && !had.old) B.makeOld(had); return; }          // 旧式の大群の印は、後の顔ぶれで届くことがある
    B.rivalNext = a.rv || null;      // 部屋主がライバルにした戦車（enemy/rivals.js の tag が見る）
    const t = B.makeTank(a.id, perm(a.team), a.x, a.z, a.h, false);
    B.rivalNext = null;
    Object.assign(t, { nid: a.nid, crew: a.crew, flag: a.flag, leader: a.leader, convoy: a.convoy, ai: null });
    if (a.old) B.makeOld(t);
    full(t);
    byNid.set(t.nid, t);
  }
  function drop(t) {
    if (!t) return;
    if (t.dead && t.team === 1) B.cleared = (B.cleared || 0) + 1;   // 片付けた敵の残骸も、結果の撃破数に入れる
    B.tanks.splice(B.tanks.indexOf(t), 1); byNid.delete(t.nid);
    if (B.on.remove) B.on.remove(t);
  }
  const swapSides = s => String(s).replace(/味方|敵/g, w => w === '敵' ? '味方' : '敵');      // 部屋主から見た言葉を、北のチームの側に直す
  function applySnap(m) {
    if (m.sp) {
      m.sp.forEach(add);
    }
    for (const [name, a, b, c] of m.ev) {
      if (name === 'revive') {                                 // 復活: 古い位置からなめらかに動かさず、そこへ置き直す
        const t = tankOf(a && a.$t); if (!t) continue;
        t.dead = false; t.turretOff = false; t.hist = []; t.seen = 0; if (t === B.player) pred = null;
        if (B.on.revive) B.on.revive(t);
      } else if (name === 'spawn') add(a);
      else if (name === 'remove') drop(tankOf(a && a.$t));
      else if (name === 'blast') { TK.hmap.demolish(); if (B.on.blast) B.on.blast(C.dec(a, tankOf)); }      // 落ちた橋は当たり判定も同じに
      else if (B.on[name]) { let x = C.dec(a, tankOf); if (name === 'objective' && B.flip) x = swapSides(x); B.on[name](x, C.dec(b, tankOf), C.dec(c, tankOf)); }
    }
    if (m.sp) {                                               // 消えた車両は、出来事（爆発して撃破など）を知らせた後で消す
      const have = new Set(m.sp.map(a => a.nid));
      for (const t of B.tanks.slice()) if (!have.has(t.nid)) drop(t);
    }
    for (const r of m.tk) {
      const t = tankOf(r[0]); if (!t) continue;
      t.hp = r[12]; t.dead = !!(r[13] & 1); t.turretOff = !!(r[13] & 2); t.gone = !!(r[13] & 4); t.hidden = !!(r[13] & 8); t.cut = r[13] & 16 ? 'L' : r[13] & 32 ? 'R' : null;
      t.burning = !!(r[13] & 2048); t.safeUntil = r[13] & 16384 ? TK.combat.time + 1 : 0;
      if (t.nukeLeft !== undefined) t.nukeLeft = (r[13] >> 12) & 3;
      if (t.stash) { TK.combat.setWeapon(t, !!(r[13] & 64)); if (t.mslLeft !== undefined) t.mslLeft = (r[13] >> 7) & 7; }      // 使っている武器と、ミサイルの残り
      t.reload = r[14]; t.recoil = r[15]; t.kills = r[18];
      if (t.subs && r[21]) { t.subs.forEach((m, i) => { m.ty = r[21][i * 3]; m.pitch = r[21][i * 3 + 1]; m.reload = r[21][i * 3 + 2]; }); t.mainReload = r[22]; }      // 副砲の向きと装填
      if (t.spec.clip) { t.clip = r[t.subs ? 23 : 21]; t.reloadMax = t.clip > 0 ? t.spec.clip.gap : t.spec.reload; }
      if (t.spec.sp) t.spv = r[(t.subs ? 23 : 21) + (t.spec.clip ? 1 : 0)] || 0;
      if (t.spec.charge) { t.spv = r[t.subs ? 23 : 21] || 0; t.charge = t.spv > 100 ? 0 : t.spv / 100; }      // ためた量（自分の戦車の予測の速さにも使う）      // 報酬の近未来戦車の武器の様子（熱・溜め・弾倉の残り）      // 弾倉式の残りの発数（装填の輪は弾倉の中なら短い間隔で描く）
      if (t === B.player && !t.dead && !t.spec.fly && m.ack && m.ack[S.me]) { serverMine = { r, ack: m.ack[S.me] }; if (t.hist) t.hist.length = 0; continue; }
      t.v = r[11]; t.trackL = r[16]; t.trackR = r[17]; t.off = r[19];
      (t.hist || (t.hist = [])).push({ at: clock, r });
      if (t.hist.length > 6) t.hist.shift();
      if (!t.seen) { t.seen = 1; place(t, r); }
    }
    if (m.mi) mission(m.mi);
    if (m.fr) TK.front.apply(m.fr);
    if (m.bs !== undefined && bossOf()) bossOf().sync(m.bs);
    if (m.af && B.ambush) m.af.forEach(([k, live], i) => { const f = B.ambush.fields[i]; if (f) { f.known = !!k; f.mines.forEach((n, j) => { n.live = live[j] === '1'; }); } });
    // 砲弾と自走砲の弾は、番号で同じものを使い続ける（描画側が1発ずつ覚えているため）
    const live = new Set();
    for (const s of m.sh) {
      let o = shells.get(s[0]);
      if (!o) { o = { pos: new V3(), vel: new V3(), from: tankOf(s[7]) || null }; shells.set(s[0], o); }
      o.pos.set(s[1], s[2], s[3]); o.vel.set(s[4], s[5], s[6]); o.guide = s[8] === 1; o.rocket = s[8] === 2; o.atgm = s[8] === 3; o.train = s[8] === 4; live.add(s[0]);
    }
    for (const k of shells.keys()) if (!live.has(k)) shells.delete(k);
    B.shells = Array.from(shells.values());
    live.clear();
    for (const a of m.ar) {
      let o = arty.get(a[0]);
      if (!o) { o = {}; arty.set(a[0], o); if (a[8]) o.salvo = salvos.get(a[8]) || salvos.set(a[8], a[11] ? { x: a[11][0], z: a[11][1], r: a[11][2] } : { x: a[1], z: a[2], r: a[9] }).get(a[8]); }
      Object.assign(o, { x: a[1], z: a[2], t: a[3], dur: a[4], sx: a[5], sy: a[6], sz: a[7], r: a[9], team: B.flip && (a[10] === 0 || a[10] === 1) ? 1 - a[10] : a[10] }); live.add(a[0]);
    }
    for (const k of arty.keys()) if (!live.has(k)) arty.delete(k);
    B.arty = Array.from(arty.values());
    if (m.am) {
      for (const t of B.tanks) t.netAim = null;
      for (const [nid, x, z, r] of m.am) { const t = tankOf(nid); if (t) t.netAim = { x: Number(x), z: Number(z), r: Number(r) }; }
    }
    for (const i of m.br) if (!broke.has(i) && obs0[i]) { broke.add(i); const o = obs0[i]; if (o.kind === 'cover') TK.world.removeCover(o); else TK.world.breakIt(o); }
    const st = m.st;
    if (st.lv != null) { B.lives = Number(st.lv) || 0; const dn = new Map(st.dn); for (const t of B.tanks) t.down = Number(dn.get(t.nid)) || 0; }
    B.time = st.time; B.wave = st.wave; B.waves = st.waves; B.netStatus = st.ms ? B.flip ? swapSides(st.ms) : st.ms : null;
    if (st.alive) B.alive = st.alive.map(Number);      // 画面にそのまま出すので、数だけにする
    if (B.player) B.kills = B.player.kills || 0;
    if (st.s !== 'fight' && B.state === 'fight') {
      B.winner = st.w; B.reason = st.r;
      for (const [nid, d, m] of st.dl || []) { const t = tankOf(nid); if (t) { t.dealt = Number(d) || 0; t.merit = Number(m) || 0; } }
      if (TK.scoreboard && st.sb) TK.scoreboard.unpack(st.sb, tankOf);
      if (B.mission && st.mw != null) B.mission.wave = Number(st.mw) || 0;
      B.state = S.opt && (S.opt.vs || S.opt.vsf) ? (st.w === myReal ? 'win' : 'lose') : st.s;
      if (B.on.end) B.on.end(B.state);
    }
  }
  // 任務の動く部分（偵察・占領の旗の色、回復アイテム）。円そのものは全員が同じ設定から作っている
  function mission(mi) {
    const M = TK.missions.current; if (!M) return;
    if (mi.ph != null) { M.phase = mi.ph; M.ringOn = mi.ro; M.night = mi.ni; }      // 史実の段階と、目標の円を出すかどうか
    if (M.points && mi.pd) M.points.forEach((p, i) => { p.done = !!mi.pd[i]; });
    if (M.items && mi.it) {
      const keep = M.items.filter(it => mi.it.some(([x, z]) => Math.abs(it.x - x) < 0.5 && Math.abs(it.z - z) < 0.5));
      for (const [x, z] of mi.it) if (!keep.some(it => Math.abs(it.x - x) < 0.5 && Math.abs(it.z - z) < 0.5)) keep.push({ x, z });
      M.items.length = 0; M.items.push(...keep);                 // 同じものは同じ物として残す（描画側が1つずつ覚えているため）
    }
  }
  // 他の戦車: 0.1秒前の時刻で、前後の写しの間をつなぐ
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
  const lerpA = (a, b, k) => a + wrap(b - a) * k;
  function place(t, r, s, k) {
    if (!s) { t.pos.set(r[1], r[2], r[3]); t.quat.set(r[4], r[5], r[6], r[7]); t.heading = r[8]; t.ty = r[9]; t.pitch = r[10]; return; }
    t.pos.set(r[1] + (s[1] - r[1]) * k, r[2] + (s[2] - r[2]) * k, r[3] + (s[3] - r[3]) * k);
    t.quat.copy(_q.set(r[4], r[5], r[6], r[7])).slerp(_q2.set(s[4], s[5], s[6], s[7]), k);
    t.heading = lerpA(r[8], s[8], k); t.ty = lerpA(r[9], s[9], k); t.pitch = r[10] + (s[10] - r[10]) * k;
  }
  function interp(dt) {
    const at = clock - INTERP;
    for (const t of B.tanks) {
      const h = t.hist; if (!h || !h.length || (t === B.player && pred)) continue;
      let i = h.length - 1;
      while (i > 0 && h[i - 1].at > at) i--;
      const a = h[i - 1], b = h[i];
      if (a && b.at > a.at && at >= a.at) place(t, a.r, b.r, Math.min(1, (at - a.at) / (b.at - a.at)));
      else place(t, b.r);
      if (!t.dead && !t.spec.fly && Math.abs(t.v) > 1) TK.world.crush(t.pos.x, t.pos.z, t.radius, t.heading);   // 木や塀を倒すのもホストと同じに
    }
    for (const s of B.shells) { if (!s.guide && !s.rocket) s.vel.y -= 9.8 * dt;     // 誘導中のミサイルは落ちない
      s.pos.addScaledVector(s.vel, dt); }
    for (const a of B.arty) a.t += dt;
    if (bossOf()) bossOf().tween(dt);
  }

  addEventListener('pagehide', () => { if (S.link) S.link.send({ type: 'bye' }); });   // 閉じたり読み込み直したりしたら、部屋の名簿から抜ける

  return { state: S, host, join, leave, setSetup, pick, setTeam, start, launch, waiting, began, endGame, MAX_PLAYERS };
})();
