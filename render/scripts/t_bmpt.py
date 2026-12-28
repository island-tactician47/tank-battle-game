# BMPT ターミネーター（露・2002〜）。T-90 の車体に、低い砲塔と30mm機関砲2門、左右に2発ずつの対戦車ミサイル
from tanklib import *
from tanklib import node
import tanklib
import bpy
import math
import t_t90 as B
import _ten as T

C, CD = B.C, 0x3f482c
DK, TZ, GY, GZ = 1.42, 0.0, 0.95, 0.55
ORIGINS = T.origins(DK, TZ, GY, GZ)
META = {"deck": DK, "th": 1.2, "tz": TZ, "gunY": GY, "gunZ": GZ, "box": [[-1.25, 0, -1.4], [1.25, 1.1, 1.1]], "muzzle": 2.6}


def build():
    B.build()
    for k in ("turret", "gun", "barrel"):
        for o in tanklib.OBJS[k]:
            bpy.data.objects.remove(o)
        tanklib.OBJS[k] = []
    node("turret")
    cyl((0, -0.03, 0), (0, 0.1, 0), 1.25, CD, seg=36)
    lo = [(0.55, 1.15), (1.15, 0.6), (1.2, -1.25), (0.0, -1.4)]
    hi = [(0.45, 0.9), (0.95, 0.45), (1.0, -1.15), (0.0, -1.28)]
    plan_prism(mirror(lo), 0.05, 0.55, C, top=mirror(hi), bevel=0.04)
    box((0, 0.78, -0.35), (0.7, 0.5, 1.2), C, bevel=0.05)                                  # 中央の砲架
    for s in (1, -1):
        # ミサイル2発の発射筒（左右に張り出す）
        box((s * 1.5, 0.55, -0.15), (0.55, 0.5, 0.3), CD, bevel=0.03)
        for y in (0.45, 0.75):
            cyl((s * 1.66, y, -0.85), (s * 1.66, y, 0.75), 0.13, C, seg=14, bevel=0.02)
            cyl((s * 1.66, y, 0.74), (s * 1.66, y, 0.76), 0.1, BLACK, False, seg=14)
        weld([(s * x, 0.05, z) for x, z in ((0.55, 1.15), (1.15, 0.6), (1.2, -1.25))], CD, 0.016)
        T.stowage(s * 0.6, 0.35, -1.45, 0.8, 0.36, 0.3, CD)
        for k in range(3):
            cyl((s * 1.05, 0.5, 0.35 - k * 0.14), (s * 1.22, 0.66, 0.45 - k * 0.14), 0.04, BLACK, False, seg=8)
    box((0.6, 0.85, 0.2), (0.34, 0.34, 0.4), C, bevel=0.03)                                # 照準器
    box((0.6, 0.87, 0.41), (0.24, 0.18, 0.02), GLASS, False, bevel=0)
    cyl((-0.6, 0.55, -0.6), (-0.6, 1.05, -0.6), 0.1, C, seg=14, bevel=0.02)                # 車長の全周照準器
    box((-0.6, 1.15, -0.6), (0.28, 0.24, 0.28), C, bevel=0.03)
    hatch(-0.55, 0.55, 0.15, 0.26, C)
    tube([(0.35, 1.03, -0.9), (0.4, 2.3, -0.95)], 0.012, BLACK, False, far=True)

    node("gun")
    box((0, 0, 0.0), (0.66, 0.34, 0.8), CD, bevel=0.05)

    node("barrel")
    for s in (1, -1):
        cyl((s * 0.2, 0, 0.3), (s * 0.2, 0, 1.1), 0.085, CD, seg=14, bevel=0.01)
        cyl((s * 0.2, 0, 1.1), (s * 0.2, 0, 2.48), 0.045, C, seg=12)
        cyl((s * 0.2, 0, 2.48), (s * 0.2, 0, 2.6), 0.062, STEEL, False, seg=12, bevel=0.008)
    box((0, 0, 1.55), (0.5, 0.05, 0.08), CD, bevel=0.01)
