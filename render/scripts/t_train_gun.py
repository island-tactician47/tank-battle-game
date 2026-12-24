# 装甲列車の砲の車両（敵専用）。ドイツの BP-44 型の写真（../refs/spg_train*.jpg）を参考にした形: 裾が垂直で上が内へ傾く装甲車体に、多角形の砲塔
from tanklib import *
from tanklib import node
from train_parts import *
import math

ORIGINS = {"hull": (0, 0, 0), "turret": (0, 2.75, 0), "gun": (0, 3.35, 1.25), "barrel": (0, 3.35, 1.25)}
META = {"deck": 2.75, "th": 1.15, "tz": 0, "gunY": 0.6, "gunZ": 1.25, "muzzle": 3.7}


def build():
    node("hull")
    running_gear()
    casing(2.75)
    hatch(0.0, 2.75, -3.2, 0.42, C)
    hatch(0.0, 2.75, 3.2, 0.42, C)
    for z in (-3.6, 3.6):
        for s in (1, -1):
            mg(s * 0.75, 2.75, z, yaw=s * math.pi / 2, length=0.9)

    node("turret")
    cyl((0, -0.02, 0), (0, 0.18, 0), 1.45, DARK, False, seg=24)
    plan_prism([(0.55, 1.55), (1.45, 0.6), (1.35, -1.15), (0.7, -1.6), (-0.7, -1.6), (-1.35, -1.15), (-1.45, 0.6), (-0.55, 1.55)], 0.18, 1.15, C, True,
               [(0.45, 1.25), (1.15, 0.5), (1.05, -0.95), (0.55, -1.3), (-0.55, -1.3), (-1.05, -0.95), (-1.15, 0.5), (-0.45, 1.25)], bevel=0.04)
    cupola(-0.55, 1.15, -0.45, 0.34, 0.22, C)
    hatch(0.55, 1.15, -0.45, 0.3, C)
    for s in (1, -1):
        bolts([(s * 1.33, 0.4, z) for z in (-0.9, -0.45, 0.0, 0.45)], 0.04, C, (s, 0, 0))

    node("gun")
    box((0, 0, 0.05), (0.95, 0.66, 0.42), C, bevel=0.14)
    cyl((0, 0, 0.2), (0, 0, 0.85), 0.23, C, seg=18, bevel=0.03)
    node("barrel")
    cyl((0, 0, 0.8), (0, 0, 2.0), 0.15, C, seg=18)
    cyl((0, 0, 2.0), (0, 0, 3.36), 0.11, C, seg=18)
    muzzle_brake(3.7, 0.11, C, 2)
