// 戦車戦 - 店の品ぞろえ（国 → tier → 1枚のカードに型違い）。敵の抽選・解放・値段の元（TK.TANKS）とは別の一覧
//  ここに書いた id だけが買える。railgun（史実モード全クリアの報酬）、牽引砲、トラック、半装軌車は載せない。ミサイル車は対戦車ミサイルの2両だけ
window.TK = window.TK || {};

TK.SHOP = (function () {
  const D = TK.CAMPAIGN;
  // tier の境目は「戦力」（全部の国で共通）
  const BOUND = [2600, 3100, 3450, 4000, 4700, 6000, 7600], ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
  const TABS = [['jp', '日本'], ['us', 'アメリカ'], ['su', 'ソ連'], ['de', 'ドイツ'], ['uk', 'イギリス'], ['fr', 'フランス'], ['etc', 'その他']];
  // [役割, 車両の id（型違いを空白で区切る）]
  const CARDS = {
    jp: [['均衡', 'chiha'], ['機動', 'hago'], ['均衡', 'type89'], ['機動', 'type94 teke'], ['均衡', 'chinu chito'], ['均衡', 'chiri'], ['駆逐', 'hori'], ['均衡', 't61'], ['均衡', 't74'], ['均衡', 't90jp'], ['均衡', 't10']],
    us: [['機動', 'm3stuart'], ['機動', 'm24'], ['均衡', 'm4 m4a3e8'], ['駆逐', 'm10 m36'], ['駆逐', 'm18'], ['装甲', 'm6a1'], ['装甲', 'm26 spershing'], ['駆逐', 't95'], ['均衡', 'm46'], ['装甲', 't29 t30'], ['均衡', 'm48 m60'], ['均衡', 'm1a1 m1a2'], ['均衡', 'abramsx'], ['機動', 'booker'], ['火力', 'm3a2'], ['駆逐', 'm901']],
    su: [['機動', 'bt5 bt7'], ['均衡', 't26'], ['装甲', 't70'], ['均衡', 't34_76 t34'], ['均衡', 't44'], ['駆逐', 'su76'], ['駆逐', 'su100'], ['火力', 'su152'], ['装甲', 'kv1'], ['装甲', 't35'], ['装甲', 'smk'], ['火力', 'tsar'], ['装甲', 'obj279'], ['火力', 'kv2'], ['装甲', 'is2 is3'], ['装甲', 'is7'], ['駆逐', 'it1'], ['均衡', 't54 t55'], ['均衡', 't62'], ['火力', 'bmp1'], ['防御', 'zsu234'], ['均衡', 't72'], ['装甲', 't64 t80'], ['均衡', 't90 t90m'], ['駆逐', 'brdm_at']],
    de: [['均衡', 'pz3'], ['均衡', 'pz4h'], ['駆逐', 'stug3 hetzer'], ['駆逐', 'nashorn'], ['火力', 'panther'], ['駆逐', 'jagdpanther'], ['駆逐', 'dicker'], ['装甲', 'tiger tiger2'], ['装甲', 'maus'], ['装甲', 'e100'], ['装甲', 'lowe'], ['機動', 'kugel'], ['機動', 'leo1'], ['均衡', 'leo2a4 leo2'], ['均衡', 'leo2a7'], ['火力', 'kf51']],
    uk: [['均衡', 'bobsemple'], ['装甲', 'churchill'], ['火力', 'crocodile'], ['火力', 'avre'], ['駆逐', 'tortoise'], ['機動', 'cromwell comet'], ['火力', 'firefly'], ['均衡', 'centurion shot'], ['装甲', 'chieftain'], ['装甲', 'chally1 cr2'], ['装甲', 'tog2']],
    fr: [['装甲', 'char2c'], ['均衡', 's35'], ['機動', 'amx13'], ['装甲', 'arl44'], ['火力', 'amx50'], ['機動', 'amx30'], ['均衡', 'leclerc']],
    etc: [['均衡', 'k2'], ['均衡', 'ariete'], ['均衡', 'type96 ztz99'], ['装甲', 'merkava4'], ['均衡', 'sentinel'], ['均衡', 'osorio'], ['機動', 'cv90105'], ['均衡', 'pl01'], ['均衡', 'm2020']]
  };
  // 自走砲・ロケット砲（tier の外の別の欄）
  const ARTY = { us: ['himars'], su: ['smerch', 'tos1a'], de: ['wespe', 'grille'], fr: ['caesar'], etc: ['k9'] };
  // 資金では売らず、勲章ショップに並べる車両
  //  ここから id を消せば資金の店に戻る。値は公開中の版で資金で売っていた値段（前に買った車両はこの半額で売れる。0 は公開版で売っていない）
  const TO_MEDAL = {
    wespe: 9000, grille: 1500, caesar: 80000, k9: 100000, himars: 120000, tos1a: 120000, smerch: 140000,   // 自走砲・ロケット砲・自走歩兵砲
    s2s1: 0, m12: 0, m110: 0, plz05: 0, krab: 0, calliope: 0, uragan: 0, tornado: 0, panzerwerfer: 0,
    zsu234: 650, m3a2: 9000, bmp1: 4850,                                                                  // 対空・歩兵戦闘車
    m901: 0, brdm_at: 0, centauro: 0,                                                                     // ミサイル車・装輪車
    bmpt: 0, progvev: 0, it1: 0, otomatic: 0, s2s38: 0, vt1k: 0, udes20k: 0, obj268k: 0,                                                                          // 機関砲とミサイル・地雷処理車・ミサイル戦車
    ontos_k: 0, amx13_k: 0, m551_k: 0, m3stuart_k: 0, t35_k: 0, smk_k: 0                                   // 現代化改修版（架空）
  };
  // 車庫の車両を売るときの金額。売れなければ null。md: 勲章で交換した車両
  function sellPay(g) {
    if (g.md || TK.byId[g.id].proto) return null;
    const v = g.id in TO_MEDAL ? TO_MEDAL[g.id] || null : D.PRICE[g.id];
    return v ? Math.round(v * D.SELL / 10) * 10 : null;
  }
  // 式のままだとゆがむ値段
  const FIXED = { type94: 400, grille: 1500, t35: 2000, tsar: 3000, kugel: 500, obj279: 38000, t30: 15000, crocodile: 9500, smk: 3500 };      // T-35: 式は副砲塔を数えないので安すぎる。T30 の爆風とクロコダイルの火炎も式に入らない

  // 機関砲は1発が小さいのに装填が速く、式の装填の項が大きく出るので、1発の威力の割合を掛けて数え直す
  function power(t) {
    if (t.arty) return D.power(t);
    if (t.charge) t = Object.assign({}, t, { reload: (t.reload + (t.charge.max - 1) * t.charge.gap) / t.charge.max, charge: null });      // ためて撃つ砲は、満タンで撃ち切る平均
    if (t.clip) t = Object.assign({}, t, { reload: (t.reload + (t.clip.n - 1) * t.clip.gap) / t.clip.n, clip: null });      // 弾倉式は、撃ち切るまでの平均の装填で数える
    const p = D.power(t), k = t.fixDmg ? Math.min(1, t.dmg / Math.round(22 + t.cal * 0.22)) : 1;
    return p - 60 / t.reload * 60 * (1 - k);
  }
  const tier = id => { const p = power(TK.byId[id]), i = BOUND.findIndex(b => p < b); return i < 0 ? BOUND.length : i; };

  // 在庫から入れた有名どころ（tools/stock_table.py）
  const SD = TK.STOCK_DATA || { yen: {} };
  for (const [tab, list] of Object.entries(SD.yen)) for (const [role, id] of list) {
    const t = TK.byId[id];
    if (!t.arty) { CARDS[tab].push([role, id]); continue; }
    (ARTY[tab] || (ARTY[tab] = [])).push(id);
  }

  const cards = [];
  for (const [tab, list] of Object.entries(CARDS)) for (const [role, all] of list) {
    const ids = all.split(' ').filter(id => !(id in TO_MEDAL));
    if (ids.length) cards.push({ tab, role, ids, tier: tier(ids[0]) });
  }
  for (const [tab, list] of Object.entries(ARTY)) for (const id of list.filter(id => !(id in TO_MEDAL))) cards.push({ tab, role: TK.byId[id].arty && TK.byId[id].arty.n ? 'ロケット' : '自走砲', ids: [id], tier: -1 });
  const ids = cards.flatMap(c => c.ids);
  // 前からある車両の値段は変えない。新しく売る車両だけ足す
  for (const id of ids) if (D.PRICE[id] === undefined) D.PRICE[id] = FIXED[id] || D.yenOf(power(TK.byId[id]));
  const card = id => cards.find(c => c.ids.includes(id));

  // ---- 勲章ショップの並べ方（値段や交換の条件には関係ない）
  //  兵種は id で引くこの表だけで決める。載せていない id は「戦車」
  const KINDS = [['tank', '戦車'], ['td', '駆逐戦車・突撃砲'], ['spg', '自走砲'], ['rocket', 'ロケット砲'], ['wheel', '装輪戦車'], ['heli', 'ヘリ'], ['etc', 'その他']];
  const OF_KIND = {
    td: 'vt1k udes20k obj268k ontos_k honi1 honi3 marder2 su122 semo75 semo90 semo105 zrinyi achilles archer asu57 asu85 m56 ontos type60 kanonenjpz ikv91 sprut',
    spg: 'horo m7 isu152 hummel sexton gpf194 t75 m109 s2s3 m109g abbot f3 t99 m109a6 s2s19 pzh2000 as90 auf1 m8hmc m40 s2s7 type19 s2s4 s2s5 m107 type83 dana ' +
      'plz07 koalitsiya archer_se karl s2b1 s2a3 bishop nona m44 m52 m55 m108 type74sph bkan palmaria wespe grille caesar k9 s2s1 m12 m110 plz05 krab',
    rocket: 'bm31 k239 type75mlrs phl81 astros tornado_g phl03 bm8_24 bm14 bm24 lars rm70 phl16 himars tos1a smerch calliope uragan tornado panzerwerfer',
    wheel: 'sdkfz2344 amx10rc type16 m8 aec ba10 saladin v150 mgs centauro',
    heli: 'mi24 ah1 ah64 ka52 ec665 mi28 a129 yatagarasu',
    etc: 'zsu234 gepard type87aa m163 otomatic s2s38 m3a2 bmp1 m901 brdm_at progvev'
  };
  const byKind = {};
  for (const [k, list] of Object.entries(OF_KIND)) for (const id of list.split(' ')) byKind[id] = k;
  const kindOf = id => byKind[id] || 'tank';
  const natOf = id => { const n = TK.byId[id].nation; return n !== 'etc' && TABS.some(x => x[0] === n) ? n : 'etc'; };
  // tier（0〜7）: 戦車と駆逐戦車は資金の店と同じ戦力の境目。ほかは戦車の境目を使わず、兵種の中で時代を先・戦力を後に分ける
  //  （大戦 I〜III、冷戦 IV〜VI、現代 VII〜VIII）。list は勲章ショップに並ぶ車両の全部
  const SPAN = { ww2: [0, 3], cold: [3, 3], modern: [6, 2] };
  const TIER_AS = { progvev: 't54', mi24: 'm1a2', ah1: 'm1a2', ah64: 'm1a2', ka52: 'm1a2', ec665: 'm1a2', mi28: 'm1a2', a129: 'm1a2', yatagarasu: 'm1a2' };      // ヘリはどの機体も現代の戦車と互角なので、現代の主力戦車と同じ tier      // 武器が戦力の式に入らないので、土台の戦車と同じ tier にする
  function medalTiers(list) {
    const out = {};
    for (const [kind] of KINDS) for (const [era, [from, n]] of Object.entries(SPAN)) {
      const group = list.filter(t => !TIER_AS[t.id] && kindOf(t.id) === kind && t.era === era).sort((a, b) => power(a) - power(b));
      group.forEach((t, i) => { out[t.id] = kind === 'tank' || kind === 'td' || kind === 'heli' ? tier(TIER_AS[t.id] || t.id) : from + Math.floor(i * n / group.length); });
    }
    for (const t of list) if (TIER_AS[t.id]) out[t.id] = tier(TIER_AS[t.id]);      // 指定のある車両は、兵種に関係なくその tier
    return out;
  }

  // ---- 車両の tier（店の表の値。改造では変わらない）。店に無い車両（レールガン車）は -1
  let fromMedal = null;
  function tierOf(id) {
    if (id === 'yatagarasu') return tierOf('ka52');
    const c = card(id);
    if (c && c.tier >= 0) return c.tier;
    if (!fromMedal) fromMedal = medalTiers(TK.siege.medalShop());
    return fromMedal[id] === undefined ? -1 : fromMedal[id];
  }
  // 車庫の車両を tier の段に分ける（車庫・編成の画面）。[[段の名前, [車両]]]。tier の無い車両は最後の「特別」
  const shelfTier = id => id === 'yatagarasu' ? -1 : tierOf(id);      // 一覧では八咫烏は「特別」の段（敵の強さ合わせには現代の tier を使う）
  // 段の中の並び: 弱い順。架空戦車（special.js の PARTY）は、ほかの後ろにまとめる
  const order = id => (TK.special && TK.special.PARTY.includes(id) ? 1e9 : 0) + power(TK.byId[id]);
  function byTier(garage) {
    const sorted = garage.slice().sort((a, b) => order(a.id) - order(b.id));
    return ROMAN.map((label, r) => [label, sorted.filter(g => shelfTier(g.id) === r)]).concat([['特別', sorted.filter(g => shelfTier(g.id) < 0)]]).filter(x => x[1].length);
  }

  return { TABS, ROMAN, cards, ids, card, tier, power, TO_MEDAL, sellPay, KINDS, kindOf, natOf, medalTiers, tierOf, shelfTier, byTier, order };
})();
