// 戦車戦 - 名前のあるライバル敵（架空の10人）。迎撃戦と8対8の作戦で、ときどき敵の1両がライバルに置き換わる（数は増えない）
//  見分けと通信の相手への伝達は、専用の迷彩（camo の rv_<鍵>）で行う。倒すとその迷彩が手に入る。勝敗の通算を残す
window.TK = window.TK || {};

TK.rivals = (function () {
  const DEG = Math.PI / 180, CHANCE = 0.25, KEY = 'tankwar.rivals.v1';
  //  cars: 時代ごとの乗車。敵より古い車両を選んだときは、置き換えた敵の性能まで引き上げる（boost）。face: 図鑑に出す車両の時代。skin: 専用の迷彩（camo.js に足す）。hp・reload・speed: 元の車両への倍率
  const LIST = {
    raven: { name: 'レイヴン', note: '遠くに止まって狙う', face: 'modern', cars: { ww2: 'jagdpanther', cold: 'leo1', modern: 'leo2a7' }, skin: [3, 0x2b2d33, 0x0d0e11, 0x6f7580] },
    blaze: { name: 'ブレイズ', note: '一直線に詰めて撃ちまくる', face: 'ww2', cars: { ww2: 't34', cold: 't62', modern: 't90' }, skin: [1, 0xd8d4c8, 0xc04020, 0xc04020], reload: 0.75 },
    phantom: { name: 'ファントム', note: '横や後ろへ回り込む', face: 'ww2', cars: { ww2: 'm18', cold: 'amx30', modern: 'type96' }, skin: [0, 0x2a2438, 0x151020, 0x5b3f7a] },
    bastion: { name: 'バスティオン', note: '間合いに入ると動かずに待つ', face: 'ww2', cars: { ww2: 'tiger', cold: 'chieftain', modern: 'merkava4' }, skin: [2, 0x3f5a46, 0x1f2e24, 0xb89a4a] },
    viper: { name: 'ヴァイパー', note: '撃つと物陰に隠れる', face: 'modern', cars: { ww2: 'm24', cold: 'm60', modern: 'leclerc' }, skin: [1, 0x6e7a2a, 0x1f240c, 0x1f240c] },
    reaper: { name: 'リーパー', note: '手負いを先に仕留める', face: 'cold', cars: { ww2: 'panther', cold: 'type74mbt', modern: 't14' }, skin: [3, 0x17181a, 0x6a0f12, 0x3a3c40] },
    vulture: { name: 'ヴァルチャー', note: '自走砲と後ろの車両を狙う', face: 'modern', cars: { ww2: 'cromwell', cold: 'tam', modern: 'arjun' }, skin: [0, 0xa8895c, 0x5c4326, 0xd9c49a] },
    hunter: { name: 'ハンター', note: '隊長をしつこく追う', face: 'ww2', cars: { ww2: 'pz4h', cold: 'centurion', modern: 'k2' }, skin: [2, 0x7a4a26, 0x33190a, 0xd8892e] },
    cyclone: { name: 'サイクロン', note: '止まらずに動き回る', face: 'ww2', cars: { ww2: 'm4', cold: 't64', modern: 't80bvm' }, skin: [1, 0x2f7f8a, 0xe4eef0, 0xe4eef0] },
    titan: { name: 'タイタン', note: '遅いがとても硬い', face: 'cold', cars: { ww2: 'tiger2', cold: 't10m', modern: 'm1a2' }, skin: [2, 0x8d949c, 0x454b52, 0xd8ad33], hp: 1.9, reload: 1, speed: 0.65 }
  };
  const has = k => Object.prototype.hasOwnProperty.call(LIST, k);
  // 迷彩は camo.js の一覧に足す（通信の相手にも見えるようにする）
  for (const k of Object.keys(LIST)) { const [mode, base, a, b] = LIST[k].skin; TK.camo.LIST.push({ id: 'rv_' + k, name: LIST[k].name, rival: k, mode, base, a, b }); }
  const keyOf = t => t && typeof t.camo === 'string' && t.camo.startsWith('rv_') && has(t.camo.slice(3)) ? t.camo.slice(3) : null;

  // ---- 引き上げ: 入れ替わる敵より古いか弱い車両は、足りない性能をその敵の値まで上げる（古い戦車が新しい敵並みになる）
  const ERA = ['ww2', 'cold', 'modern'];
  function boost(s, ref) {
    if (!ref || ERA.indexOf(s.era) >= ERA.indexOf(ref.era) && TK.CAMPAIGN.power(s) >= TK.CAMPAIGN.power(ref)) return s;
    const out = Object.assign({}, s);
    for (const k of ['hp', 'dmg', 'pen', 'shell', 'rico', 'trav', 'accel', 'kmh', 'speed', 'speedRoad', 'turn', 'turnAcc']) if (ref[k] > (s[k] || 0)) out[k] = ref[k];
    out.reload = Math.min(s.reload, ref.reload);
    out.armor = s.armor.map((v, i) => Math.max(v, ref.armor[i] || 0));
    // 貫通の判定は plates（厚さと傾き）を見る: 傾きはそのままで、斜めに当たる分を含めた厚さを敵に合わせる
    const eff = p => p.mm / Math.cos(p.slope);
    out.plates = {};
    for (const part of Object.keys(s.plates)) {
      out.plates[part] = {};
      for (const face of Object.keys(s.plates[part])) {
        const own = s.plates[part][face], o = ref.plates[part] && ref.plates[part][face];
        out.plates[part][face] = o && eff(o) > eff(own) ? { mm: Math.round(eff(o) * Math.cos(own.slope)), slope: own.slope } : own;
      }
    }
    return out;
  }
  // ---- 出撃の前（部屋主だけ）: 敵の顔ぶれ ids の1両をライバルの車両に置き換える。置き換えないときは null
  //  まだ倒していない相手を出やすくし、直前の相手は続けて出さない。gauge はこの戦いの強さ（腕前を決める）
  //  AI を比べる試験（ai-loop）と調整の試合では出さない
  function plan(ids, rand, gauge) {
    if (TK.noRivals || TK.evenMatch && !TK.combat.evenByMatch || TK.abX || TK.unitAB || rand() >= CHANCE) return null;
    const plain = id => { const s = TK.byId[id]; return s && !s.fly && !s.fixed && !s.arty && !s.boomer && !s.rail && !s.proto && !s.jet && !s.clip && !s.charge && !s.barrage && !s.rapid; };      // 連射・弾倉の車両とは入れ替えない（性能の引き上げが合わない）
    const slots = ids.map((id, i) => plain(id) && !/^(oi|musashi|ratte|maus)/.test(id) ? i : -1).filter(i => i >= 0);
    if (!slots.length) return null;
    const rec = records(), last = lastKey(), pool = [];
    for (const k of Object.keys(LIST)) if (k !== last) for (let n = rec[k].win ? 1 : 5; n > 0; n--) pool.push(k);
    // 相手 → 車両 → 入れ替える敵の順に選ぶ。敵より新しい車両は出さず、敵の1.5倍より強くなる組も避ける
    const power = TK.CAMPAIGN.power;
    const shuffled = list => { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    for (const key of shuffled(pool)) {
      for (const id of shuffled(Object.values(LIST[key].cars))) {
        const car = ids.includes(id) ? null : TK.byId[id];      // 敵にもういる車種は使わない（そちらがライバルになってしまう）
        const fit = car ? slots.filter(i => {
          const s = TK.byId[ids[i]];
          return ERA.indexOf(car.era) <= ERA.indexOf(s.era) && power(boost(car, s)) <= power(s) * 1.5;
        }) : [];
        if (!fit.length) continue;
        const i = fit[Math.floor(rand() * fit.length)];
        return { key, id, i, as: ids[i], rank: Math.min(3, TK.ace.enemyRank(gauge || 0) + 1) };
      }
    }
    return null;
  }
  // ---- 戦車が現れたとき（combat.js の makeTank、表示の前）: 予定の車両の最初の1両をライバルにする
  function tag(B, t, plan) {
    // 迎撃戦は始めに全部の敵を作って控えに回し（hidden）、波が来たら作り直すので、控えに回った車両は数えない
    if (t.team !== 1 || t.id !== plan.id || !has(plan.key) || B.rivalTank && !B.rivalTank.hidden) return false;
    if (plan.wave && B.rivalNext !== plan.key && !(!(B.net && B.net.guest) && B.mission && B.mission.wave === plan.wave)) return false;      // 迎撃戦: 予定の波でだけ（ほかの波の同じ車種はライバルにしない）
    B.rivalTank = t;      // 出撃の設定には戦車を入れない（同じ設定で再戦しても出る・通信で送れる）
    const R = LIST[plan.key], s = boost(t.spec, TK.byId[plan.as]), slow = R.speed || 1;
    t.camo = 'rv_' + plan.key; t.rival = plan.key; t.rivalRank = plan.rank; t.scaled = true;      // scaled: 通信の相手にも耐久の最大を送る
    t.spec = Object.assign({}, s, { hp: Math.round(s.hp * (R.hp || 1.3)), reload: s.reload * (R.reload || 0.85), baseHp: s.baseHp || s.hp, speed: s.speed * slow, speedRoad: s.speedRoad * slow });
    t.hp = t.spec.hp; t.reloadMax = t.spec.reload;
    return true;
  }
  // ---- 標的の選び方（combat.js の think の点数に掛ける。小さいほど狙う）
  function pref(t, o, B) {
    if (t.rival === 'reaper') return 0.08 + 0.92 * Math.pow(Math.max(0, o.hp) / o.spec.hp, 3);
    if (t.rival === 'vulture') {      // 自走砲、次に仲間より後ろにいる車両
      if (o.spec.arty) return 0.15;
      let sum = 0, n = 0;
      for (const x of B.tanks) if (x.team === o.team && !x.dead && !x.hidden) { sum += x.pos.distanceTo(t.pos); n++; }
      return n && o.pos.distanceTo(t.pos) > sum / n + 20 ? 0.35 : 1;
    }
    if (t.rival === 'hunter') return o === B.lead || o.isPlayer || o.human ? 0.2 : 1;
    return 1;
  }
  // ---- 考えるとき（combat.js の think の最後）: それぞれの癖で行き先を決める
  function goal(t, o, B) {
    const rank = t.rivalRank ?? 2;
    t.ace = rank; t.smart = rank >= 2;
    if (t.haul) return;                                   // ビーコンを運ぶ間は役目を優先
    const ai = t.ai, W = TK.world, d = t.pos.distanceTo(o.pos), from = Math.atan2(t.pos.x - o.pos.x, t.pos.z - o.pos.z);
    const to = (a, r) => ai.goal.set(Math.max(-W.WIDE + 8, Math.min(W.WIDE - 8, o.pos.x + Math.sin(a) * r)), 0, Math.max(-W.HALF + 8, Math.min(W.HALF - 8, o.pos.z + Math.cos(a) * r)));
    if (t.rival === 'raven') { if (d < 120) to(from, 160); else if (d < 200 && ai.vis) ai.goal.copy(t.pos); }      // 見えないのに止まらない
    else if (t.rival === 'blaze') to(from, 18);
    else if (t.rival === 'phantom') { if (d < 220) to((o.heading || 0) + ai.side * 115 * DEG, 45); }
    else if (t.rival === 'bastion') { if (ai.vis && d > 60 && d < 170) ai.goal.copy(t.pos); }
    else if (t.rival === 'viper') { if (d < 220 && t.reload > 1.2) { const c = TK.smartAI.cover(t, o, W, 70); if (c) { ai.goal.set(c.x, 0, c.z); ai.cover = c; } else to(from, Math.min(170, d + 35)); } }
    else if (t.rival === 'cyclone') { if (d < 220) to(from + ai.side * 50 * DEG, 65); }
    else if (t.rival === 'reaper' || t.rival === 'vulture' || t.rival === 'hunter') { if (d > 70) to(from, 55); }      // 狙った相手を追う
  }

  // ---- 討伐記録と報酬（どの端末でも、自分の分を記録する）。met: 出会った、win: 倒した、mine: うち自分で撃破、lose: やられた
  const num = v => Number.isFinite(v) && v > 0 ? Math.min(Math.floor(v), 1e6) : 0;
  const day = v => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) ? v : '';
  const today = () => { const n = new Date(), p = x => String(x).padStart(2, '0'); return n.getFullYear() + '-' + p(n.getMonth() + 1) + '-' + p(n.getDate()); };
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null') || {}; } catch (e) { return {}; } };
  const write = d => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* 保存できない端末では残らない */ } };
  const clean = r => ({ met: num(r && r.met), win: num(r && r.win), mine: num(r && r.mine), lose: num(r && r.lose), first: day(r && r.first) });
  function records() {
    const d = read(), out = {};
    for (const k of Object.keys(LIST)) out[k] = clean(d[k]);
    return out;
  }
  const lastKey = () => read().last;
  function change(key, fn) {
    const all = records(), d = Object.assign({ last: lastKey() }, all);
    fn(all[key], d); write(d);
    return all[key];
  }
  const met = key => change(key, (r, d) => { r.met++; d.last = key; });
  // 倒した: 迷彩が手に入る（初めてなら gift）。mine: 自分の弾で倒した
  function beaten(key, mine) {
    const st = TK.campaign.state(), skin = 'rv_' + key, gift = !(st.camos || []).includes(skin);
    if (gift) { st.camos = (st.camos || []).concat(skin); TK.campaign.save(); }
    return { gift, rec: change(key, r => { r.met = Math.max(r.met, 1); r.win++; if (mine) r.mine++; r.first = r.first || today(); }) };
  }
  const lostTo = key => change(key, r => { r.met = Math.max(r.met, 1); r.lose++; });
  // 引き継ぎコード: 多い方を残す
  const dump = () => Object.entries(records()).filter(([, r]) => r.met).map(([k, r]) => [k, r.met, r.win, r.mine, r.lose, r.first]);
  function restore(rows) {
    for (const [k, m, w, mine, lose, first] of rows) if (has(k)) change(k, r => {
      r.met = Math.max(r.met, num(m)); r.win = Math.max(r.win, num(w)); r.mine = Math.max(r.mine, num(mine)); r.lose = Math.max(r.lose, num(lose));
      r.first = [r.first, day(first)].filter(Boolean).sort()[0] || '';
    });
    // 倒した記録がある相手の迷彩は、読み込みで持ち物が入れ替わっても残す
    const st = TK.campaign.state(), rec = records(), lost = Object.keys(LIST).filter(x => rec[x].win && !(st.camos || []).includes('rv_' + x));
    if (lost.length) { st.camos = (st.camos || []).concat(lost.map(x => 'rv_' + x)); TK.campaign.save(); }
  }
  // ---- 図鑑の「ライバル」欄（会っていない相手は影、会っただけの相手は名前まで）
  function view() {
    const rec = records(), keys = Object.keys(LIST), done = keys.filter(k => rec[k].win).length;
    const cards = keys.map(k => {
      const R = LIST[k], r = rec[k], car = R.cars[R.face], names = Object.values(R.cars).map(id => TK.byId[id].name).join(' / ');
      const img = r.win ? TK.camo.img(car, '', 'rv_' + k) : TK.camo.shadow(car, '');
      const text = r.win ? '<small>' + R.note + '</small><small>討伐 ' + r.win + '回（自分で ' + r.mine + '回）・やられた ' + r.lose + '回</small><small class="dim">初討伐 ' + r.first + '・出会い ' + r.met + '回</small>'
        : r.met ? '<small>' + R.note + '</small><small class="warn">未討伐（出会い ' + r.met + '回・やられた ' + r.lose + '回）</small>' : '<small class="dim">まだ出会っていない</small>';
      return '<div class="card' + (r.met ? '' : ' dimc') + '">' + img + '<b>' + (r.met ? R.name : '？？？') + '</b>' + text + (r.met ? '<small class="dim">' + names + '</small>' : '') + '</div>';
    }).join('');
    return '<p class="dim">迎撃戦と8対8に、ときどき現れる強敵。倒すと専用の迷彩が手に入ります。　討伐 ' + done + ' / ' + keys.length + '</p><div class="cGrid rivalGrid">' + cards + '</div>';
  }

  return { LIST, CHANCE, keyOf, plan, tag, pref, goal, records, met, beaten, lostTo, dump, restore, view };
})();
