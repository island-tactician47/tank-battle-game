// 戦車戦 - 通信プレイの部屋の画面（部屋を作る・入る、遊び方と顔ぶれを決める、出撃）
window.TK = window.TK || {};

TK.netUI = (function () {
  const N = TK.net.session, S = N.state, $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // 部屋主が選ぶモード。協力は、いつもの画面を開いて出撃するだけ。対戦はこの部屋の画面で決める
  const COOP = [['campaign', 'キャンペーン', () => TK.campaignUI], ['siege', '迎撃戦', () => ({ open: () => TK.siegeUI.open('sortie') })], ['front', '8人戦', () => ({ open: () => TK.siegeUI.open('front') })], ['history', '史実モード', () => TK.historyUI], ['sandbox', 'サンドボックス', () => TK.sandboxUI]];
  const VS = [['vs-team', 'チーム戦'], ['vs-royale', 'バトルロイヤル'], ['vs-zone', '8対8 陣取り'], ['vs-beacon', '8対8 ビーコン'], ['vs-core', '8対8 司令部'], ['vs-dm', '8対8 デスマッチ'], ['vs-train', '8対8 装甲列車']];
  const SIZES = { 'vs-team': [[1, '1対1'], [2, '2対2'], [3, '3対3'], [5, '5対5'], [8, '8対8']], 'vs-royale': [[4, '4両'], [6, '6両'], [8, '8両'], [12, '12両']] };
  let note = '', form = { name: localStorage.getItem('tk-net-name') || TK.i18n.tr('プレイヤー'), room: String(100000 + Math.floor(Math.random() * 900000)), kind: 'peer' };
  let turn = JSON.parse(localStorage.getItem('tk-net-turn') || '{}'), turnOpen = false;
  TK.net.setTurn(turn);
  const WAYS = [['peer', 'インターネット（端末どうしを直結）'], ['tabs', '同じパソコンのウィンドウ同士']];

  function init() {
    const box = document.createElement('div');
    box.id = 'net'; box.hidden = true;
    box.innerHTML = '<div class="campSheet"><button class="topBack" data-act="menu">メニューへ</button><h1>通信プレイ</h1><div id="netBody"></div><div class="cFoot"><button data-act="menu" id="netMenu">メニューへ</button><button onclick="TK.game.volume(true)">設定</button></div></div>';
    document.body.appendChild(box);
    box.addEventListener('click', click);
    box.addEventListener('change', change);
    box.addEventListener('input', e => { if (e.target.tagName === 'INPUT') change(e); });
    N.state.on.lobby = () => { if (!box.hidden) draw(); };
    N.state.on.closed = () => { TK.game.cancelNet(); note = 'ホストが部屋を閉じました'; if (!box.hidden) draw(); };
    N.state.on.start = go;
    N.state.on.status = () => { if (!box.hidden) draw(); };
    // 部屋主がほかの画面にいる間も、部屋があることと戻り道を出す
    const bar = document.createElement('button');
    bar.id = 'netBar'; bar.hidden = true; bar.onclick = () => { for (const id of ['sandbox']) $(id).hidden = true; open(); };
    document.body.appendChild(bar);
    setInterval(() => {
      sync();
      TK.siegeUI.refresh();
      bar.hidden = !(S.role && box.hidden && !document.body.classList.contains('playing'));
      const guests = S.players.slice(1), ready = S.role === 'host' && guests.length ? '・準備 ' + guests.filter(p => p.ready).length + '/' + guests.length : '';
      if (!bar.hidden) bar.textContent = '通信の部屋 ' + S.room + '（' + S.players.length + '人' + ready + '）― 部屋へ戻る';
    }, 300);
  }
  function open(why) {
    if (typeof why === 'string') note = why;
    TK.campaignUI.close();      // 「部屋へ戻る」の帯から抜けたときに、編成を選んでいる状態を残さない
    for (const id of ['menu', 'result', 'camp', 'hist', 'siege', 'sandbox']) $(id).hidden = true; $('net').hidden = false;
    sync();
    draw();
  }
  function close() { $('net').hidden = true; }
  // 部屋にいる間（ホストも参加者も）、各モードの「メニューへ」は部屋の画面に戻る
  const inRoom = () => !!S.role;
  const backLabel = id => { for (const b of document.querySelectorAll('#' + id + ' [data-act="menu"]')) b.textContent = inRoom() ? '部屋へ戻る' : 'メニューへ'; footBack(id); };
  // 一覧や車両選びを開いている間は、下の帯にも「戻る」を出す（画面の中の戻るボタンを押すのと同じ）
  function footBack(id) {
    const foot = document.querySelector('#' + id + ' .cFoot');
    if (!foot) return;
    const target = () => document.querySelector('#' + id + ' [data-act="teamBack"], #' + id + ' [data-act="back"], #' + id + ' .netTank.picking');
    let b = foot.querySelector('.footBack');
    if (!b) { b = document.createElement('button'); b.className = 'footBack'; b.textContent = '← 戻る'; b.onclick = () => { const t = target(); if (t) t.click(); }; foot.prepend(b); }
    b.hidden = !target();
  }

  const garage = () => Array.from(new Set(TK.campaign.state().garage.map(g => g.id)), id => TK.byId[id]).filter(Boolean);
  //  部屋主の戦車は、キャンペーン・迎撃戦の「自分の戦車」と同じもの（出撃はそちらを使うので、別に持つと部屋で選んだ車両にならない）
  let chosen = '';                                   // この画面で選んだ車両
  const playerId = () => (TK.campaign.tankOf(TK.campaign.state().player) || {}).id;
  const usePlayer = id => { if (playerId() !== id && best(id).uid) TK.campaign.assign('player', best(id).uid); };
  const myTank = () => {
    const l = garage(), has = id => l.some(x => x.id === id);
    if (S.role !== 'host' && has(chosen)) return chosen;
    return has(playerId()) ? playerId() : l[0].id;
  };
  // 戦車は絵の付いたカードから押して選ぶ（塗った迷彩も出す）
  let picking = false;
  // 車庫に同じ車種が何両もあれば、いちばん強化した1両を使う
  const levels = g => Object.values(TK.siege.totalMod(g) || {}).reduce((a, b) => a + b, 0);
  const best = id => TK.campaign.state().garage.filter(g => g.id === id).sort((a, b) => levels(b) - levels(a) || !!b.camo - !!a.camo)[0] || {};
  const camoOf = id => { const s = TK.campaign.state(), same = s.garage.filter(g => g.id === id && g.camo); return best(id).camo || (same.find(g => g.uid === s.player) || same[0] || {}).camo; };
  // 部屋へ知らせる自分の戦車（勲章の強化と迷彩も一緒に）
  // 防衛線・侵攻戦に連れて行く仲間
  const myAI = () => TK.campaign.team().map(c => { const g = TK.campaign.tankOf(c.tank); return { id: g.id, mod: TK.siege.totalMod(g) || null, camo: g.camo || null, level: TK.campaign.level(c) }; });
  const loadout = id => ({ tank: id, mod: TK.siege.totalMod(best(id)) || null, camo: camoOf(id) || null, ai: myAI(), info: myInfo() });
  // 部屋の画面で見せる、自分の進み具合
  const myInfo = () => { const s = TK.campaign.state(); return { c: s.cleared, g: s.gauge, f: s.fronts || {}, b: s.stats.battles, w: s.stats.wins, k: s.stats.kills, n: s.garage.length }; };
  let seen = '';                                                   // 詳細を開いている参加者
  function detail(p) {
    const i = p.info, f = i && i.f || {}, n = v => Math.floor(Number(v)) || 0;
    if (!i) return '<div class="netInfo dim">進み具合はまだ届いていません</div>';
    return '<div class="netInfo">シナリオ ' + n(i.c) + '／' + TK.CAMPAIGN.STAGES.length + '面クリア　車両 ' + n(i.n) + '両<br>戦闘 ' + n(i.b) + '回・勝ち ' + n(i.w) + '回・撃破 ' + n(i.k) + '両<br>達人ゲージ　迎撃戦 ' + n(i.g) + '・防衛線 ' + n(f.hold) + '・侵攻戦 ' + n(f.assault) + '・8対8 ' + n(f.zone) + '</div>';
  }
  let sent = '';
  // 部屋にいる間の車庫の変化（売った・強化した・塗った）を知らせる。店にいる間に出撃されても古いままにならない
  function sync() {
    if (!S.role || S.inGame || !S.players.some(p => p.peer === S.me)) { sent = ''; return; }
    const want = S.role === 'guest' ? S.mine.tank : playerId(), mine = loadout(garage().some(t => t.id === want) ? want : myTank()), key = JSON.stringify(mine);
    if (key !== sent) { sent = key; N.pick(mine); }
  }
  const pic = (id, camo) => TK.camo.img(id, '', camo) || '<div class="noImg">画像なし</div>';
  const tankButton = id => '<button class="netTank' + (picking ? ' picking' : '') + '" data-act="tankOpen">' + pic(id, camoOf(id)) + '<b>' + esc(TK.byId[id].name) + '</b><small>' + (picking ? '閉じる' : '戦車を変える') + '</small></button>';
  function tankCards(cur) {
    if (!picking) return '';
    const U = TK.teamUI, key = U.sortKey(), rows = U.arrange(garage().map(t => best(t.id)));
    // 編成のカードと同じく、性能と強化の段数をすべて出す
    const note = id => '<small>' + TK.siegeUI.parts.tunedStats(best(id)) + '</small><span>' + TK.siegeUI.parts.levels(best(id)) + '</span>';
    const card = g => { const t = TK.byId[g.id]; return '<div class="sCard' + (t.id === cur ? ' on' : '') + '"><button class="sPick" data-act="tankPick" data-v="' + t.id + '">' + pic(t.id, camoOf(t.id)) + '<b>' + esc(t.name) + '</b>' + note(t.id) + '</button></div>'; };
    return U.sortChips('tankSort') + rows.map(([label, list]) => '<div class="sRow">' + (label ? '<em>' + label + '</em>' : '') + '<div class="sCards netTanks">' + list.map(card).join('') + '</div></div>').join('');
  }
  function chips(act, items, cur, can) {
    return '<div class="netChips">' + items.map(([v, l]) => '<button data-act="' + act + '" data-v="' + v + '"' + (String(v) === String(cur) ? ' class="on"' : '') + (can ? '' : ' disabled') + '>' + l + '</button>').join('') + '</div>';
  }

  function draw() {
    const b = $('netBody');
    if (TK.stock) TK.stock.loadImages(() => { if (!$('net').hidden) draw(); });   // 絵は読めてから描き直す（読めた後は呼ばれない）
    for (const e of document.querySelectorAll('#net [data-act="menu"]')) e.textContent = S.role ? '部屋を出てメニューへ' : 'メニューへ';
    setTimeout(() => footBack('net'), 0);      // 中身を描いた後に
    if (!S.role) {
      b.innerHTML = '<h4>つなぎ方</h4>' + chips('way', WAYS, form.kind, true) +
        (form.kind === 'peer' ? '<p class="dim">ホストが部屋を作り、部屋番号を友達に伝えて入ってもらいます。ホストの端末が戦いを計算します。会社や学校のネットワークなど、回線によってはつながらないことがあります。</p>'
          : '<p class="dim">同じパソコンで開いた2つのウィンドウを並べて遊びます（確認用）。タブを切り替えると隠れた方が止まるので、ウィンドウは並べてください。</p>') +
        '<div class="netForm"><label>名前 <input data-act="name" maxlength="12" value="' + esc(form.name) + '"></label><label>部屋番号 <input data-act="room" maxlength="8" value="' + esc(form.room) + '"></label></div>' +
        tankButton(myTank()) + tankCards(myTank()) +
        (note ? '<p class="cNote">' + esc(note) + '</p>' : '') +
        (form.kind === 'peer' ? turnBox() : '') +
        '<div class="cRow"><button class="cGo" data-act="host">部屋を作る</button><button class="cGo netJoin" data-act="join">部屋に入る</button></div>';
      return;
    }
    const host = S.role === 'host', st = S.setup;
    let h = '<div class="cHead"><div><b class="rank">部屋 ' + esc(S.room) + '</b>　' + (host ? 'あなたがホスト' : 'ゲスト') + '</div></div>';
    if (note) h += '<p class="cNote">' + esc(note) + '</p>';
    if (S.status && S.status.text) h += '<p class="' + (S.status.state === 'error' ? 'cNote' : 'dim') + '">' + esc(S.status.text) + '</p>';
    if (!st) { b.innerHTML = h + (S.busy ? '' : '<p class="dim">部屋を探しています…（同じ部屋番号でホストが部屋を作っているか確かめてください）</p>') + '<div class="cRow"><button data-act="leave">部屋を出る</button></div>'; return; }
    const vs = !!st.kind;
    // お店は部屋の全員が使える（自分の資金と勲章で、自分の車庫に買う）
    h += '<h4>お店（買った戦車は、下の「戦車を変える」で選べる）</h4><div class="netChips"><button data-act="shop">現金の店</button><button data-act="medals">勲章ショップ</button><button data-act="garage">車庫・改造</button><button data-act="formation">編成</button></div><p class="dim">「編成」で選んだ仲間の車両は、8人戦の協力で自分の隊として出撃します。</p>';
    if (host) {
      h += '<h4>みんなで遊ぶ（押すといつもの画面が開く。そこで出撃すると全員で始まる）</h4><div class="netChips">' + COOP.map(([m, l]) => {
        const need = TK.CAMPAIGN.UNLOCK[m === 'front' ? 'siege' : m], short = m === 'front' && TK.campaign.eightOwned() < 8;
        const locked = m !== 'campaign' && (TK.campaign.state().cleared < need || short);
        return '<button data-act="open" data-v="' + m + '"' + (locked ? ' disabled' : '') + '>' + (locked ? '🔒 ' + l + '（' + need + '面クリア' + (m === 'front' ? '・車両8両' : '') + '）' : l) + '</button>';
      }).join('') + '</div>';
      h += chips('fill', [[1, 'AIの仲間も出撃する'], [0, '人だけで戦う']], st.fill ? 1 : 0, true);
      h += '<p class="dim">ゲストはあなたの隊の仲間の席に座ります。勝ち負けはいつもと同じで、報酬と記録は全員がそれぞれ受け取ります（まだ開いていない面も、勝てばクリアになります）。同じパソコンのウィンドウ同士のときは、保存が共通なので部屋主の分だけです。</p>';
      h += '<h4>対戦する</h4>' + chips('kind', VS, st.kind, true);
    } else h += '<p class="dim">' + (vs ? '部屋主が対戦（' + (VS.find(x => x[0] === st.kind) || ['', ''])[1] + '・勲章強化' + (st.mods ? 'あり' : 'なし') + '）を選んでいます。' : '部屋主がモードを選んで出撃すると、自動で始まります。戦車はここで選んでおいてください。') + '</p>';
    if (vs && host) {
      if (SIZES[st.kind]) {
        h += '<h4>ステージ</h4>' + chips('stage', Object.entries(TK.STAGES).filter(([, v]) => !v.hidden).map(([k, v]) => [k, v.name]), st.stage, host);
        h += '<h4>' + (st.kind === 'vs-team' ? '1チームの数' : '全部の数') + '</h4>' + chips('size', SIZES[st.kind], st.size, host);
      } else h += '<p class="dim">部屋主と同じ色の人が同じチームです。足りない枠は、両チーム同じ顔ぶれの AI が埋めます。戦場はおまかせです。</p>';
      h += '<h4>勲章強化</h4>' + chips('mods', [[0, 'なし'], [1, 'あり（自分の車庫の強化を使う）']], st.mods ? 1 : 0, host);
      h += '<h4>AIの強さ</h4>' + chips('diff', [['easy', 'やさしい'], ['normal', 'ふつう'], ['hard', 'むずかしい']], st.difficulty, host);
      if (SIZES[st.kind]) h += '<p class="dim">「' + (st.fill ? 'AIの仲間も出撃する' : '人だけで戦う') + '」の設定は、対戦では人の足りない枠を AI 戦車で埋めるかどうかになります。</p>';
    }
    if (!host && !vs && st.picked) { const c = COOP.find(x => x[0] === st.picked); if (c) h += '<p class="cNote">部屋主は「' + c[1] + '」を選んでいます。</p>'; }
    h += '<h4>参加者（' + S.players.length + '／' + N.MAX_PLAYERS + '人）</h4><ul class="team netPlayers">';
    for (const p of S.players) {
      const mine = p.peer === S.me, t = TK.byId[p.tank];
      h += '<li><button data-act="seen" data-v="' + esc(p.peer) + '">' + esc(p.name) + (seen === p.peer ? ' ▲' : ' ▼') + '</button>' + (p === S.players[0] ? '（ホスト）' : '') + (mine ? '（あなた）' : '') + (p === S.players[0] ? '' : p.ready ? '　<b class="netReady">✔準備完了</b>' : '　<span class="dim">準備中</span>') + '　' +
        (mine ? tankButton(p.tank) : '<span class="netPic">' + pic(p.tank, p.camo) + '</span>' + esc(t ? t.name : p.tank)) +
        (st.kind && st.kind !== 'vs-royale' ? '　' + ((host || mine) ? '<button data-act="team" data-peer="' + p.peer + '" class="' + (p.team ? 'netRed' : 'netBlue') + '">' + (p.team ? '赤チーム' : '青チーム') + '</button>' : (p.team ? '赤チーム' : '青チーム')) : '') + (seen === p.peer ? detail(p) : '') + '</li>';
    }
    const me = S.players.find(p => p.peer === S.me);
    h += '</ul>' + (me ? tankCards(me.tank) : '') + '<div class="cRow">' + (host ? (vs ? '<button class="cGo" data-act="start">対戦に出撃</button>' : '') : '<button class="cGo" data-act="ready">' + (me && me.ready ? '準備完了を取り消す' : '出撃準備完了') + '</button><span class="dim">' + (me && me.ready ? '部屋主の出撃を待っています' : '全員が押すと、部屋主が出撃できます') + '</span>') + '<button data-act="leave">部屋を出る</button></div>';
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
    const el = e.target.closest('[data-act]'); if (!el || el.tagName === 'INPUT') return;
    const act = el.dataset.act, v = el.dataset.v;
    note = '';
    if (act === 'seen') { seen = seen === v ? '' : v; draw(); return; }
    if (act === 'open') { N.setSetup({ kind: '', picked: v }); close(); COOP.find(c => c[0] === v)[2]().open(); return; }
    if (['shop', 'medals', 'garage', 'formation'].includes(act) && S.role === 'guest') N.pick({ ready: false });      // 店にいる間に出撃されないように
    if (act === 'ready') { const p = S.players.find(x => x.peer === S.me); if (p) N.pick({ ready: !p.ready }); }
    if (act === 'shop') { close(); TK.campaignUI.open('shop', open); return; }
    if (act === 'medals') { close(); TK.campaignUI.open('medal', open); return; }
    if (act === 'garage') { close(); TK.campaignUI.open('garage'); return; }
    if (act === 'formation') {
      // 編成の「自分」と部屋の戦車をそろえてから開き、戻ったときに変わっていれば部屋へ知らせる
      const mine = S.players.find(p => p.peer === S.me);
      if (mine) usePlayer(mine.tank);
      const was = playerId();
      close();
      TK.campaignUI.open('team', () => { const id = playerId(); if (id && id !== was && S.role) { TK.game.sel.tank = chosen = id; N.pick(loadout(id)); } open(); });
      return;
    }
    if (act === 'menu') {
      const out = () => { TK.game.cancelNet(); N.leave(); close(); TK.game.toMenu(true); };
      if (S.role && el.classList.contains('topBack')) TK.ask('部屋を出ますか？', '出る', out); else out();
      return;
    }
    if (act === 'host' || act === 'join') {
      const me = Object.assign({ name: form.name.trim() || TK.i18n.tr('プレイヤー') }, loadout(myTank()));
      // 既定の名前は覚えない（言語を変えたら、その言語の既定になる）
      if (me.name === TK.i18n.tr('プレイヤー')) localStorage.removeItem('tk-net-name'); else localStorage.setItem('tk-net-name', me.name);
      if (!form.room.trim()) { note = '部屋番号を入れてください'; draw(); return; }
      if (act === 'host' && chosen) { usePlayer(chosen); Object.assign(me, loadout(myTank())); }
      (act === 'host' ? N.host : N.join)(form.room.trim(), me, form.kind);
    }
    if (act === 'leave') { TK.game.cancelNet(); N.leave(); }
    if (act === 'tankOpen') picking = !picking;
    if (act === 'tankSort') TK.teamUI.setSort(v);
    if (act === 'tankPick') { TK.game.sel.tank = chosen = v; picking = false; if (S.role === 'host') usePlayer(v); if (S.role) N.pick(loadout(v)); }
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
    if (act === 'kind' && v === S.setup.kind) N.setSetup({ kind: '' });      // もう一度押すと選ぶのをやめる
    else if (act === 'kind') N.setSetup({ kind: v, size: SIZES[v] ? (SIZES[v].some(s => s[0] === S.setup.size) ? S.setup.size : SIZES[v][2 % SIZES[v].length][0]) : S.setup.size });
    if (act === 'stage') N.setSetup({ stage: v });
    if (act === 'size') N.setSetup({ size: +v });
    if (act === 'diff') N.setSetup({ difficulty: v });
    if (act === 'fill') N.setSetup({ fill: v === '1' });
    if (act === 'mods') N.setSetup({ mods: v === '1' });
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
  }
  // 出撃: 配られた設定に「自分が誰か」を足して、いつもの戦いの画面で始める
  function go(opt) {
    const o = JSON.parse(JSON.stringify(opt));
    o.net = Object.assign({}, o.net, { me: S.me, host: S.host, role: S.role });
    if (S.role !== 'host' && o.coop) o.bots = true;   // 隊長車は部屋主のもの（報酬と記録は全員がそれぞれの端末で受け取る）
    if (S.role !== 'host' && S.link && S.link.kind === 'tabs') o.net.reward = false;   // 同じパソコンの窓同士は保存が共通なので、部屋主の分だけ（古い内容で上書きしない）
    close(); note = '';
    TK.game.keep(); N.endGame();  // 前の戦いの結果画面からそのまま次へ進むときのため
    TK.game.start(o);
  }
  return { init, open, close, inRoom, backLabel, tank: () => S.role ? S.role !== 'host' && S.mine && S.mine.tank || myTank() : null };
})();
