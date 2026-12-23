// 戦車戦 - VS大和モード: ボス（大和・武蔵）の諸元と、耐久の計算
//  数値は公開資料の概数。「推定」は資料で確かめられなかった値や、ゲームのための置き方
window.TK = window.TK || {};

(function () {
  // ---- 耐久（HP）は、沈没までに受けた被害を戦車砲に換算して決める
  //  1. 沈没までの被害を TNT 換算の炸薬量にする
  //     航空魚雷 Mk13: 弾頭 Torpex 約272kg ≒ TNT 約408kg（Torpex は TNT の約1.5倍）
  //     爆弾: 500〜1000ポンド爆弾の混成として、1発 TNT 約200kg（推定）
  //  2. 戦車砲の1発のダメージ（22＋口径×0.22）を炸薬量に置き換える基準を、88mm 榴弾（炸薬 約0.9kg）＝ 41.4 点に置く
  //     → 1点 ≒ 0.0217kg
  //  3. そのままでは数千発が要るので、ゲームの時間に合わせて 1/25 に縮める（装填や弾速を縮めているのと同じ考え方）
  const TORPEDO_KG = 408, BOMB_KG = 200, KG_PER_POINT = 0.9 / 41.4, SCALE = 25;
  const hpOf = sunk => Math.round((sunk.torpedo * TORPEDO_KG + sunk.bomb * BOMB_KG) / KG_PER_POINT / SCALE);

  // 部位: box は艦の座標の箱 [[x,y,z最小],[x,y,z最大]]（砲塔は砲塔の座標）、armor は戦車砲から見た装甲(mm)、
  //  share は艦の耐久に対する部位の耐久の割合
  const YAMATO_PARTS = [
    { key: 'turret1', name: '第1主砲塔', kind: 'main', turret: 0, box: [[-9.6, 0, -9.4], [9.6, 4.4, 9.4]], armor: 250, share: 0.07 },   // 側面250mm（正面650mm）
    { key: 'turret2', name: '第2主砲塔', kind: 'main', turret: 1, box: [[-9.6, 0, -9.4], [9.6, 4.4, 9.4]], armor: 250, share: 0.07 },
    { key: 'turret3', name: '第3主砲塔', kind: 'main', turret: 2, box: [[-9.6, 0, -9.4], [9.6, 4.4, 9.4]], armor: 250, share: 0.07 },
    { key: 'secF', name: '前部副砲', kind: 'sec', box: [[8, 15, -6], [18, 20, 6]], armor: 25, share: 0.03, gun: [13, 17.5, 0] },          // 位置は推定
    { key: 'secA', name: '後部副砲', kind: 'sec', box: [[-48, 11, -6], [-38, 16, 6]], armor: 25, share: 0.03, gun: [-43, 13.5, 0] },      // 位置は推定
    { key: 'bridge', name: '艦橋', kind: 'bridge', box: [[-6, 18, -6], [10, 46, 6]], armor: 20, share: 0.06 },                           // 上部構造の外板。司令塔(500mm)は表さない
    { key: 'hull', name: '船体', kind: 'hull', box: [[-133, -1, -19.4], [131, 12, 19.4]], armor: 30, share: 1 }                         // 上部構造と甲板の上。舷側の410mm帯は水線付近なので表さない
  ];

  TK.BOSSES = {
    yamato: {
      id: 'yamato', name: '大和', L: 263, B: 38.9, disp: 72809,
      sunk: { torpedo: 10, bomb: 7 },          // 1945年4月7日（坊ノ岬沖海戦）。魚雷10本前後・爆弾6〜8発とされる
      speed: 5.0,                              // m/s（約10ノット。ゲームの舞台に合わせてゆっくり）
      turrets: [{ node: 'turret_1', pos: [50, 8.333], rot: -0.10472 }, { node: 'turret_2', pos: [27.5, 11.8], rot: -0.10472 }, { node: 'turret_3', pos: [-62.5, 9.1], rot: 3.28122 }],
      parts: YAMATO_PARTS,
      main: { every: 17, warn: 6.5, radius: 9, perTurret: 3, spread: 22, dmg: 0.6 },   // 主砲: 斉射の間隔(秒)・予告の時間（戦車を実物寄りに重くしたので、予告 5.0→6.5・間隔 15→17・副砲 4.0→5.0 に緩めた）・爆風の半径(m)・砲塔あたりの弾数・散らばり(m)・直撃で戦車の耐久の何割
      sec: { every: 5.0, dmg: 0.06 },                                                // 副砲（15.5cm 三連装）: 発射の間隔・命中で戦車の耐久の何割
      aa: { every: 0.5, dmg: 0.012 }                                                 // 機銃（25mm）: 近いときだけ
    },
    musashi: {
      id: 'musashi', name: '武蔵', L: 263, B: 38.9, disp: 72809,
      sunk: { torpedo: 20, bomb: 17 },         // 1944年10月24日（シブヤン海）。魚雷約20本・爆弾約17発とされる
      speed: 5.5,
      turrets: [{ node: 'turret_1', pos: [50, 8.333], rot: -0.10472 }, { node: 'turret_2', pos: [27.5, 11.8], rot: -0.10472 }, { node: 'turret_3', pos: [-62.5, 9.1], rot: 3.28122 }],
      parts: YAMATO_PARTS,
      main: { every: 15, warn: 6.0, radius: 9, perTurret: 3, spread: 20, dmg: 0.6 },   // 大和より速く撃ち、予告が短い
      sec: { every: 4.5, dmg: 0.06 },
      aa: { every: 0.45, dmg: 0.012 },
      second: true                             // 大和の次の2戦目
    }
  };
  for (const b of Object.values(TK.BOSSES)) b.hp = hpOf(b.sunk);
  TK.BOSS_HP = { TORPEDO_KG, BOMB_KG, KG_PER_POINT, SCALE, hpOf };
})();
