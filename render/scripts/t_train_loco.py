# 装甲列車の機関車（キャンペーンの敵と装甲列車戦）。国鉄 DD13 形のディーゼル機関車に、後から装甲板を貼ったもの。
# 中央の運転室と前後のボンネットが同じ形なので、どちらへ走っても向きがおかしく見えない。
# NO_ARMOR=1 を付けて書き出すと、装甲を貼る前のベースになる（見比べる用）
import os, math
from tanklib import *
from tanklib import node
from train_parts import C, DARK

ORIGINS = {"hull": (0, 0, 0), "turret": (0, 3.0, 0), "gun": (0, 3.1, 0), "barrel": (0, 3.1, 0)}
META = {"deck": 3.0, "th": 0.5, "tz": 0, "gunY": 0.1, "gunZ": 0, "muzzle": 0.5, "box": [[-0.4, 0, -0.4], [0.4, 0.5, 0.4]]}

DECK = 1.46                     # 通路の上面
HW = 0.97                       # ボンネットの半幅
RAIL, WR = 0.26, 0.43           # レール上面と車輪の半径
RAILING = WHITE if os.environ.get("NO_ARMOR") else 0xa8a69a      # 手すりの色（装甲版は目立たせない）


def wheel(s, z):
    y = RAIL + WR
    lathe_x((s * 0.72, y, z), [(0.1, -0.07 * s), (WR + 0.06, -0.07 * s), (WR + 0.06, -0.03 * s), (WR, -0.03 * s), (WR, 0.07 * s), (WR * 0.72, 0.07 * s), (WR * 0.62, 0.03 * s), (WR * 0.25, 0.05 * s), (0.08, 0.14 * s)], STEEL, False, 24)
    bolts([(s * 0.8, y + math.sin(a) * WR * 0.45, z + math.cos(a) * WR * 0.45) for a in (i * math.pi / 3 for i in range(6))], 0.025, STEEL, (s, 0, 0))


def bogie(end):
    zc = end * 3.25
    for z in (zc - 0.82, zc + 0.82):
        for s in (1, -1):
            wheel(s, z)
        cyl((-0.72, RAIL + WR, z), (0.72, RAIL + WR, z), 0.07, STEEL, False, seg=10)
    for s in (1, -1):
        side_prism([(zc - 1.38, 0.62), (zc - 1.2, 0.86), (zc - 0.4, 0.86), (zc - 0.25, 0.98), (zc + 0.25, 0.98), (zc + 0.4, 0.86), (zc + 1.2, 0.86), (zc + 1.38, 0.62), (zc + 1.2, 0.56), (zc - 1.2, 0.56)], s * 0.86, s * 0.97, DARK, False)
        for z in (zc - 0.82, zc + 0.82):
            box((s * 1.0, RAIL + WR, z), (0.12, 0.28, 0.32), DARK, False, bevel=0.04)            # 軸箱
            cyl((s * 1.07, RAIL + WR, z), (s * 1.1, RAIL + WR, z), 0.09, STEEL, False, seg=12)
        for z in (zc - 0.26, zc + 0.26):                                                          # 枕ばね
            for i in range(4):
                cyl((s * 0.99, 0.58 + i * 0.085, z), (s * 0.99, 0.625 + i * 0.085, z), 0.13, STEEL, False, seg=10)
        box((s * 0.99, 0.95, zc), (0.14, 0.09, 0.85), DARK, False, bevel=0.02)
        for z in (zc - 1.32, zc + 1.32):                                                          # 砂箱と制輪子
            box((s * 0.95, 0.86, z), (0.28, 0.32, 0.22), DARK, False, bevel=0.04)
            tube([(s * 0.9, 0.7, z), (s * 0.75, 0.34, z - math.copysign(0.16, z - zc))], 0.022, DARK)
    box((0, 0.98, zc), (1.75, 0.22, 0.5), DARK, False, bevel=0.04)


def underframe():
    box((0, DECK - 0.13, 0), (2.9, 0.22, 10.5), C, bevel=0.03)
    box((0, DECK - 0.012, 0), (2.8, 0.02, 10.4), DARK, False, bevel=0)                              # 通路の床板
    for s in (1, -1):
        box((s * 0.6, 1.12, 0), (0.16, 0.24, 9.8), DARK, False, bevel=0.02)                          # 台枠のはり
        cyl((s * 0.98, 0.9, -0.95), (s * 0.98, 0.9, 0.35), 0.2, DARK, False, seg=16, bevel=0.03)     # 空気だめ
        box((s * 0.98, 0.86, 1.0), (0.34, 0.46, 0.75), DARK, False, bevel=0.05)                      # 蓄電池箱
        for z in (0.8, 1.2):
            box((s * 1.16, 0.88, z), (0.02, 0.3, 0.3), STEEL, False, bevel=0)
        tube([(s * 1.18, 1.2, -4.9), (s * 1.18, 1.2, 4.9)], 0.028, STEEL)                           # 配管
        bolts([(s * 1.45, DECK - 0.13, -5.0 + i * 0.5) for i in range(21)], 0.022, C, (s, 0, 0))
    cyl((0, 0.74, -0.9), (0, 0.74, 0.9), 0.4, DARK, False, seg=20, bevel=0.04)                       # 燃料タンク
    for z in (-0.6, 0.6):
        cyl((0, 0.74, z - 0.04), (0, 0.74, z + 0.04), 0.425, STEEL, False, seg=20)


def ends():
    for e in (1, -1):
        box((0, 1.17, e * 5.33), (2.84, 0.56, 0.14), C, bevel=0.03)                                  # 端のはり
        bolts([(x, y, e * 5.4) for x in (-1.3, -0.95, -0.5, 0.5, 0.95, 1.3) for y in (0.97, 1.37)], 0.028, C, (0, 0, e))
        box((0, 1.0, e * 5.55), (0.3, 0.26, 0.34), DARK, False, bevel=0.05)                          # 自動連結器
        box((0.1, 1.0, e * 5.74), (0.12, 0.3, 0.12), DARK, False, bevel=0.03)
        for s in (1, -1):
            cyl((s * 1.14, 1.28, e * 5.38), (s * 1.14, 1.28, e * 5.47), 0.11, STEEL, False, seg=16)
            cyl((s * 1.14, 1.28, e * 5.47), (s * 1.14, 1.28, e * 5.48), 0.08, 0x8a2a20, False, seg=16)   # 尾灯
            cyl((s * 1.15, 0.95, e * 5.7), (s * 1.15, 0.95, e * 5.38), 0.07, STEEL, False, seg=10)
            cyl((s * 1.15, 0.95, e * 5.68), (s * 1.15, 0.95, e * 5.78), 0.17, DARK, False, seg=18)    # 緩衝器
            tube([(s * 0.5, 1.06, e * 5.4), (s * 0.52, 0.8, e * 5.6), (s * 0.3, 0.66, e * 5.62)], 0.04, BLACK, seg=8, far=True)   # ブレーキ管
            for i, y in enumerate((0.98, 0.64)):                                                      # 乗り降りの段
                box((s * 1.3, y, e * (5.08 + i * 0.03)), (0.34, 0.05, 0.42), DARK, False, bevel=0.01)
            box((s * 1.45, 0.85, e * 5.08), (0.05, 0.62, 0.06), DARK, False)
            box((s * 0.9, 0.5, e * 5.26), (0.7, 0.34, 0.05), DARK, False, rot=(-e * 0.3, 0, 0))        # 排障器
            # 手すり: 端の大きな輪と、通路の脇の輪
            tube([(s * 1.4, 1.1, e * 5.42), (s * 1.36, 2.2, e * 5.36), (s * 1.24, 2.36, e * 5.34), (s * 0.62, 2.36, e * 5.34), (s * 0.5, 2.24, e * 5.34), (s * 0.5, DECK, e * 5.34)], 0.03, RAILING)
            tube([(s * 1.38, DECK, e * 4.7), (s * 1.38, 2.38, e * 4.7), (s * 1.38, 2.46, e * 4.55), (s * 1.38, 2.46, e * 3.9), (s * 1.38, 2.38, e * 3.76), (s * 1.38, DECK, e * 3.76)], 0.028, RAILING)
            tube([(s * 1.38, DECK, e * 2.0), (s * 1.38, 2.4, e * 2.0), (s * 1.38, 2.4, e * 1.5), (s * 1.38, DECK, e * 1.5)], 0.028, RAILING)
        tube([(-0.5, 2.1, e * 5.34), (0, 1.98, e * 5.34), (0.5, 2.1, e * 5.34)], 0.018, STEEL)        # くさり


def hood(e):
    z0, z1 = e * 1.42, e * 5.0
    zm, ln = (z0 + z1) / 2, abs(z1 - z0)
    ring = lambda w, h: [(-w, DECK), (w, DECK), (w, h - 0.14), (w - 0.06, h - 0.05), (w - 0.18, h), (-w + 0.18, h), (-w + 0.06, h - 0.05), (-w, h - 0.14)]
    loft([[(x, y, z) for x, y in ring(HW, 2.86)] for z in (z0, z1)], C, bevel=0.03)
    box((0, 2.88, zm - e * 0.1), (1.25, 0.08, ln - 0.5), C, bevel=0.025)                              # 天井の点検ぶた
    for i in range(3):
        box((0, 2.925, e * (2.5 + i * 0.75)), (1.05, 0.025, 0.5), C, bevel=0.008)
    for s in (1, -1):
        box((s * 0.975, 2.17, e * 4.4), (0.03, 1.06, 0.92), DARK, False)                              # 放熱の鎧戸
        for i in range(12):
            box((s * 0.99, 2.17, e * (4.01 + i * 0.071)), (0.03, 1.0, 0.024), STEEL, False, bevel=0, far=False)
        for z, w in ((1.85, 0.6), (2.52, 0.6), (3.19, 0.6), (3.72, 0.34)):                             # 点検の扉
            box((s * 0.975, 2.0, e * z), (0.022, 1.0, w - 0.04), C, bevel=0.008)
            box((s * 0.995, 2.05, e * (z + w * 0.28)), (0.028, 0.14, 0.035), STEEL, False, far=False)
            for y in (1.72, 2.34):
                box((s * 0.99, y, e * (z - w * 0.42)), (0.02, 0.09, 0.05), DARK, False, far=False)
        for i in range(4):                                                                             # 上の小さな通風口
            box((s * 0.975, 2.62, e * (1.9 + i * 0.52)), (0.024, 0.13, 0.4), BLACK, False)
            box((s * 0.99, 2.70, e * (1.9 + i * 0.52)), (0.04, 0.025, 0.44), C, far=False)
        tube([(s * 1.02, 2.76, e * 1.6), (s * 1.02, 2.76, e * 4.85)], 0.02, RAILING)
        # 前照灯（丸形2つ）
        cyl((s * 0.62, 2.68, e * 4.96), (s * 0.62, 2.68, e * 5.08), 0.17, STEEL, False, seg=20, bevel=0.012)
        cyl((s * 0.62, 2.68, e * 5.08), (s * 0.62, 2.68, e * 5.095), 0.125, LAMP, False, seg=20)
    box((0, 2.44, e * 5.01), (0.8, 0.18, 0.025), STEEL, False)                                        # 番号の板
    for x in (-0.48, 0.48):                                                                            # 端の扉
        box((x, 1.93, e * 5.008), (0.88, 0.86, 0.022), C, bevel=0.008)
        box((x * 0.25, 1.95, e * 5.03), (0.035, 0.16, 0.026), STEEL, False, far=False)
    cyl((e * 0.52, 2.86, e * 1.75), (e * 0.52, 3.42, e * 1.75), 0.2, C, seg=18, bevel=0.02)           # 排気管
    cyl((e * 0.52, 3.42, e * 1.75), (e * 0.52, 3.47, e * 1.75), 0.15, BLACK, False, seg=18)
    box((-e * 0.6, 2.9, e * 1.9), (0.45, 0.2, 0.7), C, bevel=0.07)
    if e > 0:
        cyl((-0.35, 2.92, 4.6), (-0.35, 3.06, 4.6), 0.03, STEEL, False, seg=8)                         # 汽笛
        cyl((-0.35, 3.08, 4.52), (-0.35, 3.08, 4.74), 0.05, STEEL, False, r1=0.09, seg=12)
    for s in (1, -1):
        box((s * 1.18, DECK + 0.24, e * 1.72), (0.42, 0.46, 0.56), C, bevel=0.03)                      # 運転室の脇の箱


def cab():
    # 壁は上で少し内へ。屋根は丸み
    plan = lambda w, l: [(-w, -l), (w, -l), (w, l), (-w, l)]
    plan_prism(plan(1.34, 1.42), DECK, 2.52, C, bevel=0.035)
    plan_prism(plan(1.34, 1.42), 2.52, 3.34, C, top=plan(1.27, 1.4), bevel=0.035)
    loft([[(x, y, z) for x, y in ((-1.36, 3.32), (1.36, 3.32), (1.3, 3.43), (0.95, 3.54), (0.35, 3.6), (-0.35, 3.6), (-0.95, 3.54), (-1.3, 3.43))] for z in (-1.5, 1.5)], C, bevel=0.025)
    box((0, 3.62, 0.3), (0.5, 0.08, 0.6), C, bevel=0.03)                                               # 通風器
    for e in (1, -1):
        for s in (1, -1):                                                                              # 正面の窓（ボンネットの脇）
            box((s * 0.76, 2.94, e * 1.415), (0.66, 0.56, 0.02), STEEL, False)
            box((s * 0.76, 2.94, e * 1.43), (0.58, 0.48, 0.012), GLASS, False, bevel=0)
            box((s * 0.76, 3.21, e * 1.47), (0.74, 0.04, 0.12), C, far=False)                            # ひさし
        cyl((0.86 * e, 3.0, e * 1.44), (0.86 * e, 3.0, e * 1.455), 0.13, STEEL, False, seg=18)            # 回転窓
        cyl((0.86 * e, 3.0, e * 1.455), (0.86 * e, 3.0, e * 1.46), 0.1, GLASS, False, seg=18)
    for s in (1, -1):
        for z, w in ((-0.86, 0.6), (0.22, 0.52), (0.84, 0.52)):                                          # 横の窓
            box((s * 1.305, 2.95, z), (0.02, 0.56, w), STEEL, False, rot=(0, 0, s * 0.085))
            box((s * 1.318, 2.95, z), (0.012, 0.48, w - 0.09), GLASS, False, rot=(0, 0, s * 0.085), bevel=0)
        box((s * 1.345, 2.0, -0.86), (0.02, 1.06, 0.66), C, bevel=0.008)                                 # 扉
        box((s * 1.36, 2.1, -0.6), (0.03, 0.14, 0.035), STEEL, False, far=False)
        for z in (-1.26, -0.46):
            tube([(s * 1.4, DECK + 0.1, z), (s * 1.4, 2.55, z)], 0.022, RAILING)
        box((s * 1.35, 2.2, 0.55), (0.02, 0.18, 0.75), STEEL, False)                                      # 番号の板
        bolts([(s * 1.34, y, z) for y in (1.62, 2.44) for z in (-0.3, 0.1, 0.5, 0.9, 1.25)], 0.018, C, (s, 0, 0))


# ------------------------------------------------------------ 後付けの装甲
def plate(c, s, rot=(0, 0, 0), color=C, n=2):
    """ボルトで留めた板。薄いほうの軸を向いた面の四隅と間にボルト"""
    from mathutils import Euler, Vector
    box(c, s, color, rot=rot, bevel=0.022)
    thin = min(range(3), key=lambda i: s[i]); a, b = [i for i in range(3) if i != thin]
    R = Euler(rot, "XYZ").to_matrix()
    out = 1 if c[thin] >= 0 else -1
    axis = Vector((0, 0, 0)); axis[thin] = out; axis = R @ axis
    pts = []
    for i in range(n + 1):
        for j in (-1, 1):
            p = Vector((0, 0, 0)); p[thin] = out * s[thin] / 2; p[a] = (i / n - 0.5) * (s[a] - 0.12); p[b] = j * (s[b] / 2 - 0.06)
            pts.append(tuple(Vector(c) + R @ p))
    bolts(pts, 0.028, STEEL, tuple(axis), 0.03)


def armor():
    for e in (1, -1):
        for s in (1, -1):
            # ボンネットの横: 大きさと傾きをそろえきらない板を3枚ずつ
            plate((s * 1.065, 2.05, e * 2.0), (0.08, 1.06, 0.9), (0, 0, s * 0.03))
            plate((s * 1.075, 2.12, e * 3.02), (0.09, 1.22, 1.04), (0, 0, s * 0.015), n=3)
            plate((s * 1.07, 2.02, e * 4.4), (0.08, 0.98, 1.02), (e * 0.015, 0, 0))                    # 鎧戸をふさぐ板（上は空気の通り道）
            for z in (4.06, 4.74):
                box((s * 1.03, 2.6, e * z), (0.1, 0.1, 0.08), DARK, False)                              # 板の吊り金具
            plate((s * 0.9, 2.86, e * 3.6), (0.07, 0.4, 2.3), (0, 0, s * 0.62), n=4)                   # 肩の斜めの板
            # 台車の覆い（車輪の下半分は見せる）
            plate((s * 1.4, 1.02, e * 2.6), (0.07, 0.62, 1.16), (0, 0, -s * 0.08))
            plate((s * 1.42, 1.0, e * 3.86), (0.07, 0.6, 1.18), (0, 0, -s * 0.09))
            for z in (2.6, 3.86):
                box((s * 1.3, 1.34, e * z), (0.22, 0.07, 0.14), DARK, False)
        # 端: 前照灯の下の板と、くさび形の排障板
        plate((0, 2.0, e * 5.09), (1.86, 0.9, 0.08), (e * 0.06, 0, 0), n=3)
        for s in (1, -1):
            plate((s * 0.72, 0.86, e * 5.5), (1.4, 0.74, 0.07), (-e * 0.22, e * s * 0.16, 0), n=3)
        box((0, 2.71, e * 5.06), (1.7, 0.07, 0.2), C, bevel=0.02)                                        # 前照灯の上のひさし板
    # 運転室: 窓をのぞき穴だけ残してふさぐ
    for e in (1, -1):
        for s in (1, -1):
            plate((s * 0.78, 3.07, e * 1.5), (0.8, 0.24, 0.07), (-e * 0.12, 0, 0))
            plate((s * 0.78, 2.72, e * 1.49), (0.8, 0.3, 0.07))
            plate((s * 1.16, 3.5, e * 0.75), (0.6, 0.07, 1.3), (0, 0, -s * 0.3))                         # 屋根の縁の板
    for s in (1, -1):
        for z, w in ((-0.86, 0.72), (0.22, 0.6), (0.86, 0.6)):
            plate((s * 1.4, 3.1, z), (0.07, 0.2, w), (0, 0, s * 0.14))
            plate((s * 1.41, 2.72, z), (0.07, 0.3, w), (0, 0, s * 0.06))
        plate((s * 1.43, 2.04, 0.5), (0.08, 0.92, 1.66), n=4)
        for i in range(5):                                                                              # 予備の履帯板
            box((s * 1.49, 2.06, 0.02 + i * 0.24), (0.06, 0.5, 0.2), TRACK, False, bevel=0.012)
            box((s * 1.53, 2.06, 0.02 + i * 0.24), (0.03, 0.08, 0.16), STEEL, False, far=False)
    for e in (1, -1):                                                                                   # 屋根の土のう
        for i in range(4):
            box((-0.62 + i * 0.41, 3.68, e * 1.18), (0.4, 0.18, 0.3), 0x8a7c58, False, rot=(0, (i % 2 - 0.5) * 0.18, (i % 3 - 1) * 0.06), bevel=0.075)


def build():
    node("hull")
    bogie(1); bogie(-1)
    underframe()
    ends()
    hood(1); hood(-1)
    cab()
    if not os.environ.get("NO_ARMOR"):
        armor()

    node("turret")
    cyl((0, 0, 0), (0, 0.05, 0), 0.2, C, seg=10)
    node("gun")
    box((0, 0, 0), (0.1, 0.05, 0.1), C)
    node("barrel")
    cyl((0, 0, 0), (0, 0, 0.5), 0.02, DARK, False, seg=6)
