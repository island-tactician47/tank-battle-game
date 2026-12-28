# ツァーリ・タンクの車輪1つ（直径約9m、自転車のような細いスポーク）。原点は車軸の中心、車軸は x 方向
from tanklib import *
from tanklib import node
import math

C, CD, DARK = 0x9a8a60, 0x7c6e4c, 0x1e1b16
ORIGINS = {"hull": (0, 0, 0), "turret": (0, 0, 0), "gun": (0, 0, 0), "barrel": (0, 0, 0)}
META = {"deck": 0, "th": 1, "tz": 0, "gunY": 0, "gunZ": 0, "box": [[-0.5, -4.5, -4.5], [0.5, 4.5, 4.5]], "muzzle": 0.2}
FULL_FAR = True


def build():
    node("hull")
    n = 48
    for i in range(n):
        a, b = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
        m = (a + b) / 2
        box((0, math.cos(m) * 4.4, math.sin(m) * 4.4), (0.5, 0.14, 0.6), C, rot=(m, 0, 0), bevel=0.01)
        if i % 2 == 0:
            box((0, math.cos(a) * 4.49, math.sin(a) * 4.49), (0.56, 0.08, 0.1), CD, rot=(a, 0, 0), bevel=0)
    for i in range(40):
        a = 2 * math.pi * i / 40
        s = 1 if i % 2 else -1
        cyl((s * 0.45, math.cos(a) * 0.55, math.sin(a) * 0.55), (0, math.cos(a) * 4.35, math.sin(a) * 4.35), 0.028, CD, seg=6)
    cyl((-0.55, 0, 0), (0.55, 0, 0), 0.6, C, seg=24, bevel=0.05)
    cyl((-0.65, 0, 0), (0.65, 0, 0), 0.3, DARK, False, seg=16)
    for k in ("turret", "gun", "barrel"):
        node(k)
        box((0, 0, 0), (0.02, 0.02, 0.02), DARK, False, bevel=0)
