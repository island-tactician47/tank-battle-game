# 撃破時の照準鏡・指2本・観戦中の視点・再戦の確認。戦車戦フォルダで python tools/regress.py
import asyncio, sys
sys.path.insert(0,'tools')
from cdp import Page
async def main():
    async with Page(9345) as p:
        await p.size(844,390,mobile=True)
        await p.goto("index.html",3)
        print("tanks", await p.js("TK.TANKS.length"))
        await p.js("TK.game.start({stage:'desert',mode:'team',tank:'tiger',seed:4}); TK.controls.state.scope=true")
        await asyncio.sleep(1)
        await p.js("TK.combat.player.hp=0; TK.combat.player.dead=true")
        await asyncio.sleep(2)
        print("dead: scope", await p.js("TK.controls.state.scope"), "fov", await p.js("Math.round(TK.game.camera.fov)"))
        # 観戦中の左下ドラッグで視点が回る
        y0 = await p.js("TK.game.cam.yaw")
        await p.touch("touchStart", [(0,100,300)])
        for k in range(1,6): await p.touch("touchMove", [(0,100+k*20,300)])
        await p.touch("touchEnd", [])
        await asyncio.sleep(0.5)
        print("dead drag turned", abs(await p.js("TK.game.cam.yaw") - y0) > 0.05)
        # スティックに指2本
        await p.js("TK.game.start({stage:'plain',mode:'team',tank:'tiger',seed:4})")
        await asyncio.sleep(1)
        c = await p.js("(()=>{const r=document.getElementById('stick').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()")
        a=(0,c[0],c[1]); b=(1,c[0]+20,c[1])
        await p.touch("touchStart",[a]); await p.touch("touchStart",[a,b]); await p.touch("touchEnd",[b])
        await p.touch("touchMove",[(0,c[0],c[1]-60)])
        await asyncio.sleep(0.3)
        print("two fingers stick", await p.js("[TK.controls.state.x, TK.controls.state.y]"))
        await p.touch("touchEnd",[])
        for i in range(6):
            await p.js("TK.game.start({stage:'town',mode:'team',tank:'t10',seed:%d})" % (i+1)); await asyncio.sleep(0.4)
            await p.js("TK.game.toMenu()"); await asyncio.sleep(0.4)
        print("after 6 restarts", await p.js("TK.game.start({stage:'plain',mode:'solo',tank:'t10',seed:2}), 'ok'"))
        await asyncio.sleep(1)
        print("\n".join(p.logs[:6]) or "no errors")
asyncio.run(main())
