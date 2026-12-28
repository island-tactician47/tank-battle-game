# オトマティック（伊・1987 試作）。レオパルト1系の車体に、76mm 速射砲の大きな砲塔と、後ろの捜索レーダー・前の追尾レーダー
from tanklib import *
from tanklib import node
import math
import _gen as G
import _derive as D
import t_leo1 as B

C = 0x8f8258
CD = 0x756a46
DECK, TZ, GUNY, GUNZ = 1.55, 0.0, 0.62, 1.45
ORIGINS = G.origins(DECK, TZ, GUNY, GUNZ)
META = G.meta(DECK, 1.3, TZ, GUNY, GUNZ, [[-1.4, 0.0, -2.2], [1.4, 1.3, 1.6]], 6.89, 9.64)


def build():
    B.C = C
    B.build()
    G.drop("turret", "gun", "barrel")
    D.scale("hull", kx=1.04)
    node("turret")
    G.ring_base(1.1)
    # 背の高い角張った砲塔
    plan = [(0.5, 1.6), (1.3, 0.95), (1.45, -0.4), (1.38, -1.8), (1.1, -2.2), (0.2, -2.2)]
    top = [(0.46, 0.95), (0.98, 0.55), (1.12, -0.35), (1.1, -1.7), (0.9, -2.05), (0.18, -2.05)]
    G.turret_shell(C, "weld", plan, 0.03, 1.22, top, bevel=0.025)
    for s in (1, -1):
        box((s * 1.45, 0.5, -0.9), (0.16, 0.55, 1.6), CD, bevel=0.04)                       # 側面の雑具箱
        for i in range(4):
            x, y, z = s * (1.28 - i * 0.03), 0.72 + (i % 2) * 0.14, 0.45 - i * 0.16
            cyl((x, y, z), (x + s * 0.16, y + 0.12, z + 0.12), 0.045, C, seg=10)            # 発煙弾
    hatch(-0.6, 1.22, 0.0, 0.28, C)
    hatch(0.6, 1.22, -0.2, 0.28, C)
    cyl((-0.55, 1.22, 0.5), (-0.55, 1.5, 0.5), 0.15, C, seg=18, bevel=0.015)                # パノラマ照準器
    box((-0.55, 1.46, 0.63), (0.15, 0.1, 0.02), GLASS, False, bevel=0)
    # 追尾レーダー（砲塔の前の上）
    box((0.5, 1.35, 0.55), (0.5, 0.28, 0.3), C, bevel=0.04)
    cyl((0.5, 1.5, 0.66), (0.5, 1.5, 0.86), 0.3, CD, seg=24, bevel=0.02)
    cyl((0.5, 1.5, 0.86), (0.5, 1.5, 0.88), 0.22, STEEL, False, seg=24)
    # 捜索レーダー（後ろの支柱の上の横長の板）
    cyl((0, 1.22, -1.55), (0, 2.05, -1.55), 0.12, C, seg=16, bevel=0.015)
    box((0, 2.25, -1.55), (2.1, 0.42, 0.16), CD, bevel=0.05)
    for k in range(-4, 5):
        box((k * 0.22, 2.25, -1.46), (0.04, 0.34, 0.02), STEEL, False, bevel=0, far=False)
    tube([(0.9, 1.22, -1.9), (0.95, 2.7, -1.95)], 0.012, BLACK, False, far=True)

    node("gun")
    box((0, 0, 0.0), (0.9, 0.72, 0.5), CD, bevel=0.1)
    cyl((0, 0, 0.2), (0, 0, 0.62), 0.26, C, r1=0.19, seg=24, bevel=0.015)
    node("barrel")
    m = META["muzzle"]
    cyl((0, 0, 0.55), (0, 0, 1.7), 0.14, CD, seg=20, bevel=0.012)                           # 冷却の覆い
    cyl((0, 0, 1.7), (0, 0, m - 0.34), 0.085, C, seg=18)
    cyl((0, 0, m - 0.34), (0, 0, m), 0.13, STEEL, False, seg=18, bevel=0.012)               # 大きな砲口制退器
    for k in range(3):
        box((0, 0, m - 0.27 + k * 0.1), (0.29, 0.08, 0.035), BLACK, False, bevel=0)
    cyl((0, 0, m - 0.002), (0, 0, m + 0.004), 0.045, BLACK, False, seg=14)
    D.flush(DECK, TZ, r=2.9)
