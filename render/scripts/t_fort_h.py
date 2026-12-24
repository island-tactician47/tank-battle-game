# 要塞砲（重）: コンクリートの台座に載った厚い装甲砲塔と太い長砲（敵専用・遠景モデルだけ）
from tanklib import *
from tanklib import node
import math

FAR_ONLY = True
C, CON, DARK = 0x77776c, 0x8c8a80, 0x5f5d56
ORIGINS = {"hull": (0, 0, 0), "turret": (0, 1.3, 0), "gun": (0, 2.05, 1.65), "barrel": (0, 2.05, 1.65)}
META = {"deck": 1.3, "th": 1.5, "tz": 0, "gunY": 0.75, "gunZ": 1.65, "muzzle": 5.2}


def octagon(r):
    return [(math.sin(2 * math.pi * (i + 0.5) / 8) * r, math.cos(2 * math.pi * (i + 0.5) / 8) * r) for i in range(8)]


def build():
    node("hull")
    plan_prism(octagon(3.65), 0, 0.8, CON, False, octagon(3.3), bevel=0.06)
    plan_prism(octagon(2.75), 0.8, 1.3, CON, False, octagon(2.55), bevel=0.05)
    for i in range(8):
        a = 2 * math.pi * i / 8
        box((math.sin(a) * 3.12, 0.62, math.cos(a) * 3.12), (0.9, 0.16, 0.2), BLACK, False, rot=(0, a, 0))     # 銃眼
        box((math.sin(a) * 3.14, 0.8, math.cos(a) * 3.14), (1.1, 0.12, 0.36), DARK, False, rot=(0, a, 0))
    box((0, 0.45, -3.25), (0.9, 0.9, 0.16), DARK, False)                         # 後ろの鉄扉

    node("turret")
    cyl((0, -0.02, 0), (0, 0.2, 0), 2.15, DARK, False, seg=28)
    cyl((0, 0.18, 0), (0, 1.05, 0), 2.05, C, r1=1.75, seg=28, bevel=0.05)
    cyl((0, 1.05, 0), (0, 1.45, 0), 1.75, C, r1=0.95, seg=28)
    box((0, 0.72, 1.6), (1.75, 1.0, 0.75), C, bevel=0.12)                        # 正面の張り出し
    for s in (1, -1):
        box((s * 1.2, 0.95, 1.35), (0.34, 0.2, 0.5), DARK, False, rot=(0, s * 0.55, 0))     # 照準の窓
    cupola(-0.7, 1.32, -0.3, 0.38, 0.24, C)
    hatch(0.65, 1.32, -0.35, 0.34, C)
    bolts([(math.sin(a) * 2.0, 0.34, math.cos(a) * 2.0) for a in (2 * math.pi * i / 20 for i in range(20))], 0.07, C, (0, 1, 0), 0.06)

    node("gun")
    box((0, 0, 0.3), (0.9, 0.72, 0.5), C, bevel=0.14)
    cyl((0, 0, 0.45), (0, 0, 1.35), 0.33, C, seg=24, bevel=0.03)
    node("barrel")
    cyl((0, 0, 1.3), (0, 0, 2.6), 0.23, C, seg=20)
    cyl((0, 0, 2.6), (0, 0, 4.86), 0.17, C, seg=20)
    muzzle_brake(5.2, 0.17, DARK, 2)
