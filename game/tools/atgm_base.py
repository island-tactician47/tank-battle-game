# ミサイルを足しても、ほかの車両の戦いが変わらないことの確認: python tools/atgm_base.py
#  乱数の種を決めた戦いを画面なしで進め、最後の全車両の位置・耐久を tools/atgm_base.json（足す前に撮ったもの）と比べる
#  基準を撮り直すのは、戦いの中身をわざと変えたときだけ: python tools/atgm_base.py save
import asyncio, json, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from cdp import Page

BASE = pathlib.Path(__file__).resolve().parent / "atgm_base.json"
JS = r"""(() => {
  const B = TK.combat, K = TK.campaign, out = {};
  const run = (name, opt, sec) => {
    B.start(opt);
    for (let i = 0; i < sec * 30 && B.state === 'fight'; i++) B.update(1 / 30);
    out[name] = [B.state, Math.round(B.time), B.tanks.map(t => [t.id, Math.round(t.pos.x * 10), Math.round(t.pos.z * 10), Math.round(t.hp)])];
  };
  for (const stage of [0, 14, 27, 32, 42]) {
    K.reset(); const s = K.state(); s.money = 1e9; s.cleared = 42;
    s.crew = []; s.garage.push({ uid: 'gTop', id: TK.SHOP.cards.find(c => c.tier === 7).ids[0] });
    for (let k = 0; k < 3; k++) { const g = K.buy('tiger'); s.crew.push({ uid: 'c' + (k + 1), name: 'c' + k, xp: 2000, tank: g.uid, kills: 0, battles: 0 }); }
    const o = K.battleOpt(stage); o.seed = 1234 + stage; o.bots = true;
    run('campaign' + stage, o, 90);
  }
  for (const [mode, tank] of [['team', 'tiger'], ['team', 't72'], ['solo', 'm4']]) run(mode + tank, { mode, stage: 'plain', size: 5, difficulty: 'normal', tank, seed: 77, bots: true }, 90);
  K.reset();
  return JSON.stringify(out);
})()"""


async def main():
    save = sys.argv[1:] == ["save"]
    async with Page(9412) as p:
        await p.goto("index.html", 4)
        for _ in range(300):                   # このPCが混んでいると読み込みが遅いので、そろうまで待つ
            if await p.js("!!(window.TK && TK.game && TK.campaign)"):
                break
            await asyncio.sleep(1)
        await p.js("localStorage.clear()")
        new = json.loads(await p.js(JS))
        await p.js("localStorage.clear()")
        logs = p.logs
    assert not logs, logs[:5]
    if save:
        BASE.write_text(json.dumps(new, separators=(",", ":")), encoding="utf-8")
        print("saved", BASE, {k: v[:2] for k, v in new.items()})
        return
    old = json.loads(BASE.read_text(encoding="utf-8"))
    bad = [k for k in old if old[k] != new.get(k)]
    assert not bad, "戦いの結果が変わりました: " + ", ".join(bad)
    print(len(old), "戦とも前と同じ")


asyncio.run(main())
