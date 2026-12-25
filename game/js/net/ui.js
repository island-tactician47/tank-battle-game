// 戦車戦 - 通信プレイの部屋の画面（部屋を作る・入る、遊び方と顔ぶれを決める、出撃）
window.TK = window.TK || {};

TK.netUI = (function () {
  const N = TK.net.session, S = N.state, $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const MODES = [['vs-team', '対戦 チーム戦'], ['vs-royale', '対戦 バトルロイヤル'], ['coop-siege', '協力 迎撃戦'], ['coop-campaign', '協力 キャンペーン']];
  const SIZES = { 'vs-team': [[1, '1対1'], [2, '2対2'], [3, '3対3'], [5, '5対5'], [8, '8対8']], 'vs-royale': [[4, '4両'], [6, '6両'], [8, '8両'], [12, '12両']] };
  let note = '', form = { name: localStorage.getItem('tk-net-name') || 'プレイヤー', room: String(100000 + Math.floor(Math.random() * 900000)), kind: 'peer' };
  let turn = JSON.parse(localStorage.getItem('tk-net-turn') || '{}'), turnOpen = false;
  TK.net.setTurn(turn);
  const WAYS = [['peer', 'インターネット（端末どうしを直結）'], ['tabs', '同じパソコンのウィンドウ同士']];
  TK.CAMPAIGN.UNLOCK.net = TK.CAMPAIGN.UNLOCK.team;                     // 自由戦と同じだけクリアすると開く

  function init() {
    const box = document.createElement('div');
    box.id = 'net'; box.hidden = true;
    box.innerHTML = '<div class="campSheet"><h1>通信プレイ（試作）</h1><div id="netBody"></div><div class="cFoot"><button data-act="menu">メニューへ</button></div></div>';
    document.body.appendChild(box);
    box.addEventListener('click', click);
    box.addEventListener('change', change);
    box.addEventListener('input', e => { if (e.target.tagName === 'INPUT') change(e); });
    N.state.on.lobby = () => { if (!box.hidden) draw(); };
    N.state.on.closed = () => { note = 'ホストが部屋を閉じました'; if (!box.hidden) draw(); };
    N.state.on.start = go;
    N.state.on.status = () => { if (!box.hidden) draw(); };
  }
  function open() { for (const id of ['menu', 'result', 'camp', 'hist', 'siege']) $(id).hidden = true; $('net').hidden = false; draw(); }
  function close() { $('net').hidden = true; }

  const garage = () => Array.from(new Set(TK.campaign.state().garage.map(g => g.id)), id => TK.byId[id]).filter(Boolean);
  const myTank = () => { const l = garage(), t = TK.game.sel.tank; return l.some(x => x.id === t) ? t : l[0].id; };
  const tankSelect = (cur, act) => '<select data-act="' + act + '">' + garage().map(t => '<option value="' + t.id + '"' + (t.id === cur ? ' selected' : '') + '>' + esc(t.name) + '</option>').join('') + '</select>';
  function chips(act, items, cur, can) {
    return '<div class="netChips">' + items.map(([v, l]) => '<button data-act="' + act + '" data-v="' + v + '"' + (String(v) === String(cur) ? ' class="on"' : '') + (can ? '' : ' disabled') + '>' + l + '</button>').join('') + '</div>';
  }

  function draw() {
    const b = $('netBody');
    if (!S.role) {
      b.innerHTML = '<h4>つなぎ方</h4>' + chips('way', WAYS, form.kind, true) +
        (form.kind === 'peer' ? '<p class="dim">ホストが部屋を作り、部屋番号を友達に伝えて入ってもらいます。ホストの端末が戦いを計算します。会社や学校のネットワークなど、回線によってはつながらないことがあります。</p>'
          : '<p class="dim">同じパソコンで開いた2つのウィンドウを並べて遊びます（確認用）。タブを切り替えると隠れた方が止まるので、ウィンドウは並べてください。</p>') +
        '<div class="netForm"><label>名前 <input data-act="name" maxlength="12" value="' + esc(form.name) + '"></label><label>部屋番号 <input data-act="room" maxlength="8" value="' + esc(form.room) + '"></label><label>戦車 ' + tankSelect(myTank(), 'tank0') + '</label></div>' +
        (note ? '<p class="cNote">' + esc(note) + '</p>' : '') +
        (form.kind === 'peer' ? turnBox() : '') +
        '<div class="cRow"><button class="cGo" data-act="host">部屋を作る</button><button class="cGo netJoin" data-act="join">部屋に入る</button></div>';
      return;
    }
    const host = S.role === 'host', st = S.setup;
    let h = '<div class="cHead"><div><b class="rank">部屋 ' + esc(S.room) + '</b>　' + (host ? 'あなたがホスト' : 'ゲスト') + '</div></div>';
    if (note) h += '<p class="cNote">' + esc(note) + '</p>';
    if (S.status && S.status.text) h += '<p class="' + (S.status.state === 'error' ? 'cNote' : 'dim') + '">' + esc(S.status.text) + '</p>';
    if (!st) { b.innerHTML = h + '<p class="dim">部屋を探しています…（同じ部屋番号でホストが部屋を作っているか確かめてください）</p><div class="cRow"><button data-act="leave">部屋を出る</button></div>'; return; }
    h += '<h4>遊び方</h4>' + chips('kind', MODES, st.kind, host);
    const vs = st.kind.startsWith('vs');
    if (vs) {
      h += '<h4>ステージ</h4>' + chips('stage', Object.entries(TK.STAGES).filter(([, v]) => !v.hidden).map(([k, v]) => [k, v.name]), st.stage, host);
      h += '<h4>' + (st.kind === 'vs-team' ? '1チームの数' : '全部の数') + '</h4>' + chips('size', SIZES[st.kind], st.size, host);
      h += '<h4>AIの強さ</h4>' + chips('diff', [['easy', 'やさしい'], ['normal', 'ふつう'], ['hard', 'むずかしい']], st.difficulty, host);
    } else if (st.kind === 'coop-campaign') {
      const K = TK.campaign, D = TK.CAMPAIGN;
      h += '<h4>面（ホストのキャンペーンの進み具合）</h4>' + (host ? '<select data-act="cstage">' + D.STAGES.map((s, i) => K.unlocked(i) ? '<option value="' + i + '"' + (i === st.cstage ? ' selected' : '') + '>' + (i + 1) + '. ' + esc(s.name) + (TK.modes.coop.unsupported(i) ? '（未対応）' : '') + '</option>' : '').join('') + '</select>' : '<p>' + (st.cstage + 1) + '. ' + esc(D.STAGES[st.cstage].name) + '</p>');
    } else h += '<p class="dim">ホストの迎撃戦の達人ゲージで敵が決まります。</p>';
    h += '<h4>AIで埋める</h4>' + chips('fill', [[1, (vs ? '人の足りない枠をAI戦車で埋める' : 'ホストの仲間（AI）も出撃する')], [0, '人だけで戦う']], st.fill ? 1 : 0, host);
    if (!vs) h += '<p class="dim">ゲストはホストの隊の仲間の席に座ります。隊長車（ホスト）がやられると撤退です。報酬と記録はホストの分だけです。</p>';
    h += '<h4>参加者（' + S.players.length + '／' + N.MAX_PLAYERS + '人）</h4><ul class="team netPlayers">';
    for (const p of S.players) {
      const mine = p.peer === S.me, t = TK.byId[p.tank];
      h += '<li><b>' + esc(p.name) + '</b>' + (p === S.players[0] ? '（ホスト）' : '') + (mine ? '（あなた）' : '') + '　' +
        (mine ? tankSelect(p.tank, 'tank') : esc(t ? t.name : p.tank)) +
        (st.kind === 'vs-team' ? '　' + ((host || mine) ? '<button data-act="team" data-peer="' + p.peer + '" class="' + (p.team ? 'netRed' : 'netBlue') + '">' + (p.team ? '赤チーム' : '青チーム') + '</button>' : (p.team ? '赤チーム' : '青チーム')) : '') + '</li>';
    }
    h += '</ul><div class="cRow">' + (host ? '<button class="cGo" data-act="start">出撃</button>' : '<span class="dim">ホストが出撃を押すのを待っています</span>') + '<button data-act="leave">部屋を出る</button></div>';
    b.innerHTML = h;
  }

  // 中継（TURN）の設定。直結できない回線でも、中継サーバーを通してつなぐ。設定はこの端末だけに保存する
  function turnBox() {
    const on = !!turn.url;
    if (!turnOpen) return '<p class="dim netTurnLine">中継サーバー（TURN）: ' + (on ? '使う（' + esc(turn.url.split(/[\s,]+/)[0]) + '）' : '使わない') + '　<button data-act="turnOpen">設定</button></p>';
    return '<div class="card netTurn"><b>中継サーバー（TURN）の設定</b><small>会社や学校のネットワークなど、直結できない回線でつなぐための設定です。使うときは全員が同じ中継サーバーを入れると確実です。空にすると使いません。</small>' +
      '<label>URL <input data-act="turnUrl" placeholder="turn:example.com:3478" value="' + esc(turn.url || '') + '"></label>' +
      '<label>ユーザー名 <input data-act="turnUser" autocomplete="off" value="' + esc(turn.user || '') + '"></label>' +
      '<label>パスワード <input data-act="turnPass" type="password" autocomplete="off" value="' + esc(turn.pass || '') + '"></label>' +
      '<label class="netCheck"><input type="checkbox" data-act="turnOnly"' + (turn.only ? ' checked' : '') + '> 中継だけを使う（中継がつながるかの確認用）</label>' +
      '<div class="cRow"><button data-act="turnSave">保存</button><button data-act="turnClear">使わない</button></div></div>';
  }
  function click(e) {
    const el = e.target.closest('[data-act]'); if (!el || el.tagName === 'SELECT' || el.tagName === 'INPUT') return;
    const act = el.dataset.act, v = el.dataset.v;
    note = '';
    if (act === 'menu') { N.leave(); close(); TK.game.toMenu(true); return; }
    if (act === 'host' || act === 'join') {
      const me = { name: form.name.trim() || 'プレイヤー', tank: myTank() };
      localStorage.setItem('tk-net-name', me.name);
      if (!form.room.trim()) { note = '部屋番号を入れてください'; draw(); return; }
      (act === 'host' ? N.host : N.join)(form.room.trim(), me, form.kind);
    }
    if (act === 'leave') N.leave();
    if (act === 'way') form.kind = v;
    if (act === 'turnOpen') turnOpen = true;
    if (act === 'turnSave' || act === 'turnClear') {
      if (act === 'turnClear') turn = {};
      else turn = { url: (turn.url || '').trim(), user: (turn.user || '').trim(), pass: turn.pass || '', only: !!turn.only };
      if (turn.url && !/^turns?:/.test(turn.url)) { note = 'URL は turn: か turns: で始めてください'; draw(); return; }
      localStorage.setItem('tk-net-turn', JSON.stringify(turn)); TK.net.setTurn(turn); turnOpen = false;
      note = turn.url ? '中継サーバーを使う設定にしました' : '中継サーバーは使いません';
      draw(); return;
    }
    if (act === 'kind') N.setSetup({ kind: v, size: SIZES[v] ? (SIZES[v].some(s => s[0] === S.setup.size) ? S.setup.size : SIZES[v][2 % SIZES[v].length][0]) : S.setup.size });
    if (act === 'stage') N.setSetup({ stage: v });
    if (act === 'size') N.setSetup({ size: +v });
    if (act === 'diff') N.setSetup({ difficulty: v });
    if (act === 'fill') N.setSetup({ fill: v === '1' });
    if (act === 'team') { const p = S.players.find(x => x.peer === el.dataset.peer); if (p) (S.role === 'host' ? N.setTeam(p.peer, p.team ? 0 : 1) : N.pick({ team: p.team ? 0 : 1 })); }
    if (act === 'start') { const why = N.start(); if (why) note = why; }
    draw();
  }
  function change(e) {
    const el = e.target, act = el.dataset.act;
    if (act === 'name') form.name = el.value;
    if (act === 'turnUrl') turn.url = el.value;
    if (act === 'turnUser') turn.user = el.value;
    if (act === 'turnPass') turn.pass = el.value;
    if (act === 'turnOnly') turn.only = el.checked;
    if (act === 'room') form.room = el.value;
    if (act === 'tank0') TK.game.sel.tank = el.value;
    if (act === 'tank') { TK.game.sel.tank = el.value; N.pick({ tank: el.value }); }
    if (act === 'cstage') N.setSetup({ cstage: +el.value });
  }
  // 出撃: 配られた設定に「自分が誰か」を足して、いつもの戦いの画面で始める
  function go(opt) {
    const o = JSON.parse(JSON.stringify(opt));
    o.net = Object.assign({}, o.net, { me: S.me, host: S.host, role: S.role });
    if (S.role !== 'host') { o.net.reward = false; if (o.coop) o.bots = true; }   // ゲストは記録を変えない。隊長車はホストのもの
    close();
    TK.game.start(o);
  }
  return { init, open, close };
})();
