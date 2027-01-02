// 戦車戦 - 直射の大口径榴弾: 当たった所で炸裂して爆風が出る車両の表（半径も威力もゲームの値）
//  対象は直射で口径105mm以上、主な弾が榴弾の車両。曲射（自走砲・ロケット砲）は前からの爆風のままで、ここには入れない
window.TK = window.TK || {};
TK.HE = {
  friendly: true,       // 自分と味方も爆風に巻き込む。false にすると敵だけ
  // id: { r: 爆風の半径(m), k: 爆風の中心の威力（主砲の1発の威力に対する割合） }
  table: {
    m728: { r: 6, k: 0.5 }, m60a2: { r: 4, k: 0.4 },                                                                  // 165mm 破砕砲
    sturmtiger: { r: 8, k: 0.6 },                                                            // 380mm
    brummbar: { r: 4, k: 0.4 }, grille: { r: 4, k: 0.4 }, su152: { r: 4, k: 0.4 }, kv2: { r: 4, k: 0.4 }, m551: { r: 4, k: 0.4 }, t30: { r: 4, k: 0.4 },   // 150mm級
    su122: { r: 3, k: 0.35 }, semo105: { r: 2.5, k: 0.35 }, zrinyi: { r: 2.5, k: 0.35 },     // 105〜122mm
    musashi: { r: 21, k: 0.084 }, musashi_e: { r: 8, k: 0.5 },                                  // 超重戦車の46cm（自分のは直撃が史実換算の1860。爆風は味方が即死しない約160）
    avre: { r: 6, k: 0.5 },                                                                  // 290mm 臼砲
    fort_x: { r: 7, k: 0.5 }, fort_x_c: { r: 7, k: 0.5 }, fort_x_m: { r: 7, k: 0.5 },         // 迎撃戦の要塞砲大
    m551_k: { r: 4, k: 0.4 },
    ratte_p: { r: 14, k: 0.5 }                                                                 // ラーテの 28cm 榴弾（自分が乗る車両だけ。抜けなくても 280 で、現代戦車は直撃で撃破）
  }
};

// ---- キャニスター弾（散弾）: 弾を飛ばさず、砲口から前の円すいにすぐ効く（combat.js の canister）。弾の切り替えの片方で、AI も近くの軽い相手に使う
//  実車にあった弾だけ: M5A1 の 37mm M2 キャニスター（鋼球 約120個）、M551 の 152mm M625 キャニスター（子弾 約1万個）。弾の数は資料の概数
//  range: 届く距離(m)、angle: 中心からの開き(度)、k: すぐ目の前の威力（主砲1発に対する割合。遠いほど弱い）、pen: 抜ける装甲(mm)。
//   距離・開き・威力・貫徹は全部ゲームの値（推定）。pen は戦車の車体の装甲は抜けず、装甲車・自走砲・対戦車砲の薄い板は抜ける厚さ
TK.HE.canister = {
  m3stuart: { range: 70, angle: 6, k: 1.6, pen: 17 },
  m551: { range: 100, angle: 8, k: 1.8, pen: 19 }
};
TK.HE.canister.m3stuart_k = TK.HE.canister.m3stuart;
TK.HE.canister.m551_k = TK.HE.canister.m551;

// ---- 普通の戦車の、徹甲弾と榴弾の切り替え（人が操作するときだけ。AI は使わない）
//  史実で片方しか撃てない車両には出さない: heOnly と上の表の車両は榴弾だけ、apOnly と機関砲は徹甲弾だけ
//  現代の戦車の実際の弾は多目的の対戦車榴弾だが、ゲームでは同じ「榴弾」として扱う
// ---- 核砲弾（2B1 オカと 2A3。人が操作するときだけ、1回の出撃に1発。対戦モードでは使えない）
//  r: この中の車両は敵味方も自分も撃破（ボスは耐久の boss の割合を削る）、min: これより近くへは撃てない
TK.NUKE = { ids: { s2b1: 1, s2a3: 1 }, r: 60, min: 150, boss: 0.3 };
TK.NUKE.text = '核砲弾を1出撃に1発撃てる（勲章の強化で2発。弾の切り替えボタンか Q キー。半径60mは味方も自分も撃破）';      // 説明の画面に出す
TK.HE.apOnly = { matilda2: 1, valentine: 1, railgun: 1, laser: 1, plasma: 1, drill: 1, gatling: 1, betelgeuse: 1 };        // 2ポンド砲（榴弾がほぼ配られなかった）と、架空の電磁砲・モードクリアの報酬の近未来戦車（js/special.js）
TK.HE.heOnly = { b1bis: 1, tsar: 1, ratte: 1, ratte_p: 1 };
// 切り替えの片方の呼び名: 主な弾が対戦車榴弾や成形炸薬弾の車両は「対戦車弾」
TK.HE.mainName = t => { const g = TK.SPECS && TK.SPECS[t.id] && TK.SPECS[t.id].gun, r = g && g.round || ''; return !/徹甲/.test(r) && /榴弾|成形炸薬/.test(r) ? '対戦車弾' : '徹甲弾'; };
TK.HE.canSwitch = t => {
  const s = t.spec;
  if (TK.HE.canister[t.id]) return true;
  return !s.arty && !s.atgm && !t.stash && !s.jet && !s.rapid && !s.fly && !s.boomer && !TK.HE.table[t.id] && !TK.HE.apOnly[t.id] && !TK.HE.heOnly[t.id] && s.cal >= 37 && s.cal <= 200;
};
// 切り替えた榴弾: 単体には徹甲弾、固まった相手には榴弾。貫徹は口径の3割（75mmで約22mm）、爆風の半径は3〜5m（75mmで約4m）。抜けない装甲への直撃は、徹甲弾が弾かれたときと同じ
TK.HE.load = spec => ({ he: { r: Math.max(3, Math.min(5, spec.cal / 18)), k: 0.5, pen: spec.cal * 0.3 }, alt: Object.assign({}, spec, { pen: spec.cal * 0.3 }) });
