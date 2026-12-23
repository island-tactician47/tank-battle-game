# AI同士の対戦を画面なしで回して、決着・異常値・引っかかりを調べる。使い方: python tools/sim.py [回数]
import asyncio, json, sys
from cdp import Page

RUN = r"""
(opt) => {
  const B = TK.combat; B.on = {};
  B.start(opt);
  const still = new Map(); let bad = 0, worst = 0, shots = 0, hits = {pen:0, partial:0, bounce:0};
  B.on.fire = () => shots++; B.on.hit = (t, f, r) => hits[r.kind]++; let wrecks = 0, wet = 0; B.on.wreck = () => wrecks++;
  let n = 0;
  for (; n < 60 * 600 && B.state === 'fight'; n++) {
    B.update(1 / 60);
    if (n % 60 === 0) for (const t of B.tanks) {
      if (t.dead) continue;
      if (![t.pos.x, t.pos.y, t.pos.z, t.heading, t.ty, t.pitch, t.v].every(Number.isFinite)) bad++;
      let s = still.get(t) || {x:t.pos.x, z:t.pos.z, sec:0};
      if (Math.hypot(t.pos.x - s.x, t.pos.z - s.z) < 4 && t.input.throttle > 0.5) s.sec++; else s = {x:t.pos.x, z:t.pos.z, sec:0};
      still.set(t, s); worst = Math.max(worst, s.sec);
      if (TK.world.slow(t.pos.x, t.pos.z) < 1) wet++;
    }
  }
  return {state: B.state, sec: Math.round(n / 60), alive: B.alive, bad, stuckSec: worst, shots, ...hits, wrecks, wetSec: wet};
}
"""


async def main():
    n = int(sys.argv[1]) if len(sys.argv) > 1 else 36
    async with Page(9340) as p:
        await p.goto("index.html", 2.5)
        await p.js("TK.game.toMenu(); window.requestAnimationFrame = () => 0;")
        stages, eras = ["plain", "town", "desert", "snow", "forest", "marsh"], {"ww2": "tiger", "cold": "leo1", "modern": "leo2"}
        rows = []
        for i in range(n):
            era = list(eras)[(i // 6) % 3]
            opt = dict(mode="team", stage=stages[i % 6], size=5, difficulty="normal", tank=eras[era], seed=100 + i, bots=True)
            r = await p.js(f"({RUN})({json.dumps(opt)})")
            r["stage"] = opt["stage"]
            rows.append(r)
            print(era, opt["stage"], r)
        print("finished", sum(r["state"] != "fight" for r in rows), "/", n,
              " wins team0", sum(r["state"] == "win" for r in rows), " NaN", sum(r["bad"] for r in rows),
              " max stuck", max(r["stuckSec"] for r in rows), "s")
        for st in stages:
            g = [r for r in rows if r.get("stage") == st]
            if g:
                print(f"  {st}: finished {sum(r['state'] != 'fight' for r in g)}/{len(g)}  avg {round(sum(r['sec'] for r in g) / len(g))}s  stuck max {max(r['stuckSec'] for r in g)}s  wrecks {sum(r['wrecks'] for r in g)}  in water {sum(r['wetSec'] for r in g)} tank-s")
        print("\n".join(p.logs[:10]) or "no errors")


asyncio.run(main())
