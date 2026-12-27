// 戦車戦 - 戦歴: 出撃の数・自分の撃破数・1戦ごとの履歴（全モードの通算。キャンペーンをやり直しても残る）
window.TK = window.TK || {};

TK.profile = (function () {
  const KEY = 'tk-profile', KEEP = 50;               // 履歴は新しい50戦
  const MODES = { campaign: 'キャンペーン', siege: '迎撃戦', history: '史実モード', sandbox: 'サンドボックス', vs: '通信の対戦' };
  const RESULT = { win: '勝ち', lose: '負け', quit: '中断' };
  let p = null, cur = null;
  const zero = () => ({ n: 0, w: 0, k: 0 });
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const num = v => (Number.isFinite(v) && v > 0 ? v : 0);

  // 記録を始める前の分は、キャンペーンと史実モードに残っている数から引き継ぐ
  function fresh() {
    const o = { v: 1, sorties: 0, wins: 0, kills: 0, dealt: 0, time: 0, best: 0, modes: {}, tanks: {}, log: [] };
    for (const m in MODES) o.modes[m] = zero();
    const c = TK.campaign.state().stats;
    o.modes.campaign = { n: num(c.battles), w: num(c.wins), k: num(c.kills) };
    for (const r of Object.values(TK.history.state().rec)) { o.modes.history.n += num(r.tries); o.modes.history.w += num(r.wins); }
    for (const m of Object.values(o.modes)) { o.sorties += m.n; o.wins += m.w; o.kills += m.k; }
    return o;
  }
  function load() {
    try { const raw = localStorage.getItem(KEY); p = raw ? JSON.parse(raw) : null; } catch (e) { p = null; }
    if (!p || p.v !== 1) { p = fresh(); save(); }
    return p;
  }
  const state = () => p || load();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch (e) {} }

  // 出撃したとき。途中でページを閉じても出撃は数える（結果は「中断」のまま残る）
  function start(mode, name, tank) {
    const o = state();
    cur = { at: Date.now(), mode, name, tank, result: 'quit', kills: 0, dealt: 0, sec: 0 };
    o.sorties++; o.modes[mode].n++;
    (o.tanks[tank] = o.tanks[tank] || { n: 0, k: 0 }).n++;
    o.log.unshift(cur); o.log.length = Math.min(o.log.length, KEEP);
    save();
  }
  // 戦いが終わったとき・抜けたとき。1回の出撃で1回だけ数える
  function end(result, kills, dealt, sec) {
    if (!cur) return;
    const o = state(), k = Math.round(num(kills));
    Object.assign(cur, { result, kills: k, dealt: Math.round(num(dealt) * 10) / 10, sec: Math.round(num(sec)) });
    o.kills += k; o.modes[cur.mode].k += k; o.tanks[cur.tank].k += k;
    o.dealt += cur.dealt; o.time += cur.sec; o.best = Math.max(o.best, k);
    if (result === 'win') { o.wins++; o.modes[cur.mode].w++; }
    cur = null; save();
  }

  // ---- 引き継ぎコード（1戦ごとの履歴は長くなるので写さない）
  const dump = () => { const o = state(); return { t: [o.sorties, o.wins, o.kills, Math.round(o.dealt), o.time, o.best], m: Object.keys(MODES).map(k => [o.modes[k].n, o.modes[k].w, o.modes[k].k]), v: Object.entries(o.tanks).map(([id, x]) => [id, x.n, x.k]) }; };
  function restore(d) {
    const old = state();
    if (!d || !Array.isArray(d.t) || !Array.isArray(d.m)) {      // 戦歴の無い古いコード: まだ出撃していない端末は、読み込んだ進み具合から数え直す
      if (!old.sorties && !old.log.length) { p = fresh(); save(); }
      return;
    }
    const int = v => Math.floor(num(Number(v)));
    const o = { v: 1, modes: {}, tanks: {}, log: old.log };      // 1戦ごとの履歴は、この端末のものを残す
    [o.sorties, o.wins, o.kills, o.dealt, o.time, o.best] = [0, 1, 2, 3, 4, 5].map(i => int(d.t[i]));
    Object.keys(MODES).forEach((k, i) => { const x = d.m[i] || []; o.modes[k] = { n: int(x[0]), w: int(x[1]), k: int(x[2]) }; });
    for (const x of Array.isArray(d.v) ? d.v.slice(0, 999) : []) if (Object.prototype.hasOwnProperty.call(TK.byId, x[0])) o.tanks[x[0]] = { n: int(x[1]), k: int(x[2]) };
    p = o; cur = null; save();
  }

  // ---- 画面
  const two = n => String(n).padStart(2, '0');
  const date = t => { const d = new Date(t); return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + two(d.getHours()) + ':' + two(d.getMinutes()); };
  const tname = id => (TK.byId[id] || {}).name || id;
  const table = (head, rows) => '<table><tr>' + head.map(h => '<th>' + h + '</th>').join('') + '</tr>' + rows.map(r => '<tr>' + r.map(c => '<td>' + c + '</td>').join('') + '</tr>').join('') + '</table>';
  function view() {
    const o = state(), st = TK.campaign.state();
    const items = [['階級', TK.campaign.rank().name], ['出撃', o.sorties + ' 回'], ['勝利', o.wins + ' 回'], ['累積撃破', o.kills + ' 両'],
      ['1戦の最多撃破', o.best + ' 両'], ['戦った時間', Math.floor(o.time / 3600) + '時間' + Math.floor(o.time / 60) % 60 + '分'], ['クリアした面', st.cleared + ' / ' + TK.CAMPAIGN.STAGES.length]];
    const tanks = Object.entries(o.tanks).sort((a, b) => b[1].n - a[1].n || b[1].k - a[1].k).slice(0, 5);
    return '<div class="pfSum">' + items.map(([k, v]) => '<div><small>' + k + '</small><b>' + esc(v) + '</b></div>').join('') + '</div>' +
      '<h4>モードごと</h4>' + table(['モード', '出撃', '勝利', '撃破'], Object.entries(MODES).map(([k, l]) => [l, o.modes[k].n, o.modes[k].w, o.modes[k].k])) +
      (tanks.length ? '<h4>よく乗る戦車</h4>' + table(['車両', '出撃', '撃破'], tanks.map(([id, x]) => [esc(tname(id)), x.n, x.k])) : '') +
      '<h4>戦いの履歴</h4>' + (o.log.length ? table(['日時', '戦い', '車両', '結果', '撃破'], o.log.map(e => [date(e.at), esc(e.name), esc(tname(e.tank)), RESULT[e.result], e.kills]))
        : '<p>まだ記録がありません。</p>') +
      '<p class="pfNote">1戦ごとの履歴と、車両ごと・時間などの数は、この版から数えています。出撃・勝利・撃破には、それまでのキャンペーンの記録（撃破は仲間の分を含む）と史実モードの出撃・勝利も含みます。</p>';
  }
  return { MODES, state, start, end, dump, restore, view };
})();
