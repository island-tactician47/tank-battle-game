// 戦車戦 - 在庫から入れた車両: 出撃前の読み込み、迎撃戦の敵の置き換え、勲章ショップの値段（画面には触らない）
//  一覧は js/stock/data.js（tools/stock_table.py から書き出す）
window.TK = window.TK || {};

TK.stock = (function () {
  const D = TK.STOCK_DATA;
  const LATE = ['ajax', 'warrior', 'm728', 'gepard', 'type87aa', 'm163', 'm60a2', 's2b1', 's2a3'];      // 後から足した車両。勲章の段分けの計算に混ぜない（前からある車両の値段を動かさない）

  // ------------------------------------------------ 読み込み
  // 出撃の設定に出てくる車両
  function idsOf(o) {
    const R = o.roster || {}, list = [o.tank];
    for (const a of R.allies || []) list.push(a.id);
    list.push(...(R.foes || []));
    list.push(...(o.pool || []));                                   // 防衛線・侵攻戦で後から出る車両
    list.push(...(o.foes || []), ...(o.allies || []));              // サンドボックス
    for (const w of o.waves || []) list.push(...w.ids);
    for (const s of o.vs && o.vs.slots || []) list.push(s.tank);      // 通信の対戦: 参加者の車両
    return Array.from(new Set(list.filter(id => TK.byId[id])));
  }
  const need = o => idsOf(o).filter(id => TK.byId[id].stock && !(TK.FAR && TK.FAR[id]));
  // 読めない車両（1ファイル版など）が敵にいれば、置き換える前の従来の車両に戻す。自分と仲間の車両は簡易版の形で出る
  //  guest: ホストが決めた顔ぶれは変えない
  function prepare(o, guest) {
    return Promise.all(need(o).map(id => TK.models.loadFar(id).then(ok => ok ? null : id))).then(res => {
      const bad = new Set(res.filter(Boolean));
      if (!bad.size || guest || !o.alt) return o;
      const back = id => bad.has(id) && o.alt[id] ? o.alt[id] : id;
      for (const w of o.waves || []) w.ids = w.ids.map(back);
      if (o.roster) o.roster = Object.assign({}, o.roster, { foes: o.roster.foes.map(back) });
      return o;
    });
  }

  // ------------------------------------------------ 迎撃戦の敵の置き換え
  const WIDTH = 0.15, KEEP = 0.35, MAX_TYPES = 8;      // 戦力の近さの幅・元のままにする割合・1戦に出る在庫の車種の上限
  const kind = t => t.arty ? (t.arty.n ? 'rocket' : 'spg') : 'gun';
  const strength = t => TK.SHOP.power(t);
  const pool = () => D.have.concat(D.rows.map(r => r[0])).map(id => TK.byId[id]).filter(Boolean);
  // 置き換えてよいのは、普通の戦車（マウス以外）と自走砲・ロケット砲車。要塞・列車・装輪車はそのまま
  const swappable = t => t.foe ? t.foe === 'spg' || t.foe === 'rocket' : t.id !== 'maus' && !t.crusher;
  let lastAlt = {};
  // 近い戦力の元が無くて、上の置き換えでは一度も出ない在庫の車両。少しの割合で別に混ぜる
  const RARE = 0.05, RARE_TYPES = 3, ROCKET = 0.15;      // 戦車の枠に混ぜる割合・1戦の車種の上限、自走砲の枠がロケット砲になる割合（1戦に1両まで。元が無い自走砲もここで出る）
  let lone = null;
  function orphans() {
    if (lone) return lone;
    const bases = TK.TANKS.concat(TK.FOE_TANKS).filter(b => swappable(b) && b.id !== 'oi');
    //  重駆逐戦車の2両は、戦力の近い元はあるが迎撃戦の波にその元が出ないので、名指しで入れる
    const UNSEEN = ['elefant', 'jagdtiger'];
    return lone = pool().filter(c => c.stock && (UNSEEN.includes(c.id) || !bases.some(b => b.era === c.era && kind(b) === kind(c) && Math.abs(strength(c) / strength(b) - 1) <= WIDTH)));
  }
  // 波の顔ぶれは TK.siege.makeWaves が決めたまま、その一部を同じ時代・同じ種類で戦力の近い車両にする
  function swapWaves(waves, seed) {
    let s = (seed * 16807 + 12345) % 2147483646 + 1;
    const rand = () => (s = s * 48271 % 2147483647) / 2147483647; rand(); rand();
    const list = pool(), used = new Set(), drift = { gun: 0, spg: 0, rocket: 0 };
    lastAlt = {};
    const rare = new Set(); let rocket = false;
    const take = (list, id) => { const c = list[Math.floor(rand() * list.length)]; lastAlt[c.id] = id; return c; };
    return waves.map(w => w.kind === 'old' ? w : Object.assign({}, w, {          // 旧式の大群は置き換えない（新しい車両が混じらないように）
      ids: w.ids.map((id, i) => {
        const o = TK.byId[id];
        if (!swappable(o) || w.kind === 'giant' && w.ids.slice(0, i).filter(x => TK.byId[x].scale).length + w.guards > i) return id;      // 巨大要塞砲の護衛（軽い車両）は置き換えない
        const k = kind(o), base = strength(o);
        // 突撃は速さ（装輪車は元が装輪のときだけ。砲塔があり、ミサイルでないもの）、砲撃は速さと兵種を合わせる
        const fits = c => w.kind === 'charge' ? c.speed >= o.speed * 0.9 && !c.arc && !c.atgm && (!c.wheels || !!o.wheels)
          : w.kind === 'barrage' ? c.speed >= o.speed * 0.9 && kind(c) === k : true;
        // 斉射は威力の合計が大きいので、自走砲・ロケット砲の枠に1戦1両まで
        if (k !== 'gun' && !rocket && rand() < ROCKET) {
          const l = orphans().filter(c => c.era === o.era && kind(c) !== 'gun' && fits(c));
          if (l.length) { rocket = true; return take(l, id).id; }
        }
        if (k === 'gun' && rand() < RARE) {
          let l = orphans().filter(c => c.era === o.era && kind(c) === 'gun' && fits(c) && strength(c) / base > 0.5 && strength(c) / base < 1.7);
          if (rare.size >= RARE_TYPES) l = l.filter(c => rare.has(c.id));
          const back = l.filter(c => (strength(c) - base) * drift.gun <= 0);
          if (drift.gun && back.length) l = back;
          if (l.length) { const c = take(l, id); rare.add(c.id); drift.gun += strength(c) - base; return c.id; }
        }
        if (rand() < KEEP) return id;
        let near = list.filter(c => c.era === o.era && c.id !== id && kind(c) === k && fits(c) && Math.abs(strength(c) / base - 1) <= WIDTH);
        if (used.size >= MAX_TYPES) near = near.filter(c => used.has(c.id));
        // それまでの差の合計を打ち消す側を選ぶ（全体の強さがずれないように）
        const back = near.filter(c => (strength(c) - base) * drift[k] <= 0);
        if (drift[k] && back.length) near = back;
        if (!near.length) return id;
        const c = near[Math.floor(rand() * near.length)];
        used.add(c.id); drift[k] += strength(c) - base; lastAlt[c.id] = id;
        return c.id;
      })
    }));
  }

  // ------------------------------------------------ 勲章ショップ（資金では買えない・売れない。値段は時代と強さで3段）
  const COST = { ww2: [20, 30, 45], cold: [35, 50, 70], modern: [50, 70, 90] };
  //  自走砲とロケット砲は、人が撃つと史実の威力になるぶん高くする。強さは史実の威力で数え、自走砲とロケット砲を別々に3段に分ける
  const ARTY_COST = { ww2: [40, 60, 90], cold: [75, 125, 200], modern: [125, 200, 300] };      // 本体は半額にして、改造を割り増しにする（siege.js の ARTY_UP。）
  const artyPower = t => { const a = t.arty, d = TK.ARTY_HIST.dmg(a), n = a.n ? a.n * Math.min(1, Math.pow(a.hr / a.spread, 2)) : 1; return d * n * (a.hr / 7) * (1 + 60 / t.reload); };
  let prices = null;
  function table() {
    if (prices) return prices;
    prices = {};
    for (const era of Object.keys(COST)) {
      // 自走砲は、前からの限定の18種も同じ段に入れる
      const list = D.medal.filter(id => !LATE.includes(id)).map(id => TK.byId[id]).concat(TK.FOE_TANKS.filter(t => t.foe === 'spg')).filter(t => t.era === era);
      //  資金の店から移した車両と後から足した車両（LATE）は、下の段分けに当てはめるだけ（前からある勲章の値段を動かさない）
      const moved = Object.keys(TK.SHOP.TO_MEDAL).concat(LATE).map(id => TK.byId[id]).filter(t => t.era === era);
      const group = list.filter(t => !t.arty).sort((a, b) => TK.SHOP.power(a) - TK.SHOP.power(b));
      group.forEach((t, i) => { prices[t.id] = COST[era][Math.floor(i * 3 / group.length)]; });
      for (const t of moved.filter(t => !t.arty)) {
        const below = group.filter(o => TK.SHOP.power(o) < TK.SHOP.power(t)).length;
        prices[t.id] = COST[era][Math.min(2, Math.floor(below * 3 / group.length))];
      }
      const every = [...new Set(list.concat(moved, LATE.map(id => TK.byId[id]).filter(t => t.era === era)))];
      for (const rocket of [false, true]) {
        const arty = every.filter(t => t.arty && !!t.arty.n === rocket).sort((a, b) => artyPower(a) - artyPower(b));
        arty.forEach((t, i) => { prices[t.id] = ARTY_COST[era][Math.floor(i * 3 / arty.length)]; });
      }
      for (const id of ['gepard', 'type87aa']) if (prices[id]) prices[id] = 90;      // 貫徹の高い対空車両は連射が強いので高くする
      if (prices.s2a3) prices.s2a3 = 180;
      for (const id of ['otomatic', 's2s38']) if (prices[id]) prices[id] = 120;      // 重い戦車も抜ける機関砲は、ほかの対空車両より高くする
      if (prices.progvev) prices.progvev = 35;
      for (const [id, v] of [['vt1k', 120], ['udes20k', 100], ['obj268k', 150]]) if (prices[id]) prices[id] = v;      // 駆逐戦車の「改」（仮の値段）
      //  現代化改修版: 勲章ショップの同じくらいの戦力（約6000〜7000）の現代の車両（50〜70）に合わせる
      for (const [id, v] of [['ontos_k', 70], ['amx13_k', 70], ['m551_k', 70], ['m3stuart_k', 70], ['t35_k', 70], ['smk_k', 70], ['oi_k', 70]]) if (prices[id]) prices[id] = v;
      if (prices.bmpt) prices.bmpt = 100;      // 武器を2つ持つので、ほかの戦闘車両より高くする
    }
    return prices;
  }
  const price = id => Object.prototype.hasOwnProperty.call(table(), id) ? table()[id] : undefined;
  const medalIds = () => D.medal.concat(Object.keys(TK.SHOP.TO_MEDAL));
  const medalList = () => medalIds().map(id => TK.byId[id]);
  const isStock = id => medalIds().includes(id);      // 交換の条件が無い車両（在庫の分と、資金の店から移した分）

  // ------------------------------------------------ 絵（起動を重くしないように、店を開いたときに読む。1ファイル版は中に入っている）
  let images = null;
  function loadImages(then) {
    if (TK.stockImages) return;                                  // 1ファイル版はもう入っている
    if (images) { if (images !== true) images.then(then); return; }
    images = new Promise(done => {
      const s = document.createElement('script');
      s.src = 'js/stock/img.js';
      s.onload = () => { images = true; done(true); }; s.onerror = () => { images = true; done(false); };
      document.head.appendChild(s);
    });
    images.then(then);
  }

  return { loadImages, idsOf, need, prepare, swapWaves, orphans, price, medalList, isStock, strength, kind, get lastAlt() { return lastAlt; } };
})();
