# キャンペーンを画面なしで通して遊ぶ（任務の種類ごとの結果もまとめる）。ステージを順に戦い（負けたら同じステージをやり直す）、合間に戦車を買い換え、
# 加わった仲間に戦車を買い与える。4面ごとと、各任務の種類の最初の面で「自分は一度も操作しない」戦いも試し、仲間だけで勝てるかを見る（結果は進み具合に入れない）。途中でページを読み込み直し、保存した進み具合が戻るかも確かめる。
# 自分の車両も AI が動かす（腕前は仲間の Lv3 相当）。使い方: python tools/campaign_sim.py [最大の戦闘数]
import asyncio, json, sys
from cdp import Page

SETUP = r"""
() => {
  window.requestAnimationFrame = () => 0;
  TK.combat.on = {};
  window.CS = {
    // 1戦: 戦って結果を返す
    // kind: なし＝自分も AI（命令は「続け」のまま）、'idle'＝自分は一度も操作しない（5分で打ち切り）、'charge'/'hold'＝開始15秒でその命令
    fight(i, kind) {
      const K = TK.campaign, B = TK.combat, opt = K.battleOpt(i), idle = kind === 'idle';
      if (!idle) { opt.bots = true; opt.roster.botSkill = TK.CAMPAIGN.skill(3); }
      B.start(opt);
      let n = 0, bad = 0, gap = 0, gapN = 0, stuck = 0; const still = new Map();
      for (; n < 60 * (idle ? 480 : 900) && B.state === 'fight'; n++) {
        if (n === 60 * 15 && (kind === 'charge' || kind === 'hold')) TK.squad.order(kind);
        B.update(1 / 60);
        if (n % 60 === 0) for (const t of B.tanks) {
          if (t.dead) continue;
          if (![t.pos.x, t.pos.z, t.heading].every(Number.isFinite)) bad++;
          if (t.squad && B.lead && !B.lead.dead) { gap += t.pos.distanceTo(B.lead.pos); gapN++; }
          let q = still.get(t) || { x: t.pos.x, z: t.pos.z, sec: 0 };
          if (Math.hypot(t.pos.x - q.x, t.pos.z - q.z) < 2 && Math.abs(t.input.throttle) > 0.5) q.sec++; else q = { x: t.pos.x, z: t.pos.z, sec: 0 };
          still.set(t, q); stuck = Math.max(stuck, q.sec);
        }
      }
      if (B.state === 'fight') B.state = 'lose';           // 時間切れは負け扱い
      const lost = B.tanks.filter(t => t.team === 0 && t.dead).length;
      const extra = { gap: gapN ? Math.round(gap / gapN) : 0, stuck };
      if (kind) return Object.assign({ stage: i + 1, kind, mission: opt.mission, win: B.state === 'win', state: B.state, reason: B.reason, sec: Math.round(n / 60), kills: B.tanks.filter(t => t.team === 1 && t.dead).length,
        foes: opt.roster.foes.length, team: 1 + opt.roster.allies.length, leadDead: !!(B.lead && B.lead.dead), bad }, extra);
      const r = K.finish(B, i);
      return { stage: i + 1, mission: opt.mission, win: r.win, sec: Math.round(n / 60), kills: r.kills, myKills: r.myKills, foes: opt.roster.foes.length,
        team: 1 + opt.roster.allies.length, lost, pay: r.pay, promoted: r.promoted, ups: r.crew.filter(c => c.lv > c.lv0).map(c => c.name + '→Lv' + c.lv), joined: r.joined, reason: B.reason, bad, ...extra };
    },
    // 合間の買い物: 雇える枠があれば雇い、各自いちばん強い車両へ買い換える（2割以上強くなるときだけ）
    shop() {
      const K = TK.campaign, D = TK.CAMPAIGN, s = K.state(), log = [];
      const pw = id => D.power(TK.byId[id]);
      const seats = ['player'].concat(s.crew.map(c => c.uid));
      for (const who of seats) {
        const cur = who === 'player' ? s.player : (s.crew.find(c => c.uid === who) || {}).tank;
        const now = cur ? pw(K.tankOf(cur).id) : 0;
        const spare = s.garage.find(g => !K.holder(g.uid) && pw(g.id) > now * 1.2);
        if (spare) { K.assign(who, spare.uid); log.push((who === 'player' ? '自分' : '仲間') + ' ' + spare.id + '（車庫から）'); continue; }
        // 自分は乗っている車両を先に売れないので手持ちだけで、仲間は今の車両を売ったお金も足して買う
        const budget = s.money + (cur && who !== 'player' ? Math.round(D.PRICE[K.tankOf(cur).id] * D.SELL / 10) * 10 : 0);
        const best = TK.TANKS.filter(t => D.PRICE[t.id] <= budget && pw(t.id) > now * 1.2)
          .sort((a, b) => pw(b.id) - pw(a.id))[0];
        if (!best) continue;
        if (cur && who !== 'player') { K.state().crew.find(c => c.uid === who).tank = null; K.sell(cur); }
        const g = K.buy(best.id); if (typeof g === 'string') continue;
        K.assign(who, g.uid);
        if (cur && who === 'player') K.sell(cur);
        log.push((who === 'player' ? '自分' : '仲間') + ' ' + best.id + ' ' + D.PRICE[best.id] + '円');
      }
      return log;
    },
    snap() {
      const K = TK.campaign, s = K.state();
      return { money: s.money, rank: K.rank().name, cleared: s.cleared, me: K.tankOf(s.player).id,
        crew: s.crew.map(c => c.name + ' Lv' + K.level(c) + ' ' + (c.tank ? K.tankOf(c.tank).id : '-')) };
    }
  };
  return true;
}
"""


async def main():
    limit = int(sys.argv[1]) if len(sys.argv) > 1 else 220
    async with Page(9343) as p:
        await p.goto("index.html", 8)
        await p.js("localStorage.removeItem(TK.campaign.KEY); TK.campaign.reset(); TK.game.toMenu();")
        await p.js(f"({SETUP})()")
        print("start", await p.js("CS.snap()"))
        rows, idles, reloaded, saveOk, tested = [], [], False, None, set()
        for n in range(limit):
            i = await p.js("Math.min(TK.campaign.state().cleared, TK.CAMPAIGN.STAGES.length - 1)")
            kind = await p.js(f"TK.CAMPAIGN.STAGES[{i}].mission")
            if ((i + 1) % 4 == 0 or kind not in tested) and i not in tested:
                tested.add(kind)
                tested.add(i)
                r = await p.js(f"CS.fight({i}, 'idle')")
                idles.append(r)
                print("idle", json.dumps(r, ensure_ascii=False))
                if (i + 1) % 12 == 0:
                    for k in ("charge", "hold"):
                        print(k, json.dumps(await p.js(f"CS.fight({i}, '{k}')"), ensure_ascii=False))
            r = await p.js(f"CS.fight({i})")
            rows.append(r)
            buys = await p.js("CS.shop()")
            print(json.dumps(r, ensure_ascii=False), "|", "、".join(buys))
            if r["win"] and r["stage"] % 5 == 0:
                print("=== after stage", r["stage"], "battles", len(rows), json.dumps(await p.js("CS.snap()"), ensure_ascii=False))
            if not reloaded and await p.js("TK.campaign.state().cleared") >= 4:
                # 読み込み直し: 保存された進み具合がそのまま戻るか
                before = await p.js("JSON.stringify(TK.campaign.state())")
                await p.goto("index.html", 8)
                for _ in range(60):
                    if await p.js("!!(window.TK && TK.campaign && TK.game)"):
                        break
                    await asyncio.sleep(1)
                await p.js(f"({SETUP})()")
                after = await p.js("JSON.stringify(TK.campaign.load())")
                saveOk = before == after
                reloaded = True
                print("--- reload: save/load", "OK" if saveOk else "MISMATCH", await p.js("CS.snap()"))
            if await p.js("TK.campaign.state().cleared") >= await p.js("TK.CAMPAIGN.STAGES.length"):
                break
        snap = await p.js("CS.snap()")
        wins = [r for r in rows if r["win"]]
        print("end", snap)
        total = await p.js("TK.CAMPAIGN.STAGES.length")
        print("by 10 stages (battles, wins, kills/battle, foes/battle, my kills/battle):")
        for a in range(0, total, 10):
            g = [r for r in rows if a < r["stage"] <= a + 10]
            if g:
                print(f"  {a + 1}-{a + 10}", len(g), sum(r["win"] for r in g), round(sum(r["kills"] for r in g) / len(g), 1),
                      round(sum(r["foes"] for r in g) / len(g), 1), round(sum(r["myKills"] for r in g) / len(g), 1))
        for mk in ("destroy", "defend", "escort", "recon", "withdraw", "flagship", "capture", "horde", "sweep"):
            g = [r for r in rows if r["mission"] == mk]
            if g:
                print(f"  {mk:9}", "battles", len(g), "wins", sum(r["win"] for r in g), "avg sec", round(sum(r["sec"] for r in g) / len(g)),
                      "kills", round(sum(r["kills"] for r in g) / len(g), 1), "reasons", sorted(set(r["reason"] for r in g if not r["win"])))
        print("idle player: wins", sum(r["win"] for r in idles), "/", len(idles), [(r["stage"], r["mission"], r["state"], r["reason"] or ("lead dead" if r["leadDead"] else ""), r["kills"], r["foes"]) for r in idles])
        print("losses by lead destroyed", sum(1 for r in rows if r.get("reason") == "lead"), "/", sum(1 for r in rows if not r["win"]),
              " crew distance to lead avg", round(sum(r["gap"] for r in rows) / len(rows)), "m  max stuck", max(r["stuck"] for r in rows), "s")
        print("battles", len(rows), " wins", len(wins), " cleared", snap["cleared"], "/", total,
              " kills per battle", round(sum(r["kills"] for r in rows) / len(rows), 1),
              " my kills per battle", round(sum(r["myKills"] for r in rows) / len(rows), 1),
              " save/load", saveOk, " bad", sum(r["bad"] for r in rows))
        print("\n".join(p.logs[:10]) or "no errors")


asyncio.run(main())
