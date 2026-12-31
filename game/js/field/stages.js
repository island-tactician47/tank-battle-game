// 戦車戦 - 戦場の種類。色・起伏・木や岩の数・地面の模様（ground）など。形の作り方は world.js、市街地は field/city.js
//  ground: 地面の模様の種類（field/textures.js）。dense: 木が視線をさえぎる。marsh: 水たまりで遅くなる。soft: 道を外れると装輪車が遅くなる。paths: 土の道を1本通す。dunes: 砂丘の起伏
window.TK = window.TK || {};

TK.STAGES = {
  plain: { name: '丘陵の草原', sky: 0x9fbbd2, fog: [140, 620], sun: 0xf6ecd6, low: 0x495f30, high: 0x76764a, rock: 0x7d796c, amp: 6.0, rocks: 34, trees: 240, leaf: 0x3d5a26, ground: 'grass', grass: 2200, paths: 1 },
  forest: { name: '深い森', sky: 0x93aec4, fog: [90, 420], sun: 0xf6efd8, low: 0x3f5a2a, high: 0x6b7340, rock: 0x6f6c60, amp: 4.0, rocks: 26, trees: 900, leaf: 0x2f4a22, leaf2: 0x46612c, ground: 'forest', grass: 1600, dense: 1, clearings: 1, paths: 1 },
  marsh: { name: '湿地', sky: 0xa3b2b8, fog: [100, 480], sun: 0xeee8d8, low: 0x56623a, high: 0x7c7c4c, rock: 0x6d6a5c, amp: 2.4, rocks: 8, trees: 70, leaf: 0x4b5a30, ground: 'mud', grass: 1400, reeds: 900, marsh: 1, dead: 1, paths: 1, soft: 1 },
  town: { name: '市街地', nav: [4, 3], sky: 0xa4adb3, fog: [110, 480], sun: 0xe8e0d4, low: 0x58554d, high: 0x69655b, rock: 0x77736b, amp: 1.0, town: 1, rocks: 0, trees: 40, leaf: 0x4b5a30, ground: 'dirt', grass: 300 },
  // 夜の市街: 形は市街地と同じ。いつも夜で、窓の明かり・街灯・看板が点く（field/city.js の lights）
  night_town: { name: '夜の市街', nav: [4, 3], night: 1, sky: 0xa4adb3, fog: [110, 480], sun: 0xe8e0d4, low: 0x58554d, high: 0x69655b, rock: 0x77736b, amp: 1.0, town: 1, rocks: 0, trees: 40, leaf: 0x4b5a30, ground: 'dirt', grass: 300 },
  // 決まった形の戦場（field/sites.js の plan）。level: 港と川の水面の高さ。water: 掘る所（block は通れない範囲。掘らない所が橋）、sheet: 水面 [x, z, 半幅, 半長]、nav: 経路探索を使う [格子, 車両の太さ]
  base: { name: '軍事基地', plan: 'base', town: 1, nav: [5, 3], sky: 0xa6b4be, fog: [150, 600], sun: 0xf0e8d8, low: 0x6a6a52, high: 0x7c7a5e, rock: 0x77736b, amp: 0.4, rocks: 0, trees: 24, leaf: 0x46562e, ground: 'dirt', grass: 500 },
  port: { name: '港', plan: 'port', town: 1, nav: [5, 3], sky: 0x9db4c6, fog: [140, 620], sun: 0xf2ecdc, low: 0x5c5a54, high: 0x6c6a62, rock: 0x77736b, amp: 0.3, lift: 0.5, level: -2.4, rocks: 0, trees: 8, leaf: 0x4b5a30, ground: 'dirt', grass: 80,
    water: [{ x: 406, z: 0, hx: 294, hz: 700, block: [406, 0, 294, 700] }], sheet: [[406, 0, 294, 700]] },
  bridge: { name: '大橋', plan: 'bridge', nav: [5, 3], sky: 0x9fbbd2, fog: [150, 640], sun: 0xf6ecd6, low: 0x495f30, high: 0x76764a, rock: 0x7d796c, amp: 0.6, lift: 0.6, level: -3.2, rocks: 0, trees: 170, leaf: 0x3d5a26, ground: 'grass', grass: 1500,
    water: [{ x: -423.5, z: 0, hx: 276.5, hz: 30 }, { x: -75.1, z: 0, hx: 57.9, hz: 30, block: [-75, 0, 58, 30] },
      { x: 75.1, z: 0, hx: 57.9, hz: 30, block: [75, 0, 58, 30] }, { x: 423.5, z: 0, hx: 276.5, hz: 30 }], sheet: [[0, 0, 700, 30]] },
  trench: { name: '塹壕戦', plan: 'trench', nav: [5, 3], sky: 0x9aa0a2, fog: [130, 520], sun: 0xd8d4c8, low: 0x4c432e, high: 0x6a5c3e, rock: 0x6d6a5c, amp: 0.9, rocks: 0, trees: 40, leaf: 0x4b5a30, ground: 'mud', grass: 350, dead: 1 },
  desert: { name: '砂漠', sky: 0xd9c9a4, fog: [160, 700], sun: 0xffe9bc, low: 0xb39460, high: 0xd6bb82, rock: 0x93764f, amp: 5.0, rocks: 60, trees: 0, leaf: 0, ground: 'sand', dunes: 1, paths: 1, soft: 1, track: 0x6e5a3c },
  snow: { name: '雪原', sky: 0xbfcbd6, fog: [100, 460], sun: 0xe8eefc, low: 0xcfd6de, high: 0xf2f5f8, rock: 0x6f737a, amp: 4.5, rocks: 30, trees: 180, leaf: 0x34493c, ground: 'snow', snowy: 1, paths: 1, soft: 1 },
  // 迎撃戦の実在の駅前（field/city_gunma.js）。cityMap があると市街地の配置をそこから取る。ほかのモードのステージには出さない
  takasaki: { name: '高崎駅西口', nav: [4, 3], hidden: 1, cityMap: 'takasaki', sky: 0xa9b6c2, fog: [150, 560], sun: 0xeee6d6, low: 0x5a5852, high: 0x66635c, rock: 0x77736b, amp: 0.3, town: 1, rocks: 0, trees: 90, leaf: 0x4b5a30, ground: 'dirt', grass: 0 },
  isesaki: { name: '伊勢崎駅南口', nav: [4, 3], hidden: 1, cityMap: 'isesaki', sky: 0xa9b6c2, fog: [150, 560], sun: 0xeee6d6, low: 0x5a5852, high: 0x66635c, rock: 0x77736b, amp: 0.3, town: 1, rocks: 0, trees: 110, leaf: 0x4b5a30, ground: 'dirt', grass: 0 },
  // 草原と市街地は 2026-12-23 に暗め・くすんだ色へ
  // 16面（列車砲ドーラ）専用の谷。hidden はメニューのステージに出さない。valley は谷の半分の幅（手前 w0、奥 w1）
  valley: { name: '要塞の谷', hidden: 1, valley: { z0: -190, w0: 95, z1: 70, w1: 44 }, sky: 0x9aa4ae, fog: [240, 900], sun: 0xf2ead8, low: 0x55583c, high: 0x77705a, rock: 0x6c675c, amp: 0.7, rocks: 0, trees: 0, leaf: 0, ground: 'dirt', grass: 700 },
  // 史実モードのスタヴロー専用。12月18〜19日は曇りと霧雨、足もとは泥（深い雪の記録は無い）。地形は history/map.js が作る
  stavelot: { name: 'スタヴローの町と川', hidden: 1, sky: 0x9aa3a9, fog: [120, 520], sun: 0xd8dade, low: 0x454a32, high: 0x626246, rock: 0x6c675c, amp: 0, rocks: 0, trees: 0, leaf: 0x2c3b26, leaf2: 0x5a4a38, ground: 'mud', grass: 1300, dense: 1, dead: 1 },
  // 史実モードの固定地図（history/maps/）。起伏は地図のデータが作る
  nomonhan: { name: 'ハルハ河東岸の草原と砂丘', hidden: 1, sky: 0xa9c4da, fog: [180, 700], sun: 0xfff0d0, low: 0x6e6c3c, high: 0xa8945e, rock: 0x7d6c4c, amp: 3, rocks: 0, trees: 0, leaf: 0x5a6432, leaf2: 0x6a7438, ground: 'grass', grass: 1800 },
  stalingrad: { name: '包囲の外の雪原', hidden: 1, sky: 0xb4c0ca, fog: [130, 560], sun: 0xe6ecf6, low: 0xc9d1da, high: 0xeef1f5, rock: 0x6f737a, amp: 1, rocks: 0, trees: 0, leaf: 0x34493c, ground: 'snow', snowy: 1, grass: 0 },
  seq_france: { name: 'ソンム南の村と麦畑', hidden: 1, sky: 0x9fbbd2, fog: [180, 700], sun: 0xf2ead8, low: 0x55602e, high: 0x8d8248, rock: 0x6c675c, amp: 1, rocks: 0, trees: 0, leaf: 0x3a5224, leaf2: 0x4c6230, ground: 'grass', grass: 2000 },
  seq_bagration: { name: 'ベラルーシの草原', hidden: 1, sky: 0x9fb2c0, fog: [160, 640], sun: 0xf2ead8, low: 0x4c5c30, high: 0x76764a, rock: 0x6c675c, amp: 1, rocks: 0, trees: 0, leaf: 0x3a5224, leaf2: 0x4c6230, ground: 'grass', grass: 2000 },
  seq_seelow: { name: 'ゼーロウ高地と低地', hidden: 1, sky: 0x9aa3a9, fog: [170, 640], sun: 0xf2ead8, low: 0x4a4a32, high: 0x6c6644, rock: 0x6c675c, amp: 1, rocks: 0, trees: 0, leaf: 0x3a5224, leaf2: 0x4c6230, ground: 'mud', grass: 1200 },
  seq_berlin: { name: 'ベルリンの市街', hidden: 1, sky: 0x8f8a84, fog: [110, 480], sun: 0xf2ead8, low: 0x55524c, high: 0x66625a, rock: 0x6c675c, amp: 1, rocks: 0, trees: 0, leaf: 0x3a5224, leaf2: 0x4c6230, ground: 'dirt', grass: 100 },
  seq_manchuria: { name: '満州の丘陵', hidden: 1, sky: 0xa9c4da, fog: [190, 720], sun: 0xf2ead8, low: 0x6a6c3a, high: 0x9a8a56, rock: 0x6c675c, amp: 1, rocks: 0, trees: 0, leaf: 0x3a5224, leaf2: 0x4c6230, ground: 'grass', grass: 1800 },
  seq_korea: { name: '烏山の北の丘', hidden: 1, sky: 0x97a4aa, fog: [130, 540], sun: 0xf2ead8, low: 0x3f5a2c, high: 0x6b7340, rock: 0x6c675c, amp: 1, rocks: 0, trees: 0, leaf: 0x3a5224, leaf2: 0x4c6230, ground: 'mud', grass: 1600 },
  seq_okinawa: { name: '沖縄の丘陵', hidden: 1, sky: 0x9fb0bc, fog: [150, 600], sun: 0xf2ead8, low: 0x3f5a2a, high: 0x6b7340, rock: 0x6c675c, amp: 1, rocks: 0, trees: 0, leaf: 0x3a5224, leaf2: 0x4c6230, ground: 'mud', grass: 1700 },
  kursk: { name: 'プロホロフカの麦畑と高地', hidden: 1, sky: 0x96a6b4, fog: [150, 600], sun: 0xeee6d2, low: 0x55602e, high: 0x8d8248, rock: 0x6c675c, amp: 4, rocks: 0, trees: 0, leaf: 0x3a5224, leaf2: 0x4c6230, ground: 'grass', grass: 2200 },
  normandy: { name: 'ノルマンディーの生け垣の畑', hidden: 1, sky: 0x9fabb3, fog: [130, 520], sun: 0xe4e2d8, low: 0x3f5428, high: 0x657238, rock: 0x6c675c, amp: 2, rocks: 0, trees: 0, leaf: 0x35502a, leaf2: 0x4a6430, ground: 'mud', grass: 1700 },
  golan: { name: 'ゴラン高原の岩の谷', hidden: 1, sky: 0xb4c6d8, fog: [220, 800], sun: 0xfff0d2, low: 0x6a5c40, high: 0x9a8a64, rock: 0x4c463e, amp: 5, rocks: 0, trees: 0, leaf: 0x586034, leaf2: 0x68703c, ground: 'dirt', grass: 700 },
  gulf: { name: '砂嵐の砂漠', hidden: 1, sky: 0xc4a877, fog: [70, 420], sun: 0xf2d9a4, low: 0xb09058, high: 0xcfb27a, rock: 0x93764f, amp: 2, rocks: 0, trees: 0, leaf: 0, ground: 'sand', grass: 0 },
  // 41面（要塞）専用。壁は任務の側で置くので、岩も木も無い平らな地面
  fortress_field: { name: '要塞地帯', hidden: 1, sky: 0x9aa9b8, fog: [260, 1000], sun: 0xf2ead8, low: 0x5a5c3c, high: 0x7a7250, rock: 0x6c675c, amp: 0.5, rocks: 0, trees: 0, leaf: 0, ground: 'dirt', grass: 900 },
  // 防衛線・侵攻戦専用。壁は任務の側で置く（mission/front.js）
  hold_field: { name: '防衛線の要塞', hidden: 1, sky: 0x9fb0bf, fog: [220, 800], sun: 0xf4ead4, low: 0x585a3a, high: 0x7a7250, rock: 0x6c675c, amp: 0.6, rocks: 0, trees: 0, leaf: 0, ground: 'dirt', grass: 700 },
  assault_field: { name: '侵攻の回廊', hidden: 1, sky: 0xa8a9ae, fog: [220, 800], sun: 0xf2e6cc, low: 0x56503a, high: 0x776a4c, rock: 0x6c675c, amp: 0.5, rocks: 0, trees: 0, leaf: 0, ground: 'dirt', grass: 500 },
  // 陣取り戦の8つの戦場。壁と地点は mission/front_maps.js
  zone1: { name: '三本の回廊', hidden: 1, sky: 0x9fbbd2, fog: [240, 900], sun: 0xf6ecd6, low: 0x495f30, high: 0x76764a, rock: 0x7d796c, amp: 1.2, rocks: 6, trees: 110, leaf: 0x3d5a26, ground: 'grass', grass: 1600 },
  zone2: { name: '中央砦', hidden: 1, sky: 0xd9c9a4, fog: [240, 900], sun: 0xffe9bc, low: 0xb39460, high: 0xd6bb82, rock: 0x93764f, amp: 1.2, rocks: 16, trees: 0, leaf: 0, ground: 'sand', grass: 0, track: 0x6e5a3c },
  zone3: { name: '横三段の防壁', hidden: 1, sky: 0xbfcbd6, fog: [200, 760], sun: 0xe8eefc, low: 0xcfd6de, high: 0xf2f5f8, rock: 0x6f737a, amp: 1.2, rocks: 8, trees: 80, leaf: 0x34493c, ground: 'snow', snowy: 1, grass: 0 },
  zone4: { name: '環状要塞', hidden: 1, sky: 0xc9b193, fog: [200, 760], sun: 0xffd9a0, low: 0x6a5430, high: 0x947040, rock: 0x77695a, amp: 1.2, rocks: 4, trees: 170, leaf: 0xa8521c, leaf2: 0xc4861e, ground: 'forest', grass: 1100 },
  zone5: { name: '互い違いの門', hidden: 1, sky: 0x8d8296, fog: [150, 620], sun: 0xffb884, low: 0x45503a, high: 0x62603e, rock: 0x5d5a52, amp: 1.0, rocks: 4, trees: 60, leaf: 0x4b5a30, ground: 'mud', grass: 1200, reeds: 500, dead: 1 },
  zone6: { name: '廃墟の街区', hidden: 1, sky: 0x8f8a84, fog: [160, 640], sun: 0xd8d4cc, low: 0x55524c, high: 0x66625a, rock: 0x6c675c, amp: 0.4, rocks: 22, trees: 30, leaf: 0x3a3a2c, ground: 'dirt', grass: 100, dead: 1 },
  zone7: { name: '分断の長城', hidden: 1, sky: 0xd7a98a, fog: [240, 900], sun: 0xffc890, low: 0x7a4a32, high: 0xa06c46, rock: 0x6e4a38, amp: 1.6, rocks: 24, trees: 14, leaf: 0x58602c, ground: 'dirt', grass: 500 },
  zone8: { name: '中央広場と側廊', hidden: 1, sky: 0xa9d0ea, fog: [260, 950], sun: 0xfff4e2, low: 0x5c7a34, high: 0x86a04c, rock: 0x8a867a, amp: 1.0, rocks: 3, trees: 130, leaf: 0xe6a0b4, leaf2: 0xf4c8d4, ground: 'grass', grass: 2000 },
  // 42面（陸上大和）専用の荒野
  yamato_field: { name: '決戦の荒野', hidden: 1, sky: 0x9db0c2, fog: [320, 1300], sun: 0xf6ead2, low: 0x5b5a36, high: 0x7d7450, rock: 0x6c675c, amp: 0.5, rocks: 0, trees: 0, leaf: 0, ground: 'dirt', grass: 500 },
};
// ビーコン戦と司令部戦の戦場は、陣取り戦の見た目を借りる
for (const [id, base, name] of [['beacon1', 'zone6', '回廊の迷路'], ['beacon2', 'zone2', '二つの関門'], ['beacon3', 'zone3', '渦の陣'], ['core1', 'zone1', '盾の中庭'], ['core2', 'zone7', '三叉の道'], ['core3', 'zone4', '外堀']])
  TK.STAGES[id] = Object.assign({}, TK.STAGES[base], { name });
