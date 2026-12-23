# VS大和モードを画面なしで回して、決着（勝ち負け）・時間・部位の破壊・引っかかりを調べる。使い方: python tools/raid_sim.py [回数]
import asyncio, json, sys
from cdp import Page

RUN = r"""
(opt) => {
  const B = TK.combat; B.on = {};
  B.start(opt);
  let n = 0, bad = 0, worst = 0; const still = new Map();
  for (; n < 60 * 1200 && B.state === 'fight'; n++) {
    B.update(1 / 60);
    if (n % 60 === 0) for (const t of B.tanks) {
      if (t.dead) continue;
      if (![t.pos.x, t.pos.y, t.pos.z, t.heading, t.ty, t.pitch, t.v].every(Number.isFinite)) bad++;
      let s = still.get(t) || {x:t.pos.x, z:t.pos.z, sec:0};
      if (Math.hypot(t.pos.x - s.x, t.pos.z - s.z) < 2 && Math.abs(t.input.throttle) > 0.5) s.sec++; else s = {x:t.pos.x, z:t.pos.z, sec:0};
      still.set(t, s); worst = Math.max(worst, s.sec);
      if (t.pos.z > TK.world.shore(t.pos.x)) bad++;          // 海に入った
    }
  }
  const b = B.boss;
  return {state: B.state, sec: Math.round(n / 60), alive: B.tanks.filter(t => !t.dead).length + '/' + B.tanks.length,
    boss: Math.round(b.hp / b.hpMax * 100) + '%', broken: b.parts.filter(q => q.dead).map(q => q.key).join(' '), bad, stuckSec: worst};
}
"""


async def main():
    n = int(sys.argv[1]) if len(sys.argv) > 1 else 6
    async with Page(9341) as p:
        await p.goto("index.html", 8)
        await p.js("TK.game.toMenu(); window.requestAnimationFrame = () => 0;")
        cases = [("tiger", "yamato", "normal"), ("leo2", "yamato", "normal"), ("t55", "yamato", "hard"),
                 ("chiha", "yamato", "easy"), ("m1a2", "musashi", "normal"), ("tiger2", "musashi", "hard")]
        rows = []
        for i in range(n):
            tank, boss, diff = cases[i % len(cases)]
            opt = dict(mode="raid", size=5, difficulty=diff, tank=tank, boss=boss, seed=500 + i, bots=True)
            r = await p.js(f"({RUN})({json.dumps(opt)})")
            rows.append(r)
            print(tank, boss, diff, r)
        print("finished", sum(r["state"] != "fight" for r in rows), "/", n, " wins", sum(r["state"] == "win" for r in rows),
              " bad", sum(r["bad"] for r in rows), " max stuck", max(r["stuckSec"] for r in rows), "s")
        print("\n".join(p.logs[:10]) or "no errors")


asyncio.run(main())
