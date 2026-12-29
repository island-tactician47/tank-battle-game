// 戦車戦 - 自走砲とロケット砲の元の数値。性能の式は js/tanks.js
//  どれも一般に知られる値の目安で、一次資料とは照合していない（推定）
window.TK = window.TK || {};
TK.ARTY_DATA = {
  // 自走砲: 持続射撃の発射速度（発/分）。最大の速さではなく、撃ち続けるときの値
  //  二次資料で見た値: karl（10分に1発）・m110・m107（2分に1発）・2s7（60分に40発）・2s4（1分に1発）。m55・gpf194 とほかは推定
  rof: {
    karl: 0.1,                                                                  // 60cm臼砲: 1時間に6発ほど
    gpf194: 0.5, m110: 0.5, m55: 0.5, m107: 0.5, s2s7: 0.67, s2s4: 1,            // 175〜240mm: 重い弾を人手と装填機で込める
    m12: 1, m40: 1, m44: 1, m109: 1, m109g: 1, m109a6: 1, f3: 1,                // 155mm: 米仏の手引きの持続値
    hummel: 2, horo: 2, isu152: 2, t75: 2, s2s3: 2, s2s5: 2, type83: 2, k9: 2, as90: 2, auf1: 2, krab: 2, palmaria: 2, s2s1: 2,
    bishop: 3, pzh2000: 3, caesar: 3, archer_se: 3, type19: 3, s2s19: 3, t99: 3, dana: 3, plz05: 3, m52: 3, m108: 3,
    wespe: 4, m7: 4, type74sph: 4, nona: 4, plz07: 4, koalitsiya: 4,             // 105〜120mm と自動装填の新型
    sexton: 5, m8hmc: 5, bkan: 5, abbot: 6
  },
  // 威力と爆風を式から外す車両。reload: 装填の秒数を直接決める（カールは実物どおりだと長すぎるのでゲーム向けに短く）
  except: { karl: { dmg: 120, r: 12, reload: 60 }, s2s4: { dmg: 90, r: 10 }, s2b1: { dmg: 135, r: 13, reload: 55 }, s2a3: { dmg: 125, r: 12, reload: 55 } },
  // ロケット砲: [管の数, 弾頭の重さ(kg), 再装填(分)]
  rocket: {
    bm8_24: [24, 5.4, 4], bm13: [16, 21.3, 8], bm31: [12, 52, 10], panzerwerfer: [10, 18, 3], calliope: [60, 6.5, 10],
    bm14: [16, 19, 4], bm21: [40, 18.4, 10], bm24: [12, 47, 4], lars: [36, 17, 15], rm70: [40, 18.4, 2], type75mlrs: [30, 15, 10],
    phl81: [40, 18.4, 8], astros: [32, 18, 5], uragan: [16, 100, 20], smerch: [12, 243, 20],
    m270: [12, 154, 4], himars: [6, 154, 3], tornado: [6, 243, 10], tornado_g: [40, 18.4, 7], tos1a: [24, 90, 20],
    k239: [40, 18, 7], phl03: [12, 280, 20], phl16: [8, 200, 12]
  }
};

// 人が操作する自走砲・ロケット砲の威力（2026-12-28 。敵と仲間の AI の砲は変えない。8対8の4モードだけは AI の砲も同じ法則にして、全部を半分にする: enemy/foes.js）
//  爆風の半径は炸薬量（TNT 換算 kg）の3乗根に比例する（ホプキンソン・クランツの相似則）。直撃の威力は3分の2乗（ゲームとしての当てはめ）。
//  炸薬量は、砲は口径の3乗（155mm で 6.6kg。現代の155mmは高性能の弾で 9.2kg）、ロケットは弾頭の重さの35%とした目安
TK.ARTY_HIST = {
  tnt: { karl: 280, s2s4: 32, tos1a: 90, s2b1: 100, s2a3: 70 },          // 目安の式から外すもの（TOS-1A はサーモバリック弾で、爆風が同じ重さの炸薬より強い）
  direct: 3,                                         // 中心からこの距離(m)までは直撃
  // 性能を作るときに呼ぶ（js/tanks.js）
  set(t) {
    const rk = TK.ARTY_DATA.rocket[t.id], w = this.tnt[t.id] || (rk ? 0.35 * rk[1] : 6.6 * Math.pow(t.cal / 155, 3) * (t.era === 'modern' && t.cal >= 150 && t.cal <= 155 ? 1.4 : 1));
    Object.assign(t.arty, { d0: t.arty.dmg, hd: Math.round(60 * Math.pow(w, 2 / 3)), hr: Math.round(Math.max(4, 3.8 * Math.cbrt(w)) * 10) / 10 });
  },
  // 改造で威力を上げた分は同じ割合で掛かる
  dmg: a => Math.round(a.hd * a.dmg / a.d0),
  // 距離 d、爆風の半径 r、受ける側の重さ ton。直撃は全部、外れた弾は急に弱まり、重い装甲ほど効かない
  at(dmg, d, r, ton) { return d <= this.direct ? dmg : dmg * Math.pow(1 - (d - this.direct) / (r - this.direct), 2) * Math.max(0.5, Math.min(1.5, 40 / ton)); }
};
