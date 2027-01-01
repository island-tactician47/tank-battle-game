// 戦車戦 - 通信で送る中身の形（入力・戦場の写し・出来事）
//  入力: [前後, 左右, 狙点x, 狙点y, 狙点z, 撃つ]。人の操作・AI・通信の向こうの人を同じ形で戦車の input へ流す
//  写し: ホストだけが戦いを計算し、各戦車の位置・向き・耐久などを決まった間隔で配る（ゲストは受け取って描くだけ）
//  出来事: 発砲・命中・撃破・増援などは、写しといっしょにまとめて送り、ゲストの画面で同じ演出を出す
window.TK = window.TK || {};
TK.net = TK.net || {};

TK.net.codec = (function () {
  const V3 = THREE.Vector3;
  const r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000;

  // ------------------------------------------------ 入力
  function readInput(inp) {
    const a = inp.aim;
    return [r2(inp.throttle), r2(inp.steer), r2(a.x), r2(a.y), r2(a.z), inp.fire ? 1 : 0, inp.he ? 1 : 0, inp.ride || 0];      // ride: 装甲列車に 1 乗る・2 降りる
  }
  // 撃つは「次に撃てるとき1回撃つ」にする（送る間隔より短い押下も取りこぼさない）
  function writeInput(inp, f) {
    inp.throttle = f[0]; inp.steer = f[1]; inp.aim.set(f[2], f[3], f[4]);
    if (f[5]) inp.fire = true;
    inp.he = f[6] === 1;
  }

  // ------------------------------------------------ 戦場の写し
  const ids = new WeakMap(); let nextId = 1;
  const idOf = o => { let i = ids.get(o); if (!i) { i = nextId++; ids.set(o, i); } return i; };
  function tankRow(t) {
    const p = t.pos, q = t.quat;
    return [t.nid, r2(p.x), r2(p.y), r2(p.z), r3(q.x), r3(q.y), r3(q.z), r3(q.w), r3(t.heading), r3(t.ty), r3(t.pitch), r2(t.v),
      Math.round(t.hp), (t.dead ? 1 : 0) | (t.turretOff ? 2 : 0) | (t.gone ? 4 : 0) | (t.hidden ? 8 : 0) | (t.cut === 'L' ? 16 : t.cut === 'R' ? 32 : 0) | (t.useMsl ? 64 : 0) | ((t.mslLeft || 0) << 7) | (t.burning ? 2048 : 0) | ((t.nukeLeft || 0) << 12) | (t.safeUntil > TK.combat.time ? 16384 : 0), r2(t.reload), r2(t.recoil), r2(t.trackL || 0), r2(t.trackR || 0), t.kills || 0, r2(t.off || 0), r3(t.yaw || 0)].concat(t.subs ? [[].concat(...t.subs.map(m => [r3(m.ty), r3(m.pitch || 0), r2(m.reload)])), r2(t.mainReload || 0)] : []).concat(t.spec.clip ? [t.clip] : []).concat(t.spec.sp || t.spec.charge ? [t.spv || 0] : []);      // 弾倉式は弾倉の残り（発数）を最後に足す。報酬の近未来戦車は武器の様子（js/special.js の hud）
  }
  // obs0 は戦いの始めの遮蔽物の一覧（ホストとゲストで同じ並び）。壊れたものの番号を送る
  function take(B, obs0, extra) {
    const st = { s: B.state, w: B.winner, r: B.reason || '', wave: B.wave, waves: B.waves, time: r2(B.time), alive: B.alive || null };
    if (B.mission) st.ms = TK.missions.status();
    if (B.lives != null) { st.lv = B.lives; st.dn = B.tanks.filter(t => t.down > 0).map(t => [t.nid, Math.ceil(t.down)]); }      // 残機と、復活までの秒数
    if (B.state !== 'fight') {      // 決着したら、ゲストが自分の報酬を計算するための数も送る（与ダメージ・迎撃戦の波）
      st.dl = B.tanks.filter(t => t.team === 0 && t.crew).map(t => [t.nid, r2(t.dealt || 0), r2(t.merit || 0)]);
      if (TK.scoreboard) st.sb = TK.scoreboard.pack(B);      // 結果の表（撃破・やられた数・貢献度・表彰の数）
      if (B.mission) st.mw = B.mission.wave;
    }
    const broken = [];
    obs0.forEach((o, i) => { if (o.broken) broken.push(i); });
    return Object.assign({
      tk: B.tanks.map(tankRow),
      sh: B.shells.map(s => [idOf(s), r2(s.pos.x), r2(s.pos.y), r2(s.pos.z), r2(s.vel.x), r2(s.vel.y), r2(s.vel.z), s.from ? s.from.nid : 0, s.guide ? 1 : s.rocket ? 2 : s.atgm ? 3 : s.train ? 4 : 0]),      // 3: 誘導の切れたミサイル（煙と音を続ける）。4: 装甲列車の砲弾
      ar: B.arty.map(a => [idOf(a), r2(a.x), r2(a.z), r3(a.t), a.dur, r2(a.sx), r2(a.sy), r2(a.sz), a.salvo ? idOf(a.salvo) : 0, a.r || 0, a.from && a.from.team ? 1 : 0, a.salvo ? [r2(a.salvo.x), r2(a.salvo.z), a.salvo.r] : 0]),
      am: B.versus ? TK.foes.aims(B).map(m => [m.t.nid, r2(m.x), r2(m.z), r2(m.r)]) : 0,
      br: broken, st
    }, extra);
  }

  // ------------------------------------------------ 出来事（戦車は番号、ベクトルは配列に直す）
  function enc(v, depth) {
    if (v == null || typeof v !== 'object') return typeof v === 'function' ? undefined : v;
    if (v.isVector3) return { $v: [r2(v.x), r2(v.y), r2(v.z)] };
    if (v.nid && v.spec) return { $t: v.nid };
    if (v.isObject3D || v.isMaterial || depth > 3) return undefined;
    if (Array.isArray(v)) return v.map(x => enc(x, depth + 1));
    const o = {};
    for (const k in v) { const e = enc(v[k], depth + 1); if (e !== undefined) o[k] = e; }
    return o;
  }
  function dec(v, tankOf) {
    if (v == null || typeof v !== 'object') return v;
    if (v.$v) return new V3(v.$v[0], v.$v[1], v.$v[2]);
    if (v.$t) return tankOf(v.$t) || { spec: { name: '?' }, pos: new V3(), team: 1 };
    if (Array.isArray(v)) return v.map(x => dec(x, tankOf));
    const o = {};
    for (const k in v) o[k] = dec(v[k], tankOf);
    return o;
  }
  // 新しく出てきた戦車（増援など）。ゲストは同じ番号で同じ戦車を作る
  const spawnRow = t => ({ nid: t.nid, id: t.id, team: t.rt != null ? t.rt : t.team, x: r2(t.pos.x), z: r2(t.pos.z), h: r3(t.heading), crew: t.crew || null, camo: t.camo || null, flag: t.flag || 0, leader: t.leader || 0, convoy: !!t.convoy, old: t.old || 0, rv: t.rival || 0, mx: t.convoy && t.team === 1 || t.escortBoss || t.scaled ? t.spec.hp : 0 });

  return { readInput, writeInput, take, enc: v => enc(v, 0), dec, spawnRow };
})();
