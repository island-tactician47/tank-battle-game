# 対戦車ミサイル（m901・brdm_at）の確認: python tools/atgm_check.py
#  実時間ではなく B.update(1/60) を直接回す。誘導・誘導切れ・最短射程・仲間AIを順に調べ、最後に結果の表を出す
import asyncio, json, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from cdp import Page

LIB = r"""
window.L = (() => {
  const B = TK.combat, W = TK.world, V = THREE.Vector3, DT = 1 / 60;
  let p, e, log;
  const run = sec => { for (let i = 0; i < sec * 60; i++) B.update(DT); };
  const chest = t => new V(t.pos.x, t.pos.y + t.p.deck * 0.95, t.pos.z);
  // 自分（ミサイル車）と、その北 dist m を東へ走る敵の2両だけにする
  function setup(dist, shooter, target) {
    B.start({ mode: 'team', stage: 'plain', size: 1, difficulty: 'normal', tank: shooter || 'm901', seed: 5 });
    p = B.player; e = B.makeTank(target || 'tiger', 1, 0, 0, Math.PI / 2, false);
    B.tanks = [p, e]; e.ai = null; p.ai = null; B.lead = p;
    let spot = null;
    for (let z = -150; z <= 150 - dist && !spot; z += 10) for (let x = -120; x <= 90 && !spot; x += 10) {
      let ok = !W.blocked(x, z, 6);
      for (let k = -30; ok && k <= 60; k += 5) ok = !W.blocked(x + k, z + dist, 4) && W.rayShell(new V(x, W.height(x, z) + 2.2, z), new V(x + k, W.height(x + k, z + dist) + 1, z + dist)) > 1;
      if (ok) spot = [x, z];
    }
    if (!spot) throw new Error('開けた場所がない ' + dist);
    p.pos.set(spot[0], 0, spot[1]); p.heading = 0; e.pos.set(spot[0] - 20, 0, spot[1] + dist); e.heading = Math.PI / 2;
    e.hp = 1e9; p.hp = 1e9;
    log = { hit: 0, dud: 0, move: 0, ground: 0 };
    B.on.hit = (t, f) => { if (t === e && f === p) log.hit++; };
    B.on.atgm = (t, why) => log[why === 'near' ? 'dud' : 'move']++;
    B.on.impact = (at, kind) => { if (kind === 'ground') { log.ground++; log.at = [Math.round(at.x - p.pos.x), Math.round(at.z - p.pos.z)]; } };
    p.input.aim.copy(chest(e)); run(0.05); e.pos.x = spot[0] - 20;
    for (let i = 0; i < 240; i++) { p.input.aim.copy(chest(e)); B.update(DT); }
    p.reload = 0;
  }
  // 撃って、着弾まで aimFn の所を狙い続ける。each は毎コマの追加操作
  function shoot(aimFn, each) {
    p.input.fire = true; let t = 0, guided = [];
    p.input.aim.copy(chest(e)); B.update(DT);
    const fired = B.shells.length;
    while (B.shells.length && t < 14) { aimFn(); if (each) each(t); B.update(DT); t += DT; if (B.shells[0]) guided.push(!!B.shells[0].guide); }
    return { fired, sec: +t.toFixed(2), guidedEnd: guided.length ? guided[guided.length - 1] : null, ...log };
  }
  return {
    setup, shoot, run, chest, get p() { return p; }, get e() { return e; },
    // 走る目標。track: 照準を合わせ続ける / hold: 撃った瞬間の所から動かさない（誘導が効いていることの対照）
    moving(dist, target, mode, shooter) {
      setup(dist, shooter, target); const first = chest(e);
      e.input.throttle = 1; for (let i = 0; i < 150; i++) { p.input.aim.copy(chest(e)); B.update(DT); }
      const at = chest(e), v = e.v, r = shoot(() => p.input.aim.copy(mode === 'track' ? chest(e) : at));
      return { v: +v.toFixed(1), ...r };
    },
    off() { setup(150); const at = chest(e).add(new V(40, 0, 0)); return shoot(() => p.input.aim.copy(at)); },
    dies() { setup(200); let was = null; const r = shoot(() => p.input.aim.copy(chest(e)), t => { if (t > 0.5) { p.dead = true; } if (t > 0.7 && was === null && B.shells[0]) was = [B.shells[0].guide, B.shells[0].vel.y < 0]; }); return { ...r, was }; },
    drives() { setup(200); let was = null; const r = shoot(() => p.input.aim.copy(chest(e)), t => { if (t > 0.3) p.input.throttle = 1; if (t > 1.2 && was === null && B.shells[0]) was = [B.shells[0].guide, B.shells[0].vel.y < 0]; if (t > 1.3) p.input.aim.copy(chest(e)); }); return { ...r, was }; },
    whileMoving() { setup(150); p.input.throttle = 1; run(1.5); p.input.fire = true; B.update(DT); return { shells: B.shells.length, ...log }; },
    second() { setup(250); p.input.fire = true; B.update(DT); p.reload = 0; p.input.fire = true; B.update(DT); return B.shells.length; },
    ground() { setup(150); const g = chest(e); g.set(p.pos.x, 0, p.pos.z + 90); g.y = W.height(g.x, g.z); return shoot(() => p.input.aim.copy(g)); },
    near(d) { setup(d); return shoot(() => p.input.aim.copy(chest(e))); },
    // 建物などの陰の目標
    wall() {
      for (const stage of Object.keys(TK.STAGES || {})) {
        setup(150); B.start({ mode: 'team', stage, size: 1, difficulty: 'normal', tank: 'm901', seed: 9 });
        p = B.player; e = B.tanks.find(t => t.team === 1); B.tanks = [p, e]; p.ai = null; e.ai = null; B.lead = p; e.hp = 1e9; p.hp = 1e9;
        for (let x = -100; x <= 100; x += 7) for (let z = -100; z <= -50; z += 7) {
          if (W.blocked(x, z, 5) || W.blocked(x, z + 150, 4)) continue;
          const a = new V(x, W.height(x, z) + 3, z), b = new V(x, W.height(x, z + 150) + 1.3, z + 150);
          if ((k => k < 0.6 || k > 0.9)(W.rayShell(a, b))) continue;
          p.pos.set(x, 0, z); p.heading = 0; e.pos.set(x, 0, z + 150);
          log = { hit: 0, dud: 0, move: 0, ground: 0 }; B.on.hit = (t, f) => { if (t === e) log.hit++; }; B.on.impact = (at, k) => { if (k === 'ground') log.ground++; };
          for (let i = 0; i < 240; i++) { p.input.aim.copy(chest(e)); B.update(DT); }
          if (Math.hypot(p.pos.x - x, p.pos.z - z) > 1) continue;
          p.reload = 0;
          return { stage, ...shoot(() => p.input.aim.copy(chest(e))) };
        }
      }
      return null;
    },
    // 仲間AI: 仲間3両（と自分もAI）がミサイル車に乗って戦う
    allies(opt, tank, sec) {
      const K = TK.campaign; K.reset(); const s = K.state(); s.money = 1e9; s.cleared = 42; s.crew = []; s.garage.push({ uid: 'gTop', id: TK.SHOP.cards.find(c => c.tier === 7).ids[0] });
      for (let k = 0; k < 3; k++) { const g = K.buy(tank); s.crew.push({ uid: 'c' + (k + 1), name: 'c' + k, xp: 2000, tank: g.uid, kills: 0, battles: 0 }); }
      let o = typeof opt === 'number' ? K.battleOpt(opt) : opt; if (typeof opt !== 'number') Object.assign(o, { tank, allies: s.crew.map((c, i) => Object.assign({}, K.battleOpt(0).allies && K.battleOpt(0).allies[i], { id: tank })) });
      o.bots = true; o.seed = 31;
      const n = { fired: 0, hit: 0, ship: 0, dud: 0, near: 0 }, mine = t => t.team === 0 && t.id === tank;
      // near: 最短射程の内側の目標へ撃った数（不発 dud は、途中の地物に早く当たった分も数えるので別）
      B.on.fire = t => { if (mine(t)) { n.fired++; const o = t.ai && t.ai.target; if (t.spec.atgm && o && t.pos.distanceTo(o.pos) < t.spec.atgm.min) n.near++; } };
      B.on.hit = (t, f) => { if (mine(f)) n.hit++; };
      B.on.atgm = (t, why) => { if (mine(t) && why === 'near') n.dud++; };
      B.on.impact = null; B.on.shipHit = f => { if (mine(f)) n.ship++; };
      B.start(o);
      const count = B.tanks.filter(mine).length;
      for (let i = 0; i < sec * 30 && B.state === 'fight'; i++) B.update(1 / 30);
      K.reset();
      return { tanks: count, state: B.state, t: Math.round(B.time), ...n };
    }
  };
})();
"""


async def main():
    async with Page(9413) as pg:
        await pg.goto("index.html", 4)
        for _ in range(300):                   # このPCが混んでいると読み込みが遅いので、そろうまで待つ
            if await pg.js("!!(window.TK && TK.game && TK.campaign)"):
                break
            await asyncio.sleep(1)
        await pg.js("localStorage.clear()")
        await pg.js(LIB)

        async def q(expr):
            return json.loads(await pg.js("JSON.stringify(" + expr + ")"))

        out, bad = {}, []

        def check(name, val, ok):
            out[name] = val
            print(("ok " if ok else "NG ") + name, json.dumps(val, ensure_ascii=False), flush=True)
            if not ok:
                bad.append(name)

        print("値段", await q("['m901','brdm_at'].map(i => [i, TK.CAMPAIGN.PRICE[i], TK.siege.price(i), TK.TANKS.some(t => t.id === i)])"))
        for shooter in ("m901", "brdm_at"):
            for target in ("tiger", "m18"):
                for dist in (90, 150, 250):
                    a = await q(f"L.moving({dist}, '{target}', 'track', '{shooter}')")
                    b = await q(f"L.moving({dist}, '{target}', 'hold', '{shooter}')")
                    check(f"{shooter} → {target} {dist}m 追う/固定", [a["v"], a["hit"], a["sec"], b["hit"]], a["hit"] == 1 and b["hit"] == 0)
        r = await q("L.off()"); check("照準を外す", r, r["hit"] == 0)
        r = await q("L.dies()"); check("撃った車両がやられる", r, r["hit"] == 0 and r["was"] == [False, True])
        r = await q("L.drives()"); check("撃った車両が走り出す", r, r["hit"] == 0 and r["was"] == [False, True])
        r = await q("L.whileMoving()"); check("走りながらは撃てない", r, r["shells"] == 0 and r["move"] == 1)
        r = await q("L.second()"); check("誘導中は次を撃てない", r, r == 1)
        r = await q("L.ground()"); check("地面を狙うと地面で止まる", r, r["ground"] == 1 and r["hit"] == 0 and 80 < r["at"][1] < 100)
        r = await q("L.wall()"); check("壁・地形の陰", r, r is not None and r["hit"] == 0 and r["ground"] >= 1)
        for d in (30, 55):
            r = await q(f"L.near({d})"); check(f"最短射程の内側 {d}m", r, r["hit"] == 0 and r["dud"] == 1)
        r = await q("L.near(90)"); check("最短射程の外 90m", r, r["hit"] == 1 and r["dud"] == 0)
        for tank in ("m901", "brdm_at"):
            for stage in (0, 5, 14, 27, 32, 42):
                r = await q(f"L.allies({stage}, '{tank}', 150)")
                check(f"仲間AI {tank} 面{stage + 1}", r, r["tanks"] >= 3 and r["near"] == 0)
        out["logs"] = pg.logs
        await pg.js("localStorage.clear()")
        if pg.logs:
            bad.append("エラー " + str(pg.logs[:5]))
    print("NG: " + str(bad) if bad else "全部通った")


asyncio.run(main())
