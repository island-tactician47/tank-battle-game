# 照準どおりに当たるか、ウェーブ進行・撃破・勝敗画面を確かめる。使い方: python tools/flow.py <出力先> [html]
import asyncio, pathlib, sys
from cdp import Page

OUT = pathlib.Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True)
GAME = sys.argv[2] if len(sys.argv) > 2 else "index.html"

AIM = r"""
(async (dist, scope) => {
  const B = TK.combat, p = B.player, W = TK.world;
  const e = B.tanks.find(t => t.team === 1 && !t.dead);
  W.obstacles.length = 0;
  e.ai = null; e.input.throttle = 0; e.input.steer = 0;
  // 起伏のある地面なので、高さがほぼ同じで射線の通る2点を探して置く
  const at = (x, z, up) => new THREE.Vector3(x, W.height(x, z) + up, z);
  let spot = null;
  for (let z = -120; z <= 120 - dist && !spot; z += 6) for (let x = -90; x <= 90 && !spot; x += 6)
    if (Math.abs(W.height(x, z) - W.height(x, z + dist)) < 1.5 && W.rayWorld(at(x, z, 2.2), at(x, z + dist, 1.2)) > 1) spot = [x, z];
  if (!spot) return {dist, scope, error: '射線の通る場所が無い'};
  p.pos.copy(at(spot[0], spot[1], 0)); p.heading = 0; p.v = 0;
  e.pos.copy(at(spot[0], spot[1] + dist, 0)); e.heading = Math.PI; e.v = 0; e.hp = e.spec.hp;
  TK.controls.state.scope = scope;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  // 照準の十字を敵の車体に合わせる
  for (let i = 0; i < 25; i++) {
    await sleep(120);
    const c = window.__cam; const tx = e.pos.x, ty = e.pos.y + e.p.deck * 0.9, tz = e.pos.z;
    const dx = tx - c.position.x, dy = ty - c.position.y, dz = tz - c.position.z;
    TK.game.cam.yaw = Math.atan2(dx, dz); TK.game.cam.pitch = Math.atan2(dy, Math.hypot(dx, dz));
  }
  await sleep(1500);
  const before = e.hp; p.reload = 0; TK.controls.state.fire = true;
  // 描画が遅いと短い押下を取りこぼすので、弾が出るまで押し、着弾まで待つ
  for (let i = 0; i < 100 && p.reload <= 0; i++) await sleep(50);
  TK.controls.state.fire = false;
  for (let i = 0; i < 100 && B.shells.some(s => s.from === p); i++) await sleep(50);
  await sleep(200);
  return {dist, scope, hp: before + ' -> ' + e.hp, off: +p.off.toFixed(3), msg: document.getElementById('msg').textContent};
})
"""


async def main():
    async with Page(9341) as p:
        await p.size(844, 390, mobile=True)
        await p.goto(GAME, 3)
        # カメラを外から参照できるようにする
        await p.js("const r=THREE.WebGLRenderer.prototype; 0")
        await p.js("TK.game.start({stage:'plain',mode:'solo',tank:'tiger',seed:3})")
        await p.js("window.__cam = TK.game.camera")
        await asyncio.sleep(1)
        for d, s in [(60, False), (140, False), (140, True)]:
            print(await p.js(f"({AIM})({d}, {str(s).lower()})"))
            if s:
                await p.shot(OUT / "scope.png")
        await p.js("TK.controls.state.scope=false")
        # ウェーブを最後まで進める
        for i in range(30):
            st = await p.js("(()=>{const B=TK.combat;for(const t of B.tanks) if(t.team===1) {t.hp=0;t.dead=true;} B.player.hp=B.player.spec.hp; return [B.state,B.wave,B.tanks.length]})()")
            if st[0] != "fight":
                break
            await asyncio.sleep(1.5)
        print("solo end", st)
        await asyncio.sleep(3)
        await p.shot(OUT / "result_win.png")
        # 撃破された場合（チーム戦は観戦に移る）
        await p.js("TK.game.start({stage:'plain',mode:'team',tank:'m4',seed:9})")
        await asyncio.sleep(1)
        await p.js("TK.combat.player.hp=0; TK.combat.player.dead=true")
        await asyncio.sleep(2)
        await p.shot(OUT / "spectate.png")
        await p.js("TK.game.pause(true)")
        await p.shot(OUT / "pause.png")
        await p.js("TK.game.toMenu()")
        await asyncio.sleep(1)
        await p.js("TK.game.start({stage:'town',mode:'solo',tank:'s35',seed:9})")
        await asyncio.sleep(1)
        await p.js("TK.combat.player.hp=0; TK.combat.player.dead=true")
        await asyncio.sleep(4)
        await p.shot(OUT / "result_lose.png")
        print("\n".join(p.logs[:10]) or "no errors")


asyncio.run(main())
