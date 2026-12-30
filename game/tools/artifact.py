# claude.ai のページに載せる版を組み立てる。出力: dist/art/（index.html と models/）
#   1) bundle.py で1ファイルにまとめる  2) 近景モデルを詰め直して小さくする（見た目は1バイトも変わらない）  3) 在庫の車両の遠景は1ファイルにまとめる
# 詰め方: 配列ごとに、成分のバイトを分けて並べ、前との差にしてから gzip → base64。読む側は js/models.js の unpack
import base64, gzip, json, pathlib, runpy, shutil

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "dist" / "art"


def planes(b, stride):
    out = bytearray()
    for o in range(stride):
        col = b[o::stride]
        out += bytes((x - y) & 255 for x, y in zip(col, b"\0" + col[:-1]))
    return out


def pack(text):
    head, body = text.split("]=", 1)
    data = json.loads(body.strip().rstrip(";"))
    blob, parts = bytearray(), {}
    for name, d in data.items():
        raw = {k: base64.b64decode(d[k]) for k in "pnci"}
        parts[name] = dict({k: len(v) for k, v in raw.items()}, w=d["w"])
        for k, stride in (("p", 6), ("n", 3), ("c", 5), ("i", d["w"])):
            assert set(d) == {"p", "n", "c", "i", "w"}, "知らない項目があります"
            blob += planes(raw[k], stride)
    z = base64.b64encode(gzip.compress(bytes(blob), 9, mtime=0)).decode()
    return f'{head}]={json.dumps({"z": z, "parts": parts}, separators=(",", ":"))};\n'


def main():
    runpy.run_path(str(ROOT / "tools" / "bundle.py"), run_name="__main__")
    if OUT.exists():
        shutil.rmtree(OUT)
    (OUT / "models" / "near").mkdir(parents=True)
    for p in sorted((ROOT / "models" / "near").glob("*.js")):
        (OUT / "models" / "near" / p.name).write_text(pack(p.read_text(encoding="utf-8")), encoding="utf-8", newline="\n")
    # 在庫の車両の遠景: 1両ずつだとファイルが多すぎるので、まとめて1つにして起動時に読む
    far = "".join(p.read_text(encoding="utf-8").rstrip("\n") + "\n" for p in sorted((ROOT / "models" / "far").glob("*.js")))
    (OUT / "models" / "far_stock.js").write_text(far, encoding="utf-8", newline="\n")
    html = (ROOT / "dist" / "戦車戦.html").read_text(encoding="utf-8")
    # ゲーム開始（game.js）より前に読む。後ろだと、読み終わる前に出撃したとき在庫の車両が簡易な形になる
    game = (ROOT / "js" / "game.js").read_text(encoding="utf-8").replace("</script", "<\\/script")
    at = html.index("<script>\n" + game)
    (OUT / "index.html").write_text(html[:at] + '<script src="models/far_stock.js"></script>\n' + html[at:], encoding="utf-8", newline="\n")
    # 図鑑の絵は別のファイルにする（本体が1ファイル 32MiB の上限を超えるため）
    zk = (ROOT / "js" / "campaign" / "zukan_img.js").read_text(encoding="utf-8")
    (OUT / "models" / "zukan_img.js").write_text(zk, encoding="utf-8", newline="\n")
    page = (OUT / "index.html").read_text(encoding="utf-8")
    start = page.index("<script>\n" + zk.replace("</script", "<\\/script"))
    end = page.index("</script>", start) + len("</script>")
    (OUT / "index.html").write_text(page[:start] + '<script src="models/zukan_img.js"></script>' + page[end:], encoding="utf-8", newline="\n")
    assert (OUT / "index.html").stat().st_size < 32 * 1024 * 1024, "index.html が 32MiB を超えた"
    ships = ROOT / "models" / "ships"
    shutil.copytree(ships, OUT / "models" / "ships")
    shutil.copytree(ROOT / "models" / "planes", OUT / "models" / "planes")
    size = sum(p.stat().st_size for p in OUT.rglob("*") if p.is_file())
    print("ファイル", sum(1 for p in OUT.rglob("*") if p.is_file()), "個", round(size / 1e6, 1), "MB")


if __name__ == "__main__":
    main()
