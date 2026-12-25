// 戦車戦 - 店の品ぞろえ（国 → tier → 1枚のカードに型違い）。敵の抽選・解放・値段の元（TK.TANKS）とは別の一覧
//  ここに書いた id だけが買える。railgun（史実モード全クリアの報酬）、牽引砲、トラック、半装軌車、ミサイル車は載せない
window.TK = window.TK || {};

TK.SHOP = (function () {
  const D = TK.CAMPAIGN;
  // tier の境目は「戦力」（全部の国で共通）
  const BOUND = [2600, 3100, 3450, 4000, 4700, 6000, 7600], ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
  const TABS = [['jp', '日本'], ['us', 'アメリカ'], ['su', 'ソ連'], ['de', 'ドイツ'], ['uk', 'イギリス'], ['fr', 'フランス'], ['etc', 'その他']];
  // [役割, 車両の id（型違いを空白で区切る）]
  const CARDS = {
    jp: [['均衡', 'chiha'], ['機動', 'hago'], ['均衡', 'type89'], ['機動', 'type94 teke'], ['均衡', 'chinu chito'], ['均衡', 't61'], ['均衡', 't74'], ['均衡', 't90jp'], ['均衡', 't10']],
    us: [['機動', 'm3stuart'], ['機動', 'm24'], ['均衡', 'm4 m4a3e8'], ['駆逐', 'm10 m36'], ['駆逐', 'm18'], ['装甲', 'm26'], ['均衡', 'm48 m60'], ['均衡', 'm1a1 m1a2'], ['火力', 'm3a2']],
    su: [['機動', 'bt5 bt7'], ['均衡', 't26'], ['装甲', 't70'], ['均衡', 't34_76 t34'], ['駆逐', 'su76'], ['駆逐', 'su100'], ['火力', 'su152'], ['装甲', 'kv1'], ['火力', 'kv2'], ['装甲', 'is2 is3'],
      ['均衡', 't54 t55'], ['均衡', 't62'], ['火力', 'bmp1'], ['防御', 'zsu234'], ['均衡', 't72'], ['装甲', 't64 t80'], ['均衡', 't90 t90m']],
    de: [['均衡', 'pz3'], ['均衡', 'pz4h'], ['駆逐', 'stug3 hetzer'], ['駆逐', 'nashorn'], ['火力', 'panther'], ['駆逐', 'jagdpanther'], ['装甲', 'tiger tiger2'], ['装甲', 'maus'], ['機動', 'leo1'], ['均衡', 'leo2a4 leo2']],
    uk: [['装甲', 'churchill'], ['機動', 'cromwell comet'], ['火力', 'firefly'], ['均衡', 'centurion shot'], ['装甲', 'chieftain'], ['装甲', 'chally1 cr2']],
    fr: [['均衡', 's35'], ['機動', 'amx13'], ['機動', 'amx30'], ['均衡', 'leclerc']],
    etc: [['均衡', 'k2'], ['均衡', 'ariete'], ['均衡', 'type96 ztz99'], ['装甲', 'merkava4']]
  };
  // 自走砲・ロケット砲（tier の外の別の欄）
  const ARTY = { us: ['himars'], su: ['smerch', 'tos1a'], de: ['wespe', 'grille'], fr: ['caesar'], etc: ['k9'] };
  // 式のままだとゆがむ値段。曲射と斉射は式の外なので時代ごとに決める（同じ時代の戦車の上の方。勲章で得る限定の自走砲が得になるように）
  const FIXED = { type94: 400, grille: 1500, wespe: 9000, caesar: 80000, k9: 100000, himars: 120000, tos1a: 120000, smerch: 140000 };

  // 機関砲は1発が小さいのに装填が速く、式の装填の項が大きく出るので、1発の威力の割合を掛けて数え直す
  function power(t) {
    const p = D.power(t), k = t.fixDmg ? Math.min(1, t.dmg / Math.round(22 + t.cal * 0.22)) : 1;
    return p - 60 / t.reload * 60 * (1 - k);
  }
  const tier = id => { const p = power(TK.byId[id]), i = BOUND.findIndex(b => p < b); return i < 0 ? BOUND.length : i; };

  const cards = [];
  for (const [tab, list] of Object.entries(CARDS)) for (const [role, ids] of list) cards.push({ tab, role, ids: ids.split(' '), tier: tier(ids.split(' ')[0]) });
  for (const [tab, list] of Object.entries(ARTY)) for (const id of list) cards.push({ tab, role: TK.byId[id].arty && TK.byId[id].arty.n ? 'ロケット' : '自走砲', ids: [id], tier: -1 });
  const ids = cards.flatMap(c => c.ids);
  // 前からある車両の値段は変えない。新しく売る車両だけ足す
  for (const id of ids) if (D.PRICE[id] === undefined) D.PRICE[id] = FIXED[id] || D.yenOf(power(TK.byId[id]));
  const card = id => cards.find(c => c.ids.includes(id));

  return { TABS, ROMAN, cards, ids, card, tier, power };
})();
