# Wikimedia Commons から参考写真を落とす。使い方: python refs.py 保存名 "検索語" [枚数]
# 検索語の代わりに "Category:T-34-85 tanks" のように分類名も使える（検索で何も出ないときはこちら）。出典は refs/出典.txt に追記する
import sys, json, time, urllib.request, urllib.parse, pathlib
OUT = pathlib.Path(__file__).resolve().parent.parent / "refs"
name, query, n = sys.argv[1], sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 4
UA = {"User-Agent": "model-reference-fetcher/1.0"}
how = dict(generator="categorymembers", gcmtitle=query, gcmtype="file", gcmlimit=n) if query.startswith("Category:") else dict(generator="search", gsrsearch=query + " filetype:bitmap", gsrnamespace=6, gsrlimit=n)
q = urllib.parse.urlencode(dict(action="query", format="json", prop="imageinfo", iiprop="url", iiurlwidth=960, **how))
for wait in (30, 60, 90, 120, 0):                 # 検索が混んでいるときはエラーが返るので、間を空けてやり直す
    d = json.load(urllib.request.urlopen(urllib.request.Request("https://commons.wikimedia.org/w/api.php?" + q, headers=UA)))
    if "error" not in d or not wait:
        break
    time.sleep(wait)
if "error" in d:
    sys.exit("取得できません: " + d["error"].get("code", ""))
for i, p in enumerate(sorted(d.get("query", {}).get("pages", {}).values(), key=lambda p: p.get("index", 0))):
    u = p["imageinfo"][0]["thumburl"]
    try:
        (OUT / f"{name}{i}.jpg").write_bytes(urllib.request.urlopen(urllib.request.Request(u, headers=UA)).read())
        print(f"{name}{i}.jpg", p["title"])
        with open(OUT / "出典.txt", "a", encoding="utf-8") as f:
            f.write(f"{name}{i}.jpg\t{p['title']}\n")
    except Exception as e:
        print("skip", p["title"], e)
