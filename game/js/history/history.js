// 戦車戦 - 史実モードの進み具合（勝った戦い・最短の時間）と、出撃の設定づくり
//  キャンペーンとは別の保存先。モードはキャンペーンの進みで開き、開けばどの戦いも選べる
window.TK = window.TK || {};

TK.history = (function () {
  const KEY = 'tankBattle.history.v1';
  let st = null;
  function load() {
    try { st = JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { st = null; }
    if (!st || typeof st !== 'object' || !st.rec) st = { rec: {} };
    return st;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); return true; } catch (e) { return false; /* 保存できなくても遊べる */ } }
  function replace(next) { st = next; return save(); }       // 引き継ぎコードの読み込み
  const state = () => st || load();

  // 仲間の腕前は キャンペーンの Lv3 相当。敵は「易しい」の腕前（数と車両の強さで史実の厳しさを出す）
  function battleOpt(i) {
    const h = TK.HISTORY[i], sk = TK.CAMPAIGN.skill(3);
    return {
      mode: 'team', stage: h.stage, difficulty: 'easy', tank: h.player, size: 1 + h.allies.length, mission: h.mission, map: h.map,
      roster: { allies: h.allies.map((id, k) => ({ id, crew: 'h' + k, level: 3, skill: sk })), foes: h.foes.slice() },
      history: { battle: i }, seed: Math.floor(Math.random() * 1e9) + 1
    };
  }
  // 戦いのあと: 記録を残して、結果の表示に使う値を返す
  function finish(B, i) {
    const h = TK.HISTORY[i], s = state(), win = B.state === 'win';
    const r = s.rec[h.id] || (s.rec[h.id] = { tries: 0, wins: 0, best: 0 });
    r.tries++;
    const sec = Math.round(B.time), first = win && !r.wins;
    if (win) { r.wins++; if (!r.best || sec < r.best) r.best = sec; }
    save();
    const mine = B.tanks.filter(t => t.team === 0 && t.crew);
    return { win, first, sec, best: r.best, kills: B.tanks.filter(t => t.team === 1 && t.dead).length, foes: h.foes.length,
      myKills: (mine.find(t => t.crew === 'player') || {}).kills || 0, lost: mine.filter(t => t.dead).length, all: TK.HISTORY.every(x => (s.rec[x.id] || {}).wins) };
  }
  function reset() { st = { rec: {} }; save(); }
  return { KEY, load, save, replace, state, battleOpt, finish, reset };
})();
