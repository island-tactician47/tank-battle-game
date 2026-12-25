# index.html と css・js を1つの HTML にまとめる（スマホへ渡す用）。出力: dist/戦車戦.html
import pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
html = (ROOT / "index.html").read_text(encoding="utf-8")
read = lambda p: (ROOT / p).read_text(encoding="utf-8")
html = re.sub(r'<link rel="stylesheet" href="([^"]+)">', lambda m: "<style>\n" + read(m[1]) + "</style>", html)
html = re.sub(r'<script src="([^"]+)"></script>', lambda m: "<script>\n" + read(m[1]).replace("</script", "<\\/script") + "\n</script>", html)
# 店を開いたときに読む絵は、1ファイル版では中に入れる
html = html.replace("</body>", "<script>\nTK.stockImages = true;\n" + read("js/stock/img.js") + "</script>\n</body>")
out = ROOT / "dist" / "戦車戦.html"
out.parent.mkdir(exist_ok=True)
# 在庫の車両の遠景は1両ずつの別ファイルのまま、同じ場所の下に置く（公開ページには一緒に載せる）
far = out.parent / "models" / "far"
far.mkdir(parents=True, exist_ok=True)
for p in far.glob("*.js"):
    p.unlink()
files = sorted((ROOT / "models" / "far").glob("*.js"))
for p in files:
    (far / p.name).write_bytes(p.read_bytes())
print("別ファイル", len(files), "個", sum(p.stat().st_size for p in files), "bytes")
out.write_text(html, encoding="utf-8", newline="\n")
print(out, out.stat().st_size, "bytes")
