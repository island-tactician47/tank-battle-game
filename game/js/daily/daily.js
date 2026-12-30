// 日替わり作戦: 日付で戦場・時代・貸し出し車両が決まる協力戦。3波を耐える。波ごとに乗る車両が入れ替わる。
// 車両は改造なしの貸し出しで、車庫・勲章・経験値には触らない。段位だけを別の保存場所（tank.daily）に残す。
// 戦いそのものは迎撃戦（mission 'siege'）を使い、opt.siege.daily があるときに siege.js と missions.js がここへ渡す
window.TK = window.TK || {};
TK.daily = (() => {
  'use strict';
  const KEY = 'tank.daily', LOANERS = 5, ALLY_LEVEL = 8, MAX_RANK = 10;
  const STAGES = ['plain', 'town', 'desert', 'snow', 'forest'];
  const ERAS = { ww2: '第二次大戦', cold: '冷戦', modern: '現代' };
  const RANKS = ['訓練兵', '二等兵', '一等兵', '上等兵', '伍長', '軍曹', '曹長', '少尉', '中尉', '大尉', '少佐'];

  const two = n => String(n).padStart(2, '0');
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()); };
  // 文字列から決まる乱数（同じ日付なら、誰でも同じ並び）
  function seeded(text) {
    let s = 2166136261;
    for (const c of text) s = Math.imul(s ^ c.charCodeAt(0), 16777619) >>> 0;
    s = s % 2147483646 + 1;
    const rand = () => (s = s * 48271 % 2147483647) / 2147483647;
    rand(); rand(); rand();
    return rand;
  }
  const shuffle = (list, rand) => { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const fit = t => TK.campaign.aiCanRide(t.id) && !t.proto && !t.stock && !t.hist && !t.wip && !t.fixed && !t.unarmed && !t.fly && !t.arty && !t.boomer && !t.foe && t.id !== 'maus';

  // その日の戦場・時代・貸し出し車両（強さの近い車両を集める）と、敵の顔ぶれの元
  function plan(date) {
    const rand = seeded('day:' + date), pick = list => list[Math.floor(rand() * list.length)];
    const stage = pick(STAGES), era = pick(Object.keys(ERAS));
    const list = TK.TANKS.filter(t => t.era === era && fit(t)).sort((a, b) => TK.CAMPAIGN.power(a) - TK.CAMPAIGN.power(b));
    const width = Math.min(list.length, 10), lo = Math.floor(rand() * (list.length - width + 1));
    const loaners = shuffle(list.slice(lo, lo + width), rand).slice(0, LOANERS).map(t => t.id);
    const foes = list.slice(Math.max(0, lo - 3), lo + width).map(t => t.id);      // 敵は、貸し出しと同じか少し下の強さ
    return { date, stage, era, eraName: ERAS[era], loaners, foes };
  }
  // 波 w（0〜2）で、i 番目の席（0が自分）が乗る車両。3波の間、同じ人に同じ車両は回らない
  const vehicle = (loaners, w, i) => loaners[(i + w) % loaners.length];

  // 波の顔ぶれ: 段位で両数だけが増える。同じ日・同じ段位なら、いつも同じ
  function waves(p, rank) {
    const rand = seeded('wave:' + p.date + ':' + rank), pick = list => list[Math.floor(rand() * list.length)];
    const guns = TK.FOE_TANKS.filter(t => t.foe === 'spg' && t.era === p.era);
    const list = p.foes.map(id => TK.byId[id]), fast = list.slice().sort((a, b) => b.speed - a.speed).slice(0, Math.max(3, Math.ceil(list.length * 0.4)));
    return [0, 1, 2].map(w => {
      const n = 3 + w + Math.ceil(rank * 0.6);
      const kind = w === 0 ? 'tank' : w === 1 ? pick(['tank', 'charge']) : guns.length ? 'spg' : 'tank';
      const ids = [];
      if (kind === 'spg') ids.push(pick(guns).id);
      while (ids.length < n) ids.push(pick(kind === 'charge' ? fast : list).id);
      return { kind, name: { tank: '戦車の群れ', charge: '突撃', spg: '戦車と自走砲' }[kind], ids, guards: 0, trucks: 0, boss: null };
    });
  }

  // ---- 段位と記録（車庫の保存とは別。引き継ぎコードには入らない）
  function load() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* 壊れていれば最初から */ }
    return Object.assign({ rank: 0, open: false, best: null }, s);
  }
  const save = s => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* 保存できない環境では、その場限り */ } };
  // 途中で抜けた戦い（メニューへ・最初から・閉じた）は、次に開くときに負けとして数える
  function settle() {
    const s = load();
    if (!s.open) return false;
    s.open = false; s.rank = Math.max(0, s.rank - 1); save(s); return true;
  }

  // ---- 出撃
  function battleOpt() {
    settle();
    const p = plan(today()), rank = load().rank, S = TK.siege, w = waves(p, rank);
    return {
      mode: 'team', stage: p.stage, difficulty: 'easy', tank: vehicle(p.loaners, 0, 0), size: 4, mission: 'siege',
      seed: 1 + Math.floor(seeded('map:' + p.date)() * 1e9),
      siege: { gauge: rank * 40, fixed: true, daily: { date: p.date, rank, loaners: p.loaners } },
      waves: w, waveSec: S.WAVE_SEC, batch: S.TUNE.batch, every: S.TUNE.every, heal: 0, pool: p.loaners,
      roster: {
        playerMod: null, playerCamo: null,
        allies: [1, 2, 3].map(i => ({ id: vehicle(p.loaners, 0, i), crew: 'daily' + i, level: ALLY_LEVEL, skill: TK.CAMPAIGN.skill(ALLY_LEVEL) })),
        foes: [].concat(...w.map(x => x.ids))
      }
    };
  }
  const begin = () => { const s = load(); s.open = true; save(s); };

  // 次の波の前: 全員（やられた仲間も）が、次の車両に乗り換えて新品で出る
  function swap(B, info) {
    B.tanks.filter(t => t.team === 0).forEach((t, i) => B.reequip(t, vehicle(info.loaners, B.mission.wave - 1, i)));
  }

  function finish(B, info) {
    const s = load(), win = B.state === 'win', before = s.rank, wave = B.mission.wave;
    const kills = B.kills, mine = B.player && B.player.kills || 0;
    s.open = false;
    s.rank = Math.max(0, Math.min(MAX_RANK, before + (win ? 1 : -1)));
    // 自己ベストは日ごと: 勝ち・届いた波・自分の撃破の順に比べる
    const score = (win ? 10000 : 0) + wave * 1000 + mine, rec = { date: info.date, rank: before, win, wave, kills: mine, score };
    const fresh = !s.best || s.best.date !== info.date || score > s.best.score;
    if (fresh) s.best = rec;
    save(s);
    return { daily: true, date: info.date, win, wave, kills, mine, before, rank: s.rank, fresh };
  }

  return { plan, vehicle, waves, battleOpt, begin, finish, swap, settle, load, today, RANKS, LOANERS };
})();
