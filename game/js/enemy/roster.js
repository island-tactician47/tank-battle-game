// 敵専用の車両（自走砲と要塞砲）。値段・車庫・チーム戦の抽選には入らない（tanks.js が TK.TANKS から外す）
//  自走砲の寸法・重量・射角は公開されている二次資料（百科事典や愛好家のサイト）の概数。75式・99式の一部、194mm GPFの射角、M109Gは推定。装甲と耐久はゲーム用に薄くしてある
//  自走砲 'spg' は曲射（enemy/foes.js）、要塞砲 'fort' は動けない
window.TK = window.TK || {};
TK.FOE_ROSTER = (function () {
  const list = [], USG = 0x555a32, SOV = 0x46522e, IJA = 0x6b6a3a, JG = 0x46512f, DG = 0xa58f56, BR = 0x575536, BRG = 0x44502f, FR = 0x5c6338, NATO = 0x4a5533;
  // [id, 国, 時代, 年, 名前, 長さ, 幅, 高さ, 路上km/h, 砲身m, 重量t, 口径mm, 馬力, 片側の転輪数, 転輪半径, 色]
  const SPG = [
    ['horo', 'jp', 'ww2', 1944, '四式自走砲 ホロ', 5.52, 2.33, 2.4, 38, 1.7, 16.3, 150, 170, 6, 0.27, IJA],
    ['m7', 'us', 'ww2', 1942, 'M7 プリースト', 6.02, 2.87, 2.95, 39, 2.4, 23, 105, 400, 6, 0.27, USG],
    ['isu152', 'su', 'ww2', 1943, 'ISU-152', 6.77, 3.07, 2.48, 35, 4.2, 46, 152, 520, 6, 0.33, SOV],
    ['hummel', 'de', 'ww2', 1943, 'フンメル', 7.17, 2.97, 2.81, 42, 4.3, 24, 150, 265, 8, 0.24, DG],
    ['sexton', 'uk', 'ww2', 1943, 'セクストン', 6.12, 2.72, 2.4, 40, 2.6, 25.5, 88, 400, 6, 0.27, BR],
    ['gpf194', 'fr', 'ww2', 1918, '194mm GPF自走砲', 7.3, 2.6, 2.6, 10, 5.0, 29.6, 194, 120, 8, 0.22, FR],
    ['t75', 'jp', 'cold', 1975, '75式自走155mm榴弾砲', 6.64, 3.09, 2.55, 47, 4.6, 25, 155, 450, 6, 0.33, JG],
    ['m109', 'us', 'cold', 1963, 'M109 自走榴弾砲', 6.19, 3.15, 2.8, 56, 3.6, 24, 155, 405, 7, 0.3, NATO],
    ['s2s3', 'su', 'cold', 1971, '2S3 アカーツィヤ', 7.15, 3.25, 2.7, 60, 4.3, 28, 152, 520, 6, 0.33, SOV],
    ['m109g', 'de', 'cold', 1964, 'M109G', 6.19, 3.15, 2.8, 56, 5.0, 24, 155, 405, 7, 0.3, FRG()],
    ['abbot', 'uk', 'cold', 1965, 'FV433 アボット', 5.84, 2.64, 2.49, 47, 3.4, 16.5, 105, 240, 5, 0.3, BRG],
    ['f3', 'fr', 'cold', 1962, 'AMX-13 F3 155mm自走砲', 4.9, 2.7, 2.1, 60, 4.6, 17.4, 155, 250, 5, 0.33, NATO],
    ['t99', 'jp', 'modern', 1999, '99式自走155mm榴弾砲', 7.9, 3.2, 3.1, 50, 8.0, 40, 155, 600, 7, 0.31, JG],
    ['m109a6', 'us', 'modern', 1994, 'M109A6 パラディン', 6.2, 3.15, 3.25, 64, 6.0, 29, 155, 440, 7, 0.3, 0xa89668],
    ['s2s19', 'su', 'modern', 1989, '2S19 ムスタ', 7.15, 3.38, 2.99, 60, 7.2, 42, 152, 780, 6, 0.38, 0x4f5a36],
    ['pzh2000', 'de', 'modern', 1998, 'PzH2000', 7.9, 3.58, 3.4, 60, 8.0, 57, 155, 1000, 7, 0.34, NATO],
    ['as90', 'uk', 'modern', 1993, 'AS-90', 7.2, 3.4, 2.5, 53, 6.0, 45, 155, 660, 6, 0.36, BRG],
    ['auf1', 'fr', 'modern', 1977, 'AMX-30 AuF1', 6.7, 3.15, 3.25, 60, 6.0, 42, 155, 720, 5, 0.36, NATO]
  ];
  function FRG() { return 0x5c6338; }
  // 砲が左右に振れる範囲（度、[左, 右]）。無いものは砲塔が一周する。固定式は車体ごと相手へ向いて撃つ
  const ARC = { horo: [3, 3], m7: [15, 30], sexton: [25, 15], isu152: [10, 10], hummel: [15, 15], gpf194: [10, 10], f3: [20, 30] };
  const ELEV = { horo: 30, isu152: 20, m7: 35, gpf194: 35 };          // 構える角度の上限（度）
  const thin = (mm) => ({ front: [mm, 30], side: [Math.round(mm * 0.6), 0], rear: [Math.round(mm * 0.5), 0], top: [10, 90] });
  const ERA_ARMOR = { ww2: 30, cold: 35, modern: 40 };
  for (const [id, nation, era, year, name, L, W, H, kmh, gunL, ton, cal, hp, n, wr, color] of SPG) {
    list.push({ id, foe: 'spg', arc: ARC[id], elev: ELEV[id] || 38, nation, era, year, name, L, W, H, kmh, gunL, trav: 20, m: { n, wr, rr: 3, tt: 'square', ts: [L * 0.42, W * 0.82, H * 0.34], tz: -L * 0.14, color },
      spec: { ton, gun: { name: cal + 'mm 榴弾砲', cal, pen: 50, v0: 500, rof: 4 }, move: { off: Math.round(kmh * 0.5), hp, trav: 40 }, armor: { hull: thin(ERA_ARMOR[era]), turret: thin(ERA_ARMOR[era]) }, est: ['ton', 'gun.cal'] } });
  }
  // 要塞砲。軽い方は防盾だけの砲座、重い方は厚い装甲の砲塔。時代ごとに砲と装甲が強くなる（形は2種類で共通）
  const FORT = {
    //       口径, 貫徹, 砲身m, 前面mm, 側面, 背面, 耐久, 威力, 装填s, 砲塔 度/秒
    fort_l: { ww2: [75, 100, 4.0, 25, 15, 10, 130, 48, 4.0, 30], cold: [105, 220, 4.8, 30, 20, 15, 150, 58, 4.0, 30], modern: [120, 420, 5.6, 40, 25, 20, 170, 66, 4.0, 30] },
    fort_h: { ww2: [150, 200, 5.6, 220, 80, 40, 420, 90, 8.0, 9], cold: [180, 350, 6.4, 350, 130, 60, 500, 100, 8.0, 9], modern: [200, 600, 7.0, 550, 220, 90, 600, 110, 8.0, 9] }
  };
  const SUFFIX = { ww2: '', cold: '_c', modern: '_m' };
  for (const [model, eras] of Object.entries(FORT)) for (const [era, [cal, pen, gunL, fr, sd, re, hp, dmg, reload, trav]] of Object.entries(eras)) {
    const heavy = model === 'fort_h', S = heavy ? 2 : 1;          // 重い方（要塞砲大）は、形と当たり判定が2倍
    const armor = () => ({ front: [fr, 0], side: [sd, 0], rear: [re, 0], top: [30, 90] });
    list.push({ id: model + SUFFIX[era], model, foe: 'fort', nation: 'de', era, year: 1944, scale: heavy ? S : undefined, name: heavy ? '要塞砲大' : '要塞砲（軽）', L: heavy ? 7.0 * S : 4.6, W: heavy ? 6.4 * S : 3.8, H: heavy ? 3.3 * S : 2.2, kmh: 1, gunL: gunL * S, trav,
      m: { n: 4, wr: 0.2, rr: 0, tt: heavy ? 'round' : 'square', ts: heavy ? [4.2 * S, 4.0 * S, 1.4 * S] : [1.4, 2.4, 0.9], tz: 0, color: heavy ? 0x8c8a80 : 0x6f7052 },
      spec: { ton: heavy ? 120 : 8, gun: { name: cal + 'mm 要塞砲', cal, pen, v0: 800, rof: 60 / reload * 0.45 }, move: { off: 1, hp: 1, trav: 360 / trav }, armor: { hull: armor(), turret: armor() }, est: [] },
      fix: { hp, dmg, reload, trav } });
  }
  // 迎撃戦の要塞砲大（どの行を使うかはゲージで決める: siege.js の fortSfx）。要塞砲（重）の形を scale 倍にしたもの。当たり判定と砲口の位置も同じ倍率
  {
    const S = 2, GIANT = {
      //     貫徹, 前面mm, 側面, 背面, 耐久, 威力
      //  行の名前は id の接尾辞に合わせた呼び名。ゲージ300〜349 / 350〜399 / 400
      ww2: [220, 250, 100, 50, 900, 120], cold: [380, 380, 150, 70, 1100, 140], modern: [650, 600, 250, 100, 1300, 160]
    };
    for (const [era, [pen, fr, sd, re, hp, dmg]] of Object.entries(GIANT)) {
      const armor = () => ({ front: [fr, 0], side: [sd, 0], rear: [re, 0], top: [60, 90] });
      list.push({ id: 'fort_x' + SUFFIX[era], model: 'fort_h', scale: S, noBlow: true, foe: 'fort', nation: 'de', era, year: 1944, name: '要塞砲大', L: 7.0 * S, W: 6.4 * S, H: 3.3 * S, kmh: 1, gunL: 7.0 * S, trav: 9,
        m: { n: 4, wr: 0.2, rr: 0, tt: 'round', ts: [4.2 * S, 4.0 * S, 1.4 * S], tz: 0, color: 0x77756c },
        spec: { ton: 600, gun: { name: '380mm 要塞砲', cal: 380, pen, v0: 650, rof: 2 }, move: { off: 1, hp: 1, trav: 40 }, armor: { hull: armor(), turret: armor() }, est: [] },
        fix: { hp, dmg, reload: 14, trav: 9 } });
    }
  }
  // 艦砲塔の砲台（要塞の面）。戦艦の砲塔を陸に据えたもの。形は大和の主砲塔を使い、大きさは当たり判定ごと3倍
  {
    const armor = () => ({ front: [650, 0], side: [250, 0], rear: [190, 0], top: [60, 90] });
    list.push({ id: 'fort_n', model: 'fort_h', scale: 3, noBlow: true, foe: 'fort', naval: true, nation: 'de', era: 'modern', year: 1944, name: '艦砲塔の砲台', L: 21, W: 19.2, H: 9.9, kmh: 1, gunL: 21, trav: 6,
      // 見た目（大和の主砲塔）の実寸に合わせた当たり判定と砲口。台座の上面からの高さ
      hit: { th: 6.9, gunY: 4.6, gunZ: 5, muzzle: 22.4, box: [[-10.7, 0, -11], [10.7, 7, 11]] },
      m: { n: 4, wr: 0.2, rr: 0, tt: 'round', ts: [12.6, 12, 4.2], tz: 0, color: 0x6e7278 },
      spec: { ton: 400, gun: { name: '40cm 艦砲', cal: 406, pen: 600, v0: 780, rof: 2 }, move: { off: 1, hp: 1, trav: 60 }, armor: { hull: armor(), turret: armor() }, est: [] },
      fix: { hp: 900, dmg: 150, reload: 12, trav: 6 } });
  }
  // 装甲列車。機関車1両と砲の車両2両が線路の上を一定の速さで往復する。機関車を壊すと止まる
  const TRAIN = {
    //        口径, 貫徹, 前面mm, 側面, 背面, 砲の車両の耐久, 機関車の耐久, 威力, 装填s
    ww2: [105, 180, 80, 80, 60, 400, 350, 70, 5.0], cold: [130, 320, 150, 130, 100, 480, 420, 82, 5.0], modern: [152, 550, 300, 200, 160, 560, 500, 92, 5.0]
  };
  for (const [era, [cal, pen, fr, sd, re, hpGun, hpLoco, dmg, reload]] of Object.entries(TRAIN)) for (const role of ['gun', 'loco']) {
    const gun = role === 'gun', armor = () => ({ front: [fr, 10], side: [gun ? sd : Math.round(sd * 0.7), 0], rear: [re, 0], top: [25, 90] });
    list.push({ id: 'train_' + role + SUFFIX[era], model: 'train_' + role, foe: 'train', role, nation: 'de', era, year: 1944, name: gun ? '装甲列車（砲の車両）' : '装甲列車（機関車）',
      L: 11, W: 3.1, H: gun ? 3.9 : 3.5, kmh: 22, gunL: 3.5, trav: 14,
      m: { n: 4, wr: 0.46, rr: 0, tt: 'round', ts: gun ? [3, 2.6, 1.0] : [0.8, 0.8, 0.3], tz: 0, color: 0x5d5f55 },
      spec: { ton: gun ? 110 : 90, gun: { name: cal + 'mm 列車砲塔', cal, pen, v0: 750, rof: 60 / reload * 0.45 }, move: { off: 22, hp: 600, trav: 26 }, armor: { hull: armor(), turret: armor() }, est: [] },
      fix: { hp: gun ? hpGun : hpLoco, dmg, reload, trav: 14, unarmed: !gun } });
  }
  // ロケット砲車。紙のように薄く一発で壊せる代わりに、遠くから斉射してくる。撃った後は長い間その場に残る
  //    id, 国, 時代, 年, 名前, L, W, H, 路上km/h, 発射機の長さ, 重量t, 口径, 転輪数, 半径, 色, 振れる角度, 仰角, 斉射の弾数, 間隔s, 1発の威力
  const ROCKET = [
    ['bm13', 'su', 'ww2', 1941, 'BM-13 カチューシャ', 6.1, 2.25, 2.9, 50, 5.0, 7, 132, 3, 0.45, 0x4d5432, [10, 10], 40, 16, 0.18, 14],
    ['bm21', 'su', 'cold', 1963, 'BM-21 グラート', 7.35, 2.5, 3.0, 75, 3.0, 14, 122, 3, 0.6, 0x4b5332, [60, 60], 45, 20, 0.12, 18],
    ['m270', 'us', 'modern', 1983, 'M270 MLRS', 6.97, 2.97, 2.6, 64, 4.0, 25, 227, 6, 0.34, 0x4a5138, [180, 180], 50, 12, 0.28, 26]
  ];
  for (const [id, nation, era, year, name, L, W, H, kmh, gunL, ton, cal, n, wr, color, arc, elev, salvo, gap, dmg] of ROCKET) {
    const armor = () => ({ front: [6, 0], side: [6, 0], rear: [6, 0], top: [6, 90] });
    list.push({ id, foe: 'rocket', arc, elev, salvo, gap, sdmg: dmg, nation, era, year, name, L, W, H, kmh, gunL, trav: 20, m: { n, wr, rr: 0, tt: 'square', ts: [L * 0.5, W * 0.8, H * 0.3], tz: -L * 0.18, color },
      spec: { ton, gun: { name: cal + 'mm ロケット砲', cal, pen: 50, v0: 350, rof: 3 }, move: { off: Math.round(kmh * 0.5), hp: Math.round(ton * 14), trav: 30 }, armor: { hull: armor(), turret: armor() }, est: ['gun.cal'] } });
  }
  // 装輪戦車。戦車並みの砲を持ち、速いが装甲は薄い
  //    id, 国, 時代, 年, 名前, L, W, H, km/h, 砲身m, 重量t, 口径, 貫徹, 初速, 毎分, 軸数, 輪の半径, 色, 振れる角度
  const WHEEL_HP = { ww2: 60, cold: 70, modern: 75 };      // 戦車砲2発で倒れる耐久（装甲が薄い）
  const WHEELED = [
    ['sdkfz2344', 'de', 'ww2', 1944, 'Sd.Kfz.234/4', 6.0, 2.36, 2.35, 85, 3.45, 11.7, 75, 130, 790, 10, 4, 0.5, 0x8a7a4a, [20, 20]],
    ['amx10rc', 'fr', 'cold', 1981, 'AMX-10RC', 6.24, 2.83, 2.6, 85, 4.9, 16, 105, 320, 1000, 9, 3, 0.62, 0x4c5638, null],
    ['type16', 'jp', 'modern', 2016, '16式機動戦闘車', 8.45, 2.98, 2.87, 100, 5.5, 26, 105, 450, 1450, 10, 4, 0.6, 0x49523c, null],
    ['m8', 'us', 'ww2', 1943, 'M8 グレイハウンド', 5.0, 2.54, 2.25, 89, 2.1, 8, 37, 60, 880, 15, 3, 0.48, 0x4f5530, null],
    ['aec', 'uk', 'ww2', 1943, 'AEC 装甲車 Mk III', 5.6, 2.7, 2.69, 66, 2.7, 13, 75, 90, 620, 10, 2, 0.62, 0x6e6444, null],
    ['ba10', 'su', 'ww2', 1938, 'BA-10', 4.65, 2.07, 2.6, 53, 2.1, 5, 45, 70, 760, 12, 3, 0.42, 0x5a6236, null],
    ['saladin', 'uk', 'cold', 1959, 'サラディン', 4.93, 2.54, 2.39, 72, 2.9, 11.6, 76, 200, 580, 10, 3, 0.55, 0x44542f, null],
    ['v150', 'us', 'cold', 1971, 'V-150（90mm）', 5.7, 2.26, 2.7, 88, 3.2, 11, 90, 250, 850, 8, 2, 0.62, 0x57603f, null],
    ['mgs', 'us', 'modern', 2007, 'ストライカー MGS', 6.95, 2.72, 2.64, 96, 5.3, 19, 105, 420, 1450, 8, 4, 0.56, 0x5d6248, null]
  ];
  const RUN_GUN = { type16: 1, mgs: 1 };                  // 走りながら撃つ（現代の安定装置つき）。ほかは止まって撃つ
  const skin = { ww2: 25, cold: 30, modern: 40 };
  for (const [id, nation, era, year, name, L, W, H, kmh, gunL, ton, cal, pen, v0, rof, n, wr, color, arc] of WHEELED) {
    const armor = () => ({ front: [skin[era], 30], side: [15, 0], rear: [10, 0], top: [8, 90] });
    list.push({ id, foe: 'wheeled', runGun: !!RUN_GUN[id], arc: arc || undefined, fixHp: WHEEL_HP[era], nation, era, year, name, L, W, H, kmh, gunL, trav: 30, m: { n, wr, rr: 0, tt: 'round', ts: [L * 0.34, W * 0.66, H * 0.3], tz: -L * 0.06, color },
      spec: { ton, gun: { name: cal + 'mm 砲', cal, pen, v0, rof }, move: { off: Math.round(kmh * 0.7), hp: Math.round(ton * 22), trav: 30 }, armor: { hull: armor(), turret: armor() }, est: ['armor'].concat(arc ? ['arc'] : []) } });
  }
  // Mk.I 戦車（第一次大戦の雄型）。キャンペーンの最初の2面の敵で、クリアすると勲章で交換できる。
  //  左右の張り出しの57mm砲を交互に撃つ（twin は砲の左右の離れ）。性能は史実の概数（時速6km・装甲6〜12mm）
  {
    const armor = () => ({ front: [12, 0], side: [10, 0], rear: [6, 0], top: [6, 90] });
    list.push({ id: 'mk1', foe: 'ww1', stock: true, noBlow: true, fixHp: 60, fixDmg: 25, fixReload: 8, arc: [15, 15], twin: 1.9, nation: 'uk', era: 'ww2', year: 1916, name: 'Mk.I 戦車（1916年）', L: 9.9, W: 4.2, H: 2.45, kmh: 6, gunL: 2.3, trav: 12,
      m: { n: 4, wr: 0.2, rr: 0, tt: 'casemate', ts: [2.0, 1.4, 0.7], tz: 0.6, color: 0x6b6446 },
      spec: { ton: 28, gun: { name: '57mm 6ポンド砲（左右2門）', cal: 57, pen: 35, v0: 550, rof: 12 }, move: { off: 6, hp: 105, trav: 12 }, armor: { hull: armor(), turret: armor() }, est: [] }, });
  }
  // 28面の列車砲ドーラ（第二次大戦の兵器だが、冷戦のボスとして出すゲームの作り物）・護衛の対空砲。数値はゲームのための置き方
  //    id, 名前, 全長, 幅, 高さ, 口径, 貫徹, 砲身m, 前面, 側面, 背面, 耐久, 威力, 装填s, 砲塔 度/秒, 追加の諸元
  const SIEGE_GUN = [
    ['dora', '80cm列車砲ドーラ', 'dora', 41, 9.4, 15.7, 800, 0, 32, 180, 150, 150, 2000, 0, 30, 12, { unarmed: true, weak: true, maxElev: 35, ends: [32, 3.9] }],
    ['aa', '対空砲（57mm）', 'aa', 4.6, 3.4, 2.6, 57, 130, 3.4, 20, 15, 10, 130, 28, 1.2, 45, {}]
  ];
  for (const [id, name, foe, L, W, H, cal, pen, gunL, fr, sd, re, hp, dmg, reload, trav, more] of SIEGE_GUN) {
    const armor = () => ({ front: [fr, 0], side: [sd, 0], rear: [re, 0], top: [30, 90] });
    list.push({ id, foe, nation: 'de', era: id === 'aa' ? 'cold' : 'ww2', year: id === 'aa' ? 1955 : 1942, name, L, W, H, kmh: 1, gunL, trav,
      m: { n: 4, wr: 0.3, rr: 0, tt: 'square', ts: [L * 0.5, W * 0.8, H * 0.4], tz: 0, color: id === 'aa' ? 0x6f7052 : 0x55564f },
      spec: { ton: 100, gun: { name: cal + 'mm 砲', cal, pen, v0: 700, rof: 30 }, move: { off: 1, hp: 1, trav: 360 / trav }, armor: { hull: armor(), turret: armor() }, est: [] },
      fix: Object.assign({ hp, dmg, reload, trav }, more) });
  }
  // 敵のヘリ（空を飛ぶ。動きと撃ち方は enemy/heli.js）と、対空砲 ZU-23-2（機関砲の弾幕）。形は models/far・near の1両ずつのファイル（stock: true で出撃前に読む）
  const thinSkin = mm => { const f = () => ({ front: [mm, 0], side: [mm, 0], rear: [mm, 0], top: [mm, 90] }); return { hull: f(), turret: f() }; };
  // reload はロケット弾の斉射の装填。arms は表示用（武器は heli.js の MODELS）。kmh はこのゲームでの実際の速さ（実機の速さではない。heli.js の SPEED × 機体の倍率）
  const HELI_BODY = { mi24: { hp: 110, reload: 12, kmh: 62, arms: '12.7mm 機関銃・ロケット弾12発' }, ah1: { hp: 60, reload: 6, kmh: 92, arms: '20mm 機関砲・ロケット弾4発' },
    ah64: { hp: 80, reload: 9, kmh: 76, arms: '30mm 機関砲・ロケット弾6発' }, ka52: { hp: 90, reload: 10, kmh: 83, arms: '30mm 機関砲・大型ロケット弾4発' },
    ec665: { hp: 70, reload: 8, kmh: 88, arms: '30mm 機関砲・ロケット弾4発' }, mi28: { hp: 100, reload: 11, kmh: 72, arms: '30mm 機関砲・ロケット弾8発' },
    a129: { hp: 55, reload: 5, kmh: 85, arms: '20mm 機関砲・ロケット弾4発' },
    yatagarasu: { hp: 100, reload: 6, kmh: 121, arms: '30mm 機関砲・ロケット弾8発' } };
  for (const [id, name, L, nation, era, year, color] of [
    ['mi24', 'Mi-24 ハインド', 17.5, 'su', 'cold', 1972, 0x6a6a45], ['ah1', 'AH-1 コブラ', 13.6, 'us', 'cold', 1967, 0x4b5238],
    ['ah64', 'AH-64 アパッチ', 15, 'us', 'modern', 1986, 0x454a35], ['ka52', 'Ka-52 アリガートル', 14.2, 'su', 'modern', 2011, 0x4a5248],
    ['ec665', 'EC665 ティーガー', 14.1, 'fr', 'modern', 2005, 0x4b5236], ['mi28', 'Mi-28N ハヴォック', 17, 'su', 'modern', 2009, 0x58603f],
    ['a129', 'A129 マングスタ', 12.3, 'it', 'modern', 2002, 0x45493a],
    ['yatagarasu', '八咫烏（架空）', 15, 'jp', 'modern', 2035, 0x17171a]]) {
    list.push({ id, foe: 'heli', fly: true, stock: true, noBlow: true, nation, era, year, name, L, W: 3, H: 4, kmh: HELI_BODY[id].kmh, gunL: 1, trav: 90,
      m: { n: 4, wr: 0.3, rr: 0, tt: 'square', ts: [4, 2, 1], tz: 0, color },
      spec: { ton: 9, gun: { name: HELI_BODY[id].arms, cal: 12, pen: 20, v0: 800, rof: 600 }, move: { off: 200, hp: 2000, trav: 4 }, armor: thinSkin(10), est: [] },
      fix: { dmg: 1, hp: HELI_BODY[id].hp, reload: HELI_BODY[id].reload } });      // 耐久と装填は人が乗るときの値。AI が飛ばすヘリの耐久は半分（heli.js）。速さと武器の差も heli.js
    // 八咫烏: 架空の超ヘリ（店に並ばない。味方の AI と架空兵器群の敵も乗る）。形は render/scripts/stock/t_yatagarasu.py。改造なしで戦車砲を heliBase 回耐える
    if (id === 'yatagarasu') Object.assign(list[list.length - 1], { foe: 'super', heliBase: 2 });
    if (id === 'yatagarasu') list[list.length - 1].m.wear = 0.1;      // 黒の機体はほこりが目立つので、汚れを薄くする
  }
  list.push({ id: 'panjan', foe: 'panjan', boomer: true, stock: true, noBlow: true, unarmed: true, nation: 'uk', era: 'cold', year: 1944, name: 'パンジャンドラム', L: 3.0, W: 2.4, H: 3.0, kmh: 70, gunL: 0.2, trav: 1,
    m: { n: 4, wr: 0.3, rr: 0, tt: 'square', ts: [1.4, 1.6, 0.8], tz: 0, color: 0x6a665c },
    spec: { ton: 1.8, gun: { name: '爆薬', cal: 12, pen: 1, v0: 100, rof: 1 }, move: { off: 70, hp: 100, trav: 1 }, armor: thinSkin(5), est: [] },
    fix: { hp: 25, dmg: 1, reload: 99 } });
  list.push({ id: 'goliath', foe: 'goliath', boomer: true, stock: true, noBlow: true, unarmed: true, nation: 'de', era: 'ww2', year: 1942, name: 'ゴリアテ', L: 2.1, W: 1.3, H: 0.8, kmh: 22, gunL: 0.2, trav: 1,
    m: { n: 4, wr: 0.2, rr: 0, tt: 'square', ts: [0.5, 0.6, 0.2], tz: 0, color: 0xb09458 },
    spec: { ton: 0.4, gun: { name: '爆薬', cal: 12, pen: 1, v0: 100, rof: 1 }, move: { off: 20, hp: 25, trav: 1 }, armor: thinSkin(5), est: [] },
    fix: { hp: 30, dmg: 1, reload: 99 } });
  list.push({ id: 'zu23', foe: 'aa', stock: true, barrage: true, noBlow: true, nation: 'su', era: 'cold', year: 1960, name: 'ZU-23-2 対空機関砲', L: 3.0, W: 2.4, H: 1.9, kmh: 1, gunL: 2.0, trav: 60,
    m: { n: 4, wr: 0.3, rr: 0, tt: 'square', ts: [1.4, 1.6, 0.8], tz: 0, color: 0x5d6340 },
    spec: { ton: 1, gun: { name: '23mm 2連装機関砲', cal: 23, pen: 25, v0: 970, rof: 800 }, move: { off: 1, hp: 1, trav: 6 }, armor: thinSkin(8), est: [] },
    fix: { hp: 40, dmg: 1, reload: 2.8, trav: 60, maxElev: 60 } });
  return list;
})();
