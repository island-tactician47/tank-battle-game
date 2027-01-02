# 八咫烏のあごの旋回銃座の回る部分（球の銃座・耳軸・30mm 7砲身）。原点は回る中心。機体の (0, 1.18, 6.8) に付く
from tanklib import *
from tanklib import node
import math
import _heli as H

GREY, LIGHT, DARKG, BLACK = 0x24252b, 0x3c3e47, 0x17181c, 0x0c0c0e
SIMPLE = dict(n=4, wr=0.3, rr=0, tt="square")
ORIGINS, META = H.meta((2.0, 0.0), (2.0, 0.0), 1.0)
L, LG = 2.2, 2.2
PY = 1.18


def build():
    node("hull")
    loft([[(math.cos(t) * r, y - PY, math.sin(t) * r) for t in (i * 2 * math.pi / 28 for i in range(28))] for y, r in ((0.82, 0.14), (0.93, 0.32), (1.12, 0.43), (1.38, 0.43), (1.54, 0.34))], GREY, True, True)
    for s in (1, -1):
        cyl((s * 0.3, 0.0, 0.0), (s * 0.5, 0.0, 0.0), 0.16, DARKG, False, seg=16)
    cyl((0, -0.03, 0.0 + 0.25), (0, -0.03, 0.0 + 0.75), 0.2, DARKG, False, seg=18)
    for k in range(7):
        a = k * 2 * math.pi / 7
        px, py = math.cos(a) * 0.11, -0.03 + math.sin(a) * 0.11
        cyl((px, py, 0.0 + 0.7), (px, py, 0.0 + 1.75), 0.038, BLACK, False, seg=8)
    for z in (0.0 + -0.03, 0.0 + 1.62):
        cyl((0, -0.03, z), (0, -0.03, z + 0.07), 0.165, DARKG, False, seg=18)
    for name in ("turret", "gun", "barrel"):
        node(name)
        box((0, 0, 0), (0.02, 0.02, 0.02), DARKG, bevel=0.002)
