# 指定した車両を向きを変えて大きく撮る。使い方: python tools/models_shots.py <出力先> tiger,t34,leo2
import asyncio, pathlib, sys
from cdp import Page

OUT = pathlib.Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True)
IDS = sys.argv[2] if len(sys.argv) > 2 else "tiger,t34,leo2"


async def main():
    async with Page(9346) as p:
        await p.size(1500, 1200)
        for name, q in [("front", "yaw=0.6"), ("side", "yaw=1.5708"), ("rear", "yaw=3.75"), ("turn", "yaw=0.9&turret=2.2&el=0.3")]:
            await p.goto(f"viewer.html?ids={IDS}&cols=1&zoom=2.4&{q}", 1)
            for _ in range(60):
                if await p.js("document.title") == "ready":
                    break
                await asyncio.sleep(0.3)
            await p.shot(OUT / f"m_{name}.png")
        print("\n".join(p.logs[:6]) or "no errors")


asyncio.run(main())
