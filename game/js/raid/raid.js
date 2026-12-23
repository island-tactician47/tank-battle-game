// 戦車戦 - VS大和モード: ボスの動き・攻撃・部位の破壊と、このモードの味方AI
//  combat.js が mode 'raid' のときだけ呼ぶ。画面の部品には触らない（出来事は combat の on で知らせる）
window.TK = window.TK || {};

TK.raid = (function () {
  const V3 = THREE.Vector3, W = TK.world;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  let api = null, boss = null;
  const salvos = [], tracers = [];

  // ---- 艦の通り道: 沖を x 方向に往復する競技場形（手前の直線 z0、奥の直線 z0+2r、両端は半円）
  const PATH = { z0: 440, r: 60, x: 250 };
  function pathAt(s) {
    const L1 = PATH.x * 2, arc = Math.PI * PATH.r, total = 2 * L1 + 2 * arc;
    s = ((s % total) + total) % total;
    if (s < L1) return { x: -PATH.x + s, z: PATH.z0, h: 0 };
    s -= L1;
    if (s < arc) { const a = s / PATH.r; return { x: PATH.x + Math.sin(a) * PATH.r, z: PATH.z0 + PATH.r - Math.cos(a) * PATH.r, h: -a }; }
    s -= arc;
    if (s < L1) return { x: PATH.x - s, z: PATH.z0 + 2 * PATH.r, h: Math.PI };
    s -= L1;
    const a = s / PATH.r;
    return { x: -PATH.x - Math.sin(a) * PATH.r, z: PATH.z0 + PATH.r + Math.cos(a) * PATH.r, h: Math.PI - a };
  }

  // ---- 座標の変換。艦は 前方 +X・上 +Y・右舷 +Z。heading h は Y 軸まわりの回転（three.js と同じ向き）
  function toLocal(p, origin, h, out) {
    const dx = p.x - origin.x, dz = p.z - origin.z, c = Math.cos(h), s = Math.sin(h);
    return out.set(dx * c - dz * s, p.y - origin.y, dx * s + dz * c);
  }
  function toWorld(l, origin, h, out) {
    const c = Math.cos(h), s = Math.sin(h);
    return out.set(origin.x + l.x * c + l.z * s, origin.y + l.y, origin.z - l.x * s + l.z * c);
  }
  const _o = new V3();
  // 部位の箱が置かれている座標の原点と向き
  function frame(part) {
    if (part.kind !== 'main') return { o: boss.pos, h: boss.heading };
    const t = boss.spec.turrets[part.turret], tp = toWorld(_o.set(t.pos[0], t.pos[1], 0), boss.pos, boss.heading, new V3());
    return { o: tp, h: boss.heading + boss.turretYaw[part.turret] };
  }
  function partCenter(part) {
    const f = frame(part), b = part.box;
    return toWorld(new V3((b[0][0] + b[1][0]) / 2, (b[0][1] + b[1][1]) / 2, (b[0][2] + b[1][2]) / 2), f.o, f.h, new V3());
  }

  // ---- 始める
  function start(B, opt, helpers) {
    api = helpers;
    const spec = TK.BOSSES[opt.boss] || TK.BOSSES.yamato;
    const p = pathAt(0);
    boss = {
      spec, hp: spec.hp, hpMax: spec.hp, s: 0, pos: new V3(p.x, W.SEA, p.z), heading: p.h, vel: new V3(),
      parts: spec.parts.map(q => Object.assign({}, q, { hp: q.kind === 'hull' ? Infinity : Math.round(spec.hp * q.share), max: Math.round(spec.hp * q.share), dead: false })),
      turretYaw: spec.turrets.map(t => t.rot), mainT: 6, secT: spec.parts.filter(q => q.kind === 'sec').map((q, i) => 2 + i), aaT: 1,
      sunk: false, sinkT: 0, sink: 0,
      actor: { isPlayer: false, team: 1, spec: { name: spec.name, cal: 460 }, pos: new V3(p.x, 12, p.z), dead: false }
    };
    salvos.length = 0; tracers.length = 0;
    return boss;
  }

  // ---- 毎フレーム
  function update(dt, B) {
    if (!boss) return;
    // 動き
    const before = boss.pos.clone();
    if (!boss.sunk) boss.s += boss.spec.speed * dt;
    const p = pathAt(boss.s);
    boss.pos.set(p.x, W.SEA - boss.sink, p.z); boss.heading = p.h;
    boss.vel.copy(boss.pos).sub(before).divideScalar(Math.max(dt, 1e-4)); boss.vel.y = 0;
    boss.actor.pos.set(boss.pos.x, 12, boss.pos.z);
    for (let i = tracers.length - 1; i >= 0; i--) { tracers[i].life -= dt; if (tracers[i].life <= 0) tracers.splice(i, 1); }
    if (boss.sunk) {
      boss.sinkT += dt; boss.sink = Math.min(30, boss.sinkT * boss.sinkT * 0.6);
      for (const s of salvos) s.t -= dt;
      salvos.length = 0;
      return;
    }
    const live = B.tanks.filter(t => !t.dead);
    if (!live.length) return;
    const k = api.diff.dmg;
    const bridge = boss.parts.find(q => q.kind === 'bridge');
    const blind = bridge.dead ? 1.6 : 1;          // 艦橋が壊れると狙いが荒くなる

    // 主砲塔は狙っている戦車へ向く
    const aimAt = boss.mainTarget && !boss.mainTarget.dead ? boss.mainTarget : live[0];
    boss.spec.turrets.forEach((t, i) => {
      if (boss.parts.find(q => q.kind === 'main' && q.turret === i).dead) return;
      const tp = toWorld(_o.set(t.pos[0], t.pos[1], 0), boss.pos, boss.heading, new V3());
      const want = wrap(Math.atan2(-(aimAt.pos.z - tp.z), aimAt.pos.x - tp.x) - boss.heading);
      boss.turretYaw[i] += clamp(wrap(want - boss.turretYaw[i]), -0.12 * dt, 0.12 * dt);
    });

    // 主砲の斉射: 着弾地点に予告の円を出し、時間が来たら爆発
    boss.mainT -= dt;
    const mains = boss.parts.filter(q => q.kind === 'main' && !q.dead);
    if (boss.mainT <= 0 && mains.length) {
      const m = boss.spec.main;
      boss.mainT = m.every * (0.85 + api.rand() * 0.3);
      const target = api.rand() < 0.45 && B.player && !B.player.dead ? B.player : live[Math.floor(api.rand() * live.length)];
      boss.mainTarget = target;
      const lead = target.pos.clone().addScaledVector(new V3(Math.sin(target.heading), 0, Math.cos(target.heading)), target.v * m.warn * 0.5);
      const pts = [];
      for (const q of mains) for (let i = 0; i < m.perTurret; i++) {
        const a = api.rand() * Math.PI * 2, r = Math.sqrt(api.rand()) * m.spread * blind;
        const x = lead.x + Math.cos(a) * r, z = Math.min(lead.z + Math.sin(a) * r, W.shore(lead.x) + 30);
        pts.push({ x, z, y: Math.max(W.SEA, W.height(x, z)) });
      }
      salvos.push({ t: m.warn, warn: m.warn, r: m.radius, pts, dmg: m.dmg });
      api.emit('bossFire', 'main', mains.map(q => q.turret));
    }
    for (let i = salvos.length - 1; i >= 0; i--) {
      const s = salvos[i];
      s.t -= dt;
      if (s.t > 0) continue;
      salvos.splice(i, 1);
      for (const q of s.pts) {
        api.emit('impact', new V3(q.x, q.y, q.z), q.y <= W.SEA + 0.05 ? 'bigwater' : 'big');
        for (const t of B.tanks) {
          if (t.dead) continue;
          const d = Math.hypot(t.pos.x - q.x, t.pos.z - q.z);
          if (d > s.r * 1.8) continue;
          const f = d < s.r ? 1 - d / s.r * 0.65 : 0.25 * (1 - (d - s.r) / (s.r * 0.8));   // 円の中は大きく、外の縁は爆風だけ
          api.hurt(t, Math.round(t.spec.hp * s.dmg * f * k), 'main');
        }
      }
    }

    // 副砲と機銃: 近いほど速く、当たりやすい
    const near = t => clamp((520 - Math.hypot(t.pos.x - boss.pos.x, t.pos.z - boss.pos.z)) / 170, 0, 1);
    boss.parts.filter(q => q.kind === 'sec').forEach((q, i) => {
      if (q.dead) return;
      boss.secT[i] -= dt;
      if (boss.secT[i] > 0) return;
      const ranked = live.map(t => ({ t, f: near(t) })).sort((a, b) => b.f - a.f);
      const tgt = ranked[0], f = tgt.f;
      boss.secT[i] = boss.spec.sec.every / (0.45 + 0.55 * f) * (0.8 + api.rand() * 0.4);
      const from = toWorld(_o.set(q.gun[0], q.gun[1], q.gun[2]), boss.pos, boss.heading, new V3());
      shoot(from, tgt.t, (0.15 + 0.6 * f) / blind, boss.spec.sec.dmg * k, 'sec');
    });
    boss.aaT -= dt;
    const close = live.filter(t => near(t) > 0.55);
    if (boss.aaT <= 0 && close.length) {
      const t = close[Math.floor(api.rand() * close.length)], f = near(t);
      boss.aaT = boss.spec.aa.every / f * (0.7 + api.rand() * 0.6);
      const from = toWorld(_o.set((api.rand() - 0.5) * 160, 10 + api.rand() * 8, (api.rand() - 0.5) * 30), boss.pos, boss.heading, new V3());
      shoot(from, t, 0.25 + 0.4 * f, boss.spec.aa.dmg * k, 'aa');
    }
  }
  function shoot(from, t, chance, dmg, kind) {
    const hit = api.rand() < chance;
    const to = t.pos.clone(); to.y += t.p.deck * 0.8;
    if (!hit) { to.x += (api.rand() - 0.5) * 24; to.z += (api.rand() - 0.5) * 24; to.y = Math.max(W.SEA, W.height(to.x, to.z)); }
    tracers.push({ from, to, life: kind === 'aa' ? 0.25 : 0.45, kind });
    api.emit('impact', to, hit ? 'armor' : to.y <= W.SEA + 0.05 ? 'water' : 'ground');
    if (hit) api.hurt(t, Math.max(2, Math.round(t.spec.hp * dmg)), kind);
  }

  // ---- 戦車の弾が艦に当たるか（線分 a→b）。当たれば { t, part }
  const _a = new V3(), _b = new V3();
  function slab(a, b, min, max) {
    let t0 = 0, t1 = 1;
    for (const k of ['x', 'y', 'z']) {
      const p = a[k], d = b[k] - p;
      if (Math.abs(d) < 1e-9) { if (p < min[k === 'x' ? 0 : k === 'y' ? 1 : 2] || p > max[k === 'x' ? 0 : k === 'y' ? 1 : 2]) return null; continue; }
      const i = k === 'x' ? 0 : k === 'y' ? 1 : 2;
      let u = (min[i] - p) / d, v = (max[i] - p) / d;
      if (u > v) { const w = u; u = v; v = w; }
      t0 = Math.max(t0, u); t1 = Math.min(t1, v);
      if (t0 > t1) return null;
    }
    return t0;
  }
  function hit(a, b) {
    if (!boss || boss.sunk) return null;
    // 遠い線分は先に捨てる
    const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
    if (Math.hypot(mx - boss.pos.x, mz - boss.pos.z) > 160 + a.distanceTo(b) / 2) return null;
    let best = null;
    for (const q of boss.parts) {
      const f = frame(q);
      toLocal(a, f.o, f.h, _a); toLocal(b, f.o, f.h, _b);
      const t = slab(_a, _b, q.box[0], q.box[1]);
      // 船体より部位を優先する（部位は船体の箱の中にある）
      if (t !== null && (!best || (q.kind !== 'hull' && best.part.kind === 'hull' && t < best.t + 0.05) || t < best.t - (best.part.kind === 'hull' ? 0 : 0.05))) best = { t, part: q };
    }
    return best;
  }
  const ray = (a, b) => { const h = hit(a, b); return h ? h.t : 2; };

  // 戦車の弾が当たった: 部位の装甲と貫徹で効き目を決め、部位と艦の耐久を減らす
  function applyHit(shell, h, point) {
    const s = shell.from.spec, q = h.part;
    const ratio = s.pen * (0.85 + api.rand() * 0.3) / q.armor;
    const kind = ratio >= 1 ? 'pen' : ratio > 0.72 ? 'partial' : 'bounce';
    const dmg = Math.max(1, Math.round(s.dmg * (kind === 'pen' ? 1 : kind === 'partial' ? 0.4 : 0.15) * (0.85 + api.rand() * 0.3)));
    boss.hp = Math.max(0, boss.hp - dmg);
    let broke = false;
    if (q.kind !== 'hull' && !q.dead) { q.hp -= dmg; if (q.hp <= 0) { q.hp = 0; q.dead = true; broke = true; } }
    api.emit('impact', point, kind === 'bounce' ? 'bounce' : 'pen');
    api.emit('shipHit', shell.from, { part: q, kind, dmg, broke });
    if (boss.hp <= 0 && !boss.sunk) { boss.sunk = true; api.emit('sunk', boss); }
  }

  // ---- このモードの味方AI: 浜に散って撃つ。予告の円の中にいたら外へ逃げる
  function ai(t, dt, B) {
    const a = t.ai, inp = t.input;
    if (a.slot === undefined) {
      const mates = B.tanks.filter(o => o.team === 0);
      a.slot = (mates.indexOf(t) - (mates.length - 1) / 2) * 34 + (api.rand() - 0.5) * 10;
      a.depth = 35 + api.rand() * 45; a.wander = 0;
    }
    a.wander -= dt;
    if (a.wander <= 0) { a.wander = 6 + api.rand() * 6; a.dx = (api.rand() - 0.5) * 30; a.dz = (api.rand() - 0.5) * 24; }
    let gx = clamp(a.slot + a.dx, -180, 180), gz = W.shore(gx) - a.depth + a.dz;
    // 予告の円から逃げる
    for (const s of salvos) for (const q of s.pts) {
      const d = Math.hypot(t.pos.x - q.x, t.pos.z - q.z);
      if (d < s.r * 1.8 + 4) { gx = t.pos.x + (t.pos.x - q.x) / (d || 1) * 30; gz = t.pos.z + (t.pos.z - q.z) / (d || 1) * 30; }
    }
    // 動けなくなったら少し下がる
    a.stuck = (Math.abs(inp.throttle) > 0.5 && t.moved < 0.02 && Math.abs(t.v) < 1.2) ? (a.stuck || 0) + dt : 0;   // 動き出しの遅い加速は数えない
    if (a.back > 0) { a.back -= dt; inp.throttle = -1; inp.steer = a.side || 1; return; }
    if (a.stuck > 1.5) { a.stuck = 0; a.back = 2.2; a.side = -(a.side || 1); a.dx = (api.rand() - 0.5) * 40; }
    const want = Math.atan2(gx - t.pos.x, gz - t.pos.z), dist = Math.hypot(gx - t.pos.x, gz - t.pos.z);
    let turn = wrap(want - t.heading), back = false;
    if (Math.abs(turn) > 2.2 && dist < 25) { turn = wrap(turn + Math.PI); back = true; }
    inp.steer = clamp(-turn * 2.2, -1, 1);              // 右に倒すと右へ回る（combat の drive と同じ向き）
    inp.throttle = dist < 4 ? 0 : (back ? -1 : 1) * (Math.abs(turn) > 1.2 ? 0.3 : 1);
    // 狙う部位: 抜ける部位を先に、無ければ船体
    if (!boss.sunk) {
      if (!a.part || a.part.dead || (a.retarget -= dt) <= 0) {
        const alive = boss.parts.filter(q => !q.dead && q.kind !== 'hull');
        const can = alive.filter(q => t.spec.pen >= q.armor * 0.9);
        const pool = can.length ? can : boss.parts.filter(q => q.kind === 'hull');
        a.part = pool[Math.floor(api.rand() * pool.length)]; a.retarget = 8 + api.rand() * 8;
      }
      const c = partCenter(a.part);
      const tm = c.distanceTo(t.pos) / t.spec.shell;
      inp.aim = c.addScaledVector(boss.vel, tm);
    }
  }
  function aiFire(t, off, B) {
    if (boss.sunk || t.reload > 0 || off > 0.03) return;
    const d = Math.hypot(boss.pos.x - t.pos.x, boss.pos.z - t.pos.z);
    if (d > t.spec.shell * 5.5) return;
    if (api.fire(t)) t.ai.err = t.ai.err || new V3();
  }

  return {
    start, update, hit, ray, applyHit, ai, aiFire, pathAt,
    get boss() { return boss; }, salvos, tracers, partCenter,
    shipLocal: toLocal, shipWorld: toWorld
  };
})();
