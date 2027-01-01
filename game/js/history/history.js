// 戦車戦 - 史実モードの進み具合（勝った面・最短の時間・受け取った報酬）と、出撃の設定づくり
//  キャンペーンとは別の保存先。モードはキャンペーンの進みで開く。中の面は通し番号の順で、前の面に勝つと次が開く
//  出撃する4両（自分と仲間3）はキャンペーンの編成（改造も効く）。車両のない枠はその面の史実の車両
window.TK = window.TK || {};

TK.history = (function () {
  const KEY = 'tankBattle.history.v1';
  // 戦車兵の練度: aim=照準のぶれ（小さいほど正確）、reload=装填の時間の倍率、react=見つけてから撃つまで（秒）、smart=抜ける所を狙い車体を斜めにする（enemy/smart.js）
  //  戦い×勢力ごとの段階は battles.js の crewSkill。どちら側で遊んでも同じ
  const GRADES = {
    elite: { name: '精鋭', aim: 0.8, reload: 0.9, react: 0.5, smart: true },
    veteran: { name: '熟練', aim: 1.15, reload: 1.0, react: 0.8 },
    regular: { name: '並', aim: 1.6, reload: 1.2, react: 1.1 },
    green: { name: '新兵が多い', aim: 2.2, reload: 1.45, react: 1.5 }
  };
  // combat.js の腕前の形にする（aim と react は「普通」の値 err=1.25・react=0.9 に掛ける倍率）
  const skillOf = g => { const k = GRADES[g] || GRADES.regular; return { aim: k.aim / 1.25, reload: k.reload, react: k.react / 0.9, smart: !!k.smart }; };
  const GIFT2 = 'ratte_p';                     // 続編（負けた側の立場）を全部クリアすると車庫にもらえる車両（売れないので、車庫にあるかで見分ける）
  const GIFT = 'railgun';                       // 全部の面をクリアすると車庫にもらえる車両
  const medalsFor = i => 15 + 4 * i;            // 初めてクリアした面の勲章（迎撃戦と同じ勲章）。後ろの面ほど多い
  const againFor = i => Math.floor(medalsFor(i) / 2);   // 2回目からのクリアは、毎回この半分
  let st = null;
  function load() {
    try { st = JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { st = null; }
    if (!st || typeof st !== 'object' || !st.rec) st = { rec: {} };
    return normal(st);
  }
  // paid: 勲章を受け取った（か、勲章ができる前に勝っていた）面。記録を消しても残し、二重に配らない
  function normal(s) {
    s.paid = s.paid || {};
    for (const id in s.rec) if (s.rec[id] && s.rec[id].wins > 0) s.paid[id] = 1;
    return s;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); return true; } catch (e) { return false; /* 保存できなくても遊べる */ } }
  function replace(next) { st = normal(next); return save(); }       // 引き継ぎコードの読み込み
  const state = () => st || load();

  const main = () => TK.HISTORY.filter(x => !x.sequel);      // 全面クリアの数と報酬に入れる面（続編は入れない）
  const won = id => ((state().rec[id] || {}).wins || 0) > 0;
  // 開いている面: 1面目、前の面に勝った、またはその面に勝ったことがある
  const unlocked = i => !!TK.HISTORY[i] && (i === 0 || won(TK.HISTORY[i - 1].id) || won(TK.HISTORY[i].id));
  // 最初に選んでおく面: 開いていてまだ勝っていない最初の面（全部勝っていれば最後の面）
  const nextStage = () => { const i = TK.HISTORY.findIndex((h, k) => unlocked(k) && !won(h.id)); return i < 0 ? TK.HISTORY.length - 1 : i; };

  // 腕前は戦い×勢力の練度で、敵味方とも同じ条件
  // 戦いごとの時刻と天気（でたらめに割り振って固定。毎回同じ）。砂嵐や夜の場面がある地図・途中で日が暮れる橋の戦いは、地図のまま（晴れの指定）
  function skyOf(i) {
    const h = TK.HISTORY[i], map = TK.HMAPS[h.map], st = TK.STAGES[h.stage];
    if (h.stage === 'gulf' || h.mission === 'bridge' || map && (map.sight || (map.phases || []).some(p => p.night))) return 'clear';
    const list = ['clear', 'dusk', 'night'].concat(st.snowy || st.ground === 'sand' ? [] : ['rain']);      // 吹雪と砂嵐は視界が変わるので入れない
    let r = 20270101; for (let k = 0; k < i + 3; k++) r = r * 48271 % 2147483647;
    return list[r % list.length];
  }
  //  閉じている面は null。o.force は確認スクリプト用（閉じていても作り、自分の戦車はその面の史実の車両）。o.tank で車種を指定できる
  function battleOpt(i, o) {
    const h = TK.HISTORY[i];
    o = o || {};
    if (!h || (!o.force && !unlocked(i))) return null;
    // 編成はキャンペーンと共通（team_ui.js の slots）。車両のない枠は史実の車両。腕前はどの車両でもその面の史実の練度
    const line = o.force ? null : TK.teamUI.slots(i), g = line && !o.tank ? line[0].g : null;
    const tank = o.tank || (g ? g.id : h.player), sk = skillOf(h.crewSkill[0]);
    return {
      mode: 'team', stage: h.stage, difficulty: 'normal', tank, size: 1 + h.allies.length, mission: h.mission, map: h.map,
      
      roster: { playerMod: TK.siege.totalMod(g), playerCamo: g ? g.camo : undefined, allies: h.allies.map((id, k) => { const c = line && line[k + 1].g && TK.campaign.aiCanRide(line[k + 1].g.id) ? line[k + 1].g : null; return { id: c ? c.id : id, mod: TK.siege.totalMod(c), camo: c ? c.camo : undefined, crew: 'h' + k, level: 3, skill: sk }; }), foes: h.foes.slice() },
      weather: skyOf(i), mapSeed: 7001 + i,
      history: { battle: i, chip: !!h.sequel, skill: [sk, skillOf(h.crewSkill[1])] }, seed: Math.floor(Math.random() * 1e9) + 1
    };
  }
  // 戦いのあと: 記録を残して、報酬を配り、結果の表示に使う値を返す
  function finish(B, i, guest) {
    const h = TK.HISTORY[i], s = state(), win = B.state === 'win';
    const r = s.rec[h.id] || (s.rec[h.id] = { tries: 0, wins: 0, best: 0 });
    r.tries++;
    const sec = Math.round(B.time), first = win && !r.wins;
    const next = TK.HISTORY[i + 1], opened = first && !!next && !won(next.id);
    if (win) { r.wins++; if (!r.best || sec < r.best) r.best = sec; }
    let medals = 0, again = false, gift = false, ratte = false;
    if (win) {
      const c = TK.campaign.state();
      again = !!s.paid[h.id]; medals = again ? againFor(i) : medalsFor(i); c.medals += medals; s.paid[h.id] = 1;
      if (!s.gift && main().every(x => s.paid[x.id])) { c.garage.push({ uid: 'g' + c.next++, id: GIFT }); s.gift = 1; gift = true; }
      if (!c.garage.some(g => g.id === GIFT2) && TK.HISTORY.filter(x => x.sequel).every(x => s.paid[x.id])) { c.garage.push({ uid: 'g' + c.next++, id: GIFT2 }); ratte = true; }
      if (medals || gift || ratte) TK.campaign.save();
    }
    save();
    const mine = B.tanks.filter(t => t.team === 0 && t.crew);
    return { win, first, opened: opened ? i + 2 : 0, medals, again, gift, ratte, sec, best: r.best, kills: B.tanks.filter(t => t.team === 1 && t.dead).length + (B.cleared || 0), foes: h.foes.length,
      myKills: (mine.find(t => t.isPlayer) || {}).kills || 0, lost: mine.filter(t => t.dead).length, all: !h.sequel && main().every(x => won(x.id)) };
  }
  // 記録を消しても、選んだ戦車と受け取った報酬は残す
  function reset() { const s = state(); st = { rec: {}, tank: s.tank, paid: s.paid, gift: s.gift }; save(); }
  return { KEY, GRADES, GIFT, GIFT2, main, skillOf, medalsFor, againFor, load, save, replace, state, won, unlocked, nextStage, battleOpt, finish, reset };
})();
