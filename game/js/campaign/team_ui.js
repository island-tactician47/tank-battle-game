// 戦車戦 - 出撃する4両（自分＋仲間3）の編成の画面。キャンペーン・迎撃戦・史実モードで共用する（編成は1つ）
//  一覧（summary）はカード4枚と「編成を変える」。編成の画面（screen）は枠を選んで、車庫のカードから車両を選ぶ
window.TK = window.TK || {};

TK.teamUI = (function () {
  const K = TK.campaign, D = TK.CAMPAIGN;
  let painting = false, see = null;                  // 塗装の欄を開いているか、見ている迷彩
  let slot = -1, backTop = 0, big = false;                        // slot: 選んでいる枠（-1 は編成の画面を開いていない）
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const on = () => slot >= 0;
  const reset = () => { slot = -1; painting = false; see = null; starring = false; };
  // お気に入り: 車種を端末に覚えるだけ（セーブコードには入れない）
  const FAV = 'tk.fav';
  let starring = false;                                            // true の間、車両を押すと お気に入りの出し入れ
  const favs = () => { try { const v = JSON.parse(localStorage.getItem(FAV)); return Array.isArray(v) ? v : []; } catch (e) { return []; } };
  const toggleFav = id => { const v = favs(), i = v.indexOf(id); if (i < 0) v.push(id); else v.splice(i, 1); try { localStorage.setItem(FAV, JSON.stringify(v)); } catch (e) {} };
  const image = (id, camo) => TK.siegeUI.parts.image(id, '', camo) || '<div class="noImg">画像なし</div>';

  // 4つの枠。stage は史実の面の番号（キャンペーン・迎撃戦は null）。hist は車両のない枠を埋める史実の車両
  function slots(stage) {
    // 史実モードには、架空の現代化改修版（kai）を出さない: その枠は史実の車両になる
    const s = K.state(), real = g => stage !== null && g && TK.byId[g.id].kai ? null : g;
    const me = { key: 'player', label: '自分', g: real(K.tankOf(s.player) || s.garage[0]), hist: stage === null ? null : TK.HISTORY[stage].player };
    // 8人戦: 自分・仲間3人の後ろに、追加の AI の4枠
    if (big) return [me].concat(K.eight().map((x, k) => { const c = s.crew.find(c => c.uid === x.who); return { key: x.who, label: x.label, lv: c ? K.level(c) : k >= 3 ? TK.siege.fillLevel() : 0, after: k < 3 ? D.CREW[k].after : 0, g: x.g }; }));
    return [me].concat(D.CREW.map((m, k) => {
      const c = s.crew.find(c => c.name === m.name), g = real(c && c.tank ? K.tankOf(c.tank) : null);
      return { key: c ? c.uid : null, label: m.name, lv: c ? K.level(c) : 0, after: m.after, g, hist: stage === null ? null : TK.HISTORY[stage].allies[k] };
    }));
  }
  function slotCard(x, i, full) {
    const g = x.g || (x.hist ? { id: x.hist } : null);
    let h = '<button class="sCard mCard' + (i === slot ? ' on' : '') + (x.key ? '' : ' dimc') + '" data-act="team" data-v="' + i + '"' + (x.key ? '' : ' disabled') + '>' +
      '<em>' + esc(x.label) + (x.lv ? ' Lv' + x.lv : '') + '</em>';
    if (g) h += image(g.id, g.camo) + '<b>' + TK.byId[g.id].name + '</b>' + (full ? '<small>' + TK.siegeUI.parts.tunedStats(g) + '</small>' : '') +
      '<span>' + (x.g ? TK.siegeUI.parts.levels(x.g) : '史実の車両') + '</span>';
    else h += '<div class="noImg">なし</div><b>出撃しません</b>';
    return h + (x.key ? '' : '<small>' + x.after + '面をクリアすると加わります</small>') + '</button>';
  }
  const row = (stage, full) => '<div class="tSlots' + (big ? ' eight' + (full ? '' : ' mini') : '') + '">' + slots(stage).map((x, i) => slotCard(x, i, full)).join('') + '</div>';
  // eight: 8人戦の8枠を見せる（編成の画面も、同じ8枠になる）
  const summary = (stage, eight) => { big = !!eight; return row(stage, false) + '<button class="tEdit" data-act="team" data-v="0">編成を変える</button>'; };

  function screen(stage) {
    const all = slots(stage), s = K.state();
    if (!all[slot].key) slot = 0;                  // やり直し・引き継ぎで仲間がいなくなった枠は、自分の枠に戻す
    const x = all[slot];
    let h = '<button data-act="teamBack">← 戻る</button>' +
      '<p class="dim">' + (big ? '自分と仲間3人はキャンペーンと共通です。AI 4〜7 は8人戦だけの枠です。' : '編成はキャンペーンと共通です（キャンペーン・迎撃戦・史実モードの出撃に使います）。') + '枠を押してから、車庫の車両を押してください。' + (stage === null ? '' : '車両のない枠は、この面の史実の車両が出ます。') + '</p>' +
      row(stage, true) + (x.g ? '<button class="tEdit" data-act="tPaint">' + esc(x.label) + ' の戦車の色を変える' + (painting ? '（閉じる）' : '') + '</button>' +
        (painting ? '<div class="paintBox">' + TK.camo.panel(x.g, see, { see: 'tCamoSee', set: 'tCamoSet', buy: 'tCamoBuy' }) + '</div>' : '') : '') +
      '<h4>' + esc(x.label) + ' の車両を選ぶ</h4><div class="mList">';
    if (x.key !== 'player') h += '<button class="sCard mCard' + (x.g ? '' : ' on') + '" data-act="ride" data-v=""><div class="noImg">' + (stage === null ? '乗らない' : '史実の車両') + '</div><b>' + (stage === null ? '乗らない（留守番）' : '乗せない（史実の車両を使う）') + '</b></button>';
    h += '</div>';
    // 車庫の車両は、購入の画面と同じ tier の段に並べる
    const fav = favs(), starred = s.garage.filter(g => fav.includes(g.id));
    h += '<button class="tEdit" data-act="tStar">' + (starring ? '★ 選び終わる' : '☆ お気に入りを選ぶ') + '</button>' + (starring ? '<p class="cNote">車両を押すと、お気に入りに出し入れできます。</p>' : '');
    for (const [tier, list] of (starred.length ? [['★ お気に入り', starred]] : []).concat(TK.SHOP.byTier(s.garage))) {
      h += '<div class="sRow"><em>' + tier + '</em><div class="mList">';
      for (const g of list) {
        const mine = x.g && x.g.uid === g.uid, holder = K.holder(g.uid);
        const name = !holder || holder === x.key ? '' : holder === 'player' ? '自分' : holder[0] === 'x' ? TK.scoreboard.call(+holder.slice(1) + 3) : (s.crew.find(c => c.uid === holder) || {}).name;
        // ほかの人の車両は、押すと入れ替わる。選べないのは、自分の戦車がなくなる場合だけ
        const why = mine ? '' : holder === 'player' && x.key !== 'player' && !x.g ? '自分の戦車がなくなります' : x.key[0] === 'x' && (TK.byId[g.id].fly || !K.aiCanRide(g.id)) ? '追加の枠には選べません' : '';
        const note = mine ? '今の車両' : why || (name ? name + 'と入れ替え' : '');
        h += '<button class="sCard mCard' + (mine ? ' on' : '') + (why && !starring ? ' dimc' : '') + '" data-act="' + (starring ? 'tFav" data-v="' + g.id : 'ride" data-v="' + g.uid) + '"' + (why && !starring ? ' disabled' : '') + '>' + image(g.id, g.camo) + '<b>' + (fav.includes(g.id) ? '★ ' : '') + TK.byId[g.id].name + '</b><small>' + TK.siegeUI.parts.tunedStats(g) + '</small>' +
          '<span>' + TK.siegeUI.parts.levels(g) + '</span>' + (note ? '<i class="why">' + esc(note) + '</i>' : '') + '</button>';
      }
      h += '</div></div>';
    }
    return h;
  }

  // ボタン。box: 画面の入れ物。r: 失敗の文、top: 描いた後に合わせる縦の位置（-1 はそのまま）
  function act(a, v, box) {
    if (a === 'team') {
      const top = on() ? -1 : 0;
      if (!on()) backTop = box.scrollTop;
      slot = +v; see = null; return { r: true, top };
    }
    if (a === 'teamBack') { slot = -1; painting = false; see = null; starring = false; return { r: true, top: backTop }; }
    if (a === 'tStar') { starring = !starring; return { r: true, top: -1 }; }
    if (a === 'tFav') { toggleFav(v); return { r: true, top: -1 }; }
    const x = slots(null)[slot];
    if (a === 'tPaint') { painting = !painting; see = null; return { r: true, top: -1 }; }
    if (a === 'tCamoSee') { see = v; return { r: true, top: -1 }; }
    if (a === 'tCamoSet' || a === 'tCamoBuy') {
      if (!x.g) return { r: true, top: -1 };
      const r = a === 'tCamoBuy' ? TK.camo.buy(v) : true;
      return { r: r === true ? TK.camo.set(x.g.uid, v) : r, top: -1 };
    }
    see = null;
    if (v) return { r: K.assign(x.key, v), top: -1 };
    const st = K.state(), c = st.crew.find(c => c.uid === x.key);
    if (c) { c.tank = null; K.save(); }
    else if (x.key && x.key[0] === 'x' && st.extra) { st.extra[+x.key.slice(1)] = null; K.save(); }
    return { r: true, top: -1 };
  }
  const ACTS = ['tStar', 'tFav', 'team', 'teamBack', 'ride', 'tPaint', 'tCamoSee', 'tCamoSet', 'tCamoBuy'];   // 車庫の塗装（camoSee など）とは別の名前にする
  return { on, reset, slots, summary, screen, act, ACTS };
})();
