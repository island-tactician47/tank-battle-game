# ボブ・センプル戦車（ニュージーランド・1941）。トラクターの車台に波板を張った箱、小さな砲塔と6挺のブレン機銃。砲は無い
from tanklib import *
from tanklib import node
import math
import _ten as T

C, CD = 0x5d6348, 0x4b503a
DK, TZ, GY, GZ = 2.7, 0.2, 0.4, 0.75
ORIGINS = T.origins(DK, TZ, GY, GZ)
META = {"deck": DK, "th": 0.85, "tz": TZ, "gunY": GY, "gunZ": GZ, "box": [[-0.85, 0, -0.85], [0.85, 0.85, 0.85]], "muzzle": 0.65}


def bren(x, y, z, dx, dz):
    cyl((x, y, z), (x + dx * 0.18, y, z + dz * 0.18), 0.09, CD, seg=12, bevel=0.01)
    cyl((x + dx * 0.16, y, z + dz * 0.16), (x + dx * 0.6, y, z + dz * 0.6), 0.022, BLACK, False, seg=8)


def build():
    node("hull")
    for s in (1, -1):
        T.gear(s * 1.35, 0.42, 1.7, -1.7, 0.56, 0.58, 0.34, 0.36, 4, 0.22, CD, s, False, 0.19)
        box((s * 0.95, 0.8, 0.0), (0.35, 0.5, 3.4), CD, bevel=0.03)
    box((0, 0.85, 0.0), (1.9, 0.5, 3.5), CD, bevel=0.03)                                  # 車台の中ほど（下が透けないように）
    side_prism([(-2.05, 1.05), (1.85, 1.05), (2.1, 1.55), (1.75, DK), (-1.85, DK), (-2.1, 2.0)], -1.55, 1.55, C, bevel=0.03)
    for s in (1, -1):
        for i in range(19):                                                               # 波板の畝（側面）
            z = -1.75 + i * 0.19
            box((s * 1.58, 1.88, z), (0.07, 1.55, 0.09), C, bevel=0.03)
        for i in range(15):                                                               # 前面と後面の畝
            x = -1.4 + i * 0.2
            box((x, 2.12, s * 1.9 - (0.03 if s > 0 else 0.1)), (0.09, 1.05, 0.07), C, rot=(-s * 0.29, 0, 0), bevel=0.03)
        T.rivet_row((s * 1.63, 2.6, -1.7), (s * 1.63, 2.6, 1.6), 12, C, (s, 0, 0))
    for x in (-0.65, 0.65):
        box((x, 2.25, 1.93), (0.55, 0.16, 0.08), BLACK, False, bevel=0)
    T.front_kit(1.75, 2.1, 1.1, C)
    bren(0.6, 1.9, 2.02, 0, 1)
    bren(-0.6, 1.9, 2.02, 0, 1)
    bren(1.6, 1.95, 0.0, 1, 0)
    bren(-1.6, 1.95, 0.0, -1, 0)
    bren(0.0, 2.0, -1.98, 0, -1)
    hatch(0.7, DK, -1.2, 0.3, C)

    node("turret")
    cyl((0, -0.02, 0), (0, 0.65, 0), 0.85, C, r1=0.8, seg=10, bevel=0.04)
    cyl((0, 0.65, 0), (0, 0.82, 0), 0.8, CD, r1=0.45, seg=10, bevel=0.03)
    for i in range(10):
        a = 2 * math.pi * (i + 0.5) / 10
        box((math.sin(a) * 0.8, 0.33, math.cos(a) * 0.8), (0.07, 0.6, 0.06), C, rot=(0, a, 0), far=False)
    hatch(0.0, 0.82, -0.1, 0.3, C)

    node("gun")
    cyl((0, 0, -0.05), (0, 0, 0.18), 0.16, CD, seg=12, bevel=0.02)

    node("barrel")
    cyl((0, 0, 0.1), (0, 0, 0.65), 0.028, BLACK, False, seg=8)
