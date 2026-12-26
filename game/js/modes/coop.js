// 戦車戦 - 協力モード（通信プレイ用）: 部屋主がいつもの画面（キャンペーン・迎撃戦・史実・サンドボックス）で出撃した戦いを、全員で遊ぶ
//  部屋主の隊（車庫・仲間）で出撃し、ゲストは仲間の席に座る（席が足りなければ足す）
//  勝ち負けはいつもと同じ。報酬と記録は、全員がそれぞれの端末で受け取る
window.TK = window.TK || {};
TK.modes = TK.modes || {};

TK.modes.coop = (function () {
  const TITLES = { campaign: '協力 キャンペーン', siege: '協力 迎撃戦', history: '協力 史実モード', sandbox: '協力 サンドボックス' };
  // まだ写しで送れない仕掛け（ドーラ・陸上大和）がある面は遊べない
  function unsupported(base) {
    return base.mission === 'dora' || base.mission === 'yamato' ? 'この面はまだ通信プレイに対応していません（巨大な敵の動きを送れないため）' : null;
  }
  // いつもの出撃の設定に、人の座る席を足して、全員に配る設定にする。遊べないときは理由（文字列）
  function wrap(base, players, fill) {
    const why = unsupported(base);
    if (why) return why;
    const from = base.campaign ? 'campaign' : base.siege ? 'siege' : base.history ? 'history' : 'sandbox';
    const opt = Object.assign({}, base), humans = [{ peer: players[0].peer, name: players[0].name, crew: 'player', seat: from === 'sandbox' ? 0 : null }];
    const guests = players.slice(1);
    guests.forEach((p, i) => humans.push({ peer: p.peer, name: p.name, crew: 'net:' + p.peer, seat: from === 'sandbox' ? i + 1 : null }));
    if (from === 'sandbox') {             // 顔ぶれは車両の一覧: ゲストは味方の先頭に並ぶ
      opt.allies = guests.map(p => p.tank).concat(fill ? base.allies || [] : []);
    } else {
      const allies = fill ? base.roster.allies.slice() : [];
      guests.forEach((p, i) => {
        const seat = { id: p.tank, mod: null, crew: 'net:' + p.peer, level: 1, skill: TK.CAMPAIGN.skill(1) };
        if (i < allies.length) allies[i] = seat; else allies.push(seat);
      });
      opt.roster = Object.assign({}, base.roster, { allies });
      opt.size = 1 + allies.length;
    }
    if (!opt.seed) opt.seed = Math.floor(Math.random() * 1e9) + 1;      // 地形と配置を全員同じにする
    opt.coop = { humans };
    opt.net = { title: TITLES[from], from, reward: from !== 'sandbox' };  // サンドボックスは報酬なし
    return opt;
  }
  // B.start の直後に全員の端末で呼ぶ: 人の座る戦車を決め、ゲストの端末では自分の戦車を「自分」にする
  function after(B, opt) {
    const me = opt.net.me, host = opt.net.role === 'host';
    for (const h of opt.coop.humans) {
      const t = h.seat != null ? B.tanks.filter(o => o.team === 0)[h.seat] : B.tanks.find(o => o.team === 0 && o.crew === h.crew);
      if (!t) continue;
      t.human = true; t.owner = h.peer; t.vsName = h.name;
      t.skill = null; t.smart = false; t.reloadMax = t.spec.reload; t.reload = 1;      // 人の操作する戦車に AI の練度はかけない（全員同じ条件）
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
  return { TITLES, wrap, after, unsupported };
})();
