// 戦車戦 - 戦歴: 出撃の数・撃破数（隊の合計と自分の分）（全モードの通算。キャンペーンをやり直しても残る）
window.TK = window.TK || {};

TK.profile = (function () {
  const KEY = 'tk-profile';
  const MODES = { campaign: 'キャンペーン', siege: '迎撃戦', history: '史実モード', sandbox: 'サンドボックス', vs: '通信の対戦' };
  let p = null, cur = null;
  const zero = () => ({ n: 0, w: 0, k: 0, o: 0 });      // k: 隊の撃破、o: そのうち自分の撃破
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const num = v => (Number.isFinite(v) && v > 0 ? v : 0);

  // 記録を始める前の分は、キャンペーンと史実モードに残っている数から引き継ぐ
  function fresh() {
    const o = { v: 1, sorties: 0, wins: 0, kills: 0, own: 0, dealt: 0, time: 0, best: 0, modes: {}, tanks: {} };
    for (const m in MODES) o.modes[m] = zero();
    const c = TK.campaign.state().stats;
    o.modes.campaign = { n: num(c.battles), w: num(c.wins), k: num(c.kills), o: 0 };
    for (const r of Object.values(TK.history.state().rec)) { o.modes.history.n += num(r.tries); o.modes.history.w += num(r.wins); }
    for (const m of Object.values(o.modes)) { o.sorties += m.n; o.wins += m.w; o.kills += m.k; }
    return o;
  }
  // 自分の撃破を分けて数える前の記録（前の版・前の版の引き継ぎコード）: 出撃ごとに数えた分は自分の撃破だけ。
  //  車両ごとの数は出撃ごとの分なので、その合計が自分の撃破。キャンペーンは引き継いだ隊の数が混ざるので、ほかのモードを引いて出す
  function addOwn(o) {
    o.own = 0;
    for (const x of Object.values(o.tanks)) { x.o = x.k; o.own += x.k; }
    let rest = o.own;
    for (const [m, x] of Object.entries(o.modes)) if (m !== 'campaign') { x.o = x.k; rest -= x.k; }
    o.modes.campaign.o = Math.max(0, Math.min(o.modes.campaign.k, rest));
  }
  function load() {
    try { const raw = localStorage.getItem(KEY); p = raw ? JSON.parse(raw) : null; } catch (e) { p = null; }
    if (!p || p.v !== 1) { p = fresh(); save(); }
    if (p.own === undefined || p.log) { if (p.own === undefined) addOwn(p); delete p.log; save(); }      // 1戦ごとの履歴は持たない（保存が長くなるので）
    return p;
  }
  const state = () => p || load();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch (e) {} }

  // 出撃したとき。途中でページを閉じても出撃は数える
  function start(mode, tank) {
    const o = state();
    cur = { mode, tank };
    o.sorties++; o.modes[mode].n++;
    (o.tanks[tank] = o.tanks[tank] || { n: 0, k: 0, o: 0 }).n++;
    save();
  }
  // 戦いが終わったとき・抜けたとき。1回の出撃で1回だけ数える
  function end(result, kills, dealt, sec, team) {
    if (!cur) return;
    const o = state(), k = Math.round(num(kills)), all = Math.max(k, Math.round(num(team)));
    for (const x of [o.modes[cur.mode], o.tanks[cur.tank]]) { x.k += all; x.o += k; }
    o.kills += all; o.own += k;
    o.dealt += Math.round(num(dealt) * 10) / 10; o.time += Math.round(num(sec)); o.best = Math.max(o.best, k);
    if (result === 'win') { o.wins++; o.modes[cur.mode].w++; }
    cur = null; save();
  }

  // ---- 引き継ぎコード
  const dump = () => { const o = state(); return { t: [o.sorties, o.wins, o.kills, Math.round(o.dealt), o.time, o.best, o.own], m: Object.keys(MODES).map(k => [o.modes[k].n, o.modes[k].w, o.modes[k].k, o.modes[k].o]), v: Object.entries(o.tanks).map(([id, x]) => [id, x.n, x.k, x.o]) }; };
  function restore(d) {
    const old = state();
    if (!d || !Array.isArray(d.t) || !Array.isArray(d.m)) {      // 戦歴の無い古いコード: まだ出撃していない端末は、読み込んだ進み具合から数え直す
      if (!old.sorties) { p = fresh(); save(); }
      return;
    }
    const int = v => Math.floor(num(Number(v)));
    const o = { v: 1, modes: {}, tanks: {} };
    [o.sorties, o.wins, o.kills, o.dealt, o.time, o.best, o.own] = [0, 1, 2, 3, 4, 5, 6].map(i => int(d.t[i]));
    Object.keys(MODES).forEach((k, i) => { const x = d.m[i] || []; o.modes[k] = { n: int(x[0]), w: int(x[1]), k: int(x[2]), o: int(x[3]) }; });
    for (const x of Array.isArray(d.v) ? d.v.slice(0, 999) : []) if (Object.prototype.hasOwnProperty.call(TK.byId, x[0])) o.tanks[x[0]] = { n: int(x[1]), k: int(x[2]), o: int(x[3]) };
    if (d.t[6] === undefined) addOwn(o);
    p = o; cur = null; save();
  }

  // ---- 画面
  const tname = id => (TK.byId[id] || {}).name || id;
  const table = (head, rows) => '<table><tr>' + head.map(h => '<th>' + h + '</th>').join('') + '</tr>' + rows.map(r => '<tr>' + r.map(c => '<td>' + c + '</td>').join('') + '</tr>').join('') + '</table>';
  const both = (all, own) => all + '（自分 ' + own + '）';
  function view() {
    const o = state(), st = TK.campaign.state();
    const items = [['階級', TK.campaign.rank().name], ['出撃', o.sorties + ' 回'], ['勝利', o.wins + ' 回'], ['累積撃破', both(o.kills + ' 両', o.own)],
      ['1戦の最多撃破（自分）', o.best + ' 両'], ['戦った時間', Math.floor(o.time / 3600) + '時間' + Math.floor(o.time / 60) % 60 + '分'], ['クリアした面', st.cleared + ' / ' + TK.CAMPAIGN.STAGES.length]];
    const tanks = Object.entries(o.tanks).sort((a, b) => b[1].n - a[1].n || b[1].k - a[1].k).slice(0, 5);
    return '<div class="pfSum">' + items.map(([k, v]) => '<div><small>' + k + '</small><b>' + esc(v) + '</b></div>').join('') + '</div>' +
      '<h4>モードごと</h4>' + table(['モード', '出撃', '勝利', '撃破'], Object.entries(MODES).map(([k, l]) => [l, o.modes[k].n, o.modes[k].w, both(o.modes[k].k, o.modes[k].o)])) +
      (tanks.length ? '<h4>よく乗る戦車</h4>' + table(['車両', '出撃', '撃破'], tanks.map(([id, x]) => [esc(tname(id)), x.n, both(x.k, x.o)])) : '') +
      '<p class="pfNote">車両ごと・時間などの数は、この版から数えています。撃破は隊の合計で、（）内は自分で撃破した数です。出撃・勝利・撃破には、それまでのキャンペーンの記録と史実モードの出撃・勝利も含みます（その頃のキャンペーンの自分の撃破数は分かりません）。前の版で記録した戦いの撃破は、自分の分だけです。</p>';
  }
  return { MODES, state, start, end, dump, restore, view };
})();
