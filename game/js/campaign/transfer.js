// 戦車戦 - 引き継ぎコード: キャンペーンと史実モードの進み具合を文字にして、別の端末へ写す（画面には触らない）
//  形: TK1.<進み具合を短くした JSON の base64url>.<チェックサム>。仲間の名前は入れず c1〜c3 の番号で持つ
window.TK = window.TK || {};

TK.transfer = (function () {
  const HEAD = 'TK1';
  const sum = s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0; return h.toString(16).padStart(8, '0'); };

  function encode() {
    const c = TK.campaign.state(), rec = TK.history.state().rec, at = uid => c.garage.findIndex(g => g.uid === uid);
    const d = {
      m: c.money, p: c.merit, c: c.cleared, g: c.garage.map(g => g.id), me: at(c.player),
      w: c.crew.map(x => [+x.uid.slice(1), x.xp, x.tank ? at(x.tank) : -1, x.kills, x.battles]),
      s: [c.stats.battles, c.stats.wins, c.stats.kills],
      h: TK.HISTORY.filter(b => rec[b.id]).map(b => [b.id, rec[b.id].tries, rec[b.id].wins, rec[b.id].best])
    };
    const body = btoa(JSON.stringify(d)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    return HEAD + '.' + body + '.' + sum(body);
  }

  // コードを読んで、保存する形を組み立てる。書いてある値はそのまま使わず、範囲を確かめたものだけを入れる
  function decode(code) {
    const D = TK.CAMPAIGN, parts = String(code).replace(/\s+/g, '').split('.');
    if (!parts[0]) return { error: 'コードを入れてください' };
    if (/^TK\d+$/.test(parts[0]) && parts[0] !== HEAD) return { error: '新しい版のコードです。ゲームを更新してください' };
    if (parts[0] !== HEAD || parts.length !== 3 || sum(parts[1]) !== parts[2]) return { error: 'コードが途中で切れているか、違っています。全部を写したか確かめてください' };
    const bad = () => { throw new Error('bad'); };
    const int = (v, max = 1e9, min = 0) => Number.isInteger(v) && v >= min && v <= max ? v : bad();
    const list = (v, max) => Array.isArray(v) && v.length <= max ? v : bad();
    try {
      const d = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
      const garage = list(d.g, 999).map((id, i) => Object.prototype.hasOwnProperty.call(D.PRICE, id) ? { uid: 'g' + (i + 1), id } : bad());
      const n = garage.length, me = int(d.me, n - 1), cleared = int(d.c, D.STAGES.length), taken = new Set([me]);
      // 仲間はクリアした面の数で決まる
      const crew = D.CREW.map((m, k) => ({ uid: 'c' + (k + 1), name: m.name, xp: 0, tank: null, kills: 0, battles: 0, after: m.after })).filter(x => cleared >= x.after);
      for (const x of crew) delete x.after;
      for (const [no, xp, tank, kills, battles] of list(d.w, D.CREW.length)) {
        const x = crew.find(x => x.uid === 'c' + no); if (!x) bad();
        x.xp = int(xp); x.kills = int(kills); x.battles = int(battles);
        if (int(tank, n - 1, -1) >= 0) { if (taken.has(tank)) bad(); taken.add(tank); x.tank = garage[tank].uid; }
      }
      const [battles, wins, total] = list(d.s, 3);
      const campaign = { v: 2, money: int(d.m), merit: int(d.p), cleared, next: n + 1, garage, crew, player: garage[me].uid, stats: { battles: int(battles), wins: int(wins), kills: int(total) } };
      const rec = {};
      for (const [id, tries, won, best] of list(d.h, 99))
        if (TK.HISTORY.some(b => b.id === id)) rec[id] = { tries: int(tries), wins: int(won), best: int(best) };
      return { campaign, history: { rec } };
    } catch (e) { return { error: 'コードの中身が正しくありません' }; }
  }

  // 読み込んだ進み具合で置き換える。保存できたら true
  function apply(data) {
    const a = TK.campaign.replace(data.campaign), b = TK.history.replace(data.history);
    return a && b;
  }
  return { encode, decode, apply };
})();
