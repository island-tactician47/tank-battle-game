# 近景モデル models/near/*.js を小さく詰める（見た目は1バイトも変わらない）。そのまま回すと、詰めていないファイルを詰め直す
# 詰め方: 配列ごとに、成分のバイトを分けて並べ、前との差にしてから gzip → base64。読む側は js/models.js の unpack
import base64, gzip, json, pathlib

NEAR = pathlib.Path(__file__).resolve().parent.parent / "models" / "near"


def strides(w):
    return (("p", 6), ("n", 3), ("c", 5), ("i", w))


def planes(b, stride):
    out = bytearray()
    for o in range(stride):
        col = b[o::stride]
        out += bytes((x - y) & 255 for x, y in zip(col, b"\0" + col[:-1]))
    return out


def unplanes(b, stride):
    out, at = bytearray(len(b)), 0
    for o in range(stride):
        prev = 0
        for j in range(o, len(b), stride):
            out[j] = prev = (prev + b[at]) & 255
            at += 1
    return bytes(out)


def split(text):
    """ "(…)["id"]=JSON;\n" を前と JSON に分ける"""
    head, body = text.split("]=", 1)
    return head + "]=", json.loads(body.strip().rstrip(";"))


def join(head, data):
    return f'{head}{json.dumps(data, separators=(",", ":"))};\n'


def pack(text):
    """詰めてあるものはそのまま返す"""
    head, data = split(text)
    if isinstance(data.get("z"), str):
        return text
    blob, parts = bytearray(), {}
    for name, d in data.items():
        assert set(d) == {"p", "n", "c", "i", "w"}, "知らない項目があります"
        raw = {k: base64.b64decode(d[k]) for k in "pnci"}
        parts[name] = dict({k: len(v) for k, v in raw.items()}, w=d["w"])
        for k, stride in strides(d["w"]):
            blob += planes(raw[k], stride)
    return join(head, {"z": base64.b64encode(gzip.compress(bytes(blob), 9, mtime=0)).decode(), "parts": parts})


def unpack(text):
    """詰める前の形に戻す。詰めていないものはそのまま返す"""
    head, data = split(text)
    if not isinstance(data.get("z"), str):
        return text
    src, at, out = gzip.decompress(base64.b64decode(data["z"])), 0, {}
    for name, p in data["parts"].items():
        d = {}
        for k, stride in strides(p["w"]):
            d[k] = base64.b64encode(unplanes(src[at:at + p[k]], stride)).decode()
            at += p[k]
        out[name] = dict(d, w=p["w"])
    return join(head, out)


def main():
    todo = []
    for f in sorted(NEAR.glob("*.js")):
        text = f.read_text(encoding="utf-8")
        packed = pack(text)
        if packed != text:
            # 全部が元に戻ることを確かめてから書く
            assert split(unpack(packed)) == split(text), f"{f.name} が元に戻りません"
            todo.append((f, packed, len(text)))
    for f, packed, _ in todo:
        f.write_text(packed, encoding="utf-8", newline="\n")
    print("詰めた", len(todo), "本", round(sum(n for *_, n in todo) / 1e6, 1), "MB →", round(sum(len(p) for _, p, _ in todo) / 1e6, 1), "MB")


if __name__ == "__main__":
    main()
