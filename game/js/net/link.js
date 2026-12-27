// 戦車戦 - 通信の口（つなぎ方を差し替えられるようにしておく）
//  どのつなぎ方も同じ形: link.id（自分の番号）、link.send(msg, to)（to を省くと全員へ）、link.on = msg => {}、link.close()
//  - 'tabs'  : 同じブラウザの別ウィンドウ・別タブ同士（BroadcastChannel）。外部サーバーは使わない
//  - 'local' : 同じページの中だけ（確認用。AIどうしの試走で、ホストとゲストを1ページに置く）
//  - 'peer'  : インターネット越しに端末どうしを直結（WebRTC。仲介は PeerJS の無料サーバー、lib/peerjs.min.js）
//              ホストの番号は部屋番号から決まるので、ゲストは部屋番号だけでホストを見つけられる。ゲストどうしはつながず、全部ホストを通す
//  つながり具合は link.onstatus = (state, text) => {} で知らせる（state: 'wait'・'open'・'error'）
//  本当の通信（WebSocket・WebRTC など）を足すときは、この形の口を1つ増やすだけでよい
window.TK = window.TK || {};
TK.net = TK.net || {};

// 直結の道を探すための設定。いまは無料の STUN だけ。TURN（中継）を足すときは { urls: 'turn:…', username, credential } をここへ
TK.net.STUN = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:global.stun.twilio.com:3478' }];
TK.net.ICE = TK.net.ICE || TK.net.STUN.slice();
TK.net.relayOnly = false;                         // true にすると中継（TURN）だけを通る（中継の確認用）
TK.net.LAG = 0;                                   // 確認用: 送るたびにこのミリ秒だけ遅らせる（遅い回線のまね）
// 中継（TURN）を足す。部屋の画面の設定から呼ぶ。urls はカンマか空白で区切って複数書ける
TK.net.setTurn = function (turn) {
  TK.net.ICE = TK.net.STUN.slice();
  TK.net.relayOnly = false;
  if (turn && turn.url) {
    TK.net.ICE.push({ urls: turn.url.split(/[\s,]+/).filter(Boolean), username: turn.user || undefined, credential: turn.pass || undefined });
    TK.net.relayOnly = !!turn.only;
  }
};
TK.net.SIGNAL = TK.net.SIGNAL || null;            // 自前の PeerServer を使うときは { host, port, path, secure }

TK.net.link = (function () {
  const newId = () => Math.random().toString(36).slice(2, 8);
  const hubs = {};                              // 'local' の部屋ごとの参加者

  function open(kind, room, id, host) {
    const me = { id: id || newId(), on: null, kind, room };
    const accept = m => { if (m && m.from !== me.id && (!m.to || m.to === me.id) && me.on) me.on(m); };
    if (kind === 'peer') openPeer(me, room, accept, !!host);
    else if (kind === 'local') {
      const hub = hubs[room] || (hubs[room] = new Set());
      hub.add(accept);
      // 同じページの中でも、相手には少し遅れて届く（本当の通信と同じく、送った直後には届かない）
      me.send = (msg, to) => { const m = JSON.parse(JSON.stringify(Object.assign({}, msg, { from: me.id, to }))); setTimeout(() => { for (const f of hub) f(m); }, 0); };
      me.close = () => hub.delete(accept);
    } else {
      const ch = new BroadcastChannel('tank-battle-' + room);
      ch.onmessage = e => accept(e.data);
      me.send = (msg, to) => ch.postMessage(Object.assign({}, msg, { from: me.id, to }));
      me.close = () => ch.close();
    }
    const raw = me.send;
    me.send = (msg, to) => TK.net.LAG ? setTimeout(() => raw(msg, to), TK.net.LAG) : raw(msg, to);
    return me;
  }
  // ---- WebRTC（PeerJS）
  //  直結できない回線（会社・学校のネットワーク、一部のモバイル回線）向けに、あとから中継（TURN）を足せるよう
  //  ICE と仲介サーバーの設定は外に出してある: TK.net.ICE に TURN を足す、TK.net.SIGNAL に自前の PeerServer を書く
  const PREFIX = 'tk-sensha-';
  const CONNECT_SEC = 15;
  function openPeer(me, room, accept, host) {
    const status = (state, text) => { if (me.onstatus) me.onstatus(state, text); };
    if (typeof Peer === 'undefined') { me.send = () => {}; me.close = () => {}; setTimeout(() => status('error', '通信の部品（lib/peerjs.min.js）を読み込めませんでした'), 0); return me; }
    const opts = Object.assign({ debug: 1, config: { iceServers: TK.net.ICE, iceTransportPolicy: TK.net.relayOnly ? 'relay' : 'all' } }, TK.net.SIGNAL || {});
    const peer = host ? new Peer(PREFIX + room, opts) : new Peer(opts);
    const conns = new Map();                                   // 相手の番号 → つながり（ゲストはホスト1つだけ）
    let closed = false, timer = 0;
    me.id = host ? PREFIX + room : 'g' + newId();              // 本当の番号はつながってから決まる。それまでの仮の番号
    const hook = c => {
      c.on('open', () => { clearTimeout(timer); conns.set(c.peer, c); status('open', host ? 'ゲストがつながりました' : 'ホストにつながりました'); });
      c.on('data', d => { let m = null; try { m = JSON.parse(d); } catch (e) {} if (m && typeof m === 'object') accept(Object.assign({}, m, { from: c.peer })); });
      c.on('close', () => { if (conns.get(c.peer) === c) conns.delete(c.peer); if (!closed) accept({ type: 'bye', from: c.peer }); });
      c.on('error', () => {});
    };
    peer.on('open', id => {
      me.id = id;
      if (host) { status('wait', '部屋を作りました。ゲストを待っています'); return; }
      status('wait', 'ホストを探しています…');
      hook(peer.connect(PREFIX + room, { reliable: true, serialization: 'binary' }));
      timer = setTimeout(() => { if (!conns.size) status('error', 'ホストにつながりませんでした。部屋番号を確かめてください。それでもだめなときは、回線（会社や学校のネットワーク、一部のモバイル回線）が直結を通していないかもしれません'); }, CONNECT_SEC * 1000);
    });
    if (host) peer.on('connection', hook);
    peer.on('error', e => {
      const msg = { 'unavailable-id': 'その部屋番号はいま使われています。別の番号にしてください', 'peer-unavailable': 'その部屋番号の部屋が見つかりません（ホストが部屋を作っているか確かめてください）',
        network: '仲介サーバーにつながりません。インターネットにつながっているか確かめてください', 'server-error': '仲介サーバーが応えません。少し待ってからやり直してください',
        'browser-incompatible': 'このブラウザは直結の通信に対応していません', 'socket-error': '仲介サーバーとの通信が切れました', 'socket-closed': '仲介サーバーとの通信が切れました' }[e.type];
      status('error', msg || ('通信のエラー: ' + e.type));
    });
    me.send = (msg, to) => {
      // 'json' の送り方は約16KBを超えると捨てられる（大きい戦いの写しは超えるおそれがある）。文字にして、分割して送る 'binary' に載せる
      const m = JSON.stringify(Object.assign({}, msg, { to }));
      for (const [id, c] of conns) if (c.open && (!to || to === id)) c.send(m);
    };
    me.close = () => { closed = true; clearTimeout(timer); setTimeout(() => peer.destroy(), 300); };   // 別れの知らせを送り切ってから閉じる
    return me;
  }

  return { open, newId };
})();
