# 装甲列車の機関車（敵専用）。装甲の覆いをかぶせた蒸気機関車。中ほどが高く、煙突と指揮塔が出る
from tanklib import *
from tanklib import node
from train_parts import *

ORIGINS = {"hull": (0, 0, 0), "turret": (0, 3.0, 0), "gun": (0, 3.1, 0), "barrel": (0, 3.1, 0)}
META = {"deck": 3.0, "th": 0.5, "tz": 0, "gunY": 0.1, "gunZ": 0, "muzzle": 0.5, "box": [[-0.4, 0, -0.4], [0.4, 0.5, 0.4]]}


def build():
    node("hull")
    running_gear(big=True)
    casing(2.55)
    # 前寄りのボイラー覆いと煙突、後ろの運転室（動力部）
    side_prism([(4.3, 2.55), (3.6, 3.0), (-0.6, 3.0), (-0.6, 2.55)], -1.05, 1.05, C, bevel=0.1)
    solid([(x, 2.55, z) for x, z in ((1.4, -0.9), (1.4, -4.4), (-1.4, -4.4), (-1.4, -0.9))], [(x, 3.5, z) for x, z in ((1.05, -1.25), (1.05, -4.1), (-1.05, -4.1), (-1.05, -1.25))], C, bevel=0.06)
    cyl((0, 2.9, 2.9), (0, 3.55, 2.9), 0.36, DARK, False, seg=18, bevel=0.03)
    cyl((0, 3.55, 2.9), (0, 3.65, 2.9), 0.45, DARK, False, seg=18)
    cyl((0, 2.9, 1.4), (0, 3.3, 1.4), 0.3, C, seg=16, bevel=0.05)
    cupola(0, 3.5, -2.6, 0.38, 0.28, C)
    for s in (1, -1):
        for i in range(7):                                          # 冷却用の切れ目（ここが動力部の目印）
            box((s * 1.5, 1.85, 1.6 - i * 0.42), (0.06, 0.55, 0.2), BLACK, False)
        tube([(s * 1.0, 3.02, 3.4), (s * 1.0, 3.02, -0.5)], 0.05, DARK, True)

    node("turret")
    cyl((0, 0, 0), (0, 0.05, 0), 0.2, C, seg=10)
    node("gun")
    box((0, 0, 0), (0.1, 0.05, 0.1), C)
    node("barrel")
    cyl((0, 0, 0), (0, 0, 0.5), 0.02, DARK, False, seg=6)
