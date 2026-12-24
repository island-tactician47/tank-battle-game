# ロケット砲車3両（敵専用）。写真（../refs/spg_bm13*, spg_bm21*, spg_m270*.jpg）を見て組んだ形
#  turret=旋回する台、gun=俯仰する架台、barrel=レール・発射筒。座標はゲームと同じ +x=左, +y=上, +z=前
from tanklib import *
from tanklib import node
from spg import gear
import math
import tanklib as L

GLASS, DARK_STEEL = 0x2a343a, 0x33332c


def _meta(deck, tz, gunY, gunZ, muzzle):
    O = {"hull": (0, 0, 0), "turret": (0, deck, tz), "gun": (0, deck + gunY, tz + gunZ), "barrel": (0, deck + gunY, tz + gunZ)}
    return O, {"deck": deck, "th": gunY, "tz": tz, "gunY": gunY, "gunZ": gunZ, "muzzle": muzzle}


def wheel(C, x, z, r, w, s):
    lathe_x((x, r, z), [(r * 0.6, -w * s), (r * 0.9, -w * 1.02 * s), (r, -w * 0.75 * s), (r, w * 0.75 * s), (r * 0.9, w * 1.02 * s), (r * 0.6, w * s)], RUBBER, False, 26)
    lathe_x((x, r, z), [(r * 0.6, w * 0.9 * s), (r * 0.54, w * 1.05 * s), (r * 0.45, w * 0.7 * s), (r * 0.24, w * 0.6 * s), (r * 0.18, w * 1.2 * s), (r * 0.08, w * 1.35 * s)], C, True, 20)
    # タイヤの溝。履帯の板と同じ仕組み（TREAD）で周の向きに1山ずつずらすと、回って見える（遠景には付けない）
    if not L.FAR:
        n = 16
        L.TRACKINFO.update(pitch=round(2 * math.pi * r / n, 4), mid=round(r, 3))
        for i in range(n):
            q = 2 * math.pi * i / n
            L.TREAD = L._toward(math.sin(q), -math.cos(q))
            box((x, r + math.sin(q) * r * 1.01, z + math.cos(q) * r * 1.01), (w * 1.7, 0.05, 2 * math.pi * r / n * 0.45), 0x4a4a42, False, (-q + math.pi / 2, 0, 0), bevel=0, far=False)
        L.TREAD = 0
    bolts([(x + s * w * 0.66, r + math.sin(a) * r * 0.37, z + math.cos(a) * r * 0.37) for a in (i * math.pi / 3 for i in range(6))], 0.028, C, (s, 0, 0))


def mudguard(C, s, z, wr, x0, x1):
    side_prism([(z - wr - 0.12, wr * 1.5), (z - wr * 0.6, wr * 2 + 0.14), (z + wr * 0.6, wr * 2 + 0.14), (z + wr + 0.12, wr * 1.5), (z + wr * 0.6, wr * 2 + 0.06), (z - wr * 0.6, wr * 2 + 0.06)], s * x0, s * x1, C)


def turntable(C, y_to_gun, half=0.45):
    cyl((0, -0.06, 0), (0, 0.12, 0), 0.55, C, seg=20, bevel=0.02)
    for s in (1, -1):
        side_prism([(-0.45, 0.1), (0.45, 0.1), (0.12, y_to_gun + 0.06), (-0.14, y_to_gun + 0.06)], s * half, s * (half + 0.1), C)


def bm13():
    """ZIS-6 トラック: 細い長いボンネット、丸く張り出した泥よけ、箱形の運転台、後ろの2軸、その上に8本の I 形レール"""
    C = 0x4d5432
    O, M = _meta(1.35, -1.6, 1.15, 0.0, 3.9)

    def build():
        node("hull")
        for s in (1, -1):
            box((s * 0.45, 0.82, -0.3), (0.12, 0.2, 5.6), DARK_STEEL, False)          # 車枠
            wheel(C, s * 0.95, 1.95, 0.46, 0.1, s)
            for z in (-1.15, -2.2):
                wheel(C, s * 0.92, z, 0.46, 0.17, s)
            # 前の丸い泥よけと踏み板
            side_prism([(2.75, 0.62), (2.5, 1.02), (2.05, 1.15), (1.5, 1.02), (1.15, 0.55), (0.0, 0.52), (0.0, 0.6), (1.2, 0.64), (1.55, 0.95), (2.05, 1.06), (2.45, 0.94), (2.66, 0.62)], s * 0.72, s * 1.12, C, bevel=0.02)
            side_prism([(-0.55, 0.9), (-0.75, 1.08), (-2.6, 1.08), (-2.8, 0.9), (-2.6, 1.0), (-0.75, 1.0)], s * 0.72, s * 1.12, C)
            lamp(s * 0.62, 1.38, 2.55, 0.13)
        side_prism([(2.55, 0.9), (2.55, 1.5), (1.15, 1.68), (1.15, 0.9)], -0.48, 0.48, C, bevel=0.06)        # ボンネット
        box((0, 1.2, 2.57), (0.66, 0.6, 0.06), STEEL, False, bevel=0.03)                                     # ラジエーター
        for i in range(7):
            box((-0.27 + i * 0.09, 1.2, 2.605), (0.02, 0.5, 0.012), BLACK, False)
        tube([(-1.0, 0.72, 2.85), (1.0, 0.72, 2.85)], 0.05, DARK_STEEL, True)
        side_prism([(1.15, 0.9), (1.15, 2.2), (0.95, 2.3), (-0.25, 2.3), (-0.32, 0.9)], -0.92, 0.92, C, bevel=0.05)   # 運転台
        for s in (1, -1):
            box((s * 0.4, 1.95, 1.17), (0.66, 0.42, 0.02), GLASS, False)
            box((s * 0.93, 1.93, 0.42), (0.02, 0.45, 0.8), GLASS, False)
            box((s * 0.93, 1.3, 0.4), (0.02, 0.7, 0.95), C, bevel=0.01)
        box((0, 1.04, -1.7), (1.7, 0.16, 2.6), C, bevel=0.03)                                               # 荷台の床
        for s in (1, -1):
            cyl((s * 0.7, 0.9, -2.9), (s * 0.95, 0.12, -3.0), 0.05, DARK_STEEL, False, seg=8)                  # 支え足
            tube([(s * 0.85, 2.36, 1.05), (s * 0.85, 2.36, -0.3)], 0.03, C, True)                              # 運転台のよけ

        node("turret")
        turntable(C, 1.15)
        for s in (1, -1):
            cyl((s * 0.5, 0.1, 0.45), (s * 0.5, 1.1, -0.2), 0.05, C, seg=8)
        node("gun")
        for z in (-0.6, 0.9, 2.4):                                                                       # レールを束ねる枠
            box((0, -0.16, z), (2.0, 0.08, 0.08), C)
            for x in (-0.92, -0.45, 0, 0.45, 0.92):
                box((x, -0.06, z), (0.05, 0.14, 0.05), C)
        for s in (1, -1):
            tube([(s * 0.55, -0.2, -1.1), (s * 0.55, -0.2, 2.9)], 0.04, C, True)
            tube([(s * 0.55, -0.2, -0.6), (s * 0.55, -0.55, 0.4), (s * 0.55, -0.2, 1.7)], 0.03, C, True)
        node("barrel")
        for i in range(8):
            x = -0.91 + i * 0.26
            for y, h, w in ((0.08, 0.025, 0.11), (0.14, 0.1, 0.025), (0.2, 0.025, 0.11)):
                box((x, y, 1.35), (w, h, 5.0), C, bevel=0.004)
            for z in (0.2, 1.5):                                                                          # 装填されたロケット
                if z > 1:
                    continue
                cyl((x, 0.29, -0.9), (x, 0.29, 0.35), 0.062, 0x3c4028, seg=10)
                cyl((x, 0.29, 0.35), (x, 0.29, 0.62), 0.062, 0x3c4028, seg=10, r1=0.012) if False else cyl((x, 0.29, 0.35), (x, 0.29, 0.5), 0.045, STEEL, False, seg=10)
                for dx, dy in ((0.085, 0), (-0.085, 0), (0, 0.085)):
                    box((x + dx * 0.8, 0.29 + dy * 0.8, -0.8), (0.07 if dx else 0.008, 0.008 if dx else 0.07, 0.22), 0x3c4028, bevel=0)
    return O, M, build


def bm21():
    """Ural-375D: 前に長いボンネット、丸屋根の運転台、大きなタイヤの3軸、後ろに40本の発射筒（10列×4段）"""
    C = 0x4b5332
    O, M = _meta(1.6, -1.9, 0.75, 0.0, 2.45)

    def build():
        node("hull")
        for s in (1, -1):
            box((s * 0.5, 1.1, -0.3), (0.14, 0.24, 6.6), DARK_STEEL, False)
            for z in (2.35, -1.05, -2.5):
                wheel(C, s * 1.03, z, 0.62, 0.2, s)
            mudguard(C, s, 2.35, 0.62, 0.72, 1.24)
            side_prism([(-0.3, 1.34), (-0.3, 1.42), (-3.25, 1.42), (-3.25, 1.34)], s * 0.72, s * 1.24, C)
            lamp(s * 0.82, 1.6, 3.2, 0.12)
            cyl((s * 0.92, 1.05, 0.1), (s * 0.92, 1.05, 1.15), 0.28, C, seg=16, bevel=0.02)                  # 燃料タンク
        side_prism([(3.4, 1.25), (3.35, 1.95), (2.0, 2.08), (2.0, 1.25)], -0.62, 0.62, C, bevel=0.14)          # ボンネット
        for i in range(11):                                                                              # 正面の格子
            box((-0.45 + i * 0.09, 1.62, 3.44), (0.035, 0.55, 0.05), BLACK, False)
        box((0, 0.95, 3.55), (2.4, 0.22, 0.16), DARK_STEEL, False, bevel=0.03)
        tube([(-0.9, 1.0, 3.66), (-0.9, 1.75, 3.62), (0.9, 1.75, 3.62), (0.9, 1.0, 3.66)], 0.035, DARK_STEEL, True)
        side_prism([(2.0, 1.25), (2.0, 2.15), (1.75, 2.72), (1.5, 2.86), (0.65, 2.86), (0.5, 2.7), (0.5, 1.25)], -1.15, 1.15, C, bevel=0.1)
        for s in (1, -1):
            box((s * 0.52, 2.42, 1.93), (0.85, 0.5, 0.02), GLASS, False, (-0.4, 0, 0))
            box((s * 1.16, 2.38, 1.2), (0.02, 0.5, 0.85), GLASS, False)
            box((s * 1.16, 1.75, 1.2), (0.02, 0.75, 1.0), C, bevel=0.015)
        cyl((-0.55, 1.2, -0.05), (0.55, 1.2, -0.05), 0.55, RUBBER, False, seg=20, bevel=0.1) if False else None
        box((0, 1.45, -1.9), (1.9, 0.28, 2.6), C, bevel=0.04)                                               # 後ろの台枠

        node("turret")
        turntable(C, 0.75, 0.55)
        box((0.95, 0.35, -0.2), (0.45, 0.55, 0.65), C, bevel=0.05)                                           # 照準手の箱
        node("gun")
        box((0, -0.3, 0.3), (1.2, 0.14, 1.9), C, bevel=0.02)
        for s in (1, -1):
            box((s * 0.66, 0.0, 0.3), (0.06, 0.6, 1.9), C, bevel=0.01)
        node("barrel")
        for i in range(10):
            for j in range(4):
                x, y = -0.585 + i * 0.13, -0.17 + j * 0.13
                cyl((x, y, -0.6), (x, y, 2.4), 0.062, C, seg=10)
                cyl((x, y, 2.4), (x, y, 2.43), 0.05, BLACK, False, seg=10)
        for z in (-0.3, 1.0, 2.1):
            box((0, 0.27, z), (1.36, 0.04, 0.09), C)
    return O, M, build


def m270():
    """M270: 低い履帯の車台、前に角ばった装甲の運転室、後ろに大きな箱形の発射機（6連の容器が2つ）"""
    C = 0x4a5138
    O, M = _meta(1.45, -2.1, 0.75, 0.0, 3.3)
    W, tk = 2.97, 0.53

    def build():
        node("hull")
        gear(C, W, tk, 0.34, [2.3, 1.45, 0.6, -0.45, -1.35, -2.3], (3.05, 0.72, 0.3), (-3.1, 0.66, 0.3), rollers=(1.2, -1.2), wheel="disc")
        side_prism([(3.25, 0.62), (3.45, 1.05), (3.3, 1.35), (-3.35, 1.35), (-3.35, 0.62)], -(W / 2 - tk - 0.02), W / 2 - tk - 0.02, C, bevel=0.03)
        for s in (1, -1):
            box((s * (W / 2 - tk / 2), 1.2, -0.05), (tk + 0.06, 0.07, 6.6), C, bevel=0.01)
            for z in (-2.6, -1.3, 0.0):
                box((s * (W / 2 - 0.03), 1.34, z), (0.05, 0.22, 1.2), C, bevel=0.01)
            lamp(s * 1.05, 1.34, 3.36, 0.09)
        side_prism([(3.42, 1.25), (3.2, 2.55), (2.9, 2.68), (1.45, 2.68), (1.35, 1.25)], -1.4, 1.4, C, bevel=0.05)     # 運転室
        for x in (-0.85, 0.0, 0.85):
            box((x, 2.16, 3.29), (0.72, 0.46, 0.04), GLASS, False, (-0.17, 0, 0))
            for k in range(4):                                                                          # 窓の防弾の鎧戸
                box((x, 1.98 + k * 0.12, 3.345 - k * 0.02), (0.74, 0.02, 0.03), C, bevel=0)
        for s in (1, -1):
            box((s * 1.41, 2.15, 2.4), (0.02, 0.42, 0.7), GLASS, False)
            box((s * 1.41, 1.75, 2.35), (0.02, 0.9, 1.0), C, bevel=0.012)
        hatch(0.6, 2.68, 2.1, 0.32, C)
        box((0, 2.0, 1.3), (2.7, 1.25, 0.08), C, bevel=0.01)

        node("turret")
        cyl((0, -0.1, 0.2), (0, 0.14, 0.2), 1.0, DARK_STEEL, False, seg=24)
        turntable(C, 0.75, 1.0)
        node("gun")
        box((0, -0.34, 1.3), (1.6, 0.14, 3.6), C, bevel=0.02)
        node("barrel")
        for s in (1, -1):
            box((s * 1.27, 0.12, 1.25), (0.1, 0.92, 4.1), C, bevel=0.015)                                      # 外枠
        box((0, 0.6, 1.25), (2.62, 0.08, 4.1), C, bevel=0.015)
        box((0, 0.12, 1.25), (0.07, 0.9, 4.1), C)
        for k in range(5):
            box((0, 0.66, -0.55 + k * 0.9), (2.62, 0.05, 0.12), C, bevel=0.008)
        for i in range(6):                                                                              # 3列×2段を左右に
            x = (-1.03, -0.63, -0.23, 0.23, 0.63, 1.03)[i]
            for y in (-0.08, 0.33):
                cyl((x, y, -0.75), (x, y, 3.3), 0.185, 0x3f4530, seg=14)
                cyl((x, y, 3.3), (x, y, 3.34), 0.14, BLACK, False, seg=14)
    return O, M, build
