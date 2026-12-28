# シャール 2C（仏・1920年代、1930年代の姿）。車体いっぱいを回る長い履帯、前に75mm砲の大砲塔、後ろに小さい銃塔（飾り）
from tanklib import *
from tanklib import node
import math
import _ten as T

C, CD = 0x6b6b45, 0x565738
DK, TZ, GY, GZ = 2.45, 1.8, 0.55, 0.85
ORIGINS = T.origins(DK, TZ, GY, GZ)
META = {"deck": DK, "th": 1.15, "tz": TZ, "gunY": GY, "gunZ": GZ, "box": [[-1.0, 0, -1.0], [1.0, 1.15, 1.0]], "muzzle": 1.5}


def build():
    node("hull")
    side_prism([(-4.6, 0.75), (3.9, 0.75), (4.75, 1.65), (4.1, DK), (-4.2, DK), (-4.95, 1.5)], -0.9, 0.9, C, bevel=0.05)
    side_prism([(-5.9, 0.9), (-4.7, 1.1), (-4.7, 1.3), (-5.9, 1.05)], -0.3, 0.3, CD, bevel=0.03)   # 尾そり
    for s in (1, -1):
        x = s * 1.2
        zs = [3.3 - i * 0.6 for i in range(12)]
        for z in zs:
            road_wheel(x, 0.29, z, 0.22, C, "disc", 0.3, s)
        road_wheel(x, 1.75, 4.6, 0.45, C, "spoke", 0.34, s)
        sprocket(x, 1.55, -4.6, 0.5, C, 0.34, 18, s)
        for z in (2.6, 0.9, -0.8, -2.5):
            road_wheel(x, 2.05, z, 0.16, C, "disc", 0.24, s)
        track(x, 0.46, [(4.6, 1.75, 0.5), (-4.6, 1.55, 0.54), (zs[0], 0.29, 0.25), (zs[-1], 0.29, 0.25)], 0.2)
        box((s * 0.95, 1.3, 0.0), (0.06, 1.4, 7.4), CD, bevel=0.02)                        # 履帯の内側の側板
        for i in range(6):
            z = -2.6 + i * 1.05
            box((s * 1.46, 1.15, z), (0.05, 0.75, 0.82), C, bevel=0.03)                    # 脱出口の付いた外板
            T.rivet_row((s * 1.5, 1.45, z - 0.35), (s * 1.5, 1.45, z + 0.35), 4, C, (s, 0, 0))
        T.rivet_row((s * 0.92, 2.3, -3.9), (s * 0.92, 2.3, 3.9), 26, C, (s, 0, 0))
        box((s * 1.2, 2.42, 0.0), (0.5, 0.05, 8.2), C, bevel=0.015)
    T.front_kit(2.2, 4.25, 0.75, C)
    cyl((0.0, 1.95, 4.35), (0.0, 1.95, 4.75), 0.03, BLACK, False, seg=8)                  # 車体前の機銃
    for i in range(12):
        box((0, DK + 0.02, 0.2 - i * 0.18), (1.3, 0.03, 0.09), BLACK, False, bevel=0, far=False)
    for s in (1, -1):
        cyl((s * 0.55, DK, -1.6), (s * 0.55, DK + 0.55, -1.6), 0.16, RUST, False, seg=14)
    cyl((0, DK - 0.02, -3.2), (0, DK + 0.62, -3.2), 0.68, C, r1=0.6, seg=28, bevel=0.04)  # 後ろの銃塔
    cyl((0, DK + 0.62, -3.2), (0, DK + 0.85, -3.2), 0.34, C, r1=0.22, seg=20, bevel=0.03)
    cyl((0, DK + 0.35, -3.75), (0, DK + 0.35, -4.25), 0.03, BLACK, False, seg=8)

    node("turret")
    cyl((0, -0.02, 0), (0, 0.9, 0), 1.0, C, r1=0.92, seg=32, bevel=0.05)
    cyl((0, 0.9, 0), (0, 1.12, 0), 0.92, C, r1=0.6, seg=32, bevel=0.03)
    cupola(0.0, 1.12, -0.15, 0.36, 0.3, C, 5)
    T.rivet_row((-0.6, 0.78, 0.8), (0.6, 0.78, 0.8), 8, C, (0, 0, 1))
    for s in (1, -1):
        cyl((s * 0.92, 0.55, 0.0), (s * 1.06, 0.55, 0.0), 0.09, BLACK, False, seg=10)
    hatch(-0.45, 1.1, 0.3, 0.2, C)

    node("gun")
    box((0, 0, 0.1), (0.62, 0.55, 0.3), C, bevel=0.08)
    cyl((0, 0, 0.2), (0, 0, 0.55), 0.16, C, seg=16, bevel=0.02)

    node("barrel")
    cyl((0, 0, 0.45), (0, 0, 1.5), 0.085, C, r1=0.07, seg=16)
    cyl((0, 0, 1.5), (0, 0, 1.51), 0.04, BLACK, False, seg=12)
