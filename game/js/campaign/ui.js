// 戦車戦 - キャンペーンの画面（出撃・車庫と購入・仲間）と、戦いのあとの結果の表示
window.TK = window.TK || {};

TK.campaignUI = (function () {
  const D = TK.CAMPAIGN, K = TK.campaign, $ = id => document.getElementById(id);
  let tab = 'sortie', pick = 0, note = '';
  const yen = n => n.toLocaleString('ja-JP') + ' G';
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // 店（現金の店と勲章ショップ）は1つの画面。from はもどる先（一番上のメニューから開いたときは null）
  let from = null;
  const inStore = () => tab === 'shop' || tab === 'medal';
  function open(t, back) {
    K.state();                                         // 保存できない環境で読み直すと進みが消えるので、読むのは最初の1回だけ
    if (t) tab = t; else if (tab === 'zukan' || tab === 'team' || inStore()) tab = 'sortie';      // 図鑑と店と編成だけの画面は、指定されたときだけ開く
    from = back || null;
    if (inStore()) TK.siegeUI.claim();
    K.claim();                                         // 前に全部クリアした保存にも、ここで報酬を渡す
    pick = Math.min(K.state().cleared, D.STAGES.length - 1);
    $('menu').hidden = true; $('result').hidden = true; $('camp').hidden = false;
    if (tab === 'team') { TK.teamUI.reset(); TK.teamUI.summary(null); TK.teamUI.act('team', 0, $('camp')); }      // 一番上のメニューと通信の部屋の「編成」
    draw();
    if (tab === 'team') $('camp').scrollTop = 0;
  }
  function close() { $('camp').hidden = true; TK.siegeUI.tuneReset(); TK.teamUI.reset(); }

  //  画面を描き直す。縦の位置・絞り込みの行の横の位置・詳細の中の位置はそのまま
  function keep(box, paint) {
    const bars = () => [...box.querySelectorAll('.sNat')], side = () => box.querySelector('.sSide');
    const top = box.scrollTop, x = bars().map(e => e.scrollLeft), y = side() ? side().scrollTop : 0;
    paint();
    bars().forEach((e, i) => {
      e.scrollLeft = x[i] || 0;
      const on = e.querySelector('.on');                  // 選んでいる絞り込みは見える所に
      if (on) { const a = on.offsetLeft - e.offsetLeft, b = a + on.offsetWidth; if (a < e.scrollLeft) e.scrollLeft = a; else if (b > e.scrollLeft + e.clientWidth) e.scrollLeft = b - e.clientWidth; }
    });
    if (side()) side().scrollTop = y;
    box.scrollTop = top;
  }

  // ---- 見出し: 階級・戦功・資金
  function head() {
    const s = K.state(), r = K.rank(), n = K.nextRank();
    const bar = n ? '<em><i style="width:' + Math.min(100, (s.merit - r.merit) / (n.merit - r.merit) * 100) + '%"></i></em><small>次の ' + n.name + ' まで 戦功 ' + (n.merit - s.merit) + '</small>' : '<small>最高の階級</small>';
    if (tab === 'zukan') return '<div class="cHead"><div><b class="rank">図鑑</b></div></div>' + (note ? '<p class="cNote">' + esc(note) + '</p>' : '');
    if (tab === 'team') return note ? '<p class="cNote">' + esc(note) + '</p>' : '';
    if (inStore()) return '<div class="cHead"><div></div><div class="money">' + yen(s.money) + '　勲章 ' + TK.siege.medals() + '</div></div>' +
      '<div class="cTabs">' + [['shop', '現金の店'], ['medal', '勲章ショップ'], ['mod', '改造']].filter(t => t[0] !== 'medal' || medalOpen()).map(([k, l]) => '<button data-act="tab" data-v="' + k + '"' + (tab === k ? ' class="on"' : '') + '>' + l + '</button>').join('') + '</div>' +
      (note ? '<p class="cNote">' + esc(note) + '</p>' : '');
    return '<div class="cHead"><div><b class="rank">' + r.name + '</b> 戦車長<div class="merit">' + bar + '</div></div>' +
      '<div class="money">' + yen(s.money) + '</div></div>' +
      '<div class="cTabs">' + [['sortie', '出撃'], ['garage', '車庫'], ['shop', 'ショップ'], ['mod', '改造'], ['crew', '仲間']].filter(t => !guest() || GUEST_TABS.includes(t[0])).map(([k, l]) => '<button data-act="' + (k === 'shop' ? 'store' : 'tab') + '" data-v="' + k + '"' + (tab === k ? ' class="on"' : '') + '>' + l + '</button>').join('') + '</div>' +
      (note ? '<p class="cNote">' + esc(note) + '</p>' : '');
  }
  const tname = id => TK.byId[id].name;
  function stats(t) {
    if (t.arty) return (TK.NUKE.ids[t.id] ? '核砲弾つき・' : '') + '威力 ' + TK.ARTY_HIST.dmg(t.arty) + (t.arty.n ? '×' + t.arty.n : '') + '・射程 ' + t.arty.max + 'm・耐久 ' + t.hp + '・' + TK.heli.kmh(t, t.kmh) + 'km/h・装填 ' + t.reload.toFixed(1) + '秒';
    return (t.atgm ? 'ミサイル・' : '') + '貫徹 ' + t.pen + '・正面 ' + Math.round(t.armor[3]) + '・耐久 ' + t.hp + '・' + TK.heli.kmh(t, t.kmh) + 'km/h・装填 ' + t.reload.toFixed(1) + '秒';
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
      '<p class="dim">' + TK.ERAS[g.era] + '・' + TK.STAGES[g.stage].name + (g.mission === 'yamato' ? '・大和と護衛の部隊長（1分ごと）' : (g.mission === 'dora' ? '・ドーラと護衛 ' : '・敵 ') + TK.missions.enemyCount(g.mission, pick, g.foes.length) + '両') + '</p><p class="dim">報酬 ' + yen(g.reward) + '（与えたダメージに応じて加算、敵1両分で ' + yen(D.KILL_PAY(pick)) + '。' + '階級で ' + Math.round(K.rank().bonus * 100) + '%増し）</p>' +
      '<h4>出撃する隊（' + (1 + team.length) + '両）</h4>' + seats() +
      '<button class="cGo" data-act="go">出撃</button></div></div>';
    return h;
  }

  // ---- 出撃する隊: 4両のカード。車両を変えるのは編成の画面（team_ui.js）
  function who(uid) { const h = K.holder(uid); return h === 'player' ? '自分' : h && h[0] === 'x' ? '8人戦の' + TK.scoreboard.call(+h.slice(1) + 3) : h ? (K.state().crew.find(c => c.uid === h) || {}).name : ''; }
  function seats() { return TK.teamUI.summary(null) + '<p class="dim">戦車は「ショップ」で買えます。</p>'; }

  // ---- 車庫: 持っている戦車を tier の段のカードで見て、選んで売る（部品は店と同じ）。車両は uid で区別する
  let gsel = '';
  let camoSee = null;                                  // 見ている迷彩（null は今の塗装、'' は元の塗装）
  function garage() {
    const s = K.state(), of = uid => K.tankOf(uid), mine = TK.byId[of(s.player).id];
    if (!of(gsel)) gsel = s.player;
    const cards = S.byTier(s.garage).flatMap(([label, list]) => list.map(g => ({ ids: [g.uid], tier: S.ROMAN.indexOf(label) })));
    const rider = uid => K.holder(uid) ? who(uid) : '', levels = g => TK.siegeUI.parts.levels(g);
    const pay = g => K.holder(g.uid) === 'player' ? null : S.sellPay(g);
    const list = shelf(cards, {
      sel: gsel, rest: '特別', vid: uid => of(uid).id, camo: uid => of(uid).camo, order: uid => S.power(TK.byId[of(uid).id]), tag: (c, uid) => rider(uid) || '空き', dim: () => false,
      foot: uid => { const g = of(uid), v = S.sellPay(g); return (v === null ? '限定車両（売れません）' : '売値 ' + yen(v)) + '<br>' + levels(g); }
    });
    const g = of(gsel), t = TK.byId[g.id], v = pay(g);
    const foot = '<small>乗る人: ' + esc(rider(g.uid) || 'なし') + '<br>' + levels(g) + '</small>' + (v !== null ? '<button class="cGo" data-act="sell" data-v="' + g.uid + '">売る ' + yen(v) + '</button>'
      : '<button class="cGo" disabled>' + (K.holder(g.uid) === 'player' ? '自分が乗っている車両は売れません' : '限定車両（売れません）') + '</button>');
    return '<h4>車庫（' + s.garage.length + '両）</h4><div class="shop"><div class="sList">' + list + '</div>' + detail(t, mine, foot + TK.mastery.info(g.id) + TK.camo.panel(g, camoSee, { see: 'camoSee', set: 'camoSet', buy: 'camoBuy' }), { camo: g.camo }) + '</div>';
  }

  // ---- 店: 国のタブ → tier の段 → カード（型違いは1枚にまとめる）。右に選んだ車両の絵と、今の自分の戦車との差
  const S = TK.SHOP;
  let nat = '', sel = '', chosen = {};               // chosen: カードごとに最後に選んだ型
  const img = (id, cls) => TK.SHOPIMG && TK.SHOPIMG[id] ? '<img class="' + (cls || '') + '" alt="" src="' + TK.SHOPIMG[id] + '">' : '';
  // 短い名前: 「九七式中戦車 チハ」は愛称だけ、「KV-1 重戦車 1941年型」「M26 パーシング」などは型の名前を残す
  const short = id => tname(id).replace(/ ?[（(].*$/, '').replace(/^.*式(中|軽|重)戦車 (?=[ァ-ヶー]{2,}$)/, '')
    .replace(/ (重戦車|中戦車|軽戦車|駆逐戦車|重自走砲)( .*)?$/, '').replace(/ (エイブラムス|パットン|シャーマン)$/, '');
  const price = id => D.PRICE[id].toLocaleString('ja-JP') + ' G';
  // ---- 店の部品（資金の店と勲章ショップで共用。図鑑でも使う）
  //  絞り込みの1行（横に送れる）。list = [[値, 名前]]
  const bar = (act, list, cur) => '<div class="sNat">' + list.map(([k, l]) => '<button data-act="' + act + '" data-v="' + k + '"' + (k === cur ? ' class="on"' : '') + '>' + l + '</button>').join('') + '</div>';
  //  tier の段に並べたカード。cards = [{ ids, tier }]（tier が負のものは tier の外の欄）
  //  o: sel・chosen（選んでいる型）, tag(card, id) 右上の印, foot(id) 値段の行, dim(id) 薄くする, order(id) 段の中の順, nation カードに国名を出す
  function shelf(cards, o) {
    const one = c => {
      const id = c.ids.includes(o.sel) ? o.sel : (o.chosen || {})[c.ids[0]] || c.ids[0], vid = o.vid ? o.vid(id) : id;   // vid: 車庫では id が uid
      const secret = o.hide && o.hide(vid);     // 図鑑の未発見: 絵は影だけ、名前は伏せる
      return '<div class="sCard' + (c.ids.includes(o.sel) ? ' on' : '') + (o.dim(id) ? ' dimc' : '') + (secret ? ' secret' : '') + '"><button class="sPick" data-act="pick" data-v="' + id + '">' + (secret ? '<div class="noImg">？</div>' : (o.shadow && o.shadow(id) ? TK.camo.shadow(vid) : TK.camo.img(vid, '', o.camo && o.camo(id))) || '<div class="noImg">画像なし</div>') +
        '<i>' + o.tag(c, id) + '</i><b>' + (secret ? '？？？' : short(vid)) + '</b>' + (o.nation ? '<small>' + TK.NATIONS[TK.byId[vid].nation] + '</small>' : '') + '</button>' +
        (c.ids.length > 1 ? '<div class="sVar">' + c.ids.map(v => '<button data-act="pick" data-v="' + v + '"' + (v === id ? ' class="on"' : '') + '>' + short(v) + '</button>').join('') + '</div>' : '') +
        '<span>' + o.foot(id) + '</span></div>';
    };
    const line = (label, row) => row.length ? '<div class="sRow"><em>' + label + '</em><div class="sCards">' + row.sort((a, b) => o.order(a.ids[0]) - o.order(b.ids[0])).map(one).join('') + '</div></div>' : '';
    let h = '';
    for (let r = 0; r < S.ROMAN.length; r++) h += line(S.ROMAN[r], cards.filter(c => c.tier === r));
    const rest = cards.filter(c => c.tier < 0);
    return h + (rest.length ? '<h4>' + (o.rest || '自走砲・ロケット砲') + '</h4>' + line('', rest) : '');
  }
  function shop() {
    const s = K.state(), mine = TK.byId[K.tankOf(s.player).id];
    if (!nat) { const c = S.card(mine.id); nat = c ? c.tab : 'jp'; if (c) { sel = mine.id; chosen[c.ids[0]] = mine.id; } }
    const cards = S.cards.filter(c => nat === 'all' || c.tab === nat);
    if (!cards.some(c => c.ids.includes(sel))) sel = cards[0].ids[0];
    const has = id => s.garage.filter(g => g.id === id).length;
    const top = TK.siege.tierCap() + 1, over = id => !has(id) && S.tierOf(id) > top, need = id => 'tier ' + S.ROMAN[S.tierOf(id) - 1] + ' の戦車を持つ';
    const list = shelf(cards, {
      sel, chosen, nation: nat === 'all', order: id => D.PRICE[id], tag: c => c.role, dim: id => over(id) || !has(id) && s.money < D.PRICE[id], shadow: over,
      foot: id => { const n = has(id); return (n ? '所持' + (n > 1 ? ' ' + n + '両' : '') + '・' : over(id) ? need(id) + 'と・' : '') + price(id); }
    });
    const t = TK.byId[sel];
    const buy = over(t.id) ? '<button class="cGo" disabled>' + need(t.id) + 'と買えます（' + price(t.id) + '）</button>'
      : '<button class="cGo" data-act="buy" data-v="' + t.id + '"' + (s.money < D.PRICE[t.id] ? ' disabled' : '') + '>買う ' + price(t.id) + '</button>';
    return '<p class="dim">買えるのは、持っている車両の1つ上の tier まで（今は tier ' + S.ROMAN[Math.min(S.ROMAN.length - 1, top)] + ' まで）。</p>' +
      bar('nat', [['all', 'すべて']].concat(S.TABS), nat) + '<div class="shop"><div class="sList">' + list + '</div>' +
      detail(t, mine, buy, { shadow: over(t.id) }) + '</div>';
  }
  // 差は、良くなる方を緑、悪くなる方を赤。装填は小さいほど良い
  //  o.camo: 塗った色の絵、o.shadow: まだ買えない車両（影だけ）
  function detail(t, mine, foot, o) {
    const front = v => Math.round((v.armor[0] + v.armor[3]) / 2), side = v => Math.round((v.armor[1] + v.armor[4]) / 2);
    const row = (label, value, diff, less) => {
      const d = diff === null ? '' : diff === 0 ? '<u>±0</u>' : '<u class="' + ((diff > 0) !== !!less ? 'up' : 'down') + '">' + (diff > 0 ? '+' : '') + diff + '</u>';
      return '<tr><th>' + label + '</th><td>' + value + '</td><td>' + d + '</td></tr>';
    };
    const a = t.arty, direct = !a && !mine.arty;
    let rows = a ? row('威力', TK.ARTY_HIST.dmg(a) + (a.n ? ' ×' + a.n : ''), null) + row('爆風', a.hr + 'm', null) + row('射程', a.min + '〜' + a.max + 'm', null)
      : row('火力', t.dmg, direct ? t.dmg - mine.dmg : null);
    rows += row('装填(秒)', t.reload.toFixed(1), Math.round((t.reload - mine.reload) * 10) / 10, true);
    if (!a) rows += row('貫徹', t.pen, direct ? t.pen - mine.pen : null);
    if (t.atgm) rows += row('射程', t.atgm.min + '〜' + Math.min(t.atgm.max, t.atgm.speed * 10) + 'm', null);
    rows += row('耐久', t.hp, t.hp - mine.hp) + row('正面装甲', front(t), front(t) - front(mine)) + row('側面装甲', side(t), side(t) - side(mine)) + row('速さ', TK.heli.kmh(t, t.kmh), TK.heli.kmh(t, t.kmh) - TK.heli.kmh(mine, mine.kmh));
    const note = [TK.NUKE.ids[t.id] ? TK.NUKE.text : '', t.flameAlt ? '75mm砲と火炎放射器。切り替えは弾のボタンか Q キー。火炎は' + t.flameAlt.range + 'mまで、装甲に関係なく効き、当たった相手は少しの間燃える。壁の向こうには届かない' : '', t.jet ? '砲は無い。撃つと前へ' + t.jet.range + 'mのジェット噴射。地雷・ゴリアテ・パンジャンドラムを吹き飛ばすが、戦車にはほとんど効かない' : '', t.msl ? '機関砲と誘導ミサイル' + t.msl.n + '発（使い切り）。切り替えは弾のボタンか Q キー。ミサイルは停車して撃ち、当たるまで照準を合わせ続ける' : '', t.atgm ? '誘導ミサイル: 停車して撃ち、当たるまで照準を合わせ続ける。' + t.atgm.min + 'm より近いと不発' : '', a ? '曲射: 照準した地点へ撃ちます' : t.id === 'grille' ? '直射の自走砲（曲射はしません）' : '', t.arc ? '砲が振れるのは左' + t.arc[0] + '°・右' + t.arc[1] + '°（外は車体ごと向く）' : ''].filter(Boolean).join('。');
    return '<div class="sSide">' + (o && o.shadow ? TK.camo.shadow(t.id, 'big') : TK.camo.img(t.id, 'big', o && o.camo)) + '<b>' + t.name + '</b><small>' + TK.NATIONS[t.nation] + '・' + t.year + '年・今の ' + short(mine.id) + ' との差</small>' +
      '<table>' + rows + '</table>' + (note ? '<small>' + note + '</small>' : '') +
      foot + '</div>';
  }

  // 覚えた技と、次に覚える技
  function skills(lv, label) {
    const all = TK.smartAI.SKILLS, got = all.filter(k => lv >= k[1]), next = all.find(k => lv < k[1]);
    return '<small>' + label + ': ' + got.map(k => k[2]).join('・') + '</small>' + (next ? '<small class="dim">次の技: Lv' + next[1] + '「' + next[2] + '」</small>' : '');
  }

  // ---- 仲間: 経験値と階位、雇う・別れる
  function crew() {
    const s = K.state();
    let h = '<p class="dim">仲間はステージをクリアすると加わります（自分を含めて4両まで）。乗る戦車は「出撃」の画面で選びます。</p><div class="cGrid">';
    for (const c of s.crew) {
      const lv = K.level(c), sk = D.skill(lv), far = K.xpKey(K.rides(c)) === 'xp2';
      const bar = (label, key) => {
        const xp = c[key] || 0, l = D.levelOf(xp), lo = D.xpOf(l), hi = D.nextXp(l), pct = hi === Infinity ? 100 : (xp - lo) / (hi - lo) * 100;
        return '<div class="merit"><small>' + label + ' Lv' + l + '</small><em><i style="width:' + pct + '%"></i></em><small>' + (hi === Infinity ? '最高の階位' : '次まで ' + (hi - xp)) + '</small></div>';
      };
      h += '<div class="card"><b>' + esc(c.name) + '　Lv' + lv + '</b>' + bar('戦車などの近距離', 'xp') + bar('自走砲・ロケット砲', 'xp2') +
        '<small>狙いのずれ ' + Math.round(sk.aim * 100) + '%・装填 ' + Math.round(sk.reload * 100) + '%・判断 ' + Math.round(sk.react * 100) + '%</small>' +
        // 技は戦車に乗ったときに使うもの。自走砲などに乗っていても、近距離の階位の分を出す
        (far ? skills(D.levelOf(c.xp || 0), '戦車で使う技') : skills(lv, '覚えた技')) +
        '<small>戦車: ' + (c.tank ? tname(K.tankOf(c.tank).id) : 'なし') + '　出撃 ' + c.battles + '回・撃破 ' + c.kills + '両</small>' +
        (!c.tank ? '<small class="warn">戦車が選ばれていないので留守番です</small>' : K.aiCanRide(K.tankOf(c.tank).id) ? '' : '<small class="warn">この車両は AI が乗れないので留守番です</small>') + '</div>';
    }
    for (const m of D.CREW) if (!s.crew.some(c => c.name === m.name)) h += '<div class="card dimc"><b>' + m.name + '</b><small>' + m.after + '面をクリアすると加わります</small></div>';
    return h + '</div>';
  }

  // 通信の部屋の参加者には、店（購入・車庫・改造）だけを出す。出撃するのは部屋主
  const guest = () => !!TK.net && TK.net.session.state.role === 'guest';
  const GUEST_TABS = ['shop', 'medal', 'garage', 'mod', 'team'];
  // 勲章ショップは、迎撃戦が開いてから（通信の部屋では、開いていなくても使える）
  const medalOpen = () => K.state().cleared >= D.UNLOCK.siege || TK.netUI.inRoom();
  function draw() {
    if (guest() && !GUEST_TABS.includes(tab)) tab = 'shop';
    const body = tab === 'garage' ? garage() : tab === 'shop' ? TK.siegeUI.exchange() + shop() : tab === 'medal' ? TK.siegeUI.exchange() + TK.siegeUI.tradeView() : tab === 'mod' ? TK.siegeUI.modView() : tab === 'crew' ? crew() : tab === 'zukan' ? TK.zukan.view() : TK.teamUI.on() ? TK.teamUI.screen(null) : sortie();
    $('camp').classList.toggle('inShop', tab === 'shop' || tab === 'medal' || tab === 'garage' || tab === 'zukan');
    if (tab !== 'crew') TK.stock.loadImages(draw);
    keep($('camp'), () => { $('campBody').innerHTML = head() + body; });
    note = '';
    // 図鑑だけを開いている時は、見出しを図鑑にして、下は「メニューへ」だけ
    const z = tab === 'zukan', solo = inStore() || tab === 'team';
    document.querySelector('#camp h1').textContent = z ? '図鑑' : inStore() ? 'ショップ' : tab === 'team' ? '編成' : 'キャンペーン';
    for (const b of document.querySelectorAll('#camp .cFoot [data-act=xfer], #camp .cFoot [data-act=reset]')) b.hidden = z || solo;
    TK.netUI.backLabel('camp');
    if (solo && from) for (const b of document.querySelectorAll('#camp [data-act=menu]')) b.textContent = '前の画面へ';
    const on = document.querySelector('#camp .stg.on'); if (on) on.scrollIntoView({ block: 'nearest' });
  }

  // 改造した戦車は、消えるものと戻る勲章を確かめてから売る
  function sell(uid) {
    const g = K.tankOf(uid), used = g ? TK.siege.spent(g) : 0;
    if (!used) return K.sell(uid);
    const back = TK.siege.refund(g), pay = TK.SHOP.sellPay(g);
    if (pay === null) return K.sell(uid);
    TK.ask(tname(g.id) + ' は勲章で改造しています。売ると改造は消えます。使った勲章 ' + used + ' のうち、戻るのは半分の ' + back + ' です。売値は ' + yen(pay) + ' です。', '売る', () => {
      const r = K.sell(uid);
      note = typeof r === 'string' ? r : tname(g.id) + ' を売りました。勲章が ' + back + ' 戻りました（持っている数 ' + K.state().medals + '）。';
      draw();
    });
    return true;
  }

  function act(a, v, el) {
    if (tab === 'team' && a === 'teamBack') a = 'menu';      // 編成だけの画面の「戻る」は、前の画面へ
    let r = true;
    let top = -1;
    if (a === 'tab') { tab = v; TK.siegeUI.tuneReset(); TK.teamUI.reset(); }
    else if (a === 'store') { const last = tab; from = () => open(last); tab = 'shop'; TK.siegeUI.tuneReset(); TK.teamUI.reset(); }
    else if (tab === 'medal' && ['nat', 'kind', 'pick', 'trade'].includes(a)) r = TK.siegeUI.tradeAct(a, v);
    else if (TK.teamUI.ACTS.includes(a)) { const x = TK.teamUI.act(a, v, $('camp')); r = x.r; top = x.top; }
    else if (a === 'nat') nat = v;
    else if (a === 'xchg') r = TK.siege.exchange(+v);
    else if (a === 'camoSee') camoSee = v;
    else if (a === 'camoBuy') { r = TK.camo.buy(v); if (r === true) r = TK.camo.set(gsel, v); }
    else if (a === 'camoSet') r = TK.camo.set(gsel, v);
    else if (a === 'znat' || (a === 'pick' && tab === 'zukan')) TK.zukan.act(a, v);
    else if (a === 'pick' && tab === 'garage') { gsel = v; camoSee = null; }
    else if (a === 'pick') { sel = v; chosen[S.card(v).ids[0]] = v; }
    else if (a === 'stage') pick = +v;
    else if (a === 'go') { if (guest()) return; close(); TK.game.start(K.battleOpt(pick)); return; }
    else if (a === 'open' || a === 'back' || a === 'mod') { const x = TK.siegeUI.tuneAct(a, v, $('camp')); r = x.r; top = x.top; }
    else if (a === 'buy') { r = K.buy(v); if (typeof r !== 'string') note = tname(v) + ' を買いました。出撃画面で乗る人を選べます。'; }
    else if (a === 'sell') r = sell(v);
    else if (a === 'reset') TK.ask('キャンペーンを最初からやり直しますか？ 資金・戦車・仲間はすべて消えます（ほかのモードもまた閉じます）', 'やり直す', () => { K.reset(); TK.siegeUI.tuneReset(); pick = 0; draw(); });
    else if (a === 'xfer') TK.transferUI.open(() => { TK.siegeUI.tuneReset(); pick = Math.min(K.state().cleared, D.STAGES.length - 1); draw(); });
    else if (a === 'menu') { const back = (inStore() || tab === 'team') && from; close(); if (back) back(); else if (TK.netUI.inRoom()) TK.netUI.open(); else TK.game.toMenu(); return; }
    if (typeof r === 'string') note = r;
    draw();
    if (top >= 0) $('camp').scrollTop = top;
  }
  function init() {
    const box = $('camp');
    box.addEventListener('click', e => { const b = e.target.closest('button[data-act]'); if (b && !b.disabled) act(b.dataset.act, b.dataset.v, b); });
  }

  // ---- 結果: 報酬・昇進・仲間の成長
  function result(r) {
    const L = ['基本報酬 ' + yen(r.base) + '　撃破 ' + r.kills + '両（うち自分 ' + r.myKills + '両）', '与ダメージ報酬 ' + yen(r.dmgPay) + '（敵 ' + r.dealt.toFixed(1) + '両分、うち自分 ' + r.myDealt.toFixed(1) + '両分）', '受け取り ' + yen(r.pay) + (r.bonus > 1 ? '（階級で ' + Math.round((r.bonus - 1) * 100) + '%増し）' : '')];
    if (r.gift) L.unshift('★ 全クリア報酬: ' + TK.byId[K.REWARD].name + ' と ' + TK.byId.oi_k.name + ' を手に入れました（車庫に入っています）');
    if (r.promoted) L.push('★ ' + r.promoted + ' に昇進！');
    for (const n of r.joined || []) L.push('★ ' + n + ' が仲間に加わった（出撃画面で戦車を選べます）');
    for (const c of r.crew) L.push(c.name + '　経験 +' + c.gain + (c.lv > c.lv0 ? '　★ Lv' + c.lv + ' に上がった' : '　Lv' + c.lv) + (c.dead ? '（撃破された）' : '') + (c.vet && c.vet.length ? '　★ ' + c.vet.join('、') : ''));
    if (r.firstClear && r.allClear) L.push('★ 全ステージ制覇！');
    else if (r.firstClear) L.push('次のステージが開きました');
    const NAME = { net: '通信プレイ', history: '史実モード', siege: '迎撃戦', sandbox: 'サンドボックス' };
    if (r.firstClear) for (const [m, n] of Object.entries(D.UNLOCK)) if (n === K.state().cleared) L.push('★ ' + NAME[m] + ' が遊べるようになった（メニューから）');
    L.push(...TK.mastery.lines(r.mastery));
    return L.map(esc).join('<br>');
  }

  return { open, close, init, result, draw, seats, stats, bar, shelf, detail, keep };
})();
