# 超電磁ドリル戦車の回る刃（円錐・らせんの刃・超硬の歯）。原点は刃の付け根の中心で、軸は前（+z）。ゲームで軸のまわりに回す（tanks.js の spin）
from tanklib import *
from tanklib import node
import math

EDGE = 0x8c8a80
RC, LEN = 0.66, 1.71          # 付け根の輪の半径と、刃の長さ（t_drill.py の ZC+0.44 から ZT まで）
ORIGINS = {"hull": (0, 0, 0), "turret": (0, 0, 0), "gun": (0, 0, 0), "barrel": (0, 0, 0)}
META = {"deck": 0.0, "th": 0.5, "tz": 0.0, "gunY": 0.0, "gunZ": 0.0, "box": [[-0.7, -0.7, 0.0], [0.7, 0.7, 1.75]], "muzzle": 0.0}
FULL_FAR = True


def build():
    node("hull")
    r0 = RC - 0.02
    cyl((0, 0, 0), (0, 0, LEN), r0, EDGE, False, r1=0.05, seg=24)
    turns, n = 3.2, 64
    for side in (0, math.pi):
        pts = []
        for i in range(n + 1):
            u = i / n; r = r0 * (1 - u) + 0.05 * u + 0.06
            a = side + turns * 2 * math.pi * u
            pts.append((math.sin(a) * r, math.cos(a) * r, LEN * u))
        tube(pts, 0.05, STEEL, seg=5, far=True)
    for i in range(8):
        a = i * math.pi / 4; u = 0.25 + (i % 4) * 0.17; r = r0 * (1 - u) + 0.08
        box((math.sin(a) * r, math.cos(a) * r, LEN * u), (0.08, 0.08, 0.12), WHITE, False, rot=(0, 0, a), bevel=0.01, far=False)
