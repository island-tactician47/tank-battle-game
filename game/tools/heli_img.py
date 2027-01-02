# 勲章ショップのヘリの絵を撮って js/heli_img.js に書き出す: python tools/heli_img.py
#  撮り方は tools/shop_img.py と同じ（向き・背景・光・枠）。形を変えたら撮り直す
import asyncio, json, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from cdp import Page, ROOT

JS = r"""(async () => {
  const W = 384, H = 240, ids = ['mi24', 'ah1', 'ah64', 'ka52', 'ec665', 'mi28', 'a129', 'yatagarasu'];
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(W, H); renderer.outputEncoding = THREE.sRGBEncoding;
  const out = {};
  for (const id of ids) {
    await TK.models.loadFar(id);
    await TK.models.loadNear(id);
    const scene = new THREE.Scene(); scene.background = new THREE.Color(0x93a0aa);
    scene.add(new THREE.HemisphereLight(0xdfeaff, 0x6a604c, 1.05));
    const sun = new THREE.DirectionalLight(0xfff1d6, 1.4); sun.position.set(5, 9, 6); scene.add(sun);
    const v = TK.models.build(id); TK.models.detail(v, true); v.root.rotation.y = 0.85; scene.add(v.root);
    v.root.updateMatrixWorld(true);
    // 頂点を画面に映して、縦横とも枠に収まる距離と中心を探す
    const pts = [];
    for (const m of v.meshes) { const a = m.geometry.attributes.position, step = Math.max(1, Math.floor(a.count / 3000));
      for (let i = 0; i < a.count; i += step) pts.push(new THREE.Vector3().fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld)); }
    const cam = new THREE.PerspectiveCamera(20, W / H, 0.1, 500);
    const dir = new THREE.Vector3(0, 0.29, 1).normalize(), look = new THREE.Box3().setFromPoints(pts).getCenter(new THREE.Vector3());
    let dist = 40;
    for (let k = 0; k < 6; k++) {
      cam.position.copy(look).addScaledVector(dir, dist); cam.lookAt(look); cam.updateMatrixWorld(true);
      let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
      for (const p of pts) { const q = p.clone().project(cam); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
      const th = Math.tan(10 * Math.PI / 180) * dist, right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), up = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
      look.addScaledVector(right, (x0 + x1) / 2 * th * W / H).addScaledVector(up, (y0 + y1) / 2 * th);
      dist *= Math.max((x1 - x0) / 2, (y1 - y0) / 2) / 0.92;
    }
    cam.position.copy(look).addScaledVector(dir, dist); cam.lookAt(look);
    renderer.render(scene, cam);
    out[id] = renderer.domElement.toDataURL('image/webp', 0.82);
  }
  return JSON.stringify(out);
})()"""


async def main():
    async with Page(9414) as p:
        await p.goto("index.html", 4)
        out = json.loads(await p.js(JS))
        assert not p.logs, p.logs[:5]
    text = ("// ヘリの絵（勲章ショップ・車庫。tools/heli_img.py が書き出す。手で直さない）\nwindow.TK = window.TK || {};\n"
            "Object.assign(TK.SHOPIMG = TK.SHOPIMG || {}, {\n" + ",\n".join(f"{k}: '{v}'" for k, v in out.items()) + "\n});\n")
    (ROOT / "js/heli_img.js").write_bytes(text.encode("utf-8"))
    print("js/heli_img.js", len(out), "枚", len(text), "bytes")


asyncio.run(main())
