# ゴリアテ（ドイツの有線操作の小型爆薬車 Sd.Kfz.302/303）。博物館の実車の写真に合わせた形。見やすいよう実物の約1.3倍
from tanklib import *
from tanklib import node
import math

C, CD, DARK = 0xb09458, 0x8a7444, 0x221f1a
ORIGINS = {"hull": (0, 0, 0), "turret": (0, 0.6, 0), "gun": (0, 0.6, 0), "barrel": (0, 0.6, 0)}
META = {"deck": 0.6, "th": 0.2, "tz": 0, "gunY": 0, "gunZ": 0, "box": [[-0.6, 0, -1.05], [0.6, 0.8, 1.05]], "muzzle": 0.2}
FULL_FAR = False


def build():
    node("hull")
    side_prism([(-0.95, 0.22), (0.6, 0.14), (0.95, 0.42), (0.75, 0.66), (-0.7, 0.66), (-0.98, 0.45)], -0.3, 0.3, C, bevel=0.03)
    plan_prism(mirror([(0.2, 0.3), (0.24, -0.45)]), 0.66, 0.73, C, top=mirror([(0.16, 0.24), (0.2, -0.4)]), bevel=0.02)
    for s in (1, -1):
        box((s * 0.31, 0.38, -0.05), (0.04, 0.28, 0.9), CD, bevel=0.01)
        cyl((s * 0.33, 0.4, -0.25), (s * 0.35, 0.4, -0.25), 0.09, DARK, False, seg=12)
        track(s * 0.47, 0.24, [(0.78, 0.46, 0.22), (-0.82, 0.36, 0.2), (0.55, 0.19, 0.18), (-0.6, 0.19, 0.18)], 0.12)
        for z in (-0.45, -0.15, 0.15, 0.45):
            road_wheel(s * 0.47, 0.19, z, 0.14, C, "disc", 0.2, s)
        sprocket(s * 0.47, 0.46, 0.78, 0.18, C, 0.2, 10, s)
        road_wheel(s * 0.47, 0.36, -0.82, 0.17, C, "spoke", 0.18, s)
        box((s * 0.47, 0.32, -0.05), (0.14, 0.12, 1.0), DARK, False, bevel=0)
    # 後ろの操作線の巻き取り
    cyl((-0.12, 0.55, -1.02), (0.12, 0.55, -1.02), 0.1, DARK, False, seg=12)
    node("turret")
    box((0, 0, 0), (0.04, 0.04, 0.04), DARK, False, bevel=0)
    node("gun")
    box((0, 0, 0), (0.03, 0.03, 0.03), DARK, False, bevel=0)
    node("barrel")
    box((0, 0, 0), (0.03, 0.03, 0.03), DARK, False, bevel=0)
