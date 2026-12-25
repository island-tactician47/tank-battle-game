// 戦車戦 - 協力モード（通信プレイ用）: 迎撃戦とキャンペーンを何人かで遊ぶ
//  ホストの隊（キャンペーンの車庫・仲間）で出撃し、ゲストは仲間の席に座る（席が足りなければ足す）
//  勝ち負けはいつもと同じ（隊長車＝ホストがやられたら撤退）。報酬と記録はホストの分だけ
window.TK = window.TK || {};
TK.modes = TK.modes || {};

TK.modes.coop = (function () {
  const KINDS = { 'coop-siege': '協力 迎撃戦', 'coop-campaign': '協力 キャンペーン' };
  // まだ写しで送れない仕掛け（巨大な敵・列車）がある面は選べない
  function unsupported(i) {
    const s = TK.CAMPAIGN.STAGES[i];
    if (!s) return 'その面はありません';
    if (s.mission === 'dora' || s.mission === 'yamato') return 'この面（' + s.name + '）は、まだ協力プレイに対応していません';
    if (s.foes.some(id => TK.byId[id] && (TK.byId[id].foe === 'train' || TK.byId[id].naval))) return 'この面（' + s.name + '）は、まだ協力プレイに対応していません';
    return null;
  }
  function check(setup) {
    if (setup.kind === 'coop-campaign') {
      if (!TK.campaign.unlocked(setup.cstage)) return 'その面はまだ開いていません';
      return unsupported(setup.cstage);
    }
    return null;
  }
  function build(setup, players) {
    const base = setup.kind === 'coop-siege' ? TK.siege.battleOpt() : TK.campaign.battleOpt(setup.cstage);
    const R = base.roster, allies = setup.fill ? R.allies.slice() : [];
    players.slice(1).forEach((p, i) => {
      const seat = { id: p.tank, mod: null, crew: 'net:' + p.peer, level: 1, skill: TK.CAMPAIGN.skill(1) };
      if (i < allies.length) allies[i] = seat; else allies.push(seat);
    });
    base.roster = Object.assign({}, R, { allies });
    base.size = 1 + allies.length;
    base.coop = { kind: setup.kind, humans: players.map(p => ({ peer: p.peer, name: p.name, crew: p === players[0] ? 'player' : 'net:' + p.peer })) };
    base.net = { title: KINDS[setup.kind], reward: true };      // 報酬はホストだけ（ゲストの端末では reward を外す）
    return base;
  }
  // B.start の直後に全員の端末で呼ぶ: 人の座る戦車を決め、ゲストの端末では自分の戦車を「自分」にする
  function after(B, opt) {
    const me = opt.net.me, host = opt.net.role === 'host';
    for (const h of opt.coop.humans) {
      const t = B.tanks.find(o => o.team === 0 && o.crew === h.crew);
      if (!t) continue;
      t.human = true; t.owner = h.peer; t.vsName = h.name;
      if (h.peer === me) {
        if (!t.isPlayer) {                                      // ゲスト: 自分の戦車として描き直す
          if (B.on.remove) B.on.remove(t);
          t.isPlayer = true; B.player = t;
          if (B.on.spawn) B.on.spawn(t);
        }
        t.ai = null; t.squad = false;
      } else if (host) { t.ai = null; t.squad = false; }        // ホスト: ゲストの戦車は届いた入力で動く
    }
  }
  return { KINDS, check, build, after, unsupported };
})();
