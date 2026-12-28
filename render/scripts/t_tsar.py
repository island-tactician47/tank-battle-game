# ツァーリ・タンク（ロシア帝国 1915 の試作。直径約9mの車輪2つと尾輪）。当時の写真と実物大の復元の写真に合わせた形。
# 車輪は別の形（t_tsar_wheel.py。ゲームで回す）。胴・左右の張り出し・尾部・上の砲塔だけをここで作る
from tanklib import *
from tanklib import node
import math

C, CD, DARK = 0x9a8a60, 0x7c6e4c, 0x1e1b16
R, AX, AZ = 4.5, 4.5, 4.4                                  # 車輪の半径、車軸の高さと前後位置
TDK, TGY, TGZ = 6.1, 1.0, 1.0
ORIGINS = {"hull": (0, 0, 0), "turret": (0, TDK, AZ), "gun": (0, TDK + TGY, AZ + TGZ), "barrel": (0, TDK + TGY, AZ + TGZ)}
META = {"deck": TDK, "th": 1.9, "tz": AZ, "gunY": TGY, "gunZ": TGZ, "box": [[-6.0, 0, -8.8], [6.0, 6.1, 8.9]], "muzzle": 2.8}
FULL_FAR = True


def build():
    node("hull")
    # 車軸（中央が太い）と胴
    for s in (1, -1):
        cyl((0, AX, AZ), (s * 4.0, AX, AZ), 0.55, C, r1=0.28, seg=20, bevel=0.02)
    box((0, 4.6, 3.6), (2.8, 2.2, 3.6), C, bevel=0.12)
    box((0, 5.9, 3.6), (2.3, 0.4, 3.0), CD, bevel=0.06)
    box((0, 3.1, 3.4), (1.4, 0.8, 1.6), CD, bevel=0.08)
    bolts([(s * 1.42, y, 2.0 + i * 0.4) for s in (1, -1) for y in (3.65, 5.55) for i in range(9)], 0.07, CD, (1, 0, 0))
    for s in (1, -1):
        # 車輪の外側の張り出し砲塔と、それを支える骨組み
        cyl((s * 5.4, 3.7, AZ + 0.4), (s * 5.4, 5.3, AZ + 0.4), 0.85, C, seg=28, bevel=0.06)
        cyl((s * 5.4, 4.6, AZ + 1.0), (s * 5.4, 4.6, AZ + 2.9), 0.11, DARK, False, seg=10)
        for z in (AZ - 0.2, AZ + 1.0):
            tube([(s * 1.4, 5.5, z), (s * 5.4, 5.3, AZ + 0.4)], 0.09, CD, True, far=True)
            tube([(s * 1.4, 3.6, z), (s * 5.4, 3.7, AZ + 0.4)], 0.09, CD, True, far=True)
        # 尾部: 後ろ下へ伸びる桁
        side_prism([(2.0, 3.5), (2.6, 4.4), (-7.6, 1.3), (-8.4, 0.9), (-7.4, 0.6)], s * 0.45, s * 0.72, C, bevel=0.04)
    for k in range(5):
        z = 0.6 - k * 1.7
        box((0, 3.2 + z * 0.3 - 0.1 * 0 - 0.0, z), (1.0, 0.1, 0.18), CD, bevel=0.01)
    # 尾輪（2輪）
    for s in (1, -1):
        cyl((s * 0.2, 0.75, -8.0), (s * 0.7, 0.75, -8.0), 0.75, CD, seg=28, bevel=0.06)
    cyl((-0.8, 0.75, -8.0), (0.8, 0.75, -8.0), 0.18, DARK, False, seg=12)

    node("turret")
    cyl((0, -0.1, 0), (0, 0.5, 0), 0.7, CD, seg=24, bevel=0.03)
    cyl((0, 0.5, 0), (0, 1.75, 0), 1.25, C, seg=32, bevel=0.08)
    cyl((0, 1.75, 0), (0, 1.95, 0), 0.75, C, seg=24, r1=0.55, bevel=0.03)
    for i in range(8):
        a = i * math.pi / 4 + math.pi / 8
        box((math.sin(a) * 1.25, 1.35, math.cos(a) * 1.25), (0.34, 0.12, 0.06), DARK, False, rot=(0, a, 0), bevel=0)

    node("gun")
    cyl((0, 0, -0.1), (0, 0, 0.6), 0.28, CD, seg=16, bevel=0.03)

    node("barrel")
    cyl((0, 0, 0.5), (0, 0, 2.8), 0.12, DARK, False, r1=0.1, seg=14)
