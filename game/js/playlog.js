// 戦車戦 - 動きの記録（AI のお手本用）。8対8の4モードだけ。最初はオフで、戦歴の画面でオンにする
//  端末の中（IndexedDB）にためて、書き出しボタンでまとめてファイルにする。どこへも送らない。名前・部屋の番号は入れない
//  通信プレイは、部屋主でもメンバーでも全車両の分が残る（位置などはホストから届く）
window.TK = window.TK || {};

TK.playlog = (function () {
  const KEY = 'tk-playlog-on', MAX = 200, EVERY = 0.5, SAVE = 30;      // 戦い MAX 件まで。EVERY 秒ごとに1コマ
  let cur = null, dbp = null, failed = false;
  const on = () => { try { return localStorage.getItem(KEY) === '1'; } catch (e) { return false; } };
  const r = Math.round, a100 = v => r((v || 0) * 100);

  // 保存できない端末では、記録をやめるだけ（ゲームは止めない）
  const db = () => dbp || (dbp = new Promise((ok, ng) => {
    const q = indexedDB.open('tk-playlog', 1);
    q.onupgradeneeded = () => q.result.createObjectStore('m', { keyPath: 'id' });
    q.onsuccess = () => ok(q.result); q.onerror = () => ng(q.error);
  }));
  const run = (mode, fn) => db().then(d => new Promise((ok, ng) => {
    const t = d.transaction('m', mode), out = fn(t.objectStore('m'));
    t.oncomplete = () => ok(out && out.result); t.onerror = t.onabort = () => ng(t.error);
  }));
  function save() {
    if (!cur || !cur.rec.frames.length) return;
    const rec = cur.rec;
    try {
      run('readwrite', s => {
        s.put(rec);
        const q = s.getAllKeys(); q.onsuccess = () => { for (const k of q.result.slice(0, Math.max(0, q.result.length - MAX))) s.delete(k); };      // 古いものから消す
      }).catch(() => { failed = true; });
    } catch (e) { failed = true; }
  }

  function begin(B, opt) {
    cur = null; failed = false;      // 一度失敗しても、次の戦いではもう一度試す
    try {
      const M = B.mission;
      if (!on() || !B.versus || !M || !M.kind || opt && opt.vsf) return;      // 通信の対戦は記録しない
      if (opt && opt.net && opt.net.role === 'guest' && opt.net.reward === false) return;      // 同じパソコンの窓同士は保存が共通なので、部屋主の分だけ
      const f = opt && opt.front, net = opt && opt.net;
      cur = { B, t: 0, next: 0, saveAt: SAVE, seen: new Map(), rec: {
        id: Date.now() + '-' + r(Math.random() * 1e6), v: 1, mode: M.kind, map: f && f.map || null, persona: f && f.lineup && f.lineup.persona || null,
        role: net ? net.role : 'solo', half: TK.world.HALF, wide: TK.world.WIDE, done: false, result: null,
        cols: 'nid,x,z,heading*100,turret*100,hp,flags(1=撃破 2=人 4=自分),撃った数,撃破数',
        tanks: {}, frames: [] } };
    } catch (e) { cur = null; }
  }
  function tick(dt) {
    if (!cur || failed) return;
    if (cur.B.state !== 'fight') { if (cur.B.state === 'win' || cur.B.state === 'lose') end(cur.B.state); return; }      // 決着したらすぐ結果を残す
    try {
      const B = cur.B, M = B.mission;
      for (const t of B.tanks) {                               // 撃った数は、砲の反動が増えた回数で数える（通信のメンバー側にも届く値。復活や弾の切り替えでは増えない）
        let s = cur.seen.get(t.nid);
        if (!s) { cur.seen.set(t.nid, s = { recoil: t.recoil || 0, shots: 0 }); cur.rec.tanks[t.nid] = { id: t.spec.id, team: t.team, hq: t.core !== undefined }; }
        if ((t.recoil || 0) > s.recoil + 0.05) s.shots++;
        s.recoil = t.recoil || 0;
      }
      cur.t += dt;
      if (cur.t < cur.next) return;
      cur.next = cur.t + EVERY;
      const frame = { t: r(cur.t * 10) / 10, v: B.tanks.filter(t => t.core === undefined && !t.gone).map(t =>
        [t.nid, r(t.pos.x), r(t.pos.z), a100(t.heading), a100(t.ty), r(t.hp), (t.dead ? 1 : 0) | (t.human || t.isPlayer ? 2 : 0) | (t === B.player ? 4 : 0), cur.seen.get(t.nid).shots, t.kills || 0]) };
      if (M.points) frame.zone = M.points.map(p => p.owner);
      if (M.beacon) frame.beacon = [r(M.beacon.x), r(M.beacon.z), M.beacon.by];
      if (M.core) frame.core = M.core.map(c => r(c.shield / c.max * 100));
      cur.rec.frames.push(frame);
      if (cur.t >= cur.saveAt) { cur.saveAt = cur.t + SAVE; save(); }
    } catch (e) { failed = true; }
  }
  function end(state) {
    if (!cur) return;
    cur.rec.done = cur.B.reason !== 'net' && (state === 'win' || state === 'lose'); cur.rec.result = cur.rec.done ? state : 'quit';
    save(); cur = null;
  }
  if (window.addEventListener) window.addEventListener('pagehide', save);

  // ---- 戦歴の画面の欄
  async function view() {
    const el = document.getElementById('logBody'); if (!el) return;
    let n = null; try { n = await run('readonly', s => s.count()); } catch (e) { }
    el.innerHTML = '<p>動きの記録（8対8。AI のお手本に使う）: ' + (on() ? '<b>オン</b>' : 'オフ') + (n === null ? '　この端末では保存できません' : '　' + n + '戦ぶん') + '</p>' +
      '<p class="dim">オンにすると、8対8の戦いの全員の動きを、この端末の中に残します。どこへも送りません。</p>' +
      '<button onclick="TK.playlog.toggle()">' + (on() ? '記録をやめる' : '記録する') + '</button> <button onclick="TK.playlog.download()"' + (n ? '' : ' disabled') + '>書き出す</button> <button onclick="TK.playlog.clear()"' + (n ? '' : ' disabled') + '>消す</button>';
  }
  function toggle() { try { localStorage.setItem(KEY, on() ? '0' : '1'); } catch (e) { } view(); }
  const all = () => run('readonly', s => s.getAll());
  async function download() {
    let list;
    try { list = await all(); } catch (e) { window.alert(TK.i18n.tr('記録を読み出せませんでした')); return; }
    const a = document.createElement('a'), parts = ['['];      // 1戦ずつ文字にする（まとめて1つの文字列にすると大きすぎることがある）
    list.forEach((m, i) => parts.push((i ? ',' : '') + JSON.stringify(m)));
    parts.push(']');
    a.href = URL.createObjectURL(new Blob(parts, { type: 'application/json' }));
    a.download = 'tank-playlog-' + new Date().toISOString().slice(0, 10) + '.json'; document.body.appendChild(a); a.click(); a.remove();
  }
  async function clear() {
    if (!window.confirm(TK.i18n.tr('動きの記録を全部消します。書き出していない分は戻せません。'))) return;
    await run('readwrite', s => { s.clear(); }); view();
  }
  return { begin, tick, end, view, toggle, download, clear, all };
})();
