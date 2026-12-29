# UDES XX20改（スウェーデン 1982。前後に分かれた連節車体で、前の車体の上の砲架に 120mm 砲）。車体長 7.4、幅 2.9
from tanklib import *
from tanklib import node
import math
import _gen as G

C = 0x4b5538
CD = 0x3d462c
L, LG = 7.4, 9.63
DECK, TZ, GUNY, GUNZ = 1.5, 0.8, 0.55, 0.7
ORIGINS = G.origins(DECK, TZ, GUNY, GUNZ)
META = G.meta(DECK, 0.75, TZ, GUNY, GUNZ, [[-0.9, 0.0, -1.2], [0.9, 0.75, 1.1]], L, LG)


def build():
    node("hull")
    # 前の車体（乗員）と後ろの車体（機関と弾薬）
    for z0, z1, nose in ((0.25, 3.7, True), (-3.7, -0.25, False)):
        front = [(z1 - 0.25, 0.5), (z0 + 0.1, 0.5), (z0, 0.7), (z0, 1.2), (z1, 1.2), (z1, 0.85)]
        top = [(z1 - 0.15, 1.15), (z1 - (1.1 if nose else 0.25), DECK), (z0, DECK), (z0, 1.15)]
        G.hull_body(C, front, 0.8, top, 1.4)
        G.fenders(C, 0.8, 1.45, 1.13, z0 + 0.05, z1 - 0.1, tools=nose, lip=0.04)
        zm = (z0 + z1) / 2
        G.gear(C, 1.13, 0.55, [zm + 0.85, zm, zm - 0.85], 0.37, (z0 + 0.4, 0.75, 0.31), (z1 - 0.4, 0.68, 0.3), [], hw=0.78)
    cyl((0, 0.65, 0), (0, 1.35, 0), 0.3, STEEL, False, seg=24, bevel=0.03)                      # 連節の軸
    box((0, 0.9, 0), (0.5, 0.3, 0.7), CD, bevel=0.06)
    for s in (1, -1):
        cyl((s * 0.55, 0.85, -0.45), (s * 0.35, 0.95, 0.45), 0.07, STEEL, False, seg=12)          # 向きを変える油圧の筒
    for x in (-0.5, 0.5):
        box((x, DECK + 0.03, -2.3), (0.75, 0.06, 1.5), CD, bevel=0.015)                          # 後ろの車体の吸気口
    hatch(0.7, DECK, 2.2, 0.25, C)
    hatch(-0.7, DECK, 2.2, 0.25, C)
    box((0, DECK + 0.1, -3.3), (2.2, 0.2, 0.55), CD, bevel=0.04)

    node("turret")
    G.ring_base(0.75)
    box((0, 0.14, 0.0), (1.3, 0.26, 1.5), C, bevel=0.07)                                         # 砲架の土台
    for s in (1, -1):
        side_prism([(0.85, 0.2), (-0.7, 0.2), (-0.55, 0.75), (0.55, 0.75)], s * 0.28, s * 0.52, C, bevel=0.03)
    box((0.68, 0.5, 0.1), (0.3, 0.3, 0.5), CD, bevel=0.05)                                       # 照準器
    box((0.68, 0.52, 0.36), (0.2, 0.16, 0.02), GLASS, False, bevel=0)

    node("gun")
    box((0, 0, -0.55), (0.52, 0.42, 2.1), CD, bevel=0.1)                                         # 砲尾と揺架
    cyl((0, 0, 0.45), (0, 0, 1.0), 0.2, C, r1=0.15, seg=20, bevel=0.012)
    node("barrel")
    m = META["muzzle"]
    G.barrel(C, 0.9, m, 0.1, 0.082, brake="slot", evac=(m * 0.6, 0.145, 0.55))
