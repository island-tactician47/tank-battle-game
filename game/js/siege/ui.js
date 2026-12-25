// 戦車戦 - 迎撃戦の画面（出撃・交換・改造）と、戦いのあとの結果の表示
window.TK = window.TK || {};

TK.siegeUI = (function () {
  const S = TK.siege, K = TK.campaign, $ = id => document.getElementById(id);
  let tab = 'sortie', note = '', nat = 'all';                       // nat: 勲章ショップの国の絞り込み
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const stats = t => '貫徹 ' + t.pen + '・正面 ' + Math.round(t.armor[3]) + '・耐久 ' + t.hp + '・' + t.kmh + 'km/h・装填 ' + t.reload.toFixed(1) + '秒';

  function open() {
    K.state();
    if (S.settle()) note = '前の戦いを途中で抜けたので、達人ゲージが下がりました';
    $('menu').hidden = true; $('result').hidden = true; $('siege').hidden = false;
    draw();
  }
  function close() { $('siege').hidden = true; tuneReset(); TK.teamUI.reset(); }

  function head() {
    const g = S.gauge();
    return '<div class="cHead"><div><b class="rank">' + S.TIER_NAME[S.tier(g)] + '</b> 達人ゲージ ' + g + '／' + S.GAUGE.max + '<div class="merit"><em><i style="width:' + g / S.GAUGE.max * 100 + '%"></i></em></div></div>' +
      '<div class="money">勲章 ' + S.medals() + '</div></div>' +
      '<div class="cTabs">' + [['sortie', '出撃'], ['trade', '勲章ショップ'], ['mod', '改造']].map(([k, l]) => '<button data-act="tab" data-v="' + k + '"' + (tab === k ? ' class="on"' : '') + '>' + l + '</button>').join('') + '</div>' +
      (note ? '<p class="cNote">' + esc(note) + '</p>' : '');
  }
  function sortie() {
    return '<p class="mGoal">' + TK.missions.KINDS.siege.goal + '</p>' +
      '<p class="dim">勝つとゲージが上がり、敵の数と質が増えて、もらえる勲章も増えます。負けたり途中で抜けたりすると少し下がります。敵の時代はゲージで決まり（自分の戦車は関係ありません）、上がるほど新しく強い戦車が混じります。</p>' +
      '<h4>出撃する隊（' + (1 + K.team().length) + '両）</h4>' + TK.campaignUI.seats(K.state()) +
      '<button class="cGo" data-act="go">出撃</button>';
  }
  const KIND = { zsu234: '対空戦車', m3a2: '歩兵戦闘車', bmp1: '歩兵戦闘車', grille: '自走歩兵砲' };
  const kindName = t => KIND[t.id] ? KIND[t.id] : t.atgm ? 'ミサイル車' : t.arty ? (t.arty.n ? 'ロケット砲' : '自走砲') : t.foe === 'wheeled' || t.id === 'centauro' ? '装輪戦車' : t.casemate ? '駆逐戦車・突撃砲' : '戦車';
  // 兵種 → 国で絞り、tier の段に並べる（資金の店と同じ形。部品は campaign/ui.js）
  let kind = 'all', msel = '';
  function trade() {
    const U = TK.campaignUI, SH = TK.SHOP, all = S.medalShop(), tiers = SH.medalTiers(all), have = new Set(K.state().garage.map(g => g.id));
    const kinds = SH.KINDS.filter(([k]) => all.some(t => SH.kindOf(t.id) === k));
    const ofKind = all.filter(t => kind === 'all' || SH.kindOf(t.id) === kind);
    const nats = SH.TABS.filter(([k]) => ofKind.some(t => SH.natOf(t.id) === k));
    if (nat !== 'all' && !nats.some(x => x[0] === nat)) nat = 'all';
    const list = ofKind.filter(t => nat === 'all' || SH.natOf(t.id) === nat);
    const order = (a, b) => tiers[a.id] - tiers[b.id] || S.price(a.id) - S.price(b.id) || SH.power(a) - SH.power(b);
    if (!list.some(t => t.id === msel)) msel = list.slice().sort(order)[0].id;
    const name = k => SH.KINDS.find(x => x[0] === k)[1];
    const cap = S.tierCap(), over = id => tiers[id] > cap, need = id => 'tier ' + SH.ROMAN[tiers[id]] + ' の戦車を持つと交換';
    const can = id => S.released(id) && !over(id) && S.medals() >= S.price(id);
    const cards = U.shelf(list.map(t => ({ ids: [t.id], tier: tiers[t.id] })), {
      sel: msel, nation: nat === 'all', order: id => S.price(id) * 1e6 + SH.power(TK.byId[id]),
      tag: (c, id) => kind === 'all' ? name(SH.kindOf(id)) : TK.ERAS[TK.byId[id].era], dim: id => !have.has(id) && !can(id),
      foot: id => have.has(id) ? '車庫にあります' : (over(id) ? need(id) + '可・' : '') + (S.released(id) ? '' : S.needs(id) + '面で解放・') + '勲章 ' + S.price(id)
    });
    const t = TK.byId[msel], p = S.price(t.id), mine = TK.byId[K.tankOf(K.state().player).id];
    const foot = '<small>' + TK.ERAS[t.era] + '・' + (SH.kindOf(t.id) === 'etc' ? kindName(t) : name(SH.kindOf(t.id))) + '</small>' + (have.has(t.id) ? '<button class="cGo" disabled>車庫にあります</button>'
      : !S.released(t.id) ? '<button class="cGo" disabled>' + S.needs(t.id) + '面をクリアすると交換できます（勲章 ' + p + '）</button>' + (over(t.id) ? '<small>' + need(t.id) + 'できます</small>' : '')
      : over(t.id) ? '<button class="cGo" disabled>' + need(t.id) + 'できます（勲章 ' + p + '）</button>'
      : '<button class="cGo" data-act="trade" data-v="' + t.id + '"' + (S.medals() >= p ? '>交換 勲章' + p : ' disabled>勲章が足りません（勲章' + p + '）') + '</button>');
    return '<p class="dim"><span class="long">資金の店に無い車両を勲章と交換します。</span>交換できるのは持っている車両の tier まで（今は tier ' + SH.ROMAN[cap] + ' まで）。tier は兵種の中での目安・交換した車両は売れません。</p>' +
      U.bar('kind', [['all', 'すべて']].concat(kinds), kind) + U.bar('nat', [['all', 'すべて']].concat(nats), nat) +
      '<div class="shop"><div class="sList">' + cards + '</div>' + U.detail(t, mine, foot) + '</div>';
  }
  // 改造: カードの一覧 → カードを押すと、その車両の改造の操作画面。キャンペーンの画面の「改造」でも同じものを使う
  let tuned = '', listTop = 0;                        // tuned: 開いている車両の uid、listTop: 一覧の縦の位置
  const image = (id, cls) => TK.SHOPIMG && TK.SHOPIMG[id] ? '<img class="' + cls + '" alt="" src="' + TK.SHOPIMG[id] + '">' : '';
  // 改造を反映した性能
  function tunedStats(g) {
    const t = TK.byId[g.id], m = TK.combat.modSpec(t, g.mod || {}), kmh = Math.round(t.kmh * (t.speedRoad ? m.speedRoad / t.speedRoad : 1));
    const hit = m.arty ? '威力 ' + Math.round(m.arty.dmg) + (m.arty.n ? '×' + m.arty.n : '') : '威力 ' + Math.round(m.dmg) + '・貫徹 ' + Math.round(m.pen) + '・正面 ' + Math.round(t.armor[3]);
    return hit + '・耐久 ' + m.hp + '・' + kmh + 'km/h・装填 ' + m.reload.toFixed(1) + '秒';
  }
  const levels = g => Object.entries(S.UPGRADES).map(([k, u]) => u.name + ' ' + S.level(g, k)).join('・');
  // どこで勲章がもらえるか
  function source() {
    const need = TK.CAMPAIGN.UNLOCK.siege;
    return '<p class="cNote">勲章は迎撃戦で獲得できます（史実モードの初回クリアでももらえます）。' + (K.state().cleared < need ? '迎撃戦はキャンペーンの' + need + '面をクリアすると遊べます。' : '') + '　持っている勲章 ' + S.medals() + '</p>';
  }
  function mod() {
    const open = tuned && K.tankOf(tuned);
    if (open) return tune(open);
    let h = source() + '<p class="dim">車両を選ぶと改造できます。性能は改造を反映した値です。</p><div class="mList">';
    for (const g of K.state().garage)
      h += '<button class="sCard mCard" data-act="open" data-v="' + g.uid + '">' + image(g.id, '') + '<b>' + TK.byId[g.id].name + '</b><small>' + tunedStats(g) + '</small><span>' + levels(g) + '</span></button>';
    return h + '</div>';
  }
  function tune(g) {
    const about = '<p class="dim">' + S.BREAK_AT + '段までは1段で1%、そこから先（限界突破）は0.5%です。迎撃戦でもキャンペーンでも全段効きます。</p><p class="dim">' + Object.values(S.UPGRADES).map(u => u.name + ': ' + u.note).join('　／　') + '</p>';
    let h = '<button data-act="back">← 一覧へ戻る</button>' + source() + '<div class="card mTune">' + image(g.id, 'mImg') + '<b>' + TK.byId[g.id].name + '</b><small>' + tunedStats(g) + '</small>';
    for (const [key, u] of Object.entries(S.UPGRADES)) {
      const lv = S.level(g, key), max = S.maxOf(key, g), full = lv >= max;
      const button = n => '<button data-act="mod" data-v="' + g.uid + ':' + key + ':' + n + '"' + (S.medals() >= S.costOf(lv) ? '' : ' disabled') + '>+' + n + '（勲章' + S.priceOf(lv, Math.min(n, max - lv)) + '）</button>';
      h += '<div class="cRow"><span class="rider">' + u.name + ' ' + lv + '段（+' + S.pct(lv) + '%）' + (lv >= S.BREAK_AT ? ' 限界突破' : '') + '</span>' + (full ? '' : button(1) + button(10)) + '</div>';
    }
    return h + '<small>機動の合計 ' + (S.move(g) >= 0 ? '+' : '') + Math.max(-50, S.move(g)) + '%（防御で下がった分を含む）</small></div>' + about;
  }
  const tuneReset = () => { tuned = ''; };
  // 一覧と操作画面のボタン。r: 失敗の文、top: 描いた後に合わせる縦の位置（-1 はそのまま）
  function tuneAct(a, v, box) {
    if (a === 'open') { tuned = v; listTop = box.scrollTop; return { r: true, top: 0 }; }
    if (a === 'back') { tuned = ''; return { r: true, top: listTop }; }
    const [uid, key, n] = v.split(':');
    return { r: S.upgrade(uid, key, +n), top: -1 };
  }
  function draw() {
    $('siege').classList.toggle('inShop', tab === 'trade');
    TK.campaignUI.keep($('siege'), () => { $('siegeBody').innerHTML = head() + (tab === 'trade' ? trade() : tab === 'mod' ? mod() : TK.teamUI.on() ? TK.teamUI.screen(null) : sortie()); });
    note = '';
    TK.stock.loadImages(draw);
  }
  function act(a, v, el) {
    let r = true;
    let top = -1;                                     // 描いた後に合わせる縦の位置
    if (a === 'tab') { tab = v; tuneReset(); TK.teamUI.reset(); }
    else if (TK.teamUI.ACTS.includes(a)) { const x = TK.teamUI.act(a, v, $('siege')); r = x.r; top = x.top; }
    else if (a === 'open' || a === 'back' || a === 'mod') { const x = tuneAct(a, v, $('siege')); r = x.r; top = x.top; }
    else if (a === 'kind') kind = v;
    else if (a === 'pick') msel = v;
    else if (a === 'nat') nat = v;
    else if (a === 'go') { close(); TK.game.start(S.battleOpt()); return; }
    else if (a === 'trade') { r = S.trade(v); if (typeof r !== 'string') note = TK.byId[v].name + ' を車庫に入れました。出撃の画面で乗る人を選べます。'; }
    else if (a === 'seat') {
      if (el.value) r = K.assign(v, el.value);
      else { const c = K.state().crew.find(c => c.uid === v); if (c) { c.tank = null; K.save(); } }
    }
    else if (a === 'menu') { close(); TK.game.toMenu(); return; }
    if (typeof r === 'string') note = r;
    draw();
    if (top >= 0) $('siege').scrollTop = top;
  }
  function init() {
    const box = $('siege');
    box.addEventListener('click', e => { const b = e.target.closest('button[data-act]'); if (b && !b.disabled) act(b.dataset.act, b.dataset.v, b); });
    box.addEventListener('change', e => { const s = e.target.closest('select[data-act]'); if (s) act(s.dataset.act, s.dataset.v, s); });
  }
  function result(r) {
    const L = ['撃破 ' + r.kills + '両　与ダメージ 敵' + r.dealt.toFixed(1) + '両分　／　第' + r.waves + '波まで', '勲章 +' + r.gain + '（持っている数 ' + r.medals + '）', '達人ゲージ ' + r.before + ' → ' + r.gauge];
    for (const c of r.crew) L.push(c.name + '　経験 +' + c.gain + (c.lv > c.lv0 ? '　★ Lv' + c.lv + ' に上がった' : '　Lv' + c.lv));
    return L.map(esc).join('<br>');
  }
  return { open, close, init, result, draw, modView: mod, tuneAct, tuneReset, parts: { image, tunedStats, levels } };
})();
