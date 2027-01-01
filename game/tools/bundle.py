# index.html と css・js を1つの HTML にまとめる（スマホへ渡す用）。出力: dist/戦車戦.html
import pathlib, re, subprocess

ROOT = pathlib.Path(__file__).resolve().parent.parent
html = (ROOT / "index.html").read_text(encoding="utf-8")
read = lambda p: (ROOT / p).read_text(encoding="utf-8")
html = re.sub(r'<link rel="stylesheet" href="([^"]+)">', lambda m: "<style>\n" + read(m[1]) + "</style>", html)
# バージョン: コミットの通し番号と短い番号を js/version.js の build に入れる（git が無ければ空のまま）
def git(*a):
    try: return subprocess.run(["git", *a], cwd=ROOT, capture_output=True, text=True, check=True).stdout.strip()
    except Exception: return ""
build = git("rev-list", "--count", "HEAD")
build = ("r" + build + " " + git("rev-parse", "--short", "HEAD")) if build else ""
def script(p):
    s = read(p)
    if p == "js/version.js": s = s.replace("build: ''", "build: '" + build + "'")
    return s
html = re.sub(r'<script src="([^"]+)"></script>', lambda m: "<script>\n" + script(m[1]).replace("</script", "<\\/script") + "\n</script>", html)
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
# 戦闘の曲も別ファイルのまま、同じ場所の下に置く（無いときは合成の曲が鳴る）
music = out.parent / "music"
music.mkdir(exist_ok=True)
for p in music.glob("*.js"):
    p.unlink()
for p in (ROOT / "music").glob("*.js"):
    (music / p.name).write_bytes(p.read_bytes())
out.write_text(html, encoding="utf-8", newline="\n")
print(out, out.stat().st_size, "bytes")
