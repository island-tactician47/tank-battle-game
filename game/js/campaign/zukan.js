// 戦車戦 - 図鑑: 撃破するか、手に入れた（買う・勲章で交換・報酬）車両と、クリアした面の敵の絵と諸元が見られる
//  記録はキャンペーンの保存とは別（やり直しても消えない）。引き継ぎコードには入る。サンドボックスの撃破は数えない
window.TK = window.TK || {};

TK.zukan = (function () {
  const KEY = 'tankZukan';
  const SPECIAL = ['fort', 'train', 'dora', 'aa', 'boss', 'heli', 'panjan', 'goliath'];          // 要塞砲・列車などは車両ではないので載せない
  const NEVER = ['truck', 'm3half'];                              // 任務のトラックと、どの戦いにも出ない車両
  const ALIAS = { musashi_e: 'musashi', ratte: 'ratte_p' };                           // 敵の超重戦車を倒しても、同じ車両として数える
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  let seen = null, nat = '', sel = '';
  const listed = id => { const t = TK.byId[id]; return !!t && !t.wip && !NEVER.includes(id) && !SPECIAL.includes(t.foe); };
  const ids = () => Object.keys(TK.byId).filter(listed);

  // seen[id] = [手に入れた(0/1), 撃破した数, クリアした面にいた(1)]
  function all() {
    if (seen) return seen;
    try { seen = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { seen = {}; }
    for (const id in seen) if (!Array.isArray(seen[id])) delete seen[id];      // 壊れた行は捨てる
    return seen;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(all())); } catch (e) { /* 保存できない環境では、そのまま続ける */ } }
  const rec = id => has(all(), id) ? all()[id] : (all()[id] = [0, 0]);
  // 車庫にある車両を「手に入れた」にする（売る前とやり直す前にも呼ぶので、手放しても残る）
  function sync() {
    let changed = false;
    for (const g of TK.campaign.state().garage) if (listed(g.id) && !rec(g.id)[0]) { rec(g.id)[0] = 1; changed = true; }
    // クリアした面（キャンペーン・史実）の敵は、撃破の記録が無くても開ける
    const h = TK.history ? TK.HISTORY.filter(b => ((TK.history.state().rec[b.id] || {}).wins || 0) > 0) : [];
    for (const stage of TK.CAMPAIGN.STAGES.slice(0, TK.campaign.state().cleared).concat(h)) for (let id of stage.foes) {
      id = has(ALIAS, id) ? ALIAS[id] : id;
      if (listed(id) && !rec(id)[2]) { rec(id)[2] = 1; changed = true; }
    }
    if (changed) save();
  }
  function kill(id) {
    id = has(ALIAS, id) ? ALIAS[id] : id;
    if (!listed(id)) return;
    rec(id)[1]++; save();
  }
  const open = id => has(all(), id) && (all()[id][0] > 0 || all()[id][1] > 0 || all()[id][2] > 0);

  // 引き継ぎコード: [[id, 手に入れた, 撃破数], …]。読み込みは、今の記録と多い方を残す
  function dump() { sync(); return ids().filter(open).map(id => [id, all()[id][0], all()[id][1]]); }      // 面にいた印は、進み具合から付け直せる
  function merge(list) {
    for (const [id, got, n] of list) { const r = rec(id); r[0] = Math.max(r[0], got); r[1] = Math.max(r[1], n); }
    save();
  }

  // ---- 画面（キャンペーンの「図鑑」）
  const natOf = id => TK.SHOP.natOf(id);
  const price = id => TK.siege.price(id);
  const how = id => TK.SHOP.card(id) ? '資金の店で買うか、撃破する' : price(id) !== undefined ? '勲章ショップで交換するか、撃破する'
    : TK.special.HOW[id] ? TK.special.HOW[id] : id === 'railgun' ? '史実モードの前半を全部クリアする' : id === 'oi' || id === 'oi_k' ? 'キャンペーンを全部クリアする' : id === 'musashi' ? '迎撃戦の達人ゲージ400で勝つ' : id === 'ratte_p' ? '史実モードの後半（続編）を全部クリアする' : '戦いで撃破する';
  function detail(id) {
    const t = TK.byId[id], SH = TK.SHOP, tier = SH.shelfTier(id), rank = tier < 0 ? '' : '・tier ' + SH.ROMAN[tier];
    const nation = TK.NATIONS[t.nation] || 'その他';
    if (!open(id)) return '<div class="sSide zk"><b>？？？</b><small>' + nation + rank + '</small><small>見る方法: ' + how(id) + '</small></div>';
    const r = all()[id], img = TK.SHOPIMG && TK.SHOPIMG[id] ? '<img class="big" alt="" src="' + TK.SHOPIMG[id] + '">' : '';
    const row = (k, v) => '<tr><th>' + k + '</th><td>' + v + '</td></tr>', a = t.arty, ar = t.armor;
    const rows = row('主砲', t.gun.name) + (a ? row('威力', TK.ARTY_HIST.dmg(a) + (a.n ? ' ×' + a.n : '')) + row('射程', a.min + '〜' + a.max + 'm') : row('火力', t.dmg) + row('貫徹', t.pen)) +
      row('装填(秒)', t.reload.toFixed(1)) + row('耐久', t.hp) + row('正面装甲', Math.round((ar[0] + ar[3]) / 2)) + row('側面装甲', Math.round((ar[1] + ar[4]) / 2)) +
      row('速さ', TK.heli.kmh(t, t.kmh) + 'km/h') + row('重さ', t.ton + 't');
    return '<div class="sSide zk">' + img + '<b>' + t.name + '</b><small>' + nation + '・' + t.year + '年' + rank + '</small><table>' + rows + '</table>' +
      (TK.NUKE.ids[t.id] ? '<small>' + TK.NUKE.text + '</small>' : '') +
      '<small>撃破 ' + r[1] + '両' + (r[0] ? '・手に入れた' : '') + (r[2] && !r[0] && !r[1] ? '・クリアした面の敵' : '') + '</small></div>';
  }
  function view() {
    sync();
    const U = TK.campaignUI, SH = TK.SHOP, every = ids();
    if (!nat) nat = natOf(TK.campaign.tankOf(TK.campaign.state().player).id);
    const tabs = [['all', 'すべて']].concat(SH.TABS, [['rival', 'ライバル']]);
    if (nat === 'rival') return U.bar('znat', tabs, nat) + TK.rivals.view();      // 討伐記録（enemy/rivals.js）
    const list = every.filter(id => nat === 'all' || natOf(id) === nat);
    if (!list.includes(sel)) sel = list.find(open) || list[0];
    const count = l => l.filter(open).length + ' / ' + l.length;
    const cards = U.shelf(list.map(id => ({ ids: [id], tier: SH.shelfTier(id) })), {
      sel, nation: nat === 'all', rest: 'そのほか', hide: id => !open(id), dim: () => false,
      order: id => (TK.byId[id].year || 0) * 1e5 + TK.byId[id].dmg, tag: (c, id) => TK.ERAS[TK.byId[id].era] || '',
      foot: id => open(id) ? (all()[id][1] ? '撃破 ' + all()[id][1] + '両' : all()[id][0] ? '手に入れた' : '戦った敵') : '未発見'
    });
    return '<p class="dim">撃破するか、手に入れた車両と、クリアした面の敵が見られます。　全部で ' + count(every) + (nat === 'all' ? '' : '　この国 ' + count(list)) + '</p>' +
      U.bar('znat', tabs, nat) + '<div class="shop"><div class="sList">' + cards + '</div>' + detail(sel) + '</div>';
  }
  function act(a, v) { if (a === 'znat') nat = v; else sel = v; }

  return { kill, sync, open, ids, dump, merge, view, act, listed };
})();
