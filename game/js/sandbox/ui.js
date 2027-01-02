// 戦車戦 - サンドボックス: 車庫にある車種で、味方と敵を自由に組んで戦う。報酬も経験もなく、改造は反映しない
window.TK = window.TK || {};

TK.sandboxUI = (function () {
  const K = TK.campaign, $ = id => document.getElementById(id), KEY = 'tk-sandbox';
  const MAX = 30;                                        // 片側の両数の上限（味方は自分も数える）
  const DIFF = [['easy', 'やさしい'], ['normal', 'ふつう'], ['hard', 'むずかしい']];
  let set = null;
  // 8対8のルール（mission/front.js の duel）。両数は味方8（自分を含む）・敵8まで
  const RULES = () => [['none', '撃ち合い']].concat(TK.netUI.inRoom() ? [] : ['zone', 'dm', 'beacon', 'core', 'train'].map(k => [k, TK.front.KINDS[k].name]));      // 通信の部屋では撃ち合いだけ（ゲストの席が撃ち合いの形）
  const mapsOf = k => (k === 'train' ? TK.TRAIN_MAPS : k === 'beacon' ? TK.BEACON_MAPS : k === 'core' ? TK.CORE_MAPS : TK.ZONE_MAPS).filter(m => m.wide);
  const cap = side => side === 'allies' ? (set.rule === 'none' ? MAX - 1 : 7) : (set.rule === 'none' ? MAX : 8);

  const stages = () => Object.entries(TK.STAGES).filter(([, v]) => !v.hidden).map(([k, v]) => [k, v.name]);
  // 車庫の車種と、勲章で交換する車両の全部（勲章ショップの分は、持っていなくても使える。報酬の車両は、手に入れてから）
  const owned = () => Array.from(new Set(K.state().garage.map(g => g.id).concat(TK.siege.medalShop().map(t => t.id))));
  let kind = 'all', nat = 'all';                       // 一覧の絞り込み（兵種と国）
  const total = m => Object.values(m).reduce((n, v) => n + v, 0);
  const list = m => [].concat(...Object.entries(m).map(([id, n]) => Array(n).fill(id)));

  // 保存した組み合わせは、いま持っている車種・上限の中に直してから使う
  function load() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) { s = null; }
    s = s || {};
    const have = owned(), me = K.tankOf(K.state().player).id;
    const counts = (m, cap) => {
      const out = {};
      for (const id of have) { const n = Math.min(cap, Math.max(0, Math.floor((m || {})[id]) || 0)); if (n) { out[id] = n; cap -= n; } }
      return out;
    };
    set = {
      tank: have.includes(s.tank) ? s.tank : me, allies: counts(s.allies, MAX - 1), foes: counts(s.foes, MAX),
      stage: stages().some(x => x[0] === s.stage) ? s.stage : stages()[0][0], difficulty: DIFF.some(x => x[0] === s.difficulty) ? s.difficulty : 'normal', weather: TK.weather.KINDS[s.weather] ? s.weather : 'auto',
      rule: RULES().some(x => x[0] === s.rule) ? s.rule : 'none', map: s.map || 'auto'
    };
  }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(set)); } catch (e) { /* 保存できない環境では、そのまま続ける */ } };

  function open() {
    load();
    $('menu').hidden = true; $('result').hidden = true; $('sandbox').hidden = false;
    draw();
  }
  const close = () => { $('sandbox').hidden = true; };

  const chips = (act, items, cur) => '<div class="sNat">' + items.map(([k, l]) => '<button data-act="' + act + '" data-v="' + k + '"' + (k === cur ? ' class="on"' : '') + '>' + l + '</button>').join('') + '</div>';
  const count = (side, id, label, full) => {
    const n = set[side][id] || 0;
    return '<div class="sbNum"><em>' + label + '</em><button data-act="sub" data-v="' + side + ':' + id + '"' + (n ? '' : ' disabled') + '>−</button><b>' + n + '</b><button data-act="add" data-v="' + side + ':' + id + '"' + (full ? ' disabled' : '') + '>＋</button></div>';
  };
  const weathers = () => [['auto', 'おまかせ']].concat(TK.weather.allowed(set.rule === 'none' || set.map === 'auto' ? set.stage : set.map).map(k => [k, TK.weather.KINDS[k].name]));
  // 今の編成の表: 味方（先頭は自分）と敵の車両と両数
  function roster(a, f) {
    const row = (name, n, me) => '<tr><td><span>' + name + '</span>' + (me ? ' <em>自分</em>' : '') + '</td><td>×' + n + '</td></tr>';
    const side = (cls, label, n, rows) => '<table><caption class="' + cls + '"><span>' + label + '</span> <b>' + n + '</b></caption>' + (rows || '<tr><td class="dim">まだいません</td><td></td></tr>') + '</table>';
    const rows = m => Object.entries(m).map(([id, n]) => row(TK.byId[id].name, n)).join('');
    return '<div class="sbList">' + side('good', '味方', a, row(TK.byId[set.tank].name, 1, true) + rows(set.allies)) + side('bad', '敵', f, rows(set.foes)) + '</div>';
  }
  function body() {
    const a = total(set.allies) + 1, f = total(set.foes);
    let h = '<p class="dim">車庫にある車種と勲章ショップの車両を、何両でも並べられます（片側' + MAX + '両まで。勲章は要りません）。報酬はありません。改造は反映しません。</p>' +
      chips('rule', RULES(), set.rule) +
      (set.rule === 'none' ? chips('stage', stages(), set.stage) + chips('weather', weathers(), set.weather) + chips('diff', DIFF, set.difficulty)
        : chips('map', [['auto', 'おまかせ']].concat(mapsOf(set.rule).map(m => [m.id, m.name])), set.map) + chips('weather', weathers(), set.weather) +
          '<p class="dim">8対8のルールでは味方8両・敵8両まで（超えた分は出ません）。敵にも味方にも補正は掛けません。</p>') +
      '<div class="sbGo"><span><b class="good">味方 ' + a + '</b>（自分を含む）　<b class="bad">敵 ' + f + '</b>　自分: ' + TK.byId[set.tank].name + '</span>' +
      '<button data-act="clear">両数を消す</button>' + (TK.netUI.inRoom() ? '' : '<button data-act="watch"' + (f && a > 1 ? '>観戦する' : ' disabled>観戦は味方と敵を1両以上') + '</button>') + '<button class="cGo" data-act="go"' + (f ? '>出撃' : ' disabled>敵を1両以上入れてください') + '</button></div>';
    h += roster(a, f);
    const SH = TK.SHOP, all = owned(), ofKind = all.filter(id => kind === 'all' || SH.kindOf(id) === kind);
    const kinds = SH.KINDS.filter(([k]) => all.some(id => SH.kindOf(id) === k)), nats = SH.TABS.filter(([k]) => ofKind.some(id => SH.natOf(id) === k));
    if (nat !== 'all' && !nats.some(x => x[0] === nat)) nat = 'all';
    h += chips('kind', [['all', '全兵種']].concat(kinds.map(x => [x[0], x[1]])), kind) + chips('nat', [['all', '全ての国']].concat(nats.map(x => [x[0], x[1]])), nat);
    for (const [tier, row] of SH.byTier(ofKind.filter(id => nat === 'all' || SH.natOf(id) === nat).map(id => ({ id })))) {
      h += '<div class="sRow"><em>' + tier + '</em><div class="mList">' + row.map(({ id }) =>
        '<div class="sCard mCard' + (set.tank === id ? ' on' : '') + '">' + (TK.siegeUI.parts.image(id, '') || '<div class="noImg">画像なし</div>') + '<b>' + TK.byId[id].name + '</b>' +
        '<button data-act="me" data-v="' + id + '"' + (set.tank === id ? ' disabled>自分の車両' : '>自分が乗る') + '</button>' +
        count('allies', id, '味方', a > cap('allies')) + count('foes', id, '敵', f >= cap('foes')) + '</div>').join('') + '</div></div>';
    }
    return h;
  }
  function draw() {
    TK.netUI.backLabel('sandbox');
    TK.campaignUI.keep($('sandbox'), () => { $('sandboxBody').innerHTML = body(); });
    TK.stock.loadImages(draw);
  }
  // 出撃の設定。ルールがあれば、8対8の戦い（front.js）の形にする
  function battle(tank, allies, foes) {
    const base = { mode: 'team', stage: set.stage, difficulty: set.difficulty, tank, allies, foes, weather: set.weather, sandbox: true };
    if (set.rule === 'none') return base;
    const rule = set.rule, maps = mapsOf(rule), map = (maps.find(m => m.id === set.map) || maps[Math.floor(Math.random() * maps.length)]).id;
    allies = allies.slice(0, cap('allies')); foes = foes.slice(0, cap('foes'));
    return Object.assign(base, {
      mission: rule, stage: map, even: true, seed: Math.floor(Math.random() * 1e9) + 1, allies, foes,      // allies・foes は画面がサンドボックスと見分けるのに使う
      roster: { playerMod: null, playerCamo: null, foes: [], allies: allies.map((id, k) => ({ id, mod: null, camo: null, crew: 's' + k, level: 1, skill: null })) },
      front: { mode: rule, gauge: 300, map, lineup: { ids: foes, name: '', plays: TK.tactics.lineup(300, Math.random, rule).plays, persona: null }, pure: true },
      pool: TK.front.POOL.concat(tank, allies, foes, rule === 'train' ? ['train_gun'] : [])
    });
  }
  function act(a, v) {
    if (a === 'menu') { close(); if (TK.netUI.inRoom()) TK.netUI.open(); else TK.game.toMenu(); return; }
    if (a === 'go') {
      close();
      TK.game.start(battle(set.tank, list(set.allies), list(set.foes)));
      return;
    }
    if (a === 'watch') {      // 自分は乗らず、全部の車両を AI に任せて上から見る
      const allies = set.rule === 'none' ? list(set.allies) : [set.tank].concat(list(set.allies));      // 8対8のルールは、表のとおり自分の車両も入れて8両
      close();
      TK.game.start(Object.assign(battle(allies[0], allies.slice(1), list(set.foes)), { bots: true, watch: true }));
      return;
    }
    if (a === 'kind') kind = v;
    else if (a === 'nat') nat = v;
    else if (a === 'stage') set.stage = v;
    else if (a === 'rule') { set.rule = v; set.map = 'auto'; set.weather = 'auto'; }
    else if (a === 'map') { set.map = v; set.weather = 'auto'; }
    else if (a === 'weather') set.weather = v;
    else if (a === 'diff') set.difficulty = v;
    else if (a === 'me') set.tank = v;
    else if (a === 'clear') { set.allies = {}; set.foes = {}; }
    else if (a === 'add' || a === 'sub') {
      const [side, id] = v.split(':'), max = cap(side);
      let n = (set[side][id] || 0) + (a === 'add' ? 1 : -1);
      if (a === 'add' && total(set[side]) >= max) n--;
      if (n > 0) set[side][id] = n; else delete set[side][id];
    }
    save(); draw();
  }
  function init() {
    $('sandbox').addEventListener('click', e => { const b = e.target.closest('button[data-act]'); if (b && !b.disabled) act(b.dataset.act, b.dataset.v); });
  }
  return { open, close, init };
})();
