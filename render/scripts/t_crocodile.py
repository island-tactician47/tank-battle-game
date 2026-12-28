# チャーチル・クロコダイル（英・1944）。チャーチル Mk.VII に、車体前面の火炎放射器と、引いていく燃料の車
from tanklib import *
from tanklib import node
import math
import t_churchill as B
import _ten as T

C, CD = B.C, 0x46452b
ORIGINS = B.ORIGINS
META = B.META


def build():
    B.build()
    node("hull")
    # 前面の火炎の噴射口（車体機銃の位置）と、その覆い
    box((-0.6, 1.5, 3.12), (0.42, 0.36, 0.22), CD, bevel=0.06)
    cyl((-0.6, 1.5, 3.2), (-0.6, 1.5, 3.62), 0.1, STEEL, False, r1=0.075, seg=14)
    cyl((-0.6, 1.5, 3.6), (-0.6, 1.5, 3.66), 0.095, BLACK, False, seg=14)
    # 後ろへつなぐ管と連結器
    box((0.0, 0.85, -3.55), (0.4, 0.22, 0.6), STEEL, False, bevel=0.03)
    tube([(0.35, 1.2, -3.2), (0.4, 0.9, -3.6), (0.2, 0.9, -3.9)], 0.07, BLACK, False)
    # 燃料の車（装甲の箱と2つの車輪）
    box((0.0, 1.05, -4.75), (1.7, 0.95, 1.7), C, bevel=0.14)
    box((0.0, 1.55, -4.75), (1.4, 0.1, 1.4), CD, bevel=0.03)
    for s in (1, -1):
        cyl((s * 0.92, 0.55, -4.85), (s * 1.24, 0.55, -4.85), 0.55, BLACK, False, seg=24, bevel=0.06)
        cyl((s * 1.22, 0.55, -4.85), (s * 1.27, 0.55, -4.85), 0.26, C, seg=16, bevel=0.01)
        box((s * 1.05, 1.18, -4.85), (0.38, 0.06, 1.3), C, bevel=0.01)
        for k in range(5):
            cyl((s * 0.87, 1.45, -4.1 - k * 0.32), (s * 0.87, 1.45, -4.11 - k * 0.32), 0.03, STEEL, False, seg=8)
    T.stowage(0.0, 1.72, -4.75, 0.9, 0.5, 0.22, CD)
