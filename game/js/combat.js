// 戦車戦 - 戦車の動き・砲弾・AI・勝敗。画面の部品には触らない（出来事は on で知らせる）
window.TK = window.TK || {};

TK.combat = (function () {
  const V3 = THREE.Vector3, W = TK.world;
  const G = 9.8, DEG = Math.PI / 180;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const DIFF = {
    easy: { err: 2.2, react: 1.5, dmg: 0.6, reload: 1.45 },
    normal: { err: 1.25, react: 0.9, dmg: 0.97, reload: 1.03 },
    hard: { err: 0.6, react: 0.4, dmg: 1.0, reload: 1.0 }
  };
  const B = {
    tanks: [], shells: [], player: null, state: 'idle', mode: 'team', wave: 0, time: 0, kills: 0,
    on: {}, DIFF
  };
  let rand = Math.random, diff = DIFF.normal, cfg = null, nextWaveAt = 0;
  const emit = (name, a, b, c) => { if (TK.scoreboard) TK.scoreboard.note(name, a, b, c); if (B.on[name]) B.on[name](a, b, c); };      // リザルトの記録（scoreboard.js）も出来事から数える
  const unsafe = t => { t.safeUntil = t.fresh = 0; };        // 撃ったら復活直後の保護は切れる（どの武器でも）
  // 難しさの倍率をかける AI か（人の操作する戦車にはかけない。対戦モードでは味方の AI にもかける）
  const aiK = t => !B.versus && !t.isPlayer && !t.human && (t.team !== 0 || B.fairAI) && !(B.sandbox && (t.spec.arty || isAA(t)));      // 8対8は敵も味方も同じ威力と装填。サンドボックスの自走砲と対空も同じ

  // ------------------------------------------------ 戦車
  // 迎撃戦の旧式の大群: 耐久は6割、弾かれた弾は2割。こちらの弾かれた弾の削りは元の耐久で数える（baseHp）
  const OLD = { hp: 0.6, bounce: 0.2 };
  function makeOld(t) {
    t.old = 1;
    t.spec = Object.assign({}, t.spec, { hp: Math.round(t.spec.hp * OLD.hp), baseHp: t.spec.baseHp || t.spec.hp });
    t.hp = t.spec.hp;
  }
  const radiusOf = spec => Math.max(spec.W * 0.62, spec.L * 0.36);
  // 建物・岩との当たりは、車幅の円を前後と中央に並べる（車両どうしや出撃は今までどおり radius の円）。押した向きと量を返す
  const _body = new THREE.Vector3();
  function pushBody(t, giant) {
    const r = t.spec.W * 0.52, o = Math.max(0, t.radius - r);
    if (giant || t.spec.fixed || r >= t.radius) return TK.world.pushOut(t.pos, t.radius, giant) ? { x: Math.sin(t.heading), z: Math.cos(t.heading) } : null;
    let hit = null;
    for (const off of [o, -o, 0]) {
      const x = t.pos.x + Math.sin(t.heading) * off, z = t.pos.z + Math.cos(t.heading) * off;
      _body.set(x, t.pos.y, z);
      if (!TK.world.pushOut(_body, r, giant)) continue;
      const dx = _body.x - x, dz = _body.z - z; t.pos.x += dx; t.pos.z += dz;
      hit = hit || { x: 0, z: 0 }; hit.x += dx; hit.z += dz;
    }
    return hit;
  }
  // 車両ごとに持ち方が変わるもの（弾倉・ミサイル・副砲など）
  function fit(t) {
    const spec = t.spec, id = t.id;
    if (spec.msl || spec.flameAlt) Object.assign(t, { useMsl: false, stash: { reload: 0, max: 0 } });
    if (spec.msl) t.mslLeft = spec.msl.n;
    if (TK.NUKE.ids[id]) t.nukeLeft = cfg && (cfg.vs || cfg.vsf) ? 0 : 1;
    if (spec.flameAlt) t.flameAI = true;
    if (spec.subs && spec.subs.manual) {       // 多砲塔: mounts は [x, y, z, 射界の中心(度), 左右の振れ幅(度), 形]
      t.subs = spec.subs.mounts.map(([x, y, z, c, h, model]) => ({ x, y, z, c: c * DEG, h: h * DEG, mg: model === spec.subs.mg, ty: Math.abs(c) > 90 ? Math.PI : 0, pitch: 0, reload: 1, max: 1 }));
      Object.assign(t, { mainReload: 1, mainMax: 1, gap: 0 });
    } else if (spec.subs) t.subs = spec.subs.mounts.map(([x, y, z, side, arc]) => ({ x, y, z, side, arc, ty: 0, reload: 2 }));
    if (spec.clip) t.clip = spec.clip.n;       // 弾倉式（spec.clip = {n: 発数, gap: 弾倉の中の次弾までの秒}）。撃ち切ると spec.reload の長い装填
  }
  // 日替わり作戦の乗り換え: 同じ戦車の番号のまま、中身を別の車両にする。耐久も装填も新品で、やられた仲間も戻る
  const OWN = ['useMsl', 'stash', 'mslLeft', 'nukeLeft', 'nukeOn', 'flameAI', 'subs', 'mainReload', 'mainMax', 'gap', 'clip', 'volley', 'shots', 'fullT', 'holdAt', 'want', 'spv', 'ammoHe', 'burst', 'charge', 'drum', 'gatAt', 'heat', 'hot', 'hotSaid', 'spin', 'supp', 'trackDmg', 'turretOff', 'cut', 'mspec', 'gspec', 'lastHitAt', 'lastHitBy', 'ownBlast', 'burn', 'burning', 'knock', 'wreckT'];
  function reequip(t, id) {
    const spec = TK.byId[id], fallen = t.dead;
    for (const k of OWN) delete t[k];
    Object.assign(t, { id, spec, p: TK.models.proto(id), hp: spec.hp, dead: false, gone: false, down: 0, v: 0, ty: 0, pitch: 0, reload: 1, reloadMax: spec.reload, recoil: 0, radius: radiusOf(spec), safeUntil: B.time + 3 });
    fit(t);
    const near = fallen && B.lead && B.lead !== t ? B.lead.pos : t.pos, free = (x, z) => !B.tanks.some(o => o !== t && !o.dead && Math.hypot(o.pos.x - x, o.pos.z - z) < t.radius + o.radius);
    if (fallen || W.blocked(t.pos.x, t.pos.z, t.radius)) { const [x, z] = W.freeSpot(near.x, near.z - 10, Math.max(4, t.radius), free); t.pos.set(x, W.height(x, z), z); }
    if (t.ai) Object.assign(t.ai, { target: null, seen: 0, think: 0, stuck: 0, back: 0 });
    Object.assign(t.input, { throttle: 0, steer: 0, fire: false });
    orient(t);
    t.input.aim = muzzlePoint(t).pos.clone().addScaledVector(new V3(Math.sin(t.heading), 0, Math.cos(t.heading)), 100);
    emit('reequip', t);
  }
  function makeTank(id, team, x, z, heading, isPlayer) {
    const spec = TK.byId[id], p = TK.models.proto(id);
    const t = {
      id, spec, p, team, isPlayer: !!isPlayer, hp: spec.hp, dead: false, nid: B.nextId++,      // nid: 通信で戦車を指す番号
      smart: !isPlayer && !!(team === 0 ? B.smartAllies : B.smartFoes),     // 強いAI（enemy/smart.js）
      pos: new V3(x, W.height(x, z), z), heading, v: 0, quat: new THREE.Quaternion(),
      ty: 0, pitch: 0, reload: 1.0, reloadMax: spec.reload, recoil: 0,
      input: { throttle: 0, steer: 0, aim: null, fire: false },
      radius: radiusOf(spec),
      ai: isPlayer ? null : { target: null, think: rand() * 0.5, seen: 0, err: new V3(), goal: new V3(), stuck: 0, back: 0, side: rand() < 0.5 ? -1 : 1, last: new V3(x, 0, z), check: 0, detour: 0, detourDir: 1 }
    };
    fit(t);
    orient(t);
    t.input.aim = muzzlePoint(t).pos.clone().addScaledVector(new V3(Math.sin(heading), 0, Math.cos(heading)), 100);
    B.tanks.push(t);
    if (cfg.rival && TK.rivals) TK.rivals.tag(B, t, cfg.rival);      // ライバル敵（enemy/rivals.js）
    emit('spawn', t);
    return t;
  }

  const _n = new V3(), _up = new V3(0, 1, 0), _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion();
  function orient(t) {
    if (t.spec.fly) return t.dead ? undefined : TK.heli.orient(t);
    const fx = Math.sin(t.heading), fz = Math.cos(t.heading), l = t.spec.L * 0.42, w = t.spec.W * 0.45;
    const x = t.pos.x, z = t.pos.z;
    const hf = W.height(x + fx * l, z + fz * l), hb = W.height(x - fx * l, z - fz * l);
    const hl = W.height(x + fz * w, z - fx * w), hr = W.height(x - fz * w, z + fx * w);
    const df = (hf - hb) / (2 * l), dl = (hl - hr) / (2 * w);
    _n.set(-(df * fx + dl * fz), 1, -(df * fz - dl * fx)).normalize();
    t.pos.y = Math.max((hf + hb + hl + hr) / 4, W.height(x, z));
    _qa.setFromUnitVectors(_up, _n); _qb.setFromAxisAngle(_up, t.heading);
    t.quat.copy(_qa).multiply(_qb);
  }

  // 与えたダメージを「敵の何両分か」で撃った側に足す（キャンペーンの撃破報酬）。残りの耐久より多い分は数えない
  function credit(t, from, dmg) {
    if (from && !t.dead && t.team !== from.team) from.dealt = (from.dealt || 0) + Math.max(0, Math.min(dmg, t.hp)) / t.spec.hp * (t.spec.boomer ? 0.2 : 1) * (from.nuking ? 0.5 : 1);      // 核砲弾で倒した分の勲章は半分      // 数の多い爆薬車は小さく数える（勲章が稼げすぎないように）
  }
  // ---- 残機と復活（通信の協力だけ）
  const REVIVE_SEC = 5;
  // 生きている隊長車と、味方の人。偵察・撤退などの目標は、この誰か1人で達成できる
  const heroes = () => B.tanks.filter(t => !t.dead && t.team === 0 && (t === B.lead || t.human));
  const downed = () => B.tanks.filter(t => t.down > 0 && t.team === 0).length;      // 勝ち負けに数えるのは味方の復活待ちだけ
  // やられた戦車を同じ物のまま直して、始めた場所へ戻す。そこに敵がいるときは、生きている味方のそばへ
  function revive(t) {
    const r = Math.max(4, t.radius), free = (x, z) => !B.tanks.some(o => o !== t && Math.hypot(o.pos.x - x, o.pos.z - z) < (o.team !== t.team && !o.dead ? 45 : t.radius + o.radius));
    let x = t.home0.x, z = t.home0.z;
    const front = B.mission && TK.front.KINDS[B.mission.kind], spot = front && B.versus && TK.front.respawn(t);
    if (spot) [x, z] = spot;                                   // 8対8: 復活はいつも自分の本拠地の中
    else if (W.blocked(x, z, r) || !free(x, z)) {
      const f = t.team === 0 && heroes()[0] || B.tanks.find(o => o !== t && !o.dead && o.team === t.team);
      [x, z] = W.freeSpot(f ? f.pos.x : x, f ? f.pos.z - 12 : z, r, free);
    }
    Object.assign(t, { down: 0, dead: false, hp: t.spec.hp, turretOff: false, gone: false, v: 0, knock: null, wreckT: 0, reload: 1, volley: 0, charge: 0, boil: 0, spv: 0, lastHitBy: null, ownBlast: null, burn: null, burning: false, clip: t.spec.clip && t.spec.clip.n, cut: null, trackDmg: 0 });
    if (t.spec.sp === 'laser') Object.assign(t, { heat: 0, hot: false, hotAim: null, rest: false, spv: 0 });
    if (front) { t.safeUntil = B.time + TK.front.SAFE; t.fresh = B.versus; }           // 8人戦: 復活直後は少しの間ダメージを受けない（撃つと切れる）
    t.input.throttle = t.input.steer = 0; t.input.fire = false;
    t.pos.set(x, W.height(x, z), z); t.heading = t.home0.h; orient(t);
    t.fly = null; t.grounded = false; t.vy = 0;        // ヘリの撃ちかけの斉射と、墜落の状態は持ち越さない
    emit('revive', t);
  }
  // 撃破の始末（直射・爆風で共通）
  function killed(t, from, turretOff) {
    credit(t, from, t.hp);                             // ダメージを経ずに撃破した分（残りの耐久）
    t.hp = 0; t.dead = true; t.v = 0;
    if (t.team !== from.team) {                        // 爆風に味方や自分を巻き込んでも、戦果にはしない
      if (from.isPlayer) B.kills++;
      from.kills = (from.kills || 0) + 1;
    }
    t.turretOff = turretOff;
    if (t.riding) TK.trainRide.leave(t, true);         // 残骸は列車の横に残す
    emit('kill', t, from);
    if (t.core !== undefined) return;                  // 司令部は復活しない
    // 通信の協力: 人の戦車は残機を使って復活する（残機は全員で共有。無い時にやられたら失敗）
    if (B.endless && t.team === 0 && !B.versus && TK.front.noRevive(t)) { if (t.human) emit('objective', (t.vsName || t.spec.name) + ' がやられた　復活はもう残っていない'); }
    else if (B.endless && (t.team === 0 || B.versus && !t.hq)) { t.down = B.reviveSec || REVIVE_SEC; if (t.human) emit('objective', (t.vsName || t.spec.name) + ' がやられた　まもなく復活'); }
    else if (B.lives != null && t.human && t.team === 0) {
      if (B.lives > 0) { B.lives--; t.down = REVIVE_SEC; emit('objective', (t.vsName || t.spec.name) + ' がやられた　残機 ' + B.lives); }
      else B.outOfLives = true;
    }
    // 装甲列車は砲の車両が全部やられたら、機関車も撃破（戦える車両がなくなる）
    const T = B.train;
    if (T && t.spec.role === 'gun' && !T.loco.dead && T.guns.every(g => g.dead)) killed(T.loco, from, false);
  }
  // 司令部戦の司令部: 耐久は減らさず、任務の側でシールドと与えたダメージを数える
  function coreHit(t, from, dmg, info) {
    if (t.core !== undefined && t.dead) return true;        // 壊れた後の弾は数えない
    if (t.safeUntil > B.time) return true;                  // 復活直後の保護
    // 史実換算の主砲（oldK）は、司令部には元の威力で当てる（1〜2発で壊れる）
    if (from && from.spec.oldK && dmg > from.spec.dmg * 0.3) dmg *= from.spec.oldK;
    if (t.core === undefined) {
      if (!t.hq) return false;
      if (from && TK.front.hqHit(t, from)) return true;
      // 侵攻戦の司令部: 同じ相手から6秒間に入るのは耐久の半分まで（ロケットの一斉射でも一撃で壊れない）
      const hits = t.burst || (t.burst = new Map());
      let e = hits.get(from);
      if (!e || B.time - e.at > 6) hits.set(from, e = { at: B.time, sum: 0 });
      const d = Math.min(Math.round(dmg), Math.ceil(t.spec.hp * (t.burstCap || 0.5)) - e.sum);      // burstCap: 防衛線の味方の司令部は 1割（大物1両でもすぐには壊れない）
      if (d <= 0 || t.dead) return true;
      e.sum += d; credit(t, from, d); t.hp -= d; t.lastHitBy = from; t.lastHitAt = B.time;
      emit('hit', t, from, Object.assign({ face: 'top', part: 'hull' }, info, { kind: 'pen', dmg: d }));
      if (t.hp <= 0) killed(t, from, false);
      return true;
    }
    const r = TK.front.coreHit(t, from, dmg);
    if (r) emit('hit', t, from, Object.assign({ face: 'top', part: 'hull' }, info, { kind: 'pen', dmg: r.dmg, core: r.shield ? 'shield' : 'hq' }));
    // 司令部の耐久が尽きたら、侵攻戦の司令部と同じように壊す。残りの耐久の分は与えたダメージに数えない
    if (r && r.ko) { t.hp = 0; killed(t, from, false); }
    return true;
  }
  const shootDown = (t, from) => { if (!t.dead) killed(t, from, false); };
  // 自走砲と大口径榴弾の爆風で受けるダメージ
  function damage(t, from, dmg) {
    if (t.spec.fly) return;                             // 空のヘリに爆風は届かない
    if (t.spec.weak && (!B.dora || TK.dora.far(from, t))) return;      // ドーラは、直接撃つ弾が効く距離まで近づいて撃った曲射だけ効く
    if (from.spec.fly && isAA(t)) dmg *= TK.AA_GUARD || AA_GUARD;      // ロケット弾の爆風も同じ
    if (aiK(from)) dmg *= diff.dmg;
    if (t.riding && !from.nuking) dmg *= TK.trainMode.CFG.armor;      // 装甲列車の乗り手は、列車の装甲でダメージが減る（核砲弾は別）
    dmg = Math.max(2, Math.round(dmg));
    if (coreHit(t, from, dmg, { arty: true })) return;
    credit(t, from, dmg);
    t.hp -= dmg;
    const own = t.team === from.team;                  // 味方の爆風では、相手として覚えない（仲間が味方を狙わない・当てた記録を上書きしない）
    if (!own) {
      if (t.ai) { t.ai.hitBy = from; t.ai.think = Math.min(t.ai.think, 0.3); }
      t.lastHitBy = from; t.lastHitAt = B.time;
    }
    emit('hit', t, from, { kind: 'pen', dmg, face: 'top', part: 'hull', arty: true, own });
    if (t.hp <= 0) { if (own) t.ownBlast = from; killed(t, from, blowsOff(t, t.pos)); }
  }

  // ------------------------------------------------ 直射の大口径榴弾（js/he.js の表の車両）
  const heOf = t => t && TK.HE.table[t.id] || null;
  // 点から車体（砲塔の上まで）の箱の表面までの距離
  function boxDist(o, p) {
    const l = p.clone().sub(o.pos).applyQuaternion(o.quat.clone().invert()), s = o.spec, z = Math.max(s.L / 2, s.ends ? s.ends[0] : 0);
    const out = (v, a, b) => Math.max(a - v, 0, v - b);
    return Math.hypot(out(l.x, -s.W / 2, s.W / 2), out(l.y, 0, o.p.deck + o.p.th), out(l.z, -z, z));
  }
  // 司令部戦のシールド（地面に伏せた半球、front.js の DOME）: 外から入ってくる線分 a→b が丸屋根の表面に着く所。当たりは司令部に当たったのと同じ
  //  丸屋根の中から撃った弾と、割れて露出している間は、今までどおり司令部の箱で当てる
  function domeHit(t, a, b) {
    const R = t.core !== undefined && TK.front ? TK.front.domeOf(t) : 0;
    if (!R) return null;
    const c = t.pos, dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, fx = a.x - c.x, fy = a.y - c.y, fz = a.z - c.z;
    const A = dx * dx + dy * dy + dz * dz, Bq = 2 * (fx * dx + fy * dy + fz * dz), C = fx * fx + fy * fy + fz * fz - R * R;
    if (C <= 0 || A < 1e-9) return null;
    const D = Bq * Bq - 4 * A * C;
    if (D < 0) return null;
    const u = (-Bq - Math.sqrt(D)) / (2 * A);
    if (u < 0 || u > 1 || a.y + dy * u < c.y) return null;            // 地面より下は丸屋根ではない
    return { t: u, face: 'top', sign: 0, dir: new V3(0, -1, 0), part: 'hull', dome: true };      // 向きは面に垂直（装甲は薄いので必ず通る）
  }
  // 撃った弾が相手に当たるか。敵の司令部のシールドは丸屋根で受ける（味方の弾は自分の丸屋根を素通りする）
  const shotHit = (o, a, b, from) => (from && from.team !== o.team && domeHit(o, a, b)) || hitTank(o, a, b);
  // 爆風が届く距離。シールドを張った司令部は、丸屋根の表面からの距離
  function splashDist(o, p) {
    if (o.riding) return TK.trainRide.dist(p);
    const d = boxDist(o, p), R = o.core !== undefined && TK.front ? TK.front.domeOf(o) : 0;
    return R ? Math.min(d, Math.max(0, Math.hypot(p.x - o.pos.x, Math.max(0, p.y - o.pos.y), p.z - o.pos.z) - R)) : d;
  }
  // 壁や地形の裏には爆風を通さない。炸裂点の少し手前・少し上から、車両の何か所かが1つでも見えれば届く
  function reaches(origin, o) {
    const fx = Math.sin(o.heading) * o.spec.L * 0.4, fz = Math.cos(o.heading) * o.spec.L * 0.4, h = o.p.deck;
    return [[0, h, 0], [fx, h * 0.8, fz], [-fx, h * 0.8, -fz], [0, h + o.p.th, 0]]
      .some(([x, y, z]) => !(W.rayShell(origin, new V3(o.pos.x + x, o.pos.y + y, o.pos.z + z)) < 1));
  }
  // 爆風の来る向き（前・横・後ろ）の車体の装甲の厚さ
  function blastPlate(t, p) {
    const l = p.clone().sub(t.pos).applyQuaternion(t.quat.clone().invert()), h = t.spec.plates.hull;
    return (Math.abs(l.z) / t.spec.L > Math.abs(l.x) / t.spec.W ? l.z > 0 ? h.front : h.rear : h.side).mm;
  }
  // ------------------------------------------------ 火炎とジェット噴射（弾を作らず、車体の前の扇形にすぐ効く）
  const spout = t => new V3(t.pos.x + Math.sin(t.heading) * t.spec.L * 0.52, t.pos.y + (t.spec.jet ? 2.2 : 1.3), t.pos.z + Math.cos(t.heading) * t.spec.L * 0.52);
  const core = t => new V3(t.pos.x, t.pos.y + (t.spec.jet ? 2.2 : 1.3), t.pos.z);      // 届くかどうかは車体の中心から見る（噴射口が薄い壁の向こうに出ることがある）
  // o が、車両 t から方角 dir・距離 range・左右 half の扇形に入るか
  function inCone(t, o, dir, range, half) {
    const dx = o.pos.x - t.pos.x, dz = o.pos.z - t.pos.z, d = Math.hypot(dx, dz);
    return d - o.radius * 0.6 <= range && Math.abs(wrap(Math.atan2(dx, dz) - dir)) <= half + Math.atan(o.radius * 0.5 / Math.max(4, d));
  }
  // 壁や建物の向こうには届かない（弾と違い、木の家や塀も止める）
  function reachesAir(origin, o) {
    const fx = Math.sin(o.heading) * o.spec.L * 0.4, fz = Math.cos(o.heading) * o.spec.L * 0.4, h = o.p.deck;
    return [[0, h, 0], [fx, h * 0.8, fz], [-fx, h * 0.8, -fz], [0, h + o.p.th, 0]]
      .some(([x, y, z]) => !(W.rayWorld(origin, new V3(o.pos.x + x, o.pos.y + y, o.pos.z + z)) < 1));
  }
  function spray(t) {
    unsafe(t);
    const jet = t.spec.jet, w = jet || t.spec.flame, lim = (jet ? t.spec.arc[0] : w.arc) * DEG;
    const rel = t.input.aim ? wrap(Math.atan2(t.input.aim.x - t.pos.x, t.input.aim.z - t.pos.z) - t.heading) : 0;
    const dir = t.heading + clamp(rel, -lim, lim), half = w.angle * DEG, from = spout(t);
    const to = new V3(t.pos.x + Math.sin(dir) * w.range, 0, t.pos.z + Math.cos(dir) * w.range);
    to.y = W.height(to.x, to.z) + 1;
    const far = to.clone(), wall = W.rayWorld(from, to); if (wall < 1) to.lerpVectors(from, to, wall);
    emit(jet ? 'jet' : 'flame', t, from, to);
    t.reload = t.reloadMax = 0.25 * (aiK(t) ? diff.reload : 1) * (t.skill ? t.skill.reload : 1);
    if (B.state !== 'fight') return true;
    if (jet && B.ambush) for (let d = 5, end = Math.min(1, W.rayWorld(core(t), far)) * w.range; d <= end; d += 4) TK.ambush.clear(t.pos.x + Math.sin(dir) * d, t.pos.z + Math.cos(dir) * d, 2 + d * Math.tan(half));
    for (const o of B.tanks.slice()) {
      if (o === t || o.dead || o.gone || o.spec.fly || o.spec.weak) continue;
      const bomb = o.spec.boomer;
      if (o.team === t.team && !bomb) continue;
      if (!inCone(t, o, dir, w.range, half) || !reachesAir(core(t), o)) continue;
      // ジェットは押している間ずっと噴く。戦車への削りは1両につき spec.reload 秒に1回（噴き続けても強くならない）
      if (jet) { if (bomb) killed(o, t, false); else if (!(B.time < o.jetAt)) { o.jetAt = B.time + t.spec.reload; damage(o, t, t.spec.dmg); } continue; }
      // 炎は装甲に関係なく燃え移る: 当たっている間は強く、離れても4秒燃える
      const b = o.burn || (o.burn = { tick: 0 });
      Object.assign(b, { from: t, until: B.time + 4, hot: B.time + 0.4, k: (t.gspec || t.spec).dmg / TK.byId[t.id].dmg });
    }
    return true;
  }
  function burnStep(t, dt) {
    const b = t.burn;
    if (t.dead || B.time > b.until || B.state !== 'fight') { t.burn = null; t.burning = false; return; }
    t.burning = true;
    b.tick -= dt;
    if (b.tick <= 0) { b.tick += 0.5; damage(t, b.from, (B.time < b.hot ? 4 : 2) * b.k); }
  }
  // 届く距離が短い武器（火炎・ジェット）のAI: 相手が見えていて近ければ、ふつうの動きの代わりに正面を向けて詰める。
  // 壁の向こうや遠くの相手には、ふつうの動きのまま（道を探すのは任せる）
  function chargeAI(t) {
    const fl = t.spec.jet || TK.byId[t.id].flameAlt, o = t.ai.target, inp = t.input;
    if (!o || o.dead || o.spec.fly || o.spec.weak || t.unit || t.convoy || t.stay || (B.order === 'hold' && t.hold)) return;
    // 下がっている最中・待ち伏せ中・弱った隊の仲間は、ふつうの動きのまま
    if (t.ai.back > 0 || (t.amb && !t.amb.free) || (t.squad && !t.duelAI && t.hp < t.spec.hp * 0.35)) return;
    const d = t.pos.distanceTo(o.pos);
    if (d > 130 || !reachesAir(core(t), o)) return;
    const dh = wrap(Math.atan2(o.pos.x - t.pos.x, o.pos.z - t.pos.z) - t.heading), stop = fl.range * 0.55 + o.radius;
    inp.steer = clamp(-dh * 2.2, -1, 1);
    inp.throttle = d > stop + 8 ? (Math.abs(dh) > 1.2 ? 0.15 : 1) : t.v > 1 ? -1 : d > stop ? 0.4 : 0;      // 勢いで行き過ぎないように手前で止める
    if (d <= stop) { t.ai.stuck = 0; t.ai.back = 0; }                             // 止まって撃っている時だけ、引っかかりに数えない
    if (t.spec.jet || t.useMsl) inp.aim.set(o.pos.x, o.pos.y + o.p.deck * 0.95, o.pos.z);      // 砲を使っている時の狙い（偏差と腕前の誤差）は変えない
    TK.foes.dodge(t, B);
  }
  // プログヴェイTのAI: 前の扇形に、敵の戦車・爆薬車・地雷があれば噴く
  function jetWant(t) {
    const j = t.spec.jet;
    if (t.reload > 0) return false;
    const aim = t.input.aim ? wrap(Math.atan2(t.input.aim.x - t.pos.x, t.input.aim.z - t.pos.z) - t.heading) : 0;
    const dir = t.heading + clamp(aim, -t.spec.arc[0] * DEG, t.spec.arc[0] * DEG);
    if (B.tanks.some(o => !o.dead && !o.gone && !o.hidden && o.team !== t.team && !o.spec.fly && !o.spec.weak && inCone(t, o, dir, j.range * 0.92, j.angle * DEG) && reachesAir(core(t), o))) return true;
    if (B.ambush && t.team === 0) for (const f of B.ambush.fields) for (const m of f.mines) if (m.live && inCone(t, { pos: { x: m.x, z: m.z }, radius: 1 }, dir, j.range * 0.92, j.angle * DEG)) return true;
    return false;
  }

  // ------------------------------------------------ キャニスター弾（js/he.js の TK.HE.canister）
  // 相手の車体の、from の側を向いた面の装甲（傾き込み）
  function facing(o, from) {
    const l = from.clone().sub(o.pos).applyQuaternion(o.quat.clone().invert());
    return o.spec.armor[Math.abs(l.z) / o.spec.L > Math.abs(l.x) / o.spec.W ? l.z > 0 ? 0 : 2 : 1];
  }
  function canister(t, m) {
    const c = TK.HE.canister[t.id], base = new V3(0, t.p.deck + t.p.gunY, t.p.tz).applyQuaternion(t.quat).add(t.pos);
    emit('canister', t, m.pos.clone(), m.dir.clone(), c.range);
    if (B.state !== 'fight') return;
    for (const o of B.tanks.slice()) {
      if (o === t || o.dead || o.gone || o.spec.weak) continue;
      const bomb = o.spec.boomer;
      if (o.team === t.team && !bomb) continue;
      const at = new V3(o.pos.x, o.pos.y + o.p.deck * 0.9, o.pos.z), v = at.clone().sub(m.pos), d = v.length();
      if (d - o.radius * 0.6 > c.range || v.angleTo(m.dir) > c.angle * DEG + Math.atan(o.radius * 0.5 / Math.max(4, d)) || !reachesAir(base, o)) continue;
      if (bomb) { killed(o, t, false); continue; }
      const armor = facing(o, t.pos);
      if (!o.spec.fly && armor > c.pen) { emit('impact', at, 'armor', t); continue; }      // 抜けない装甲には何も起きない
      let dmg = t.spec.dmg * c.k * (1 - 0.65 * clamp(d / c.range, 0, 1));
      if (aiK(t)) dmg *= diff.dmg;
      if (o.riding) dmg *= TK.trainMode.CFG.armor;
      dmg = Math.max(2, Math.round(dmg));
      if (coreHit(o, t, dmg, { face: 'front', part: 'hull', point: at.clone() })) continue;
      credit(o, t, dmg);
      o.hp -= dmg;
      if (o.ai) { o.ai.hitBy = t; o.ai.think = Math.min(o.ai.think, 0.3); }
      o.lastHitBy = t; o.lastHitAt = B.time;
      emit('impact', at, 'pen', t);
      emit('hit', o, t, { kind: 'pen', dmg, face: 'front', part: 'hull', armor: Math.round(armor), deg: 0, point: at.clone(), way: v.normalize(), cal: t.spec.cal });
      if (o.hp <= 0) killed(o, t, false);
    }
  }
  // AI がキャニスターを使う相手: 近くにいる、抜ける相手（薄い装甲・ヘリ・対戦車砲）。持ち替えは装填し直しなので、戻すのは少し遠くなってから
  function wantCanister(t) {
    const c = TK.HE.canister[t.id], o = t.ai.target;
    if (!c || !o || o.dead || o.spec.weak || o.core !== undefined) return false;
    return (!!o.spec.fly || facing(o, t.pos) <= c.pen) && t.pos.distanceTo(o.pos) < c.range * (t.ammoHe ? 0.95 : 0.75);
  }

  // ------------------------------------------------ ためて撃つ（spec.charge。AMX-13改）。volley: 撃っている途中の残りの発数
  function release(t) {
    const g = t.spec.charge;
    t.volley = t.shots = g.min + Math.floor((t.charge || 0) * (g.max - g.min) + 1e-6);
    t.charge = 0; t.fullT = 0; t.holdAt = -9;
  }
  function chargeTick(t, dt) {
    const g = t.spec.charge;
    if (t.volley > 0) { if (t.reload <= 0) fire(t); }
    else if (t.reload > 0) { t.charge = 0; t.fullT = 0; }
    else if (t.ai) {      // AI は、相手が近くにいる間にためておき、狙いと射線が通ったら撃つ（aiFire → fire）
      const o = t.ai.target;
      t.charge = o && !o.dead && t.pos.distanceTo(o.pos) < 230 ? Math.min(1, (t.charge || 0) + dt / g.full) : 0;
    } else if (B.time - (t.holdAt === undefined ? -9 : t.holdAt) < CHARGE_GAP) {
      t.charge = Math.min(1, (t.charge || 0) + dt / g.full);
      if (t.charge >= 1 && (t.fullT = (t.fullT || 0) + dt) >= g.hold) { release(t); fire(t); }
    } else if (t.charge > 0) { release(t); fire(t); }        // 離したら撃つ
    t.spv = t.volley > 0 ? 100 + t.volley : Math.round((t.charge || 0) * 100);
  }
  const CHARGE_GAP = 0.25;      // 通信で入力が届く間隔より少し長く

  // 炸裂。skip は直撃した敵（直撃の分に含むので、二重には入れない）
  // 駐機した機体（軍事基地）を傷める。大砲とロケットは一撃、機関砲は3発、機関銃は効かない
  const craftPower = cal => cal >= 57 ? 3 : cal >= 20 ? 1 : 0;
  function craft(point, r, power, from) { if (power && B.state === 'fight') for (const c of W.craftHit(point, r, power)) emit('craft', { x: c.x, z: c.z }, from); }      // 通信の参加者にも送れるように、場所だけを知らせる
  function burst(sh, point, skip) {
    const from = sh.from, he = sh.he || heOf(from);
    if (!he || sh.sec) return;                          // 副砲の弾は炸裂しない
    emit('burst', from, point.clone(), he.r);
    if (B.ambush) TK.ambush.clear(point.x, point.z, sh.he ? Math.max(3.5, he.r) : he.r);   // 切り替えた榴弾も、地雷は徹甲弾より狭くしない
    if (B.state !== 'fight') return;
    craft(point, he.r * 0.7, 3, from);
    const origin = point.clone().addScaledVector(sh.vel.clone().normalize(), -0.5);
    origin.y += 0.6;
    for (const t of B.tanks.slice()) {
      if (t.dead || t.gone || t === skip || t.spec.weak || (!TK.HE.friendly && t.team === from.team)) continue;
      const d = splashDist(t, point);
      if (d > he.r || !reaches(origin, t)) continue;
      // 切り替えた榴弾の爆風は、爆風の来る向きの装甲が榴弾の貫徹より厚い相手には効かない
      if (sh.he && blastPlate(t, point) > he.pen) continue;
      damage(t, from, from.spec.dmg * he.k * (1 - 0.4 * d / he.r));
    }
  }
  // 弾が a から b へ進む間に最初に当たるもの（best>1 は何もなし）。飛んでいる弾と AI の予測（selfHarm）で同じものを使う
  function sweep(from, a, b, sec) {      // sec: 副砲の弾（太い榴弾のかすりは無い）
    let best = W.rayShell(a, b, from && from.pos), tank = null, hit = null, grazed = false;          // 木の家・塀は抜ける（updateShells の pierce）
    for (const t of B.tanks) {
      if (t === from) continue;
      const h = shotHit(t, a, b, from);
      if (h && h.t < best) { best = h.t; tank = t; hit = h; }
    }
    if (B.mission && B.mission.train) { const u = TK.trainRide.block(a, b, from); if (u < best) { best = u; tank = null; hit = null; } }      // 無人の装甲列車は弾を受け止める
    const ship = B.yamato ? TK.landship.hit(a, b) : null;      // 陸上大和: 艦に当たったか
    const onShip = !!ship && ship.t < best;
    if (onShip) best = ship.t;
    // 太い榴弾は、かすめただけでも炸裂する。ただし、そのまま進めば装甲に当たる弾は次で当てる（貫通を残す）
    if (best > 1 && !sec && heOf(from)) {
      const pad = from.spec.cal / 400, way = b.clone().sub(a), len = way.length();
      way.normalize();
      for (const t of B.tanks) {
        if (t === from || t.dead || t.spec.weak || t.team === from.team) continue;
        const h = hitTank(t, a, b, pad);
        if (!h || h.t >= best || hitTank(t, a, a.clone().addScaledVector(way, len + t.spec.L + 3))) continue;
        best = h.t; grazed = true;
      }
    }
    return { best, tank, hit, ship, onShip, grazed };
  }
  // AI は、撃つと着弾点の爆風に自分か味方が入るときは撃たない。いまの砲の向きで弾をたどる（乱数は使わない）
  function selfHarm(t) {
    const he = heOf(t);
    if (!he || !TK.HE.friendly) return false;
    const m = muzzlePoint(t), v = m.dir.clone().multiplyScalar(t.spec.shell), dt = 0.04;
    let a = new V3(0, t.p.deck + t.p.gunY, t.p.tz).applyQuaternion(t.quat).add(t.pos), b = m.pos;
    for (let i = 0; i < 120; i++) {
      const { best } = sweep(t, a, b);
      if (best <= 1) {
        const point = a.clone().lerp(b, best);
        return B.tanks.some(o => !o.dead && !o.gone && o.team === t.team && boxDist(o, point) <= he.r + 1.5);
      }
      a = b; v.y -= G * dt; b = a.clone().addScaledVector(v, dt);
    }
    return false;
  }

  // 任務の爆発（ドーラ）: 難しさの倍率をかけない
  function blast(t, from, dmg, ram) {
    const d = Math.max(2, Math.round(dmg));
    if (coreHit(t, from, d, { arty: true, ram })) return;
    credit(t, from, d);
    t.hp -= d;
    t.lastHitBy = from; t.lastHitAt = B.time;
    emit('hit', t, from, { kind: 'pen', dmg: Math.round(dmg), face: 'top', part: 'hull', arty: true, ram });
    if (t.hp <= 0) killed(t, from, blowsOff(t, t.pos));
  }

  // 砲口の位置と向き（世界座標）
  function muzzlePoint(t) {
    const p = t.p;
    // twin: 左右に離れた砲を交互に撃つ（t.side は次に撃つ側）。弾は狙点で交わるように内へ向ける
    const off = t.spec.twin ? (t.side ? -t.spec.twin : t.spec.twin) : 0, aim = off && t.input && t.input.aim;
    const dir = new V3(off ? -off / Math.max(12, aim ? Math.hypot(aim.x - t.pos.x, aim.z - t.pos.z) : 100) : 0, Math.sin(t.pitch), Math.cos(t.pitch)).normalize();
    const pos = new V3(off, 0, p.muzzle).applyAxisAngle(new V3(1, 0, 0), -t.pitch);
    pos.y += p.gunY; pos.z += p.gunZ;
    pos.applyAxisAngle(_up, t.ty).add(new V3(0, p.deck, p.tz));
    pos.applyQuaternion(t.quat).add(t.pos);
    dir.applyAxisAngle(_up, t.ty).applyQuaternion(t.quat);
    return { pos, dir };
  }

  // 狙点へ砲塔と砲を回す。弾の落下は自動で見込む。戻り値は残りの角度のずれ
  // 水平 x・高さ y の点に、初速 v で当たる低い方の仰角。届かなければ45度
  const lobAngle = (x, y, v) => { const k = v * v, q = k * k - G * (G * x * x + 2 * y * k); return q < 0 ? Math.PI / 4 : Math.atan((k - Math.sqrt(q)) / (G * x)); };
  function layGun(t, dt) {
    const aim = t.input.aim, p = t.p;
    const pivot = new V3(0, p.deck + p.gunY, p.tz).applyQuaternion(t.quat).add(t.pos);
    const d = aim.clone().sub(pivot);
    const tm = d.length() / t.spec.shell;
    if (t.spec.fixShell) { const h = Math.hypot(d.x, d.z); d.y = h * Math.tan(lobAngle(h, d.y, t.spec.shell)); }      // 臼砲は弾が遅いので、近似ではなく弾道の式で（車体の傾きを掛ける前の向き）
    else if (!t.spec.atgm && !t.spec.hitscan) d.y += 0.5 * G * tm * tm;      // 誘導弾は落ちないので、砲を上げない
    d.applyQuaternion(_qa.copy(t.quat).invert());
    const wantY = Math.atan2(d.x, d.z);
    // 上下に向けられる角度は車両ごと（gun_angles.js。車体に対する角度なので、坂では車体の傾きも効く）。表に無い車両は、上20度・下は制限なし
    const ang = TK.ANGLES && (TK.ANGLES[t.id] || TK.ANGLES[t.id.replace(/_[vk]$/, '')]);
    const low = t.spec.down ? t.spec.down[Math.abs(t.ty) < 20 * DEG ? 0 : Math.abs(t.ty) > 160 * DEG ? 2 : 1] : ang ? ang[1] : 90;
    const up = ang ? ang[0] : t.spec.maxElev || 20, rawP = Math.atan2(d.y, Math.hypot(d.x, d.z));
    const wantP = t.spec.arty ? t.spec.elev * DEG : clamp(rawP, -low * DEG, up * DEG);   // 自走砲は高く構える
    // 狙いに砲が届かない向き（1: 上げ切れない、-1: 下げ切れない）。届かない間は、狙いが定まったことにしない
    t.pblock = !t.spec.arty && Math.abs(rawP - wantP) > 1.2 * DEG ? Math.sign(rawP - wantP) : 0;
    const rate = t.spec.trav * DEG;
    const arc = t.spec.arc, yawTo = arc ? clamp(wantY, -arc[1] * DEG, arc[0] * DEG) : wantY;   // 固定式の自走砲は振れる範囲だけ
    const dy = wrap(yawTo - t.ty);
    t.ty = wrap(t.ty + clamp(dy, -rate * dt, rate * dt));
    const dp = wantP - t.pitch;
    t.pitch += clamp(dp, -18 * DEG * dt, 18 * DEG * dt);
    t.pitch = t.spec.arty ? t.pitch : Math.max(t.pitch, -low * DEG);      // 砲塔を回すと下げられる角度が変わる
    if (!t.spec.arty) return Math.hypot(wrap(wantY - t.ty), (t.pblock ? rawP : wantP) - t.pitch);
    // 自走砲・ロケット砲は射程を合わせるのにも時間がかかる（秒速80m）。offY と gd は、画面の円（砲が今向いている所）に使う
    const a = t.spec.arty, h = clamp(Math.hypot(aim.x - t.pos.x, aim.z - t.pos.z), a.min, a.max);
    if (t.gd == null) t.gd = h;
    t.gd += clamp(h - t.gd, -80 * dt, 80 * dt);
    t.offY = wrap(wantY - t.ty);
    return Math.hypot(t.offY, wantP - t.pitch, (h - t.gd) / h);
  }

  // 砲の振れる範囲が限られた車両: 移動も旋回もしていないときに照準が範囲の外なら、車体ごとそちらへ回る
  //  入力（t.input）は書き換えない（通信プレイのホストでも同じに動く）
  function turnToAim(t, dt) {
    const inp = t.input, arc = t.spec.arc;
    if (inp.throttle || inp.steer) return drive(t, dt);
    const rel = wrap(Math.atan2(inp.aim.x - t.pos.x, inp.aim.z - t.pos.z) - t.heading), edge = 1 * DEG;
    const over = rel > arc[0] * DEG - edge ? rel - (arc[0] * DEG - edge) : rel < -(arc[1] * DEG - edge) ? rel + (arc[1] * DEG - edge) : 0;
    inp.steer = clamp(-over * 4, -1, 1);
    drive(t, dt);
    inp.steer = 0;
  }

  // 砲の振れる範囲が限られた車両で、人が操作しているときと、仲間（任務ごとの自前の移動で止まる面がある）は、照準へ車体を回す。史実の部隊（t.unit）と敵はそのまま
  // 敵でも、店の車両（迎撃戦で置き換わって出る固定戦闘室）は照準へ車体を回す
  const move = (t, dt) => t.spec.arc && (!t.ai || (!t.unit && (t.team === 0 || t.spec.shopOnly || t.spec.hist))) ? turnToAim(t, dt) : drive(t, dt);

  // ------------------------------------------------ 対戦車ミサイル
  //   照準線（撃ったときの発射機の位置 → いまの照準点）に沿って飛ぶ。弾の少し先を目指し、曲がる速さに上限がある。
  //   誘導中は落ちない。撃った車両がやられるか走り出すと誘導が切れ、そのまま飛んで落ちる（戻らない）
  const STILL = 0.5, LOSE = 1;                 // この速さ以下でだけ撃てる／これを超えると誘導が切れる（m/s）
  const guiding = t => B.shells.find(s => s.from === t && s.guide);
  // ------------------------------------------------ 2つ目の武器（諸元の msl = 誘導ミサイル。使い切り）
  //  使っている方の武器の諸元を t.spec に入れる（照準・発射・AI は t.spec を見る）。装填は武器ごとに別（使っていない方は t.stash で数える）
  function mslSpec(t) {
    const base = TK.byId[t.id], m = base.msl, g = t.gspec;      // 改造の分は、機関砲と同じ割合で掛ける
    return Object.assign({}, g, { cal: m.cal, pen: m.pen * g.pen / base.pen, dmg: (22 + m.cal * 0.22) * g.dmg / base.dmg,
      reload: Math.min(9, 1.2 + 27 / m.rof) * g.reload / base.reload, atgm: m.atgm, shell: m.atgm.speed, rico: 80, rapid: null, mgOnly: false });
  }
  // 火炎（諸元の flame）も同じ切り替えに乗せる。flame のある諸元で撃つと弾は作らず spray() になる
  function flameSpec(t) {
    const g = t.gspec;
    return Object.assign({}, g, { flame: TK.byId[t.id].flameAlt, reload: 0.25, shell: 1500, rapid: null });
  }
  const mainGun = t => { if (t.stash) setWeapon(t, false); };
  function setWeapon(t, msl) {
    if (msl === !!t.useMsl) return;
    if (!t.gspec) t.gspec = t.spec;
    const cur = { reload: t.reload, max: t.reloadMax };
    t.spec = msl ? t.mspec || (t.mspec = TK.byId[t.id].flameAlt ? flameSpec(t) : mslSpec(t)) : t.gspec;
    t.reload = t.stash.reload; t.reloadMax = t.stash.max || t.spec.reload;
    t.stash = cur; t.useMsl = msl;
  }
  // AI: 機関砲で正面を抜けない相手が遠くにいて、ミサイルの装填が済んでいればミサイル。飛んでいる間は替えない
  function wantMsl(t) {
    const fl = TK.byId[t.id].flameAlt;
    if (fl) { const o = t.ai.target; return !!o && !o.dead && !o.spec.fly && !o.spec.weak && inCone(t, o, t.heading, fl.range * 0.92, fl.arc * DEG) && reachesAir(core(t), o); }
    if (guiding(t)) return !!t.useMsl;
    const o = t.ai.target, m = TK.byId[t.id].msl;
    if (t.mslLeft <= 0) return false;
    if (!o) return !!(t.ai.part && !t.ai.part.dead) && (t.useMsl ? t.reload : t.stash.reload) <= 0.6;      // 陸上大和の部位撃ち
    if (o.dead || o.spec.fly || !canSee(t, o)) return false;      // 隊のAI（squad.js）は ai.vis を持たないので、ここで見る
    if ((t.useMsl ? t.reload : t.stash.reload) > 0.6 || t.pos.distanceTo(o.pos) < m.atgm.min + 20) return false;
    return Math.max(o.spec.armor[0], o.spec.armor[3]) > TK.byId[t.id].pen;
  }
  function guide(sh, dt) {
    const u = sh.from.input.aim.clone().sub(sh.o);
    if (u.lengthSq() < 4) return;
    u.normalize();
    sh.last.copy(sh.from.input.aim);                          // AI に交代しても、最後の照準から続ける
    const sp = sh.vel.length(), along = Math.max(0, sh.pos.clone().sub(sh.o).dot(u));
    const want = u.multiplyScalar(along + sp * 0.2).add(sh.o).sub(sh.pos).normalize(), cur = sh.vel.clone().normalize();
    const max = sh.atgm.turn * dt;
    if (cur.angleTo(want) > max) { const axis = cur.clone().cross(want); if (axis.lengthSq() > 1e-12) cur.applyAxisAngle(axis.normalize(), max); }
    else cur.copy(want);
    sh.vel.copy(cur.multiplyScalar(sp));
  }
  // 最短射程の内側で当たったミサイルは、信管が効かず不発
  const tooNear = (sh, point) => sh.atgm && point.distanceTo(sh.start) < sh.atgm.min;
  function dud(sh, point) { emit('impact', point, 'dud', sh.from); emit('atgm', sh.from, 'near'); }
  // AI（敵味方・面ごとの自前の動きを含む）が呼ばれた後に共通でかける: 撃つ前に止まり、着弾まで同じ目標を狙って動かない
  function missileAI(t, dt) {
    const ai = t.ai, inp = t.input, g = t.spec.atgm, sh = guiding(t);
    // 止まる。steer が「進めない」と数えて下がり始めないように、引っかかりの勘定も戻す
    const halt = () => { inp.throttle = inp.steer = 0; ai.stuck = 0; ai.back = 0; };
    if (sh) {
      const o = sh.mark;
      if (o && !o.dead) {
        if (ai.target !== o) inp.aim.set(o.pos.x, o.pos.y + o.p.deck * 0.95, o.pos.z).add(sh.err);
      } else if (!o && sh.part && !sh.part.dead) inp.aim.copy(TK.landship.aimAt(sh.part, t));     // 陸上大和の撃った部位を追い続ける
      else inp.aim.copy(sh.last);                              // 目標がやられたら、最後に狙っていた所へ
      sh.last.copy(inp.aim);
      halt();
      return;
    }
    if (t.reload > 0.6) { ai.hold = 0; return; }
    const o = ai.target && !ai.target.dead ? ai.target : null;
    const at = o ? o.pos : ai.part && !ai.part.dead ? inp.aim : null;
    if (!at || (o && !ai.ready)) return;
    const d = t.pos.distanceTo(at);
    if (d < g.min + 12 || d > (t.spec.range || 270)) return;
    ai.hold = (ai.hold || 0) + dt;
    if (ai.hold > 9) ai.hold = 0;
    if (ai.hold > 5) return;                                   // 止まっても撃てない場所なら、いったん動く
    halt();
    TK.foes.dodge(t, B);                                       // 撃つ前なら、砲撃はよける
  }

  function fire(t) {
    if (t.dead || t.reload > 0) return false;
    if (t.spec.sp) { const r = TK.special.fire(t, SP); if (r !== undefined) return r; }      // 報酬の近未来戦車の武器（js/special.js）
    if (t.spec.flame || t.spec.jet) return spray(t);
    if (isMulti(t)) { const n = nextGun(t); if (n === undefined) return false; if (n) return fireSub(t, n); }
    const g = t.spec.atgm;
    if (g) {
      if (t.useMsl && t.mslLeft <= 0) return false;
      if (guiding(t)) return false;                            // 前の1発を誘導している間は撃てない
      if (Math.abs(t.v) > STILL) { emit('atgm', t, 'move'); return false; }
      if (t.ai && t.pos.distanceTo(t.input.aim) < g.min + 12) return false;       // AI は最短射程の内側へは撃たない（陸上大和の部位撃ちもここを通る）
    }
    if (t.spec.charge && !(t.volley > 0)) {
      if (t.reload > 0) return false;
      if (!t.ai) { t.holdAt = B.time; return false; }                    // 人は押している間ためる（chargeTick）
      if ((t.charge || 0) < (t.want || 0.4)) return false;
      t.want = 0.3 + rand() * 0.7; release(t);
    }
    const shot = t.ammoHe && TK.HE.canister[t.id];
    if (t.ai && !shot && selfHarm(t)) {
      const o = t.ai.target;
      if (o && t.pos.distanceTo(o.pos) < heOf(t).r + 14) t.ai.tooClose = B.time;      // 相手が近すぎて撃てないときは下がる（steer）
      return false;
    }
    const m = muzzlePoint(t);
    unsafe(t);
    const hand = (t.isPlayer || t.human) && !t.bot;      // bot は調整の試合で AI が動かす自分の車両（人だけの有利を付けない）
    const sp = hand || B.versus ? 0.0015 : 0.004;      // 8対8は人も AI も同じばらつき
    m.dir.x += (rand() - 0.5) * sp; m.dir.y += (rand() - 0.5) * sp; m.dir.z += (rand() - 0.5) * sp;
    if (shot) {
      t.reload = t.reloadMax = t.spec.reload * (aiK(t) ? diff.reload : 1) * (t.skill ? t.skill.reload : 1);
      t.recoil = 1;
      emit('fire', t, m.pos, m.dir.normalize());
      canister(t, m);
      return true;
    }
    B.shells.push({ pos: m.pos.clone(), vel: m.dir.normalize().multiplyScalar(t.spec.shell), from: t, life: B.yamato || t.spec.fixShell ? 7 : 4 });   // 大和の戦いは遠くまで届くように
    // 2つの武器を持つ車両は、撃った時の武器の諸元を弾に持たせる（飛んでいる間に切り替えても変わらない）。連射は下の sec が持つ
    if (t.stash && !t.spec.rapid) B.shells[B.shells.length - 1].alt = t.spec;
    if (t.useMsl) t.mslLeft--;
    if (t.spec.twin) t.side = !t.side;
    // 榴弾に切り替えていれば、弾に持たせる（飛んでいる間に切り替えても変わらない）
    if (t.ammoHe && hand) Object.assign(B.shells[B.shells.length - 1], TK.HE.load(t.spec));
    // 対空機関砲などの連射: 小さい弾を続けて撃つ。人も AI も同じ（改造の威力と装填は同じ割合で掛かる）
    const rapid = t.spec.rapid, base0 = rapid && TK.byId[t.id];
    if (rapid) B.shells[B.shells.length - 1].sec = Object.assign({}, t.spec, { dmg: rapid.dmg * t.spec.dmg / base0.dmg });
    if (g) Object.assign(B.shells[B.shells.length - 1], { atgm: g, guide: true, life: Math.min(g.max / g.speed, 10), start: m.pos.clone(), o: new V3(t.pos.x, m.pos.y, t.pos.z),
      mark: t.ai && t.ai.target || null, part: t.ai && !t.ai.target && t.ai.part || null, err: t.ai ? t.ai.err.clone() : null, last: t.input.aim.clone() });     // 10秒は「ゲームの値」（戦場より長く飛ばさない）
    t.reload = t.reloadMax = t.spec.reload * (aiK(t) ? diff.reload : 1) * (t.skill ? t.skill.reload : 1);
    if (rapid) t.reload = t.reloadMax = rapid.reload * t.spec.reload / base0.reload * (aiK(t) ? diff.reload : 1) * (t.skill ? t.skill.reload : 1);
    if (rapid) { t.reload -= Math.min(t.over || 0, t.reload / 2); t.over = 0; }
    if (isMulti(t)) { t.mainReload = t.mainMax = t.reload; t.gap = t.reload = t.reloadMax = SUB_GAP; }
    if (t.spec.clip) {                       // 弾倉式: 残りがあれば短い間隔で次弾。改造・練度・難しさは長い装填と同じ割合で掛ける
      if (!(t.clip > 0)) t.clip = t.spec.clip.n;
      if (--t.clip > 0) t.reload = t.reloadMax = t.spec.clip.gap * t.reload / TK.byId[t.id].reload;      // 装填の改造も同じ割合で効く
    }
    if (t.spec.charge) {      // ためて撃つ: 続きは短い間隔。撃ち終えたら、撃った数に応じた装填
      const k = t.reload / TK.byId[t.id].reload;
      t.reload = t.reloadMax = --t.volley > 0 ? t.spec.charge.gap * k : t.reload * t.shots / t.spec.charge.max;
    }
    t.recoil = g ? 0 : rapid ? 0.3 : 1;
    // 砲身が建物や地面に食い込んでいるときは、そこで炸裂する
    const base = new V3(0, t.p.deck + t.p.gunY, t.p.tz).applyQuaternion(t.quat).add(t.pos);
    let best = W.rayShell(base, m.pos, t.pos), tank = null, hit = null;
    for (const o of B.tanks) {
      if (o === t) continue;
      const h = hitTank(o, base, m.pos);
      if (h && h.t < best) { best = h.t; tank = o; hit = h; }
    }
    emit('fire', t, m.pos, m.dir);
    if (best <= 1) {
      const sh = B.shells.pop(), point = base.clone().lerp(m.pos, best);
      if (tooNear(sh, point)) dud(sh, point);
      else {
        if (tank && !tank.dead) applyHit(sh, tank, hit, point); else emit('impact', point, tank ? 'armor' : 'ground', sh.from);
        burst(sh, point, tank && tank.team !== sh.from.team ? tank : null);
      }
    }
    return true;
  }

  // ------------------------------------------------ 副砲（spec.subs）: 1基ずつ、近い敵を自分で狙って撃つ。回れるのは前から自分の側の後ろ寄りまで
  const SUB_TURN = 60 * DEG;
  function subs(t, dt, fight) {
    const sp = t.spec.subs;
    for (const m of t.subs) {
      m.reload = Math.max(0, m.reload - dt);
      const pivot = new V3(m.x, m.y + sp.gun, m.z).applyQuaternion(t.quat).add(t.pos), inv = t.quat.clone().invert();
      let best = null, near = sp.range, want = 0, up = 0, goal = null;
      for (const o of fight ? B.tanks : []) {
        if (o.team === t.team || o.dead || o.gone || o.hidden || o.spec.weak) continue;
        const at = new V3(o.pos.x, o.pos.y + o.p.deck * 0.8, o.pos.z), d = pivot.distanceTo(at);
        if (d >= near) continue;
        const tm = d / sp.shell; at.y += 0.5 * G * tm * tm;
        const local = at.clone().sub(pivot).applyQuaternion(inv), yaw = Math.atan2(local.x, local.z), pitch = Math.atan2(local.y, Math.hypot(local.x, local.z));
        if (yaw * m.side < -10 * DEG || yaw * m.side > 150 * DEG || pitch < -12 * DEG || pitch > 25 * DEG) continue;
        if (m.arc && Math.abs(yaw) > m.arc * DEG) continue;           // 前面の固定の砲は正面だけ
        if (W.rayWorld(pivot, new V3(o.pos.x, o.pos.y + o.p.deck, o.pos.z)) < 0.96) continue;          // 建物や丘の陰
        best = o; near = d; want = yaw; up = pitch; goal = at;
      }
      // 角度は自分の側を正にして回す（真後ろをまたいで車体を通らないように）
      const dy = want - m.ty;
      m.ty += clamp(dy, -SUB_TURN * dt, SUB_TURN * dt);
      m.pitch = up;
      if (!best || m.reload > 0 || Math.abs(dy) > 3 * DEG) continue;
      const dir = goal.sub(pivot).normalize(), pos = pivot.clone().addScaledVector(dir, sp.muzzle);
      if (B.tanks.some(o => o !== t && o.team === t.team && !o.gone && hitTank(o, pos, best.pos.clone().setY(best.pos.y + best.p.deck)))) continue;   // 味方が間にいる
      dir.x += (rand() - 0.5) * 0.008; dir.y += (rand() - 0.5) * 0.008; dir.z += (rand() - 0.5) * 0.008;
      unsafe(t);
      B.shells.push({ pos: pos.clone(), vel: dir.clone().normalize().multiplyScalar(sp.shell), from: t, sec: sp, life: 2 });
      m.reload = sp.reload * (aiK(t) ? diff.reload : 1);
      emit('subFire', t, pos, dir);
    }
  }

  // ------------------------------------------------ 多砲塔（spec.subs.manual）: 副砲塔も照準を追い、撃つたびに装填の済んだ砲から1門ずつ撃つ
  const SUB_GAP = 0.3, isMulti = t => !!(t.spec.subs && t.spec.subs.manual);
  // 副砲塔 m から照準 aim を撃つ向き（車体から見た角度）。bear: 射界に入っているか
  function subAim(t, m, aim) {
    const sp = t.spec.subs, pivot = new V3(m.x, m.y + sp.gun, m.z).applyQuaternion(t.quat).add(t.pos), at = aim.clone();
    const tm = pivot.distanceTo(at) / sp.shell; at.y += 0.5 * G * tm * tm;
    const local = at.sub(pivot).applyQuaternion(t.quat.clone().invert()), yaw = Math.atan2(local.x, local.z), pitch = Math.atan2(local.y, Math.hypot(local.x, local.z));
    return { pivot, yaw, pitch, bear: Math.abs(wrap(yaw - m.c)) <= m.h && pitch >= -12 * DEG && pitch <= 25 * DEG };
  }
  function aimSubs(t, dt) {
    t.mainReload -= dt; t.gap -= dt;
    let next = t.mainReload, max = t.mainMax;
    for (const m of t.subs) {
      m.reload -= dt;
      const a = subAim(t, m, t.input.aim), want = clamp(wrap(a.yaw - m.c), -m.h, m.h), now = wrap(m.ty - m.c);    // 射界の中だけを通って回る
      m.ty = wrap(m.c + now + clamp(m.h >= Math.PI - 0.01 ? wrap(want - now) : want - now, -SUB_TURN * dt, SUB_TURN * dt));
      m.pitch = clamp(a.pitch, -12 * DEG, 25 * DEG);
      m.aligned = a.bear && Math.abs(wrap(a.yaw - m.ty)) < 3 * DEG;
      if (!m.mg && m.aligned && m.reload < next) { next = m.reload; max = m.max; }
    }
    t.reload = Math.max(0, t.gap, next); t.reloadMax = t.gap > next ? SUB_GAP : max;      // 画面と AI は「次の1発」までを見る
  }
  // 次に撃つ砲: 狙いが合っていて、いちばん前に装填が終わったもの。どれも合っていなければ主砲。副砲塔はその要素、主砲は null、無ければ undefined
  function nextGun(t) {
    let gun, r = 1e-9;
    if (t.mainReload <= 0 && t.off < 0.05) { gun = null; r = t.mainReload; }
    for (const m of t.subs) if (!m.mg && m.aligned && m.reload <= 0 && m.reload < r) { gun = m; r = m.reload; }
    return gun === undefined && t.mainReload <= 0 ? null : gun;
  }
  function fireSub(t, m) {
    unsafe(t);
    const sp = t.spec.subs, base = TK.byId[t.id];          // 改造と乗員の分は、主砲と同じ割合で掛ける
    m.reload = m.max = sp.reload * (aiK(t) ? diff.reload : 1) * (t.skill ? t.skill.reload : 1) * t.spec.reload / base.reload;
    t.gap = t.reload = t.reloadMax = SUB_GAP;
    const dir = new V3(Math.sin(m.ty) * Math.cos(m.pitch), Math.sin(m.pitch), Math.cos(m.ty) * Math.cos(m.pitch)).applyQuaternion(t.quat);
    const pos = new V3(m.x, m.y + sp.gun, m.z).applyQuaternion(t.quat).add(t.pos).addScaledVector(dir, sp.muzzle);
    const k = t.isPlayer || t.human || B.versus ? 0.0015 : 0.004;
    dir.x += (rand() - 0.5) * k; dir.y += (rand() - 0.5) * k; dir.z += (rand() - 0.5) * k;
    const sec = { dmg: sp.dmg * t.spec.dmg / base.dmg, pen: sp.pen * t.spec.pen / base.pen, cal: sp.cal, rico: sp.rico, manual: true };      // manual: 人が狙って撃つ砲（陸上大和にも効く）
    B.shells.push({ pos: pos.clone(), vel: dir.clone().normalize().multiplyScalar(sp.shell), from: t, sec, life: 4 });
    emit('subFire', t, pos, dir);
    return true;
  }
  // 画面の印: 砲ごとの装填の残り、照準が射界に入っているか、向き終わったか（主砲、副砲の順）。多砲塔でなければ null
  function guns(t) {
    if (!isMulti(t)) return null;
    return [{ reload: t.mainReload, bear: true, aligned: t.off < 0.05 }].concat(t.subs.filter(m => !m.mg).map(m => {
      const a = subAim(t, m, t.input.aim);
      return { reload: m.reload, bear: a.bear, aligned: a.bear && Math.abs(wrap(a.yaw - m.ty)) < 3 * DEG };
    }));
  }

  // ------------------------------------------------ 当たり判定
  // 線分 a→b が戦車の車体か砲塔に当たるか。当たれば {t, face, part, sign, dir}
  const _a = new V3(), _b = new V3();
  function slabHit(a, b, min, max) {
    let t0 = 0, t1 = 1, axis = -1, sign = 0;
    for (let i = 0; i < 3; i++) {
      const p = a.getComponent(i), d = b.getComponent(i) - p;
      if (Math.abs(d) < 1e-9) { if (p < min[i] || p > max[i]) return null; continue; }
      let u = (min[i] - p) / d, v = (max[i] - p) / d, s = -1;
      if (u > v) { const w = u; u = v; v = w; s = 1; }
      if (u > t0) { t0 = u; axis = i; sign = s; }
      if (v < t1) t1 = v;
      if (t0 > t1) return null;
    }
    if (axis < 0) return null;
    const dir = b.clone().sub(a).normalize();
    const face = axis === 2 ? (sign > 0 ? 'front' : 'rear') : axis === 0 ? 'side' : 'top';
    return { t: t0, face, sign, dir };     // dir は戦車（砲塔）から見た弾の向き
  }
  function hitTank(t, a, b, pad = 0) {      // pad: 太い榴弾のかすりを見るときの余裕(m)
    if (t.gone) return null;                                  // 片付けた残骸は弾も通る
    if (t.riding) return TK.trainRide.hit(t, a, b, pad);          // 装甲列車の乗り手は、列車の箱で受ける
    const s = t.spec, p = t.p;
    const cx = t.pos.x, cz = t.pos.z;
    // 遠い線分は先に捨てる
    const abx = b.x - a.x, abz = b.z - a.z, L2 = abx * abx + abz * abz;
    const u = L2 > 0 ? clamp(((cx - a.x) * abx + (cz - a.z) * abz) / L2, 0, 1) : 0;
    if (Math.hypot(a.x + abx * u - cx, a.z + abz * u - cz) > s.L + pad) return null;
    _qa.copy(t.quat).invert();
    _a.copy(a).sub(t.pos).applyQuaternion(_qa); _b.copy(b).sub(t.pos).applyQuaternion(_qa);
    let best = slabHit(_a, _b, [-s.W / 2 - pad, 0.1 - pad, -s.L / 2 - pad], [s.W / 2 + pad, p.deck + pad, s.L / 2 + pad]);
    if (best) best.part = 'hull';
    if (s.ends) {                                              // ドーラの前後の低い台車（中央の高い車体より長い）
      const e = slabHit(_a, _b, [-s.W / 2, 0.1, -s.ends[0]], [s.W / 2, s.ends[1], s.ends[0]]);
      if (e && (!best || e.t < best.t)) { best = e; best.part = 'hull'; }
    }
    if (p.cab) {                                               // 車体の上に立つ運転台（自走砲のトラックや前の張り出し）
      const c = slabHit(_a, _b, pad ? p.cab[0].map(v => v - pad) : p.cab[0], pad ? p.cab[1].map(v => v + pad) : p.cab[1]);
      if (c && (!best || c.t < best.t)) { best = c; best.part = 'hull'; }
    }
    const off = new V3(0, p.deck, p.tz);
    const ta = _a.clone().sub(off).applyAxisAngle(_up, -t.ty), tb = _b.clone().sub(off).applyAxisAngle(_up, -t.ty);
    // 砲塔の箱: Blender 製は形から測った範囲、簡易版は寸法表から
    const [tl, tw] = s.m.ts;
    const min = p.box ? [p.box[0][0], 0, p.box[0][2]] : [-tw / 2, 0, -tl / 2], max = p.box ? [p.box[1][0], p.th + 0.15, p.box[1][2]] : [tw / 2, p.th + 0.15, tl / 2];
    const h = slabHit(ta, tb, pad ? min.map(v => v - pad) : min, pad ? max.map(v => v + pad) : max);
    if (h && !t.turretOff && (!best || h.t < best.t)) { best = h; best.part = 'turret'; }   // 吹き飛んだ砲塔には当たらない
    return best;
  }

  // 当たった装甲板の外向きの法線（傾きつき）。side は当たった側（sign）で左右が決まる
  function plateNormal(face, sign, slope) {
    const c = Math.cos(slope), s = Math.sin(slope);
    if (face === 'top') return new V3(0, 1, 0);
    if (face === 'front') return new V3(0, s, c);
    if (face === 'rear') return new V3(0, s, -c);
    return new V3(sign > 0 ? c : -c, s, 0);
  }
  // 弾が板に当たった結果。cos は弾の向きと板の法線のなす角の cos、roll は 0〜1 の乱数（貫徹のばらつき）
  //   跳弾: 法線から測った角度が車両の時代の限界（WW2 70°・冷戦 75°・現代 80°）を超え、口径が板の3倍未満
  //   貫徹: 貫徹×(0.85〜1.15) ÷ (厚さ÷cos) が 1 以上で全ダメージ、0.72 超で4割、それ未満は弾かれる
  function outcome(s, d, part, face, cos, roll, he) {      // he: 榴弾は跳ねずにその場で炸裂する
    const pl = d.plates[part][face];
    const deg = Math.acos(Math.min(1, cos)) / DEG;
    const rico = !he && deg > s.rico && s.cal < pl.mm * 3;
    const armor = pl.mm / Math.max(0.15, cos);
    const ratio = s.pen * (0.85 + roll * 0.3) / armor;
    let dmg, kind;
    if (!rico && ratio >= 1) { kind = 'pen'; dmg = s.dmg * (face === 'rear' ? 1.35 : face === 'side' ? 1.15 : 1); }
    else if (!rico && ratio > 0.72) { kind = 'partial'; dmg = s.dmg * 0.4; }
    else { kind = 'bounce'; dmg = s.dmg * 0.1 + (d.baseHp || d.hp) * (face === 'front' ? 0.025 : face === 'side' ? 0.065 : 0.1); }   // どんな相手にも少しは効く（実車どおりでは抜けない組み合わせがあるため、前は旧 1.2% から 2.5% に）
    if (B.strict && kind === 'bounce') dmg = 1;     // 史実モードは、弾かれた弾は1だけ（4割の当たり、榴弾の爆風と砲撃はそのまま）
    return { kind, dmg, rico, armor, deg };
  }
  // 水平に飛んできた弾が正面から当たったときの結果（確認用）
  function expect(s, d, part, face) {
    const pl = d.plates[part][face];
    return outcome(s, d, part, face, face === 'top' ? 1 : Math.cos(pl.slope), 0.5);
  }
  // 撃破のとき砲塔が吹き飛ぶか（約3回に1回）。見た目用なので乱数は使わない（使うと以後の展開が変わる）
  const blowsOff = (t, at) => t.id !== 'truck' && !t.spec.noBlow && !t.spec.rail && !t.spec.weak && Math.abs(Math.round(at.x * 97 + at.z * 53 + B.time * 31)) % 3 === 0;
  // 敵の履帯: 足回り（車体の下の方の、左右の端）に当てた弾の威力がたまると切れて、その場から動けなくなる（砲は撃てる）
  //  装甲で弾かれた弾も数える。装輪車・要塞砲・列車は切れない（味方と人の戦車は下の canCut）。切れた直後の1回だけ true
  // 味方と人の履帯が切れるのは、8対8の難易度300以上だけ（敵の車両はいつでも切れる）
  const canCut = t => TK.evenMatch || t.team !== 0 && !t.human || !!(B.versus && B.mission && B.mission.gz >= 300);
  const TRACK_HP = 0.3;                                     // 切れるまでにためる威力（耐久に対する割合）
  function hitTrack(t, s, hit, point) {
    const p = t.spec;
    if (p.fly || t.cut || t.riding || cfg.vs || cfg.even || t.crossing || !canCut(t) || p.wheels || p.fixed || p.rail || p.weak || hit.part !== 'hull' || hit.face === 'top') return false;
    const lp = point.clone().sub(t.pos).applyQuaternion(t.quat.clone().invert());
    if (lp.y > t.p.deck * 0.7 || Math.abs(lp.x) < p.W / 2 - Math.min(0.66, p.W * 0.17) * 1.5) return false;
    t.trackDmg = (t.trackDmg || 0) + s.dmg;
    if (t.trackDmg < p.hp * TRACK_HP) return false;
    t.cut = lp.x > 0 ? 'L' : 'R';                           // +x が左
    return true;
  }
  function applyHit(shell, t, hit, point) {
    const from = shell.from, s = shell.alt || shell.sec || from.spec;      // 副砲の弾は副砲の威力と貫徹。alt は切り替えた榴弾
    if (t.team === from.team) { emit('impact', point, 'armor', from); return; }   // 味方撃ちは無効（榴弾は爆風だけ受ける: burst）
    if (s.flat) {                                             // ヘリと対空砲の弾幕: 装甲に関係なく少しだけ削る
      const d = Math.max(1, Math.round(s.flat * (aiK(from) ? diff.dmg : 1) * (t.riding ? TK.trainMode.CFG.armor : 1)
        * (t.spec.fly && isAA(from) ? aaBonus(from) : 1) * (from.spec.fly && isAA(t) ? TK.AA_GUARD || AA_GUARD : 1)));
      if (coreHit(t, from, d, { face: hit.face, part: hit.part })) { emit('impact', point, 'armor', from); return; }
      credit(t, from, d); t.hp -= d; t.lastHitBy = from; t.lastHitAt = B.time;
      if (t.ai) { t.ai.hitBy = from; }
      emit('impact', point, 'armor', from);
      emit('hit', t, from, { kind: 'pen', dmg: d, face: hit.face, part: hit.part, armor: 0, deg: 0, point: point.clone(), way: shell.vel.clone().normalize(), cal: s.cal });
      if (t.hp <= 0) killed(t, from, false);
      return;
    }
    const pl = t.spec.plates[hit.part][hit.face];
    const cos = Math.abs(hit.dir.dot(plateNormal(hit.face, hit.sign, pl.slope)));
    const he = !t.spec.weak && !shell.sec && heOf(from);      // ドーラは元の規則のまま（跳ねる・下限なし）
    // ガトリングの回り切った連射: 同じ面に現代の主力戦車の砲が当たった時の結果を使い、撃つ間隔の分だけに割る（下の dmg の所）
    const G = shell.hot && !t.spec.fly && !t.spec.weak ? TK.special.GATLING : null;
    const r = outcome(G ? Object.assign({}, s, { pen: G.ref.pen * shell.power, dmg: G.ref.dmg * shell.power, cal: G.ref.cal }) : s, t.spec, hit.part, hit.face, cos, rand(), he);
    // ドーラは、遠くからでは抜けず、弾かれた弾の削りもない
    if (t.spec.weak && (r.kind === 'bounce' || TK.dora.far(from, t))) { emit('impact', point, 'bounce', from); emit('hit', t, from, { kind: 'bounce', dmg: 0, face: hit.face, part: hit.part, armor: Math.round(r.armor), deg: Math.round(r.deg), point: point.clone(), way: shell.vel.clone().normalize(), cal: s.cal }); return; }
    let kind = r.kind;
    let dmg = r.kind === 'pen' ? r.dmg * (0.85 + rand() * 0.3) : r.dmg;
    // 榴弾は抜けなくても、爆風の中心の威力より下がらない
    if (he && kind !== 'pen') { kind = 'partial'; dmg = Math.max(dmg, s.dmg * he.k); }
    if (shell.he && kind === 'pen') dmg *= 0.7;      // 切り替えた榴弾は、相手が1両なら徹甲弾より弱い。周りへの爆風で稼ぐ
    if (aiK(from)) dmg *= diff.dmg;
    if (t.riding) dmg *= TK.trainMode.CFG.armor;
    if (t.spec.weak && from.spec.oldK && !shell.sec) dmg *= from.spec.oldK;      // ドーラにも史実換算の威力は使わない（1発で壊れる）
    if (t.spec.weak && hit.part === 'turret' && hit.face === 'front') {       // 砲の基部に正面から当てると大ダメージ
      const lp = point.clone().sub(t.pos).applyQuaternion(t.quat.clone().invert()), k = TK.dora.BASE;
      if (Math.abs(lp.x) < k.x && lp.y < t.p.deck + k.h) dmg *= 2;
    }
    const weak = from.old && kind === 'bounce';         // 旧式の大群が撃って弾かれた弾は、いつもの弾かれの2割（下限は1）
    if (weak) dmg *= OLD.bounce;
    const fast = !!(shell.sec && s.rapid) && !shell.chip;      // 連射の弾（ガトリングは削り方が別）。弾かれたら0、抜けた時の下限は1
    if (fast && s.rapid.thin && kind === 'pen' && !t.spec.fly && s.pen >= r.armor * 2) dmg *= s.rapid.thin;      // 貫徹に余裕がある薄い装甲には、威力が増す
    const raw = dmg;
    dmg = fast ? kind === 'bounce' ? 0 : Math.max(kind === 'pen' && !t.riding ? 1 : 0, Math.floor(dmg + rand())) : (B.strict || s.mgOnly || shell.sec && s.rapid) && kind === 'bounce' ? 1 : Math.max(weak ? 1 : 2, Math.round(dmg));      // 下限は2。連射は1発が小さいので、端数は確率で切り上げる（威力の改造が消えないように）
    if (G) dmg = Math.floor(raw * G.atK * shell.ival / G.ref.reload + rand());      // 端数は確率で切り上げる
    else if (shell.part) dmg = Math.floor(raw * shell.part + rand());      // 出し続ける光線
    else if (shell.chip && kind === 'bounce' && rand() > shell.chip) dmg = 0;      // ガトリングの弾かれた弾は、ときどきだけ削る
    // 戦車砲が当たれば、ヘリは一撃（速い型の機体は、防御の改造で耐える回数が増える）
    if (t.spec.fly && !shell.sec && s.cal >= 57) { kind = 'pen'; const n = TK.heli.full(t) ? (t.spec.heliTough || 0) + (TK.byId[t.id].heliBase || 0) : 0; dmg = n ? Math.ceil(t.spec.hp / (n + 1)) : t.hp; }
    // 最大まで溜めたプラズマ弾の直撃は、装甲に関係なく一撃（固定の砲台・列車・司令部・超重戦車は除く。そちらは普通の計算）
    if (shell.plasma >= 0.999 && !t.spec.fly && !t.spec.fixed && !t.spec.rail && !t.spec.weak && (!t.spec.crusher || t.id === 'betelgeuse') && !t.riding && t.core === undefined && !t.hq && t.team !== from.team) { kind = 'pen'; dmg = t.hp; }
    // ノヴァキャノンは装甲に関係なく一撃（固定の砲台・列車とその乗り手・司令部・ドーラは除く。そちらは普通の計算で、司令部とドーラには元の威力）
    if (shell.nova && !t.spec.fixed && !t.spec.rail && !t.spec.weak && !t.riding && t.core === undefined && !t.hq) { kind = 'pen'; dmg = t.hp; }
    if (t.spec.fly && isAA(from)) dmg = Math.round(dmg * aaBonus(from));      // 対空の車両と対空砲は、ヘリに特攻
    if (from.spec.fly && isAA(t)) dmg = Math.max(1, Math.round(dmg * (TK.AA_GUARD || AA_GUARD)));
    if (t.spec.fly && from.id === 'gatling') dmg = Math.floor(dmg * 1.1 + rand());      // ガトリングはヘリに1.1倍（端数は確率で切り上げる。2027-01-02）
    if (coreHit(t, from, dmg, { face: hit.face, part: hit.part, point: point.clone() })) { emit('impact', point, kind, from); return; }
    credit(t, from, dmg);
    t.hp -= dmg;
    if (shell.supp) t.supp = B.time + shell.supp;      // ガトリングの制圧
    const cut = t.hp > 0 && hitTrack(t, shell.part ? Object.assign({}, s, { dmg: s.dmg * shell.part }) : s, hit, point);
    if (t.ai && !t.dead) { t.ai.hitBy = from; t.ai.think = Math.min(t.ai.think, 0.3); }
    t.lastHitBy = from; t.lastHitAt = B.time;                             // 仲間が隊長を守るのに使う
    emit('impact', point, kind, from);
    emit('hit', t, from, { cut, kind, dmg, face: hit.face, part: hit.part, rico: r.rico, armor: Math.round(r.armor), deg: Math.round(r.deg), point: point.clone(), way: shell.vel.clone().normalize(), cal: s.cal });
    if (t.hp <= 0) killed(t, from, kind === 'pen' && blowsOff(t, point));
  }

  // ロケット弾: 当たった所で炸裂して、まわりの相手側を削る
  function rocketBurst(sh, point) {
    const b = sh.sec.blast, from = sh.from;
    emit('burst', from, point.clone(), b.r);
    if (B.ambush) TK.ambush.clear(point.x, point.z, b.r);
    if (B.state !== 'fight') return;
    craft(point, b.r * 0.6, 3, from);
    const origin = point.clone().setY(point.y + 0.6);
    for (const t of B.tanks.slice()) {
      if (t.dead || t.gone || t.team === from.team) continue;
      const d = splashDist(t, point);
      if (d <= b.r && reaches(origin, t)) damage(t, from, b.dmg * (1 - 0.4 * d / b.r));
    }
  }
  function updateShells(dt) {
    for (let i = B.shells.length - 1; i >= 0; i--) {
      const sh = B.shells[i];
      const a = sh.pos.clone();
      let grazed = false;
      if (sh.guide && (sh.from.dead || Math.abs(sh.from.v) > LOSE)) sh.guide = false;
      if (sh.guide) guide(sh, dt); else if (!sh.rocket) sh.vel.y -= G * dt;
      sh.pos.addScaledVector(sh.vel, dt);
      sh.life -= dt;
      const trace = sweep(sh.from, a, sh.pos, sh.sec), { tank, hit, ship, onShip } = trace;
      let best = trace.best;
      grazed = trace.grazed;
      for (const w of W.pierce(a, sh.pos, best)) { emit('impact', a.clone().lerp(sh.pos, w.t), 'ground', sh.from); if (!w.hurt) emit('wreck', w.o); }
      if (best <= 1) {
        const point = a.lerp(sh.pos, best);
        if (!tank && !onShip) craft(point, 0.4, craftPower((sh.sec || sh.alt || sh.from.spec).cal), sh.from);
        if (sh.rocket) rocketBurst(sh, point);
        else if (tooNear(sh, point)) dud(sh, point);
        else if (grazed) { emit('impact', point, 'armor', sh.from); burst(sh, point, null); }
        else {
          if (onShip) { if (sh.sec && !sh.sec.rapid && !sh.sec.manual) emit('impact', point, 'armor', sh.from); else TK.landship.applyHit(sh, ship, point); }
          else if (tank && !tank.dead) applyHit(sh, tank, hit, point);
          else emit('impact', point, tank ? 'armor' : 'ground', sh.from);
          burst(sh, point, !onShip && tank && tank.team !== sh.from.team ? tank : null);   // 大和の部位には爆風を入れない
          if (B.ambush && !tank && !onShip) TK.ambush.clear(point.x, point.z, (sh.sec || sh.alt || sh.from.spec).cal >= 57 ? 3.5 : 1.5);
        }
        if (sh.boom) TK.special.boom(sh, point, onShip ? null : tank, SP);      // プラズマ弾の爆発
        B.shells.splice(i, 1);
      } else if (sh.life <= 0) B.shells.splice(i, 1);
    }
  }

  // ------------------------------------------------ 移動
  function drive(t, dt) {
    const s = t.spec, inp = t.input;
    const thr = t.cut ? 0 : clamp(inp.throttle, -1, 1), str = t.cut ? 0 : clamp(inp.steer, -1, 1);      // 履帯が切れたら走れも回れもしない
    const slope = (W.height(t.pos.x + Math.sin(t.heading) * 3, t.pos.z + Math.cos(t.heading) * 3) - W.height(t.pos.x - Math.sin(t.heading) * 3, t.pos.z - Math.cos(t.heading) * 3)) / 6;
    const top = (W.onRoad(t.pos.x, t.pos.z) ? s.speedRoad : s.speed) * (t.load || 1) * (s.charge && t.charge > 0 ? s.charge.slow : 1);      // charge: ためている間は遅い      // load: 荷物（ビーコン）を持つと遅い
    const want = thr * top * W.slow(t.pos.x, t.pos.z, s.wheels) * (thr < 0 ? 0.55 : 1) * clamp(1 - slope * Math.sign(thr) * 1.3, 0.45, 1.2) * (1 - Math.abs(str) * 0.25);
    const acc = (Math.abs(want) < Math.abs(t.v) || want * t.v < 0 ? s.brake : s.accel * (Math.abs(t.v) < 2 ? 1.3 : 1)) * dt;
    t.v += clamp(want - t.v, -acc, acc);
    // 車体の旋回も少しずつ速くなり、少しずつ止まる
    t.yaw = (t.yaw || 0) + clamp(str * s.turn - (t.yaw || 0), -s.turnAcc * dt, s.turnAcc * dt);
    t.heading = wrap(t.heading - t.yaw * dt);               // 右に倒すと右へ回る
    // 履帯が進んだ距離（左右別。右へ回ると左が速い。その場旋回では逆向き）。表示で履帯を回すのに使う
    const half = t.spec.W * 0.42;
    t.trackL = (t.trackL || 0) + (t.v + t.yaw * half) * dt; t.trackR = (t.trackR || 0) + (t.v - t.yaw * half) * dt;
    const before = t.pos.clone();
    t.pos.x += Math.sin(t.heading) * t.v * dt; t.pos.z += Math.cos(t.heading) * t.v * dt;
    if (s.crusher) W.crush(t.pos.x, t.pos.z, t.radius, t.heading, true);      // 押し返される前に潰す
    if (s.sp === 'drill' && !(B.net && B.net.guest)) TK.special.bore(t, SP);      // ドリルは前の家・塀を突き破る
    const giant = t.id === 'ratte_p';
    // 壁にこすっただけでは遅くしない。正面からぶつかるほど強く減速する
    const hitAt = pushBody(t, giant);
    if (hitAt) { const head = Math.abs(hitAt.x * Math.sin(t.heading) + hitAt.z * Math.cos(t.heading)) / (Math.hypot(hitAt.x, hitAt.z) || 1); t.v *= Math.pow(1 - 0.12 * head * head, dt * 60); }
    for (const o of B.tanks) {
      if (o === t || o.gone || o.spec.fly || o.riding) continue;
      const dx = t.pos.x - o.pos.x, dz = t.pos.z - o.pos.z, d = Math.hypot(dx, dz), min = (t.radius + o.radius) * 0.92;
      if (d < min && d > 1e-4) {
        if (s.sp === 'drill') { TK.special.ram(t, o, SP); if (o.gone) continue; }      // ドリルの体当たり（倒した相手と残骸は消える）
        if (s.crusher && o.dead && !(o.down > 0) && o.core === undefined) { if (!(B.net && B.net.guest)) { o.gone = true; emit('remove', o); } continue; }      // 通信のゲストはホストの知らせで消す      // 残骸は轢き潰す
        if (t.id === 'ratte_p' && o.id !== 'ratte_p' && !o.dead && !o.spec.fixed && !o.spec.rail) continue;      // 自分で乗るラーテは押し返されない（相手のほうが避ける）
        let k = (min - d) / d * (o.dead || o.cut || o.spec.fixed || o.spec.rail ? 1 : 0.5);   // 要塞砲と列車は押しても動かない
        // 固定地図: 工兵のトラックは味方に道を譲らせる
        if (B.map && o.team === t.team) { if (o.unit && o.unit.role === 'truck' && !o.dead && t.id !== 'truck') k = (min - d) / d; else if (t.unit && t.unit.role === 'truck' && !o.dead && o.id !== 'truck' && !o.spec.fixed) continue; }
        if (!t.cut) { t.pos.x += dx * k; t.pos.z += dz * k; } t.v *= 0.92;
      }
    }
    pushBody(t, giant);
    if (B.mission && B.mission.train) TK.trainRide.push(t);
    t.moved = Math.hypot(t.pos.x - before.x, t.pos.z - before.z);
    if (Math.abs(t.v) > 1) W.crush(t.pos.x, t.pos.z, t.radius, t.heading);
    orient(t);
  }

  // ------------------------------------------------ AI
  function eye(t) { return new V3(t.pos.x, t.pos.y + t.spec.H * 0.92, t.pos.z); }
  // B.sight=[味方, 敵]: その勢力の AI が見つけられる距離（史実の砂嵐と熱線映像の差。地図の sight）
  function canSee(a, b) { return !(B.sight && a.pos.distanceTo(b.pos) > B.sight[a.team]) && W.rayWorld(eye(a), eye(b)) > 1; }
  function think(t) {
    const ai = t.ai;
    let best = null, score = 1e9;
    for (const o of B.tanks) {
      if (o.dead || o.team === t.team || o.hidden || o.safeUntil > B.time) continue;                // 隠れている待ち伏せの敵は狙えない
      const air = o.spec.fly && !t.spec.rapid && !t.spec.fly ? 1.8 : o.spec.fly && t.spec.rapid && TK.smartAI.unit(t, B, 'rapid') ? 0.5 : 1;       // 戦車は地上の敵を先に、8対8の機関砲車はヘリを先に狙う
      const d = t.pos.distanceTo(o.pos), vis = d < 260 && canSee(t, o);
      const sc = d * (vis ? 1 : 2.6) * (t.spec.atgm && d < t.spec.atgm.min + 12 ? 3 : 1) * (o === ai.target ? 0.75 : 1) * (o === ai.hitBy ? 0.6 : 1) * (o === t.focus ? (o.core === undefined ? 0.4 : 0.15) : o.core === undefined ? 1 : 3) * (0.85 + rand() * 0.3) * (t.smart ? TK.smartAI.pref(t, o, B) : 1) * (t.rival ? TK.rivals.pref(t, o, B) : 1) * air;
      // 8人戦: 指揮の的でなければ、もう3両以上が狙っている相手は後回し
      const crowd = B.mission && o !== t.focus && !o.hq && o.core === undefined && TK.front.KINDS[B.mission.kind] ? B.tanks.reduce((n, m) => n + (m !== t && !m.dead && m.team === t.team && m.ai && m.ai.target === o ? 1 : 0), 0) : 0;
      const sc2 = sc * (1 + Math.max(0, crowd - 2) * 0.3) * TK.depress.penalty(t, o, B);
      if (sc2 < score) { score = sc2; best = o; }
    }
    const same = best === ai.target;
    if (best !== ai.target) { ai.target = best; ai.seen = 0; }
    if (!best) return;
    const d = t.pos.distanceTo(best.pos);
    // 仲間（キャンペーン）は難しさに関係なく、本人の腕前で狙う
    const jitter = (t.skill ? DIFF.normal.err * t.skill.aim : diff.err) * (1 + d / 90) * (t.team === 0 && !t.duelAI && !B.versus ? 1.1 : 1);
    if (!(t.smart && same)) ai.err.set((rand() - 0.5) * jitter, (rand() - 0.4) * jitter * 0.45, (rand() - 0.5) * jitter);   // 強いAIは同じ相手なら撃つたびに詰めた狙いを捨てない
    // 行き先：相手から少し離れた横。見えないときは相手の方へ詰める
    const want = canSee(t, best) ? 55 + t.spec.armor[0] * 0.02 + (ai.side + 1) * 18 : 12;
    const ang = Math.atan2(t.pos.x - best.pos.x, t.pos.z - best.pos.z) + ai.side * (0.35 + rand() * 0.4);
    ai.goal.set(best.pos.x + Math.sin(ang) * want, 0, best.pos.z + Math.cos(ang) * want);
    ai.goal.x = clamp(ai.goal.x, -W.WIDE + 8, W.WIDE - 8); ai.goal.z = clamp(ai.goal.z, -W.HALF + 8, W.HALF - 8);
    if (t.smart) TK.smartAI.goal(t, best, B, want);         // 回り込み・挟み撃ち・陰へ下がる
    // 拠点防衛などで攻めてくる敵: 目標が遠いうちは目指す地点（goalPoint）へ向かう
    if (t.goalPoint && d > (t.goalNear ?? 110)) ai.goal.set(t.goalPoint.x + ai.side * 12 + (rand() - 0.5) * 10, 0, t.goalPoint.z + (rand() - 0.5) * 10);
    // 指揮役の AI（enemy/tactics.js）の行き先: 敵がすぐ近くにいる間は、目の前の撃ち合いを先に
    if (t.tac && d > 35) { ai.goal.set(t.tac.x, 0, t.tac.z); if (ai.cover && TK.smartAI.unit(t, B, 'angle')) { ai.cover = null; if (TK.roles) TK.roles.count('angle', t); } }      // 指揮役の行き先へ向かうときは陰にいないので、車体を斜めに構える
    if (TK.roles) TK.roles.goal(t, best, B);               // 車両の特徴ごとの動き（enemy/roles.js）
    if (TK.trench) TK.trench.goal(t, best, B);             // 塹壕戦: 土のうに車体を隠す（enemy/trench.js）
    if (t.rival) TK.rivals.goal(t, best, B);               // ライバル敵の癖
    // キャンペーンの敵は陣地を守る: 撃たれるか、相手が陣地の近くへ来るまでは陣地から 60m 以上出ない
    if (t.home && !ai.hitBy && best.pos.distanceTo(t.home) > 150) {
      const g = ai.goal, hx = g.x - t.home.x, hz = g.z - t.home.z, hd = Math.hypot(hx, hz);
      if (hd > 60) { g.x = t.home.x + hx / hd * 60; g.z = t.home.z + hz / hd * 60; }
    }
    // 迎撃戦の護衛: 守る相手（砲・トラック）のそば（40m）を離れない。砲の護衛は、相手が80m以内に来たら向かっていく
    if (t.guard) {
      let gun = null;
      for (const o of t.guard) if (!o.dead && (!gun || t.pos.distanceTo(o.pos) < t.pos.distanceTo(gun.pos))) gun = o;
      if (!gun) { t.guard = null; t.goalPoint = B.lead.pos; }
      else if (!t.leash || best.pos.distanceTo(gun.pos) > t.leash) {
        const g = ai.goal, hx = g.x - gun.pos.x, hz = g.z - gun.pos.z, hd = Math.hypot(hx, hz);
        if (hd > 40) { g.x = gun.pos.x + hx / hd * 40; g.z = gun.pos.z + hz / hd * 40; }
      }
    }
    if (t.amb) TK.ambush.goal(t);                           // 待ち伏せ中はその場で撃つ
  }
  // 進む向きに障害物や残骸がないか。残骸は近づく向きだけを塞がりと見る（接触していても離れる向きには出られる）
  function clearAhead(t, h, len, wrecks) {
    for (let d = 4; d <= len; d += 3.5) {
      const x = t.pos.x + Math.sin(h) * d, z = t.pos.z + Math.cos(h) * d;
      if (W.blocked(x, z, t.radius * 0.8) || TK.nav && TK.nav.mined(t, x, z)) return false;
      for (const o of wrecks) {
        const gap = Math.hypot(x - o.pos.x, z - o.pos.z);
        if (gap < (t.radius + o.radius) * 0.92 + 0.6 && gap < Math.hypot(t.pos.x - o.pos.x, t.pos.z - o.pos.z)) return false;
      }
    }
    return true;
  }
  // 8対8の仲間は、敵と同じ思考（runAI・spgAI）で動く。ほかのモードは隊長に付く仲間のAI（campaign/squad.js）
  function role(t) {
    const core = !!(B.mission && TK.front.duel(B.mission.kind)) && !TK.oldAllies;
    if (core === !!t.duelAI) return;
    t.duelAI = core; t.ai.free = !core; t.ai.near = core ? undefined : 5; t.ai.think = 0;
  }
  function runAI(t, dt) {
    const ai = t.ai;
    ai.think -= dt;
    if (ai.think <= 0 || (ai.target && ai.target.dead)) {
      think(t); ai.think = (1.2 + rand() * 1.2) * (t.skill ? t.skill.react : 1) * (t.smart ? 0.6 : 1);
      if (B.mission && t.crew === 'player' && !t.standIn) TK.missions.botGoal(t);       // 確認スクリプトで自分の車両を AI が動かすときだけ
    }
    if (t.haul && t.tac) ai.goal.set(t.tac.x, 0, t.tac.z);      // ビーコンを拾う・運ぶ車両は、撃ち合いで行き先を変えない
    if (t.rush) TK.foes.rushGoal(t, dt, B);                 // 迎撃戦の突撃（回り込み中は、止まって撃つ動きをしない）
    else if (t.spec.foe === 'wheeled' && (t.team === 1 || t.duelAI) && !t.guard && !t.haul) TK.foes.wheeledGoal(t, dt, B);    // 護衛の装甲車は持ち場を離れない
    steer(t, dt);
  }
  // 目標（ai.target）と行き先（ai.goal）に向けて、照準・移動・引っかかりの処理をする。
  // ai.free（キャンペーンの仲間）のときは目標がなくても行き先へ進み、着いたら ai.face の向きにそろえる
  function steer(t, dt) {
    const ai = t.ai, inp = t.input;
    const o = ai.target;
    if (!o && !ai.free && !t.haul) { inp.throttle = 0; inp.steer = 0; inp.fire = false; return; }
    if (!o) {
      ai.seen = 0; ai.ready = false; inp.fire = false;
      if (!Number.isFinite(ai.face)) ai.face = t.heading;
      inp.aim.set(t.pos.x + Math.sin(ai.face) * 80, t.pos.y + 2, t.pos.z + Math.cos(ai.face) * 80);
    } else {
    ai.check -= dt;
    if (ai.check <= 0) { ai.vis = canSee(t, o); ai.check = 0.2; }
    ai.seen = ai.vis ? ai.seen + dt : 0;

    // 照準：車体の中ほどと砲塔の間を狙う
    inp.aim.set(o.pos.x, o.pos.y + o.p.deck * 0.95, o.pos.z);
    if (t.smart) TK.smartAI.aim(t, o, inp.aim);            // 抜ける所（車体か砲塔）を狙う
    // 8対8の「履帯を狙う」性格（AI の約3割）: 相手の側面が見えている間は、足回りを撃って止めに行く
    if (B.versus && t.hunter === undefined) t.hunter = rand() < 0.3;
    if (t.hunter && !cfg.vs && !cfg.even && !o.riding && !o.cut && !o.spec.fly && !o.spec.wheels && !o.spec.fixed && !o.spec.rail && o.core === undefined && canCut(o) &&
      Math.abs(Math.sin(Math.atan2(t.pos.x - o.pos.x, t.pos.z - o.pos.z) - o.heading)) > 0.7 &&
      W.rayWorld(eye(t), new V3(o.pos.x, o.pos.y + o.p.deck * 0.35, o.pos.z)) >= 0.96) inp.aim.set(o.pos.x, o.pos.y + o.p.deck * 0.35, o.pos.z);      // 低い壁の裏なら狙わない
    if (t.aimTurret || ai.over) inp.aim.y = o.pos.y + o.p.deck + o.p.th * 0.5;      // 車体が土のうに隠れた相手は砲塔
    TK.depress.aim(t, o, inp.aim, B);                     // 下がり切らない近くの相手は砲塔（enemy/depress.js）
    inp.aim.add(ai.err);
    const d = t.pos.distanceTo(o.pos);
    const lead = t.spec.atgm || t.spec.hitscan ? 0 : o.v * (d / t.spec.shell) * (t.smart && (t.level && t.team === 0 && TK.smartAI.has(t, 'lead') || t.team === 1 && B.versus && !cfg.even && B.mission.g >= 300) ? 1 : 0.8);     // 誘導弾は見越し射撃をしない
    inp.aim.x += Math.sin(o.heading) * lead; inp.aim.z += Math.cos(o.heading) * lead;
    // 戦車砲で速い型のヘリを狙うと、横切る速さに応じて先読みがずれる（止まっているヘリ・まっすぐ来るヘリには当たる）。ずれは1発ごとに引き直す
    if (TK.heli.full(o) && !t.spec.rapid && !t.spec.atgm && !t.spec.hitscan) {
      if (ai.flyFor !== o || ai.flyE === undefined) { ai.flyFor = o; ai.flyE = rand() * 2 - 1; }
      const cross = Math.abs(o.v * Math.sin(o.heading - Math.atan2(o.pos.x - t.pos.x, o.pos.z - t.pos.z))), off = cross * (d / t.spec.shell) * (TK.HELI_ERR ?? HELI_ERR) * ai.flyE;
      inp.aim.x += Math.sin(o.heading) * off; inp.aim.z += Math.cos(o.heading) * off;
    }
    }

    // 移動
    if (t.spec.atgm && o && !B.dora && !t.haul && !(B.order === 'hold' && t.hold)) {   // 遮蔽物を伝うドーラと「待て」の持ち場は変えない。ミサイル車は最短射程より十分遠くに陣取る
      const keep = t.spec.atgm.min + 45, dx = ai.goal.x - o.pos.x, dz = ai.goal.z - o.pos.z;
      if (Math.hypot(dx, dz) < keep) {
        const a = Math.hypot(dx, dz) < 1 ? Math.atan2(t.pos.x - o.pos.x, t.pos.z - o.pos.z) : Math.atan2(dx, dz);
        ai.goal.x = clamp(o.pos.x + Math.sin(a) * keep, -W.WIDE + 8, W.WIDE - 8); ai.goal.z = clamp(o.pos.z + Math.cos(a) * keep, -W.HALF + 8, W.HALF - 8);
      }
    }
    // 固定地図: 川の向こうへは橋を通る。建物は経路探索でよける
    const shift = TK.depress.goal(t, o, B), dest = shift || ai.goal;      // 砲が下がらない時は、撃てる位置へ移る
    let to = dest, via = null, turn = null;
    if (B.map) {
      via = TK.hmap.route(t, dest, B);
      to = via.direct ? via : TK.nav.way(t, via, B.time) || via;
      if (to !== via && Array.isArray(to)) to = { x: to[0], z: to[1] };
    } else turn = TK.nav.way(t, dest, B.time);          // 壁がある面: まっすぐ行けないときは道をたどる
    const dx = to.x - t.pos.x, dz = to.z - t.pos.z, gd = Math.hypot(dx, dz);
    const near = via && (to !== via || !via.last) ? 1.5 : shift ? 2 : ai.near || 7;
    let want = turn ? Math.atan2(turn[0] - t.pos.x, turn[1] - t.pos.z) : Math.atan2(dx, dz), thr = gd > near ? (ai.free && !(via && !via.last) ? clamp(gd / 18, 0.35, 1) * (ai.pace || 1) : 1) : 0;
    if (via && via.wait) thr = 0;
    if (thr && t.seat && gd < 9) thr = 0.45;      // 土のうの席には、ゆっくり寄せる
    // 在庫の車両と、迎撃戦の置き換えで敵に出るようになった固定戦闘室の車両は、相手が見えて届く距離なら止まって車体を向ける（回り込み続けると一度も撃てない）。前から敵に出る車両は変えない
    if (t.spec.arc && !shift && !t.unit && (!t.squad || t.duelAI) && !t.rush && !t.haul && (t.spec.stock || t.spec.casemate || (t.team === 1 || t.duelAI) && (t.spec.shopOnly || t.spec.hist)) && !t.spec.jet && o && ai.vis && !(via && via.direct) && t.pos.distanceTo(o.pos) < 170) thr = 0;
    if (thr && !(via && via.direct)) {
      if (ai.detour > 0) { ai.detour -= dt; want += ai.detourDir * 1.3; }
      // 行き先そのものが残骸に重なるときは、近くではそれを避けない（周りを回り続けないように）
      const wrecks = B.tanks.filter(o => (o.dead && !o.gone || o.core !== undefined || o.spec.fixed && !o.gone) && !o.spec.fly && o !== t && !t.spec.crusher && t.pos.distanceTo(o.pos) < 26 && !(gd < 16 && Math.hypot(ai.goal.x - o.pos.x, ai.goal.z - o.pos.z) < (t.radius + o.radius) * 0.92 + 0.6));
      if (!clearAhead(t, want, Math.min(16, gd), wrecks)) {
        for (const off of [0.5, -0.5, 1.0, -1.0, 1.6, -1.6, 2.3, -2.3]) {
          const h = want + off * ai.side;
          if (clearAhead(t, h, 14, wrecks)) { want = h; break; }
        }
      }
    } else if (!thr) want = via && via.wait ? Math.atan2(dx, dz) : o ? Math.atan2(o.pos.x - t.pos.x, o.pos.z - t.pos.z) + (t.smart && !(t.spec.arc && !t.unit) ? TK.smartAI.angle(t) : 0) : ai.face;   // 止まったら正面を向ける（強いAIは少し傾ける。砲の振れる範囲が狭い車両は傾けると撃てないので傾けない）
    const dh = wrap(want - t.heading);
    inp.steer = clamp(-dh * 2.2, -1, 1);
    inp.throttle = thr * (Math.abs(dh) > 1.2 ? 0.15 : 1);
    // 引っかかったら下がって向きを変える。橋の上では向きを変えずにまっすぐ
    if (via && via.direct) {
      ai.back = 0; ai.stuck = 0;
      if (via.back) { inp.throttle = -1; inp.steer = 0; }
    } else if (ai.back > 0) { ai.back -= dt; inp.throttle = -1; inp.steer = ai.side; }
    else if (TK.depress.stuck(t, o, dt, B)) { /* 砲が届かない姿勢なら、撃てる位置へ移るか下がる */ }
    else if (inp.throttle > (B.map ? 0.3 : 0.5)) {              // 固定地図は押し合いで止まりやすいので、弱い前進でも数える
      // 動き出しは加速が遅いので、速さが出ていないうえに進んでいないときだけ数える
      ai.stuck = t.moved < t.spec.speed * dt * 0.12 && Math.abs(t.v) < 1.2 ? ai.stuck + dt : Math.max(0, ai.stuck - dt);
      if (ai.stuck > 1.6) { ai.stuck = 0; ai.back = 2.2; ai.side = -ai.side; ai.detour = 3.5; ai.detourDir = rand() < 0.5 ? -1 : 1; }   // 加速が遅いので長めに下がる
    }
    ai.ready = !!o && ai.seen > (t.skill ? DIFF.normal.react * t.skill.react : diff.react);
    if (!t.haul && ai.tooClose !== undefined && B.time - ai.tooClose < 1.5 && !(B.order === 'hold' && t.hold) && !t.stay) { inp.throttle = -1; inp.steer = 0; }
    if (TK.roles) TK.roles.drive(t, B);                    // 正面を向けたまま下がる車両
    TK.foes.dodge(t, B);                                   // 砲弾が降る円の中にいたら外へ出る
  }
  // ヘリに特攻がある車両（自走対空砲と対空砲）と、その倍率
  // 数字はヘリへのダメージの倍率（固定の ZU-23 は耐久が低いので高め）。対空は、ヘリから受けるダメージも AA_GUARD 倍に減る
  const AA = { zu23: 10, aa: 5, gepard: 5, type87aa: 5, m163: 5, zsu234: 5, otomatic: 5, s2s38: 5 }, AA_GUARD = 0.3;
  const isAA = t => AA[t.id.replace(/_[vk]$/, '')];
  const aaBonus = t => TK.AA_BONUS || isAA(t);
  // 対空砲の弾幕: 12発まとめて撃って、少し休む。ばらつきが大きく、1発は小さい
  const FLAK = { cal: 23, pen: 25, flat: 3 };
  function barrageFire(t, off) {
    const o = t.ai.target;
    if (!o || !t.ai.ready || t.reload > 0 || off > 0.08 || t.pos.distanceTo(o.pos) > 180 || W.rayWorld(eye(t), eye(o)) < 0.96) return;
    const n = B.shells.length;
    if (!fire(t)) return;
    const sh = B.shells[n];
    if (sh) { sh.sec = FLAK; sh.vel.x += (rand() - 0.5) * 9; sh.vel.y += (rand() - 0.5) * 5; sh.vel.z += (rand() - 0.5) * 9; }
    t.flak = (t.flak || 0) + 1;
    t.reload = t.reloadMax = t.flak % 12 ? 0.12 : t.spec.reload;
    t.recoil = 0.3;
  }
  function aiFire(t, off) {
    if (t.holdFire) return;                                   // 指揮役の一斉射撃: そろうまで撃たない（enemy/tactics.js）
    if (t.spec.barrage) return barrageFire(t, off);
    const ai = t.ai, o = ai.target;
    if (!o || !ai.ready || t.reload > 0 || off > 0.05) return;
    if (t.spec.foe === 'wheeled' && !t.spec.runGun && Math.abs(t.v) > 3) return;   // 止まって撃つ装輪車は、ほぼ止まるまで撃たない
    if (/^fort_x/.test(t.id) && B.time < B.nextGiant) return;     // 巨大要塞砲は、ほかの砲が撃ってから4秒は撃たない（爆風が重ならないように）
    const m = muzzlePoint(t);
    const d = m.pos.distanceTo(o.pos), g = t.spec.atgm;
    if (d > (t.spec.range || 270)) return;
    if (g && (d < g.min + 12 || Math.abs(t.v) > STILL || guiding(t))) return;
    const end = m.pos.clone().addScaledVector(m.dir, d);
    const tm = d / t.spec.shell; if (!g) end.y -= 0.5 * G * tm * tm;
    const block = W.rayWorld(m.pos, end, t.pos);
    if (block * d < d - 6) return;
    // 相手が壁のすぐ裏にいるときは、車体も砲塔も壁に当たるので撃たない。続くようなら下がって場所を変える
    const hid = y => W.rayShell(m.pos, new V3(o.pos.x, o.pos.y + y, o.pos.z), t.pos) < 1 - 1 / d;      // 相手の中心の1m手前より前に壁があるか
    const low = !g && hid(o.p.deck * 0.95), all = low && hid(o.p.deck + o.p.th * 0.5), was = ai.over;
    ai.over = low && !all;                              // 車体だけ隠れている相手は、砲塔を狙い直してから撃つ
    if (all) {
      if (!ai.walled || B.time - ai.walled > 4) ai.walled = B.time;
      // 持ち場のある車両（待て・土のう・待ち伏せ）は動かさない
      else if (B.time - ai.walled > 2 && !(B.order === 'hold' && t.hold) && !t.stay && !t.seat && !t.amb) { ai.walled = 0; ai.back = 1.2; ai.side = -ai.side; ai.detour = 3; ai.detourDir = rand() < 0.5 ? -1 : 1; }
      return;
    }
    if (ai.over && !was) return;
    for (const f of B.tanks) {
      if (f === t || f.team !== t.team && !(g && f.pos.distanceTo(t.pos) < g.min)) continue;     // ミサイルは、手前の近すぎる敵に当たる向きでも撃たない
      const h = hitTank(f, m.pos, end);
      if (h) return;
    }
    if (fire(t)) { ai.flyE = undefined; if (/^fort_x/.test(t.id)) B.nextGiant = B.time + 4; ai.err.multiplyScalar(t.spec.rapid ? Math.pow(0.65, t.reloadMax / t.spec.reload) : 0.65); if (t.smart && !t.spec.rapid) ai.think = Math.min(ai.think, 0.15); }   // 強いAIは撃ったらすぐ考え直す（陰へ下がる）
  }

  // ------------------------------------------------ 戦いの組み立て
  function pool(era) { return TK.TANKS.filter(t => t.era === era && !t.proto); }
  function pick(list) { return list[Math.floor(rand() * list.length)]; }
  function spawnAt(id, team, x, z, heading, isPlayer) {
    let px = x, pz = z;
    const r = radiusOf(TK.byId[id]), room = o => r > 4.5 || o.radius > 4.5 ? r + o.radius : 8;
    // 迎撃戦: 大きい建物の中に出ないように、外れたら探す範囲を広げる。敵は隊から100m以上離す
    const siege = cfg.mission === 'siege', min = Math.max(4, r);
    const taken = (x, z) => B.tanks.some(o => Math.hypot(o.pos.x - x, o.pos.z - z) < room(o)) || siege && team === 1 && !!B.lead && Math.hypot(B.lead.pos.x - x, B.lead.pos.z - z) < 100;
    const road = siege && team === 1 && id !== 'truck' && !TK.byId[id].fly && !TK.byId[id].rail && !TK.byId[id].scale && W.roadSpot(x, z, min, (a, b) => !taken(a, b) && (!TK.byId[id].fixed || !B.lead || Math.hypot(B.lead.pos.x - a, B.lead.pos.z - b) < 170));
    if (road) { [px, pz] = road; if (TK.byId[id].fixed && B.lead) heading = Math.atan2(B.lead.pos.x - px, B.lead.pos.z - pz); }
    for (let i = 0; i < (siege ? 120 : 40) && (W.blocked(px, pz, min) || taken(px, pz)); i++) { const k = siege ? 1 + Math.max(0, i - 10) / 30 : 1; px = x + (rand() - 0.5) * 40 * k; pz = z + (rand() - 0.5) * 20 * k; }
    if ((siege && (W.blocked(px, pz, min) || taken(px, pz))) || W.stage.water && W.blocked(px, pz, min)) [px, pz] = W.freeSpot(px, pz, min, (a, b) => !taken(a, b));
    return makeTank(id, team, px, pz, heading, isPlayer);
  }

  // 改造（車庫の1両ごと）。諸元は同じ車種で共有なので、写しを作ってから変える。改造の画面の性能も同じ modSpec で出す
  function modSpec(s, mod) {
    const S = TK.siege, max = S.LEVEL_LIMIT;                    // 改造はキャンペーンでも全段効く
    const lv = k => S.pct(Math.min(max, mod[k] || 0)) / 100;                   // 段を割合に直す
    const move = clamp(1 + lv('speed') - lv('armor') / 2, 0.5, 2);              // 防御は機動を下げる（下がりすぎ・上がりすぎは止める）
    const power = 1 + lv('power');
    const b = S.catchBase(s, mod);                             // 追いつき改造で上げた値に、% の改造を掛ける
    const m = Object.assign({}, b, { reload: b.reload / (1 + lv('reload')), dmg: b.dmg * power, pen: b.pen * power,
      hp: Math.round(b.hp * (1 + lv('armor'))), baseHp: s.baseHp || s.hp,        // 弾かれた弾の削りは、改造前の耐久で計算する
      speed: b.speed * move, speedRoad: b.speedRoad * move, turn: b.turn * move, turnAcc: b.turnAcc * move });
    if (s.arty) m.arty = Object.assign({}, s.arty, { dmg: s.arty.dmg * power });
    if (s.fly) m.heliTough = Math.floor(lv('armor') * 100 / HELI_TOUGH + 1e-9);      // 戦車砲を耐える回数
    const extra = Math.min(S.ammoMax(s.id), mod.ammo || 0);      // 弾数の改造
    if (b.msl) m.msl = Object.assign({}, b.msl, { n: b.msl.n + extra });
    if (TK.NUKE.ids[s.id]) m.nukes = 1 + extra;
    return m;
  }
  const HELI_TOUGH = 50;        // 速い型のヘリは改造で耐久がこの%増えるごとに、戦車砲を耐える回数が1発増える（上限なし。防御を上げるほど遅くなる）
  const HELI_ERR = 2;           // 戦車砲でヘリを狙う時の先読みのずれ（横切る速さ × 弾の届く時間 のこの割合まで）
  function modify(t, mod) {
    if (!t || !mod) return;
    t.spec = modSpec(t.spec, mod);
    t.hp = t.spec.hp;
    if (t.spec.msl) t.mslLeft = t.spec.msl.n;
    if (t.nukeLeft > 0) t.nukeLeft = t.spec.nukes || 1;
  }
  // opt: {mode:'solo'|'team', stage, tank, size, difficulty, enemyNation, allyNation, seed, bots}
  function start(opt) {
    cfg = opt;
    let s = opt.seed || Math.floor(Math.random() * 1e9) + 1;
    s = s % 2147483646 + 1;
    rand = () => { s = (s * 48271) % 2147483647; return (s - 1) / 2147483646; };
    diff = DIFF[opt.difficulty] || DIFF.normal;
    B.endless = false; B.versus = false; B.reviveSec = 0; B.tanks = []; B.rivalTank = null; B.rivalNext = null; B.shells = []; B.arty = []; B.nextGiant = 0; B.train = null; B.dora = null; B.yamato = null; B.time = 0; B.wave = 0; B.kills = 0; B.mode = opt.mode; B.state = 'fight'; B.player = null; B.lead = null; B.reason = ''; B.lives = null; B.outOfLives = false; B.mission = null; B.strict = !!opt.history && !opt.history.chip; B.cleared = 0;
    B.fair = opt.mission === 'siege';      // 迎撃戦は、味方の AI の兵器の補正を人と同じにする（敵は手加減のまま）
    B.heliAll = !!(opt.sandbox || opt.vs); B.sandbox = !!opt.sandbox; B.heliDuel = false; B.map = opt.map || null; if (TK.nav) TK.nav.clear(); B.flip = false;
    // 8対8の対戦（even）は、敵味方どちらにも補正を掛けない（調整の試合と同じ印を、この戦いの間だけ立てる）
    if (B.evenByMatch) { TK.evenMatch = B.evenByMatch = false; }
    if (opt.even && !TK.evenMatch) TK.evenMatch = B.evenByMatch = true;
    B.ambush = null;
    B.smartAllies = opt.smartAllies != null ? opt.smartAllies : !opt.vs && !opt.map;        // 味方の AI は強いAI（対戦モードは両方いつもの AI）
    B.smartFoes = opt.smartFoes != null ? opt.smartFoes : !opt.map && TK.smartAI.foesSmart(opt);   // 史実の固定地図は部隊の動きが決まっているので、いつものAI
    TK.smartAI.init({ expect });
    B.nextId = 1; B.rules = null; B.fairAI = false; B.sight = null; B.winner = null; B.netStatus = null;
    const drawn = Math.floor(rand() * 1e9) + 1, mapSeed = opt.mapSeed || drawn;      // キャンペーンと史実は面ごとに固定の種（乱数は同じだけ使う）
    W.generate(opt.stage, mapSeed, opt.mission && opt.roster ? TK.missions.halfFor(opt.mission, opt) : 200, opt.map);
    B.weather = opt.history ? (TK.weather.KINDS[opt.weather] ? opt.weather : 'clear') : opt.map ? 'clear' : TK.weather.pick(opt.stage, mapSeed, opt.weather);      // 史実は戦いごとの指定（history.js）
    B.sight = TK.weather.KINDS[B.weather].sight ? [0, 1].map(() => TK.weather.KINDS[B.weather].sight) : null;
    if (opt.roster && opt.roster.foes.some(id => TK.byId[id].foe === 'train')) W.clearBand(TK.foes.railZ(), 5);
    if (TK.nav && W.stage.nav && !opt.map) TK.nav.build(...W.stage.nav);      // 長い壁や水面のある戦場は道を探す（任務の側で作り直すこともある）
    emit('world');
    const me = TK.byId[opt.tank], era = me.era;
    const pz = opt.mode === 'team' ? -145 : -90;
    if (!opt.bots && !opt.vs) B.player = spawnAt(opt.tank, 0, 0, pz, 0, true);
    if (opt.vs) TK.modes.vs.start(B, opt, { rand, spawnAt, modify });          // 通信プレイの対戦（modes/vs.js）
    else if (opt.mode === 'team' && opt.roster) {
      // キャンペーン: 味方は自分の仲間（腕前つき）、敵はステージで決まった顔ぶれ
      const R = opt.roster;
      if (B.player) B.player.crew = 'player';
      else { const p = spawnAt(opt.tank, 0, 0, pz, 0); p.crew = 'player'; p.skill = R.botSkill || null; }
      modify(B.tanks.find(t => t.crew === 'player'), R.playerMod);
      B.tanks.find(t => t.crew === 'player').camo = R.playerCamo;
      B.lead = B.tanks.find(t => t.crew === 'player');            // 隊長車（自分）。やられたら隊は撤退して負け
      R.allies.forEach((a, k) => { const i = k + 1, t = spawnAt(a.id, 0, (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 14, -155, 0); t.crew = a.crew; t.skill = a.skill; t.level = a.level || 1; t.fill = !!a.fill; t.slot = i; modify(t, a.mod); t.camo = a.camo; });
      (opt.mission === 'yamato' || opt.map ? [] : R.foes).forEach((id, i) => { const t = spawnAt(id, 1, (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 18, 145, Math.PI); t.home = t.pos.clone(); });
      TK.squad.start(B, { rand, canSee, steer, expect, DIFF });
      B.mission = null;
      if (opt.mission) TK.missions.start(B, opt, { rand, steer, emit, spawnAt, orient, blast, fire, modify });
      if (B.mission && TK.front.duel(B.mission.kind)) B.heliAll = B.heliDuel = true;      // 8対8は敵のヘリも速いアタッカー型。火力は控えめ
      TK.ambush.start(B, opt, { rand, spawnAt, emit, blast, canSee });          // 待ち伏せ・対戦車砲・地雷原（enemy/ambush.js）
      TK.foes.trainStart(B); TK.foes.trainUpdate(B, 0, orient, emit);
    } else if (opt.mode === 'team') {
      // サンドボックスは車両の一覧（allies は自分を除く味方、foes は敵）で出す
      if (opt.foes) {
        const at = i => { const row = Math.floor(i / 10), k = i % 10; return [(k % 2 ? 1 : -1) * Math.ceil(k / 2) * 18 + (row % 2 ? 9 : 0), 145 + row * 18]; };
        if (opt.bots) spawnAt(opt.tank, 0, 0, -145, 0);
        (opt.allies || []).forEach((id, i) => { const [x, z] = at(i + 1); spawnAt(id, 0, x, -z, 0); });
        opt.foes.forEach((id, i) => { const [x, z] = at(i); spawnAt(id, 1, x, z, Math.PI); });
      } else {
      const size = opt.size || 5;
      let allies = pool(era).filter(t => !opt.allyNation || t.nation === opt.allyNation);
      let foes = pool(era).filter(t => opt.enemyNation ? t.nation === opt.enemyNation : t.nation !== me.nation);
      if (!allies.length) allies = pool(era);
      if (!foes.length) foes = pool(era);
      // 横は10両まで。それより多いときは後ろに列を足し、前の列のすき間に来るよう半分ずらす
      const spot = i => { const row = Math.floor(i / 10), k = i % 10; return [(k % 2 ? 1 : -1) * Math.ceil(k / 2) * 18 + (row % 2 ? 9 : 0), 145 + row * 18]; };
      for (let i = opt.bots ? 0 : 1; i < size; i++) { const [x, z] = spot(i); spawnAt(pick(allies).id, 0, x, -z, 0); }
      for (let i = 0; i < size; i++) { const [x, z] = spot(i); spawnAt(pick(foes).id, 1, x, z, Math.PI); }
      }
    } else {
      B.waves = 5;
      nextWaveAt = 0;
      wave();
    }
  }
  function wave() {
    B.wave++;
    const me = TK.byId[cfg.tank];
    let foes = pool(me.era).filter(t => cfg.enemyNation ? t.nation === cfg.enemyNation : t.nation !== me.nation);
    if (!foes.length) foes = pool(me.era);
    const n = [1, 2, 3, 4, 5][B.wave - 1];
    foes = foes.slice().sort((a, b) => a.pen + a.armor[3] - b.pen - b.armor[3]);
    foes = foes.slice(0, Math.max(2, Math.ceil(foes.length * (0.2 + 0.2 * B.wave))));
    const c = B.player ? B.player.pos : new V3();
    const spg = B.wave >= 4 ? TK.FOE_TANKS.filter(t => t.foe === 'spg' && t.era === me.era && (cfg.enemyNation ? t.nation === cfg.enemyNation : t.nation !== me.nation)) : [];   // 後半の波には自走砲が1両まじる
    for (let i = 0; i < n; i++) {
      const a = rand() * Math.PI * 2, d = 110 + rand() * 40;
      let x = c.x + Math.sin(a) * d, z = c.z + Math.cos(a) * d;
      if (Math.abs(x) > W.WIDE - 15) x = c.x - Math.sin(a) * d;
      if (Math.abs(z) > W.HALF - 15) z = c.z - Math.cos(a) * d;
      x = clamp(x, -W.WIDE + 15, W.WIDE - 15); z = clamp(z, -W.HALF + 15, W.HALF - 15);
      spawnAt(pick(i === 0 && spg.length ? spg : foes).id, 1, x, z, Math.atan2(c.x - x, c.z - z));
    }
    emit('wave', B.wave, n);
  }
  function judge() {
    if (B.state !== 'fight') return;
    if (B.rules) { B.rules.judge(B); if (B.state !== 'fight') emit('end', B.state); return; }   // 対戦モードの勝ち負け（modes/vs.js）
    const alive = [0, 0];
    for (const t of B.tanks) if (!t.dead) alive[t.team]++;
    B.alive = alive;
    if (B.outOfLives) { B.state = 'lose'; B.reason = 'lives'; emit('end', B.state); return; }
    const ours = alive[0] + downed();                          // 復活を待つ戦車がいれば、全滅ではない
    if (B.mode === 'team' && B.mission) {
      const r = TK.missions.judge([ours, alive[1]]);                     // 任務ごとの勝ち負け（mission/missions.js）
      if (r) { B.state = r.state; B.reason = r.reason || ''; }
    } else if (B.mode === 'team') {
      if (!alive[1]) B.state = 'win'; else if (!ours) B.state = 'lose';
      else if (B.lives == null && B.lead && B.lead.dead) { B.state = 'lose'; B.reason = 'lead'; }      // キャンペーン: 隊長車がやられたら撤退
    } else {
      if (B.lives == null && B.player && B.player.dead) B.state = 'lose';
      else if (!alive[1]) {
        if (B.wave >= B.waves) B.state = 'win';
        else if (!nextWaveAt) { nextWaveAt = B.time + 3.5; emit('cleared', B.wave); }
        else if (B.time >= nextWaveAt) {
          nextWaveAt = 0;
          const p = B.player;
          if (p) p.hp = Math.min(p.spec.hp, p.hp + Math.round(p.spec.hp * 0.45));
          for (let i = B.tanks.length - 1; i >= 0; i--) if (B.tanks[i].dead && !(B.tanks[i].down > 0) && B.tanks.length > 7) { emit('remove', B.tanks[i]); B.tanks.splice(i, 1); }
          wave();
        }
      }
    }
    if (B.state !== 'fight') emit('end', B.state);
  }

  // 通信プレイ中は net/session.js が間に入る（ホストは入力を流し込んでから計算、ゲストは届いた写しを描くだけ）
  // 報酬の近未来戦車（js/special.js）に渡す道具
  // プラズマ砲の自爆: 周りの車両を敵味方なく巻き込んで、自分は撃破
  function meltdown(t, hi) {
    const at = t.pos.clone(); at.y += 1.5;
    emit('burst', t, at, hi.r);
    for (const o of B.tanks.slice()) {
      if (o === t || o.dead || o.gone) continue;
      const d = splashDist(o, at);
      if (d <= hi.r && reaches(at, o)) damage(o, t, hi.dmg * (1 - 0.5 * d / hi.r));
    }
    t.ownBlast = t; killed(t, t, true);
  }
  const SP = { meltdown, hit: hitTank, B, W, emit, applyHit, sweep, muzzlePoint, damage, blast, boxDist: splashDist, reaches, canSee, aiK, unsafe, diff: () => diff, rand: () => rand() };
  const PJ = { damage, kill: (t, from) => killed(t, from, false), orient: t => orient(t), remove: t => { t.gone = true; emit('remove', t); } };
  function update(dt) { if (B.net) B.net.update(dt, step); else step(dt); }
  function step(dt) {
    if (B.state === 'idle') return;
    if (B.state === 'fight') B.time += dt;
    if (TK.scoreboard) TK.scoreboard.tick(B, dt);
    if (B.state === 'fight') for (const t of B.tanks) if (t.down > 0 && (t.down -= dt) <= 0) revive(t);
    TK.foes.trainUpdate(B, dt, orient, emit);
    for (const t of B.tanks) {
      if (t.spec.fly) {                                       // ヘリは飛ぶ動きと撃ち方が別（enemy/heli.js）
        if (t.dead) TK.heli.fall(t, dt);
        else if (B.state !== 'fight') TK.heli.hover(t, dt);
        else if (t.isPlayer || t.human) TK.heli.pilot(t, dt, B, rand, emit);
        else if (!t.dorm) TK.heli.ai(t, dt, B, rand, emit);
        continue;
      }
      if (t.burn) burnStep(t, dt);
      if (t.spec.boomer) {                                    // 突っ込んで爆発する敵（パンジャン・ゴリアテ）は動きが別（enemy/panjan.js）
        if (!t.dorm) TK.panjan.ai(t, dt, B, rand, emit, PJ);
        continue;
      }
      if (t.dead) continue;
      const left = t.reload - dt * (t.supp > B.time ? TK.special.GATLING.supK : 1);      // ガトリングに制圧されている間は装填が遅い
      t.over = t.spec.rapid && t.reload > 0 && left < 0 ? -left : 0;      // 連射は、コマの余りを次の1発へ持ち越す（装填の改造が 60fps でも効くように）
      t.reload = Math.max(0, left);
      // 弾の種類を切り替えたら、主砲を装填し直す（人の操作だけ）
      const he = t.ai ? wantCanister(t) : !!t.input.he && TK.HE.canSwitch(t);
      if (he !== !!t.ammoHe) {
        t.ammoHe = he; if (t.spec.clip) t.clip = 0;      // 弾倉式は弾倉ごと入れ替える（装填が済めば満タン）
        if (t.spec.charge) t.volley = t.charge = t.fullT = 0;      // 連射の途中で切り替えたら、残りは撃たない
        const full = t.spec.reload * (t.skill ? t.skill.reload : 1);
        if (isMulti(t)) t.mainReload = t.mainMax = full;       // 副砲塔はそのまま撃てる
        else t.reload = t.reloadMax = full;
      }
      // 核砲弾との切り替えも、装填し直す
      const nuke = !t.ai && !!t.input.he && t.nukeLeft > 0;
      if (nuke !== !!t.nukeOn) { t.nukeOn = nuke; t.reload = t.reloadMax = t.spec.reload * (t.skill ? t.skill.reload : 1); }
      t.recoil = Math.max(0, t.recoil - dt * (t.spec.emg ? 10 : 3));      // 電磁砲は砲身の戻りも速い
      if (t.riding) { if (t.spec.sp === 'laser') TK.special.tick(t, dt, SP); else if (t.spec.sp === 'plasma' || t.spec.sp === 'betelgeuse') t.charge = t.boil = t.spv = 0; TK.trainAI.rider(t, dt); continue; }      // 装甲列車に乗っている間は、列車の砲を撃つ（js/train/）
      if (t.stash) {
        t.stash.reload = Math.max(0, t.stash.reload - dt);
        setWeapon(t, t.ai ? wantMsl(t) : !!t.input.he && (t.mslLeft === undefined || t.mslLeft > 0 || !!guiding(t)));      // 最後の1発は、当たるまで持ち替えない
      }
      const sh = t.spec.atgm && t.ai && guiding(t);
      if (sh) t.ai.think = Math.max(t.ai.think, 0.2);          // 着弾まで目標を変えない
      if (t.ai) { if (t.squad) role(t); if (B.state === 'fight' && !t.dorm) (t.unit ? TK.scenario.ai(t, dt) : t.convoy ? TK.missions.truckAI(t, dt) : t.squad && !t.duelAI && t.spec.arty ? TK.squad.arty(t, dt) : B.dora && t.team === 0 ? TK.dora.ai(t, dt) : B.yamato && t.team === 0 ? TK.landship.ai(t, dt) : t.spec.arty ? TK.foes.spgAI(t, dt, B, steer) : t.squad && !t.duelAI ? TK.squad.ai(t, dt, B) : runAI(t, dt)); else { t.input.throttle = t.input.steer = 0; } }
      if (t.ace != null && t.ai && B.state === 'fight' && !t.dorm && !t.spec.boomer) TK.ace.post(t, B, dt);      // 腕前に応じた動き（enemy/ace.js）
      if (t.spec.atgm && t.ai && B.state === 'fight') missileAI(t, dt);
      if (t.ai && (t.spec.jet || t.flameAI) && B.state === 'fight' && !t.dorm) chargeAI(t);
      if (t.ai && t.spec.sp === 'drill' && B.state === 'fight' && !t.dorm) TK.special.drillAI(t, SP);
      const clr = t.clearing && t.ai && !t.dead ? t.clearing : null;      // 地雷原を撃って開ける自走砲（enemy/ambush.js）
      if (clr) { if (B.time > clr.until) t.clearing = null; else { t.input.aim.set(clr.x, W.height(clr.x, clr.z), clr.z); t.input.throttle = t.input.steer = 0; } }
      if (t.spec.sp) TK.special.lock(t);
      if (t.spec.fixed) { t.v = 0; t.moved = 0; t.input.throttle = t.input.steer = 0; orient(t); }
      else if (t.spec.rail) t.input.throttle = t.input.steer = 0;       // 列車の位置は trainUpdate が決める
      else move(t, dt);
      const off = layGun(t, dt);
      if (t.spec.charge && B.state === 'fight') chargeTick(t, dt);
      t.off = off;
      if (isMulti(t)) aimSubs(t, dt); else if (t.subs) subs(t, dt, B.state === 'fight');
      if (B.state !== 'fight') continue;
      if (t.spec.sp) TK.special.tick(t, dt, SP);
      if (t.dead) continue;      // プラズマ砲の自爆
      if (clr && t.clearing) { if (TK.foes.launchAt(t, off, B, rand, emit)) t.clearing = null; }
      else if (t.spec.arty && t.ai) TK.foes.launch(t, off, B, rand, diff, emit);
      else if (t.ai && (t.spec.flame || t.spec.jet)) { if (t.spec.flame || jetWant(t)) fire(t); }      // 砲弾ではないので、砲の狙いを待たない
      else if (t.ai && !t.spec.unarmed && !(B.yamato && t.team === 0 && TK.landship.aiFire(t, off))) aiFire(t, off);
      else if (t.input.fire) { if (t.spec.arty) TK.foes.launchAt(t, off, B, rand, emit); else fire(t); t.input.fire = false; }
    }
    updateShells(dt);
    TK.foes.update(dt, B, damage, emit);
    if (B.mission) TK.missions.update(dt);
    if (B.ambush) TK.ambush.update(dt);
    judge();
  }

  // 弾倉式の残りの発数（撃ち切ったあと装填が済めば満タン）。画面とゲストの表示用。弾倉式でなければ null
  const clipLeft = t => !t.spec.clip ? null : t.clip > 0 ? t.clip : t.reload <= 0 ? t.spec.clip.n : 0;
  Object.assign(B, { reequip, clipLeft, shootDown, heroes, downed, modSpec, setWeapon, arty: [], start, update, fire, guns, muzzlePoint, hitTank, shotHit, canSee, expect, makeTank, makeOld, drive, move, layGun, orient, mainGun });
  return B;
})();
