# クーゲルパンツァー（ドイツの球形の一人乗り車両）。クビンカ博物館の実車の写真に合わせた形（左右の丸いふた、2本の回る帯、後ろの尾輪）
from tanklib import *
from tanklib import node
import math

C, CD, DARK = 0x56595c, 0x44474a, 0x161514
CY, R = 0.86, 0.85
ORIGINS = {"hull": (0, 0, 0), "turret": (0, 0.9, 0), "gun": (0, 0.98, 0.6), "barrel": (0, 0.98, 0.6)}
META = {"deck": 0.9, "th": 0.7, "tz": 0, "gunY": 0.08, "gunZ": 0.6, "box": [[-0.9, 0, -1.0], [0.9, 1.72, 0.9]], "muzzle": 0.6}
FULL_FAR = True


def disc(x, r, n=40):
    return [(x, CY + r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n)) for i in range(n)]


def build():
    node("hull")
    cyl((-0.2, CY, 0), (0.2, CY, 0), 0.76, C, seg=40, bevel=0.02)
    for s in (1, -1):
        # 回る帯（滑り止めの板つき）
        cyl((s * 0.19, CY, 0), (s * 0.47, CY, 0), R - 0.03, CD, seg=40, bevel=0.03)
        for i in range(24):
            a = 2 * math.pi * i / 24
            box((s * 0.33, CY + math.cos(a) * (R - 0.02), math.sin(a) * (R - 0.02)), (0.24, 0.05, 0.08), DARK, False, rot=(a, 0, 0), bevel=0.008)
        loft([disc(s * 0.47, 0.8), disc(s * 0.6, 0.68), disc(s * 0.72, 0.47), disc(s * 0.79, 0.24), disc(s * 0.81, 0.04)], C, True, True)
        # 鉄十字
        for w, col, off in (((0.1, 0.3), 0xe8e4d8, 0.815), ((0.055, 0.27), 0x141414, 0.822)):
            box((s * off, CY, 0), (0.012, w[1], w[0]), col, False, bevel=0)
            box((s * off, CY, 0), (0.012, w[0], w[1]), col, False, bevel=0)
    box((0, CY + 0.42, 0.66), (0.26, 0.05, 0.12), DARK, False, bevel=0)          # 覗き穴
    cyl((0, 0.5, -0.6), (0, 0.22, -1.05), 0.09, C, seg=12)
    cyl((-0.08, 0.14, -1.1), (0.08, 0.14, -1.1), 0.14, DARK, False, seg=14)

    node("turret")
    box((0, 0, 0), (0.03, 0.03, 0.03), DARK, False, bevel=0)
    node("gun")
    cyl((0, 0, 0.1), (0, 0, 0.24), 0.11, CD, seg=14, bevel=0.01)
    node("barrel")
    cyl((0, 0, 0.2), (0, 0, 0.6), 0.032, DARK, False, seg=10)
