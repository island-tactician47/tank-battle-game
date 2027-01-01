# 戦車モデルを組み立ててゲーム用に書き出す
#   blender -b --python scripts/build.py -- ../戦車戦 tiger t34 leo2
# 出力: <ゲーム>/models/near/<id>.js（近景・1両ずつ）と models/far.js（全車の遠景と寸法）
#   python scripts/build.py promote <id...>
# 在庫（render/stock/<id>/）をゲーム（tank-battle/game）へ移す。写すだけなので Blender は要らない。
# 移した車両の形は scripts/stock/t_<id>.py のまま。以後は上の通常の書き出しで作り直せる（車両を指定しない全車の書き出しにも入る）
import sys, json, pathlib, time, importlib

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.path.append(str(HERE.parent.parent / "game" / "tools"))
from near_pack import pack as near_pack      # 近景モデルは詰めて置く（在庫の写しは詰めない）

args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]


def far_lines():
    # 遠景はまとめて1ファイル
    lines = ["// Blender で作った戦車の寸法と遠景モデル（戦車レンダー/scripts/build.py が書き出す）", "TK.FAR = {"]
    for p in sorted((HERE.parent / "out").glob("*.json")):
        lines.append(f'  {p.stem}: {p.read_text(encoding="utf-8")},')
    return lines + ["};", ""]


def promote(ids):
    game, out, stock = HERE.parent.parent / "game" / "models", HERE.parent / "out", HERE.parent / "stock"
    far = game / "far.js"
    # 書く前に確かめる: 在庫がそろっている・まだ移していない・今の far.js が out/ から作り直せる（改行の違いは除く）
    assert ids, "車両を指定してください"
    for i in ids:
        assert (stock / i / "near.js").exists() and (stock / i / "data.json").exists(), f"在庫がありません: {i}"
        assert (HERE / "stock" / f"t_{i}.py").exists(), f"形のスクリプトがありません: {i}"
        assert not (HERE / f"t_{i}.py").exists(), f"通常の車両と同じ名前です: {i}"
        assert not (out / f"{i}.json").exists() and not (game / "near" / f"{i}.js").exists(), f"移し済みです（作り直すときは通常の書き出し）: {i}"
    old = far.read_bytes()
    nl = b"\r\n" if b"\r\n" in old else b"\n"
    build = lambda: nl.join(l.encode("utf-8") for l in far_lines())
    assert build() == old, "far.js と render/out/ が食い違っています。先に通常の書き出しで合わせてください"
    for i in ids:
        (game / "near" / f"{i}.js").write_text(near_pack((stock / i / "near.js").read_text(encoding="utf-8")), encoding="utf-8", newline="\n")
        (out / f"{i}.json").write_bytes((stock / i / "data.json").read_bytes())
    far.write_bytes(build())
    # 前後の比較: 増えたのは対象の行だけで、既存の行は1バイトも変わらない
    rows = lambda b: {l.split(b":")[0].strip().decode(): l for l in b.split(nl) if l.startswith(b"  ")}
    a, b = rows(old), rows(far.read_bytes())
    assert all(b.get(k) == v for k, v in a.items()), "既存の車両のデータが変わりました"
    print(f"far.js: {len(a)} -> {len(b)} 両 / 追加 {sorted(set(b) - set(a))}")
    assert set(b) - set(a) <= set(ids) <= set(b), "対象でない車両が増えました"


if args[:1] == ["promote"]:
    promote(args[1:])
    sys.exit(0)

import tanklib as L

# 在庫モード: 第1引数が stock なら、scripts/stock/t_<id>.py を組み立てて render/stock/<id>/ に書くだけ（ゲームの models/ と far.js には触れない）
STOCK = args[0] == "stock"
if STOCK:
    sys.path.insert(0, str(HERE / "stock"))
    ids = args[1:]
else:
    FARDIR = HERE.parent / "out"; FARDIR.mkdir(exist_ok=True)
    sys.path.append(str(HERE / "stock"))       # 在庫から移した車両の形（同じ名前があれば scripts/ が先）
    promoted = [p.stem[2:] for p in (HERE / "stock").glob("t_*.py") if (FARDIR / f"{p.stem[2:]}.json").exists()]
    GAME, ids = (HERE.parent / args[0]).resolve(), args[1:] or sorted([p.stem[2:] for p in HERE.glob("t_*.py")] + promoted)   # 車両を指定しなければ全車
    OUT = GAME / "models"; (OUT / "near").mkdir(parents=True, exist_ok=True)


def bounds(lo, hi, k):
    return [round(v, 3) for v in lo[k]], [round(v, 3) for v in hi[k]]


for tid in ids:
    mod = importlib.import_module("t_" + tid)
    entry = {}
    for far in (False, True):
        t0 = time.time()
        L.FAR = far and not getattr(mod, "FULL_FAR", False); L.reset(); mod.build()
        data, tris, lo, hi = L.export(mod.ORIGINS)
        entry["far" if far else "near"] = (data, tris)
        if not far:
            meta = dict(mod.META)
            meta.setdefault("box", bounds(lo, hi, "turret"))     # 当たり箱は装甲の寸法（付属品は含めない）
            meta["top"] = round(max(hi[k][1] + mod.ORIGINS[k][1] for k in ("hull", "turret")), 3)
            if L.TRACKINFO:
                meta["tread"] = [L.TRACKINFO["pitch"], L.TRACKINFO["mid"]]   # 履帯を回して見せるための板の間隔と上下の境
        print(f"{tid} {'far' if far else 'near'}: {tris} triangles {time.time() - t0:.1f}s")
        if not far:                                              # 寸法の確認用（全部品を含む外形: 幅 x・高さ y・長さ z）
            ext = [max(hi[k][a] + mod.ORIGINS[k][a] for k in hi) - min(lo[k][a] + mod.ORIGINS[k][a] for k in lo) for a in range(3)]
            hull = [hi["hull"][a] - lo["hull"][a] for a in range(3)]
            print(f"{tid} size: all W={ext[0]:.2f} H={ext[1]:.2f} L={ext[2]:.2f} / hull W={hull[0]:.2f} H={hull[1]:.2f} L={hull[2]:.2f}")
    if STOCK:
        d = HERE.parent / "stock" / tid; d.mkdir(parents=True, exist_ok=True)
        (d / "near.js").write_text(f'(TK.NEAR=TK.NEAR||{{}})["{tid}"]={json.dumps(entry["near"][0], separators=(",", ":"))};\n', encoding="utf-8")
        (d / "data.json").write_text(json.dumps({"meta": meta, "far": entry["far"][0], "tris": [entry["near"][1], entry["far"][1]]}, separators=(",", ":")), encoding="utf-8")
        continue
    if not getattr(mod, "FAR_ONLY", False):      # 敵専用の車両は遠景だけ
        (OUT / "near" / f"{tid}.js").write_text(near_pack(f'(TK.NEAR=TK.NEAR||{{}})["{tid}"]={json.dumps(entry["near"][0], separators=(",", ":"))};\n'), encoding="utf-8", newline="\n")
    (FARDIR / f"{tid}.json").write_text(json.dumps({"meta": meta, "far": entry["far"][0], "tris": [entry["near"][1], entry["far"][1]]}, separators=(",", ":")), encoding="utf-8")

if STOCK:
    sys.exit(0)

missing = [p.stem for p in (OUT / "near").glob("*.js") if not (FARDIR / f"{p.stem}.json").exists() and not (OUT / "far" / f"{p.stem}.js").exists()]    # 在庫の車両の遠景は models/far/ に1両ずつ
assert not missing, f"out/ に寸法がない車両があります。一緒に書き出し直してください: {missing}"
(OUT / "far.js").write_text("\n".join(far_lines()), encoding="utf-8")
for p in sorted((OUT / "near").glob("*.js")):
    print(p.name, p.stat().st_size // 1024, "KB")
print("far.js", (OUT / "far.js").stat().st_size // 1024, "KB")
