# 史実モードの各戦いを画面なしで戦わせ、決着するか・勝てる見込みがあるか・放置で勝てないかを確かめる。
# 自分の車両も AI が動かす（腕前は仲間と同じ Lv3 相当）。使い方: python tools/history_sim.py [各戦いの回数（既定 3）]
import asyncio, json, sys
from cdp import Page

SETUP = r"""
() => {
  window.requestAnimationFrame = () => 0;
  TK.combat.on = {};
  window.HS = {
    fight(i, idle, seed) {
      const B = TK.combat, opt = TK.history.battleOpt(i);
      opt.seed = seed;
      if (!idle) { opt.bots = true; opt.roster.botSkill = TK.CAMPAIGN.skill(3); }
      B.start(opt);
      let n = 0, bad = 0;
      for (; n < 60 * 660 && B.state === 'fight'; n++) {
        B.update(1 / 60);
        if (n % 60 === 0) for (const t of B.tanks) if (!t.dead && ![t.pos.x, t.pos.z].every(Number.isFinite)) bad++;
      }
      return { battle: TK.HISTORY[i].id, mission: opt.mission, idle: !!idle, state: B.state, reason: B.reason, sec: Math.round(n / 60),
        kills: B.tanks.filter(t => t.team === 1 && t.dead).length, foes: opt.roster.foes.length,
        lost: B.tanks.filter(t => t.team === 0 && t.crew && t.dead).length, bad };
    }
  };
  return true;
}
"""


async def main():
    reps = int(sys.argv[1]) if len(sys.argv) > 1 else 3
    async with Page(9347) as p:
        await p.goto("index.html", 8)
        await p.js(f"({SETUP})()")
        n = await p.js("TK.HISTORY.length")
        res = []
        for i in range(n):
            for k in range(reps):
                r = await p.js(f"HS.fight({i}, false, {2000 + k * 13})")
                res.append(r); print(json.dumps(r, ensure_ascii=False))
            r = await p.js(f"HS.fight({i}, true, 99)")
            res.append(r); print("idle", json.dumps(r, ensure_ascii=False))
        print("--- summary")
        for b in dict.fromkeys(r["battle"] for r in res):
            g = [r for r in res if r["battle"] == b and not r["idle"]]
            idle = [r for r in res if r["battle"] == b and r["idle"]]
            print(f"  {b:9} {g[0]['mission']:9} bot wins {sum(r['state'] == 'win' for r in g)}/{len(g)}  unfinished {sum(r['state'] == 'fight' for r in g)}"
                  f"  kills {round(sum(r['kills'] for r in g) / len(g), 1)}/{g[0]['foes']}  idle {[r['state'] + ('(' + r['reason'] + ')' if r['reason'] else '') for r in idle]}")
        print("bad", sum(r["bad"] for r in res))
        print("\n".join(p.logs[:10]) or "no errors")


asyncio.run(main())
