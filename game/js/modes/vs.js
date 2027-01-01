// 戦車戦 - 対戦モード（通信プレイ用）: チーム戦とバトルロイヤル。人の足りない枠は AI 戦車で埋める
//  build: ホストが顔ぶれから出撃の設定を作る（AI の車種もここで決めて、全員に同じ設定を配る）
//  start: combat.start から呼ばれ、全員の端末で同じ順に戦車を置く（乱数は戦いの種から）
//  judge: ホストだけが勝ち負けを決める。勝ったチームの番号（winner）を配り、各端末が自分の勝ち負けに直す
window.TK = window.TK || {};
TK.modes = TK.modes || {};

// 人の操作だった戦車を AI に任せる（通信が切れたとき）。combat.js の makeTank と同じ中身
TK.modes.botify = function (t) {
  t.human = false; t.owner = null;
  t.ai = { target: null, think: 0, seen: 0, err: new THREE.Vector3(), goal: t.pos.clone(), stuck: 0, back: 0, side: 1, last: t.pos.clone(), check: 0, detour: 0, detourDir: 1 };
  t.input.fire = false; t.input.he = false;
};

TK.modes.vs = (function () {
  const LIMIT = 600;                        // 10分で決着がつかなければ、残った耐久の多いチームの勝ち
  const KINDS = { 'vs-team': 'チーム戦', 'vs-royale': 'バトルロイヤル', 'vs-zone': '8対8 陣取り戦', 'vs-beacon': '8対8 ビーコン戦', 'vs-core': '8対8 司令部戦', 'vs-dm': '8対8 デスマッチ', 'vs-train': '8対8 装甲列車戦' };
  const FRONT = { 'vs-zone': 'zone', 'vs-beacon': 'beacon', 'vs-core': 'core', 'vs-dm': 'dm', 'vs-train': 'train' };      // 8人戦のルールを、人どうしの2チームで
  const PER = 8;

  // 8対8: 部屋主と同じ色の人は南（0）、ほかは北（1）。戦いの計算は部屋主の端末がするので、部屋主は必ず 0
  const sideOf = (p, players) => p.team === players[0].team ? 0 : 1;
  function check(setup, players) {
    if (FRONT[setup.kind]) return [0, 1].some(s => players.filter(p => sideOf(p, players) === s).length > PER) ? '1チームは8人までです' : null;
    if (setup.kind === 'vs-royale') return !setup.fill && players.length < 2 ? 'AIで埋めないときは、2人以上いります' : null;
    if (!setup.fill && !(players.some(p => p.team === 0) && players.some(p => p.team === 1))) return 'AIで埋めないときは、両方のチームに1人ずつ以上いります';
    if (players.filter(p => p.team === 0).length > setup.size || players.filter(p => p.team === 1).length > setup.size) return '1チームの人数より多くの人が同じチームにいます';
    return null;
  }
  // AI の車種: 同じチームの人の時代から（人がいなければホストの時代）
  function aiTank(era) { const l = TK.TANKS.filter(t => t.era === era && !t.proto && TK.campaign.aiCanRide(t.id)); return l[Math.floor(Math.random() * l.length)].id; }
  // 8人戦の出撃の設定（協力と同じ形）を作る。足りない枠の AI は、両チームに同じ顔ぶれを配る。補正は掛けない（even）
  function buildFront(setup, players) {
    const mode = FRONT[setup.kind], era = TK.byId[players[0].tank].era, ai = Array.from({ length: PER }, () => aiTank(era)), seats = [];
    const teams = [0, 1].map(side => {
      const mine = players.filter(p => sideOf(p, players) === side);
      return ai.map((id, i) => {
        const p = mine[i];
        if (!p) return { id, mod: null, camo: null };
        seats.push({ peer: p.peer, name: p.name, side, i, camo: p.camo || null, mod: setup.mods ? p.mod || null : null });
        return { id: p.tank, mod: setup.mods ? p.mod || null : null, camo: p.camo || null };
      });
    });
    const maps = (mode === 'train' ? TK.TRAIN_MAPS : mode === 'beacon' ? TK.BEACON_MAPS : mode === 'core' ? TK.CORE_MAPS : TK.ZONE_MAPS).filter(m => m.wide), map = maps[Math.floor(Math.random() * maps.length)].id;
    const ids = teams[1].map(x => x.id);
    return { mode: 'team', stage: map, difficulty: setup.difficulty, tank: teams[0][0].id, size: PER, mission: mode, seed: Math.floor(Math.random() * 1e9) + 1,
      front: { mode, gauge: 400, map, lineup: { ids, name: '相手チーム' } }, pool: TK.front.POOL.concat(ids, mode === 'train' ? ['train_gun'] : []),
      roster: { playerMod: teams[0][0].mod, playerCamo: teams[0][0].camo, foes: [], allies: teams[0].slice(1).map((x, i) => Object.assign({ crew: 'vs' + (i + 1), level: 1, skill: TK.CAMPAIGN.skill(1) }, x)) },
      vsf: { seats }, even: true, smartAllies: true, smartFoes: true, net: { title: KINDS[setup.kind] } };
  }
  // 8対8: combat.start の直後に全員の端末で呼ぶ。人の席を決め、北のチームの端末では敵味方を裏返して見せる
  function seatFront(B, opt) {
    const me = opt.net.me, host = opt.net.role === 'host', M = TK.missions.current;
    const lines = [0, 1].map(s => B.tanks.filter(t => t.team === s && !t.hq && !t.post));
    let mine = null;
    M.vsf = true;
    for (const h of opt.vsf.seats) {
      const t = lines[h.side][h.i];
      if (!t) continue;
      t.human = true; t.owner = h.peer; t.vsName = h.name; t.skill = null; t.smart = false; t.squad = false;
      if (h.camo) t.camo = h.camo;
      if (h.side === 1 && h.mod) { t.spec = B.modSpec(t.spec, h.mod); t.hp = t.spec.hp; if (t.spec.msl) t.mslLeft = t.spec.msl.n; }
      t.home0 = { x: t.pos.x, z: t.pos.z, h: t.heading }; t.reloadMax = t.spec.reload; t.reload = 1;
      if (h.peer === me) mine = t;
      if (h.peer === me || host) t.ai = null;
    }
    if (!mine || host) return;
    const north = mine.rt === 1 || mine.rt == null && mine.team === 1, views = B.tanks.slice();
    for (const t of views) if (B.on.remove) B.on.remove(t);
    for (const t of views) { t.isPlayer = false; if (north) { t.rt = t.team; t.team = 1 - t.team; if (t.core !== undefined) t.core = 1 - t.core; } }
    mine.isPlayer = true; B.player = mine; mine.ai = null;
    if (north) { B.flip = true; if (M.core) M.core.reverse(); if (M.train) M.train.gates.reverse(); if (M.goals) M.goals.reverse(); if (B.on.mission) B.on.mission(M); }
    for (const t of views) if (B.on.spawn) B.on.spawn(t);
  }

  function build(setup, players) {
    if (FRONT[setup.kind]) return buildFront(setup, players);
    const host = TK.byId[players[0].tank], slots = [];
    const human = p => ({ tank: p.tank, team: p.team, owner: p.peer, name: p.name, camo: p.camo, mod: setup.mods ? p.mod : null });   // 勲章強化は、部屋主が「あり」にしたときだけ（AI の戦車には付かない）
    if (setup.kind === 'vs-royale') {
      players.forEach((p, i) => slots.push(Object.assign(human(p), { team: i })));
      if (setup.fill) for (let i = slots.length; i < setup.size; i++) slots.push({ tank: aiTank(TK.byId[players[i % players.length].tank].era), team: i, owner: null, name: 'AI' + i });
    } else {
      for (const team of [0, 1]) {
        const mine = players.filter(p => p.team === team);
        mine.forEach(p => slots.push(human(p)));
        const era = (TK.byId[(mine[0] || players[0]).tank] || host).era;
        if (setup.fill) for (let i = mine.length; i < setup.size; i++) slots.push({ tank: aiTank(era), team, owner: null, name: 'AI' });
      }
    }
    return { mode: 'team', vs: { kind: setup.kind, slots }, stage: setup.stage, difficulty: setup.difficulty, tank: players[0].tank, size: slots.length, seed: Math.floor(Math.random() * 1e9) + 1, net: { title: KINDS[setup.kind] } };
  }

  // 置き方: チーム戦は南（0）と北（1）に横一列、バトルロイヤルは輪の上にばらばらに
  function start(B, opt, api) {
    const V = opt.vs, me = opt.net && opt.net.me, W = TK.world;
    const mine = V.slots.find(s => s.owner === me), myReal = mine ? mine.team : 0;
    const perm = r => r === myReal ? 0 : r === 0 ? myReal : r;       // 自分のチームを 0 に見せる（画面は 0 を味方として描く）
    const spots = [];
    if (V.kind === 'vs-royale') {
      const n = V.slots.length, r = W.HALF * 0.72, a0 = api.rand() * Math.PI * 2, order = V.slots.map((s, i) => i);
      for (let i = n - 1; i > 0; i--) { const j = Math.floor(api.rand() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
      order.forEach((k, i) => { const a = a0 + k / n * Math.PI * 2, x = Math.sin(a) * r, z = Math.cos(a) * r; spots[i] = [x, z, Math.atan2(-x, -z)]; });
    } else {
      const count = [0, 0];
      const spot = i => { const row = Math.floor(i / 10), k = i % 10; return [(k % 2 ? 1 : -1) * Math.ceil(k / 2) * 18 + (row % 2 ? 9 : 0), 145 + row * 18]; };
      V.slots.forEach((s, i) => { const [x, z] = spot(count[s.team]++); spots[i] = s.team === 0 ? [x, -z, 0] : [x, z, Math.PI]; });
    }
    V.slots.forEach((s, i) => {
      const [x, z, h] = spots[i];
      const t = api.spawnAt(s.tank, perm(s.team), x, z, h, !!s.owner && s.owner === me);
      t.rt = s.team; t.vsName = s.name; t.camo = s.camo; api.modify(t, s.mod);
      if (s.owner) { t.human = true; t.owner = s.owner; t.ai = null; }
      if (t.isPlayer) B.player = t;
    });
    B.rules = { judge, hud }; B.fairAI = true;            // AI は敵味方とも「敵の強さ」の設定で撃つ
    B.vsKind = V.kind; B.myReal = myReal;
  }

  function judge(B) {
    const alive = new Map();
    for (const t of B.tanks) if (!t.dead) alive.set(t.rt, (alive.get(t.rt) || 0) + 1);
    let mine = 0, foes = 0;
    for (const [team, n] of alive) if (team === B.myReal) mine += n; else foes += n;
    B.alive = [mine, foes];
    let winner;
    if (alive.size <= 1) winner = alive.size ? alive.keys().next().value : null;
    else if (B.time >= LIMIT) {
      const left = new Map();
      for (const t of B.tanks) if (!t.dead) left.set(t.rt, (left.get(t.rt) || 0) + t.hp / t.spec.hp);
      const best = Array.from(left).sort((a, b) => b[1] - a[1]);
      winner = best[0][1] - best[1][1] > 0.01 ? best[0][0] : null;
      B.reason = 'late';
    } else return;
    B.winner = winner;
    B.state = winner === B.myReal ? 'win' : 'lose';
  }
  // 左上の数: チーム戦は味方と敵、バトルロイヤルは残りの両数
  function hud(B) {
    let mine = 0, foes = 0;
    for (const t of B.tanks) if (!t.dead) { if (t.team === 0) mine++; else foes++; }
    const k = B.player ? B.player.kills || 0 : 0;
    return B.vsKind === 'vs-royale' ? '<b class="bad">残り ' + (mine + foes) + ' 両</b>　撃破 ' + k : '<b class="good">味方 ' + mine + '</b>　<b class="bad">敵 ' + foes + '</b>　撃破 ' + k;
  }
  return { KINDS, FRONT, check, build, start, seatFront, judge, hud, LIMIT };
})();
