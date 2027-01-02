// 戦車戦 - モードクリアの報酬の近未来戦車4両（架空。）: 特別な武器の動きと、もらえる条件
//  レーザー・プラズマ砲・ドリル・ガトリング砲。レールガン戦車（史実モードの報酬）と同じ扱い（proto: 店に並ばず売れない）
//  時間あたりの威力はレールガン戦車と同じくらい（今の最強の戦車並み）にして、武器の癖で差をつける
//  戦いの計算（combat.js）から api を受け取って呼ばれる。画面には触らない（出来事 emit で知らせる）
window.TK = window.TK || {};

TK.special = (function () {
  const V3 = THREE.Vector3, DEG = Math.PI / 180;
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

  // ------------------------------------------------ 数値（すべてゲーム用に決めた値）
  //  レーザー: 1発ごとに熱 heat がたまり、毎秒 cool ずつ冷める。100 で過熱し、0 まで冷めるまで（毎秒 hotCool）撃てない
  //   1.2秒ごとに撃ち続けると約16発（約19秒）で過熱し、約8秒止まる
  //  レーザー: 押している間は光線が出続ける（every 秒ごとに当てる。威力は装填の秒で撃ち切る1発ぶんを割ったもの）。
  //   熱は撃つと毎秒 heat、撃っていないと毎秒 cool 下がる。100 で緊急冷却（毎秒 hotCool）になり、冷め切るまで車両は動かせない。AI は rest で休み、back で撃ち直す
  const LASER = { every: 0.1, heat: 25, cool: 10, hotCool: 20, rest: 85, back: 40, range: 450 };
  //  プラズマ砲: 押している間に full 秒で最大まで溜まり、離すと撃つ。溜めなし lo から最大 hi まで、溜めた割合でなめらかに上がる
  //   r: 爆発の半径(m)、blast: 爆発の中心の威力（直撃の威力に対する割合。直撃した相手には入れない）
  // ノヴァキャノン（ベテルギウス）: 押して溜め、離すと撃つ。charge 秒で最大（一撃）。直線上の敵をまとめて貫く
  const NOVA = { charge: 2, range: 500, width: 1.6, lo: { pen: 300, dmg: 30 }, hi: { pen: 900, dmg: 180 } };
  const PLASMA = { hold: 3, crit: 0.5, full: 3.6, gap: 0.1, lo: { pen: 300, dmg: 28, r: 2.5 }, hi: { pen: 1100, dmg: 180, r: 8 }, blast: 0.5 };
  //  ドリル: 前（左右 arc 度）にいる相手にぶつかると削る。勢いよくぶつかった1回目は hit + perMs×速さ(m/秒)、
  //   押し当てている間は every 秒ごとに grind。装甲に関係なく効く。ドリルで倒した相手は残骸を残さない
  const DRILL = { arc: 40, hit: 24, perMs: 5, grind: 9, every: 0.5, fresh: 1.2, min: 3 };
  //  ガトリング: 押し続けると spin 秒で回り切り、撃つ間隔が slow から fast 秒まで縮む。drum 発で弾倉の交換に swap 秒
  //   弾かれた弾は chip の割合でだけ1削る。当たった相手は supp 秒のあいだ装填が supK 倍に遅くなる（制圧）
  const GATLING = { slow: 0.25, fast: 0.07, spin: 1.0, drum: 300, swap: 7, chip: 0.8, supp: 1.5, supK: 0.6, spread: 0.005,
    // 回り切った連射は、現代の主力戦車が撃ち続けるのの atK 倍の速さで倒せる威力にする。ref は現代の主力7両の平均（威力÷装填が同じになる装填）
    atK: 1.62, ref: { pen: 636, dmg: 48.3, reload: 4.05, cal: 120 } };
  const BORE = { house: 1, shack: 1, wall: 1, rubble: 1, hedge: 1, stonewall: 1, cover: 1 };      // ドリルで突き破れる物（見た目を消せるものだけ）

  const base = t => TK.byId[t.id];
  const reloadK = (t, A) => (A.aiK(t) ? A.diff().reload : 1) * (t.skill ? t.skill.reload : 1);
  const human = t => t.isPlayer || t.human;
  const lerp = (a, b, k) => a + (b - a) * k;

  // ------------------------------------------------ 撃つ（combat.js の fire の最初に呼ぶ。undefined ならふつうの砲として撃つ）
  function fire(t, A) {
    const k = t.spec.sp;
    if (k === 'laser') return laser(t, A);
    if (k === 'plasma') return plasmaPull(t, A);
    if (k === 'betelgeuse') return novaPull(t, A);
    if (k === 'gatling') return gatling(t, A);
    return undefined;            // ドリル戦車の小さな機関砲は、ふつうの砲
  }

  // 砲の付け根（fire と同じ所。砲身が建物にめり込んでいても、そこから先を見る）
  const gunBase = t => new V3(0, t.p.deck + t.p.gunY, t.p.tz).applyQuaternion(t.quat).add(t.pos);
  function aimDir(t, A, spread) {
    const m = A.muzzlePoint(t), sp = spread * (human(t) || TK.combat.versus || TK.combat.fair && t.team === 0 ? 0.4 : 1);      // 8対8と、迎撃戦の味方は人と同じ
    m.dir.x += (A.rand() - 0.5) * sp; m.dir.y += (A.rand() - 0.5) * sp; m.dir.z += (A.rand() - 0.5) * sp;
    m.dir.normalize();
    return m;
  }

  // ---- レーザー: 撃った瞬間に届く（弾を作らない）
  function laser(t, A) {
    const B = A.B;
    if (t.hot) { if (t.isPlayer && !(t.hotSaid > B.time)) { t.hotSaid = B.time + 1.5; A.emit('special', t, 'hot'); } return false; }
    if (t.reload > 0 || t.ai && t.rest) return false;      // AI は過熱しないように休む
    const m = aimDir(t, A, 0.003), a = gunBase(t), b = a.clone().addScaledVector(m.dir, LASER.range + a.distanceTo(m.pos));
    A.unsafe(t);                         // 撃ったら復活直後の保護は切れる（どの武器でも）
    const tr = A.sweep(t, a, b, true), point = a.clone().lerp(b, Math.min(1, tr.best));
    const sh = { from: t, pos: point.clone(), vel: m.dir.clone().multiplyScalar(t.spec.shell), beam: true, part: LASER.every / (t.spec.reload * reloadK(t, A)) };      // part: 1発ぶんのうち、この回に当てる割合
    A.emit('fire', t, m.pos, m.dir);
    A.emit('beam', t, m.pos, point);
    if (tr.best <= 1) {
      if (tr.onShip) TK.landship.applyHit(sh, tr.ship, point);
      else if (tr.tank && !tr.tank.dead) A.applyHit(sh, tr.tank, tr.hit, point);
      else A.emit('impact', point, tr.tank ? 'armor' : 'ground', t);
      if (B.ambush && !tr.tank && !tr.onShip) TK.ambush.clear(point.x, point.z, 1.5);
    }
    t.lasAt = B.time;
    t.heat = (t.heat || 0) + LASER.heat * LASER.every;
    if (t.heat >= 100) { t.heat = 100; t.hot = true; if (t.isPlayer) { t.hotSaid = B.time + 1.5; A.emit('special', t, 'hot'); } }
    t.reload = t.reloadMax = LASER.every - 1e-3;
    t.recoil = 0.08;
    return true;
  }

  // ---- プラズマ砲: 人は押している間に溜め、離すと撃つ（tick が見る）。AI は狙いが付いて、決めた分まで溜まっていれば撃つ
  function plasmaPull(t, A) {
    if (t.reload > 0) return false;
    if (t.ai) return (t.charge || 0) >= (t.want || 1) ? plasmaShot(t, A) : false;
    t.holdAt = A.B.time;
    return false;
  }
  function plasmaShot(t, A) {
    const B = A.B, k = Math.max(0, Math.min(1, t.charge || 0)), S = base(t);
    const pen = lerp(PLASMA.lo.pen, PLASMA.hi.pen, k) * t.spec.pen / S.pen, dmg = lerp(PLASMA.lo.dmg, PLASMA.hi.dmg, k) * t.spec.dmg / S.dmg, r = lerp(PLASMA.lo.r, PLASMA.hi.r, k);
    const m = aimDir(t, A, 0.004);
    A.unsafe(t);
    B.shells.push({ pos: m.pos.clone(), vel: m.dir.clone().multiplyScalar(t.spec.shell), from: t, life: 4, alt: Object.assign({}, t.spec, { pen, dmg }), boom: { r, dmg: dmg * PLASMA.blast }, plasma: k });
    A.emit('fire', t, m.pos, m.dir);
    t.charge = 0; t.boil = 0; t.holdAt = -9; t.want = A.rand() < 0.5 ? 1 : 0.55 + A.rand() * 0.45;      // AI の次の溜め（半分は最大まで。あとは 55〜100%）
    t.reload = t.reloadMax = t.spec.reload * reloadK(t, A);
    t.recoil = 0.6 + k * 0.6;
    return true;
  }
  // 爆発（updateShells が、弾が何かに当たった所で呼ぶ）。直撃した相手と味方には入れない。壁の向こうには届かない
  function boom(sh, point, direct, A) {
    const b = sh.boom, from = sh.from, B = A.B;
    A.emit('burst', from, point.clone(), b.r);
    if (B.ambush) TK.ambush.clear(point.x, point.z, b.r);
    if (B.state !== 'fight') return;
    const origin = point.clone().addScaledVector(sh.vel.clone().normalize(), -0.5); origin.y += 0.6;
    for (const o of B.tanks.slice()) {
      if (o.dead || o.gone || o === direct || o.team === from.team || o.spec.weak) continue;
      const d = A.boxDist(o, point);
      if (d <= b.r && A.reaches(origin, o)) A.damage(o, from, b.dmg * (1 - 0.5 * d / b.r));
    }
  }

  // ---- ノヴァキャノン: 人は離した時に撃つ（tick）。AI は溜めきって狙いが付いた時に撃つ（aiFire からの fire）
  function novaPull(t, A) {
    if (t.reload > 0) return false;
    if (t.ai) return (t.charge || 0) >= 1 ? novaShot(t, A) : false;
    t.holdAt = A.B.time;
    return false;
  }
  function novaShot(t, A) {
    const B = A.B, m = aimDir(t, A, 0), a = gunBase(t), b = a.clone().addScaledVector(m.dir, NOVA.range), wall = Math.min(1, A.W.rayShell(a, b, t.pos), B.mission && B.mission.train ? TK.trainRide.block(a, b, t) : 1);      // 無人の装甲列車は通さない
    const end = a.clone().lerp(b, wall), vel = m.dir.clone().multiplyScalar(t.spec.shell);
    // 溜めきれば一撃。途中で離した弾は、溜めた分の威力で普通に装甲を計算する（改造の分は同じ割合で掛ける）
    const k = Math.max(0, Math.min(1, t.charge || 0)), full = k >= 0.999, S = base(t);
    const alt = full ? undefined : Object.assign({}, t.spec, { oldK: 0, pen: lerp(NOVA.lo.pen, NOVA.hi.pen, k) * t.spec.pen / S.pen, dmg: lerp(NOVA.lo.dmg, NOVA.hi.dmg, k) * t.spec.dmg / S.dmg });
    A.unsafe(t);
    A.emit('fire', t, m.pos, m.dir);
    A.emit('beam', t, m.pos, end);
    for (const o of B.tanks.slice()) {      // 直線上の敵を全部貫く（味方には当たらない）
      if (o === t || o.dead || o.gone || o.team === t.team) continue;
      const h = A.hit(o, a, b, NOVA.width);
      if (h && h.t < wall) A.applyHit({ from: t, pos: a.clone().lerp(b, h.t), vel, beam: true, nova: full, alt }, o, h, a.clone().lerp(b, h.t));
    }
    if (B.yamato) { const s = TK.landship.hit(a, b); if (s && s.t < wall) TK.landship.applyHit({ from: t, pos: a.clone().lerp(b, s.t), vel, beam: true }, s, a.clone().lerp(b, s.t)); }
    if (B.ambush) TK.ambush.clear(end.x, end.z, 3);
    t.charge = 0; t.holdAt = -9;
    t.reload = t.reloadMax = t.spec.reload * reloadK(t, A);
    t.recoil = 1.2;
    return true;
  }

  // ---- ガトリング: 1発ずつ小さな弾を出す（押している間、装填が済むたびに呼ばれる）
  function gatling(t, A) {
    const B = A.B;
    if (t.reload > 0) return false;
    if (t.drum === undefined) t.drum = GATLING.drum;
    t.gatAt = B.time; A.unsafe(t);
    const m = aimDir(t, A, GATLING.spread), S = base(t);
    const k = t.spec.reload / S.reload * reloadK(t, A), iv = lerp(GATLING.slow, GATLING.fast, t.spin || 0) * k;      // iv: 次の弾までの秒
    B.shells.push({ pos: m.pos.clone(), vel: m.dir.clone().multiplyScalar(t.spec.shell), from: t, life: 3,
      sec: Object.assign({}, t.spec, { dmg: S.rapid.dmg * t.spec.dmg / S.dmg }), chip: GATLING.chip, supp: GATLING.supp, hot: (t.spin || 0) >= 0.99, ival: Math.ceil(iv * 60 - 1e-6) / 60 / k, power: t.spec.dmg / S.dmg });      // 戦いは 1/60 秒刻み
    A.emit('fire', t, m.pos, m.dir);
    t.recoil = 0.15;
    if (--t.drum <= 0) { t.drum = GATLING.drum; t.spin = 0; t.reload = t.reloadMax = GATLING.swap * t.spec.reload / S.reload * reloadK(t, A); if (t.isPlayer) A.emit('special', t, 'swap'); }
    else t.reload = t.reloadMax = iv;
    return true;
  }

  // 緊急冷却の間は、人も AI も車両を動かせない（走る・向ける・撃つ。combat.js の step が、動かす前に呼ぶ）
  function lock(t) {
    if (!t.hot || t.spec.sp !== 'laser') { t.hotAim = null; return; }
    if (!t.hotAim) t.hotAim = t.input.aim.clone();
    t.input.aim.copy(t.hotAim); t.input.throttle = t.input.steer = 0; t.input.fire = false;
  }
  // ------------------------------------------------ 毎コマ（戦っている間だけ。ホストと1人遊びで呼ぶ）
  function tick(t, dt, A) {
    const k = t.spec.sp, B = A.B;
    if (k === 'laser') {
      const firing = B.time - (t.lasAt === undefined ? -9 : t.lasAt) < LASER.every + 0.05;
      if (t.hot || !firing) t.heat = Math.max(0, (t.heat || 0) - dt * (t.hot ? LASER.hotCool : LASER.cool));
      if (t.hot && t.heat <= 0) t.hot = false;
      t.rest = t.hot || t.heat > (t.rest ? LASER.back : LASER.rest);
      t.spv = Math.round(t.heat) + (t.hot ? 1000 : 0);
    } else if (k === 'plasma') {
      if (t.reload > 0 || t.ai && !(t.ai.target && t.ai.ready)) t.charge = 0;      // AI は撃てる相手がいる間だけ溜める
      else if (t.ai) t.charge = Math.min(1, (t.charge || 0) + dt / PLASMA.full);      // AI は装填が済めば溜め始め、決めた分で撃つ
      else if (B.time - (t.holdAt === undefined ? -9 : t.holdAt) < PLASMA.gap) t.charge = Math.min(1, (t.charge || 0) + dt / PLASMA.full);
      else if (t.charge > 0) plasmaShot(t, A);                                         // 離したら撃つ
      // 最大まで溜めたまま hold 秒たつと自爆する（威力は 100% のまま増えない）。AI はその前に撃つ
      // 離した直後の猶予（gap）の間は臨界を進めない（ぎりぎりで離しても撃てるように）
      t.boil = t.reload <= 0 && (t.charge || 0) >= 1 ? (t.boil || 0) + (t.ai || B.time - (t.holdAt === undefined ? -9 : t.holdAt) < 0.08 ? dt : 0) : 0;
      if (t.ai && t.boil >= PLASMA.hold - 1) plasmaShot(t, A);
      else if (t.boil >= PLASMA.hold) { t.boil = 0; t.charge = 0; A.meltdown(t, PLASMA.hi); return; }
      t.spv = Math.round((t.charge || 0) * 100 + (t.boil || 0) / PLASMA.hold * 100);      // 100 を超えた分が臨界の進み
    } else if (k === 'betelgeuse') {
      const held = t.ai ? !!(t.ai.target && t.ai.ready) : B.time - (t.holdAt === undefined ? -9 : t.holdAt) < PLASMA.gap;
      if (t.reload <= 0 && held) t.charge = Math.min(1, (t.charge || 0) + dt / NOVA.charge);
      else if (!t.ai && t.reload <= 0 && t.charge > 0) novaShot(t, A);      // 離したら撃つ（プラズマと同じ）
      else t.charge = 0;
      t.spv = Math.round((t.charge || 0) * 100);
    } else if (k === 'gatling') {
      if (t.drum === undefined) t.drum = GATLING.drum;
      const firing = B.time - (t.gatAt === undefined ? -9 : t.gatAt) < GATLING.slow + 0.1;
      t.spin = Math.max(0, Math.min(1, (t.spin || 0) + dt / GATLING.spin * (firing ? 1 : -1.5)));
      t.spv = t.drum;
    }
  }
  // 制圧: 装填の進む速さ（combat.js の step）
  const reloadRate = (t, now) => t.supp > now ? GATLING.supK : 1;

  // ------------------------------------------------ ドリル
  // drive で、ドリル戦車が相手に触れたとき（押し返す前）に呼ぶ。o は生きた戦車か残骸
  function ram(t, o, A) {
    const B = A.B;
    if (B.net && B.net.guest || o.gone || o.spec.fly) return;
    const ang = Math.abs(wrap(Math.atan2(o.pos.x - t.pos.x, o.pos.z - t.pos.z) - t.heading));
    if (ang > DRILL.arc * DEG) return;                                                 // 前のドリルだけで削る
    if (o.dead) { if (!(o.down > 0) && !keep(o, B) && t.v > 1) { o.gone = true; A.emit('remove', o); } return; }      // 残骸は削って片付ける
    if (o.team === t.team || B.state !== 'fight' || o.spec.boomer) return;
    if (B.time - (o.drillAt === undefined ? -9 : o.drillAt) < DRILL.every) return;
    if (t.v < 0.5 && !(t.input.throttle > 0.2)) return;                               // 前へ押しているときだけ
    const fresh = B.time - (o.drillAt === undefined ? -9 : o.drillAt) > DRILL.fresh && t.v >= DRILL.min;
    let dmg = (fresh ? DRILL.hit + DRILL.perMs * t.v : DRILL.grind) * t.spec.dmg / base(t).dmg;
    if (A.aiK(t)) dmg *= A.diff().dmg;
    o.drillAt = B.time; A.unsafe(t);
    const at = o.pos.clone().lerp(t.pos, 0.5); at.y += 1.2;
    A.blast(o, t, dmg, true);
    A.emit('drill', t, o, { at, dmg: Math.round(dmg), fresh });      // 命中の知らせ（hit）の後に出して、画面の文字をドリルの方にする
    if (o.dead && !(o.down > 0) && !keep(o, B)) { o.gone = true; A.emit('remove', o); }      // ドリルで倒した相手は残骸を残さない
  }
  // 片付けない物: 人の戦車・自分・隊長（観戦と復活のため）、司令部・要塞・列車（任務の判定に使う）
  const keep = (o, B) => o.human || o.isPlayer || o === B.player || o === B.lead || o.core !== undefined || o.spec.fixed || o.spec.rail || o.spec.weak;
  // drive で、押し出す前に呼ぶ: 前にある家・塀などを突き破る
  function bore(t, A) {
    if (t.v < 1.5) return;
    const W = A.W, f = t.spec.L * 0.5 + 0.6, x = t.pos.x + Math.sin(t.heading) * f, z = t.pos.z + Math.cos(t.heading) * f, r = t.spec.W * 0.5;
    for (const o of W.obstacles.slice()) {
      if (!BORE[o.kind] || o.low || o.moveOnly || (!o.mesh && o.kind !== 'cover')) continue;      // moveOnly は川（削れない）
      if (Math.abs(o.x - x) < o.hx + r && Math.abs(o.z - z) < o.hz + r) { if (o.kind === 'cover') W.removeCover(o); else W.breakIt(o); A.emit('impact', new V3(x, t.pos.y + 1.2, z), 'ground'); }
    }
  }
  // AI: 見えていて近い相手には、まっすぐ突っ込む（火炎放射の chargeAI と同じ条件で、止まらずに押し当てる）
  function drillAI(t, A) {
    const o = t.ai.target, inp = t.input, B = A.B;
    if (!o || o.dead || o.spec.fly || o.spec.weak || o.spec.boomer || t.unit || t.convoy || t.stay || (B.order === 'hold' && t.hold)) return;
    if (t.ai.back > 0 || (t.amb && !t.amb.free) || (t.squad && t.hp < t.spec.hp * 0.35)) return;
    const d = t.pos.distanceTo(o.pos);
    if (d > 160 || !A.canSee(t, o)) return;
    const dh = wrap(Math.atan2(o.pos.x - t.pos.x, o.pos.z - t.pos.z) - t.heading);
    inp.steer = Math.max(-1, Math.min(1, -dh * 2.2));
    inp.throttle = Math.abs(dh) > 1.2 && d > 20 ? 0.2 : 1;
    t.ai.stuck = 0;
    if (TK.foes.dodge) TK.foes.dodge(t, B);
  }

  // ------------------------------------------------ 画面の表示用（自分の戦車の武器の様子。通信のゲストは写しの spv から）
  function hud(t) {
    const k = t.spec.sp, v = t.spv || 0;
    if (k === 'laser') return v >= 1000 ? { text: '緊急冷却中 ' + (v - 1000) + '%', on: false } : { text: '熱 ' + v + '%', on: v < 50, danger: v >= 70, hot: true };
    if (k === 'plasma') {      // v は 0〜100 が溜め、100〜200 が自爆までの進み
      if (v < 100) return { text: 'チャージ ' + v + '%', on: false };
      const f = (v - 100) / 100 / PLASMA.crit;      // 臨界の前は、数字だけ 120% まで上がって黄色から赤へ
      return f < 1 ? { text: 'チャージ ' + Math.round(100 + f * 20) + '%', color: 'hsl(' + Math.round(55 * (1 - f)) + ',100%,60%)' }
        : { text: '臨界！ 自爆まで ' + ((200 - v) / 100 * PLASMA.hold).toFixed(1) + '秒', on: false, danger: true };
    }
    if (k === 'betelgeuse') return { text: 'ノヴァ充填 ' + v + '%', on: false };
    if (k === 'gatling') return { text: '弾倉 ' + v + '/' + GATLING.drum, on: t.reload <= 0 };
    return null;
  }

  // ------------------------------------------------ もらえる条件
  //  8対8の共通の達人ゲージが高い戦いで勝つほど、弱い順に1両ずつ（1回の勝利で1両。どのルールでもよい）。2027-01-02
  const LADDER = [['drill', 200], ['gatling', 300], ['laser', 600], ['plasma', 700], ['yatagarasu', 800]];
  const FRONTS = ['dm', 'zone', 'beacon', 'core'];      // 共通の達人ゲージを使う4つ（列車戦のゲージは別）
  const IDS = LADDER.map(x => x[0]);
  const HOW = Object.fromEntries(LADDER.map(([id, g]) => [id, '8人戦の8対8で、達人ゲージ' + g + '以上の戦いに勝つ（弱い順に1両ずつ）']));
  // 架空兵器群: 達人ゲージ1000以上で3連勝した後の8対8に、ときどき出る8両。勝つとベテルギウスがもらえる（siege.js）
  const PARTY = ['betelgeuse', 'railgun', 'laser', 'plasma', 'drill', 'gatling', 'musashi', 'yatagarasu'];
  HOW.betelgeuse = '8人戦の8対8で、達人ゲージ1000以上で3連勝すると現れる架空兵器群に勝つ';
  IDS.push('betelgeuse');      // 買えない・初期化しても残る（LADDER には入れないので、普通の勝利ではもらえない）
  function claimParty() {
    const st = TK.campaign.state();
    st.novaBeaten = true;
    if (st.garage.some(x => x.id === 'betelgeuse')) { TK.campaign.save(); return null; }
    st.garage.push({ uid: 'g' + st.next++, id: 'betelgeuse' }); TK.campaign.save(); return 'betelgeuse';
  }
  // この戦い（mode、ゲージ level）に勝つともらえる車両（無ければ null）
  const nextReward = (mode, level, st) => { const x = FRONTS.includes(mode) && LADDER.find(([id, g]) => level >= g && !st.garage.some(v => v.id === id)); return x ? x[0] : null; };
  // 8対8の後（siege.js の frontFinish）。level は戦ったときのゲージ
  function claimWin(mode, level, win) {
    const st = TK.campaign.state();
    const next = win && FRONTS.includes(mode) && LADDER.find(([id, g]) => level >= g && !st.garage.some(x => x.id === id));
    if (!next) return null;
    st.garage.push({ uid: 'g' + st.next++, id: next[0] }); TK.campaign.save(); return next[0];
  }

  return { fire, lock, tick, boom, ram, bore, drillAI, hud, reloadRate, claimWin, IDS, HOW, LADDER, LASER, PLASMA, NOVA, DRILL, GATLING, PARTY, claimParty, nextReward };
})();
