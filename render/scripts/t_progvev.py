# プログヴェイT（ソ）。T-55 の車体の砲塔を外し、前を向けた航空用のジェットエンジン（VK-1）を載せた地雷処理車
from tanklib import *
from tanklib import node
import tanklib
import bpy
import math
import t_t55 as B
import _ten as T

C, CD, JET = B.C, 0x38421f, 0x8d949b
ORIGINS = B.ORIGINS
META = dict(B.META, th=1.5, muzzle=1.9)


def build():
    B.build()
    for k in ("turret", "gun", "barrel"):
        for o in tanklib.OBJS[k]:
            bpy.data.objects.remove(o)
        tanklib.OBJS[k] = []
    node("turret")
    cyl((0, -0.03, 0), (0, 0.2, 0), 1.05, C, seg=36, bevel=0.03)
    # 架台
    for s in (1, -1):
        box((s * 0.66, 0.42, 0.0), (0.16, 0.5, 1.5), CD, bevel=0.03)
        for z in (-0.5, 0.5):
            tube([(s * 0.72, 0.2, z), (s * 0.5, 0.9, z)], 0.05, STEEL, False)
    # エンジン本体（太い胴と、たがと、配管）
    cyl((0, 0.95, -1.5), (0, 0.95, -0.9), 0.42, BLACK, False, r1=0.56, seg=30, bevel=0.01)       # 吸気口
    cyl((0, 0.95, -0.9), (0, 0.95, 0.5), 0.56, JET, seg=30, bevel=0.02)
    for z in (-0.85, -0.4, 0.05, 0.48):
        cyl((0, 0.95, z), (0, 0.95, z + 0.07), 0.6, STEEL, False, seg=30, bevel=0.008)
    for i in range(9):                                                                           # 燃焼室の筒
        a = math.tau * i / 9
        x, y = math.cos(a) * 0.5, 0.95 + math.sin(a) * 0.5
        cyl((x, y, -0.3), (x, y, 0.55), 0.11, 0x6f747a, seg=10, bevel=0.01)
    cyl((0, 0.95, 0.5), (0, 0.95, 1.35), 0.5, CD, r1=0.34, seg=30, bevel=0.015)                  # 排気の筒
    box((0, 0.9, 1.6), (1.0, 0.3, 0.55), 0x4a4038, bevel=0.06)                                   # 平たい噴射口
    box((0, 0.9, 1.88), (0.86, 0.16, 0.02), BLACK, False, bevel=0)
    for s in (1, -1):
        tube([(s * 0.6, 0.45, -0.9), (s * 0.66, 1.25, -0.5), (s * 0.55, 1.3, 0.3), (s * 0.4, 0.7, 1.0)], 0.035, BLACK, False)
    box((0, 1.6, -0.35), (0.3, 0.14, 0.6), CD, bevel=0.03)
    node("gun")
    node("barrel")
    node("hull")
    for s in (1, -1):                                                                            # 燃料タンクと荷物
        for z in (-1.9, -0.7):
            T.stowage(s * 1.38, 1.62, z, 0.5, 0.34, 0.9, CD)
