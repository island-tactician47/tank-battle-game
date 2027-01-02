// 戦車戦 - キャンペーン: 値段・階級・仲間の成長・ステージの決まりごと
//  遊びの流れ: 1人の戦車長として出世し、クリアで貯めたお金で戦車を買い換える。仲間（自分を含めて4人まで）も
//  戦うほど強くなり、仲間の戦車も自分で買う。プレイヤー側が敵を何両も倒せる難しさ。国の縛りはなし
//  2回目の要望: 40面ほど、仲間はクリアで加わり20面ほどでそろう、名前はアルファ・ブラボー・チャーリー、敵を増やす、最後は現代戦車どうし
//  数値は仮
window.TK = window.TK || {};

TK.CAMPAIGN = (function () {
  // ---- 値段: 強さ（貫徹・装甲・耐久・速さ・装填）から「戦力」を出し、下の目安の車両の間を補って値段にする（強い車両ほど急に高くなる）
  //  すぐ上位の戦車が使えないように、購入代は賞金より強くインフレさせる
  function power(t) {
    if (t.charge) t = Object.assign({}, t, { reload: (t.reload + (t.charge.max - 1) * t.charge.gap) / t.charge.max, charge: null });      // ためて撃つ砲は、満タンで撃ち切る平均
    if (t.clip) t = Object.assign({}, t, { reload: (t.reload + (t.clip.n - 1) * t.clip.gap) / t.clip.n, clip: null });      // 弾倉式は、撃ち切るまでの平均の装填で数える
    const front = (t.armor[0] + t.armor[3]) / 2, side = (t.armor[1] + t.armor[4]) / 2;
    const body = Math.pow(front, 0.8) * 10 + side * 6 + t.hp * 4 + t.kmh * 10;
    if (t.arty) {      // 曲射と斉射: 有効威力 S = 威力×発射数×当たる割合×(爆風の半径/7)、M = 毎分の S。戦車の主砲と同じ大きさになる係数
      //  当たる割合は自走砲1。斉射は散らばる円（半径 spread）のうち爆風の半径に入る面積の割合（6/13 の2乗 = 約0.21）
      const a = t.arty, S = a.dmg * (a.n ? a.n * Math.pow(a.r / a.spread, 2) : 1) * (a.r / 7);
      return body + 12 * S + 5 * S * 60 / t.reload;
    }
    return body + Math.pow(t.pen, 0.8) * 14 + 60 / t.reload * 60;
  }
  const ANCHORS = [['chiha', 800], ['m4', 3000], ['tiger', 9000], ['tiger2', 18000], ['t72', 45000], ['t90jp', 80000], ['leo2', 150000]]
    .map(([id, yen]) => [power(TK.byId[id]), Math.log(yen)]);
  const price = t => yenOf(power(t));
  function yenOf(p) {                          // 戦力を横軸に、値段を対数で直線補間（両端は端の傾きで伸ばす）
    let i = 0; while (i < ANCHORS.length - 2 && p > ANCHORS[i + 1][0]) i++;
    const [a, u] = ANCHORS[i], [b, v] = ANCHORS[i + 1], yen = Math.exp(u + (v - u) * (p - a) / (b - a));
    return Math.round(yen / (yen < 10000 ? 50 : 500)) * (yen < 10000 ? 50 : 500);
  }
  const PRICE = Object.fromEntries(TK.TANKS.map(t => [t.id, price(t)]));
  const SELL = 0.5;                            // 売るときは買値の半分

  // ---- 階級: 戦功（撃破とクリアで貯まる）で上がり、報酬が増える
  const RANKS = [
    { name: '伍長', merit: 0, bonus: 0 },
    { name: '軍曹', merit: 80, bonus: 0.04 },
    { name: '曹長', merit: 200, bonus: 0.08 },
    { name: '少尉', merit: 380, bonus: 0.12 },
    { name: '中尉', merit: 620, bonus: 0.16 },
    { name: '大尉', merit: 920, bonus: 0.2 },
    { name: '少佐', merit: 1300, bonus: 0.25 },
    { name: '中佐', merit: 1750, bonus: 0.3 },
    { name: '大佐', merit: 2300, bonus: 0.4 }
  ];
  const MERIT = { kill: 6, clear: 20, lose: 4 };                  // 1両撃破・勝利・敗北で得る戦功

  // ---- 仲間: ステージをクリアすると加わる（アルファは1面、ブラボーは3面、チャーリーは5面のクリアで。自分を含めて4両まで）
  //  戦うと経験値が貯まり、階位が上がると狙い・装填・判断が良くなる。乗る戦車は自分で買って割り当てる
  const CREW = [{ name: 'アルファ', after: 1 }, { name: 'ブラボー', after: 3 }, { name: 'チャーリー', after: 5 }];
  const MAX_LEVEL = 30;
  const XP = { battle: 40, kill: 35, survive: 25, win: 30 };
  //  Lv10 まではこれまでどおり（必要な経験 lv² × 60）。その先は1つ上がるごとに 800
  const XP10 = 9 * 9 * 60, STEP = 800;
  const levelOf = xp => Math.min(MAX_LEVEL, xp < XP10 ? 1 + Math.floor(Math.sqrt(xp / 60)) : 10 + Math.floor((xp - XP10) / STEP));
  const xpOf = lv => lv <= 1 ? 0 : lv <= 10 ? (lv - 1) * (lv - 1) * 60 : XP10 + (lv - 10) * STEP;   // その Lv になる経験
  const nextXp = lv => lv >= MAX_LEVEL ? Infinity : xpOf(lv + 1);
  // 腕前: aim は狙いのずれの倍率（小さいほど正確）、reload は装填時間の倍率、react は考える間隔の倍率
  //  Lv11 からは上がり幅を小さくする
  const skill = lv => {
    const a = Math.min(lv, 10) - 1, b = Math.max(0, lv - 10);
    return { aim: 0.7 - a * 0.04 - b * 0.01, reload: (1 - a * 0.025 - b * 0.007) * (lv >= MAX_LEVEL ? 0.9 : 1), react: 1 - a * 0.05 - b * 0.0125 };
  };

  // ---- ステージ: 40面。1〜16面は第二次大戦、17〜28面は冷戦、29〜40面は現代の戦車が敵。
  //  時代の中では進むほど強い車両が混ざり、敵の数は2両から8両へ増える。顔ぶれは面ごとに決まっている
  const NAMES = ['初陣', '丘の向こう', '村の守り', '市街の掃討', '砂漠の進撃', '橋をめぐって', '雪原の偵察', '森の待ち伏せ',
    '砂嵐の中で', '平原の戦車戦', '重戦車あらわる', '廃墟の決戦', '雪原の重戦車', '鉄の嵐', '巨人の影', '大戦の終わり',
    '冷戦の幕開け', '国境の丘', '砂漠の演習', '雪原の機甲戦', '峠の攻防', '市街の封鎖', '主力戦車の時代', '平原の突破',
    '湾岸の嵐', '凍てつく前線', '鉄のカーテン', '冷戦の終わり',
    '新世代', '旧式の大群', '都市の戦い', '雪原の新型', '点在する敵部隊', '最新鋭の壁', '市街の包囲', '砂漠の大会戦',
    '凍土の決戦', '丘の上の砦', '最後の包囲網', '砲兵陣地', '要塞攻略', '空からの襲撃', '決戦'];
  // 地形: 草原10・市街9・砂漠7・雪原6・森5・湿地3（名前に合わせて割り当て）
  const LAND = ['plain', 'plain', 'town', 'town', 'desert', 'marsh', 'snow', 'forest', 'desert', 'plain',
    'forest', 'town', 'snow', 'plain', 'marsh', 'town', 'desert', 'plain', 'desert', 'snow',
    'forest', 'town', 'marsh', 'plain', 'desert', 'snow', 'forest', 'valley', 'plain', 'desert',
    'town', 'snow', 'plain', 'forest', 'town', 'desert', 'snow', 'plain', 'town', 'plain', 'fortress_field', 'plain', 'yamato_field'];
  // 任務: 前半は5種類、11面以降は旗艦撃破（F）と占領（C）を混ぜる（名前と地形に合わせて仮に割り当て。中身は mission/missions.js）
  const D_ = 'destroy', DF = 'defend', E = 'escort', R = 'recon', WD = 'withdraw', F = 'flagship', C = 'capture', HD = 'horde', SW = 'sweep';
  const MISSION = [D_, R, DF, D_, E, DF, R, E, WD, D_,
    WD, D_, C, DF, R, D_, R, DF, F, C,
    DF, E, F, E, C, WD, R, 'dora', F, HD,
    D_, R, SW, C, DF, F, C, DF, WD, 'battery', 'fortress', D_, 'yamato'];
  const ERA_OF = i => i < 16 ? 'ww2' : i < 28 ? 'cold' : 'modern';
  const SPAN = { ww2: [0, 16], cold: [16, 28], modern: [28, 40] };
  // 敵の数。仲間が1両増えるごとに敵も増やし、冷戦の半ばから8両。
  // 時代が変わる面（17・29面）は1両ごとの砲が強くなるので、少し減らしてから増やし直す
  const FOES = [2, 3, 3, 4, 5, 5, 5, 6, 6, 6, 7, 7, 7, 7, 7, 7,  6, 7, 7, 7, 8, 7, 8, 8, 8, 8, 8, 8,  6, 18, 7, 7, 17, 7, 7, 7, 7, 8, 8, 17, 31, 8, 10];
  const foeCount = i => FOES[i];
  const HORDE_AT = 29, SWEEP_AT = 32;                      // 大群の面（30面）と掃討の面（33面）
  const BATTERY_AT = 39, FORTRESS_AT = 40;                 // 砲兵陣地の面（40面）と要塞の面（41面）。42面はヘリの面、陸上大和は43面
  const sorted = era => TK.TANKS.filter(t => t.era === era && !t.proto).sort((x, y) => power(x) - power(y)).map(t => t.id);
  function lineUp(i) {
    // 大群: 1世代前（冷戦）の戦車が15両。冷戦の弱い方から中ほどまで
    if (i === HORDE_AT) { const old = sorted('cold'), from = Math.floor(old.length * 0.3); return Array.from({ length: 18 }, (_, k) => old[from + (k * 3) % (old.length - from)]); }
    // 掃討: 部隊長（強い戦車）5両、そのほかの戦車10両、ロケット砲車と装輪戦車
    if (i === SWEEP_AT) {
      const list = sorted('modern'), top = list.slice(-5).reverse(), low = list.slice(0, Math.max(3, list.length - 5));
      return top.concat(Array.from({ length: 10 }, (_, k) => low[(k * 5 + 2) % low.length]), ['m270', 'mgs']);
    }
    const era = ERA_OF(i), [a, b] = SPAN[era], p = Math.min(1, (i - a) / (b - a - 1));
    const list = TK.TANKS.filter(t => t.era === era && !t.proto).sort((x, y) => power(x) - power(y)).map(t => t.id);
    // 陸上大和（43面）は40面だったときの顔ぶれのまま（限定車両の交換条件が変わらないように）
    let s = (i === 42 ? 39 : i) * 7919 + 13; const rnd = () => (s = s * 48271 % 2147483647) / 2147483647;
    const q = era === 'ww2' ? p : 0.25 + 0.75 * p;        // 冷戦・現代の最初の面から、時代の中ほどの車両も混ぜる
    const top = Math.round(q * (list.length - 1)), out = [list[top]];
    // 先頭の1両はその面でいちばん強い車両（隊長車）。残りはそれより2〜5段弱い車両（マウスは隊長車だけ）
    const rest = list.filter(id => id !== 'maus'), tr = Math.min(top, rest.length - 1);
    for (let k = 1; k < foeCount(i); k++) out.push(rest[Math.max(0, tr - 2 - Math.floor(rnd() * 4))]);
    return out;
  }
  // 特別な敵: L=要塞砲（軽）、H=要塞砲（重）、A=自走砲、T=装甲列車（3両）、R=ロケット砲車、W=装輪戦車、-=普通の敵を1両減らす（負けが多かった面）。面の番号(0始まり): 並び。
  //  末尾の普通の敵と入れ替える（'-' 以外は数を変えない。先頭の隊長車はそのまま）。要塞砲は攻めてくる任務（拠点防衛・護衛）と撤退戦には置かない
  const SPECIAL = { 2: 'W', 3: 'W', 6: 'L', 7: 'A', 8: 'A', 9: 'TW', 10: 'R', 11: 'L', 12: 'HA', 13: 'AAW', 14: 'LAR', 15: 'H',
    16: 'LA', 17: 'AW', 18: 'T', 19: 'H', 20: 'A', 21: '-', 22: 'HLA', 23: 'AW', 24: 'LAR', 26: 'A', 27: 'HAW',
    28: 'HAA', 30: 'HAW', 31: 'LA', 33: 'HA', 34: 'AR', 35: 'TA', 36: 'HA', 37: 'AA', 38: 'R', 42: 'HHAA' };
  const FORTS = { L: { ww2: 'fort_l', cold: 'fort_l_c', modern: 'fort_l_m' }, H: { ww2: 'fort_h', cold: 'fort_h_c', modern: 'fort_h_m' } };
  const NATION_ORDER = ['jp', 'us', 'su', 'de', 'uk', 'fr'], used = { ww2: 0, cold: 0, modern: 0 }, usedW = { ww2: 0, cold: 0, modern: 0 };   // 自走砲は国を順に回して、全車がどこかに出る
  // 28面（列車砲ドーラ）の顔ぶれは護衛だけ。ドーラ本体と置き場所は mission/dora.js
  // V-150 は限定車両で、敵に出る面がここだけなので残す
  const DORA_AT = 27, DORA_GUARDS = ['t72', 'm60', 'fort_l_c', 'aa', 'aa', 'v150'];
  // 砲兵陣地: 前衛の戦車4両のほかは、現代の自走砲を各国2両ずつとロケット砲車1両。要塞: 戦車3両・要塞砲6基・艦砲塔2基・自走砲2両
  function fixedFoes(i) {
    const top = sorted('modern').filter(id => id !== 'maus').reverse();
    const spg = TK.FOE_TANKS.filter(t => t.foe === 'spg' && t.era === 'modern').map(t => t.id);
    if (i === BATTERY_AT) return top.slice(0, 4).concat(spg, spg, [TK.FOE_TANKS.find(t => t.foe === 'rocket' && t.era === 'modern').id]);
    return top.slice(0, 3).concat(['fort_n', 'fort_n', 'fort_h_m', 'fort_h_m', 'fort_l_m', 'fort_l_m', 'fort_l_m', 'fort_l_m'], Array.from({ length: 20 }, (_, k) => spg[k % spg.length]));
  }
  function foesOf(i) {
    if (i === DORA_AT) return DORA_GUARDS.slice();
    if (i === BATTERY_AT || i === FORTRESS_AT) return fixedFoes(i);
    const out = lineUp(i), era = ERA_OF(i);
    let at = out.length;
    [...(SPECIAL[i] || '')].forEach(c => {
      at -= c === 'T' ? 3 : 1;
      if (at < 1) return;
      if (c === '-') { out.splice(at, 1); return; }
      if (c === 'T') { const x = { ww2: '', cold: '_c', modern: '_m' }[era]; out.splice(at, 3, 'train_gun' + x, 'train_loco' + x, 'train_gun' + x); return; }
      if (c === 'R') { out[at] = TK.FOE_TANKS.find(t => t.foe === 'rocket' && t.era === era).id; return; }
      if (c === 'W') { const list = TK.FOE_TANKS.filter(t => t.foe === 'wheeled' && t.era === era); out[at] = list[usedW[era]++ % list.length].id; return; }   // 国を順に
      if (c !== 'A') { out[at] = FORTS[c][era]; return; }
      const nation = NATION_ORDER[used[era]++ % 6];
      out[at] = TK.FOE_TANKS.find(t => t.foe === 'spg' && t.era === era && t.nation === nation).id;
    });
    // ヘリ: 31面は1機、「空からの襲撃」（42面）は5機を足す（機種は出撃のたびに campaign.js が引き直す）
    if (i === 30) out.push('mi24');
    if (i === 41) out.push('mi24', 'ah64', 'ka52', 'ah1', 'mi24');
    return out;
  }
  const TIPS = { 27: '列車砲は直撃で一撃。壁の陰にいれば爆風も届かない。撃った直後に次の壁へ走れ。ドーラは近づかないと抜けない。正面の砲の基部（茶色い箱）が弱い', 29: '旧式でも数が多い。囲まれないように下がりながら戦え', 39: '自走砲は60mより近くを撃てない。動き続けて懐に飛び込め', 40: '要塞砲（重）は正面が抜けない。脇の門から回り込め。要塞砲はどれを壊しても回復アイテムが落ちる', 41: 'ヘリが5機、戦車と一緒に襲ってくる。戦車砲は当たれば一撃（飛ぶ先を狙う）。ロケット弾は煙を見て避ける', 42: '壁に隠れて近づけ。チハを倒すと回復', 32: '部隊長（大きい目印）を倒すと回復アイテムが落ちる。緑の＋に触れて拾え', 2: '装輪戦車：速いが装甲は薄い。撃つために止まった瞬間を狙え', 10: 'ロケット砲車：まとめて撃ってくるが一発で壊せる。撃った後は動けないので一気に近づけ', 9: '装甲列車：線路を往復する。機関車を壊せば止まる。砲の車両を2両とも壊せば撃破', 6: '要塞砲（軽）：動けず装甲も薄い。撃たれる前に壊せ', 7: '自走砲：遠くから山なりに撃つ。煙の尾を引く弾とヒューという音に注意。動き続けて近づき、叩け', 12: '要塞砲（重）：正面は非常に硬い。旋回が遅いので横か後ろへ回り込め' };
  const STAGES = NAMES.map((name, i) => ({ name, era: ERA_OF(i), stage: LAND[i], mission: MISSION[i], foes: foesOf(i), tip: TIPS[i] || '', reward: Math.round(800 * Math.pow(1.12, i) / 50) * 50, half: [HORDE_AT, SWEEP_AT, BATTERY_AT, FORTRESS_AT].includes(i) }));
  // 31面（現代戦車の3番目）: ラーテ。上の表の番号（顔ぶれ・特別な敵・乱数）を変えないように、でき上がった並びに差し込む
  STAGES.splice(30, 0, { name: '陸の戦艦', era: 'modern', stage: 'plain', mission: 'ratte', half: false, reward: STAGES[30].reward,
    foes: ['ratte'].concat(STAGES[30].foes.filter(id => !TK.byId[id].foe).slice(0, 4)),
    tip: 'ラーテは28cm連装砲と副砲3基。建物より大きく、残骸や塀は踏み潰して進む。正面を避けて動き回り、側面と後ろを撃ち続けろ。自走砲やロケットは効きが弱い' });
  // 「空からの襲撃」を42面、「要塞攻略」を43面に入れ替える。基本報酬は面の番号のまま
  { const fort = STAGES[41], heli = STAGES[42]; [fort.reward, heli.reward] = [heli.reward, fort.reward]; STAGES[41] = heli; STAGES[42] = fort; }
  // 最初の2面の敵は第一次大戦の Mk.I（2面はチハが率いる）。ほかの面の顔ぶれは変えない
  STAGES[0].foes = ['mk1', 'mk1'];
  STAGES[0].tip = 'Mk.I は第一次大戦の戦車。とても遅く、装甲も薄い。砲は左右の張り出しにあって、正面寄りにしか撃てない';
  STAGES[1].foes = ['chiha', 'mk1', 'mk1'];
  const KILL_PAY = i => Math.round(STAGES[i].reward * (STAGES[i].half ? 0.015 : 0.03) / 5) * 5;   // 敵が多い面は1両の報酬を半分   // 1両撃破の報酬（その面の基本報酬の3%）
  const LOSE_PAY = 0.25;                       // 負けても基本報酬の25%と撃破の報酬は出る

  const START = { money: 600, tank: 'chiha' }; // 最初は自分だけ（チハ）

  // ---- ほかのモードが開くのに要るクリア面数（仮）。サンドボックスは全部クリアで開く。通信プレイは最初から
  const UNLOCK = { net: 0, siege: 8, history: 16, sandbox: 43 };      // サンドボックスは、前にクリアした面の数のまま（31面を差し込んだ分で+1）（前にクリアした人が閉じないように）

  return { UNLOCK, power, price, yenOf, PRICE, SELL, RANKS, MERIT, CREW, MAX_LEVEL, XP, levelOf, xpOf, nextXp, skill, STAGES, KILL_PAY, LOSE_PAY, START };
})();
