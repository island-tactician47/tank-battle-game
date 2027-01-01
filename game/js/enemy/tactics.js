// 戦車戦 - 指揮役の AI（防衛線・侵攻戦・陣取り戦）。勢力ごとに戦法を選び、各車の行き先（t.tac）と集中して狙う敵（t.focus）を決める
//  敵の勢力は難易度（達人ゲージ）が高いほど多くの戦法を使う。味方の勢力はいつも全部使う。部屋主だけが動かす
window.TK = window.TK || {};

TK.tactics = (function () {
  // 編成: 8両の役割。plays はその編成が好んで使う戦法
  const LINEUPS = [
    { name: '均衡', roles: ['tank', 'tank', 'tank', 'tank', 'tank', 'spg', 'rocket', 'wheeled'], plays: ['push', 'split', 'barrage', 'pincer'] },
    { name: '重装楔', roles: ['heavy', 'heavy', 'heavy', 'heavy', 'heavy', 'tank', 'spg', 'gun'], plays: ['push', 'barrage', 'feint'] },
    { name: '装輪急襲', roles: ['wheeled', 'wheeled', 'wheeled', 'wheeled', 'wheeled', 'tank', 'tank', 'gun'], plays: ['infiltrate', 'pincer', 'split', 'feint'] },
    { name: '砲兵主体', roles: ['spg', 'spg', 'spg', 'rocket', 'heavy', 'heavy', 'tank', 'tank'], plays: ['barrage', 'push'] },
    { name: 'ロケット強襲', roles: ['rocket', 'rocket', 'wheeled', 'wheeled', 'tank', 'tank', 'tank', 'heavy'], plays: ['barrage', 'infiltrate', 'push'] },
    { name: '対空混成', roles: ['gun', 'gun', 'gun', 'tank', 'tank', 'heavy', 'spg', 'wheeled'], plays: ['push', 'split', 'pincer'] },
    { name: '超重戦車隊', roles: ['giant', 'heavy', 'heavy', 'tank', 'tank', 'gun', 'spg', 'rocket'], plays: ['push', 'barrage', 'infiltrate'] },
    { name: '快速分散', roles: ['wheeled', 'wheeled', 'tank', 'tank', 'tank', 'tank', 'rocket', 'spg'], plays: ['split', 'feint', 'infiltrate', 'pincer'] }
  ];
  const PLAY_NAME = { push: '一点突破', split: '二正面', barrage: '砲撃してから突入', pincer: '挟み撃ち', infiltrate: '裏取り', feint: '陽動', defend: '防御' };
  // この難易度で使える戦法
  const unlocked = g => ['push', 'split'].concat(g >= 150 ? ['barrage', 'defend', 'trap'] : [], g >= 350 ? ['pincer', 'infiltrate', 'hold3'] : [], g >= 550 ? ['feint'] : []);

  // ビーコン戦と司令部戦の専用の編成と戦法
  const MODE_LINEUPS = {
    beacon: [
      { name: '護送隊', roles: ['heavy', 'heavy', 'heavy', 'tank', 'tank', 'tank', 'wheeled', 'spg'], plays: ['escort', 'rush'] },
      { name: '快速運び屋', roles: ['wheeled', 'wheeled', 'wheeled', 'wheeled', 'tank', 'tank', 'tank', 'rocket'], plays: ['flank', 'decoy'] },
      { name: '迎撃網', roles: ['tank', 'tank', 'tank', 'gun', 'gun', 'spg', 'rocket', 'wheeled'], plays: ['ambush', 'decoy'] },
      { name: '重装突破', roles: ['giant', 'heavy', 'heavy', 'heavy', 'heavy', 'tank', 'tank', 'wheeled'], plays: ['escort', 'ambush'] }
    ],
    dm: [
      { name: '狩人集団', roles: ['wheeled', 'wheeled', 'wheeled', 'tank', 'tank', 'tank', 'tank', 'gun'], plays: ['hunt', 'bait'] },
      { name: '重装の壁', roles: ['heavy', 'heavy', 'heavy', 'heavy', 'heavy', 'gun', 'spg', 'tank'], plays: ['wall', 'push'] },
      { name: '狙撃と砲撃', roles: ['heavy', 'heavy', 'heavy', 'tank', 'tank', 'spg', 'spg', 'rocket'], plays: ['wall', 'bait'] },
      { name: '機動遊撃', roles: ['wheeled', 'wheeled', 'wheeled', 'wheeled', 'gun', 'gun', 'tank', 'tank'], plays: ['hunt', 'pincer'] }
    ],
    core: [
      { name: '破盾速射', roles: ['gun', 'gun', 'gun', 'tank', 'tank', 'tank', 'wheeled', 'wheeled'], plays: ['all', 'split'] },
      { name: '一撃重視', roles: ['heavy', 'heavy', 'heavy', 'tank', 'tank', 'spg', 'spg', 'rocket'], plays: ['reserve', 'all'] },
      { name: '機動奇襲', roles: ['wheeled', 'wheeled', 'wheeled', 'wheeled', 'tank', 'tank', 'gun', 'gun'], plays: ['flank', 'split'] },
      { name: '堅守反撃', roles: ['heavy', 'heavy', 'tank', 'tank', 'tank', 'spg', 'rocket', 'gun'], plays: ['counter', 'reserve'] }
    ]
  };
  Object.assign(PLAY_NAME, { escort: '護送', rush: '総取り', flank: '側道突破', decoy: '陽動', ambush: '先回り', all: '総攻撃', split: '二正面', reserve: '温存突入', counter: '守って反撃', hunt: '各個撃破', wall: '防衛陣地', bait: 'おびき出し', push: '一点突破', pincer: '挟み撃ち' });
  Object.assign(PLAY_NAME, { trap: '待ち伏せ', hold3: '要所固め', column: '縦隊突撃', kite: '引き撃ち', smash: '砲撃突入', screen: '先行掃討', lure: '囮の包囲', suppress: '制圧と迎撃', raid: '急襲', fake: '偽装攻撃', backdoor: '裏門攻め', gate: '門の待ち伏せ', withdraw: '後退して反撃', bound: '交互躍進', volley: '一斉射撃', stall: '時間稼ぎ' });
  // 敵が使える戦法（モードと任務の編成ごと）に、ゲージで足していく
  const EXTRA = { dm: [[150, 'column'], [300, 'kite'], [450, 'smash']], core: [[150, 'suppress'], [350, 'raid']], beacon: [[150, 'screen'], [350, 'lure']], hold: [[150, 'fake'], [350, 'backdoor']], zone: [], assault: [[150, 'gate'], [350, 'withdraw']] };
  const extra = (mode, g) => (EXTRA[mode] || []).filter(e => g >= e[0]).map(e => e[1]);
  // 敵の8両。g は達人ゲージ、rand は乱数
  function lineup(g, rand, mode) {
    const L = Math.min(400, g), era = L >= 260 ? 'modern' : L >= 120 ? 'cold' : 'ww2', pick = list => list[Math.floor(rand() * list.length)];
    const plain = TK.TANKS.filter(t => t.era === era && !t.proto && !t.stock && !t.hist && !t.arty && !t.fly && t.id !== 'maus').sort((a, b) => TK.CAMPAIGN.power(a) - TK.CAMPAIGN.power(b));
    const foes = f => TK.FOE_TANKS.filter(t => t.foe === f && t.era === era);
    // 現代戦車の難易度では、敵は4つの性格のどれか（enemy/persona.js）。戦法の名前は画面に出さない
    const persona = era === 'modern' && TK.PERSONAS ? (TK.forcePersona !== undefined ? TK.forcePersona : pick(Object.keys(TK.PERSONAS).concat(null))) : null, P = persona && TK.personaData(persona, g >= TK.HARD_GAUGE && TK.front.duel(mode));      // 敵だけ: 高難易度版
    const comp = P ? { name: '混成', roles: P.roles, plays: P.plays[mode] } : pick(MODE_LINEUPS[mode] || LINEUPS);
    const one = role => {
      if (P) return TK.personaPick(role, rand) || TK.siege.tankFor(L, rand);
      if (role === 'heavy') return pick(plain.slice(Math.floor(plain.length * (0.4 + 0.3 * L / 400)))).id;
      if (role === 'gun') { const list = TK.TANKS.concat(TK.FOE_TANKS).filter(t => t.rapid && !t.stock && !t.proto && !t.fly && !t.fixed && (era === 'ww2' ? t.era !== 'modern' : t.era === era)); if (list.length) return pick(list).id; }
      if (role === 'giant') return L >= 200 ? 'musashi_e' : 'oi';
      const list = role === 'spg' || role === 'rocket' || role === 'wheeled' ? foes(role) : [];
      return list.length ? pick(list).id : TK.siege.tankFor(L, rand);
    };
    // 性格の編成では、同じ車両は3両まで
    const count = {}, ids = comp.roles.map(role => { let id = one(role); for (let k = 0; P && k < 12 && count[id] >= 3; k++) id = one(role); count[id] = (count[id] || 0) + 1; return id; });
    // 性格の無い編成は、4回に1回、同じ国の車両でそろえる（自走砲などの役はそのまま）
    if (!P && rand() < 0.25) {
      const all = plain.concat(L >= 300 ? (TK.siege.VET.ids.cold || []).map(id => TK.byId[id]) : []), nations = [...new Set(all.map(t => t.nation))].filter(n => TK.siege.NATION[n] && all.filter(t => t.nation === n).length >= 2);
      if (nations.length) {
        const n = pick(nations), own = all.filter(t => t.nation === n);
        ids.forEach((id, i) => { if (comp.roles[i] === 'tank' || comp.roles[i] === 'heavy') ids[i] = pick(own).id; });
        return { name: TK.siege.NATION[n] + '統一', plays: comp.plays, ids, persona };
      }
    }
    return { name: comp.name, plays: comp.plays, ids, persona };
  }

  let B = null, M = null, state = null, rand = Math.random;
  function start(b, mission, gauge, plays, r, persona) {
    B = b; M = mission; rand = r;
    shots.clear();
    state = [0, 1].map(team => ({ team, g: team || TK.evenMatch ? gauge : TK.front.duel(M.kind) && !TK.oldAllies ? 400 : 1000, plays: team ? plays : null, play: null, until: 0, next: 0, since: 0, goals: [], focus: null, w: {}, at: 0, men: 0, lost: 0, log: { volley: 0, ready: 0, bound: 0, stall: 0 } }));
    for (const S of state) S.p = TK.personaTeam && TK.personaTeam[S.team] !== undefined ? TK.personaTeam[S.team] : S.team && persona || null;     // 性格（enemy/persona.js）。personaTeam は比べる試験用
    // 調整の試験用（ai-loop/tune.py）: 味方の一部を、盤面しか見えない別の指揮役（人の代わり）にする
    if (TK.standIns) state.push({ team: 0, stand: true, g: state[0].g, plays: TK.standIns.persona && TK.PERSONAS[TK.standIns.persona].plays[M.kind] || null, play: null, until: 0, next: 0, since: 0, goals: [], focus: null, w: {}, at: 0, men: 0, lost: 0, p: TK.standIns.persona });
    for (const t of B.tanks) { t.tac = null; t.focus = null; t.standIn = false; t.holdFire = false; t.backUntil = 0; }
    const A = state[0];
    if (!own(A) && !(TK.personaTeam && TK.personaTeam[0] !== undefined)) A.p = personaFor(0);
    if (!own(A) && A.p) A.plays = TK.PERSONAS[A.p].plays[M.kind] || null;
    if (B.evenByMatch) for (const S of state) { S.p = personaFor(S.team); S.plays = S.p ? TK.PERSONAS[S.p].plays[M.kind] || null : null; }      // 通信の対戦: 戦法は両チーム同じ決め方
    if (TK.evenMatch) for (const S of state) if (!S.p) S.plays = null;      // バランス同士もそろえる
    for (const S of state) S.P = S.p ? TK.personaData(S.p, S.team === 1 && TK.front.duel(M.kind) && gauge >= TK.HARD_GAUGE) : null;      // この陣営が使う性格の数字
  }
  const mineOf = (S, t) => t.team === S.team && !!t.standIn === !!S.stand && !t.storm;      // storm: 指揮に入れず、隊長へ攻め込む（侵攻戦の1つ目の区画）
  // 人（自分・通信の相手・試験用の代わり）
  const isPartner = t => t.team === 0 && !t.botLead && (t.isPlayer || t.human || t.standIn);      // botLead は調整の試合の自分の車両
  const num = (S, key, def) => S.p ? S.P[key][0] : def;
  const rule = (S, key, def) => { const R = TK.rulesTeam && TK.rulesTeam[S.team] || TK.PERSONA_RULES; return S.p && R[M.kind] ? R[M.kind][key][0] : def; };   // rulesTeam は調整の試合用
  // 8対8の味方は、敵と同じ考え方で動く（その上に、人に合わせる・命令を聞くが乗る）。防衛線と侵攻戦の味方は、前のまま
  const own = S => !S.team && !(TK.front.duel(M.kind) && !TK.oldAllies);      // oldAllies は前の味方と比べる試験用
  // 味方の性格は、編成の役割がいちばん近いもの（人が自由に組んでも、調整した数字が使われるように）
  function personaFor(team) {
    const have = {};
    const kind = t => Object.keys(TK.PERSONA_POOL).find(k => TK.PERSONA_POOL[k].includes(t.id)) ||      // 型に無い車両は、性能から役割を決める
      (t.spec.arty ? t.spec.salvo ? 'rocket' : 'spg' : t.spec.rapid ? 'gun' : t.spec.wheels ? 'wheeled' : t.spec.casemate ? 'td' : t.spec.ton >= 55 ? 'heavy' : 'tank');
    for (const t of B.tanks) if (t.team === team && t.core === undefined) { const r = kind(t); have[r] = (have[r] || 0) + 1; }
    let best = null, top = 0;
    for (const [name, P] of Object.entries(TK.PERSONAS)) {
      const left = Object.assign({}, have), n = P.roles.reduce((n, r) => n + (left[r] > 0 ? (left[r]--, 1) : 0), 0);
      if (n > top) { top = n; best = name; }
    }
    return best;
  }
  const personaOf = team => state && state[team] ? state[team].p : null;
  const low = (S, t) => t.hp < t.spec.hp * num(S, 'retreat', 0.35);
  // 性格の動き: i 番目（n 両中）の行き先 p を、横の道を回る・手前で構える に直す
  function styled(S, t, i, n, p) {
    if (!S.p) return p;
    if (!M.choke && i < Math.round(num(S, 'side', 0) * n)) {                   // 横の道の中ほどを一度通る。本拠地へ戻ったら、また回る
      const s = S.team ? 1 : -1, wx = (i % 2 ? 1 : -1) * TK.world.WIDE * 0.72;
      if (t.pos.z * s >= TK.world.HALF * 0.7) t.roundDone = false;
      if (Math.hypot(t.pos.x - wx, t.pos.z) < 35 || t.pos.z * s < -35) t.roundDone = true;
      if (!t.roundDone) return { x: wx, z: 0 };
    }
    const d = num(S, 'stand', 0);
    return d ? stage(S, p, d) : p;
  }

  // 指揮役が動かす車両。味方の「集合」はその人について行く。侵攻戦の「防衛」は、その場で待つ
  const orderOf = () => B.order;                     // 命令は部屋主（自分）だけが出し、味方の AI 全員に届く
  const members = S => B.tanks.filter(t => mineOf(S, t) && !t.dead && !t.gone && t.ai && !t.dorm && !t.hq && !t.spec.fixed && !t.spec.boomer && !t.spec.fly &&
    (S.team === 1 || (t.squad || t.standIn) && orderOf(t) !== 'follow' && !(orderOf(t) === 'hold' && M.kind === 'assault')));
  // ---------------------------------------------- 戦法の選び方
  // 任務の進み（大きいほど S の側が有利）
  function worth(S) {
    const a = S.team, b = 1 - S.team;
    if (M.kind === 'dm') return (M.kills[a] - M.kills[b]) * 10;
    if (M.kind === 'zone') return (M.score[a] - M.score[b]) / 4 + M.points.filter(p => p.owner === a).length * 6 - M.points.filter(p => p.owner === b).length * 6;
    if (M.kind === 'beacon') return (M.best[a] - M.best[b]) / Math.max(1, M.depth) * 100;
    if (M.kind === 'core') { const c = M.core, part = x => (x.hurt / x.max + x.opens + (x.open > 0 ? 0 : 1 - x.shield / x.max)) * 20; return part(c[b]) - part(c[a]); }
    if (M.kind === 'hold') return (a ? 1 : -1) * M.capture * 100;
    const hp = M.hqs.reduce((n, h) => n + (h.dead ? 0 : h.hp / h.spec.hp), 0) * 20;
    return a ? hp : -hp;
  }
  const balance = S => S.team && (M.kind === 'hold' || M.kind === 'assault') ? 0 : state[1 - S.team].lost - S.lost;      // 撃破の差（増援や復活で人数が変わっても数え違えない）
  // 敵の固まり具合: 8割方そばにいれば massed、ばらけていれば spread
  function shape(team) {
    const f = foesOf(team).filter(o => o.core === undefined);
    if (f.length < 3) return '';
    const most = Math.max(...f.map(o => near(f, o.pos, 55))) / f.length;
    return most >= 0.6 ? 'massed' : most <= 0.35 ? 'spread' : '';
  }
  const COUNTER = { massed: ['barrage', 'smash', 'pincer', 'split', 'flank', 'bait'], spread: ['push', 'column', 'hunt', 'escort', 'all'] };
  // 前の戦法の結果を重みに残す（うまくいけば選びやすく、失敗は選びにくく）
  function learn(S) {
    if (!S.play) return;
    const gain = worth(S) - S.at + (balance(S) - S.men) * 2;
    S.w[S.play] = Math.max(0.25, Math.min(3, (S.w[S.play] || 1) * (gain > 1 ? 1.4 : gain < -1 ? 0.6 : 0.95)));
    S.failed = gain < -1 ? S.play : null;
  }
  // 重み付きで1つ選ぶ。学ぶのは味方と、ゲージ300以上の敵（低いうちは単純にくじ引き）
  function pick(S, list) {
    learn(S);
    const clever = !S.team || S.g >= 300, form = clever ? shape(S.team) : '';
    let pool = clever && S.failed && list.length > 1 ? list.filter(k => k !== S.failed) : list;
    if (!pool.length) pool = list;
    const weight = k => clever ? (S.w[k] || 1) * (form && COUNTER[form].includes(k) ? 1.8 : 1) : 1;
    let x = rand() * pool.reduce((n, k) => n + weight(k), 0), got = pool[pool.length - 1];
    for (const k of pool) { x -= weight(k); if (x <= 0) { got = k; break; } }
    S.at = worth(S); S.men = balance(S);
    return got;
  }
  // 戦法を始めてから、人数が大きく負け越したら、時間を待たずに切り替える
  const broken = S => S.play && B.time - S.since > 12 && (!S.team || S.g >= 300) && balance(S) - S.men <= -3;

  // 味方の車種（人の乗る車両も数える）
  const roleOf = t => t.spec.arty ? 'arty' : t.spec.rapid ? 'gun' : t.spec.wheels ? 'wheel' : t.spec.ton >= 55 ? 'heavy' : 'tank';
  // 味方の戦法は、こちらの編成と戦況から決める
  function bestPlay(S) {
    const n = { arty: 0, gun: 0, wheel: 0, heavy: 0, tank: 0 };
    for (const t of B.tanks) if (t.team === S.team && !t.dead) n[roleOf(t)]++;
    if (M.kind === 'zone') {
      const held = M.points.filter(p => p.owner === S.team).length;
      if (held > M.points.length / 2) return 'defend';                          // 勝っている間は守る
    }
    if (n.arty >= 2) return 'barrage';                                           // 砲があれば、撃ち込んでから突入
    if (n.wheel >= 2) return rand() < 0.5 ? 'infiltrate' : 'pincer';             // 足があれば、裏や横へ
    if (n.heavy >= 4) return 'push';                                             // 重装なら固まって押す
    return M.kind === 'zone' && rand() < 0.6 ? 'split' : 'pincer';
  }
  const foesOf = team => B.tanks.filter(o => o.team !== team && !o.dead && !o.gone && !o.hidden && !o.dorm && !(o.safeUntil > B.time));
  const near = (list, p, r) => list.filter(t => Math.hypot(t.pos.x - p.x, t.pos.z - p.z) < r).length;
  const home = team => ({ x: 0, z: (team ? 1 : -1) * TK.world.HALF * 0.84 });

  // 取りに行く（守る）場所。任務ごとに違う
  function objectives(team) {
    const foes = foesOf(team);
    if (M.kind === 'zone') {
      const want = M.points.filter(p => p.owner !== team);
      // 味方は、人がもう向かっている地点は任せて、ほかを優先する
      const men = team ? [] : B.tanks.filter(t => t.team === 0 && !t.dead && t.human && !t.botLead);
      return (want.length ? want : M.points).slice().sort((a, b) => near(foes, a, 60) - near(foes, b, 60) + (near(men, a, 90) - near(men, b, 90)) * 2 + (rand() - 0.5));
    }
    if (M.kind === 'hold') {
      if (team) return [M.hqPos];                                   // 敵は味方の司令部を目指す
      // 味方は守っている防衛線の門の内側で、敵の多い門へ寄る
      return M.guard.slice().sort((a, b) => near(foes, { x: b.x, z: b.z + 60 }, 120) - near(foes, { x: a.x, z: a.z + 60 }, 120));
    }
    const hq = M.hqs.filter(h => !h.dead);
    if (!hq.length) return [home(team)];
    const h = hq[0].pos;
    return team ? [{ x: -35, z: h.z - 30 }, { x: 35, z: h.z - 30 }] : [{ x: -20, z: h.z - 45 }, { x: 20, z: h.z - 45 }];
  }
  function choose(S) {
    const goals = objectives(S.team), ours = M.kind === 'zone' && M.points.filter(p => p.owner === S.team).length > M.points.length / 2;
    // 味方は、編成に合う戦法を軸に、ほかの手も混ぜる（結果の悪い手は選ばれにくくなる）
    let list = !own(S) ? unlocked(S.g).concat(extra(M.kind, S.g)) : [bestPlay(S), bestPlay(S), 'push', 'split', 'pincer'].concat(M.kind === 'zone' ? ['trap', 'hold3'] : []);
    if (M.kind === 'assault' && !S.team) list = list.concat('bound', 'bound');
    if (S.p && own(S)) list = TK.PERSONAS[S.p].plays[M.kind] || list;
    if (S.plays) list = list.concat(S.plays.filter(k => k === 'volley' || k === 'bound'));      // 一斉射撃・交互躍進は、性格の手にあるときだけ
    list = usable(S, list);
    if (S.plays) { const like = list.filter(k => S.plays.includes(k)); if (like.length && rand() < 0.6) list = like.concat(extra(M.kind, S.g)); }
    if (M.kind !== 'zone') list = list.filter(k => k !== 'hold3' && k !== 'trap');      // 地点のある陣取り戦だけ
    if (M.kind !== 'zone') list = list.filter(k => k !== 'defend');
    if (M.kind === 'hold' && !S.team) { S.play = 'defend'; S.goals = goals; S.since = B.time; S.until = B.time + 30; return; }   // 防衛線の味方は拠点の中で守る
    // 陣取り戦で過半数を持つ味方は、守りの手から選ぶ
    S.play = pick(S, !own(S) && ours && S.g >= 150 && rand() < 0.6 ? ['defend'] : own(S) && ours ? ['defend', 'defend', 'trap', 'hold3'] : list.length ? list : ['push']);
    S.goals = S.play === 'defend' ? M.points.filter(p => p.owner === S.team) : goals;
    if (!S.goals.length) S.goals = goals;
    S.since = B.time;
    // 難易度が高いほど、戦法を早く切り替える
    S.until = B.time + 45 - Math.min(20, S.g / 40) + rand() * 10;
  }
  // 集中して狙う敵: 見通せる中で、自走砲・弱った敵・目標のそばの敵を先に
  function pickFocus(S, mine) {
    const p = S.goals[0];
    let best = null, top = -1;
    for (const o of foesOf(S.team)) {
      if (o.hq) continue;
      const d = Math.hypot(o.pos.x - p.x, o.pos.z - p.z);
      let sc = 1 / (1 + d / 80) * (o.spec.arty ? num(S, 'arty', 1.8) : 1) * (num(S, 'weak', 1.6) - o.hp / o.spec.hp);
      if (o === S.focus) sc *= 1.3;
      sc *= 1 + near(mine, o.pos, 150) * 0.3;
      if (sc > top) { top = sc; best = o; }
    }
    return best;
  }
  const spread = (p, i, r) => ({ x: p.x + Math.sin(i * 2.4) * r, z: p.z + Math.cos(i * 2.4) * r });
  // p の手前（自分の側）に d だけ離れた待機場所
  function stage(S, p, d) {
    const h = home(S.team), dx = h.x - p.x, dz = h.z - p.z, len = Math.hypot(dx, dz) || 1, k = Math.min(d, len * 0.8) / len;
    return { x: p.x + dx * k, z: p.z + dz * k };
  }
  // p へ横から回り込む中継点。通り過ぎた車両は、そのまま p へ向かう
  function flank(t, p, side) {
    const H = TK.world.HALF, wx = side * (M.kind === 'assault' ? H * 0.22 : TK.world.WIDE * 0.72), wz = p.z + (home(t.team).z > p.z ? 1 : -1) * 20;
    if (M.choke || t.flankAt === t.team + ':' + side + ':' + Math.round(p.x) + ':' + Math.round(p.z)) return p;
    if (Math.hypot(t.pos.x - wx, t.pos.z - wz) < 35) { t.flankAt = t.team + ':' + side + ':' + Math.round(p.x) + ':' + Math.round(p.z); return p; }
    return { x: wx, z: wz };
  }

  function command(S) {
    if (M.kind === 'beacon') { escortBeacon(S); rotate(S); return regroup(S); }
    if (M.kind === 'core') { siegeCore(S); return regroup(S); }
    if (M.kind === 'dm') { deathmatch(S); return regroup(S); }
    const mine = members(S);
    if (!mine.length) return;
    if (B.time >= S.until || !S.play || broken(S) || !['defend', 'trap', 'hold3'].includes(S.play) && M.kind === 'zone' && S.goals.every(p => p.owner === S.team)) choose(S);
    // 目標は任務の進み（落とした司令部など）で古くなるので、選び直す
    else if (M.kind !== 'zone') S.goals = objectives(S.team);
    S.focus = S.g >= 100 ? pickFocus(S, mine) : null;
    const age = B.time - S.since, [a, b = a] = S.goals, inZone = M.kind === 'hold' && !S.team;
    // 「防衛」を命じた車両は、持っている地点（拠点）を守る
    const guard = S.team ? [] : mine.filter(t => orderOf(t) === 'hold');
    if (guard.length) {
      const own = M.kind === 'zone' ? M.points.filter(p => p.owner === S.team) : [];
      const at = own.length ? own : M.kind === 'zone' ? [home(S.team)] : M.kind === 'hold' ? M.guard : [{ x: 0, z: 0 }];
      guard.forEach((t, i) => { t.tac = spread(at[i % at.length], i, M.kind === 'zone' ? 16 : 20); });
    }
    const free = mine.filter(t => !guard.includes(t));
    const arty = free.filter(t => t.spec.arty), rest = free.filter(t => !t.spec.arty).sort((x, y) => y.spec.speed - x.spec.speed);
    // 自走砲に乗る人への護衛はつけない
    for (const t of mine) t.focus = S.focus;
    arty.forEach((t, i) => { t.tac = spread(inZone ? { x: M.anchor.x, z: M.anchor.z } : stage(S, a, 150), i, inZone ? 12 : 24); });
    rest.forEach((t, i) => {
      let p = a, r = 14;
      if (S.play === 'split') p = i % 2 ? b : a;
      else if (S.play === 'defend') { p = S.goals[i % S.goals.length]; r = inZone ? 9 : 20; }
      else if (S.play === 'barrage') { if (age < 16 && arty.length) { p = stage(S, a, 95); r = 30; } }
      else if (S.play === 'pincer') {
        if (i % 2) p = flank(t, a, i % 4 === 1 ? 1 : -1);
        else if (age < 14) p = stage(S, a, 80);                  // 正面の組は、回り込む組を待つ
      } else if (S.play === 'infiltrate') {
        if (i < 3) {                                            // 速い車両が裏へ: 相手の陣地に近い地点へ
          const h = home(1 - S.team), rear = M.kind === 'zone' ? M.points.slice().sort((x, y) => Math.abs(x.z - h.z) - Math.abs(y.z - h.z))[0] : { x: a.x, z: a.z + (h.z > a.z ? 45 : -45) };
          p = flank(t, rear, S.team ? 1 : -1);
        }
      } else if (S.play === 'bound') { p = leap(S, t, i, a); r = 0; }
      else if (S.play === 'feint') p = i < 2 ? a : age < 14 ? stage(S, b, 110) : b;
      else if (S.play === 'trap') {                               // 取りに来る敵を、地点の手前で待ち構える
        const own = M.kind === 'zone' && M.points.find(q => q.owner === S.team) || a;
        p = i < 2 ? own : stage(S, own, 55); r = 22;
      } else if (S.play === 'hold3') {                             // 過半数の地点だけを固める
        const h = home(S.team), core3 = M.points.slice().sort((x, y) => (y.owner === S.team) - (x.owner === S.team) || Math.hypot(x.x - h.x, x.z - h.z) - Math.hypot(y.x - h.x, y.z - h.z)).slice(0, Math.ceil(M.points.length / 2 + 0.1));
        p = core3[i % core3.length]; r = 10;
      }
      // 陣取り: 3両に1両は地点に乗り、ほかは性格の距離と経路で構える
      if (M.kind === 'zone' && i % 3 && (S.play === 'push' || S.play === 'split')) p = styled(S, t, i, rest.length, p);
      t.tac = spread(p, i, r * num(S, 'pack', 1));
    });
    if (M.kind === 'zone' && S.p) {                              // 持っている地点に残す
      const own = M.points.filter(p => p.owner === S.team), keep = Math.round(rule(S, 'guard', 0) + num(S, 'guard', 0));
      if (own.length) rest.slice(-keep || rest.length).forEach((t, i) => { if (keep) t.tac = spread(own[i % own.length], i, 14); });
    }
    if (M.kind === 'zone') { zoneExtra(S); rotate(S); regroup(S); }
    else if (M.kind === 'hold') { holdExtra(S); rotate(S); }
    else { assaultExtra(S); rotate(S); }
  }

  // ビーコン戦と司令部戦の戦法は、40秒前後で選び直す。味方は自分たちの車種から選ぶ
  function modePlay(S, mine) {
    if (S.play && B.time < S.until && !broken(S)) return S.play;
    const n = { arty: 0, gun: 0, wheel: 0, heavy: 0, tank: 0 };
    for (const t of B.tanks) if (t.team === S.team && !t.dead && t.core === undefined) n[roleOf(t)]++;
    let list;
    if (!own(S) && S.plays) list = S.g >= 150 ? S.plays : (S.plays || []).slice(0, 1);
    else if (M.kind === 'dm') list = [n.wheel >= 2 ? 'pincer' : n.arty >= 2 || n.heavy >= 4 ? 'bait' : 'hunt', 'hunt', 'column', 'kite'].concat(n.arty ? ['smash'] : []);
    else if (M.kind === 'beacon') list = [n.wheel >= 2 ? 'flank' : n.heavy >= 4 ? 'escort' : n.arty >= 2 ? 'ambush' : 'decoy', 'escort', 'screen', 'lure'];
    else list = [n.gun >= 2 ? 'all' : n.arty >= 2 || n.heavy >= 4 ? 'reserve' : n.wheel >= 2 ? 'flank' : 'split', 'all', 'split'].concat(n.wheel >= 2 ? ['raid'] : []);
    if (S.p && own(S)) list = TK.PERSONAS[S.p].plays[M.kind] || list;
    if (!own(S) && S.g >= 150) list = list.concat(extra(M.kind, S.g));
    list = usable(S, list);
    if (!list.length) list = [M.kind === 'beacon' ? 'escort' : M.kind === 'dm' ? 'hunt' : 'all'];
    S.play = pick(S, list); S.since = B.time; S.until = B.time + 35 + rand() * 15;
    return S.play;
  }
  // 横の道を通る中継点（半分まで来たら目的地へ）
  const side = (t, goal, k) => !M.choke && Math.abs(t.pos.x - k * TK.world.WIDE * 0.7) > 30 && Math.abs(t.pos.z - goal.z) > TK.world.HALF * 0.35 ? { x: k * TK.world.WIDE * 0.7, z: goal.z * 0.45 } : goal;

  // ビーコン戦: 運ぶ車両と拾いに行く車両には t.haul を付ける（撃ち合いで止まらない・下がらない）
  function escortBeacon(S) {
    const bc = M.beacon, c = TK.front.carrier(), mine = members(S), k = S.team ? 1 : -1;
    const play = M.t > 225 && M.best[S.team] <= M.best[1 - S.team] ? 'rush' : modePlay(S, mine);
    for (const t of B.tanks) if (mineOf(S, t)) t.haul = false;
    // 運んでいる車両は、命令に関係なくゴールへ
    if (c && c.team === S.team && c.ai && mineOf(S, c)) { const g = M.goals[S.team], to = play === 'flank' ? side(c, g, k) : g; c.tac = { x: to.x, z: to.z }; c.haul = true;
      // 目印の手前に敵が固まっていて、護衛がいなければ、少し手前で味方を待つ
      const escort = B.tanks.filter(t => t.team === S.team && t !== c && !t.dead && !t.spec.arty && flat(t.pos, c.pos) < 40).length;
      if (S.g >= 150 || !S.team) if (play !== 'rush' && !escort && Math.abs(c.pos.z - g.z) > 40 && Math.abs(c.pos.z - g.z) < 95 && near(foesOf(S.team), g, 60) >= 2) c.tac = { x: c.pos.x, z: c.pos.z };
    }
    const free = mine.filter(t => t !== c);
    const guard = S.team ? [] : free.filter(t => orderOf(t) === 'hold');
    guard.forEach((t, i) => { t.tac = spread(M.goals[1], i, 18); });
    const rest = free.filter(t => !guard.includes(t)), arty = rest.filter(t => t.spec.arty), tanks = rest.filter(t => !t.spec.arty);
    S.focus = c && c.team !== S.team ? c : null;
    for (const t of free) t.focus = S.focus;
    arty.forEach((t, i) => { t.tac = spread(stage(S, bc, 130), i, 24); });
    if (!c) {                                                     // 落ちている・中央にある: 近い車両が取りに行く
      const take = play === 'rush' ? 4 : rule(S, 'take', 2);
      tanks.sort((a, b) => Math.hypot(a.pos.x - bc.x, a.pos.z - bc.z) - Math.hypot(b.pos.x - bc.x, b.pos.z - bc.z));
      tanks.forEach((t, i) => {
        if (i < take) { t.tac = { x: bc.x, z: bc.z }; t.haul = true; }
        else if (play === 'ambush') t.tac = spread(stage(S, bc, 70), i, 40);       // 自分の側で待って、奪いに来た敵を撃つ
        else if (play === 'lure') t.tac = spread(bc, i, 75);                       // 落ちたビーコンを囮に、遠巻きに囲む
        else t.tac = spread(styled(S, t, i - take, tanks.length - take, bc), i, 30 * num(S, 'pack', 1));
      });
    } else if (c.team === S.team) {                               // 運んでいる
      const g = M.goals[S.team], ahead = { x: (c.pos.x + g.x) / 2, z: (c.pos.z + g.z) / 2 };
      tanks.forEach((t, i) => {
        let p = i % 2 ? ahead : c.pos;
        if (play === 'escort') p = i < 2 ? ahead : c.pos;                           // 固まって囲む
        else if (play === 'decoy' && i % 2) p = side(t, g, -k);                     // 半分は反対の道へ敵を引き付ける
        else if (play === 'flank') p = i % 2 ? side(t, g, k) : c.pos;
        else if (play === 'screen') p = i < 4 ? { x: c.pos.x + (i - 1.5) * 22, z: c.pos.z + (g.z - c.pos.z) * 0.7 } : c.pos;      // 多くが先に出て道を開ける
        if (S.p && play !== 'decoy' && play !== 'flank' && i % 2 && i < Math.round(num(S, 'side', 0) * tanks.length) * 2) p = side(t, g, k);      // 横の道を回る性格
        t.tac = spread(p, i, (play === 'escort' ? 11 : 18) * num(S, 'pack', 1));
      });
    } else {                                                      // 奪われた: 追う組と、行き先で待ち伏せる組
      const g = M.goals[c.team], every = play === 'ambush' ? 2 : 3;
      tanks.forEach((t, i) => { const wait = i % every === every - 1; t.tac = spread(wait ? { x: g.x, z: g.z } : c.pos, i, wait ? 26 : 12); });
    }
  }

  // 司令部へ射線が通る撃つ場所。a は自分の側の正面からの角度。壁の裏なら、角度と距離をずらして探す
  const shots = new Map();                        // 射線の調べは重いので、同じ場所は覚えておく
  function firing(at, back, a, far) {
    const key = TK.world.HALF + ':' + Math.round(at.x) + ':' + Math.round(at.z) + ':' + back + ':' + Math.round(a * 20) + ':' + far;
    if (!shots.has(key)) shots.set(key, seek(at, back, a, far));
    return shots.get(key);
  }
  function seek(at, back, a, far) {
    const W = TK.world, H = W.HALF - 10, to = new THREE.Vector3(at.x, W.height(at.x, at.z) + 3, at.z);
    let first = null;
    for (const d of [far, far - 17, far + 20]) for (const off of [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.4, -1.4]) {
      const x = Math.max(10 - W.WIDE, Math.min(W.WIDE - 10, at.x + Math.sin(a + off) * d)), z = Math.max(-H, Math.min(H, at.z + back * Math.cos(a + off) * d));
      first = first || { x, z };
      if (!W.blocked(x, z, 3.5) && W.rayWorld(new THREE.Vector3(x, W.height(x, z) + 2.5, z), to) > 0.95) return { x, z };
    }
    return first;
  }
  // 司令部戦: 敵の司令部を撃つ組と、自分の司令部を守る組
  function siegeCore(S) {
    const mine = members(S), play = modePlay(S, mine), foe = M.core[1 - S.team], own = M.core[S.team], H = TK.world.HALF;
    const at = foe.unit.pos, base = own.unit.pos, back = S.team ? 1 : -1;        // 敵の司令部から見て、自分の側
    const guard = S.team ? [] : mine.filter(t => orderOf(t) === 'hold');
    const free = mine.filter(t => !guard.includes(t));
    // 守りに残る数: 自分のシールドが割れたら増やす
    const raided = own.open > 0;      // 割られた時だけ増やす（撃たれるたびに戻すと攻めが止まって弱い。ai-loop 2026-12-29）
    const keep = raided ? rule(S, 'raided', 2) : play === 'counter' ? 2 : play === 'all' ? 0 : 1;      // 総攻撃は、撃たれるまで守りを置かない
    const near = free.slice().sort((a, b) => Math.hypot(a.pos.x - base.x, a.pos.z - base.z) - Math.hypot(b.pos.x - base.x, b.pos.z - base.z));
    const home = near.filter(t => !t.spec.arty).slice(0, S.stand && mine.length < 3 ? 0 : foe.open > 0 ? Math.min(keep, 1) : keep);
    guard.concat(home).forEach((t, i) => { t.guarding = true; t.tac = spread({ x: base.x, z: base.z - back * 30 }, i, 24); t.focus = null; });
    const hit = free.filter(t => !home.includes(t)).sort((a, b) => b.spec.dmg - a.spec.dmg);
    const ready = hit.filter(t => t.pos.distanceTo(at) < 110).length;
    hit.forEach((t, i) => {
      // 撃つ場所: 司令部から 60m ほど、自分の側の扇形に散る
      const a = (i - (hit.length - 1) / 2) * 0.34;
      const far = num(S, 'fire', 62);
      let p = firing(at, back, a, far);
      if (play === 'split') p = firing(at, back, (i % 2 ? 1 : -1) * (1 + (i % 4) * 0.12), far);
      else if (play === 'flank' && i % 2) p = side(t, { x: at.x + (i % 4 === 1 ? 45 : -45), z: at.z - back * 20 }, i % 4 === 1 ? 1 : -1);
      else if (play === 'reserve' && i < 3 && foe.open <= 0 && foe.shield > foe.max * 0.3) p = { x: at.x + (i - 1) * 30, z: at.z + back * H * 0.45 };      // 一撃の重い車両は、割れる直前まで控える
      if (S.p && i < Math.round(num(S, 'side', 0) * hit.length)) p = side(t, { x: at.x + (i % 2 ? 45 : -45), z: at.z - back * 20 }, i % 2 ? 1 : -1);
      // 制圧と迎撃・急襲の特別な位置取り（途中で迎え撃つ・速い車両が横から寄る）は、測ると弱かったので外した（ai-loop 2026-12-29）。戦法としては残す
      if (t.spec.arty) p = { x: at.x + (i - 3) * 18, z: at.z + back * H * 0.75 };
      // 撃つ組が3両そろうまでは、前の車両は少し手前で待つ
      else if ((S.g >= 150 || !S.team) && foe.open <= 0 && ready < Math.min(rule(S, 'ready', 3), hit.length) && t.pos.distanceTo(at) < 110 && t.pos.distanceTo(at) > 75 && !(B.time - t.waitAt > 9)) {
        if (t.waitAt === undefined) t.waitAt = B.time;          // 待つのは9秒まで
        p = { x: t.pos.x, z: t.pos.z };
      }
      if (t.pos.distanceTo(at) > 140) t.waitAt = undefined;
      t.tac = { x: Math.max(10 - TK.world.WIDE, Math.min(TK.world.WIDE - 10, p.x)), z: Math.max(-H + 10, Math.min(H - 10, p.z)) };
      // 撃てる距離にいて、近くに敵がいなければ司令部を狙う
      const close = foesOf(S.team).some(o => o.core === undefined && o.pos.distanceTo(t.pos) < (foe.open > 0 ? 18 : 28));
      // シールドが残りわずかなら、一撃の重い2両は割れてから撃てるように待つ
      const save = (S.g >= 150 || !S.team) && i < 2 && foe.open <= 0 && foe.shield < foe.max * 0.12 && hit.length > 3;
      t.focus = !close && !save && t.pos.distanceTo(at) < (t.spec.arty ? 500 : 130) ? foe.unit : null;
    });
    S.focus = null;
  }

  const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const middle = list => list.length ? { x: list.reduce((n, t) => n + t.pos.x, 0) / list.length, z: list.reduce((n, t) => n + t.pos.z, 0) / list.length } : null;
  const hurt = t => t.hp < t.spec.hp * 0.35;

  // デスマッチ: 孤立した敵・弱った敵を数で囲み、傷ついた車両は下げる。残り2分は、勝っていれば守り、負けていれば攻める
  function deathmatch(S) {
    const mine = members(S), H = TK.world.HALF, s = S.team ? 1 : -1, enemies = foesOf(S.team);
    if (!mine.length) return;
    let play = modePlay(S, mine);
    const lead = M.kills[S.team] - M.kills[1 - S.team], late = M.t > rule(S, 'late', 225);
    if (late && lead >= 2 && (S.g >= 150 || !S.team)) play = 'wall';
    else if (late && lead <= 0) play = 'push';
    // 獲物: 弱っていて、そばに味方が少ない敵から
    const prey = enemies.slice().sort((a, b) => score(a) - score(b));
    function score(o) { return o.hp / o.spec.hp * (S.p ? 1.6 / num(S, 'weak', 1.6) : 1) - (S.p && o.spec.arty ? (num(S, 'arty', 1.8) - 1) * 0.3 : 0) + near(enemies, o.pos, 40) * 0.22 + flat(o.pos, middle(mine)) / 400; }
    S.now = play;                                    // 実際にとっている手（終盤の切り替えを含む。noChase が見る）
    const us = middle(mine), them = prey[0] ? prey[0].pos : { x: 0, z: -s * H * 0.3 };
    const guard = S.team ? [] : mine.filter(t => orderOf(t) === 'hold');
    guard.forEach((t, i) => { t.tac = { x: (i - (guard.length - 1) / 2) * 30, z: s * H * 0.55 }; });
    const free = mine.filter(t => !guard.includes(t)), arty = free.filter(t => t.spec.arty), tanks = free.filter(t => !t.spec.arty).sort((a, b) => b.spec.speed - a.spec.speed);
    const order = tanks.slice().sort((a, b) => b.spec.ton - a.spec.ton);
    S.focus = S.g >= 100 ? prey[0] || null : null;
    for (const t of free) t.focus = S.focus;
    arty.forEach((t, i) => { t.tac = spread(stage(S, them, 140), i, 26); });
    tanks.forEach((t, i) => {
      // 傷ついた車両は、味方の後ろへ下がる
      if (low(S, t) && (S.g >= 150 || !S.team)) { t.tac = spread({ x: us.x, z: us.z + s * 45 }, i, 16); t.focus = null; return; }
      let p = them, r = 16;
      if (play === 'wall') { p = { x: (i - (tanks.length - 1) / 2) * 26, z: s * H * 0.28 }; r = 4; }
      else if (play === 'hunt') { const o = prey[i % 2 && prey.length > 1 ? 1 : 0]; p = o ? o.pos : them; if (i % 2) t.focus = o || null; }
      else if (play === 'bait') { p = i === 0 ? { x: them.x, z: them.z + s * 45 } : { x: us.x + (i - 4) * 14, z: s * H * 0.3 }; if (i && near(enemies, { x: p.x, z: p.z }, 90)) p = them; r = 8; }
      else if (play === 'pincer') p = flank(t, them, i % 2 ? 1 : -1);
      else if (play === 'column') {                                // 重い車両を先頭に、縦一列で1点を抜く
        const k = order.indexOf(t), from = stage(S, them, 60);
        p = k === 0 ? them : { x: them.x + (from.x - them.x) * Math.min(1, k * 0.25), z: them.z + (from.z - them.z) * Math.min(1, k * 0.25) }; r = 3;
      } else if (play === 'kite') {                                // 速い2両が誘い出して、本隊の前まで引く
        const line = stage(S, them, 95), out = (B.time - S.since) % 16 < 7;
        p = i < 2 ? (out ? stage(S, them, 45) : line) : line; r = i < 2 ? 10 : 30;
      } else if (play === 'bound') { p = leap(S, t, i, them); r = 0; }
      else if (play === 'smash') { p = B.time - S.since < 14 ? stage(S, them, 100) : them; r = B.time - S.since < 14 ? 26 : 12; }
      if (play === 'hunt' || play === 'push') p = styled(S, t, i, tanks.length, p);
      t.tac = spread(p, i, r * num(S, 'pack', 1));
    });
  }

  // 本拠地から1両ずつ出て行かない: 保護の効く中で集まり、3両そろうか9秒たったら一緒に出る
  function regroup(S) {
    if (S.g < 150 && S.team) return;
    const H = TK.world.HALF, s = S.team ? 1 : -1, all = members(S);
    for (const t of all) if (t.pos.z * s < H * 0.76) { t.waitFrom = 0; t.released = false; }
    const base = all.filter(t => !t.haul && !t.spec.arty && !t.released && t.pos.z * s >= H * 0.76);
    if (!base.length) return;
    for (const t of base) if (!t.waitFrom) t.waitFrom = B.time;
    if (base.length >= num(S, 'group', 3) || base.some(t => B.time - t.waitFrom > 9)) for (const t of base) t.released = true;
    else for (const t of base) t.tac = { x: t.pos.x * 0.5, z: s * H * 0.82 };
  }
  // 傷ついた車両は、近くの元気な味方の後ろへ下がる（味方と、ゲージ300以上の敵）
  function rotate(S) {
    if (S.team && S.g < 300 && !S.p || M.kind === 'hold' && !S.team && M.threat > 0) return;      // 司令部に敵が迫ったら下がらない
    const mine = members(S), back = S.team ? 1 : -1;
    for (const t of mine) {
      if (t.haul || t.guarding || t.spec.arty || !low(S, t) || !S.team && orderOf(t) !== 'auto' && orderOf(t)) continue;
      const cover = mine.filter(o => o !== t && !low(S, o) && flat(o.pos, t.pos) < 90).sort((a, b) => flat(a.pos, t.pos) - flat(b.pos, t.pos))[0];
      if (cover) { t.tac = { x: cover.pos.x, z: cover.pos.z + back * 24 }; t.focus = null; }
    }
  }

  // 防衛線: 自爆兵器を先に撃つ。司令部に敵が迫ったら司令部へ戻る。敵は守っている防衛線の門へ分かれて入る
  function holdExtra(S) {
    const mine = members(S), gates = M.foeGates, n = gates.length, past = t => t.pos.z < M.lineZ + 6;      // past: もう線の内側にいる
    if (!S.team) {
      const bombs = B.tanks.filter(o => o.team === 1 && !o.dead && o.spec.boomer), hq = M.hqPos;
      mine.forEach((t, i) => {
        let b = null; for (const o of bombs) if (flat(o.pos, t.pos) < 100 && (!b || flat(o.pos, t.pos) < flat(b.pos, t.pos))) b = o;
        if (b) t.focus = b;
        if (M.threat && (M.threat >= 3 || i % 2 === 0) && orderOf(t) !== 'follow') t.tac = spread({ x: hq.x, z: hq.z + 24 }, i, 18);      // 1〜2両なら半分、3両以上なら全員で戻る
      });
    } else if (S.play === 'fake' || S.play === 'backdoor') {
      const age = B.time - S.since, k = Math.floor(S.since / 7) % n;
      mine.forEach((t, i) => {
        if (t.spec.arty || past(t)) return;
        let g;
        if (S.play === 'fake') { const o = gates[(k + 1) % n]; g = i < 2 ? gates[k] : age < 18 ? [o[0], o[1] + 40] : o; }      // 2両が騒いで、本隊は別の門
        else g = t.spec.wheels || t.spec.speed > 15 ? gates[n - 1] : gates[k];                                                // 速い車両は端の門
        if (Math.hypot(t.pos.x - g[0], t.pos.z - g[1]) > 30) t.tac = { x: g[0], z: g[1] };
      });
    } else if (S.g >= 100 && (S.play === 'split' || S.play === 'pincer' || S.play === 'barrage')) {
      const wait = S.play === 'barrage' && B.time - S.since < 14;
      mine.forEach((t, i) => {
        if (t.spec.arty || past(t)) return;
        const [x, z] = gates[S.play === 'pincer' ? (i % 2 ? 0 : n - 1) : i % n];
        if (wait || Math.hypot(t.pos.x - x, t.pos.z - z) > 30) t.tac = { x, z };
      });
    }
  }
  // 侵攻戦: 味方は突出せず、残機の限られる人を2両で守る。敵は司令部が傷むと戻り、近づいた隊長を横から狙う
  function assaultExtra(S) {
    const mine = members(S), lead = B.lead && !B.lead.dead ? B.lead : null;
    if (!S.team) {
      const forts = B.tanks.filter(o => o.team === 1 && !o.dead && !o.dorm && o.spec.fixed && !o.hq);
      let guards = 0;
      for (const t of mine) {
        if (t.spec.arty) { if (forts.length) t.focus = forts[0]; continue; }
        if (!lead || orderOf(t) === 'charge') continue;
        if (guards < 2) { t.tac = { x: lead.pos.x + (guards ? 14 : -14), z: lead.pos.z + 16 }; t.guarding = true; guards++; }
        else if (S.play === 'bound') {                        // 2組が10秒ごとに交代で進む。止まっている組は撃って支える
          const phase = Math.floor((B.time - S.since) / 10), group = guards++ % 2;
          if (t.boundAt !== phase) {
            t.boundAt = phase;
            const h = M.hqs.find(q => !q.dead);
            t.boundTo = phase % 2 === group ? { x: (group ? 34 : -34) + (guards % 3) * 8, z: Math.min(h ? h.pos.z - 45 : lead.pos.z + 60, lead.pos.z + 60) } : { x: t.pos.x, z: t.pos.z };
          }
          t.tac = t.boundTo;
        }
        else if (t.pos.z > lead.pos.z + 70) t.tac = { x: t.pos.x, z: lead.pos.z + 40 };
      }
    } else {
      const hq = M.hqs.find(h => !h.dead);
      if (!hq || S.g < 100) return;
      const low = hq.hp < hq.spec.hp * 0.5, next = M.hqs.filter(h => !h.dead)[1];
      if (S.play === 'gate' && lead) {                    // 次の門の両脇で待ち、隊長が抜けたら横から撃つ
        if (S.gateZ === undefined || S.gateAt !== S.since) { S.gateAt = S.since; S.gateZ = M.gateZ.find(z => z > lead.pos.z + 10); }
        if (S.gateZ !== undefined) {
          mine.forEach((t, i) => {
            if (t.spec.arty || t.spec.fixed) return;
            if (lead.pos.z > S.gateZ) { t.tac = { x: lead.pos.x, z: lead.pos.z }; t.focus = lead; }
            else t.tac = { x: M.gateX[i % M.gateX.length] + (i % 2 ? 34 : -34), z: S.gateZ + 16 + Math.floor(i / 2) * 7 };
          });
          return;
        }
      }
      if (S.play === 'withdraw' && low && next) {          // 本隊は次の司令部へ下がり、速い2両が横を突く
        const fast = mine.filter(t => !t.spec.arty && !t.spec.fixed).sort((a, b) => b.spec.speed - a.spec.speed);
        fast.forEach((t, i) => {
          if (i < 2 && lead) { t.tac = { x: lead.pos.x + (i ? 45 : -45), z: lead.pos.z + 8 }; t.focus = lead; }
          else t.tac = spread({ x: next.pos.x, z: next.pos.z - 35 }, i, 24);
        });
        return;
      }
      mine.forEach((t, i) => {
        if (t.spec.arty || t.spec.fixed) return;
        if (low) { t.tac = spread({ x: hq.pos.x, z: hq.pos.z - 30 }, i, 24); return; }
        if (S.play !== 'gate' && S.play !== 'withdraw' && lead && i % 2 && Math.abs(lead.pos.z - hq.pos.z) < 110) { t.tac = { x: lead.pos.x + (i % 4 === 1 ? 45 : -45), z: lead.pos.z + 10 }; t.focus = lead; }
      });
    }
  }
  // 陣取り戦: 取った地点には1両残す。敵の過半数が続いたら、手薄な地点を全員で取り返す
  function zoneExtra(S) {
    const mine = members(S).filter(t => !t.spec.arty && !(S.team === 0 && orderOf(t) === 'hold'));
    const enemies = foesOf(S.team), theirs = M.points.filter(p => p.owner === 1 - S.team);
    if (M.maj[1 - S.team] > 30 && theirs.length) {
      const p = theirs.slice().sort((a, b) => near(enemies, a, 60) - near(enemies, b, 60))[0];
      mine.forEach((t, i) => { t.tac = spread(p, i, 12); });
      return;
    }
    if (S.g < 150 && S.team) return;
    const own = M.points.filter(p => p.owner === S.team).slice(0, 2), used = new Set();
    for (const p of own) {
      const t = mine.filter(x => !used.has(x)).sort((a, b) => flat(a.pos, p) - flat(b.pos, p))[0];
      if (t && mine.length > 4) { used.add(t); t.tac = { x: p.x, z: p.z }; }
    }
  }


  // ---------------------------------------------- 一斉射撃・交互躍進・時間稼ぎ（8対8。敵味方で同じ）
  // 調整の試合で、陣営ごとに戦法を止める（TK.tacOff = {0: ['volley'], 1: []} など）。'stall' は性格の手の中だけにあって、選ぶのではなく条件で入る
  const off = (S, k) => !!(TK.tacOff && (TK.tacOff[S.team] || []).includes(k));
  const usable = (S, list) => list.filter(k => k !== 'stall' && !off(S, k));
  const opt = (S, key, def) => { const R = TK.rulesTeam && TK.rulesTeam[S.team] || TK.PERSONA_RULES; return S.p && R[M.kind] && R[M.kind][key] ? R[M.kind][key][0] : def; };
  const VOLLEY_WAIT = 4, VOLLEY_OPEN = 0.7, LEAP = 45;
  // 交互躍進: 2組に分かれ、bound 秒ごとに交代。進む組は p へ LEAP m 出て止まり、もう一方はその場で撃って支える
  function leap(S, t, i, p) {
    const sec = opt(S, 'bound', 8), ph = Math.floor((B.time - S.since) / sec), key = S.since + ':' + ph;
    if (S.leapSince !== S.since) { S.leapSince = S.since; S.leapPh = ph; }
    else if (ph > S.leapPh) { S.leapPh = ph; S.log.bound++; }
    if (flat(t.pos, p) < 50) return p;                        // 着いたら組に関係なく目標へ
    if (t.leapKey !== key) {
      t.leapKey = key;
      const go = ph % 2 === t.nid % 2, dx = p.x - t.pos.x, dz = p.z - t.pos.z, d = Math.hypot(dx, dz) || 1, k = go ? Math.min(1, LEAP / d) : 0;
      t.leapTo = { x: t.pos.x + dx * k, z: t.pos.z + dz * k };
    }
    return t.leapTo;
  }
  // 一斉射撃（毎フレーム）: 同じ敵を狙う車両は、そろうまで撃たずに待つ。待つのは VOLLEY_WAIT 秒まで。そろったら VOLLEY_OPEN 秒だけ撃てる
  function volley(S) {
    const mine = B.tanks.filter(t => mineOf(S, t) && !t.dead && t.ai);
    for (const t of mine) t.holdFire = false;
    const o = S.play === 'volley' && !S.stalling && (M.kind === 'dm' || M.kind === 'zone') ? S.focus : null;
    if (!o || o.dead) { S.vWait = 0; return; }
    if (B.time < S.vOpen) return;
    const close = foesOf(S.team).filter(f => f !== o && f.core === undefined);
    const g = mine.filter(t => !t.spec.arty && !t.haul && t.ai.target === o && t.pos.distanceTo(o.pos) < (t.spec.range || 270) && !close.some(f => flat(f.pos, t.pos) < 35));      // すぐそばに別の敵がいる車両は待たない
    if (g.length < 2) { S.vWait = 0; return; }
    const ready = g.filter(t => t.ai.ready && t.reload <= 0 && t.off < 0.06).length, need = Math.min(Math.round(opt(S, 'volley', 3)), g.length);
    if (ready >= need || S.vWait && B.time - S.vWait > VOLLEY_WAIT) { S.vOpen = B.time + VOLLEY_OPEN; S.vWait = 0; S.log.volley++; S.log.ready += ready; return; }
    if (ready && !S.vWait) S.vWait = B.time;
    for (const t of g) t.holdFire = true;
  }
  // 時間稼ぎ: 終盤（stall 秒から）に勝っていれば、撃ち合いを避けて隠れる。勝ち負けはルールごと
  function winning(S) {
    const a = S.team, b = 1 - a;
    if (M.kind === 'dm') return M.kills[a] - M.kills[b] >= 2;
    if (M.kind === 'zone') return M.points.filter(p => p.owner === a).length > M.points.length / 2 && M.score[a] >= M.score[b];      // 過半数を持ち、点でも負けていない
    if (M.kind === 'beacon') { const c = TK.front.carrier(); return M.best[a] > M.best[b] && !(c && c.team === a); }                 // 深く運んでいて、自分で運んでいる最中ではない（運べば勝てる）
    if (M.kind === 'core') return M.core[b].hurt > M.core[a].hurt;
    return false;
  }
  const stallNow = S => !!(S.p && !S.stand && (S.plays || TK.PERSONAS[S.p].plays[M.kind] || []).includes('stall') && !off(S, 'stall') && M.t >= opt(S, 'stall', 240) && winning(S));
  // at のまわり R m で、敵の真ん中から見えない場所（見えない所が無ければ、敵から遠い所）
  function cover(S, at, R) {
    const W = TK.world, mid = middle(foesOf(S.team).filter(o => o.core === undefined)), list = [];
    const from = mid && new THREE.Vector3(mid.x, W.height(mid.x, mid.z) + 2.5, mid.z);
    for (let k = 0; k < 12; k++) {
      const a = k / 12 * Math.PI * 2, x = Math.max(10 - W.WIDE, Math.min(W.WIDE - 10, at.x + Math.sin(a) * R)), z = Math.max(10 - W.HALF, Math.min(W.HALF - 10, at.z + Math.cos(a) * R));
      if (W.blocked(x, z, 3.5)) continue;
      const hid = !from || W.rayWorld(from, new THREE.Vector3(x, W.height(x, z) + 2.5, z)) < 0.95;
      list.push({ x, z, hid, far: mid ? Math.hypot(x - mid.x, z - mid.z) : 0 });
    }
    return list.sort((p, q) => q.hid - p.hid || q.far - p.far);
  }
  function stall(S, tick) {
    const mine = members(S).filter(t => !t.spec.arty && !t.haul && !(S.team === 0 && orderOf(t) === 'hold'));
    if (!mine.length) return;
    const H = TK.world.HALF, s = S.team ? 1 : -1;
    let at;
    if (M.kind === 'zone') at = M.points.filter(p => p.owner === S.team).map(p => ({ p, R: p.r * 0.55 }));      // 持っている地点の中で（地点は取られない）
    else if (M.kind === 'beacon') at = [{ p: M.goals[1 - S.team], R: 28 }];                                  // 敵が運び込む目印の手前
    else if (M.kind === 'core') { const c = M.core[S.team].unit.pos; at = [{ p: { x: c.x, z: c.z + s * 30 }, R: 24 }]; }      // 自分の司令部の後ろ
    else at = [{ p: { x: 0, z: s * H * 0.8 }, R: 30 }];                                                       // デスマッチ: 自分の本拠地（敵は入れない）
    const spots = at.map(x => cover(S, x.p, x.R));
    mine.forEach((t, i) => {
      const k = i % at.length, l = spots[k], q = l[Math.floor(i / at.length) % Math.max(1, Math.min(3, l.length))] || at[k].p;
      t.tac = spread(q, i, 5); t.focus = null;
    });
    S.log.stall += tick;
  }

  // 味方は、人の人数に合わせて動きを直す（enemy/persona.js の TEAMWORK。全部0なら何もしない）。見るのは盤面だけ: 位置・向き・耐久
  function teamwork(S) {
    const men = B.tanks.filter(t => isPartner(t) && !t.dead && !t.gone);
    if (!men.length || !TK.TEAMWORK) return;
    const W = TK.TEAMWORK[Math.max(1, Math.min(4, B.tanks.filter(isPartner).length))], v = k => W[k][0];
    const mine = members(S).filter(t => !t.haul && !t.guarding && !t.spec.arty && !isPartner(t) && orderOf(t) === 'auto' &&
      !(M.kind === 'zone' && M.points.some(p => p.owner === S.team && flat(t.pos, p) < p.r)));      // 運ぶ車両・守り・地点に乗っている車両は動かさない
    if (!mine.length) return;
    const enemies = foesOf(S.team).filter(o => o.core === undefined), used = new Set();
    const take = (n, at) => mine.filter(t => !used.has(t)).sort((a, b) => flat(a.pos, at) - flat(b.pos, at)).slice(0, n).map(t => (used.add(t), t));
    // 傷ついた人の所へ
    const front = men.filter(m => !m.spec.arty);                       // 自走砲の人には護衛を付けない
    for (const m of front) if (m.hp < m.spec.hp * 0.4) take(Math.round(v('help')), m.pos).forEach((t, i) => { t.tac = spread(m.pos, i, 14); });
    // 付いていく: 人の少し後ろ
    if (front.length) take(Math.round(v('follow') * mine.length), front[0].pos).forEach((t, i) => { const m = front[i % front.length]; t.tac = spread({ x: m.pos.x, z: m.pos.z - v('dist') }, i, 14); });
    // 逆側を受け持つ
    const side = men.reduce((n, m) => n + m.pos.x, 0) / men.length > 0 ? -1 : 1;
    take(M.choke ? 0 : Math.round(v('flank') * mine.length), { x: side * TK.world.WIDE, z: 0 }).forEach(t => { if (t.tac) t.tac = { x: side * TK.world.WIDE * 0.6, z: t.tac.z }; });
    // 人の砲塔が向いている敵を一緒に撃つ
    const aimed = m => { const a = m.heading + (m.ty || 0); let best = null, top = 0.2; for (const o of enemies) { let d = Math.atan2(o.pos.x - m.pos.x, o.pos.z - m.pos.z) - a; d = Math.abs(Math.atan2(Math.sin(d), Math.cos(d))); if (d < top) { top = d; best = o; } } return best; };
    const marks = men.map(aimed).filter(Boolean), n = Math.round(v('focus') * mine.length);
    if (marks.length) mine.filter(t => flat(t.pos, marks[0].pos) < 200).slice(0, n).forEach((t, i) => { t.focus = marks[i % marks.length]; });
  }

  // 深追いしない（デスマッチの各個撃破・一点突破だけ。おびき出しや引き撃ちは、わざと前へ出る手なので止めない）: 行き先の敵が、そばの味方より2両以上多ければ、5秒ほど味方の固まりへ引く。撃つ相手は変えない
  //  残り時間が少なくて負けているときと、突撃などの命令があるときは追う
  function noChase(S) {
    if (M.kind !== 'dm' || S.now !== 'hunt' && S.now !== 'push' || M.t > rule(S, 'late', 225) && M.kills[S.team] <= M.kills[1 - S.team]) return;
    const mine = members(S), enemies = foesOf(S.team), s = S.team ? 1 : -1;
    for (const t of mine) {
      if (!t.tac || t.haul || t.guarding || t.spec.arty || !S.team && B.order && B.order !== 'auto' || !TK.smartAI.unit(t, B, 'nochase')) continue;
      const mates = mine.filter(o => o !== t && flat(o.pos, t.pos) < 60);
      if (flat(t.pos, t.tac) < 120 && near(enemies, t.tac, 60) >= mates.length + 3) { t.backUntil = B.time + 5; TK.roles.count('noChase', t); }
      if (!(B.time < t.backUntil)) continue;
      const group = mine.filter(o => o !== t && flat(o.pos, t.pos) < 110 && near(enemies, o.pos, 50) <= near(mine, o.pos, 50));
      const c = middle(group.length ? group : mine.filter(o => o !== t)) || home(S.team);
      t.tac = { x: c.x, z: c.z + s * 14 };
    }
  }

  // 命令が変わったら、すぐ考え直す
  const stop = () => { state = null; };      // 指揮役を使わないルール（装甲列車戦）
  function redo() { if (state) { state[0].next = 0, state[0].until = 0, state[1].next = 0; if (state[2]) state[2].next = 0; } }
  function update() {
    if (!state) return;
    for (const t of B.tanks) { if (t.dead && !t.counted && t.core === undefined) { state[t.team].lost++; if (t.standIn && state[2]) state[2].lost++; } t.counted = t.dead; }
    for (const S of state) {
      if (B.time < S.next) continue;
      const tick = M.kind === 'beacon' || M.kind === 'core' || M.kind === 'dm' ? (S.team && S.g < 150 ? 2 : 1) : S.team && S.g < 150 ? 4 : 2;
      S.next = B.time + tick;
      // 指揮から外れた車両（命令が変わった仲間など）は、自分の判断に戻す
      for (const t of B.tanks) if (mineOf(S, t)) { t.tac = null; t.focus = null; t.guarding = false; }
      command(S);
      noChase(S);
      if (TK.residual) TK.residual(S, B, M);      // 強化学習の上乗せ（ai-loop/rl/env.js が差し込む。ふだんは何も無い）
      S.stalling = TK.front.duel(M.kind) && stallNow(S);
      if (S.stalling) stall(S, tick);
      if (!S.team && !S.stand) teamwork(S);
      for (const t of B.tanks) if (mineOf(S, t) && t.tac && TK.world.blocked(t.tac.x, t.tac.z, 3)) { const [x, z] = TK.world.freeSpot(t.tac.x, t.tac.z, 3); t.tac = { x, z }; }      // 建物の中を行き先にしない
    }
    if (TK.front.duel(M.kind)) for (const S of state) volley(S);
  }
  // 確かめ用: 陣営ごとの発動の回数（volley: 一斉に撃った回数, ready: そのときそろっていた両数の合計, bound: 交代の回数, stall: 隠れていた秒数）
  const stats = () => state ? state.slice(0, 2).map(S => Object.assign({ p: S.p, retreat: S.P && S.P.retreat[0] }, S.log)) : null;
  const playOf = team => state && state[team].play ? PLAY_NAME[state[team].play] : '';

  return { LINEUPS, lineup, start, update, redo, stop, playOf, personaOf, stats };
})();
