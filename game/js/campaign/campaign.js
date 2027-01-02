// 戦車戦 - キャンペーン: 進み具合（ブラウザに保存）、買い換え・仲間・出撃の準備と報酬
//  画面には触らない（画面は campaign_ui.js）。戦闘は combat.js の roster で決まった顔ぶれを出す
window.TK = window.TK || {};

TK.campaign = (function () {
  const D = TK.CAMPAIGN, KEY = 'tk-campaign-v2';      // v1（雇う形・13面）の保存は引き継がない
  let s = null;

  // ---- 保存と読み込み
  function fresh() {
    const st = { v: 2, money: D.START.money, merit: 0, cleared: 0, next: 1, garage: [], crew: [], player: null, stats: { battles: 0, wins: 0, kills: 0 }, medals: 0, gauge: 0, siegeOpen: false, siegeWon: 0, n42: 1, n44: 1 };
    st.player = add(st, D.START.tank).uid;
    return st;
  }
  function add(st, id) { const g = { uid: 'g' + st.next++, id }; st.garage.push(g); return g; }
  // クリアした面の数に応じて仲間が加わる。加わった名前を返す
  function join(st) {
    const out = [];
    D.CREW.forEach((m, k) => {
      if (st.cleared >= m.after && !st.crew.some(c => c.name === m.name)) { st.crew.push({ uid: 'c' + (k + 1), name: m.name, xp: 0, tank: null, kills: 0, battles: 0 }); out.push(m.name); }
    });
    return out;
  }
  function load() {
    try { const raw = localStorage.getItem(KEY); s = raw ? JSON.parse(raw) : null; } catch (e) { s = null; }
    if (!s || s.v !== 2) { s = fresh(); save(); }
    else if (!s.garage.some(g => g.uid === s.player)) {      // 自分の戦車が無くなった保存を直す（以前の不具合）
      const g = s.garage.find(g => !s.crew.some(c => c.tank === g.uid)) || s.garage[0] || add(s, D.START.tank);
      for (const c of s.crew) if (c.tank === g.uid) c.tank = null;
      s.player = g.uid; save();
    }
    // 40面までだったときの「全クリア」は、陸上大和に勝ったという意味。新しい40面（砲兵陣地）から遊べるようにする
    if (!s.n42) { s.n42 = 1; if (s.cleared === 40) s.cleared = 39; save(); }
    // 31面にラーテの面を差し込んだので、そこより先まで進んでいた人は1つずらす
    if (!s.n44) { s.n44 = 1; if (s.cleared >= 31) s.cleared++; save(); }
    if (s.medals === undefined) { s.medals = 0; s.gauge = 0; s.siegeOpen = false; }   // 迎撃戦を足す前の保存
    if (s.siegeWon === undefined) { s.siegeWon = Math.max(0, s.gauge - 12); save(); }      // 記録を始める前の分は、今のゲージから（勝ち1回で+12）
    return s;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch (e) { return false; /* 保存できない環境では、そのまま続ける */ } }
  function replace(next) { s = next; return save(); }        // 引き継ぎコードの読み込み
  const REWARD = 'oi', REWARDS = [REWARD, 'oi_k'];          // キャンペーンを全部クリアすると車庫にもらえる車両（オイ車と〇〇改の2両）
  function claim() {
    const st = state();
    const miss = REWARDS.filter(id => !st.garage.some(g => g.id === id));
    if (st.cleared < D.STAGES.length || !miss.length) return false;
    for (const id of miss) st.garage.push({ uid: 'g' + st.next++, id });
    save(); return true;
  }
  function reset() {
    if (s && TK.zukan) TK.zukan.sync();
    const had = s ? REWARDS.filter(id => s.garage.some(g => g.id === id)) : [], ratte = !!s && s.garage.some(g => g.id === 'ratte_p');
    const keepSp = s ? TK.special.IDS.filter(id => s.garage.some(g => g.id === id)) : [];
    s = fresh();
    for (const id of had) s.garage.push({ uid: 'g' + s.next++, id });      // クリア報酬は、やり直しても残す
    // 史実モード全クリアの限定車両は、キャンペーンをやり直しても車庫に残す（二度は配らないので、消すと取り戻せない）
    if (TK.history && TK.history.state().gift) s.garage.push({ uid: 'g' + s.next++, id: TK.history.GIFT });
    if (ratte) s.garage.push({ uid: 'g' + s.next++, id: 'ratte_p' });      // 続編クリアの報酬も残す
    for (const id of keepSp) s.garage.push({ uid: 'g' + s.next++, id });      // モードクリアの近未来戦車も残す（js/special.js）
    save(); return s;
  }
  const state = () => s || load();

  // ---- 階級
  function rankIndex(merit) { let i = 0; while (i + 1 < D.RANKS.length && merit >= D.RANKS[i + 1].merit) i++; return i; }
  const rank = () => D.RANKS[rankIndex(state().merit)];
  const nextRank = () => D.RANKS[rankIndex(state().merit) + 1] || null;

  // ---- 車庫
  const tankOf = uid => state().garage.find(g => g.uid === uid);
  function holder(uid) {
    if (state().player === uid) return 'player';
    const c = state().crew.find(c => c.tank === uid);
    if (c) return c.uid;
    const x = (state().extra || []).indexOf(uid);
    return x < 0 ? null : 'x' + x;
  }
  // 乗る枠（'player'・仲間の uid・8人戦だけの枠 'x0'〜'x3'）の車両
  const seatOf = who => who === 'player' ? state().player : who[0] === 'x' ? (state().extra || [])[+who.slice(1)] || null : (state().crew.find(c => c.uid === who) || {}).tank || null;
  function setSeat(who, uid) {
    const st = state();
    if (who === 'player') st.player = uid;
    else if (who[0] === 'x') { st.extra = [0, 1, 2, 3].map(i => (st.extra || [])[i] || null); st.extra[+who.slice(1)] = uid; }
    else st.crew.find(c => c.uid === who).tank = uid;
  }
  function buy(id) {
    const st = state(), p = D.PRICE[id];
    if (TK.special.IDS.includes(id)) return '報酬の車両で、買えません（' + TK.special.HOW[id] + '）';
    if ((TK.byId[id] || {}).proto) return id === 'ratte_p' ? '史実モードの続編の全クリア報酬で、買えません' : REWARDS.includes(id) ? 'キャンペーンの全クリア報酬で、買えません' : '史実モードの全クリア報酬で、買えません';
    if (!TK.SHOP.card(id)) return '店にない車両です';
    // tier は飛ばせない: 買えるのは、持っている車両の最高 tier の1つ上まで
    const tier = TK.SHOP.tierOf(id);
    if (tier > TK.siege.tierCap() + 1) return 'tier ' + TK.SHOP.ROMAN[tier - 1] + ' の戦車を持つと買えます';
    if (st.money < p) return '資金が足りません';
    st.money -= p; const g = add(st, id); save(); return g;
  }
  function sell(uid) {
    const st = state(), g = tankOf(uid);
    if (!g) return '車両がありません';
    if (holder(uid) === 'player') return '自分が乗っている車両は売れません';
    const pay = TK.SHOP.sellPay(g);
    if (pay === null) return '限定車両は売れません';
    const c = st.crew.find(c => c.tank === uid); if (c) c.tank = null;
    TK.zukan.sync();                           // 手放しても図鑑には残す
    st.garage = st.garage.filter(x => x !== g);
    st.money += pay;
    st.medals += TK.siege.refund(g); save(); return true;      // 改造に使った勲章は半分戻る
  }
  // 味方の AI が乗るヘリの数（自分が乗る1機は数えない）
  const AI_HELIS = 2;
  const aiHelis = st => st.crew.map(c => c.tank).concat(st.extra || []).filter(u => { const g = u && tankOf(u); return g && TK.byId[g.id].fly; }).length;
  // who: 'player' か仲間の uid。乗っていた人がいれば入れ替える
  function assign(who, uid) {
    const st = state(), was = holder(uid);
    const mine = seatOf(who);
    if (was === 'player' && who !== 'player' && !mine) return '自分の乗る戦車がなくなるので選べません';
    if (who !== 'player' && !aiCanRide((tankOf(uid) || {}).id)) return 'ミサイル・火炎・爆風の車両は、仲間の AI は乗れません';
    if (who[0] === 'x' && !extraCanRide((tankOf(uid) || {}).id)) return 'この車両は、8人戦の追加の枠には選べません';
    const before = { player: st.player, crew: st.crew.map(c => c.tank), extra: (st.extra || []).slice() }, helis = aiHelis(st);
    setSeat(who, uid);
    if (was && was !== who) setSeat(was, was === 'player' || mine && (was[0] === 'x' ? extraCanRide : aiCanRide)((tankOf(mine) || {}).id) ? mine : null);
    if (aiHelis(st) > Math.max(AI_HELIS, helis)) {      // 超えるなら元に戻す
      st.player = before.player; st.crew.forEach((c, i) => { c.tank = before.crew[i]; }); st.extra = before.extra;
      return '味方の AI が乗るヘリは2機までです';
    }
    save(); return true;
  }

  // 仲間の経験値は、戦車などの近距離（xp）と、自走砲・ロケット砲の遠距離（xp2）で別に貯まる
  const xpKey = id => (TK.byId[id] || {}).arty ? 'xp2' : 'xp';
  const rides = c => (c.tank && tankOf(c.tank) || {}).id;
  const level = (c, id) => D.levelOf(c[xpKey(id || rides(c))] || 0);      // id を省くと、今乗っている車両の階位

  // 階位が上限に届いた後の経験は、800 ごとに、乗った車両の改造の段に 0.5 ずつ足す（装填→火力→防御→機動の順）。
  //  勲章で上げた段（g.mod）とは別の g.vet に置くので、リセットしても勲章にはならず、残る
  const OVER_STEP = 800, VET_KEYS = ['reload', 'power', 'armor', 'speed'];
  const overflow = (prev, next) => Math.max(0, next - Math.max(prev, D.xpOf(D.MAX_LEVEL)));      // 上限より前の分と、前の保存にたまっていた分は数えない
  function vetStep(g) {
    for (let i = 0; i < VET_KEYS.length; i++) {
      const key = VET_KEYS[(g.vetN || 0) % VET_KEYS.length];
      g.vetN = (g.vetN || 0) + 1;
      if (key === 'speed' && ((g.mod || {}).speed || 0) >= TK.siege.maxOf('speed', g)) continue;
      g.vet = Object.assign({}, g.vet, { [key]: ((g.vet || {})[key] || 0) + 0.5 });
      return TK.byId[g.id].name + ' ' + TK.siege.UPGRADES[key].name + ' +0.5段';
    }
    return '';
  }
  // over を貯め（box[key]）、満ちた回数だけ pick() が返す車両に足す。戻り値は結果の画面の行
  function bank(box, key, over, pick) {
    const out = [];
    box[key] = (box[key] || 0) + over;
    while (box[key] >= OVER_STEP) {
      const g = pick();
      if (!g) break;      // 足す車両が無い時は、ためたままにする
      box[key] -= OVER_STEP;
      const text = vetStep(g);
      if (text) out.push(text);
    }
    return out;
  }
  // 仲間の経験を足す。ridden: この戦いで乗った車両（貸し出しや差し替えの車両には足さない）
  function gainXp(c, k, amount, ridden) {
    const prev = c[k] || 0, g = c.tank && tankOf(c.tank);
    c[k] = prev + amount;
    return bank(c, 'ov', overflow(prev, c[k]), () => g && g.id === ridden ? g : null);
  }

  // ---- 出撃: 戦闘の設定を作る。乗る車両のない仲間は留守番
  // 癖の強い車両（ミサイル・火炎・爆風）は AI に乗せない。前の保存で乗っている仲間は留守番
  const aiCanRide = id => { const t = TK.byId[id]; return !!t && !(t.atgm || t.msl || t.flameAlt || t.jet || t.foe === 'super'); };      // ヘリは味方の AI も乗れる（八咫烏だけはプレイヤー専用）
  // 8人戦の追加の枠も、仲間の AI と同じ条件
  const extraCanRide = aiCanRide;
  // 8人戦の8両: 自分・仲間3人・追加の4枠。売った車両や重なった車両の枠は空にする
  function eight() {
    const st = state(), seen = new Set([st.player].concat(st.crew.map(c => c.tank)));
    const extra = [0, 1, 2, 3].map(i => { const u = (st.extra || [])[i], g = u && tankOf(u); if (!g || seen.has(u) || !extraCanRide(g.id)) return null; seen.add(u); return u; });
    return D.CREW.map(m => { const c = st.crew.find(c => c.name === m.name); return { who: c ? c.uid : null, label: m.name, g: c && c.tank && tankOf(c.tank) && aiCanRide(tankOf(c.tank).id) ? tankOf(c.tank) : null }; })
      .concat(extra.map((u, i) => ({ who: 'x' + i, label: TK.scoreboard.call(i + 3), g: u ? tankOf(u) : null })));
  }
  // 空いている枠は、余っている強い車両で埋める（自走砲は1両まで。画面で自由に変えられる）
  function fillEight() {
    const st = state(); st.extra = eight().slice(3).map(x => x.g ? x.g.uid : null);
    const used = new Set([st.player].concat(st.crew.map(c => c.tank), st.extra));
    const free = st.garage.filter(g => !used.has(g.uid) && extraCanRide(g.id) && !TK.byId[g.id].fly).sort((a, b) => D.power(TK.byId[b.id]) - D.power(TK.byId[a.id]));
    let guns = eight().filter(x => x.g && TK.byId[x.g.id].arty).length;
    for (const x of eight()) {
      if (x.g || !x.who) continue;
      let k = free.findIndex(g => !TK.byId[g.id].arty || guns < 1);
      if (k < 0) k = 0;
      const g = free.splice(k, 1)[0]; if (!g) break;
      if (TK.byId[g.id].arty) guns++;
      setSeat(x.who, g.uid);
    }
    save();
  }
  // 8人戦が開く条件: 車両を8両持っていて、仲間の AI が乗れるのが7両以上
  const eightOwned = () => Math.min(state().garage.length, state().garage.filter(g => extraCanRide(g.id)).length + 1);
  function team() { return state().crew.filter(c => c.tank && tankOf(c.tank) && aiCanRide(tankOf(c.tank).id)); }
  const HELIS = ['mi24', 'ah1', 'ah64', 'ka52', 'ec665', 'mi28', 'a129'];
  // 面ごとの配置の種。天気と時刻もこの種から決まるので、同じ面はいつも同じ戦場になる（面の間ではでたらめに割り振る。1面目は晴れ）
  const mapSeed = i => { let r = 20272070; for (let k = 0; k < i + 3; k++) r = r * 48271 % 2147483647; return r % 1000000000 + 1; };
  function battleOpt(i) {
    const st = state(), stg = D.STAGES[i];
    return {
      mode: 'team', stage: stg.stage, difficulty: 'easy', tank: tankOf(st.player).id, size: 1 + team().length,
      roster: { playerMod: TK.siege.totalMod(tankOf(st.player)), playerCamo: tankOf(st.player).camo, allies: team().map(c => ({ id: tankOf(c.tank).id, mod: TK.siege.totalMod(tankOf(c.tank)), camo: tankOf(c.tank).camo, crew: c.uid, level: level(c), skill: D.skill(level(c)) })), foes: stg.foes.map(id => TK.byId[id].fly ? HELIS[Math.floor(Math.random() * HELIS.length)] : id) },
      mission: stg.mission, campaign: { stage: i }, mapSeed: mapSeed(i), seed: Math.floor(Math.random() * 1e9) + 1
    };
  }
  const unlocked = i => i <= state().cleared;

  // ---- 終わったら: 報酬・戦功・経験値。B は TK.combat（t.crew と t.kills を読む）
  //  guest: 通信プレイのゲスト。報酬と記録は同じ。自分の仲間は戦車に乗っていないので、参加と勝ちの経験値だけ
  function finish(B, stageIndex, guest) {
    const st = state(), stg = D.STAGES[stageIndex], win = B.state === 'win';
    const mastery = TK.mastery.record(B);
    const rk0 = rankIndex(st.merit), bonus = 1 + D.RANKS[rk0].bonus;
    const mine = B.tanks.filter(t => t.team === 0 && t.crew);
    const kills = mine.reduce((n, t) => n + (t.kills || 0), 0);
    const base = Math.round(stg.reward * (win ? 1 : D.LOSE_PAY));
    // 撃破の分の報酬は、与えたダメージに比例する（敵1両を削り切って KILL_PAY）。戦功と経験値は撃破数のまま
    const dealt = mine.reduce((n, t) => n + (t.dealt || 0), 0);
    const dmgPay = Math.round(dealt * D.KILL_PAY(stageIndex));
    const pay = Math.round((base + dmgPay) * bonus / 10) * 10;
    const firstClear = win && stageIndex >= st.cleared;
    st.money += pay;
    st.merit += kills * D.MERIT.kill + (win ? D.MERIT.clear : D.MERIT.lose);
    st.stats.battles++; if (win) st.stats.wins++; st.stats.kills += kills;
    if (firstClear) st.cleared = Math.min(D.STAGES.length, stageIndex + 1);
    const crew = [];
    if (guest) for (const c of team()) {
      const k = xpKey(rides(c)), lv0 = level(c), gain = D.XP.battle + (win ? D.XP.win : 0);
      const vet = gainXp(c, k, gain, rides(c)); c.battles++;
      crew.push({ name: c.name, kills: 0, gain, lv0, lv: level(c), dead: false, vet });
    }
    for (const t of guest ? [] : mine) {
      if (t.crew === 'player') continue;
      const c = st.crew.find(c => c.uid === t.crew); if (!c) continue;
      const k = xpKey(t.id), lv0 = level(c, t.id), gain = D.XP.battle + (t.kills || 0) * D.XP.kill + (t.dead ? 0 : D.XP.survive) + (win ? D.XP.win : 0);
      const vet = gainXp(c, k, gain, t.id); c.kills += t.kills || 0; c.battles++;
      crew.push({ name: c.name, kills: t.kills || 0, gain, lv0, lv: level(c, t.id), dead: t.dead, vet });
    }
    const me = mine.find(t => t.isPlayer);
    const rk1 = rankIndex(st.merit), joined = join(st);
    save();
    const gift = claim();
    return { mastery, gift, joined, win, pay, base, dealt, myDealt: me ? me.dealt || 0 : 0, dmgPay, kills, myKills: me ? me.kills || 0 : 0, bonus, firstClear, crew, promoted: rk1 > rk0 ? D.RANKS[rk1].name : null, rank: D.RANKS[rk1].name, allClear: st.cleared >= D.STAGES.length };
  }

  return { eight, fillEight, eightOwned, REWARD, claim, load, save, replace, reset, state, rank, nextRank, tankOf, holder, buy, sell, assign, level, team, aiCanRide, gainXp, bank, overflow, xpKey, rides, battleOpt, unlocked, finish, KEY };
})();
