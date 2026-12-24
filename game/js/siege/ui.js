// 戦車戦 - 迎撃戦の画面（出撃・交換・改造）と、戦いのあとの結果の表示
window.TK = window.TK || {};

TK.siegeUI = (function () {
  const S = TK.siege, K = TK.campaign, $ = id => document.getElementById(id);
  let tab = 'sortie', note = '';
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const stats = t => '貫徹 ' + t.pen + '・正面 ' + Math.round(t.armor[3]) + '・耐久 ' + t.hp + '・' + t.kmh + 'km/h・装填 ' + t.reload.toFixed(1) + '秒';

  function open() {
    K.state();
    if (S.settle()) note = '前の戦いを途中で抜けたので、達人ゲージが下がりました';
    $('menu').hidden = true; $('result').hidden = true; $('siege').hidden = false;
    draw();
  }
  function close() { $('siege').hidden = true; }

  function head() {
    const g = S.gauge();
    return '<div class="cHead"><div><b class="rank">' + S.TIER_NAME[S.tier(g)] + '</b> 達人ゲージ ' + g + '／' + S.GAUGE.max + '<div class="merit"><em><i style="width:' + g / S.GAUGE.max * 100 + '%"></i></em></div></div>' +
      '<div class="money">勲章 ' + S.medals() + '</div></div>' +
      '<div class="cTabs">' + [['sortie', '出撃'], ['trade', '限定車両と交換'], ['mod', '改造']].map(([k, l]) => '<button data-act="tab" data-v="' + k + '"' + (tab === k ? ' class="on"' : '') + '>' + l + '</button>').join('') + '</div>' +
      (note ? '<p class="cNote">' + esc(note) + '</p>' : '');
  }
  function sortie() {
    return '<p class="mGoal">' + TK.missions.KINDS.siege.goal + '</p>' +
      '<p class="dim">勝つとゲージが上がり、敵の数と質が増えて、もらえる勲章も増えます。負けたり途中で抜けたりすると少し下がります。敵の時代は、隊でいちばん新しい戦車に合わせます。ゲージ100からは冷戦以降、200からは現代の敵が出ます（今は' + TK.ERAS[S.teamEra()] + '）。</p>' +
      '<h4>出撃する隊（' + (1 + K.team().length) + '両）</h4>' + TK.campaignUI.seats(K.state()) +
      '<button class="cGo" data-act="go">出撃</button>';
  }
  function trade() {
    const have = new Set(K.state().garage.map(g => g.id));
    let h = '<p class="dim">ここでしか手に入らない車両です。キャンペーンでその車両が敵に出る面をクリアすると、交換できるようになります。自走砲は、照準した地点（地面の輪）へ山なりに撃ちます。自走砲に仲間は乗れません。</p><div class="cGrid">';
    for (const t of S.limited().slice().sort((a, b) => S.price(a.id) - S.price(b.id))) {
      const p = S.price(t.id), owned = have.has(t.id), open = S.released(t.id);
      h += '<div class="card' + (owned || (open && S.medals() >= p) ? '' : ' dimc') + '"><b>' + t.name + '</b><small>' + TK.NATIONS[t.nation] + '・' + TK.ERAS[t.era] + '・' + (t.foe === 'spg' ? '自走砲' : '装輪戦車') + '</small><small>' + stats(t) + '</small>' +
        '<div class="cRow">' + (owned ? '<span class="rider">車庫にあります</span>' : !open ? '<span class="rider">' + S.needs(t.id) + '面をクリアすると交換できます</span>' : '<button data-act="trade" data-v="' + t.id + '"' + (S.medals() >= p ? '' : ' disabled') + '>交換 勲章' + p + '</button>') + '</div></div>';
    }
    return h + '</div>';
  }
  function mod() {
    let h = '<p class="dim">車庫の1両ごとの改造です。' + S.BREAK_AT + '段までは1段で1%、そこから先（限界突破）は0.5%です。迎撃戦では全段、キャンペーンでは' + S.CAMPAIGN_MOD_MAX + '段目まで効きます。</p><p class="dim">' + Object.values(S.UPGRADES).map(u => u.name + ': ' + u.note).join('　／　') + '</p><div class="cGrid">';
    for (const g of K.state().garage) {
      const t = TK.byId[g.id];
      h += '<div class="card"><b>' + t.name + '</b><small>' + stats(t) + '</small>';
      for (const [key, u] of Object.entries(S.UPGRADES)) {
        const lv = S.level(g, key), max = S.maxOf(key, g), full = lv >= max;
        const button = n => '<button data-act="mod" data-v="' + g.uid + ':' + key + ':' + n + '"' + (S.medals() >= S.costOf(lv) ? '' : ' disabled') + '>+' + n + '（勲章' + S.priceOf(lv, Math.min(n, max - lv)) + '）</button>';
        h += '<div class="cRow"><span class="rider">' + u.name + ' ' + lv + '段（+' + S.pct(lv) + '%）' + (lv >= S.BREAK_AT ? ' 限界突破' : '') + '</span>' + (full ? '' : button(1) + button(10)) + '</div>';
      }
      h += '<small>機動の合計 ' + (S.move(g) >= 0 ? '+' : '') + Math.max(-50, S.move(g)) + '%（防御で下がった分を含む）</small></div>';
    }
    return h + '</div>';
  }
  function draw() {
    $('siegeBody').innerHTML = head() + (tab === 'trade' ? trade() : tab === 'mod' ? mod() : sortie());
    note = '';
  }
  function act(a, v, el) {
    let r = true;
    if (a === 'tab') tab = v;
    else if (a === 'go') { close(); TK.game.start(S.battleOpt()); return; }
    else if (a === 'trade') { r = S.trade(v); if (typeof r !== 'string') note = TK.byId[v].name + ' を車庫に入れました。出撃の画面で乗る人を選べます。'; }
    else if (a === 'mod') { const [uid, key, n] = v.split(':'); r = S.upgrade(uid, key, +n); }
    else if (a === 'seat') {
      if (el.value) r = K.assign(v, el.value);
      else { const c = K.state().crew.find(c => c.uid === v); if (c) { c.tank = null; K.save(); } }
    }
    else if (a === 'menu') { close(); TK.game.toMenu(); return; }
    if (typeof r === 'string') note = r;
    draw();
  }
  function init() {
    const box = $('siege');
    box.addEventListener('click', e => { const b = e.target.closest('button[data-act]'); if (b && !b.disabled) act(b.dataset.act, b.dataset.v, b); });
    box.addEventListener('change', e => { const s = e.target.closest('select[data-act]'); if (s) act(s.dataset.act, s.dataset.v, s); });
  }
  function result(r) {
    const L = ['撃破 ' + r.kills + '両　／　第' + r.waves + '波まで', '勲章 +' + r.gain + '（持っている数 ' + r.medals + '）', '達人ゲージ ' + r.before + ' → ' + r.gauge];
    for (const c of r.crew) L.push(c.name + '　経験 +' + c.gain + (c.lv > c.lv0 ? '　★ Lv' + c.lv + ' に上がった' : '　Lv' + c.lv));
    return L.map(esc).join('<br>');
  }
  return { open, close, init, result, draw };
})();
