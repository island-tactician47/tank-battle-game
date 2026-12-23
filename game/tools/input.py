# 実際のマウス・キーで撃つ数、至近距離の命中、同時代の組み合わせの撃破に要る弾数を調べる
import asyncio
from cdp import Page


async def main():
    async with Page(9343) as p:
        await p.size(1000, 600)
        await p.goto("index.html", 3)
        await p.js("TK.game.start({stage:'desert',mode:'solo',tank:'tiger',seed:4}); window.__n=0; const f=TK.combat.on.fire; TK.combat.on.fire=(t,a,b)=>{if(t.isPlayer)__n++; f(t,a,b)}; const e=TK.combat.tanks[1]; e.ai=null")

        async def shots(label, action):
            await p.js("TK.combat.player.reload=0; __n=0")
            await action()
            await asyncio.sleep(0.6)
            await p.js("TK.combat.player.reload=0")
            await asyncio.sleep(0.8)
            print(label, await p.js("__n"), await p.js("TK.controls.state.fire"))

        async def mouse(kind, x, y):
            await p.cmd("Input.dispatchMouseEvent", type=kind, x=x, y=y, button="left", clickCount=1, buttons=1)

        async def click():
            await mouse("mousePressed", 500, 200)
            await mouse("mouseReleased", 500, 200)

        async def drag():
            await mouse("mousePressed", 500, 200)
            await mouse("mouseMoved", 560, 210)
            await mouse("mouseReleased", 560, 210)

        async def space():
            key = dict(key=" ", code="Space", windowsVirtualKeyCode=32)
            await p.cmd("Input.dispatchKeyEvent", type="keyDown", **key)
            await p.cmd("Input.dispatchKeyEvent", type="keyUp", **key)

        await shots("click shots/held", click)
        await shots("drag  shots/held", drag)
        await shots("space shots/held", space)

        for d in (6, 7, 9, 12):
            r = await p.js("""(async(d)=>{const B=TK.combat,P=B.player,W=TK.world,e=B.tanks[1];W.obstacles.length=0;e.ai=null;e.hp=e.spec.hp;
              e.pos.set(P.pos.x,W.height(P.pos.x,P.pos.z+d),P.pos.z+d);e.heading=Math.PI;P.heading=0;TK.game.cam.yaw=0;TK.game.cam.pitch=-0.16;
              await new Promise(r=>setTimeout(r,300));for(let i=0;i<150&&P.off>0.01;i++)await new Promise(r=>setTimeout(r,100));const h=e.hp;P.reload=0;B.fire(P);await new Promise(r=>setTimeout(r,500));return h-e.hp})(%d)""" % d)
            print("point blank", d, "m damage", r)
        async def ev(kind, x, y, button="none", buttons=0):
            await p.cmd("Input.dispatchMouseEvent", type=kind, x=x, y=y, button=button, buttons=buttons, clickCount=1)

        async def hover():
            await ev("mouseMoved", 500, 200); await ev("mouseMoved", 620, 210)

        async def moving_click():
            await ev("mousePressed", 500, 200, "left", 1); await ev("mouseMoved", 560, 210, "left", 1); await ev("mouseReleased", 560, 210, "left", 0)

        async def right_click():
            await ev("mousePressed", 500, 200, "right", 2); await ev("mouseReleased", 500, 200, "right", 0)

        async def right_hold_left():
            await ev("mousePressed", 500, 200, "right", 2); await ev("mousePressed", 500, 200, "left", 3)
            await ev("mouseReleased", 500, 200, "left", 2); await ev("mouseReleased", 500, 200, "right", 0)

        await ev("mouseMoved", 500, 200); await asyncio.sleep(0.5)
        yaw = await p.js("TK.game.cam.yaw")
        await shots("hover shots/held", hover)
        print("hover turned", round(yaw - await p.js("TK.game.cam.yaw"), 3))
        await shots("moving click shots/held", moving_click)
        await shots("right click shots/held", right_click)
        await shots("right hold + left shots/held", right_hold_left)
        key = dict(key=" ", code="Space", windowsVirtualKeyCode=32)
        await p.cmd("Input.dispatchKeyEvent", type="keyDown", **key); await hover()
        print("space held while moving", await p.js("TK.controls.state.fire"))
        await p.cmd("Input.dispatchKeyEvent", type="keyUp", **key)
        print("mouseFire left over", await p.js("TK.controls.state.mouseFire"))
        print(await p.js("""(()=>{const out=[];for(const era of ['ww2','cold','modern']){const l=TK.TANKS.filter(t=>t.era===era);let worst=[0,0,0],who=['','',''];
          for(const a of l)for(const d of l){if(a===d)continue;['front','side','rear'].forEach((f,i)=>{const r=TK.combat.expect(a,d,'turret',f);
            const n=Math.ceil(d.hp/r.dmg);if(n>worst[i]){worst[i]=n;who[i]=a.id+'>'+d.id}})}
          out.push(era+' 最多の弾数(砲塔 正面/側面/背面) '+worst.join('/')+'  '+who.join(' '))}return out.join('\\n')})()"""))
        print("\n".join(p.logs[:8]) or "no errors")


asyncio.run(main())
