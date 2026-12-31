// 戦車戦 - 強いAI（試作）。combat.js のいつもの AI に、次の5つを足す（t.smart の戦車だけ）
//  1 弱点を狙う: 見えている面のうち、抜ける所（車体か砲塔）を狙う
//  2 抜けない相手を避ける: どの面でも抜けない相手は後回しにし、正面で抜けないなら横・後ろへ回り込む
//  3 車体を斜めに構える: 止まって撃ち合うときは、正面を少し傾けて跳弾しやすくする
//  4 撃ったら隠れる: 装填中や傷ついたときは、相手から見て岩・建物の陰になる所へ下がる
//  5 連携: 味方が狙っている相手を一緒に狙い、同じ相手を狙う味方とは左右に分かれて挟む
//  使う所: 味方の AI（対戦モード以外）と、キャンペーン終盤・迎撃戦の高い段階の敵（境目は下の START）
window.TK = window.TK || {};

TK.smartAI = (function () {
  const START = { campaign: 30, siegeTier: 4 };     // キャンペーン31面から、迎撃戦は「達人」（ゲージ200）から敵も強いAI
  const DEG = Math.PI / 180, ANGLE = 28 * DEG;
  // キャンペーンの仲間は、レベルで技が増える。それ以外（敵・チーム戦の味方）は全部使う
  //  [名前, 覚える Lv, 画面に出す名前]。Lv11 から先は仲間だけの技（2026-12-26。中身は campaign/squad.js）
  const SKILLS = [['weak', 1, '弱点を狙う'], ['team', 1, '連携'], ['angle', 3, '車体を斜めに'], ['avoid', 5, '抜けない敵を避ける'], ['hide', 7, '撃ったら隠れる'],
    ['lead', 11, '偏差射撃'], ['flank', 14, '横へ回り込む'], ['peek', 17, '遠くの陰も使う'], ['weave', 20, '蛇行してかわす'], ['finish', 23, '手負いを仕留める'], ['threat', 26, '危ない敵から潰す'], ['ace', 30, 'エース（装填がさらに速い）']];
  const UNLOCK = Object.fromEntries(SKILLS.map(k => [k[0], k[1]]));
  const NEW = 11;                                      // ここから先の技は仲間だけ（敵やチーム戦の味方は使わない）
  const has = (t, k) => t.team === 0 && t.level ? t.level >= UNLOCK[k] : UNLOCK[k] < NEW;
  let api = null;
  const init = a => { api = a; };

  function foesSmart(opt) {
    if (opt.vs) return false;
    if (opt.campaign && opt.campaign.stage >= START.campaign) return true;
    if (opt.siege && TK.siege && Math.floor((opt.siege.gauge || 0) / 50) >= START.siegeTier) return true;
    return false;
  }

  // 相手から見て自分がどちらの面に当たるか（相手の車体の向きで決める）
  function faceTo(o, from) {
    const a = Math.atan2(from.pos.x - o.pos.x, from.pos.z - o.pos.z) - o.heading, rel = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
    return rel < 50 * DEG ? 'front' : rel > 130 * DEG ? 'rear' : 'side';
  }
  const pens = (t, o, part, face) => api.expect(t.spec, o.spec, part, face).kind !== 'bounce';
  const canPen = (t, o, face) => pens(t, o, 'hull', face) || pens(t, o, 'turret', face);

  // 1・2・5 標的の選び方: 戻り値を距離の点数にかける（小さいほど狙う）
  function pref(t, o, B) {
    let k = 1;
    if (has(t, 'avoid') && !canPen(t, o, faceTo(o, t))) k *= canPen(t, o, 'side') ? 1.5 : 3;   // 今の向きで抜けない相手は後回し
    if (!has(t, 'team')) return k;
    k *= 0.6 + 0.4 * Math.max(0, o.hp) / o.spec.hp;                               // 傷ついた相手を先に
    let mates = 0;
    for (const f of B.tanks) if (f !== t && !f.dead && f.team === t.team && f.ai && f.ai.target === o) mates++;
    return k / (1 + 0.35 * Math.min(3, mates));                                    // 味方の狙う相手を一緒に
  }

  // 2・4・5 行き先: 抜けない向きなら横へ回る。同じ相手を狙う味方とは左右に分かれる。装填中・傷ついたときは陰へ
  function goal(t, o, B, want) {
    const ai = t.ai, W = TK.world;
    const mates = B.tanks.filter(f => !f.dead && f.team === t.team && f.ai && f.ai.target === o);
    if (has(t, 'team') && mates.length > 1) ai.side = mates.indexOf(t) % 2 ? 1 : -1;               // 挟み撃ち
    if (has(t, 'avoid') && !canPen(t, o, faceTo(o, t)) && canPen(t, o, 'side')) {
      const a = o.heading + ai.side * 95 * DEG, d = Math.max(40, want * 0.8);
      ai.goal.set(o.pos.x + Math.sin(a) * d, 0, o.pos.z + Math.cos(a) * d);
    }
    ai.cover = null;
    // 陰が近いときだけ下がる（遠い陰へ走ると撃つ回数が減って弱くなる）。傷ついたときは少し遠くても下がる
    const hurt = t.hp < t.spec.hp * 0.35;
    if (has(t, 'hide') && (hurt || t.reload > 2.5 && t.reload < t.reloadMax - 0.5)) {
      const c = cover(t, o, W, hurt ? 60 : 14);
      if (c) { ai.goal.set(c.x, 0, c.z); ai.cover = c; }
    }
    ai.goal.x = Math.max(-W.WIDE + 8, Math.min(W.WIDE - 8, ai.goal.x)); ai.goal.z = Math.max(-W.HALF + 8, Math.min(W.HALF - 8, ai.goal.z));
  }
  // 近くの高い遮蔽物の、相手から見て裏側
  function cover(t, o, W, far) {
    let best = null, bd = far;
    for (const b of W.obstacles) {
      if (b.low || b.h < t.spec.H * 0.7) continue;
      const d = Math.hypot(b.x - t.pos.x, b.z - t.pos.z);
      if (d > bd) continue;
      const ax = b.x - o.pos.x, az = b.z - o.pos.z, al = Math.hypot(ax, az) || 1, r = Math.max(b.hx, b.hz) + t.radius + 3;
      const x = b.x + ax / al * r, z = b.z + az / al * r;
      if (W.blocked(x, z, t.radius * 0.8)) continue;
      bd = d; best = { x, z };
    }
    return best;
  }

  // 1 狙う所: 見えている面で、抜ける方（車体か砲塔）
  function aim(t, o, p) {
    if (!has(t, 'weak')) return;
    const face = faceTo(o, t), hull = pens(t, o, 'hull', face), tur = pens(t, o, 'turret', face);
    if (tur && !hull) p.y = o.pos.y + o.p.deck + o.p.th * 0.5;
    else if (hull) p.y = o.pos.y + o.p.deck * 0.55;
  }
  // 3 止まって向き合うときの車体の向き（正面から少し傾ける）。陰に隠れている間はそのまま
  const angle = t => t.ai.cover || !has(t, 'angle') ? 0 : t.ai.side * ANGLE;

  // 8人戦（陣取り・ビーコン・司令部・デスマッチ）だけで効く1両ごとの改良。ADOPT は採用した案。敵はゲージ300から（低いゲージの敵は強くしない）
  //  比べるとき（ai-loop/ab.py）は TK.unitAB = { test: 案, side: 入れる陣営 } で、試す1つだけ陣営ごとに切り替える
  //  試した案（2026-12-29: counter・scatter）はどれも採用の判定が出なかった。中身は ai-loop/results/log.md
  //  下は車両の特徴ごとの動きと深追いしない判断（enemy/roles.js・tactics.js。2026-12-31 に測定なしで入れた）。scoot は自走砲が撃ったら場所を変える（熟練から）
  const ADOPT = new Set(['front', 'retake']);      // retake（front の例外。陣取りで取りに行く地点の行き先は下げたまま）は不具合の修正（発動は1試合に約2回で、勝敗への影響は測れない）。front（戦車が味方の自走砲より後ろへ下がらない、enemy/roles.js）は陣営を入れ替えた64組で43勝19敗2分、採用（2026-12-31）。車両ごとの動き（light・rapid・casemate・heavy・angle・scoot・nochase）は、陣営を入れ替えた比較で勝ち越せず不採用（2026-12-31）。中身は roles.js に残る
  function unit(t, B, key) {
    const M = B.mission;
    if (!M || TK.roleOff && TK.roleOff.includes(key) || !TK.front || !TK.front.duel(M.kind) || t.team === 1 && (M.g || 0) < 300) return false;
    const ab = TK.unitAB;
    return ab && ab.test === key ? t.team === ab.side : ADOPT.has(key);
  }

  return { unit, ADOPT, init, foesSmart, pref, goal, aim, angle, START, UNLOCK, SKILLS, has, faceTo, canPen, cover };
})();
