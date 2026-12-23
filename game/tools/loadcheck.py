# 8対8で近景/遠景の読み込み・三角形数・1ファイル版の確認。戦車戦フォルダで python tools/loadcheck.py <出力先>
import asyncio, sys
sys.path.insert(0,'tools')
from cdp import Page
OUT=sys.argv[1]; __import__('pathlib').Path(OUT).mkdir(parents=True, exist_ok=True)
STAT="(()=>{const g=TK.game;return {near:['tiger','t34','leo2'].map(i=>!!TK.models.proto(i).near),tris:TK.game.renderer.info.render.triangles,calls:TK.game.renderer.info.render.calls,tanks:TK.combat.tanks.length}})()"
async def main():
    async with Page(9347) as p:
        await p.size(844,390,mobile=True)
        for html in ("index.html","dist/戦車戦.html"):
            await p.goto(html,4)
            await p.js("const r=THREE.WebGLRenderer.prototype;0")
            await p.js("TK.game.start({stage:'plain',mode:'team',size:8,tank:'tiger',seed:12})")
            await asyncio.sleep(4)
            print(html, await p.js(STAT))
            await p.shot(f"{OUT}/game_{'dist' if 'dist' in html else 'src'}.png")
        await p.goto("index.html",3)
        await p.js("TK.game.sel.tank='t34';TK.game.sel.nation='su'")
        await asyncio.sleep(3)
        await p.shot(OUT+"/menu_t34.png")
        print(p.logs[:6])
asyncio.run(main())
