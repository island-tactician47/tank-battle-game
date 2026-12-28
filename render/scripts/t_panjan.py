# パンジャンドラム（イギリスの試作兵器。ロケットで転がる爆薬の車輪）。寸法は直径約3mの公開の概数と推定
# turret の節が車軸まわりに回る（ゲームが rotation.x で回す）。原点は車軸の高さ
from tanklib import *
from tanklib import node
import math

R, AX = 1.5, 1.5
IRON, DARK, DRUM, TUBE = 0x6a665c, 0x34322e, 0x7a6a48, 0x52564a
ORIGINS = {"hull": (0, 0, 0), "turret": (0, AX, 0), "gun": (0, AX, 0), "barrel": (0, AX, 0)}
META = {"deck": AX, "th": 1.5, "tz": 0, "gunY": 0, "gunZ": 0, "box": [[-1.25, -1.2, -1.1], [1.25, 1.5, 1.1]], "muzzle": 0.2}
FULL_FAR = False


def build():
    node("hull")
    box((0, AX, 0), (0.1, 0.1, 0.1), DARK, False, bevel=0)
    node("turret")
    n = 20
    for s in (1, -1):
        x = s * 1.05
        for i in range(n):
            a, b = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
            cyl((x, math.cos(a) * R, math.sin(a) * R), (x, math.cos(b) * R, math.sin(b) * R), 0.09, IRON, False, seg=8)
            m = (a + b) / 2
            box((x, math.cos(m) * (R + 0.06), math.sin(m) * (R + 0.06)), (0.34, 0.07, 0.42), DARK, False, rot=(m, 0, 0), bevel=0.01)
        for i in range(10):
            a = 2 * math.pi * i / 10
            cyl((x, 0, 0), (x, math.cos(a) * R, math.sin(a) * R), 0.05, IRON, False, seg=8)
            # 縁のロケット（進む向きに火を吹くように、輪の接線の向き）
            p = (x + s * 0.16, math.cos(a) * (R - 0.12), math.sin(a) * (R - 0.12))
            d = (-math.sin(a) * 0.3, math.cos(a) * 0.3)
            cyl((p[0], p[1] - d[0], p[2] - d[1]), (p[0], p[1] + d[0], p[2] + d[1]), 0.085, TUBE, False, seg=10, bevel=0.01)
            cyl((p[0], p[1] + d[0], p[2] + d[1]), (p[0], p[1] + d[0] * 1.25, p[2] + d[1] * 1.25), 0.06, BLACK, False, r1=0.09, seg=10)
        cyl((x - s * 0.02, 0, 0), (x + s * 0.2, 0, 0), 0.24, DARK, False, seg=16, bevel=0.02)
    cyl((-1.05, 0, 0), (1.05, 0, 0), 0.2, DARK, False, seg=14)
    cyl((-0.66, 0, 0), (0.66, 0, 0), 0.62, DRUM, False, seg=28, bevel=0.05)
    for x in (-0.45, 0.0, 0.45):
        cyl((x - 0.04, 0, 0), (x + 0.04, 0, 0), 0.65, DARK, False, seg=28)
    node("gun")
    box((0, 0, 0), (0.05, 0.05, 0.05), DARK, False, bevel=0)
    node("barrel")
    box((0, 0, 0), (0.05, 0.05, 0.05), DARK, False, bevel=0)
