// 戦車戦 - 迎撃戦: 3波の敵を凌ぐモード。達人ゲージ・勲章・限定車両・改造（画面には触らない。画面は siege/ui.js）
//  保存はキャンペーンと同じ場所（medals・gauge・siegeOpen と、車庫の1両ごとの mod）。勝ち負けで変わるのは勲章とゲージだけ（資金と戦功は増えない）
window.TK = window.TK || {};

TK.siege = (function () {
  const K = TK.campaign, D = TK.CAMPAIGN;
  const ERAS = ['ww2', 'cold', 'modern'];
  const GAUGE = { win: 12, lose: 6, max: 400 };
  // 改造（車庫の1両ごと、50段までは1段で1%、限界突破した51段目からは0.5%）。上限はなく、迎撃戦でもキャンペーンでも全段効く
  const UPGRADES = { reload: { name: '装填', note: '撃てる回数が増える' }, power: { name: '火力', note: '威力と貫徹が上がる' }, armor: { name: '防御', note: '耐久が上がる。そのぶん少し遅くなる' }, speed: { name: '機動', note: '速度と旋回が上がる（上げられるのは元の2倍まで）' }, ammo: { name: '弾数', note: 'ミサイルや核砲弾の数が増える' } };
  // 弾数の改造は、数に限りがある武器だけ: BMPT のミサイル（+3で7発まで。通信が3ビット）と核砲弾（+1で2発まで）
  const ammoMax = id => (TK.byId[id] || {}).msl ? 3 : TK.NUKE.ids[id] ? 1 : 0;
  const AMMO_COST = { msl: [40, 60, 80], nuke: [300] };
  // ---- 追いつき: tier ごとの目標の戦車1両より低い項目は、改造の最初の段で素の値そのものが引き上がる（値段は普通の改造と同じ）
  //  1〜10段で同じ tier の目標まで、11〜25段で1つ上の tier の目標まで、均等に引き上げる。% の改造は引き上げた値に掛かる。戦車と駆逐戦車だけ
  const CATCH = [[0, 10], [10, 25]];                                               // 段の区切り
  const REF = ['pt76', 't34', 'comet', 'tiger2', 'm60', 't72', 'leo2', 'k2'];      // tier I〜VIII の目標
  function catchRank(id) {
    const t = TK.byId[id];
    if (!t || t.arty || t.proto || (t.subs && t.subs.manual) || t.rapid || t.jet || id === 'maus' || id === 'railgun' || TK.HE.table[id] || !['tank', 'td'].includes(TK.SHOP.kindOf(id))) return -1;
    return TK.SHOP.tierOf(id);
  }
  function raise(s, key, ref) {
    if (key === 'power') return ref.pen > s.pen ? { pen: ref.pen } : null;
    if (key === 'armor') return ref.hp > s.hp ? { hp: ref.hp } : null;
    if (key === 'reload') { if (s.clip || s.charge) return null;      // 弾倉式・ためて撃つ砲の長い装填は、1発ずつの車両と比べない
      const r = s.dmg * ref.reload / ref.dmg; return r < s.reload - 0.05 ? { reload: r } : null; }   // 秒数ではなく毎分の威力をそろえる（大口径を速くしすぎない）
    const k = ref.kmh / s.kmh;
    return k > 1 ? { kmh: ref.kmh, speed: s.speed * k, speedRoad: s.speedRoad * k, turn: Math.max(s.turn, ref.turn), turnAcc: Math.max(s.turnAcc, ref.turnAcc) } : null;
  }
  // 改造の段に応じて、素の値を引き上げた写し（引き上げが無ければ s のまま）
  function catchBase(s, mod) {
    const rank = catchRank(s.id);
    if (rank < 0) return s;
    let out = s;
    for (const key of Object.keys(UPGRADES)) {
      if (key === 'ammo') continue;
      let cur = s;
      CATCH.forEach(([from, to], i) => {
        const ref = TK.byId[REF[rank + i]], p = ref && raise(cur, key, ref), u = Math.max(0, Math.min(1, ((mod[key] || 0) - from) / (to - from)));
        if (!p || !u) return;
        const q = {};
        for (const k in p) q[k] = cur[k] + (p[k] - cur[k]) * u;
        cur = Object.assign({}, cur, q); out = Object.assign({}, out, q);
      });
    }
    return out;
  }
  const BREAK_AT = 50, SPEED_MAX = 100, LEVEL_LIMIT = 100000;
  const pct = lv => Math.min(lv, BREAK_AT) + Math.max(0, lv - BREAK_AT) * 0.5;      // lv 段で何%上がるか
  // 機動の合計の増減（%）。防御で下がった分は、機動の段を足せば取り戻せる
  const move = g => pct(level(g, 'speed')) - pct(level(g, 'armor')) / 2;
  // その車両がいま上げられる最大の段。機動は合計が+100%になる所まで
  function maxOf(key, g) {
    if (key === 'ammo') return ammoMax(g.id);
    if (key !== 'speed') return LEVEL_LIMIT;
    const vet = g.vet || {}, want = SPEED_MAX + pct(level(g, 'armor') + (vet.armor || 0)) / 2;      // 熟練で付いた段も合計に入れる
    return Math.min(LEVEL_LIMIT, Math.max(0, Math.ceil((want <= BREAK_AT ? want : BREAK_AT + (want - BREAK_AT) * 2) - (vet.speed || 0))));
  }
  // lv 段（0から）の次の1段の値段: 10段ごとに倍、31〜50段は16。51段目からは32（上がり幅が半分なので実質4倍）、101段目からは64
  //  自走砲とロケット砲は本体が安いぶん、改造は 1.5倍。g は車庫の車両
  const ARTY_UP = 1.5;
  const costOf = (lv, g, key) => key === 'ammo' ? AMMO_COST[TK.NUKE.ids[g.id] ? 'nuke' : 'msl'][lv] || 0 : (lv < 10 ? 2 : lv < 20 ? 4 : lv < 30 ? 8 : lv < BREAK_AT ? 16 : lv < 100 ? 32 : 64) * (g && TK.byId[g.id].arty ? ARTY_UP : 1);
  const MEDAL_RATE = 1.2;
  const WAVE_SEC = 75;
  const TUNE = { batch: 3, every: 18, lo: 0.05, pow: 1.7, heal: 0.5 };
  // ゲージ50ごとの8段階。段階が上がるたびに、いやらしい編成が1つずつ増える
  const TIER_NAME = ['見習い', '一人前', '熟練', '精鋭', '達人', '師範', '名人', '伝説'];
  // 敵は能力を底上げせず、数で押してくる。4両の隊で出てくる数（3波の合計）
  const countOf = g => 8 + 52 * Math.pow(g / GAUGE.max, TUNE.pow);    // ゲージ0で8両、400で60両（増え方は後半寄り。4両の隊が前提）
  // 1波の敵は少しずつ出る（batch 両ずつ every 秒ごと。全部倒せばすぐ次）。lo・hi は車両の強さの範囲がゲージで上がる幅

  // ---- 限定車両: 敵専用の装輪戦車と自走砲。勲章と交換する（資金では買えない・売れない）
  const COST = { ww1: { ww2: 20 }, wheeled: { ww2: 30, cold: 45, modern: 60 }, heli: { cold: 80, modern: 120 } };      // ヘリは味方の AI も乗れる（自動の穴埋めでは選ばない）      // 自走砲の勲章は戦力の順（stock.js の price）
  const limited = () => TK.FOE_TANKS.filter(t => t.foe === 'ww1' || t.foe === 'wheeled' || t.foe === 'spg' || t.foe === 'heli');
  const price = id => { const t = TK.byId[id]; return t && id === 'a129' ? COST.heli.cold : t && COST[t.foe] ? COST[t.foe][t.era] : TK.stock ? TK.stock.price(id) : undefined; };
  // 勲章ショップに並ぶもの全部: 前からの限定車両と、在庫から入れた車両
  const medalShop = () => limited().concat(TK.stock ? TK.stock.medalList() : []);

  // 交換できるのは、キャンペーンでその車両が敵に出る面をクリアしてから
  const needs = id => TK.byId[id].foe === 'heli' ? D.STAGES.length : D.STAGES.findIndex(s => s.foes.includes(id)) + 1;      // 面の番号（1から）。ヘリはキャンペーンを全部クリアしてから
  const released = id => (TK.stock && TK.stock.isStock(id)) || (needs(id) > 0 && K.state().cleared >= needs(id));   // 在庫の車両は条件なし

  const gauge = () => K.state().gauge;
  const medals = () => K.state().medals;
  // ---- 交換所: 資金 7000 G を勲章 1 枚に（迎撃戦と一緒に開く。戻すことはできない）
  const RATE = 7000;
  const exchangeOpen = () => K.state().cleared >= D.UNLOCK.siege;
  function exchange(n) {
    const st = K.state(), can = Math.floor(st.money / RATE), k = Math.min(n, can);
    if (!exchangeOpen()) return '交換所はまだ開いていません';
    if (k < 1) return '資金が足りません（勲章1枚に ' + RATE.toLocaleString() + ' G）';
    st.money -= k * RATE; st.medals += k; K.save(); return true;
  }
  // 達人ゲージを下げて勲章に換える。もらえるのは、今の難易度で1回勝った分ほど（下げた分を取り戻すのは4〜5回の勝ち）
  const DOWN = 50, downGain = () => Math.round((10 + gauge() / 10) * MEDAL_RATE);
  // 8対8（4つのルールで共通）の達人ゲージも、同じ換え方で下げられる。勝って開いた難易度は閉じない
  const frontDownGain = () => Math.round((10 + front('zone') / 10) * MEDAL_RATE);
  function lowerFront() {
    const st = K.state(), g = front('zone');
    if (g < DOWN) return '達人ゲージが ' + DOWN + ' 未満です';
    const m = frontDownGain();
    st.frontWon = Object.assign({}, st.frontWon, { zone: frontWon('zone') });
    st.fronts = Object.assign({}, st.fronts, { zone: g - DOWN }); st.medals += m; K.save();
    return '8対8の達人ゲージを ' + DOWN + ' 下げて、勲章 ' + m + ' 枚に換えました';
  }
  function lower() {
    const st = K.state();
    if (st.gauge < DOWN) return '達人ゲージが ' + DOWN + ' 未満です';
    const m = downGain(); st.gauge -= DOWN; st.medals += m; K.save();
    return '達人ゲージを ' + DOWN + ' 下げて、勲章 ' + m + ' 枚に換えました';
  }
  const tier = g => Math.min(TIER_NAME.length - 1, Math.floor(g / 50));

  // 交換できるのは、持っている車両のいちばん高い tier まで（レールガン車は数えない）
  const tierCap = () => Math.max(0, ...K.state().garage.map(g => TK.SHOP.tierOf(g.id)));
  function trade(id) {
    const st = K.state(), p = price(id);
    if (p === undefined) return '交換できない車両です';
    if (!released(id)) return 'キャンペーンの' + needs(id) + '面をクリアすると交換できます';
    if (st.garage.some(g => g.id === id)) return 'もう持っています';
    if (TK.SHOP.tierOf(id) > tierCap()) return 'tier ' + TK.SHOP.ROMAN[TK.SHOP.tierOf(id)] + ' の戦車を持つと交換できます';
    if (st.medals < p) return '勲章が足りません';
    st.medals -= p; st.garage.push({ uid: 'g' + st.next++, id, md: 1 }); K.save(); return true;      // md: 勲章で交換した（売れない）
  }
  const level = (g, key) => (g.mod && g.mod[key]) || 0;
  // 出撃に使う改造: 勲章で上げた段に、仲間の熟練で付いた段（g.vet）を足す。値段とリセットは g.mod だけで数える
  const totalMod = g => {
    if (!g || !g.vet) return g ? g.mod : undefined;
    const out = Object.assign({}, g.mod);
    for (const [k, v] of Object.entries(g.vet)) out[k] = (out[k] || 0) + v;
    return out;
  };
  // count 段まで、勲章が足りるだけ上げる
  function upgrade(uid, key, count) {
    const st = K.state(), g = K.tankOf(uid);
    if (!g || !UPGRADES[key]) return '車両がありません';
    let lv = level(g, key), done = 0;
    while (done < (count || 1) && lv < maxOf(key, g) && st.medals >= costOf(lv, g, key)) { st.medals -= costOf(lv, g, key); lv++; done++; }
    if (!done) return lv >= maxOf(key, g) ? 'これ以上は改造できません' : '勲章が足りません';
    g.mod = Object.assign({}, g.mod, { [key]: lv }); K.save(); return true;
  }
  // count 段ぶんの値段
  const priceOf = (lv, count, g, key) => { let n = 0; for (let i = 0; i < count; i++) n += costOf(lv + i, g, key); return n; };

  // ---- 敵の編成。地形を先に決め、その地形に出せる組み合わせだけを引く（装輪戦車は市街と草原、列車は草原と砂漠）
  const STAGES = ['plain', 'town', 'night_town', 'desert', 'snow', 'forest', 'base', 'port', 'bridge', 'trench'];
  const WHEEL_OK = { plain: 1, town: 1, night_town: 1, base: 1, port: 1, bridge: 1, takasaki: 1, isesaki: 1 }, TRAIN_OK = { plain: 1, desert: 1 };
  // 輸送部隊のトラックは戦場の中央を縦にまっすぐ走る。駅前の2戦場はそこに建物があるので出さない
  const CONVOY_OK = { plain: 1, town: 1, night_town: 1, desert: 1, snow: 1, forest: 1, base: 1, port: 1, bridge: 1 };
  // 自分で突っ込んでくる爆弾は道を探さないので、水面のある戦場には出さない
  const DRY = s => !TK.STAGES[s] || !TK.STAGES[s].water;
  //  keep: 解禁の後は、段階が上がっても候補に残す
  const OLD_MIN_SHARE = 0.8;          // 旧式の大群: 冷戦＋現代の割合がこれを超えるゲージから（今の表では150より上）
  const CONVOY = { trucks: 3, escort: 1.6 };                // 輸送部隊: トラックの両数・護衛は通常の波の何倍か
  const GIANT_GUNS = 3, GIANT_GUARDS = 3;                  // 巨大要塞砲の基数と、護衛の両数
  // 親玉（超重戦車）の面: ゲージ250以上の3波目に、ほかの特殊な面と同じ抽選でときどき出る。倒すまで勝ちにならない。
  //  強さはゲージで from（250）から to（400）へ上がる。親玉の耐久 perTank ごとに戦車1両を減らす（敵の総数は増やさない）。
  //  reward: ゲージ claim の戦いに勝つと車庫に入る車両
  const BOSS = { id: 'musashi_e', reward: 'musashi', claim: 400, perTank: 400,
    from: { gauge: 250, hp: 2000, dmg: 120, reload: 28 }, to: { gauge: 400, hp: 4000, dmg: 160, reload: 22 } };
  function bossStats(g) {
    const a = BOSS.from, b = BOSS.to, u = Math.max(0, Math.min(1, (g - a.gauge) / (b.gauge - a.gauge)));
    return Object.fromEntries(['hp', 'dmg', 'reload'].map(k => [k, Math.round(a[k] + (b[k] - a[k]) * u)]));
  }
  // 要塞砲大の性能はゲージで決める（時代の抽選ではない）。fort_x=200〜、_c=350〜、_m=400
  const fortSfx = g => g >= 400 ? '_m' : g >= 350 ? '_c' : '';
  const ESCORTS = 4, CHARGE_FAST = 0.4;                    // 砲撃の護衛の両数／突撃の戦車は、戦力の帯の中で速い方からこの割合
  const COMPS = {
    tank: { name: '戦車の群れ', tier: 0 },
    charge: { name: '突撃', tier: 1, keep: true },
    convoy: { name: '輸送部隊', tier: 2, keep: true, ok: s => CONVOY_OK[s] },
    spg: { name: '戦車と自走砲', tier: 2 },
    rocket: { name: 'ロケット砲車の支援', tier: 3 },
    barrage: { name: '砲撃', tier: 3, keep: true },
    fort: { name: '要塞砲陣地', tier: 4 },
    train: { name: '装甲列車', tier: 5, ok: s => TRAIN_OK[s] },
    bastion: { name: '重要塞と砲兵陣地', tier: 6 },
    giant: { name: '要塞砲大', tier: 4, keep: true },
    ironline: { name: '装甲列車と砲兵', tier: 7, ok: s => TRAIN_OK[s] },
    boss: { name: '超重戦車', tier: 5, keep: true },     // ゲージ250から。3波目だけ
    //  ヘリと対空砲は、冷戦の戦車が出始めたら（段階1＝ゲージ50から）。ヘリは建物の高い駅前には出さない
    heli: { name: 'ヘリの襲撃', tier: 1, keep: true, ok: s => s !== 'takasaki' && s !== 'isesaki' },
    flak: { name: '対空砲の弾幕', tier: 1, keep: true },
    panjan: { name: 'パンジャンドラムの突撃', tier: 1, keep: true, ok: s => DRY(s) },
    goliath: { name: 'ゴリアテの群れ', tier: 0, keep: true, ok: s => DRY(s) },
    old: { name: '旧式の大群', tier: 0, keep: true, ok: (s, g) => 1 - mixAt(g)[0] > OLD_MIN_SHARE + 1e-9 }
  };
  const HALF_ODDS = { panjan: 1, goliath: 1 };             // この2つは、ほかの組み合わせの半分の確率で出る
  const isTrain = k => k === 'train' || k === 'ironline';
  // いまの段階と、その3つ下までの組み合わせから引く（低い段階の組は出なくなっていく）
  const pool = (t, stage, g) => { const list = Object.keys(COMPS).filter(k => COMPS[k].tier <= t && (COMPS[k].keep || COMPS[k].tier >= t - 3) && (!COMPS[k].ok || COMPS[k].ok(stage, g))); return list.length ? list : ['tank']; };

  // 敵の時代の割合。[ゲージ, 第二次大戦, 冷戦, 現代]
  const MIX = [[0, 1, 0, 0], [50, 0.8, 0.2, 0], [100, 0.5, 0.5, 0], [150, 0.2, 0.7, 0.1], [200, 0, 0.6, 0.4], [250, 0, 0.4, 0.6], [300, 0, 0.2, 0.8], [350, 0, 0, 1], [400, 0, 0, 1]];
  const MAUS = 0.05;                                       // 冷戦を引いた1両がマウスになる割合
  const ERA_LIST = ['ww2', 'cold', 'modern'];
  function mixAt(g) {
    let i = 0; while (i < MIX.length - 2 && g > MIX[i + 1][0]) i++;
    const a = MIX[i], b = MIX[i + 1], u = Math.max(0, Math.min(1, (g - a[0]) / (b[0] - a[0])));
    return [1, 2, 3].map(n => a[n] + (b[n] - a[n]) * u);
  }
  function drawEra(g, rand) { const m = mixAt(g); let r = rand(); for (let i = 0; i < 3; i++) if ((r -= m[i]) < 0) return ERA_LIST[i]; return ERA_LIST[m[2] > 0 ? 2 : m[1] > 0 ? 1 : 0]; }

  // 防衛線・侵攻戦の戦車1両（その難易度の時代と強さ）
  // ---- 敵の特色（2026-12-30）: 終盤は、現代戦車並みに強化した冷戦・WW2の車両（○○改）が時々混じる
  const VET = { ids: {}, chance: 0.15, from: 300 };
  (() => {
    const ok = t => !t.proto && !t.stock && !t.hist && !t.arty && !t.fly && !t.fixed && !t.rapid && t.id !== 'maus' && !t.subs;
    const byPower = e => TK.TANKS.filter(t => t.era === e && ok(t)).sort((a, b) => D.power(b) - D.power(a));
    const mod = byPower('modern'), ref = mod[Math.floor(mod.length / 2)];
    if (!ref) return;
    for (const era of ['cold', 'ww2']) VET.ids[era] = byPower(era).slice(0, 8).map(b => {
      const id = b.id + '_v', plates = {};
      for (const part of ['hull', 'turret']) {
        const i = part === 'hull' ? 0 : 3, k = Math.max(1, ref.armor[i] * 0.85 / Math.max(1, b.armor[i]));      // 盛るのは正面装甲
        plates[part] = Object.assign({}, b.plates[part], { front: Object.assign({}, b.plates[part].front, { mm: Math.round(b.plates[part].front.mm * k) }) });
      }
      const more = key => Math.max(b[key], ref[key] * 0.9);
      TK.byId[id] = Object.assign({}, b, { id, name: b.name + '改', model: b.model || b.id, plates,
        armor: b.armor.map((v, i) => i === 0 || i === 3 ? Math.max(v, Math.round(ref.armor[i] * 0.85)) : v),
        hp: Math.round(Math.max(b.hp, ref.hp)), pen: Math.round(more('pen')), dmg: Math.round(more('dmg')), reload: Math.min(b.reload, ref.reload * 1.1),
        shell: Math.round(more('shell')), rico: ref.rico, speed: more('speed'), speedRoad: more('speedRoad'), turn: more('turn'), accel: more('accel') });
      if (TK.SPECS && TK.SPECS[b.id]) TK.SPECS[id] = TK.SPECS[b.id];
      return id;
    });
  })();
  // ゲージ g の戦いで、時々「改」を1両。引かなければ null
  function veteran(g, rand) {
    if (g < VET.from || rand() >= VET.chance) return null;
    const list = VET.ids[rand() < 0.7 ? 'cold' : 'ww2'];
    return list && list.length ? list[Math.floor(rand() * list.length)] : null;
  }
  // 敵の編成を同じ国でそろえるときの呼び名
  const NATION = { jp: '日本', us: 'アメリカ', su: 'ソ連', de: 'ドイツ', uk: 'イギリス', fr: 'フランス' };
  function tankFor(g, rand) {
    const e = drawEra(g, rand), v = e === 'modern' ? veteran(g, rand) : null;
    if (v) return v;
    const list = TK.TANKS.filter(t => t.era === e && t.id !== 'maus' && !t.proto && !t.stock && !t.hist).sort((a, b) => D.power(a) - D.power(b));
    if (e === 'cold' && rand() < MAUS) return 'maus';
    const lo = Math.floor((0.05 + TUNE.lo * Math.min(1, g / 250)) * (list.length - 1)), hi = Math.ceil((0.45 + 0.55 * Math.min(1, g / GAUGE.max)) * (list.length - 1));
    return list[lo + Math.floor(rand() * (hi - lo + 1))].id;
  }
  const FRONT_MAX = 1000, TEAM = 8;               // 防衛線・侵攻戦・陣取り戦: ゲージの上限と味方の両数
  // 8対8のゲージは 1000 より先も上がる。敵の強さは、架空兵器群（js/special.js の PARTY）に勝つまで 1000 で止める
  const GAUGE_TOP = 9999, DUELS = ['dm', 'zone', 'beacon', 'core'];
  const topOf = mode => gaugeKey(mode) === 'zone' ? GAUGE_TOP : FRONT_MAX;      // 列車戦も8対8の共通ゲージ
  const gaugeKey = mode => TK.front.duel(mode) ? 'zone' : mode;      // 8対8の3つ（陣取り・ビーコン・司令部）はゲージと連勝が共通
  const front = mode => (K.state().fronts || {})[gaugeKey(mode)] || 0;      // モードごとに別の達人ゲージ（迎撃戦とも別）
  const fillLevel = () => D.levelOf(K.state().fillXp || 0);       // 追加の AI は、全員で1つの経験値を育てる
  // 追加の AI の戦車: 車庫で余っている強い車両から。足りなければ自分の戦車と同じ物
  function fillers(st, team, me, n, mode) {
    const used = new Set([me.uid].concat(team.map(c => c.tank))), lv = fillLevel();
    const strongest = (a, b) => D.power(TK.byId[b.id]) - D.power(TK.byId[a.id]);
    const free = st.garage.filter(g => !used.has(g.uid) && K.aiCanRide(g.id) && !TK.byId[g.id].fly).sort(strongest);
    // 自走砲は地点を取れないので、追加の AI は1両まで。足りない分は、車庫の一番強い戦車と同じ物
    const tanks = free.filter(g => !TK.byId[g.id].arty), guns = free.filter(g => TK.byId[g.id].arty).slice(0, 1);
    const spare = tanks[0] || st.garage.filter(g => K.aiCanRide(g.id) && !TK.byId[g.id].arty && !TK.byId[g.id].fly).sort(strongest)[0] || (K.aiCanRide(me.id) ? me : { uid: me.uid, id: 'm1a2' });
    const want = mode === 'beacon' ? g => TK.byId[g.id].wheels : mode === 'core' ? g => TK.byId[g.id].rapid : null, fit = want && tanks.find(want);
    if (fit) tanks.unshift(...tanks.splice(tanks.indexOf(fit), 1));
    const list = tanks.concat(tanks.length >= n ? [] : guns);
    return Array.from({ length: n }, (_, k) => { const g = list[k] || spare; return { id: g.id, uid: g.uid, mod: totalMod(g), camo: g.camo, crew: 'fill' + k, fill: true, level: lv, skill: D.skill(lv) }; });
  }
  // 強さの振れ: 2連勝目から1勝ごとに +60、連敗は -60（最大±180）。毎回±40の運も足す。ゲージの表示と報酬は元のまま
  const streak = mode => (K.state().streak || {})[gaugeKey(mode)] || 0;       // 正は連勝、負は連敗の数
  const swingOf = run => Math.sign(run) * Math.min(180, Math.max(0, Math.abs(run) - 1) * 60);
  // 8対8の敵の自走砲とロケットは合わせて2両まで、うちロケットは1両まで。超えた分は戦車にする
  function capArty(lineup, g, rand) {
    let all = 0, rocket = 0;
    lineup.ids = lineup.ids.map(id => {
      const a = TK.byId[id].arty;
      if (!a) return id;
      if (all >= 2 || a.n && rocket >= 1) return tankFor(g, rand);
      all++; if (a.n) rocket++;
      return id;
    });
  }
  const FRONT_LEVELS = [0, 100, 200, 300, 400, 600, 800, 1000];
  // 難易度を選んで出撃できる上限: 勝ったことのある強さと、今のゲージの少し下（記録を始める前の分）の大きい方
  const frontWon = mode => Math.max((K.state().frontWon || {})[gaugeKey(mode)] || 0, front(mode) - GAUGE.win);
  // level: 難易度を選んで出撃するとき（ゲージも連勝も動かない）
  // pure: 勲章強化なし。ルール・敵の編成・AI の強さ・ゲージの増減は普段と同じで、どちらの車両にも改造が付かないだけ
  function frontOpt(mode, level, pure) {
    const st = K.state(), team = K.team(), me = K.tankOf(st.player), fixed = level != null, gauge = fixed ? level : front(mode), seed = Math.floor(Math.random() * 1e9) + 1;
    let s = seed % 2147483646 + 1; const rand = () => (s = s * 48271 % 2147483647) / 2147483647; rand(); rand();
    const power = fixed ? level : Math.max(0, Math.min(st.novaBeaten ? topOf(mode) : FRONT_MAX, gauge + swingOf(streak(mode)) + Math.round(rand() * 80 - 40)));      // この戦いの敵の強さ
    const all = mode === 'train' ? TK.TRAIN_MAPS : mode === 'zone' || mode === 'dm' ? TK.ZONE_MAPS : mode === 'beacon' ? TK.BEACON_MAPS : mode === 'core' ? TK.CORE_MAPS : null, maps = all && all.filter(m => m.wide), map = maps ? maps[Math.floor(rand() * maps.length)].id : null;      // 8対8の戦場は毎回でたらめ
    const lineup = TK.front.duel(mode) ? TK.tactics.lineup(power, rand, mode) : null;
    // 架空兵器群: ゲージ1000以上で3連勝以上のとき、2回に1回。8両は固定
    const party = !!lineup && !fixed && DUELS.includes(mode) && gauge >= FRONT_MAX && streak(mode) >= 3 && (TK.forceParty || Math.random() < 0.5);
    if (party) Object.assign(lineup, { name: '架空兵器群', ids: TK.special.PARTY.slice(), persona: null });
    else if (lineup) capArty(lineup, power, rand);
    // 勝つと報酬の近未来戦車がもらえる戦いには、その車両を敵に1両混ぜる
    const prize = lineup && !party ? TK.special.nextReward(mode, gauge, st) : null;
    let prizeAt = -1;
    if (prize) { const plain = lineup.ids.map((id, i) => TK.byId[id].fly || TK.byId[id].arty || TK.byId[id].scale ? -1 : i).filter(i => i >= 0); prizeAt = plain.length ? plain[Math.floor(rand() * plain.length)] : 0; lineup.ids = lineup.ids.slice(); lineup.ids[prizeAt] = prize; }
    let rival = null;      // ライバル敵（enemy/rivals.js）: 8対8の敵の1両を置き換える
    if (lineup && !party) { const pick = TK.rivals.plan(lineup.ids, rand, power); if (pick && pick.i !== prizeAt) { lineup.ids = lineup.ids.slice(); lineup.ids[pick.i] = pick.id; rival = { key: pick.key, id: pick.id, as: pick.as, rank: pick.rank }; } }
    const allies = team.map(c => { const g = K.tankOf(c.tank); return { id: g.id, mod: totalMod(g), camo: g.camo, crew: c.uid, level: K.level(c), skill: D.skill(K.level(c)) }; });
    // 追加の AI は、8人戦の画面で選んだ車両。足りない分（選んでいない）は今までどおり車庫から
    const picked = K.eight().slice(3).filter(x => x.g).map(x => x.g), fill = fillers(st, team, me, TEAM - 1 - allies.length, mode);
    allies.push(...fill.map((f, k) => { const g = picked[k]; return g ? Object.assign({}, f, { id: g.id, mod: totalMod(g), camo: g.camo }) : f; }));
    if (pure) for (const a of allies) a.mod = null;
    return {
      mode: 'team', stage: map || (TK.FIELD_VARIANTS[mode] ? TK.FIELD_VARIANTS[mode][Math.floor(rand() * TK.FIELD_VARIANTS[mode].length)] : mode + '_field'), difficulty: 'easy', tank: me.id, size: 1 + allies.length, mission: mode, seed,
      rival, siege: { gauge, front: mode, fixed, pure: !!pure, party }, front: { mode, gauge: power, map, lineup, pure: !!pure }, pool: TK.front.POOL.concat(lineup ? lineup.ids : [], mode === 'train' ? ['train_gun'] : []),
      roster: { playerMod: pure ? null : totalMod(me), playerCamo: me.camo, foes: [], allies }
    };
  }
  // 防衛線はどこまで耐えたか、侵攻戦は勝ち負けと落とした司令部の数で決める
  const AWARD_MEDALS = 2, AWARD_MAX = 5;           // 8人戦: 自分が取った表彰1つにつき勲章（5つまで数える）
  const HOLD_PAR = 5;                              // この値を耐えるとゲージは変わらない。超えた分だけ上がる（1波を2として数える。全5波＝10）
  function frontFinish(B, info, guest) {
    const st = K.state(), M = B.mission, hold = info.front === 'hold', before = front(info.front), level = info.gauge, win = B.state === 'win';
    const zone = TK.front.duel(info.front), waves = hold ? Math.max(0, win ? M.wave : M.wave - 1) : 0, done = hold || zone ? 0 : M.done || 0, worth = waves * 2;      // 波は半分の5つにしたので、勲章とゲージは2倍で数える
    const mine = B.tanks.filter(t => t.team === 0 && t.core === undefined && !t.hq && !t.post), kills = mine.reduce((n, t) => n + (t.kills || 0), 0), dealt = mine.reduce((n, t) => n + (t.dealt || 0), 0);
    // 功績値（front.js）: デスマッチ以外は、撃破以外の働きも勲章になる。隊の分は与ダメージと同じに数え、自分の分は上乗せ（20まで）
    const share = (dealt + mine.reduce((n, t) => n + (t.merit || 0), 0)) / Math.max(1, mine.length / 4);
    const me = B.player, fought = !!me && ((me.kills || 0) > 0 || (me.dealt || 0) > 0.2 || info.front !== 'hold' && (me.merit || 0) >= 1);      // 防衛線は拠点にいるだけで功績が付くので数えない      // 自分が戦っていなければ、勲章は出ない
    const feat = me && me.merit || 0, bonus = Math.min(20, feat * 2);
    // 表彰は結果の画面に出るものと同じ（scoreboard.js）
    const awards = fought ? TK.scoreboard.awards(B, [].concat(...TK.scoreboard.sides(B).map(x => x.rows))).length : 0, prize = Math.min(AWARD_MAX, awards) * AWARD_MEDALS;
    const gain = !fought ? 0 : Math.round((hold ? worth * (6 + level / 50) + share / 3 : win ? 30 + level / 10 + share / 4 : (zone ? 10 : done * 8) + share / 4) * MEDAL_RATE + (bonus + prize) * MEDAL_RATE);
    const fixed = !!info.fixed, beat = hold ? worth > HOLD_PAR : win;
    if (fought && beat) st.frontWon = Object.assign({}, st.frontWon, { [gaugeKey(info.front)]: Math.max((st.frontWon || {})[gaugeKey(info.front)] || 0, level) });
    let up = fixed ? 0 : hold ? Math.max(-GAUGE.lose, Math.min(24, (worth - HOLD_PAR) * 4)) : win ? GAUGE.win : -GAUGE.lose, lower;
    if (guest && up > 0 && before > level) { up = Math.max(1, Math.round(up * (1 - (before - level) / 100))); lower = level; }
    st.fronts = Object.assign({}, st.fronts, { [gaugeKey(info.front)]: Math.max(0, Math.min(topOf(info.front), before + up)) }); st.medals += gain;
    const special = info.party && win && fought && TK.special.claimParty() || TK.special.claimWin(info.front, level, win && fought);      // 8対8で勝つと報酬の近未来戦車（js/special.js）
    // 連勝・連敗（防衛線は、ゲージが上がる波数まで耐えたら勝ち。戦っていない戦いは数えない）
    let run = streak(info.front);
    if (fought && !fixed) {
      const won = hold ? worth > HOLD_PAR : win;
      run = won ? Math.max(0, run) + 1 : Math.min(0, run) - 1;
      st.streak = Object.assign({}, st.streak, { [gaugeKey(info.front)]: run });
    }
    const crew = [];
    for (const [i, c] of K.team().entries()) {
      const k = K.xpKey(K.rides(c)), lv0 = K.level(c), xp = D.XP.battle + (win ? D.XP.win : 0);
      // 通信の参加者の仲間は、戦場では別の名前（modes/coop.js）
      const name = guest ? 'ai' + i + ':' + TK.net.session.state.me : c.uid, own = B.tanks.find(t => t.team === 0 && t.crew === name), n = own ? own.kills || 0 : 0, total = xp + n * (D.XP.kill || 0);
      const vet = K.gainXp(c, k, total, own ? own.id : guest ? null : K.rides(c)); c.battles++; c.kills = (c.kills || 0) + n;
      crew.push({ name: c.name, gain: total, lv0, lv: K.level(c), vet });
    }
    if (!guest) {                                                // 追加の AI は部屋主のもの
      const lv0 = fillLevel(), xp = D.XP.battle + (win ? D.XP.win : 0);
      const prev = st.fillXp || 0; st.fillXp = prev + xp;
      // 追加の AI の上限超えの分は、8人戦の画面で選んだ車両（無ければ車庫から乗った車両）に順番に足す。自分の車両の写しは飛ばす
      // 追加の AI の上限超えの分は、この戦いで追加の AI が乗った車両に順番に足す。自分の車両の写しは飛ばす
      const rode = [...new Set(B.tanks.filter(t => t.team === 0 && /^fill/.test(t.crew || '')).map(t => t.id))].map(id => st.garage.find(g => g.id === id && g.uid !== st.player)).filter(Boolean);
      const vet = K.bank(st, 'fillOv', K.overflow(prev, st.fillXp), () => { st.fillTurn = (st.fillTurn || 0) + 1; return rode[(st.fillTurn - 1) % rode.length]; });
      crew.push({ name: '追加のAI（4両共通）', gain: xp, lv0, lv: fillLevel(), vet });
    }
    K.save();
    return { fixed, pure: !!info.pure, level, myKills: me && me.kills || 0, myDealt: me && me.dealt || 0, merit: Math.round(feat * 10) / 10, bonus: fought ? Math.round(bonus * MEDAL_RATE) : 0, awards: Math.min(AWARD_MAX, awards), prize: Math.round(prize * MEDAL_RATE), front: info.front, score: !zone ? null : info.front === 'beacon' ? [TK.front.pct(0), TK.front.pct(1)] : info.front === 'core' ? [Math.floor(M.core[1].hurt), Math.floor(M.core[0].hurt)] : info.front === 'dm' ? M.kills.slice() : info.front === 'train' ? [M.train.passed[0], TK.trainMode.pct(0), M.train.passed[1], TK.trainMode.pct(1)] : M.score.map(Math.floor), waves, done, win, kills, dealt, gain, medals: st.medals, before, gauge: front(info.front), streak: run, lower, crew, special };
  }
  const FIXED_BOSS = { 200: 'giant' };                   // 固定の難易度で、3波目が決まっているもの
  function makeWaves(g, stage, rand, fixed) {
    const pick = list => list[Math.floor(rand() * list.length)];
    // 戦車は1両ごとに時代を引く。同じ時代の中では、ゲージが上がるほど強い車両まで出る（400で一番強い車両まで）
    const pools = {};
    for (const e of ERA_LIST) pools[e] = TK.TANKS.concat(['vt1k', 'udes20k', 'obj268k'].map(id => TK.byId[id])).filter(t => t.era === e && t.id !== 'maus' && !t.proto).sort((a, b) => D.power(a) - D.power(b));
    const q = Math.min(1, g / 250);
    // その時代の、今のゲージで出る戦力の帯
    const band = e => {
      const list = pools[e], lo = Math.floor((0.05 + TUNE.lo * q) * (list.length - 1)), hi = Math.ceil((0.45 + 0.55 * Math.min(1, g / GAUGE.max)) * (list.length - 1));
      return list.slice(lo, hi + 1);
    };
    const tank = () => {
      const e = drawEra(g, rand);
      if (e === 'cold' && rand() < MAUS) return 'maus';
      return pick(band(e)).id;
    };
    // 旧式の大群の時代: 主に出る時代（冷戦か現代の多い方）の1つ前
    const mix = mixAt(g), oldEra = mix[2] > mix[1] ? 'cold' : 'ww2';
    const total = Math.round(countOf(g));                    // 出撃する両数に関係なく、4両の隊を前提にした数
    let trains = 0, convoys = 0, helis = 0, flaks = 0, pans = 0, golis = 0;
    return [0, 1, 2].map(w => {
      // 装輪車・自走砲・要塞砲・列車は、波ごとに時代を1つ引く
      const era = drawEra(g, rand), sfx = { ww2: '', cold: '_c', modern: '_m' }[era];
      const foes = f => TK.FOE_TANKS.filter(t => t.foe === f && t.era === era);
      const n = Math.max(1, Math.floor(total / 3) + (w >= 3 - total % 3 ? 1 : 0));   // 余りは後の波へ
      // 列車は1戦に1本（2波目から）。輸送部隊は1戦に1回で、1波目か2波目。巨大要塞砲は3波目だけ
      const can = pool(tier(g), stage, g).filter(k => (!isTrain(k) || (!trains && w > 0)) && (k !== 'convoy' || (!convoys && w < 2)) && (k !== 'heli' || !helis) && (k !== 'flak' || !flaks) && (k !== 'panjan' || !pans) && (k !== 'goliath' || !golis) && (k !== 'giant' && k !== 'boss' || w === 2));
      const drawn = pick((can.length ? can : ['tank']).flatMap(k => HALF_ODDS[k] ? [k] : [k, k])), kind = fixed && w === 2 && FIXED_BOSS[g] || drawn;
      const ids = [];
      let guards = 0;
      if (kind === 'heli') {
        // ヘリは難易度で2〜7機（ゲージ50で2、50ごとに1機増えて300から7機。機種はでたらめ）。残りは通常の戦車（2両以上）
        helis++;
        const air = Math.min(7, 2 + Math.max(0, Math.floor((g - 50) / 50)));
        for (let i = air; i > 0; i--) ids.push(pick(['mi24', 'ah1', 'ah64', 'ka52', 'ec665', 'mi28', 'a129']));
        while (ids.length < Math.max(n, air + 2)) ids.push(tank());
      } else if (kind === 'panjan') {
        // パンジャンドラムは難易度が上がるほど多い（ゲージ50で3、400で10）。残りは通常の戦車
        pans++;
        for (let i = Math.min(10, 3 + Math.max(0, Math.floor((g - 50) / 50))); i > 0; i--) ids.push('panjan');
        const rest = Math.max(n, 4);
        for (let i = 0; i < rest - 1; i++) ids.push(tank());
      } else if (kind === 'goliath') {
        // ゴリアテは難易度が上がるほど多い（ゲージ0で4、360で10）。残りは通常の戦車
        golis++;
        for (let i = Math.min(10, 4 + Math.floor(g / 60)); i > 0; i--) ids.push('goliath');
        const rest = Math.max(n, 4);
        for (let i = 0; i < rest - 1; i++) ids.push(tank());
      } else if (kind === 'flak') {
        // 対空砲は2〜4門。残りは通常の戦車
        flaks++;
        for (let i = Math.min(4, 2 + Math.floor(g / 150)); i > 0; i--) ids.push('zu23');
        while (ids.length < Math.max(n, 5)) ids.push(tank());
      } else if (kind === 'boss') {
        const less = Math.round(bossStats(g).hp / BOSS.perTank);
        ids.push(BOSS.id);
        while (ids.length < n - less + 1) ids.push(tank());
      } else if (kind === 'giant') {
        // 砲3基と護衛（装輪車の走れる地形では装甲車、ほかは軽い戦車）。残りは通常の戦車
        const light = WHEEL_OK[stage] ? foes('wheeled').filter(t => !t.arc) : pools[era].filter(t => !t.arc && !t.atgm).sort((a, b) => a.ton - b.ton).slice(0, 3);
        for (let i = 0; i < GIANT_GUNS; i++) ids.push('fort_x' + fortSfx(g));
        for (let i = 0; i < GIANT_GUARDS; i++) ids.push(pick(light).id);
        while (ids.length < n) ids.push(tank());
        guards = GIANT_GUARDS;
      } else if (kind === 'convoy') {
        convoys++;
        const m = Math.round(n * CONVOY.escort);
        while (ids.length < m) ids.push(tank());
        guards = ids.length;
      } else if (kind === 'charge') {
        // 速い戦車（砲塔があり、ミサイルでないもの）。装輪車の走れる地形では装輪車と交互に
        const list = band(era).filter(t => !t.arc && !t.atgm).sort((a, b) => b.speed - a.speed);
        const fast = list.slice(0, Math.max(3, Math.ceil(list.length * CHARGE_FAST))), wheeled = WHEEL_OK[stage] ? foes('wheeled').filter(t => !t.arc) : [];
        for (let i = 0; i < n; i++) ids.push(pick(wheeled.length && i % 2 === 0 ? wheeled : fast).id);
      } else if (kind === 'barrage') {
        // 砲は2両まで（自走砲とロケット砲）。続く ESCORTS 両が護衛、残りは通常の戦車
        ids.push(pick(foes('spg')).id, foes('rocket')[0].id);
        while (ids.length < n) ids.push(tank());
        guards = Math.min(ESCORTS, ids.length - 2);
      } else if (kind === 'old') {
        const list = band(oldEra);
        for (let i = 0; i < n * 2; i++) ids.push(pick(list).id);
      } else {
        if (isTrain(kind)) { trains++; ids.push('train_gun' + sfx, 'train_loco' + sfx, 'train_gun' + sfx); }
        if (kind === 'ironline') ids.push(foes('rocket')[0].id);
        if (kind === 'spg') for (let i = 0; i < (n >= 5 ? 2 : 1); i++) ids.push(pick(foes('spg')).id);
        if (kind === 'rocket') ids.push(foes('rocket')[0].id);
        if (kind === 'fort') ids.push('fort_l' + sfx, pick(foes('spg')).id);
        if (kind === 'bastion') { ids.push('fort_x' + fortSfx(g), pick(foes('spg')).id); if (n >= 5) ids.push(pick(foes('spg')).id); }
        const extra = isTrain(kind) ? Math.max(n, ids.length + 1) : n;          // 列車の3両も数に含める
        while (ids.length < extra) ids.push(kind === 'rocket' && WHEEL_OK[stage] ? pick(foes('wheeled')).id : tank());
      }
      return { kind, name: COMPS[kind].name, ids, guards, trucks: kind === 'convoy' ? CONVOY.trucks : 0, boss: kind === 'boss' ? Object.assign({ id: BOSS.id }, bossStats(g)) : null };
    });
  }

  // ---- 出撃。途中で抜けた戦い（メニューへ・最初から・閉じた）は、次に開くときに負けとして数える
  function settle() {
    const st = K.state();
    if (!st.siegeOpen) return false;
    st.siegeOpen = false; st.gauge = Math.max(0, st.gauge - GAUGE.lose); K.save(); return true;
  }
  // 報酬の超重戦車: まだ持っていなければ車庫に入れる（売れない: proto）
  function claim() {
    const st = K.state();
    if (won() < BOSS.claim || st.garage.some(g => g.id === BOSS.reward)) return false;
    st.garage.push({ uid: 'g' + st.next++, id: BOSS.reward }); K.save(); return true;
  }
  const lineUp = () => [{ who: 'player', uid: K.state().player }].concat(K.team().map(c => ({ who: c, uid: c.tank })));
  // 固定の難易度: そのゲージ以上の戦いに一度勝つと、いつでも遊べる（達人ゲージは動かない）
  const LEVELS = [0, 100, 200, 300];      // 0 はいつでも選べる
  const STATIONS = ['takasaki', 'isesaki'];      // 実在の駅前の戦場（field/city_gunma.js）
  const won = () => K.state().siegeWon || 0;
  function battleOpt(forced) {
    settle();
    const st = K.state(), team = K.team(), me = K.tankOf(st.player), seed = Math.floor(Math.random() * 1e9) + 1;
    let s = seed % 2147483646 + 1; const rand = () => (s = s * 48271 % 2147483647) / 2147483647; rand(); rand();
    const fixed = !!forced && forced.level !== undefined, level = fixed ? forced.level : st.gauge;
    // 戦場は毎回でたらめ。駅前の戦場（高崎・伊勢崎）の出る確率は、ほかの戦場の半分
    const auto = () => { const list = STAGES.concat(STAGES, STATIONS); return list[Math.floor(rand() * list.length)]; };
    const stage = (forced && forced.stage) || auto();
    let waves = makeWaves(level, stage, rand, fixed);
    if (TK.stock) waves = TK.stock.swapWaves(waves, seed);            // 一部の敵を、同じ時代で戦力の近い在庫の車両に置き換える
    // ライバル敵（enemy/rivals.js）: 2波目以降の1両を置き換える
    let rival = null;
    const later = waves.slice(1).filter(w => w.kind !== 'old' && w.kind !== 'convoy'),      // 旧式の大群（耐久が下がる）と輸送部隊は避ける
      flat = [].concat(...later.map(w => w.ids.map((id, i) => ({ w, i, id }))));
    const pick = TK.rivals.plan(flat.map(x => x.id), rand, level);
    if (pick) { const x = flat[pick.i]; x.w.ids = x.w.ids.slice(); x.w.ids[x.i] = pick.id; rival = { key: pick.key, id: pick.id, as: pick.as, rank: pick.rank, wave: waves.indexOf(x.w) + 1 }; }
    return {
      mode: 'team', stage, difficulty: 'easy', tank: me.id, size: 1 + team.length, mission: 'siege', seed, rival, siege: { gauge: level, fixed }, waves, waveSec: WAVE_SEC, batch: TUNE.batch, every: TUNE.every, heal: TUNE.heal,
      alt: TK.stock ? TK.stock.lastAlt : {},                          // 置き換えた車両 → 元の車両（読めないときに戻す）
      roster: {
        playerMod: totalMod(me), playerCamo: me.camo,
        allies: team.map(c => { const g = K.tankOf(c.tank); return { id: g.id, mod: totalMod(g), camo: g.camo, crew: c.uid, level: K.level(c), skill: D.skill(K.level(c)) }; }),
        foes: [].concat(...waves.map(w => w.ids))
      }
    };
  }
  const begin = o => { if (o && o.daily) return TK.daily.begin(); if (o && (o.fixed || o.front)) return; K.state().siegeOpen = true; K.save(); };   // 固定の難易度は、途中で抜けても何も減らない

  // ---- 終わったら: 勲章とゲージ。仲間の経験値はキャンペーンと同じ
  function finish(B, info, guest) {
    if (info && info.daily) return TK.daily.finish(B, info.daily);
    const mastery = TK.mastery.record(B);      // 車両ごとの熟練（勲章を足すので、下の「持っている数」より先）
    if (info && info.front) return Object.assign(frontFinish(B, info, guest), { mastery });
    const st = K.state(), win = B.state === 'win', fixed = !!(info && info.fixed), before = fixed ? info.gauge : st.gauge, level = guest ? info.gauge : before,      // 通信のゲストは、戦った難易度（部屋主の達人ゲージ）で数える
      waves = B.mission.wave;
    let lower;                                     // 上がり幅を減らしたときの部屋の難易度
    const mine = B.tanks.filter(t => t.team === 0 && t.crew);
    const kills = mine.reduce((n, t) => n + (t.kills || 0), 0);
    const dealt = mine.reduce((n, t) => n + (t.dealt || 0), 0);      // 勲章の撃破の分は与ダメージ（敵1両を削り切って1）
    const gain = B.reason === 'idle' ? 0 : Math.round((win ? 10 + level / 10 + dealt / 2 : 5 + waves * 3 + dealt / 4) * MEDAL_RATE);    // 当てずに終わったら0
    st.medals += gain;
    if (!fixed) {
      // 自分より低い難易度の部屋で勝ったゲストは、差に応じて上がり幅を減らす（差0で満額、差100以上で1）
      const up = guest ? Math.max(1, Math.round(GAUGE.win * (1 - Math.max(0, before - level) / 100))) : GAUGE.win;
      if (win && up < GAUGE.win) lower = level;
      st.gauge = Math.max(0, Math.min(GAUGE.max, before + (win ? up : -GAUGE.lose)));
      if (!guest) st.siegeOpen = false;
      if (win) st.siegeWon = Math.max(won(), level);
    }
    const crew = [];
    if (guest) for (const c of K.team()) {
      const k = K.xpKey(K.rides(c)), lv0 = K.level(c), xp = D.XP.battle + (win ? D.XP.win : 0);
      const vet = K.gainXp(c, k, xp, K.rides(c)); c.battles++;
      crew.push({ name: c.name, gain: xp, lv0, lv: K.level(c), vet });
    }
    for (const t of guest ? [] : mine) {
      if (t.crew === 'player') continue;
      const c = st.crew.find(c => c.uid === t.crew); if (!c) continue;
      const k = K.xpKey(t.id), lv0 = K.level(c, t.id), xp = D.XP.battle + (t.kills || 0) * D.XP.kill + (t.dead ? 0 : D.XP.survive) + (win ? D.XP.win : 0);
      const vet = K.gainXp(c, k, xp, t.id); c.kills += t.kills || 0; c.battles++;
      crew.push({ name: c.name, gain: xp, lv0, lv: K.level(c, t.id), vet });
    }
    K.save();
    const gift = win && !fixed && claim();
    return { mastery, lower, gift, win, kills, dealt, waves, gain, medals: st.medals, fixed, before, gauge: st.gauge, crew };
  }

  // 改造に使った勲章の合計と、売ったときに戻る数（半分・端数は切り捨て）
  const spent = g => Object.keys(UPGRADES).reduce((n, k) => n + priceOf(0, level(g, k), g, k), 0);
  const refund = g => Math.floor(spent(g) / 2);
  // 強化のリセット: 使った勲章の7割が戻る（画面で確認してから呼ぶ）
  const resetBack = g => Math.floor(spent(g) * 7 / 10);
  function resetMods(uid) {
    const st = K.state(), g = K.tankOf(uid);
    if (!g || !spent(g)) return 'リセットする強化がありません';
    st.medals += resetBack(g); delete g.mod; K.save(); return true;
  }
  return { totalMod, TUNE, WAVE_SEC, veteran, VET, NATION, FRONT_LEVELS, frontWon, streak, FRONT_MAX, GAUGE_TOP, fillLevel, bossStats, tankFor, front, frontOpt, DOWN, downGain, lower, frontDownGain, lowerFront, RATE, exchange, exchangeOpen, BOSS, bossStats, claim, catchBase, LEVELS, won, ammoMax, spent, refund, resetBack, resetMods, needs, released, GAUGE, UPGRADES, BREAK_AT, pct, LEVEL_LIMIT, maxOf, move, costOf, priceOf, STAGES, COMPS, TIER_NAME, limited, medalShop, price, gauge, medals, tier, tierCap, trade, level, upgrade, makeWaves, mixAt, settle, battleOpt, begin, finish };
})();

