// 戦車戦 - 戦場の種類。色・起伏・木や岩の数・地面の模様（ground）など。形の作り方は world.js、市街地は field/city.js
//  ground: 地面の模様の種類（field/textures.js）。dense: 木が視線をさえぎる。marsh: 水たまりで遅くなる。soft: 道を外れると装輪車が遅くなる。paths: 土の道を1本通す。dunes: 砂丘の起伏
window.TK = window.TK || {};

TK.STAGES = {
  plain: { name: '丘陵の草原', sky: 0x9fbbd2, fog: [140, 620], sun: 0xf6ecd6, low: 0x495f30, high: 0x76764a, rock: 0x7d796c, amp: 6.0, rocks: 34, trees: 240, leaf: 0x3d5a26, ground: 'grass', grass: 2200, paths: 1 },
  forest: { name: '深い森', sky: 0x93aec4, fog: [90, 420], sun: 0xf6efd8, low: 0x3f5a2a, high: 0x6b7340, rock: 0x6f6c60, amp: 4.0, rocks: 26, trees: 900, leaf: 0x2f4a22, leaf2: 0x46612c, ground: 'forest', grass: 1600, dense: 1, clearings: 1, paths: 1 },
  marsh: { name: '湿地', sky: 0xa3b2b8, fog: [100, 480], sun: 0xeee8d8, low: 0x56623a, high: 0x7c7c4c, rock: 0x6d6a5c, amp: 2.4, rocks: 8, trees: 70, leaf: 0x4b5a30, ground: 'mud', grass: 1400, reeds: 900, marsh: 1, dead: 1, paths: 1, soft: 1 },
  town: { name: '市街地', sky: 0xa4adb3, fog: [110, 480], sun: 0xe8e0d4, low: 0x58554d, high: 0x69655b, rock: 0x77736b, amp: 1.0, town: 1, rocks: 0, trees: 40, leaf: 0x4b5a30, ground: 'dirt', grass: 300 },
  desert: { name: '砂漠', sky: 0xd9c9a4, fog: [160, 700], sun: 0xffe9bc, low: 0xb39460, high: 0xd6bb82, rock: 0x93764f, amp: 5.0, rocks: 60, trees: 0, leaf: 0, ground: 'sand', dunes: 1, paths: 1, soft: 1, track: 0x6e5a3c },
  snow: { name: '雪原', sky: 0xbfcbd6, fog: [100, 460], sun: 0xe8eefc, low: 0xcfd6de, high: 0xf2f5f8, rock: 0x6f737a, amp: 4.5, rocks: 30, trees: 180, leaf: 0x34493c, ground: 'snow', snowy: 1, paths: 1, soft: 1 },
  // 草原と市街地は 2026-12-23 に暗め・くすんだ色へ
  // 16面（列車砲ドーラ）専用の谷。hidden はメニューのステージに出さない。valley は谷の半分の幅（手前 w0、奥 w1）
  valley: { name: '要塞の谷', hidden: 1, valley: { z0: -190, w0: 95, z1: 70, w1: 44 }, sky: 0x9aa4ae, fog: [240, 900], sun: 0xf2ead8, low: 0x55583c, high: 0x77705a, rock: 0x6c675c, amp: 0.7, rocks: 0, trees: 0, leaf: 0, ground: 'dirt', grass: 700 },
  // 41面（要塞）専用。壁は任務の側で置くので、岩も木も無い平らな地面
  fortress_field: { name: '要塞地帯', hidden: 1, sky: 0x9aa9b8, fog: [260, 1000], sun: 0xf2ead8, low: 0x5a5c3c, high: 0x7a7250, rock: 0x6c675c, amp: 0.5, rocks: 0, trees: 0, leaf: 0, ground: 'dirt', grass: 900 },
  // 42面（陸上大和）専用の荒野
  yamato_field: { name: '決戦の荒野', hidden: 1, sky: 0x9db0c2, fog: [320, 1300], sun: 0xf6ead2, low: 0x5b5a36, high: 0x7d7450, rock: 0x6c675c, amp: 0.5, rocks: 0, trees: 0, leaf: 0, ground: 'dirt', grass: 500 },
};
