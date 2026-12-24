# 任務の種類ごとに画面なしで戦わせ、決着するか・放置で勝てないかを確かめる。
# 自分の車両も AI が動かす（opt.bots）。仲間は3人（Lv3）。放置（idle）は自分が一度も動かない。
# 使い方: python tools/mission_sim.py [各任務の回数（既定 3）]
import json, sys
from cdp import Page

SETUP = r"""
() => {
  window.requestAnimationFrame = () => 0;
  TK.combat.on = {};
  window.MS = {
    fight(stage, kind, idle, seed) {
      const D = TK.CAMPAIGN, g = D.STAGES[stage], era = g.era, B = TK.combat;
      const mine = TK.TANKS.filter(t => t.era === era).sort((a, b) => D.power(b) - D.power(a));
      const me = mine[Math.floor(mine.length / 3)].id;
      const opt = { mode: 'team', stage: g.stage, difficulty: 'easy', tank: me, size: 4, mission: kind, seed,
        roster: { allies: [1, 2, 3].map(k => ({ id: me, crew: 'c' + k, level: 3, skill: D.skill(3) })), foes: g.foes.slice(), botSkill: D.skill(3) },
        campaign: { stage } };
      if (!idle) opt.bots = true;
      B.start(opt);
      let n = 0, bad = 0;
      for (; n < 60 * 760 && B.state === 'fight'; n++) {
        B.update(1 / 60);
        if (n % 60 === 0) for (const t of B.tanks) if (!t.dead && ![t.pos.x, t.pos.z].every(Number.isFinite)) bad++;
      }
      const M = B.mission;
      const info = M.kind === 'defend' ? 'inside ' + Math.round(M.inside) + ' cap ' + Math.round(M.capture * 100) + '%'
        : M.kind === 'escort' ? 'arrived ' + M.arrived + ' lost ' + M.lost
        : M.kind === 'recon' ? 'seen ' + M.points.filter(p => p.done).length : '';
      return { stage: stage + 1, kind, idle: !!idle, state: B.state, reason: B.reason, sec: Math.round(n / 60),
        kills: B.tanks.filter(t => t.team === 1 && t.dead).length, foes: g.foes.length, info, bad };
    }
  };
  return true;
}
"""


async def main():
    reps = int(sys.argv[1]) if len(sys.argv) > 1 else 3
    async with Page(9345) as p:
        await p.goto("index.html", 8)
        await p.js(f"({SETUP})()")
        # 時代が分かれるように、各任務の面を最大 reps 個選ぶ
        stages = await p.js("TK.CAMPAIGN.STAGES.map(g => g.mission)")
        res = []
        for kind in ("destroy", "defend", "escort", "recon", "withdraw", "flagship", "capture", "horde", "sweep", "battery", "fortress"):
            idx = [i for i, m in enumerate(stages) if m == kind]
            pick = [idx[round(k * (len(idx) - 1) / max(1, reps - 1))] for k in range(reps)] if reps > 1 else idx[:1]
            for k, i in enumerate(pick):
                r = await p.js(f"MS.fight({i}, '{kind}', false, {1000 + k * 7})")
                res.append(r); print(json.dumps(r, ensure_ascii=False))
            r = await p.js(f"MS.fight({pick[0]}, '{kind}', true, 77)")
            res.append(r); print("idle", json.dumps(r, ensure_ascii=False))
        print("--- summary")
        for kind in ("destroy", "defend", "escort", "recon", "withdraw", "flagship", "capture", "horde", "sweep", "battery", "fortress"):
            g = [r for r in res if r["kind"] == kind and not r["idle"]]
            idle = [r for r in res if r["kind"] == kind and r["idle"]]
            print(f"  {kind:9} bot wins {sum(r['state'] == 'win' for r in g)}/{len(g)}  unfinished {sum(r['state'] == 'fight' for r in g)}"
                  f"  idle {[r['state'] + ('(' + r['reason'] + ')' if r['reason'] else '') for r in idle]}")
        print("bad", sum(r["bad"] for r in res))
        print("\n".join(p.logs[:10]) or "no errors")


import asyncio
asyncio.run(main())
