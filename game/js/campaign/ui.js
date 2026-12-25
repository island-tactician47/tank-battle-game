// 戦車戦 - キャンペーンの画面（出撃・車庫と購入・仲間）と、戦いのあとの結果の表示
window.TK = window.TK || {};

TK.campaignUI = (function () {
  const D = TK.CAMPAIGN, K = TK.campaign, $ = id => document.getElementById(id);
  let tab = 'sortie', pick = 0, note = '';
  const yen = n => n.toLocaleString('ja-JP') + ' 円';
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function open(t) {
    K.state();                                         // 保存できない環境で読み直すと進みが消えるので、読むのは最初の1回だけ
    if (t) tab = t;
    pick = Math.min(K.state().cleared, D.STAGES.length - 1);
    $('menu').hidden = true; $('result').hidden = true; $('camp').hidden = false;
    draw();
  }
  function close() { $('camp').hidden = true; }

  // ---- 見出し: 階級・戦功・資金
  function head() {
    const s = K.state(), r = K.rank(), n = K.nextRank();
    const bar = n ? '<em><i style="width:' + Math.min(100, (s.merit - r.merit) / (n.merit - r.merit) * 100) + '%"></i></em><small>次の ' + n.name + ' まで 戦功 ' + (n.merit - s.merit) + '</small>' : '<small>最高の階級</small>';
    return '<div class="cHead"><div><b class="rank">' + r.name + '</b> 戦車長<div class="merit">' + bar + '</div></div>' +
      '<div class="money">' + yen(s.money) + '</div></div>' +
      '<div class="cTabs">' + [['sortie', '出撃'], ['garage', '車庫・購入'], ['crew', '仲間']].map(([k, l]) => '<button data-act="tab" data-v="' + k + '"' + (tab === k ? ' class="on"' : '') + '>' + l + '</button>').join('') + '</div>' +
      (note ? '<p class="cNote">' + esc(note) + '</p>' : '');
  }
  const tname = id => TK.byId[id].name;
  function stats(t) {
    return '貫徹 ' + t.pen + '・正面 ' + Math.round(t.armor[3]) + '・耐久 ' + t.hp + '・' + t.kmh + 'km/h・装填 ' + t.reload.toFixed(1) + '秒';
  }

  // ---- 出撃: ステージを選んで出る
  function sortie() {
    const s = K.state();
    let h = '<div class="cCols"><div class="cList">';
    D.STAGES.forEach((g, i) => {
      if (i > s.cleared + 2) return;                                     // 先の面は2つまで見せる
      const lock = !K.unlocked(i), done = i < s.cleared;
      h += '<button class="stg' + (i === pick ? ' on' : '') + (lock ? ' lock' : '') + '" data-act="stage" data-v="' + i + '"' + (lock ? ' disabled' : '') + '>' +
        '<span>' + (i + 1) + '. ' + g.name + (done ? ' ✓' : '') + '</span><small>' + TK.missions.KINDS[g.mission].name + '・' + TK.ERAS[g.era] + '・' + TK.STAGES[g.stage].name + (g.mission === 'yamato' ? '・大和と護衛の部隊長（1分ごと）' : (g.mission === 'dora' ? '・ドーラと護衛 ' : '・敵 ') + TK.missions.enemyCount(g.mission, i, g.foes.length) + '両') + '・報酬 ' + yen(g.reward) + '</small></button>';
    });
    const g = D.STAGES[pick], team = K.team();
    h += '</div><div class="cSide"><h3>' + (pick + 1) + '. ' + g.name + '</h3><p class="mGoal">任務: ' + TK.missions.KINDS[g.mission].name + '　' + TK.missions.KINDS[g.mission].goal + '</p>' +
      '<p class="dim">' + TK.ERAS[g.era] + '・' + TK.STAGES[g.stage].name + (g.mission === 'yamato' ? '・大和と護衛の部隊長（1分ごと）' : (g.mission === 'dora' ? '・ドーラと護衛 ' : '・敵 ') + TK.missions.enemyCount(g.mission, pick, g.foes.length) + '両') + '</p><p class="dim">報酬 ' + yen(g.reward) + '（1両撃破ごとに ' + yen(D.KILL_PAY(pick)) + '、階級で ' + Math.round(K.rank().bonus * 100) + '%増し）</p>' +
      '<h4>出撃する隊（' + (1 + team.length) + '両）</h4>' + seats(s) +
      '<button class="cGo" data-act="go">出撃</button></div></div>';
    return h;
  }

  // ---- 出撃する隊: 自分・アルファ・ブラボー・チャーリーの欄ごとに、車庫の戦車を選ぶ（ほかの人の戦車を選ぶと入れ替わる）
  function who(uid) { const h = K.holder(uid); return h === 'player' ? '自分' : h ? (K.state().crew.find(c => c.uid === h) || {}).name : ''; }
  function seats(s) {
    const row = (key, label, cur, sub) => {
      const opts = (key === 'player' ? '' : '<option value=""' + (cur ? '' : ' selected') + '>乗らない（留守番）</option>') +
        s.garage.filter(g => key === 'player' || !TK.byId[g.id].arty).map(g => { const w = who(g.uid); return '<option value="' + g.uid + '"' + (g.uid === cur ? ' selected' : '') + '>' + tname(g.id) + (w && g.uid !== cur ? '（' + esc(w) + 'と入れ替え）' : '') + '</option>'; }).join('');
      const t = cur && K.tankOf(cur) ? TK.byId[K.tankOf(cur).id] : null;
      return '<div class="seat"><div class="who"><b>' + label + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div><div class="pick"><select data-act="seat" data-v="' + key + '">' + opts + '</select>' +
        '<small>' + (t ? stats(t) : '出撃しません') + '</small></div></div>';
    };
    let h = '<div class="seats">' + row('player', '自分', s.player, K.rank().name);
    for (const m of D.CREW) {
      const c = s.crew.find(c => c.name === m.name);
      h += c ? row(c.uid, esc(c.name), c.tank, 'Lv' + K.level(c))
        : '<div class="seat lock"><div class="who"><b>' + m.name + '</b><small>未加入</small></div><div class="pick"><small>' + m.after + '面をクリアすると加わります</small></div></div>';
    }
    return h + '</div><p class="dim">戦車は「車庫・購入」で買えます。</p>';
  }

  // ---- 車庫・購入: 持っている戦車を見る・売る。全30両から買う
  function garage() {
    const s = K.state();
    let h = '<h4>車庫（' + s.garage.length + '両）</h4><div class="cGrid">';
    for (const g of s.garage) {
      const t = TK.byId[g.id], hold = K.holder(g.uid) || '';
      h += '<div class="card"><b>' + t.name + '</b><small>' + stats(t) + '</small><div class="cRow"><span class="rider">' + (hold ? '乗る人: ' + esc(who(g.uid)) : '空き（出撃画面で選べます）') + '</span>' +
        (hold === 'player' ? '' : D.PRICE[g.id] === undefined || t.proto ? '<span class="rider">限定車両（売れません）</span>' : '<button data-act="sell" data-v="' + g.uid + '">売る ' + yen(Math.round(D.PRICE[g.id] * D.SELL / 10) * 10) + '</button>') + '</div></div>';
    }
    h += '</div><h4>購入（国の縛りなし・安い順）</h4><div class="cGrid">';
    const list = TK.TANKS.filter(t => !t.proto).sort((a, b) => D.PRICE[a.id] - D.PRICE[b.id]);      // proto は史実モード全クリアの報酬だけ
    for (const t of list) {
      const p = D.PRICE[t.id], can = s.money >= p;
      h += '<div class="card' + (can ? '' : ' dimc') + '"><b>' + t.name + '</b><small>' + TK.NATIONS[t.nation] + '・' + TK.ERAS[t.era] + '</small><small>' + stats(t) + '</small>' +
        '<div class="cRow"><button data-act="buy" data-v="' + t.id + '"' + (can ? '' : ' disabled') + '>買う ' + yen(p) + '</button></div></div>';
    }
    return h + '</div>';
  }

  // ---- 仲間: 経験値と階位、雇う・別れる
  function crew() {
    const s = K.state();
    let h = '<p class="dim">仲間はステージをクリアすると加わります（自分を含めて4両まで）。乗る戦車は「出撃」の画面で選びます。</p><div class="cGrid">';
    for (const c of s.crew) {
      const lv = K.level(c), lo = lv <= 1 ? 0 : (lv - 1) * (lv - 1) * 60, hi = D.nextXp(lv), sk = D.skill(lv);
      const pct = hi === Infinity ? 100 : (c.xp - lo) / (hi - lo) * 100;
      h += '<div class="card"><b>' + esc(c.name) + '　Lv' + lv + '</b><div class="merit"><em><i style="width:' + pct + '%"></i></em><small>' + (hi === Infinity ? '最高の階位' : '次まで ' + (hi - c.xp)) + '</small></div>' +
        '<small>狙いのずれ ' + Math.round(sk.aim * 100) + '%・装填 ' + Math.round(sk.reload * 100) + '%・判断 ' + Math.round(sk.react * 100) + '%</small>' +
        '<small>戦車: ' + (c.tank ? tname(K.tankOf(c.tank).id) : 'なし') + '　出撃 ' + c.battles + '回・撃破 ' + c.kills + '両</small>' +
        (c.tank ? '' : '<small class="warn">戦車が選ばれていないので留守番です</small>') + '</div>';
    }
    for (const m of D.CREW) if (!s.crew.some(c => c.name === m.name)) h += '<div class="card dimc"><b>' + m.name + '</b><small>' + m.after + '面をクリアすると加わります</small></div>';
    return h + '</div>';
  }

  function draw() {
    const body = tab === 'garage' ? garage() : tab === 'crew' ? crew() : sortie();
    $('campBody').innerHTML = head() + body;
    note = '';
    const on = document.querySelector('#camp .stg.on'); if (on) on.scrollIntoView({ block: 'nearest' });
  }

  // 改造した戦車は、消えるものと戻る勲章を確かめてから売る
  function sell(uid) {
    const g = K.tankOf(uid), used = g ? TK.siege.spent(g) : 0;
    if (!used) return K.sell(uid);
    const back = TK.siege.refund(g), pay = Math.round(D.PRICE[g.id] * D.SELL / 10) * 10;
    TK.ask(tname(g.id) + ' は勲章で改造しています。売ると改造は消えます。使った勲章 ' + used + ' のうち、戻るのは半分の ' + back + ' です。売値は ' + yen(pay) + ' です。', '売る', () => {
      const r = K.sell(uid);
      note = typeof r === 'string' ? r : tname(g.id) + ' を売りました。勲章が ' + back + ' 戻りました（持っている数 ' + K.state().medals + '）。';
      draw();
    });
    return true;
  }

  function act(a, v, el) {
    let r = true;
    if (a === 'tab') tab = v;
    else if (a === 'stage') pick = +v;
    else if (a === 'go') { close(); TK.game.start(K.battleOpt(pick)); return; }
    else if (a === 'buy') { r = K.buy(v); if (typeof r !== 'string') note = tname(v) + ' を買いました。出撃画面で乗る人を選べます。'; }
    else if (a === 'sell') r = sell(v);
    else if (a === 'seat') {
      if (el.value) r = K.assign(v, el.value);
      else { const c = K.state().crew.find(c => c.uid === v); if (c) { c.tank = null; K.save(); } }
    }
    else if (a === 'reset') TK.ask('キャンペーンを最初からやり直しますか？ 資金・戦車・仲間はすべて消えます（ほかのモードもまた閉じます）', 'やり直す', () => { K.reset(); pick = 0; draw(); });
    else if (a === 'xfer') TK.transferUI.open(() => { pick = Math.min(K.state().cleared, D.STAGES.length - 1); draw(); });
    else if (a === 'menu') { close(); TK.game.toMenu(); return; }
    if (typeof r === 'string') note = r;
    draw();
  }
  function init() {
    const box = $('camp');
    box.addEventListener('click', e => { const b = e.target.closest('button[data-act]'); if (b && !b.disabled) act(b.dataset.act, b.dataset.v, b); });
    box.addEventListener('change', e => { const s = e.target.closest('select[data-act]'); if (s) act(s.dataset.act, s.dataset.v, s); });
  }

  // ---- 結果: 報酬・昇進・仲間の成長
  function result(r) {
    const L = ['基本報酬 ' + yen(r.base) + '　撃破 ' + r.kills + '両（うち自分 ' + r.myKills + '両）', '受け取り ' + yen(r.pay) + (r.bonus > 1 ? '（階級で ' + Math.round((r.bonus - 1) * 100) + '%増し）' : '')];
    if (r.promoted) L.push('★ ' + r.promoted + ' に昇進！');
    for (const n of r.joined || []) L.push('★ ' + n + ' が仲間に加わった（出撃画面で戦車を選べます）');
    for (const c of r.crew) L.push(c.name + '　経験 +' + c.gain + (c.lv > c.lv0 ? '　★ Lv' + c.lv + ' に上がった' : '　Lv' + c.lv) + (c.dead ? '（撃破された）' : ''));
    if (r.firstClear && r.allClear) L.push('★ 全ステージ制覇！');
    else if (r.firstClear) L.push('次のステージが開きました');
    const NAME = { team: 'チーム戦', solo: '単独戦', history: '史実モード', siege: '迎撃戦' };
    if (r.firstClear) for (const [m, n] of Object.entries(D.UNLOCK)) if (n === K.state().cleared) L.push('★ ' + NAME[m] + ' が遊べるようになった（メニューから）');
    return L.map(esc).join('<br>');
  }

  return { open, close, init, result, draw, seats };
})();
