// 戦車戦 - 迎撃戦の画面（出撃・交換・改造）と、戦いのあとの結果の表示
window.TK = window.TK || {};

TK.siegeUI = (function () {
  const S = TK.siege, K = TK.campaign, $ = id => document.getElementById(id);
  let tab = 'sortie', note = '', nat = 'all';                       // nat: 勲章ショップの国の絞り込み
  let home = 'sortie';                                             // この画面の入口: 'sortie' は迎撃戦、'front' は8人戦
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const stats = t => '貫徹 ' + t.pen + '・正面 ' + Math.round(t.armor[3]) + '・耐久 ' + t.hp + '・' + TK.heli.kmh(t, t.kmh) + 'km/h・装填 ' + t.reload.toFixed(1) + '秒';

  // 迎撃戦がまだ開いていない人（通信の部屋から勲章ショップに来た人）には、出撃を出さない
  const locked = () => K.state().cleared < TK.CAMPAIGN.UNLOCK.siege;
  // 通信の部屋の参加者にも出撃は出さない（出撃するのは部屋主）
  const guest = () => !!TK.net && TK.net.session.state.role === 'guest';
  const noSortie = () => guest() || locked();
  function open(t) {
    if (t === 'sortie' || t === 'front') { home = t; TK.teamUI.reset(); }
    if (t) tab = t;
    else if (tab === 'sortie' || tab === 'front') tab = home;
    TK.siege.claim();                                 // 400 で勝ったことがある保存には、ここで超重戦車を渡す
    K.state();
    if (S.settle()) note = '前の戦いを途中で抜けたので、達人ゲージが下がりました';
    $('menu').hidden = true; $('result').hidden = true; $('siege').hidden = false;
    draw();
  }
  function close() { $('siege').hidden = true; tuneReset(); TK.teamUI.reset(); }

  function head() {
    const g = S.gauge();
    $('siege').querySelector('h1').textContent = home === 'front' ? '8人戦' : '迎撃戦';
    // 8人戦のゲージはモードごとに下に出す
    return '<div class="cHead">' + (home === 'front' ? '<div></div>' : '<div><b class="rank">' + S.TIER_NAME[S.tier(g)] + '</b> 達人ゲージ ' + g + '／' + S.GAUGE.max + '<div class="merit"><em><i style="width:' + g / S.GAUGE.max * 100 + '%"></i></em></div></div>') +
      '<div class="money">勲章 ' + S.medals() + '</div></div>' +
      '<div class="cTabs">' + [[home, '出撃'], ['shop', 'ショップ'], ['mod', '改造']].filter(t => t[0] !== home || !noSortie()).map(([k, l]) => '<button data-act="' + (k === 'shop' ? 'store' : 'tab') + '" data-v="' + k + '"' + (tab === k ? ' class="on"' : '') + '>' + l + '</button>').join('') + '</div>' +
      (note ? '<p class="cNote">' + esc(note) + '</p>' : '');
  }
  // 交換所（資金 → 勲章）。勲章ショップと、キャンペーンの購入の画面に出す
  function exchange() {
    if (!S.exchangeOpen()) return '';
    const money = K.state().money, can = Math.floor(money / S.RATE);
    return '<div class="card xchg"><b>交換所</b><small>資金 ' + S.RATE.toLocaleString() + ' G → 勲章 1 枚（戻せません）　資金 ' + money.toLocaleString() + ' G・勲章 ' + S.medals() + ' 枚</small><div class="sNat">' +
      [[1, '1枚'], [10, '10枚'], [can, '全部（' + can + '枚）']].map(([n, l]) => '<button data-act="xchg" data-v="' + n + '"' + (can < Math.max(1, n) ? ' disabled' : '') + '>' + l + '</button>').join('') + '</div></div>';
  }
  // 達人ゲージ → 勲章。押し間違えないように、もう一度確かめる
  let lowering = false, fLowering = false, pure = false;      // pure: 8対8を勲章強化なしで出撃する
  function frontLowerBox() {
    const g = S.front('zone'), can = g >= S.DOWN, m = S.frontDownGain();
    return '<button class="uReset" data-act="fdown" data-v="ask"' + (can ? '' : ' disabled') + '>8対8の達人ゲージを ' + S.DOWN + ' 下げて勲章 ' + m + ' 枚に換える</button>' +
      (fLowering && can ? '<div class="uAsk"><div><p>8対8の達人ゲージ <b>' + g + ' → ' + (g - S.DOWN) + '</b></p><p>勲章 <b>+' + m + '</b></p>' +
        '<div class="row"><button data-act="fdown" data-v="keep">やめる</button><button class="danger" data-act="fdown" data-v="yes">換える</button></div></div></div>' : '');
  }
  function lowerBox() {
    const can = S.gauge() >= S.DOWN, m = S.downGain();
    return '<button class="uReset" data-act="down" data-v="ask"' + (can ? '' : ' disabled') + '>達人ゲージを ' + S.DOWN + ' 下げて勲章 ' + m + ' 枚に換える</button>' +
      (lowering && can ? '<div class="uAsk"><div><p>達人ゲージ <b>' + S.gauge() + ' → ' + (S.gauge() - S.DOWN) + '</b></p><p>勲章 <b>+' + m + '</b></p>' +
        '<div class="row"><button data-act="down" data-v="keep">やめる</button><button class="danger" data-act="down" data-v="yes">換える</button></div></div></div>' : '');
  }
  // 8人戦: 出撃する8両を先に出し、下にモードごとの「説明・ゲージ・出撃・難易度」を並べる
  const MODE = [
    ['hold', '防衛線', '南の奥の司令部を守る。防衛線は3重（壁・門・砲台）で、北から来る敵に外側から順に破られていく。5波を守り切れば勝ち、司令部を壊されたら負け。復活は隊全体で15回まで。耐えた波が多いほど勲章が増える（3波以上耐えるとゲージが上がる）。'],
    ['assault', '侵攻戦', '敵の司令部を4つ壊す。3回やられたら終わり。'],
    ['zone', '陣取り戦', '8対8。地点の過半数を1分半持ち続けた側の勝ち。決まらなければ5分後のポイント。両軍とも復活する。'],
    ['beacon', 'ビーコン戦', '8対8。中央のビーコンを拾って敵陣の奥の目印へ運べば勝ち。持つと足が遅くなり、撃破されるとその場に落ちる。5分で決まらなければ、敵陣の深くまで運んだ側の勝ち。'],
    ['core', '司令部戦', '8対8。敵の司令部のシールドを割ると、20秒だけ司令部を撃てる。司令部の耐久を削り切ればその場で勝ち。5分たったら与えたダメージが多い方の勝ち。'],
    ['dm', 'デスマッチ', '8対8。5分で撃破した数が多い方の勝ち。先に40両撃破すればその場で勝ち。'],
    ['train', '装甲列車戦', '8対8。線路の装甲列車に乗ると敵陣へ走り出す（乗れるのは1両、乗り手は列車の砲を撃つ）。敵陣の端まで走らせれば勝ち。5分で決まらなければ、突破した関門の数、次に進んだ距離。']
  ];
  // 出撃する8両の、空いている枠の数
  const vacant = () => K.eight().filter(x => !x.g).length;
  function frontTab() {
    if (!K.state().extra && K.eightOwned() >= 8) K.fillEight();      // 前の保存は、最初に1回だけ自動で埋める
    const n = vacant();
    let h = '<h4>出撃する隊（8両）</h4>' + TK.teamUI.summary(null, true) +
      (n ? '<p class="cNote">' + (K.eightOwned() < 8 ? '車両が8両そろっていません（今 ' + K.eightOwned() + '両。仲間の AI が乗れない車両は数えません）。' : 'あと ' + n + ' 枠が空いています。8両そろえると出撃できます（AI が乗れないミサイル・火炎・ヘリなどは、自分が乗ると数に入ります）。') + '</p>' + (K.eightOwned() >= 8 ? '<button class="tEdit" data-act="fill8">空いた枠を自動で埋める</button>' : '') : '') +
      TK.game.markLegend() + '<p class="dim">難易度を選ぶ出撃は、その数字以上で勝つと選べるようになります。勲章と経験は入り、達人ゲージは変わりません。連勝すると難易度より強い敵が、連敗すると弱い敵が出ます。</p>' +
      '<p id="siegeWait" class="cNote" hidden></p>';
    const gauge = (m, note) => {
      const g = S.front(m), run = S.streak(m);
      return '<div class="fGauge">達人ゲージ ' + g + (g > S.FRONT_MAX ? '' : '／' + S.FRONT_MAX) + note + (Math.abs(run) >= 2 ? '　' + Math.abs(run) + (run > 0 ? '連勝中' : '連敗中') : '') +
        '<div class="merit"><em><i style="width:' + Math.min(100, g / S.FRONT_MAX * 100) + '%"></i></em></div></div>';
    };
    const go = (m, name) => '<button class="cGo" data-act="front" data-v="' + m + '">' + name + 'に出撃</button>' +
      '<div class="sNat"><span class="dim">難易度を選んで出撃</span>' + S.FRONT_LEVELS.map(l => '<button data-act="front" data-v="' + m + '" data-l="' + l + '">' + (S.frontWon(m) >= l ? l : '🔒' + l) + '</button>').join('') + '</div>';
    // 8対8の4つはゲージが共通なので、1つの枠にまとめる
    const modes = MODE;
    const duel = modes.filter(x => TK.front.duel(x[0]));
    for (const [m, name, text] of modes) if (!TK.front.duel(m)) h += '<div class="card fMode"><h4>' + name + '</h4><p class="dim">' + text + '</p>' + gauge(m, '') + go(m, name) + '</div>';
    if (duel.length) h += '<div class="card fMode"><h4>8対8</h4>' + gauge(duel[0][0], '（' + duel.length + 'つのルールで共通）') + frontLowerBox() +
      '<div class="sNat"><button data-act="pure">勲章強化なし: ' + (pure ? 'オン' : 'オフ') + '</button><span class="dim">オンにすると、敵も味方も勲章強化を付けずに出撃する（ほかは普段と同じ）</span></div>' +
      duel.map(([m, name, text]) => '<div class="fRule"><h4>' + name + '</h4><p class="dim">' + text + '</p>' + go(m, name) + '</div>').join('') + '</div>';
    return h;
  }
  function sortie() {
    return '<p class="mGoal">' + TK.missions.KINDS.siege.goal + '</p>' +
      '<p class="dim">勝つとゲージが上がり、敵の数と質が増えて、もらえる勲章も増えます。負けたり途中で抜けたりすると少し下がります。敵の時代はゲージで決まり（自分の戦車は関係ありません）、上がるほど新しく強い戦車が混じります。</p>' +
      lowerBox() +
      '<h4>出撃する隊（' + (1 + K.team().length) + '両）</h4>' + TK.campaignUI.seats(K.state()) +
      '<p class="dim">駅前の地図は 出典: <a href="https://maps.gsi.go.jp/development/vt.html" target="_blank" rel="noopener" style="color:inherit">国土地理院ベクトルタイル</a> を加工して作成</p>' +
      '<p id="siegeWait" class="cNote" hidden></p>' +
      '<button class="cGo" data-act="go">出撃</button>' +
      '<h4>難易度を選んで出撃</h4><p class="dim">その数字以上のゲージで勝つと選べるようになります。勲章と経験は入り、達人ゲージは変わりません。</p>' +
      '<div class="sNat">' + S.LEVELS.map(l => '<button data-act="fixed" data-v="' + l + '"' + (S.won() >= l ? '>難易度 ' + l : ' disabled>🔒 ' + l) + '</button>').join('') + '</div>';
  }
  const KIND = { zsu234: '対空戦車', gepard: '対空戦車', type87aa: '対空戦車', m163: '対空戦車', otomatic: '対空戦車', s2s38: '対空戦車', m3a2: '歩兵戦闘車', bmpt: '戦車支援戦闘車', progvev: '地雷処理車', bmp1: '歩兵戦闘車', warrior: '歩兵戦闘車', ajax: '偵察戦闘車', grille: '自走歩兵砲' };
  const kindName = t => KIND[t.id] ? KIND[t.id] : t.atgm ? 'ミサイル車' : t.arty ? (t.arty.n ? 'ロケット砲' : '自走砲') : t.foe === 'wheeled' || t.id === 'centauro' ? '装輪戦車' : t.casemate ? '駆逐戦車・突撃砲' : '戦車';
  // 兵種 → 国で絞り、tier の段に並べる（資金の店と同じ形。部品は campaign/ui.js）
  let kind = 'all', msel = '';
  function trade() {
    const U = TK.campaignUI, SH = TK.SHOP, all = S.medalShop(), tiers = SH.medalTiers(all), have = new Set(K.state().garage.map(g => g.id));
    const kinds = SH.KINDS.filter(([k]) => all.some(t => SH.kindOf(t.id) === k));
    const ofKind = all.filter(t => kind === 'all' || SH.kindOf(t.id) === kind);
    const nats = SH.TABS.filter(([k]) => ofKind.some(t => SH.natOf(t.id) === k));
    if (nat !== 'all' && !nats.some(x => x[0] === nat)) nat = 'all';
    const list = ofKind.filter(t => nat === 'all' || SH.natOf(t.id) === nat);
    const order = (a, b) => tiers[a.id] - tiers[b.id] || S.price(a.id) - S.price(b.id) || SH.power(a) - SH.power(b);
    if (!list.some(t => t.id === msel)) msel = list.slice().sort(order)[0].id;
    const name = k => SH.KINDS.find(x => x[0] === k)[1];
    const cap = S.tierCap(), over = id => tiers[id] > cap, need = id => 'tier ' + SH.ROMAN[tiers[id]] + ' の戦車を持つと交換';
    const can = id => S.released(id) && !over(id) && S.medals() >= S.price(id);
    const locked = id => !have.has(id) && (!S.released(id) || over(id));     // まだ交換できない車両は影だけ
    const cards = U.shelf(list.map(t => ({ ids: [t.id], tier: tiers[t.id] })), {
      shadow: locked,
      sel: msel, nation: nat === 'all', order: id => S.price(id) * 1e6 + SH.power(TK.byId[id]),
      tag: (c, id) => kind === 'all' ? name(SH.kindOf(id)) : TK.ERAS[TK.byId[id].era], dim: id => !have.has(id) && !can(id),
      foot: id => have.has(id) ? '車庫にあります' : (over(id) ? need(id) + '可・' : '') + (S.released(id) ? '' : S.needs(id) + '面で解放・') + '勲章 ' + S.price(id)
    });
    const t = TK.byId[msel], p = S.price(t.id), mine = TK.byId[K.tankOf(K.state().player).id];
    const foot = '<small>' + TK.ERAS[t.era] + '・' + (SH.kindOf(t.id) === 'etc' ? kindName(t) : name(SH.kindOf(t.id))) + '</small>' + (have.has(t.id) ? '<button class="cGo" disabled>車庫にあります</button>'
      : !S.released(t.id) ? '<button class="cGo" disabled>' + S.needs(t.id) + '面をクリアすると交換できます（勲章 ' + p + '）</button>' + (over(t.id) ? '<small>' + need(t.id) + 'できます</small>' : '')
      : over(t.id) ? '<button class="cGo" disabled>' + need(t.id) + 'できます（勲章 ' + p + '）</button>'
      : '<button class="cGo" data-act="trade" data-v="' + t.id + '"' + (S.medals() >= p ? '>交換 勲章' + p : ' disabled>勲章が足りません（勲章' + p + '）') + '</button>');
    return '<p class="dim"><span class="long">資金の店に無い車両を勲章と交換します。</span>交換できるのは持っている車両の tier まで（今は tier ' + SH.ROMAN[cap] + ' まで）。tier は兵種の中での目安・交換した車両は売れません。</p>' +
      U.bar('kind', [['all', 'すべて']].concat(kinds), kind) + U.bar('nat', [['all', 'すべて']].concat(nats), nat) +
      '<div class="shop"><div class="sList">' + cards + '</div>' + U.detail(t, mine, foot, { shadow: locked(t.id) }) + '</div>';
  }
  // 勲章ショップの操作（画面は campaign/ui.js の店の中）
  function tradeAct(a, v) {
    if (a === 'kind') kind = v; else if (a === 'pick') msel = v; else if (a === 'nat') nat = v;
    else { const r = S.trade(v); return typeof r === 'string' ? r : TK.byId[v].name + ' を車庫に入れました。出撃の画面で乗る人を選べます。'; }
    return true;
  }
  // 改造: カードの一覧 → カードを押すと、その車両の改造の操作画面。キャンペーンの画面の「改造」でも同じものを使う
  let tuned = '', listTop = 0, asking = false;                        // tuned: 開いている車両の uid、listTop: 一覧の縦の位置
  const image = (id, cls, camo) => TK.camo.img(id, cls, camo);
  // 改造を反映した性能
  function tunedStats(g) {
    const t = TK.byId[g.id], m = TK.combat.modSpec(t, S.totalMod(g) || {}), kmh = t.kmh * (t.speedRoad ? m.speedRoad / t.speedRoad : 1);
    const hit = m.arty ? (TK.NUKE.ids[t.id] ? '核砲弾つき・' : '') + '威力 ' + TK.ARTY_HIST.dmg(m.arty) + (m.arty.n ? '×' + m.arty.n : '') + '・貫徹 ' + Math.round(m.pen) + '・正面 ' + Math.round(t.armor[3]) : '威力 ' + Math.round(m.dmg) + '・貫徹 ' + Math.round(m.pen) + '・正面 ' + Math.round(t.armor[3]);
    return hit + '・耐久 ' + m.hp + '・' + Math.round(TK.heli.kmh(t, kmh)) + 'km/h・装填 ' + m.reload.toFixed(1) + '秒';
  }
  const levels = g => Object.entries(S.UPGRADES).filter(([k]) => k !== 'ammo' || S.ammoMax(g.id)).map(([k, u]) => u.name + ' ' + S.level(g, k)).join('・');
  // どこで勲章がもらえるか
  function source() {
    const need = TK.CAMPAIGN.UNLOCK.siege;
    return '<p class="cNote">勲章は迎撃戦で獲得できます（史実モードの初回クリアでももらえます）。' + (K.state().cleared < need ? '迎撃戦はキャンペーンの' + need + '面をクリアすると遊べます。' : '') + '　持っている勲章 ' + S.medals() + '</p>';
  }
  function mod() {
    const open = tuned && K.tankOf(tuned);
    if (open) return tune(open);
    let h = source() + '<p class="dim">車両を選ぶと改造できます。性能は改造を反映した値です。</p>';
    // お気に入りと並べ方は、編成の画面と共通
    const U = TK.teamUI, garage = K.state().garage, fav = U.favs(), star = U.starring(), starred = garage.filter(g => fav.includes(g.id));
    h += '<button class="tEdit" data-act="tStar">' + (star ? '★ 選び終わる' : '☆ お気に入りを選ぶ') + '</button>' + (star ? '<p class="cNote">車両を押すと、お気に入りに出し入れできます。</p>' : '') + U.sortChips('tSort');
    for (const [label, list] of (starred.length ? [['★ お気に入り', [].concat(...U.arrange(starred).map(x => x[1]))]] : []).concat(U.arrange(garage))) {
      h += '<div class="sRow">' + (label ? '<em>' + label + '</em>' : '') + '<div class="mList">';
      for (const g of list)
        h += '<button class="sCard mCard" data-act="' + (star ? 'tFav" data-v="' + g.id : 'open" data-v="' + g.uid) + '">' + image(g.id, '', g.camo) + '<b>' + (fav.includes(g.id) ? '★ ' : '') + TK.byId[g.id].name + '</b><small>' + tunedStats(g) + '</small><span>' + levels(g) + '</span></button>';
      h += '</div></div>';
    }
    return h;
  }
  // 改造の画面の性能の一覧。[名前, 値, 文字, ゲージの長さ, ゲージの目盛り, 右のボタンで上げる項目]。値はどれも modSpec の結果から出す
  //  各行には、項目ごとの「上げた後」を隠して置き、ボタンに乗せた（スマホは1回押した）項目のものだけを CSS で出す
  const KMH = (t, m) => TK.heli.kmh(t, t.kmh * (t.speedRoad ? m.speedRoad / t.speedRoad : 1));
  const one = v => String(Math.round(v * 10) / 10), whole = v => String(Math.round(v));
  const statRows = t => [
    ['装填(秒)', (t, m) => m.reload, v => v.toFixed(2), v => 60 / v, 30, 'reload'],
    ...(t.arty ? [['威力', (t, m) => TK.ARTY_HIST.dmg(m.arty), one, null, 2600, 'power']] : [['貫徹', (t, m) => m.pen, whole, null, 1000, 'power'], ['威力', (t, m) => m.dmg, one, null, 120, '']]),
    ['耐久', (t, m) => m.hp, one, null, 500, 'armor'],
    ['速度km/h', KMH, one, null, 100, 'speed'],
    ['正面装甲', t => Math.round(t.armor[3]), whole, null, 1000, null]
  ];
  let step = 1, armed = '';                            // step: 一度に上げる段数、armed: スマホで1回押して差を出している項目
  function tune(g) {
    const t = TK.byId[g.id], mod = S.totalMod(g) || {}, rows = statRows(t).concat(S.ammoMax(g.id) ? [[t.msl ? 'ミサイル' : '核砲弾', (t, m) => m.msl ? m.msl.n : m.nukes, whole, null, 8, 'ammo']] : []), now = TK.combat.modSpec(t, mod);
    const next = {};
    for (const key of Object.keys(S.UPGRADES)) {
      const lv = S.level(g, key), max = S.maxOf(key, g);
      // 10段ずつのときは、勲章が足りる段数だけ上がる。1段も足りないときは、10段ぶんの見込みを出す
      let n = 0, left = S.medals();
      while (n < step && lv + n < max && left >= S.costOf(lv + n, g, key)) { left -= S.costOf(lv + n, g, key); n++; }
      if (!n) n = Math.min(step, max - lv);
      next[key] = { lv, n, spec: n ? TK.combat.modSpec(t, Object.assign({}, mod, { [key]: (mod[key] || 0) + n })) : now };
    }
    const button = key => {
      const x = next[key], name = S.UPGRADES[key].name;
      if (!x.n) return '<span class="uMax">' + name + ' ' + x.lv + '段<br>上限</span>';
      return '<button class="uUp' + (armed === key ? ' armed' : '') + (S.medals() < S.costOf(x.lv, g, key) ? ' poor' : '') + '" data-act="mod" data-k="' + key + '" data-v="' + g.uid + ':' + key + ':' + step + '">' +
        '<b>' + name + ' ' + x.lv + '段</b><span class="idle">+' + x.n + '段　勲章' + S.priceOf(x.lv, x.n, g, key) + '</span><span class="go">強化　勲章' + S.priceOf(x.lv, x.n, g, key) + '</span></button>';
    };
    let list = '';
    rows.forEach(([name, val, text, size, scale, key], i) => {
      const len = v => size ? size(v) : v, v = val(t, now), w = len(v);
      const after = Object.entries(next).map(([k, x]) => ({ k, y: val(t, x.spec) })).filter(a => text(a.y) !== text(v));
      const top = Math.max(scale, w, ...after.map(a => len(a.y))), p = x => (x / top * 100).toFixed(2) + '%';
      const bar = '<em><i style="width:' + p(w) + '"></i>' + after.map(a => '<i class="p-' + a.k + ' ' + (len(a.y) > w ? 'up' : 'down') + '" style="left:' + p(Math.min(w, len(a.y))) + ';width:' + p(Math.abs(len(a.y) - w)) + '"></i>').join('') + '</em>';
      const diff = after.map(a => '<u class="p-' + a.k + ' ' + (len(a.y) > w ? 'up' : 'down') + '">→ ' + text(a.y) + '</u>').join('');
      // 火力のボタンは、貫徹と威力の2行にまたがる
      const cell = key === '' ? '' : '<div class="uCell"' + (rows[i + 1] && rows[i + 1][5] === '' ? ' style="grid-row:span 2"' : '') + '>' + (key ? button(key) : '') + '</div>';
      list += '<span class="uName">' + name + '</span>' + bar + '<span class="uVal">' + text(v) + '</span><span class="uDiff">' + diff + '</span>' + cell;
    });
    const steps = [1, 10].map(n => '<button data-act="mod" data-v="' + g.uid + ':step:' + n + '"' + (step === n ? ' class="on"' : '') + '>' + n + '段ずつ</button>').join('');
    // リセット: 押すと確認の画面を重ねる。戻るのは7割だけだと大きく見せる
    const used = S.spent(g), back = S.resetBack(g);
    const reset = used ? '<button class="uReset" data-act="mod" data-v="' + g.uid + ':ask:0">強化をリセット（勲章の <b>7割</b> が戻る）</button>' : '';
    const popup = used && asking ? '<div class="uAsk"><div><p>' + t.name + ' の強化をすべてリセットします</p><p>戻るのは <b>7割</b> だけ</p>' +
      '<p>使った勲章 ' + used + ' → 戻る勲章 <b>' + back + '</b></p>' +
      '<div class="row"><button data-act="mod" data-v="' + g.uid + ':keep:0">やめる</button><button class="danger" data-act="mod" data-v="' + g.uid + ':reset:0">7割を受け取ってリセット</button></div></div></div>' : '';
    return '<button data-act="back">← 一覧へ戻る</button>' + source() + '<div class="card mTune">' + image(g.id, 'mImg', g.camo) + '<b>' + TK.byId[g.id].name + '</b>' + TK.mastery.info(g.id) + (TK.NUKE.ids[g.id] ? '<small>' + TK.NUKE.text + '</small>' : '') +
      (g.vet ? '<small>仲間の経験で付いた上乗せ（下の性能に入っています）: ' + Object.entries(g.vet).map(([k, v]) => S.UPGRADES[k].name + ' +' + v + '段').join('・') + '</small>' : '') + '<div class="sNat">' + steps + '</div><div class="uList">' + list + '</div></div>' + reset + popup;
  }
  const tuneReset = () => { tuned = ''; armed = ''; asking = false; };
  // 一覧と操作画面のボタン。r: 失敗の文、top: 描いた後に合わせる縦の位置（-1 はそのまま）
  function tuneAct(a, v, box) {
    if (a === 'open') { asking = false; tuned = v; armed = ''; listTop = box.scrollTop; return { r: true, top: 0 }; }
    if (a === 'back') { asking = false; tuned = ''; armed = ''; return { r: true, top: listTop }; }
    const [uid, key, n] = v.split(':');
    if (key === 'ask' || key === 'keep') { asking = key === 'ask'; armed = ''; return { r: true, top: -1 }; }
    if (key === 'reset') { asking = false; armed = ''; return { r: S.resetMods(uid), top: -1 }; }
    if (key === 'step') { step = +n; armed = ''; return { r: true, top: -1 }; }
    // カーソルを乗せられない端末では、1回目は差を出すだけ。同じボタンをもう一度押すと上げる
    if (!matchMedia('(hover:hover)').matches && armed !== key) { armed = key; return { r: true, top: -1 }; }
    armed = key;
    return { r: S.upgrade(uid, key, +n), top: -1 };
  }
  // 通信の部屋で準備がまだの人がいる間は、出撃を押せなくして名前を出す（押すと部屋の画面に戻されるだけなので）
  function refresh() {
    const p = $('siegeWait');
    if (!p || $('siege').hidden) return;
    const wait = TK.net ? TK.net.session.waiting() : [];
    p.hidden = !wait.length;
    p.textContent = wait.length ? '準備待ち: ' + wait.join('・') + '（部屋の画面で「出撃準備完了」を押してもらうと出撃できます）' : '';
    const short = home === 'front' && tab === 'front' && !!vacant();
    for (const b of $('siegeBody').querySelectorAll('[data-act="go"], [data-act="fixed"], [data-act="front"]'))
      b.disabled = !!wait.length || (b.dataset.act === 'fixed' && S.won() < +b.dataset.v) || (b.dataset.act === 'front' && (short || (b.dataset.l !== undefined && S.frontWon(b.dataset.v) < +b.dataset.l)));
  }
  function draw() {
    if (noSortie() && (tab === 'sortie' || tab === 'front')) tab = 'mod';
    if (tab === 'sortie' || tab === 'front') tab = home;
    $('siege').classList.toggle('inShop', false);
    TK.campaignUI.keep($('siege'), () => { $('siegeBody').innerHTML = head() + (tab === 'mod' ? mod() : TK.teamUI.on() ? TK.teamUI.screen(null) : tab === 'front' ? frontTab() : sortie()); });
    note = '';
    refresh();
    TK.netUI.backLabel('siege');
    TK.stock.loadImages(draw);
  }
  function act(a, v, el) {
    let r = true;
    let top = -1;                                     // 描いた後に合わせる縦の位置
    const was = lowering, fWas = fLowering; lowering = false; fLowering = false;
    if (a === 'tab') { tab = v; tuneReset(); TK.teamUI.reset(); }
    else if (TK.teamUI.ACTS.includes(a)) { const x = TK.teamUI.act(a, v, $('siege')); r = x.r; top = x.top; }
    else if (a === 'open' || a === 'back' || a === 'mod') { const x = tuneAct(a, v, $('siege')); r = x.r; top = x.top; }
    else if (a === 'xchg') r = S.exchange(+v);
    else if (a === 'down') { top = $('siege').scrollTop; if (v === 'ask') lowering = true; else if (v === 'yes' && was) r = S.lower(); }
    else if (a === 'fdown') { top = $('siege').scrollTop; if (v === 'ask') fLowering = true; else if (v === 'yes' && fWas) r = S.lowerFront(); }
    else if (a === 'pure') { top = $('siege').scrollTop; pure = !pure; }
    else if (a === 'store') { const back = home; close(); TK.campaignUI.open('medal', () => open(back)); return; }
    else if (a === 'go') { if (guest()) return; close(); TK.game.start(S.battleOpt()); return; }
    else if (a === 'front') { if (guest() || vacant()) return; close(); TK.game.start(S.frontOpt(v, el.dataset.l === undefined ? undefined : +el.dataset.l, pure && TK.front.duel(v))); return; }
    else if (a === 'fill8') K.fillEight();
    else if (a === 'fixed') { if (guest()) return; close(); TK.game.start(S.battleOpt({ level: +v })); return; }
    else if (a === 'seat') {
      if (el.value) r = K.assign(v, el.value);
      else { const c = K.state().crew.find(c => c.uid === v); if (c) { c.tank = null; K.save(); } }
    }
    else if (a === 'menu') { close(); if (TK.netUI.inRoom()) TK.netUI.open(); else TK.game.toMenu(); return; }
    if (typeof r === 'string') note = r;
    draw();
    if (top >= 0) $('siege').scrollTop = top;
  }
  function init() {
    const box = $('siege');
    box.addEventListener('click', e => { const b = e.target.closest('button[data-act]'); if (b && !b.disabled) act(b.dataset.act, b.dataset.v, b); });
    box.addEventListener('change', e => { const s = e.target.closest('select[data-act]'); if (s) act(s.dataset.act, s.dataset.v, s); });
  }
  function result(r) {
    if (r.daily) return TK.dailyUI.result(r);
    if (r.special === 'betelgeuse') TK.credits.play();      // 架空兵器群を初めて倒した（js/credits.js）
    if (r.front) {
      const F = [r.front === 'hold' ? '耐えた波 ' + r.waves : r.front === 'train' ? '突破した関門 味方 ' + r.score[0] + '　敵 ' + r.score[2] + '　進んだ距離 味方 ' + r.score[1] + '%　敵 ' + r.score[3] + '%' : r.front === 'dm' ? '撃破数 味方 ' + r.score[0] + '　敵 ' + r.score[1] : r.front === 'core' ? '司令部へのダメージ 味方 ' + r.score[0] + '　敵 ' + r.score[1] : r.front === 'beacon' ? '運んだ深さ 味方 ' + r.score[0] + '%　敵 ' + r.score[1] + '%' : r.front === 'zone' ? '得点 ' + r.score[0] + ' 対 ' + r.score[1] : '落とした司令部 ' + r.done + '/4', '自分: 撃破 ' + r.myKills + '両　与ダメージ 敵' + r.myDealt.toFixed(1) + '両分　／　味方全体の撃破 ' + r.kills + '両', '勲章 +' + r.gain + '（持っている数 ' + r.medals + '）', r.fixed ? '難易度 ' + r.level + '（達人ゲージは変わりません）' : { hold: '防衛線', assault: '侵攻戦', zone: '8対8', beacon: '8対8', core: '8対8', dm: '8対8', train: '8対8' }[r.front] + 'の達人ゲージ ' + r.before + ' → ' + r.gauge];
      if (r.bonus) F.push('功績値 ' + r.merit + '（占領・防衛・運搬などの働き。勲章に +' + r.bonus + '）');
      if (r.prize) F.push('表彰 ' + r.awards + 'つ（勲章に +' + r.prize + '）');
      if (r.lower !== undefined) F.push('部屋の難易度 ' + r.lower + ' が自分より低いので、上がり幅が小さくなりました');
      if (r.special) F.unshift('★ 報酬: ' + TK.byId[r.special].name + ' を手に入れました（車庫に入っています）');
      if (!r.fixed && Math.abs(r.streak) >= 2) F.push(r.streak > 0 ? r.streak + '連勝中　次は、難易度より手強い敵が出る' : -r.streak + '連敗中　次は、敵が少し弱くなる');
      if (r.pure) F.unshift('勲章強化なし（敵も味方も）');
      for (const c of r.crew) F.push(c.name + '　経験 +' + c.gain + (c.lv > c.lv0 ? '　★ Lv' + c.lv + ' に上がった' : '　Lv' + c.lv) + (c.vet && c.vet.length ? '　★ ' + c.vet.join('、') : ''));
      F.push(...TK.mastery.lines(r.mastery));
      return F.map(esc).join('<br>');
    }
    const L = ['撃破 ' + r.kills + '両　与ダメージ 敵' + r.dealt.toFixed(1) + '両分　／　第' + r.waves + '波まで', '勲章 +' + r.gain + '（持っている数 ' + r.medals + '）', r.fixed ? '難易度 ' + r.before + '（達人ゲージは変わりません）' : '達人ゲージ ' + r.before + ' → ' + r.gauge];
    if (r.lower !== undefined) L.push('部屋の難易度 ' + r.lower + ' が自分より低いので、達人ゲージの上がり幅が小さくなりました');
    if (r.gift) L.unshift('★ 報酬: ' + TK.byId[TK.siege.BOSS.reward].name + ' を手に入れました（車庫に入っています）');
    for (const c of r.crew) L.push(c.name + '　経験 +' + c.gain + (c.lv > c.lv0 ? '　★ Lv' + c.lv + ' に上がった' : '　Lv' + c.lv) + (c.vet && c.vet.length ? '　★ ' + c.vet.join('、') : ''));
    L.push(...TK.mastery.lines(r.mastery));
    return L.map(esc).join('<br>');
  }
  return { open, close, init, result, draw, refresh, tradeView: trade, tradeAct, claim: () => { S.claim(); }, modView: mod, exchange, tuneAct, tuneReset, parts: { image, tunedStats, levels } };
})();
