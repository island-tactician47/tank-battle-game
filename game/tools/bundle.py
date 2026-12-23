# index.html と css・js を1つの HTML にまとめる（スマホへ渡す用）。出力: dist/戦車戦.html
import pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
html = (ROOT / "index.html").read_text(encoding="utf-8")
read = lambda p: (ROOT / p).read_text(encoding="utf-8")
html = re.sub(r'<link rel="stylesheet" href="([^"]+)">', lambda m: "<style>\n" + read(m[1]) + "</style>", html)
html = re.sub(r'<script src="([^"]+)"></script>', lambda m: "<script>\n" + read(m[1]).replace("</script", "<\\/script") + "\n</script>", html)
out = ROOT / "dist" / "戦車戦.html"
out.parent.mkdir(exist_ok=True)
out.write_text(html, encoding="utf-8", newline="\n")
print(out, out.stat().st_size, "bytes")
