// 戦車戦 - 協力モード（通信プレイ用）: 部屋主がいつもの画面（キャンペーン・迎撃戦・史実・サンドボックス）で出撃した戦いを、全員で遊ぶ
//  部屋主の隊（車庫・仲間）で出撃し、ゲストは仲間の席に座る（席が足りなければ足す）
//  勝ち負けはいつもと同じ。報酬と記録は、全員がそれぞれの端末で受け取る
window.TK = window.TK || {};
TK.modes = TK.modes || {};

TK.modes.coop = (function () {
  const LIVES = 2;                     // 残機（全員で共有）。2回までは復活し、3回目で失敗
  const TITLES = { campaign: '協力 キャンペーン', siege: '協力 迎撃戦', history: '協力 史実モード', sandbox: '協力 サンドボックス' };
  // いつもの出撃の設定に、人の座る席を足して、全員に配る設定にする。遊べないときは理由（文字列）
  function wrap(base, players, fill) {
    const from = base.campaign ? 'campaign' : base.siege ? 'siege' : base.history ? 'history' : 'sandbox';
    // サンドボックスは車庫を使わないので、迷彩だけここで運ぶ（ほかは出撃の顔ぶれに入っている）
    const opt = Object.assign({}, base), humans = [{ peer: players[0].peer, name: players[0].name, crew: 'player', seat: from === 'sandbox' ? 0 : null, camo: from === 'sandbox' ? players[0].camo : null }];
    const guests = players.slice(1);
    const front = base.siege && base.siege.front;      // 防衛線・侵攻戦: 部屋主の仲間は残し、ゲストとゲストの仲間を足す
    guests.forEach((p, i) => humans.push({ peer: p.peer, name: p.name, crew: 'net:' + p.peer, seat: from === 'sandbox' ? i + 1 : null, camo: from === 'sandbox' ? p.camo : null }));
    if (from === 'sandbox') {             // 顔ぶれは車両の一覧: ゲストは味方の先頭に並ぶ
      opt.allies = guests.map(p => p.tank).concat(fill ? base.allies || [] : []);
    } else {
      const allies = fill || front ? base.roster.allies.slice() : [];
      guests.forEach((p, i) => {
        // 史実モードには架空の現代化改修版を出さない（その面の史実の車両に置き換える）
        const kai = from === 'history' && TK.byId[p.tank] && TK.byId[p.tank].kai;
        const pure = base.front && base.front.pure;      // 勲章強化なし: ゲストの改造も使わない
        const seat = { id: kai ? TK.HISTORY[base.history.battle].player : p.tank, mod: kai || pure ? null : p.mod || null, camo: p.camo, crew: 'net:' + p.peer, level: 1, skill: TK.CAMPAIGN.skill(1) };
        if (!front && i < allies.length) allies[i] = seat; else allies.push(seat);
      });
      if (front) {      // 8両まで: 人の次は、部屋の順に全員のアルファ、足りなければブラボー、チャーリー。それでも足りなければ追加の AI
        const mine = base.roster.allies.filter(x => !x.fill), extra = base.roster.allies.filter(x => x.fill), seats = allies.slice(allies.length - guests.length);
        const crews = [];
        for (let k = 0; k < 3; k++) players.forEach((p, i) => {
          if (!i) { if (mine[k]) crews.push(mine[k]); return; }
          const g = p.ai && p.ai[k];
          if (g) crews.push({ id: g.id, mod: base.front && base.front.pure ? null : g.mod, camo: g.camo, crew: 'ai' + k + ':' + p.peer, level: g.level, skill: TK.CAMPAIGN.skill(g.level) });
        });
        allies.length = 0;
        allies.push(...seats.concat(crews, extra).slice(0, 7));
      }
      opt.roster = Object.assign({}, base.roster, { allies });
      opt.size = 1 + allies.length;
    }
    if (!opt.seed) opt.seed = Math.floor(Math.random() * 1e9) + 1;      // 地形と配置を全員同じにする
    opt.coop = { humans };
    opt.net = { title: front ? '協力 ' + TK.front.KINDS[front].name : TITLES[from], from, reward: from !== 'sandbox' };  // サンドボックスは報酬なし
    return opt;
  }
  // B.start の直後に全員の端末で呼ぶ: 人の座る戦車を決め、ゲストの端末では自分の戦車を「自分」にする
  function after(B, opt) {
    const me = opt.net.me, host = opt.net.role === 'host';
    B.lives = B.endless ? 0 : LIVES;
    for (const h of opt.coop.humans) {
      const t = h.seat != null ? B.tanks.filter(o => o.team === 0)[h.seat] : B.tanks.find(o => o.team === 0 && o.crew === h.crew);
      if (!t) continue;
      t.human = true; t.owner = h.peer; t.vsName = h.name;
      if (h.camo) t.camo = h.camo;
      t.home0 = { x: t.pos.x, z: t.pos.z, h: t.heading };      // 復活する場所
      t.skill = null; t.smart = false; t.reloadMax = t.spec.reload; t.reload = 1;      // 人の操作する戦車に AI の練度はかけない（全員同じ条件）
      if (h.peer === me) {
        if (!t.isPlayer) {                                      // ゲスト: 自分の戦車として描き直す
          for (const o of B.tanks) if (o.isPlayer) {           // それまで自分の扱いだった部屋主の戦車は、仲間に戻す（HPと名前を出す）
            if (B.on.remove) B.on.remove(o);
            o.isPlayer = false;
            if (B.on.spawn) B.on.spawn(o);
          }
          if (B.on.remove) B.on.remove(t);
          t.isPlayer = true; B.player = t;
          if (B.on.spawn) B.on.spawn(t);
        }
        t.ai = null; t.squad = false;
      } else if (host) { t.ai = null; t.squad = false; }        // ホスト: ゲストの戦車は届いた入力で動く
    }
    // 防衛線・侵攻戦・陣取り戦: AI の並びは、人の席に押されないよう詰め直す
    if (opt.siege && opt.siege.front) { let n = 0; for (const t of B.tanks) if (t.team === 0 && t.squad) t.slot = ++n; }
  }
  return { TITLES, wrap, after };
})();
