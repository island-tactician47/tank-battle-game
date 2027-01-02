// 試合のリザルト: 参加者ごとの撃破・やられた数・キルレ・貢献度と、表彰
// 数えるのは戦いを動かしている側（1人プレイと部屋主）。combat.js の emit と step から呼ばれる。ゲストは決着の時に部屋主から受け取る（net/codec.js・session.js）
window.TK = window.TK || {};
TK.scoreboard = (function () {
  const FAR = 150;                 // 「狙撃手」は、この距離（m）より遠くで撃破したときだけ
  const st = t => t.sb || (t.sb = { deaths: 0, hits: 0, taken: 0, carry: 0, zone: 0, core: 0, far: 0 });
  const fighting = () => TK.combat.state === 'fight';
  // 出来事: 被弾（跳ねた弾も数える）・司令部へのダメージ・撃破（やられた数と撃破した距離）
  function note(name, a, b, c) {
    if (!fighting()) return;
    if (name === 'hit') {
      const t = a, from = b, r = c || {};
      if (!t || !from || from.team === t.team || r.own) return;
      if (r.core) { st(from).core += r.dmg || 0; return; }
      if (t.core !== undefined || t.hq) return;
      const s = st(t);
      if (!(from.spec && from.spec.sp === 'laser')) s.hits++;      // 光線は当て続けるので、発数には数えない
      s.taken += Math.min(r.dmg || 0, t.spec.hp) / t.spec.hp;
    } else if (name === 'kill') {
      const t = a, from = b;
      if (!t || t.core !== undefined) return;
      st(t).deaths++;
      if (from && from !== t && from.team !== t.team && from.pos && t.pos) { const s = st(from), d = Math.hypot(from.pos.x - t.pos.x, from.pos.z - t.pos.z); if (d > s.far) s.far = d; }
    }
  }
  // 毎ステップ: ビーコンを運んだ距離と、陣取りの地点の中にいた時間
  function tick(B, dt) {
    const M = B.mission;
    if (!M || B.state !== 'fight') return;
    if (M.kind === 'beacon' && TK.front && TK.front.carrier) {
      const c = TK.front.carrier();
      if (c && !c.dead) { const s = st(c); if (s.cx !== undefined && s.cby === M.beacon.by) s.carry += Math.min(5, Math.hypot(c.pos.x - s.cx, c.pos.z - s.cz)); s.cx = c.pos.x; s.cz = c.pos.z; s.cby = M.beacon.by; }
      for (const t of B.tanks) if (t !== c && t.sb && t.sb.cx !== undefined) t.sb.cx = undefined;      // 運ぶのをやめたら測り直す
    }
    if (M.kind === 'zone' && M.points) {
      for (const t of B.tanks) if (!t.dead && !t.hq && t.core === undefined && !t.spec.fly) for (const p of M.points) if (Math.hypot(t.pos.x - p.x, t.pos.z - p.z) < p.r) { st(t).zone += dt; break; }
    }
  }

  // 表に出す車両: 司令部・隠れている物・固定の砲台・爆薬車・トラックは出さない
  const who = t => t.core === undefined && !t.hq && !t.hidden && !t.spec.fixed && !t.spec.boomer && t.id !== 'truck' && !t.convoy;
  // ---- 通信: 部屋主が決着の時に送る数（ゲストの画面の表に使う）
  const r1 = v => Math.round(v * 10) / 10;
  const pack = B => B.tanks.filter(t => who(t) && (t.sb || t.kills || t.dealt || t.merit)).map(t => { const s = t.sb || st(t); return [t.nid, t.kills || 0, r1((t.dealt || 0) * 100) / 100, r1((t.merit || 0) * 100) / 100, s.deaths, s.hits, r1(s.taken * 100) / 100, Math.round(s.carry), Math.round(s.zone), Math.round(s.core), Math.round(s.far)]; });
  function unpack(rows, tankOf) {
    for (const r of rows || []) {
      const t = tankOf(r[0]); if (!t || !Array.isArray(r)) continue;
      const n = i => Number(r[i]) || 0;
      t.kills = n(1); t.dealt = n(2); t.merit = n(3);
      t.sb = { deaths: n(4), hits: n(5), taken: n(6), carry: n(7), zone: n(8), core: n(9), far: n(10) };
    }
  }

  // ---- 表と表彰
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  // 貢献度: 与ダメージ（敵1両を削り切って1）と功績値（占領・防衛・運搬・護衛・シールド割りなど。front.js）の合計 ×100
  const score = t => Math.round(((t.dealt || 0) + (t.merit || 0)) * 100);
  const kd = t => { const k = t.kills || 0, d = (t.sb || {}).deaths || 0; return d ? k / d : k; };
  // 仲間の呼び名（NATO フォネティックコード）。3番目までは仲間、その後は 8人戦の AI
  const CALL = ['アルファ', 'ブラボー', 'チャーリー', 'デルタ', 'エコー', 'フォックストロット', 'ゴルフ', 'ホテル', 'インディア', 'ジュリエット'];
  const call = i => CALL[i] || 'AI';
  function nameOf(t) {
    if (t.vsName) return t.vsName;
    if (t.isPlayer) return 'あなた';
    if (t.rival && TK.rivals) return TK.rivals.LIST[t.rival].name;      // ライバルは名前で（enemy/rivals.js）
    if (t.crew && TK.campaign && TK.campaign.state) {
      const c = (TK.campaign.state().crew || []).find(c => c.uid === t.crew);
      if (c) return c.name;
      if (/^fill\d/.test(t.crew)) return call(+t.crew.slice(4) + 3);
    }
    return '';
  }
  // 敵が多い戦い（防衛線・侵攻戦・波）・キャンペーン・迎撃戦・日替わり作戦は味方だけ。8対8・対戦・少人数の戦いは両方
  function sides(B) {
    const list = B.tanks.filter(who), me = B.player ? B.player.team : 0;
    const teams = [...new Set(list.map(t => t.team))];
    if (teams.length > 2) return [{ label: '参加者', rows: list }];             // バトルロイヤル
    const ally = list.filter(t => t.team === me), foe = list.filter(t => t.team !== me);
    const kind = B.mission && B.mission.kind, many = !!B.alliesOnly || kind === 'hold' || kind === 'assault' || !!(B.mission && B.mission.daily) || B.mode === 'solo' || foe.length > 16;
    return many ? [{ label: '味方', rows: ally, cls: 'good' }] : [{ label: '味方', rows: ally, cls: 'good' }, { label: '敵', rows: foe, cls: 'bad' }];
  }
  // 表彰。value が 0 のものは出さない。2両以上いる戦いだけ
  const AWARDS = [
    { key: 'mvp', title: 'MVP', note: '貢献度が一番', val: t => score(t), fmt: v => v + ' pt', icon: '★', mode: null },
    { key: 'kill', title: '撃破王', note: '一番多く撃破', val: t => t.kills || 0, fmt: v => v + '両', icon: '✠', mode: null },
    { key: 'eyes', title: '注目の的', note: '一番多く撃たれた', val: t => ((t.sb || {}).hits || 0) + ((t.sb || {}).taken || 0) / 1000, fmt: v => Math.floor(v) + '発 被弾', icon: '◎', mode: null },
    { key: 'carry', title: '運び屋', note: 'ビーコンを一番長く運んだ', val: t => (t.sb || {}).carry || 0, fmt: v => Math.round(v) + 'm', icon: '◆', mode: 'beacon' },
    { key: 'zone', title: '陣取り名人', note: '地点に一番長くいた', val: t => (t.sb || {}).zone || 0, fmt: v => Math.round(v) + '秒', icon: '⚑', mode: 'zone' },
    { key: 'core', title: '司令部崩し', note: '司令部とシールドを一番削った', val: t => (t.sb || {}).core || 0, fmt: v => Math.round(v), icon: '⚒', mode: 'core' },
    { key: 'far', title: '狙撃手', note: '一番遠くから撃破', val: t => (t.sb || {}).far || 0, fmt: v => Math.round(v) + 'm', icon: '⌖', mode: null, min: FAR },
    { key: 'dealt', title: '火力王', note: '与ダメージが一番', val: t => t.dealt || 0, fmt: v => v.toFixed(1) + '両分', icon: '✸', mode: null },
    { key: 'merit', title: '功労者', note: '占領・防衛・運搬などの働きが一番', val: t => t.merit || 0, fmt: v => Math.round(v * 100) + ' pt', icon: '✚', mode: null },
    { key: 'kd', title: 'キルレ王', note: '3両以上撃破してキルレが一番', val: t => (t.kills || 0) >= 3 ? kd(t) : 0, fmt: v => v.toFixed(2), icon: '♛', mode: null },
    // ここから下は、ほかの人と比べない（条件を満たせばもらえる）。over: この値以上
    { key: 'ace', title: 'エース', note: '5両以上撃破', solo: true, val: t => t.kills || 0, over: 5, under: 10, fmt: v => v + '両', icon: '✦', mode: null },
    { key: 'ace10', title: '撃墜王', note: '10両以上撃破', solo: true, val: t => t.kills || 0, over: 10, fmt: v => v + '両', icon: '✪', mode: null },
    { key: 'alive', title: '不死身', note: '一度もやられずに戦果を挙げた', solo: true, val: t => !((t.sb || {}).deaths) && ((t.kills || 0) > 0 || (t.dealt || 0) >= 0.5) ? 1 : 0, over: 1, fmt: () => '被撃破 0', icon: '♥', mode: null },
    { key: 'tough', title: '鉄壁', note: '戦車2両分を超える攻撃を受けた', solo: true, val: t => (t.sb || {}).taken || 0, over: 2, fmt: v => v.toFixed(1) + '両分', icon: '▣', mode: null },
    { key: 'assist', title: '援護の達人', note: 'とどめ以外で多く削った', solo: true, val: t => (t.dealt || 0) - (t.kills || 0), over: 1, fmt: v => v.toFixed(1) + '両分', icon: '✜', mode: null },
    { key: 'long', title: '神業の一撃', note: '300m以上の遠くから撃破', solo: true, val: t => (t.sb || {}).far || 0, over: 300, fmt: v => Math.round(v) + 'm', icon: '➶', mode: null },
    { key: 'never', title: '不屈の闘志', note: '5回やられても戦い続けた', solo: true, val: t => (t.sb || {}).deaths || 0, over: 5, fmt: v => v + '回', icon: '↻', mode: null }
  ];
  // 表に出すのは、自分が取った称号だけ
  function awards(B, list) {
    if (list.length < 2 || !B.player) return [];
    const kind = B.mission && B.mission.kind, out = [];
    for (const a of AWARDS) {
      if (a.mode && a.mode !== kind) continue;
      if (a.solo) { const v = a.val(B.player); if (v >= a.over && !(v >= a.under)) out.push({ a, t: B.player, v }); continue; }
      let best = null, top = 0;
      for (const t of list) { const v = a.val(t); if (v > (a.min || 0) && (!best || v > top || v === top && score(t) > score(best))) { best = t; top = v; } }
      if (best === B.player) out.push({ a, t: best, v: top });
    }
    return out;
  }
  const label = t => { const n = nameOf(t); return (n ? '<b>' + esc(n) + '</b> ' : '') + '<small>' + esc(t.spec.name) + '</small>'; };
  // 表の中は、敵味方で高さがそろうように必ず2行（呼び名と車両名）
  const cell = t => '<b' + (t.rival ? ' class="rv"' : '') + '>' + esc(nameOf(t) || 'AI') + '</b><small>' + esc(t.spec.name) + '</small>';
  function html(B) {
    const S = sides(B), all = [].concat(...S.map(s => s.rows));
    if (!all.length) return '';
    const medal = awards(B, all).map((x, i) =>
      '<div class="award a-' + x.a.key + '" style="animation-delay:' + (0.25 + i * 0.18).toFixed(2) + 's"><i>' + x.a.icon + '</i><div><em>' + x.a.title + '</em><span>' + label(x.t) + '</span><small>' + x.a.note + '　' + esc(x.a.fmt(x.v)) + '</small></div></div>').join('');
    const best = Math.max(1, ...all.map(score));
    const table = s => {
      const rows = s.rows.slice().sort((a, b) => score(b) - score(a) || (b.kills || 0) - (a.kills || 0));
      return '<div class="sbSide"><h4 class="' + (s.cls || '') + '">' + s.label + '</h4><table class="sb"><tr><th>参加者</th><th>撃破</th><th>やられ</th><th>キルレ</th><th>貢献度</th></tr>' +
        rows.map(t => '<tr class="' + (t.isPlayer ? 'me' : '') + '"><td>' + cell(t) + '</td><td>' + (t.kills || 0) + '</td><td>' + ((t.sb || {}).deaths || 0) + '</td><td>' + kd(t).toFixed(2) + '</td><td class="pt"><span><i style="width:' + Math.round(Math.max(0, score(t)) / best * 100) + '%"></i></span>' + score(t) + '</td></tr>').join('') + '</table></div>';
    };
    return (medal ? '<div class="awards">' + medal + '</div>' : '') + '<div class="sbWrap">' + S.map(table).join('') + '</div>' +
      '<p class="sbNote">キルレ＝撃破÷やられた数（やられていなければ撃破数）　貢献度＝与ダメージ（敵1両を削り切って100）＋占領・防衛・運搬などの働き</p>';
  }
  return { call, nameOf, note, tick, pack, unpack, html, score, kd, awards, sides, AWARDS };
})();
