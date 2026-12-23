// 戦車戦 - 任務（キャンペーンと史実モード）。殲滅・拠点防衛・車列護衛・偵察・撤退戦
//  どの任務も「隊長車（自分）がやられたら負け」。自分が動かないと勝てないように、勝つ条件に自分の車両の行動を入れてある
//  combat.js からは opt.mission があるときだけ呼ばれる（start・update・judge・truckAI・botGoal）
window.TK = window.TK || {};

TK.missions = (function () {
  const V3 = THREE.Vector3;
  const KINDS = {
    destroy: { name: '殲滅', goal: '10分以内に敵を全滅させる' },
    defend: { name: '拠点防衛', goal: '3分のうち半分以上、自分が拠点の中にいて守り切る（敵は2回に分けて来る）' },
    escort: { name: '車列護衛', goal: '7分以内に輸送トラック3台のうち2台を北の端まで送る（トラックは自分が離れたり敵が近いと止まる）' },
    recon: { name: '偵察', goal: '5分以内に敵地の3か所の旗を近く（60m以内）から見て、出発地点へ戻る' },
    withdraw: { name: '撤退戦', goal: '撤収の合図（75秒）まで追ってくる敵を食い止め、4分以内に南の端の味方陣地へ戻る' }
  };
  const DEF = { zone: { x: 0, z: -55, r: 28 }, time: 180, capture: 20, wave2: 55, need: 0.5 };
  const WD_OPEN = 75;                                                // 撤退戦: この秒数までは陣地へ戻っても勝ちにならない
  const LIMIT = { destroy: 600, escort: 420, recon: 300, withdraw: 240 };          // これを過ぎたら負け（放置では勝てない）
  let B = null, api = null, M = null;

  // 空いている場所を探して置き直す（spawnAt と同じ考え方）
  function place(t, x, z, heading) {
    const W = TK.world, rand = api.rand;
    let px = x, pz = z;
    for (let i = 0; i < 40 && (W.blocked(px, pz, 4) || B.tanks.some(o => o !== t && Math.hypot(o.pos.x - px, o.pos.z - pz) < 8)); i++) { px = x + (rand() - 0.5) * 30; pz = z + (rand() - 0.5) * 20; }
    t.pos.set(px, W.height(px, pz), pz); t.heading = heading; t.v = 0;
    if (t.ai) t.ai.last.set(px, 0, pz);
  }
  // 旗が見えるか（建物・木・地形にさえぎられていないか）
  const _a = new V3(), _b = new V3();
  function sees(t, p) {
    const W = TK.world;
    _a.set(t.pos.x, t.pos.y + t.spec.H, t.pos.z); _b.set(p.x, W.height(p.x, p.z) + 4, p.z);
    return W.rayWorld(_a, _b) >= 0.98;
  }
  const foes = () => B.tanks.filter(t => t.team === 1);
  const inZone = (t, z) => !t.dead && Math.hypot(t.pos.x - z.x, t.pos.z - z.z) < z.r;
  // 道沿いの x（草原・森は土の道、ほかはゆるい曲線）
  const routeX = z => TK.world.pathX(z);

  function start(b, opt, a) {
    B = b; api = a;
    const kind = KINDS[opt.mission] ? opt.mission : 'destroy';
    M = B.mission = { kind, name: KINDS[kind].name, goal: KINDS[kind].goal, t: 0, limit: LIMIT[kind] || 0 };
    const crew = B.tanks.filter(t => t.team === 0), lead = B.lead, rand = api.rand;
    if (kind === 'defend') {
      M.zone = Object.assign({}, DEF.zone); M.capture = 0; M.time = DEF.time; M.wave2 = false; M.inside = 0;
      // 敵は先発（6割）と後発に分ける。後発は55秒後に北の端から来る
      const all = foes(), n1 = all.length > 1 ? Math.min(all.length - 1, Math.ceil(all.length * 0.6)) : 1;
      M.later = all.slice(n1).map(t => t.id);
      for (const t of all.slice(n1)) { t.dead = true; t.hidden = true; B.tanks.splice(B.tanks.indexOf(t), 1); api.emit('remove', t); }
      for (const t of foes()) { t.home = null; t.goalPoint = new V3(M.zone.x, 0, M.zone.z); }
    } else if (kind === 'escort') {
      M.trucks = []; M.arrived = 0; M.lost = 0;
      // トラックの耐久: 敵のいちばん強い砲の1発には耐え、2発でやられる
      TK.byId.truck.hp = Math.round(Math.max(...foes().map(t => t.spec.dmg)) * 1.5);
      for (let i = 0; i < 3; i++) {
        const z = -120 - i * 14, t = api.spawnAt('truck', 0, routeX(z), z, 0);
        t.convoy = true; t.ai.free = true; t.ai.face = 0; t.ai.near = 4; t.wp = 0; M.trucks.push(t);
      }
      // 待ち伏せ: 道の両脇の3か所に分かれて陣地を守る
      const spots = [15, 75, 135], all = foes();
      all.forEach((t, i) => {
        const z = spots[i % 3] + (rand() - 0.5) * 20, side = (i % 2 ? 1 : -1), x = routeX(z) + side * (70 + rand() * 40);
        place(t, x, z, side > 0 ? -Math.PI / 2 : Math.PI / 2); t.home = t.pos.clone();
      });
    } else if (kind === 'recon') {
      M.points = [{ x: -95, z: 35 }, { x: 95, z: 70 }, { x: 0, z: 125 }].map(p => Object.assign(p, { r: 60, seen: 0, done: false }));
      M.exit = { x: 0, z: -150, r: 32 };
      // 旗が岩や建物の中に立つと見えなくなるので、空いている所へずらす
      for (const p of M.points) for (let i = 0; i < 40 && TK.world.blocked(p.x, p.z, 3); i++) { p.x += (rand() - 0.5) * 12; p.z += (rand() - 0.5) * 12; }
      const all = foes();
      all.forEach((t, i) => { const p = M.points[i % 3]; place(t, p.x + (rand() - 0.5) * 80, p.z + 45 + rand() * 35, Math.PI); t.home = t.pos.clone(); });
    } else if (kind === 'withdraw') {
      M.exit = { x: 0, z: -160, r: 30 };
      // 自分たちは中ほどから南へ。敵は北の端と両脇から追ってくる
      crew.forEach((t, i) => place(t, (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 14, 85 + (t === lead ? 0 : 10), Math.PI));
      // 3両に1両は横から回り込んで退路をふさぎに来る
      foes().forEach((t, i) => { const flank = i % 3 === 2; place(t, flank ? (i % 2 ? 1 : -1) * 120 : (rand() - 0.5) * 120, flank ? -75 : 170, flank ? (i % 2 ? -1 : 1) * Math.PI / 2 : Math.PI); t.home = null; });
    }
    api.emit('mission', M);
    return M;
  }

  // 毎フレーム: 時間・拠点の取り合い・偵察・トラックの到着
  function update(dt) {
    if (!M || B.state !== 'fight') return;
    M.t += dt;
    const lead = B.lead;
    if (M.kind === 'defend') {
      if (!M.wave2 && M.t > DEF.wave2) {
        M.wave2 = true;
        if (M.later.length) M.later.forEach((id, i) => { const t = api.spawnAt(id, 1, (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 22, 170, Math.PI); t.goalPoint = new V3(M.zone.x, 0, M.zone.z); });
        if (M.later.length) api.emit('wave', 2, M.later.length);
      }
      const enemyIn = foes().some(t => inZone(t, M.zone)), leadIn = lead && inZone(lead, M.zone);
      if (leadIn && M.t < M.time) M.inside += dt;
      if (enemyIn && !leadIn) M.capture = Math.min(1, M.capture + dt / DEF.capture);
      else if (leadIn) M.capture = Math.max(0, M.capture - dt / 30);
    } else if (M.kind === 'recon') {
      for (const p of M.points) if (!p.done && lead && inZone(lead, p) && sees(lead, p)) { p.seen += dt; if (p.seen >= 3) { p.done = true; api.emit('objective', '偵察 ' + M.points.filter(q => q.done).length + '/3'); } }
    } else if (M.kind === 'escort') {
      for (const t of M.trucks) if (!t.dead && !t.arrived && t.pos.z > 168) {
        t.arrived = true; M.arrived++; api.emit('objective', 'トラック到着 ' + M.arrived + '/3');
        t.dead = true; t.hidden = true; B.tanks.splice(B.tanks.indexOf(t), 1); api.emit('remove', t);
      }
      M.lost = M.trucks.filter(t => t.dead && !t.arrived).length;
    }
  }

  // 勝ち負け。null なら続ける
  function judge(alive) {
    const lead = B.lead;
    if (lead && lead.dead) return { state: 'lose', reason: 'lead' };
    if (!alive[0]) return { state: 'lose', reason: '' };
    const allDead = !alive[1];
    switch (M.kind) {
      case 'defend':
        if (M.capture >= 1) return { state: 'lose', reason: 'captured' };
        if (allDead && M.wave2 && inZone(lead, M.zone) && M.inside >= 30) return { state: 'win' };
        if (M.t >= M.time) return M.inside >= M.time * DEF.need ? { state: 'win' } : { state: 'lose', reason: 'absent' };
        return null;
      case 'escort':
        if (M.t > M.limit) return M.arrived >= 2 ? { state: 'win' } : { state: 'lose', reason: 'late' };   // 2台届いていれば、3台目を待つ間の時間切れは勝ち
        if (M.lost >= 2) return { state: 'lose', reason: 'convoy' };
        if (M.arrived >= 2 && M.arrived + M.lost >= 3) return { state: 'win' };
        if (M.arrived >= 2 && allDead) return { state: 'win' };
        return null;
      case 'recon':
        if (M.t > M.limit) return { state: 'lose', reason: 'late' };
        if (M.points.every(p => p.done) && inZone(lead, M.exit)) return { state: 'win' };
        return null;
      case 'withdraw':
        if (M.t > M.limit) return { state: 'lose', reason: 'surrounded' };
        if (M.t > WD_OPEN && inZone(lead, M.exit)) return { state: 'win' };
        return null;
      default:
        if (allDead) return { state: 'win' };
        return M.t > M.limit ? { state: 'lose', reason: 'late' } : null;
    }
  }

  // 画面の一行: いまの目標と進み具合
  function status() {
    if (!M) return '';
    const lead = B.lead;
    switch (M.kind) {
      case 'defend': {
        const inside = lead && inZone(lead, M.zone);
        return '拠点防衛　残り ' + clock(M.time - M.t) + '　拠点にいた ' + Math.floor(M.inside) + '/' + M.time * DEF.need + '秒　奪われ度 ' + Math.round(M.capture * 100) + '%' + (inside ? '' : '　拠点（黄色の円）に入れ！');
      }
      case 'escort': return '車列護衛　残り ' + clock(M.limit - M.t) + '　到着 ' + M.arrived + '/3　失った ' + M.lost + '/3' + (M.trucks.some(t => t.waiting && !t.dead && !t.arrived) ? '　トラックが止まっている（近くの敵を倒すか、近くに戻れ）' : '');
      case 'recon': {
        const n = M.points.filter(p => p.done).length;
        return '偵察　残り ' + clock(M.limit - M.t) + '　' + n + '/3' + (n === 3 ? '　出発地点（緑の円）へ戻れ' : '　青い円に入って旗を見ろ');
      }
      case 'withdraw': return M.t < WD_OPEN ? '撤退戦　撤収の合図まで ' + clock(WD_OPEN - M.t) + '　敵を食い止めろ' : '撤退戦　残り ' + clock(M.limit - M.t) + '　南の味方陣地（緑の円）へ戻れ';
      default: return '殲滅　残り ' + clock(M.limit - M.t) + '　敵を全滅させろ';
    }
  }

  const clock = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

  // 輸送トラック: 道沿いに北へ。護衛（隊長車）が 70m より離れると止まって待つ
  function truckAI(t, dt) {
    const ai = t.ai, lead = B.lead;
    ai.target = null;
    const ahead = t.pos.z + 22, x = routeX(ahead);
    // 護衛（自分）が 70m より離れたとき、または 130m 以内に敵が残っているときは止まって待つ
    t.waiting = !lead || lead.dead || lead.pos.distanceTo(t.pos) > 70 || foes().some(o => !o.dead && o.pos.distanceTo(t.pos) < 130);
    // 前のトラックに近すぎるときも止まる
    const front = M.trucks.find(o => o !== t && !o.dead && !o.arrived && o.pos.z > t.pos.z && o.pos.distanceTo(t.pos) < 13);
    if (t.waiting || front) { ai.goal.copy(t.pos); ai.face = t.heading; }
    else { ai.goal.set(x, 0, Math.min(190, ahead)); ai.face = 0; }
    ai.pace = 0.8;
    api.steer(t, dt);
  }

  // 確認スクリプトで自分の車両も AI が動かすときの行き先（人が遊ぶときは使わない）
  function botGoal(t) {
    if (!M) return;
    const ai = t.ai, set = (x, z) => ai.goal.set(x, 0, z);
    if (M.kind === 'defend') set(M.zone.x + (t.ai.side * 8), M.zone.z + 6);
    else if (M.kind === 'recon') { const p = M.points.find(q => !q.done); if (p) set(p.x, p.z); else set(M.exit.x, M.exit.z); }
    else if (M.kind === 'withdraw') { if (M.t >= WD_OPEN - 25) set(M.exit.x, M.exit.z); else return; }   // 合図の少し前までは戦う
    else if (M.kind === 'escort') {
      // 車列を止めそうな敵（トラックから 200m 以内）がいればそれへ向かい、いなければいちばん後ろのトラックの少し前を進む
      const live = M.trucks.filter(q => !q.dead && !q.arrived), lt = live.sort((a, b) => a.pos.z - b.pos.z)[0];   // いちばん後ろのトラック
      const threat = foes().filter(o => !o.dead && live.some(q => o.pos.distanceTo(q.pos) < 200)).sort((a, b) => a.pos.distanceTo(t.pos) - b.pos.distanceTo(t.pos))[0];
      if (threat) { const d = threat.pos.distanceTo(t.pos), k = Math.max(0, (d - 40) / d); set(t.pos.x + (threat.pos.x - t.pos.x) * k, t.pos.z + (threat.pos.z - t.pos.z) * k); }
      else if (lt) set(lt.pos.x + 16, lt.pos.z + 14);
    }
    if (M.kind !== 'destroy') { ai.free = true; ai.face = Math.atan2(ai.goal.x - t.pos.x, ai.goal.z - t.pos.z); }   // 敵が見えなくても目標へ動く
  }

  return { KINDS, start, update, judge, status, truckAI, botGoal, get current() { return M; } };
})();
