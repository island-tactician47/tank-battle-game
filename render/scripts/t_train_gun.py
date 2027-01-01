# 装甲列車の砲の車両（キャンペーンの敵と装甲列車戦）。台車に載せた平らな貨車に砲塔を置き、後から装甲を貼ったもの（NO_ARMOR=1 で貼る前）。
# 形の手本は鋲留めの傾いた装甲車両の写真（../refs/spg_train0.jpg）。砲塔と砲の位置は、当たり判定や砲口の計算が前提にしている値。
import os, math
from tanklib import *
from tanklib import node
from train_parts import C, DARK
from t_train_loco import bogie, underframe, ends, plate, DECK

ORIGINS = {"hull": (0, 0, 0), "turret": (0, 2.75, 0), "gun": (0, 3.35, 1.25), "barrel": (0, 3.35, 1.25)}
META = {"deck": 2.75, "th": 1.15, "tz": 0, "gunY": 0.6, "gunZ": 1.25, "muzzle": 3.7,
        "box": [[-1.45, -0.02, -1.588], [1.45, 1.471, 1.538]]}      # 当たり箱は前の砲塔のまま（後ろの荷物かごは含めない）
TOP = 2.72


def body():
    """土台: 通路の上の低い戦闘室と砲塔の台座"""
    plan = lambda w, l: [(-w, -l), (w, -l), (w, l), (-w, l)]
    plan_prism(plan(1.12, 3.9), DECK, TOP, C, bevel=0.05)
    cyl((0, TOP - 0.05, 0), (0, TOP + 0.03, 0), 1.55, C, False if False else True, seg=32, bevel=0.015)
    bolts([(math.sin(a) * 1.5, TOP + 0.03, math.cos(a) * 1.5) for a in (i * math.pi / 12 for i in range(24))], 0.03, STEEL)
    for s in (1, -1):
        for z in (-2.9, -1.0, 1.0, 2.9):
            box((s * 1.135, 2.3, z), (0.03, 0.1, 0.5), BLACK, False)
            box((s * 1.16, 2.4, z), (0.07, 0.04, 0.6), C)
        for z in (-1.95, 1.95):
            box((s * 1.14, 2.02, z), (0.03, 0.98, 0.66), C, bevel=0.012)
            box((s * 1.17, 2.1, z + 0.22), (0.03, 0.14, 0.035), STEEL, False, far=False)
            for y in (1.72, 2.34):
                box((s * 1.165, y, z - 0.3), (0.03, 0.08, 0.1), DARK, False, far=False)
    for e in (1, -1):
        hatch(0.0, TOP, e * 3.15, 0.42, C)
        for x in (-0.75, 0.75):
            cyl((x, TOP, e * 2.35), (x, TOP + 0.12, e * 2.35), 0.17, C, seg=16, bevel=0.02)      # 通風器
        for s in (1, -1):                                                                          # はしご
            tube([(s * 0.35 + 0.55, DECK, e * 3.98), (s * 0.35 + 0.55, TOP + 0.12, e * 3.93)], 0.025, DARK)
        for i in range(5):
            tube([(0.2, DECK + 0.2 + i * 0.23, e * 3.97), (0.9, DECK + 0.2 + i * 0.23, e * 3.97)], 0.018, DARK)


def turret():
    node("turret")
    cyl((0, -0.02, 0), (0, 0.18, 0), 1.45, DARK, False, seg=32, bevel=0.02)
    low = [(0.55, 1.55), (1.45, 0.6), (1.35, -1.15), (0.7, -1.6), (-0.7, -1.6), (-1.35, -1.15), (-1.45, 0.6), (-0.55, 1.55)]
    high = [(0.45, 1.25), (1.15, 0.5), (1.05, -0.95), (0.55, -1.3), (-0.55, -1.3), (-1.05, -0.95), (-1.15, 0.5), (-0.45, 1.25)]
    plan_prism(low, 0.18, 1.15, C, True, high, bevel=0.03)
    cupola(-0.55, 1.15, -0.45, 0.36, 0.26, C)
    hatch(0.55, 1.15, -0.45, 0.32, C)
    periscope(0.5, 1.15, 0.45, C)
    periscope(-0.5, 1.15, 0.55, C)
    cyl((0.05, 1.15, -1.0), (0.05, 1.27, -1.0), 0.18, C, seg=16, bevel=0.03)
    for i in range(8):                                                       # 稜線の鋲
        (x0, z0), (x1, z1), (u0, w0), (u1, w1) = low[i], low[(i + 1) % 8], high[i], high[(i + 1) % 8]
        for f in (0.12, 0.88):
            y = 0.18 + 0.97 * f
            a = (x0 + (u0 - x0) * f, y, z0 + (w0 - z0) * f); b = (x1 + (u1 - x1) * f, y, z1 + (w1 - z1) * f)
            nx, nz = (a[0] + b[0]) / 2, (a[2] + b[2]) / 2; l = math.hypot(nx, nz)
            bolts([tuple(a[k] + (b[k] - a[k]) * t for k in range(3)) for t in (0.08, 0.36, 0.64, 0.92)], 0.03, STEEL, (nx / l, 0.25, nz / l), 0.03)
    for s in (1, -1):
        for z in (-0.85, 0.35):                                              # つり上げ用の環
            tube([(s * 1.0, 1.15, z - 0.09), (s * 1.02, 1.27, z - 0.05), (s * 1.02, 1.27, z + 0.05), (s * 1.0, 1.15, z + 0.09)], 0.025, DARK, far=False)
    for x in (-0.6, -0.2, 0.2, 0.6):                                          # 後ろの荷物かご
        tube([(x, 0.45, -1.56), (x, 0.45, -1.9), (x, 0.85, -1.9)], 0.022, DARK)
    tube([(-0.62, 0.85, -1.9), (0.62, 0.85, -1.9)], 0.025, DARK)
    cyl((-0.55, 0.6, -1.75), (0.55, 0.6, -1.75), 0.14, 0x6a6a48, False, seg=12)

    node("gun")
    box((0, 0, 0.05), (0.95, 0.66, 0.42), C, bevel=0.14)
    bolts([(x, y, 0.26) for x in (-0.36, 0.36) for y in (-0.22, 0.0, 0.22)], 0.035, STEEL, (0, 0, 1))
    cyl((0, 0, 0.2), (0, 0, 0.85), 0.23, C, seg=20, bevel=0.03)
    cyl((0.33, 0.03, 0.25), (0.33, 0.03, 0.62), 0.05, DARK, False, seg=10)     # 同軸機銃
    node("barrel")
    cyl((0, 0, 0.8), (0, 0, 2.0), 0.15, C, seg=20)
    cyl((0, 0, 1.96), (0, 0, 2.06), 0.17, C, seg=20)
    cyl((0, 0, 2.0), (0, 0, 3.36), 0.11, C, seg=20)
    muzzle_brake(3.7, 0.11, C, 2)


def armor():
    for s in (1, -1):
        # 裾の板（台車の上を覆う。車輪の下は見せる）と、点検のふた
        for i, z in enumerate((-4.15, -2.49, -0.83, 0.83, 2.49, 4.15)):
            plate((s * 1.49, 1.38 + (i % 2) * 0.015, z), (0.09, 1.02, 1.62), n=3)
            box((s * 1.545, 1.22, z - 0.25), (0.03, 0.3, 0.44), DARK, False, bevel=0.012)
            box((s * 1.545, 1.24, z + 0.4), (0.04, 0.06, 0.24), STEEL, False, far=False)
        # 上の傾いた装甲: 下端 (1.52, 1.9) から上端 (1.17, 2.76)
        for z0, z1 in ((-4.35, -2.65), (-2.62, -0.9), (-0.87, 0.87), (0.9, 2.62), (2.65, 4.35)):
            solid([(s * x, y, z0) for x, y in ((1.54, 1.88), (1.19, 2.78), (1.1, 2.74), (1.44, 1.86))],
                  [(s * x, y, z1) for x, y in ((1.54, 1.88), (1.19, 2.78), (1.1, 2.74), (1.44, 1.86))], C, bevel=0.018)
            for f in (0.08, 0.92):
                bolts([(s * (1.54 - 0.35 * f), 1.88 + 0.9 * f, z0 + (z1 - z0) * t) for t in (0.07, 0.28, 0.5, 0.72, 0.93)], 0.032, STEEL, (s * 0.93, 0.36, 0), 0.03)
        tube([(s * 1.55, 1.9, -4.35), (s * 1.55, 1.9, 4.35)], 0.035, DARK, True)
        # のぞき窓と、開いた装甲扉
        for z in (-3.5, -1.75, 1.75, 3.5):
            box((s * 1.385, 2.34, z), (0.08, 0.2, 0.5), C, rot=(0, 0, s * 0.37), bevel=0.015)
            box((s * 1.43, 2.33, z), (0.03, 0.06, 0.36), BLACK, False, rot=(0, 0, s * 0.37))
        box((s * 1.44, 2.18, 0.0), (0.07, 0.6, 0.72), C, rot=(0, 0, s * 0.37), bevel=0.02)
        bolts([(s * 1.52, 2.2 + dy, dz) for dy in (-0.2, 0.2) for dz in (-0.26, 0.26)], 0.03, STEEL, (s * 0.93, 0.36, 0), 0.03)
        for i in range(6):                                                          # 予備の履帯板
            box((s * 1.43, 2.25, -2.85 + i * 0.23), (0.08, 0.46, 0.2), TRACK, False, rot=(0, 0, s * 0.37), bevel=0.012)
    for e in (1, -1):
        # 端: 斜めの面に球形の銃座、下は垂直の板
        top = [(1.17, 2.76, 4.35), (-1.17, 2.76, 4.35)]
        mid = [(-1.52, 1.88, 5.28), (1.52, 1.88, 5.28)]
        face = [(x, y, e * z) for x, y, z in top + mid]
        solid(face, [(x * 0.97, y - 0.04, z - e * 0.1) for x, y, z in face], C, bevel=0.018)
        for s in (1, -1):                                                           # 端の脇の三角の面
            tri = [(s * 1.54, 1.88, e * 4.35), (s * 1.54, 1.88, e * 5.28), (s * 1.19, 2.78, e * 4.35)]
            solid(tri, [(x - s * 0.09, y, z) for x, y, z in tri], C, bevel=0.012)
        n = (0, 0.72, e * 0.69)
        for x in (-0.62, 0.62):
            p = (x, 2.32, e * 4.83)
            cyl((p[0], p[1] - n[1] * 0.08, p[2] - n[2] * 0.08), (p[0], p[1] + n[1] * 0.06, p[2] + n[2] * 0.06), 0.27, C, seg=20, bevel=0.025)
            cyl(p, (p[0], p[1] + n[1] * 0.17, p[2] + n[2] * 0.17), 0.16, C, r1=0.09, seg=16)
            cyl((x, 2.42, e * 4.94), (x, 2.42, e * 5.4), 0.04, BLACK, False, seg=8)
        for f in (0.08, 0.92):
            bolts([(x * (1.52 - 0.35 * f), 1.88 + 0.88 * f + 0.02, e * (5.28 - 0.93 * f)) for x in (-0.9, -0.62, -0.3, 0.0, 0.3, 0.62, 0.9)], 0.032, STEEL, n, 0.03)
        plate((0, 1.44, e * 5.27), (3.04, 0.88, 0.09), n=5)
        box((0, 1.6, e * 5.34), (0.7, 0.2, 0.05), DARK, False, bevel=0.012)
        box((0, 2.14, e * 5.08), (0.34, 0.16, 0.06), LAMP, False, rot=(-e * 0.8, 0, 0), far=False)
    # 屋根: 板の継ぎ足しと土のう
    for e in (1, -1):
        for s in (1, -1):
            plate((s * 0.6, TOP + 0.045, e * 3.75), (1.0, 0.06, 1.05), n=2)
        for i in range(5):
            box((-0.84 + i * 0.42, TOP + 0.13, e * 1.82), (0.4, 0.17, 0.3), 0x8a7c58, False, rot=(0, (i % 2 - 0.5) * 0.2, (i % 3 - 1) * 0.05), bevel=0.07)
        for s in (1, -1):
            mg(s * 0.85, TOP, e * 2.75, yaw=s * math.pi / 2, length=0.9) if e * s > 0 else None


def build():
    node("hull")
    bogie(1); bogie(-1)
    underframe()
    body()
    if os.environ.get("NO_ARMOR"):
        ends()
    else:
        for e in (1, -1):                                                           # 連結器と緩衝器だけ外に出す
            box((0, 1.0, e * 5.55), (0.3, 0.26, 0.34), DARK, False, bevel=0.05)
            for s in (1, -1):
                cyl((s * 1.15, 0.95, e * 5.7), (s * 1.15, 0.95, e * 5.15), 0.07, STEEL, False, seg=10)
                cyl((s * 1.15, 0.95, e * 5.68), (s * 1.15, 0.95, e * 5.78), 0.17, DARK, False, seg=18)
            box((0, 0.97, e * 5.18), (2.84, 0.3, 0.14), DARK, False, bevel=0.03)
        armor()
    turret()
