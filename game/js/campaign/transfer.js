// 戦車戦 - 引き継ぎコード: キャンペーンと史実モードの進み具合を文字にして、別の端末へ写す（画面には触らない）
//  形: TK4.<進み具合を短くした JSON を圧縮して漢字で書いたもの>.<チェックサム>（TK3 は base64url の前の形で、読み込める）。仲間の名前は入れず c1〜c3 の番号で持つ
//  TK1・TK2 は圧縮していない古い形（読み込める）。圧縮できないブラウザは TK2 で書き出す
window.TK = window.TK || {};

TK.transfer = (function () {
  const HEAD = 'TK2', OLD = 'TK1';      // TK2 は迎撃戦（勲章・ゲージ・改造）を足した形。TK1 も読める
  const sum = s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0; return h.toString(16).padStart(8, '0'); };

  function encode() {
    TK.siege.settle();                                       // 途中で抜けた分を数えてから写す
    const c = TK.campaign.state(), rec = TK.history.state().rec, at = uid => c.garage.findIndex(g => g.uid === uid);
    const d = {
      m: c.money, p: c.merit, c: c.cleared, g: c.garage.map(g => g.id), me: at(c.player),
      w: c.crew.map(x => [+x.uid.slice(1), x.xp, x.tank ? at(x.tank) : -1, x.kills, x.battles, x.xp2 || 0, x.ov || 0]),
      s: [c.stats.battles, c.stats.wins, c.stats.kills],
      mm: c.garage.map((g, i) => g.md ? i : -1).filter(i => i >= 0),      // 勲章で交換した車両の番号
      ex: c.extra ? [0, 1, 2, 3].map(i => at(c.extra[i])) : [], fw: c.frontWon || {}, nb: c.novaBeaten ? 1 : 0, md: c.medals, cm: c.camos || [], gc: c.garage.map((g, i) => g.camo ? [i, g.camo] : null).filter(Boolean), ga: c.gauge, sw: c.siegeWon, fr: c.fronts || {}, fs: c.streak || {}, fx: c.fillXp || 0, cw: c.coopWins || 0, fo: c.fillOv || 0, ft: c.fillTurn || 0, vt: c.garage.map((g, i) => g.vet || g.vetN ? [i, g.vetN || 0].concat(Object.keys(TK.siege.UPGRADES).map(k => (g.vet && g.vet[k]) * 2 || 0)) : null).filter(Boolean), n42: 1, n44: 1, mo: c.garage.map((g, i) => [i].concat(Object.keys(TK.siege.UPGRADES).map(k => (g.mod && g.mod[k]) || 0))).filter(x => x.slice(1).some(v => v)),
      h: TK.HISTORY.filter(b => rec[b.id]).map(b => [b.id, rec[b.id].tries, rec[b.id].wins, rec[b.id].best]),
      // 史実モード: 選んだ自分の戦車（車庫の何番目か。無ければ -1）、勲章を受け取った面、全面クリアの車両を受け取ったか
      ht: at(TK.history.state().tank), hp: TK.HISTORY.filter(b => TK.history.state().paid[b.id]).map(b => b.id), hg: TK.history.state().gift ? 1 : 0, zk: TK.zukan.dump(), pf: TK.profile.dump(), ms: TK.mastery.dump(), rv: TK.rivals.dump()
    };
    const body = btoa(JSON.stringify(d)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    return HEAD + '.' + body + '.' + sum(body);
  }

  // コードを読んで、保存する形を組み立てる。書いてある値はそのまま使わず、範囲を確かめたものだけを入れる
  function decode(code) {
    const D = TK.CAMPAIGN, parts = String(code).replace(/\s+/g, '').split('.');
    if (!parts[0]) return { error: 'コードを入れてください' };
    if (/^TK\d+$/.test(parts[0]) && parts[0] !== HEAD && parts[0] !== OLD) return { error: '新しい版のコードです。ゲームを更新してください' };
    if ((parts[0] !== HEAD && parts[0] !== OLD) || parts.length !== 3 || sum(parts[1]) !== parts[2]) return { error: 'コードが途中で切れているか、違っています。全部を写したか確かめてください' };
    const bad = () => { throw new Error('bad'); };
    const int = (v, max = 1e9, min = 0) => Number.isInteger(v) && v >= min && v <= max ? v : bad();
    const list = (v, max) => Array.isArray(v) && v.length <= max ? v : bad();
    try {
      const d = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
      const garage = list(d.g, 999).map((id, i) => Object.prototype.hasOwnProperty.call(D.PRICE, id) || TK.siege.price(id) !== undefined || Object.prototype.hasOwnProperty.call(TK.byId, id) && (TK.byId[id].proto || TK.special.IDS.includes(id)) ? { uid: 'g' + (i + 1), id } : bad());
      const n = garage.length, me = int(d.me, n - 1), was = !d.n42 && d.c === 40 ? 39 : int(d.c, D.STAGES.length), cleared = !d.n44 && was >= 31 ? was + 1 : was, taken = new Set([me]);
      // 仲間はクリアした面の数で決まる
      const crew = D.CREW.map((m, k) => ({ uid: 'c' + (k + 1), name: m.name, xp: 0, tank: null, kills: 0, battles: 0, after: m.after })).filter(x => cleared >= x.after);
      for (const x of crew) delete x.after;
      for (const [no, xp, tank, kills, battles, xp2, ov] of list(d.w, D.CREW.length)) {
        const x = crew.find(x => x.uid === 'c' + no); if (!x) bad();
        x.xp = int(xp); x.kills = int(kills); x.battles = int(battles); if (xp2) x.xp2 = int(xp2); if (ov) x.ov = int(ov, 1e4);
        if (int(tank, n - 1, -1) >= 0) { if (taken.has(tank)) bad(); taken.add(tank); x.tank = garage[tank].uid; }
      }
      const [battles, wins, total] = list(d.s, 3);
      const campaign = { v: 2, money: int(d.m), merit: int(d.p), cleared, next: n + 1, garage, crew, n42: 1, n44: 1, player: garage[me].uid, stats: { battles: int(battles), wins: int(wins), kills: int(total) } };
      campaign.fronts = Object.fromEntries(['hold', 'assault', 'zone'].map(k => [k, int(d.fr && d.fr[k] || 0, k === 'zone' ? TK.siege.GAUGE_TOP : TK.siege.FRONT_MAX)])); campaign.novaBeaten = !!d.nb; campaign.fillXp = int(d.fx || 0, 1e8); campaign.coopWins = int(d.cw || 0, 1e6); campaign.streak = Object.fromEntries(['hold', 'assault', 'zone'].map(k => [k, Math.max(-99, Math.min(99, Math.trunc(Number(d.fs && d.fs[k]) || 0)))])); campaign.medals = int(d.md || 0); campaign.gauge = int(d.ga || 0, TK.siege.GAUGE.max); campaign.siegeOpen = false;
      if (d.ex && d.ex.length) campaign.extra = list(d.ex, 4).map(i => int(i, n - 1, -1) >= 0 ? garage[i].uid : null);
      campaign.frontWon = Object.fromEntries(['hold', 'assault', 'zone'].map(k => [k, int(d.fw && d.fw[k] || 0, k === 'zone' ? TK.siege.GAUGE_TOP : TK.siege.FRONT_MAX)]));
      campaign.siegeWon = int(d.sw === undefined ? Math.max(0, campaign.gauge - 12) : d.sw, TK.siege.GAUGE.max);
      for (const i of list(d.mm || [], 999)) garage[int(i, n - 1)].md = 1;
      const gone = x => /^rv_/.test(x) && !TK.camo.get(x);      // 今は無いライバルの迷彩は読み飛ばす
      campaign.camos = list(d.cm || [], 99).filter(x => !gone(x)).map(x => TK.camo.get(x) ? x : bad());
      for (const [i, x] of list(d.gc || [], 999)) if (!gone(x)) garage[int(i, n - 1)].camo = TK.camo.get(x) ? x : bad();
      for (const [i, ...lv] of list(d.mo || [], 999)) garage[int(i, n - 1)].mod = Object.fromEntries(Object.keys(TK.siege.UPGRADES).map((k, j) => [k, int(lv[j] || 0, TK.siege.LEVEL_LIMIT)]));
      campaign.fillOv = int(d.fo || 0, 1e4); campaign.fillTurn = int(d.ft || 0);
      for (const [i, turn, ...half] of list(d.vt || [], 999)) {      // 熟練の上乗せは、0.5 段を単位に整数で持つ
        const g = garage[int(i, n - 1)], vet = {};
        Object.keys(TK.siege.UPGRADES).forEach((k, j) => { const v = int(half[j] || 0, TK.siege.LEVEL_LIMIT); if (v) vet[k] = v / 2; });
        g.vetN = int(turn); if (Object.keys(vet).length) g.vet = vet;
      }
      if (TK.byId[garage[me].id] === undefined) bad();
      const rec = {};
      for (const [id, tries, won, best] of list(d.h, 99))
        if (TK.HISTORY.some(b => b.id === id)) rec[id] = { tries: int(tries), wins: int(won), best: int(best) };
      const ht = int(d.ht === undefined ? -1 : d.ht, n - 1, -1), paid = {};
      for (const id of list(d.hp || [], 99)) if (TK.HISTORY.some(b => b.id === id)) paid[id] = 1;
      const history = { rec, paid, gift: int(d.hg || 0, 1) };
      if (ht >= 0) history.tank = garage[ht].uid;
      // 今の版の図鑑に無い車両の行だけ読み飛ばす（コード全体は弾かない）
      const zukan = list(d.zk || [], 999).filter(x => Object.prototype.hasOwnProperty.call(TK.byId, x[0]) && TK.zukan.listed(x[0])).map(x => [x[0], int(x[1], 1), int(x[2])]);
      const mastery = list(d.ms || [], 999).filter(x => Object.prototype.hasOwnProperty.call(TK.byId, x[0])).map(x => [x[0], int(x[1], TK.mastery.STARS.length)]);
      const rivals = list(d.rv || [], 99).filter(x => Array.isArray(x) && Object.prototype.hasOwnProperty.call(TK.rivals.LIST, x[0]));      // 知らない相手は読み飛ばす
      return { campaign, history, zukan, mastery, rivals, profile: d.pf || null };
    } catch (e) { return { error: 'コードの中身が正しくありません' }; }
  }

  // ---- 画面で使う短い形（TK3）。中身は TK2 の JSON と同じで、deflate で圧縮しただけ。ブラウザの圧縮は非同期なので pack・unpack は Promise
  const PACKED = 'TK3', MAX_JSON = 1e6;
  const b64 = s => btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const unb64 = s => atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  async function through(text, stream) {      // text は1文字が1バイト
    const reader = new Blob([Uint8Array.from(text, c => c.charCodeAt(0))]).stream().pipeThrough(stream).getReader();
    let out = '';
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return out;
      for (const byte of value) out += String.fromCharCode(byte);
      if (out.length > MAX_JSON) { reader.cancel(); throw new Error('big'); }      // 作り物の小さなコードが巨大に膨らむのを止める
    }
  }
  // TK4: 同じ中身を、1文字に14ビット入る漢字（U+4E00 から16384字）で書く。base64 の TK3 より文字数が半分以下になる。
  //  先頭の3バイトは中身の長さ（余りのビットで増えた分を捨てる）
  const WIDE = 'TK4', BASE = 0x4e00;
  function widen(bytes) {      // bytes は1文字が1バイト
    const s = String.fromCharCode(bytes.length >> 16 & 255, bytes.length >> 8 & 255, bytes.length & 255) + bytes;
    let out = '', acc = 0, n = 0;
    for (let i = 0; i < s.length; i++) {
      acc = (acc << 8 | s.charCodeAt(i)) & 0x3fffff; n += 8;
      if (n >= 14) { n -= 14; out += String.fromCharCode(BASE + (acc >> n & 0x3fff)); }
    }
    return n ? out + String.fromCharCode(BASE + (acc << (14 - n) & 0x3fff)) : out;
  }
  function narrow(text) {
    let out = '', acc = 0, n = 0;
    for (let i = 0; i < text.length; i++) {
      const v = text.charCodeAt(i) - BASE;
      if (v < 0 || v > 0x3fff) throw new Error('char');
      acc = (acc << 14 | v) & 0x3fffff; n += 14;
      while (n >= 8) { n -= 8; out += String.fromCharCode(acc >> n & 255); }
    }
    const len = out.charCodeAt(0) << 16 | out.charCodeAt(1) << 8 | out.charCodeAt(2);
    if (!(len <= out.length - 3)) throw new Error('short');
    return out.slice(3, 3 + len);
  }
  async function pack() {
    const plain = encode();
    if (typeof CompressionStream !== 'function') return plain;
    try {
      const body = widen(await through(unb64(plain.split('.')[1]), new CompressionStream('deflate-raw')));
      return WIDE + '.' + body + '.' + sum(body);
    } catch (e) { return plain; }
  }
  async function unpack(code) {
    const parts = String(code).replace(/\s+/g, '').split('.');
    if (parts[0] !== PACKED && parts[0] !== WIDE) return decode(code);
    const broken = { error: 'コードが途中で切れているか、違っています。全部を写したか確かめてください' };
    if (parts.length !== 3 || sum(parts[1]) !== parts[2]) return broken;
    if (typeof DecompressionStream !== 'function') return { error: 'このブラウザは古くてコードを開けません。ブラウザを更新してください' };
    try {
      const body = b64(await through(parts[0] === WIDE ? narrow(parts[1]) : unb64(parts[1]), new DecompressionStream('deflate-raw')));
      return decode(HEAD + '.' + body + '.' + sum(body));
    } catch (e) { return broken; }
  }

  // 読み込んだ進み具合で置き換える。保存できたら true
  function apply(data) {
    TK.zukan.sync(); TK.zukan.merge(data.zukan || []);     // 図鑑は消さずに足し合わせる
    const a = TK.campaign.replace(data.campaign), b = TK.history.replace(data.history);
    TK.rivals.restore(data.rivals || []);       // ライバルの討伐記録（多い方を残す）
    TK.mastery.restore(data.mastery || []);      // 熟練の星（多い方を残す）
    TK.profile.restore(data.profile);           // 古いコードに戦歴が無ければ、この端末の戦歴を残す
    return a && b;
  }
  return { encode, decode, pack, unpack, apply };
})();
