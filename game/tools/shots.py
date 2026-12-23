# 画面の撮影と指の同時操作の確認。使い方: python tools/shots.py <出力先フォルダ> [ゲームのhtml]
import asyncio, pathlib, sys
from cdp import Page

OUT = pathlib.Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True)
GAME = sys.argv[2] if len(sys.argv) > 2 else "index.html"


async def main():
    async with Page() as p:
        await p.size(1500, 1000)
        for i in range(3):
            await p.goto(f"viewer.html?from={i * 9}&n=9", 3)
            await p.shot(OUT / f"tanks{i}.png")
        await p.size(844, 390, mobile=True)
        await p.goto(GAME, 3)
        await p.shot(OUT / "menu.png")
        for stage, mode, tank in [("plain", "team", "tiger"), ("town", "solo", "t10"), ("desert", "team", "m1a2"), ("snow", "team", "t34")]:
            await p.js(f"TK.game.start({{stage:'{stage}',mode:'{mode}',tank:'{tank}',seed:12}})")
            await asyncio.sleep(3)
            await p.shot(OUT / f"battle_{stage}.png")
        # スティック・照準・発射を同時に
        await p.js("TK.game.start({stage:'plain',mode:'team',tank:'tiger',seed:5})")
        await asyncio.sleep(2)
        state = "JSON.stringify({x:TK.combat.player.pos.x,z:TK.combat.player.pos.z,h:TK.combat.player.heading,yaw:TK.game.cam.yaw,shells:TK.combat.shells.length,reload:TK.combat.player.reload,stick:[TK.controls.state.x,TK.controls.state.y],fire:TK.controls.state.fire})"
        print("before ", await p.js(state))
        stick = await p.js("(()=>{const r=document.getElementById('stick').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()")
        fire = await p.js("(()=>{const r=document.getElementById('fire').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()")
        s = (0, stick[0], stick[1])
        await p.touch("touchStart", [s])
        s = (0, stick[0] + 25, stick[1] - 60)
        await p.touch("touchMove", [s])
        await p.touch("touchStart", [s, (1, 500, 180)])
        for k in range(1, 9):
            await p.touch("touchMove", [s, (1, 500 + k * 14, 180 - k * 2)])
        await p.touch("touchStart", [s, (1, 612, 164), (2, fire[0], fire[1])])
        await asyncio.sleep(0.25)
        print("holding", await p.js(state))
        await p.shot(OUT / "multitouch.png")
        await asyncio.sleep(1.5)
        print("after  ", await p.js(state))
        await p.touch("touchEnd", [])
        await asyncio.sleep(0.3)
        print("release", await p.js(state))
        await p.js("TK.game.sel.seed=0")
        await p.size(390, 844, mobile=True)
        await asyncio.sleep(1)
        await p.shot(OUT / "portrait.png")
        print("\n".join(p.logs[:15]) or "no errors")


asyncio.run(main())
