// 戦車戦 - 8対8の敵の性格（4つ）とルールごとの数字。指揮役の AI（enemy/tactics.js）が読む
//  数字は [今の値, 下限, 上限]。上下の限度は、自動で調整しても性格が変わらないようにするため
//  性格を使うのは、現代戦車が出る難易度（達人ゲージ260以上）の8対8だけ
//  stand: 狙う相手・地点の手前に取る距離(m)  side: 横の道を回る車両の割合  pack: 散らばりの倍率
//  retreat: 耐久がこの割合を切ったら下がる  arty: 自走砲を狙う重み  weak: 弱った敵への偏り（小さいほど弱った敵を狙う。1より大きくする）
//  group: 本拠地からまとまって出る数  fire: 司令部を撃つ距離(m)  guard: 陣取りで持っている地点に残す数（ルールの数に足す）
//  risk: 地雷原を承知で突っ切る車両の割合  clear: 自走砲が撃って道を開ける割合（地雷原の地図だけ）
//  plays: 好んで使う戦法（モードごと）  roles: 8両の役割
//   volley: 一斉射撃  bound: 交互躍進  stall: 時間稼ぎ（選ぶ手ではなく、終盤に勝っていれば入る。enemy/tactics.js）
window.TK = window.TK || {};

TK.PERSONAS = {
  rush: {
    stand: [0, 0, 20], side: [0, 0, 0.2], pack: [0.7, 0.5, 1], retreat: [0.2, 0.1, 0.3], arty: [1.4, 1, 2.4], weak: [1.6, 1.3, 2.6], group: [4, 3, 6], fire: [45, 35, 55], guard: [0, 0, 1],
    risk: [0.5, 0.2, 0.8], clear: [0.1, 0, 0.5],
    plays: { zone: ['push', 'barrage'], dm: ['column', 'hunt', 'bound'], beacon: ['rush', 'escort', 'screen'], core: ['all'] },
    roles: ['heavy', 'heavy', 'heavy', 'tank', 'tank', 'tank', 'wheeled', 'wheeled']
  },
  sniper: {
    stand: [55, 35, 90], side: [0, 0, 0.2], pack: [1.3, 1, 1.8], retreat: [0.45, 0.3, 0.6], arty: [1.2, 1, 2.4], weak: [1.2, 1.1, 1.5], group: [3, 2, 5], fire: [82, 70, 100], guard: [0, 0, 1],
    risk: [0.1, 0, 0.3], clear: [0.5, 0.2, 1],
    plays: { zone: ['split', 'barrage', 'volley', 'stall'], dm: ['wall', 'bait', 'kite'], beacon: ['ambush', 'escort'], core: ['reserve', 'split'] },
    roles: ['td', 'td', 'td', 'tank', 'tank', 'tank', 'gun', 'spg']
  },
  flanker: {
    stand: [0, 0, 30], side: [0.5, 0.3, 0.7], pack: [1, 0.7, 1.4], retreat: [0.35, 0.2, 0.5], arty: [3, 2, 4], weak: [1.6, 1.3, 2.6], group: [2, 2, 4], fire: [62, 45, 75], guard: [0, 0, 1],
    risk: [0.3, 0.1, 0.6], clear: [0.2, 0, 0.6],
    plays: { zone: ['infiltrate', 'pincer', 'feint'], dm: ['pincer', 'hunt'], beacon: ['flank', 'decoy', 'lure'], core: ['flank', 'split'] },
    roles: ['wheeled', 'wheeled', 'wheeled', 'wheeled', 'tank', 'tank', 'gun', 'rocket']
  },
  keeper: {
    stand: [30, 15, 50], side: [0, 0, 0.1], pack: [1, 0.7, 1.4], retreat: [0.5, 0.35, 0.65], arty: [1.8, 1.2, 3], weak: [1.6, 1.3, 2.6], group: [4, 3, 6], fire: [62, 55, 90], guard: [2, 1, 3],
    risk: [0.1, 0, 0.3], clear: [0.3, 0, 0.8],
    plays: { zone: ['barrage', 'push', 'volley', 'stall'], dm: ['wall', 'bait', 'bound'], beacon: ['ambush', 'decoy'], core: ['counter', 'reserve'] },
    roles: ['heavy', 'heavy', 'heavy', 'tank', 'tank', 'gun', 'spg', 'rocket']
  }
};

// 高難易度版の数字（ai-loop/tune.py の学習結果。claude/ai-loop の results/tune/best.json で 2026-12-31 に採用になった rush・sniper・flanker）
//  8対8の敵が、この戦いの強さ（達人ゲージに連勝・連敗と運の振れを足した値）HARD_GAUGE 以上のときだけ使う。上の初期値は変えない
TK.HARD_GAUGE = 350;
TK.PERSONA_HARD = {
  rush: { stand: 0, pack: 0.88, retreat: 0.13, arty: 1.06, weak: 1.48, group: 5, fire: 55, guard: 0, roles: ['heavy', 'heavy', 'heavy', 'tank', 'tank', 'tank', 'tank', 'wheeled'] },
  sniper: { pack: 1.23, retreat: 0.32, arty: 1.4, weak: 1.29, fire: 87.82, roles: ['td', 'td', 'tank', 'tank', 'tank', 'tank', 'gun', 'spg'] },
  flanker: { side: 0.53, pack: 0.94, retreat: 0.25, arty: 3.29, guard: 0, roles: ['wheeled', 'wheeled', 'tank', 'tank', 'tank', 'gun', 'gun', 'rocket'] }
};
// 性格の数字一式。hard なら高難易度版を重ねた写し（元は書き換えない）。調整の試合（evenMatch）では使わない
TK.personaData = (name, hard) => {
  const P = TK.PERSONAS[name], H = hard && !TK.evenMatch && TK.PERSONA_HARD[name];
  if (!H) return P;
  const out = Object.assign({}, P);
  for (const [k, v] of Object.entries(H)) out[k] = k === 'roles' ? v : [v, P[k][1], P[k][2]];
  return out;
};

// ルールごとの数字（どの性格でも共通）
TK.PERSONA_RULES = {
  zone: { guard: [0, 0, 2], volley: [3, 2, 4], stall: [240, 210, 270] },             // 持っている地点に残す車両の数
  beacon: { take: [2, 1, 4] },            // 落ちたビーコンを取りに行く車両の数
  core: { raided: [2, 1, 4], ready: [3, 2, 5] },   // raided: 自分のシールドが割れた時に戻す数。ready: 撃つ組がこの数そろうまで待つ
  dm: { late: [225, 188, 262], bound: [8, 5, 12] }           // late: この秒から、勝っていれば守り、負けていれば攻める
};
// volley: 一斉射撃でそろえる両数  bound: 交互躍進で交代する秒数  stall: この秒から、勝っていれば隠れて時間を稼ぐ（1試合は300秒）
// 100勝負で負け越したモードからは外した（2026-12-30）: 一斉射撃は陣取りだけ、交互躍進はデスマッチだけ、時間稼ぎは陣取りだけ

// 性格の編成に使う車両（癖の少ない現代戦車から。ミサイル・火炎・多砲塔・ヘリ・未来の車両は入れない）。対空は現代のものが無いので冷戦の2両
TK.PERSONA_POOL = {
  heavy: ['m1a2', 'leo2', 'leo2a7', 'cr2', 'leclerc'],
  tank: ['t90', 't90jp', 't10'],
  td: ['vt1k', 'udes20k', 'obj268k'],
  gun: ['gepard', 'type87aa'],
  wheeled: ['type16', 'mgs'],
  spg: ['m109a6', 'pzh2000', 'as90', 's2s19', 't99', 'auf1'],
  rocket: ['m270']
};
TK.personaPool = role => (TK.PERSONA_POOL[role] || []).map(id => TK.byId[id]).filter(Boolean);
TK.personaPick = (role, rand) => { const l = TK.personaPool(role); return l.length ? l[Math.floor(rand() * l.length)].id : null; };

// 味方の人への合わせ方（人が1〜4人）。全部0（dist は30）なら今までと同じ。ai-loop/tune.py が調整する
//  follow: 付いていく味方の割合  dist: 付くときに空ける距離(m)  focus: 人の砲塔が向く敵を一緒に撃つ割合  flank: 逆側を受け持つ割合  help: 傷ついた人の所へ向かう数
TK.TEAMWORK = {};
for (const n of [1, 2, 3, 4]) TK.TEAMWORK[n] = { follow: [0, 0, 0.6], dist: [30, 10, 80], focus: [0, 0, 1], flank: [0, 0, 0.6], help: [0, 0, 3] };
