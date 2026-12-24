# 戦車モデルを組み立ててゲーム用に書き出す
#   blender -b --python scripts/build.py -- ../戦車戦 tiger t34 leo2
# 出力: <ゲーム>/models/near/<id>.js（近景・1両ずつ）と models/far.js（全車の遠景と寸法）
import sys, json, pathlib, time, importlib

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import tanklib as L

args = sys.argv[sys.argv.index("--") + 1:]
GAME, ids = (HERE.parent / args[0]).resolve(), args[1:] or sorted(p.stem[2:] for p in HERE.glob("t_*.py"))   # 車両を指定しなければ全車
OUT = GAME / "models"; (OUT / "near").mkdir(parents=True, exist_ok=True)
FARDIR = HERE.parent / "out"; FARDIR.mkdir(exist_ok=True)


def bounds(lo, hi, k):
    return [round(v, 3) for v in lo[k]], [round(v, 3) for v in hi[k]]


for tid in ids:
    mod = importlib.import_module("t_" + tid)
    entry = {}
    for far in (False, True):
        t0 = time.time()
        L.FAR = far; L.reset(); mod.build()
        data, tris, lo, hi = L.export(mod.ORIGINS)
        entry["far" if far else "near"] = (data, tris)
        if not far:
            meta = dict(mod.META)
            meta.setdefault("box", bounds(lo, hi, "turret"))     # 当たり箱は装甲の寸法（付属品は含めない）
            meta["top"] = round(max(hi[k][1] + mod.ORIGINS[k][1] for k in ("hull", "turret")), 3)
            if L.TRACKINFO:
                meta["tread"] = [L.TRACKINFO["pitch"], L.TRACKINFO["mid"]]   # 履帯を回して見せるための板の間隔と上下の境
        print(f"{tid} {'far' if far else 'near'}: {tris} triangles {time.time() - t0:.1f}s")
    if not getattr(mod, "FAR_ONLY", False):      # 敵専用の車両は遠景だけ
        (OUT / "near" / f"{tid}.js").write_text(f'(TK.NEAR=TK.NEAR||{{}})["{tid}"]={json.dumps(entry["near"][0], separators=(",", ":"))};\n', encoding="utf-8")
    (FARDIR / f"{tid}.json").write_text(json.dumps({"meta": meta, "far": entry["far"][0], "tris": [entry["near"][1], entry["far"][1]]}, separators=(",", ":")), encoding="utf-8")

# 遠景はまとめて1ファイル
missing = [p.stem for p in (OUT / "near").glob("*.js") if not (FARDIR / f"{p.stem}.json").exists()]
assert not missing, f"out/ に寸法がない車両があります。一緒に書き出し直してください: {missing}"
lines = ["// Blender で作った戦車の寸法と遠景モデル（戦車レンダー/scripts/build.py が書き出す）", "TK.FAR = {"]
for p in sorted(FARDIR.glob("*.json")):
    lines.append(f'  {p.stem}: {p.read_text(encoding="utf-8")},')
(OUT / "far.js").write_text("\n".join(lines + ["};", ""]), encoding="utf-8")
for p in sorted((OUT / "near").glob("*.js")):
    print(p.name, p.stat().st_size // 1024, "KB")
print("far.js", (OUT / "far.js").stat().st_size // 1024, "KB")
