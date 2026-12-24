# 要塞砲（軽）: 土のうで囲った砲座と、防盾つきの長砲身（敵専用・遠景モデルだけ）
from tanklib import *
from tanklib import node
import math

FAR_ONLY = True
C, SAND, CON = 0x6f7052, 0x9a8a60, 0x8c8a80
ORIGINS = {"hull": (0, 0, 0), "turret": (0, 0.9, 0), "gun": (0, 1.45, 0.45), "barrel": (0, 1.45, 0.45)}
META = {"deck": 0.9, "th": 0.9, "tz": 0, "gunY": 0.55, "gunZ": 0.45, "muzzle": 3.9}


def build():
    node("hull")
    cyl((0, 0, 0), (0, 0.22, 0), 2.3, CON, seg=24)
    cyl((0, 0.22, 0), (0, 0.9, 0), 0.5, C, r1=0.36, seg=20)                      # 砲の台座
    for row, (r, y) in enumerate(((2.05, 0.34), (2.0, 0.55), (1.95, 0.76))):     # 土のうの輪（後ろは出入り口）
        for i in range(18):
            a = 2 * math.pi * (i + row * 0.5) / 18
            if abs(a - math.pi) < 0.4:
                continue
            box((math.sin(a) * r, y, math.cos(a) * r), (0.68, 0.23, 0.38), SAND, False, rot=(0, a, 0), bevel=0.07)
    for i in range(6):                                                          # 弾薬箱
        box((-1.2 + (i % 3) * 0.34, 0.36 + (i // 3) * 0.24, -0.9), (0.3, 0.22, 0.55), 0x4a5533)

    node("turret")
    cyl((0, -0.02, 0), (0, 0.14, 0), 0.55, C, seg=20)
    for s in (1, -1):
        side_prism([(0.45, 0.05), (0.2, 0.72), (-0.2, 0.72), (-0.5, 0.05)], s * 0.22, s * 0.32, C)
        box((s * 0.74, 0.55, 0.55), (0.82, 1.05, 0.06), C, rot=(-0.14, s * 0.22, 0))       # 防盾
        bolts([(s * 1.05, 0.55 + k * 0.3, 0.55) for k in (-1, 0, 1)], 0.028, C, (0, 0, 1))
    box((0, 1.1, 0.56), (0.66, 0.2, 0.06), C)
    box((0.55, 0.5, -0.15), (0.2, 0.3, 0.3), BLACK, False)

    node("gun")
    box((0, 0, -0.2), (0.3, 0.3, 1.0), C, bevel=0.03)
    box((0, 0, -0.8), (0.3, 0.34, 0.34), STEEL, False, bevel=0.02)
    cyl((0, 0.2, -0.2), (0, 0.2, 1.2), 0.065, STEEL, False, seg=10)
    node("barrel")
    cyl((0, 0, 0.2), (0, 0, 1.8), 0.11, C, seg=16)
    cyl((0, 0, 1.8), (0, 0, 3.56), 0.08, C, seg=16)
    muzzle_brake(3.9, 0.08, C, 2)
