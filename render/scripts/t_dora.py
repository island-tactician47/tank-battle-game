# 80cm列車砲ドーラ（敵専用）。写真（../refs/dora*.jpg）を参考にした形
#  公開資料の概数: 全長 約47m、幅 約7m、高さ 約11.6m、砲身 約30m。左右2本の車体を台車に載せ、その間の高い砲耳で砲身を上下させる
#  遠くにいるので普通の切り替えでは細部が出ない。遠景の書き出しでも細部を作る（下の build の先頭と末尾）
#  寸法は実物の数字で書き、最後に SCALE 倍する（ゲームで迫力を出すため。位置は mm の整数で持つので、32m を超える座標は作れない）
import bpy
from mathutils import Matrix
import tanklib
from tanklib import *
from tanklib import node
import math

FAR_ONLY = True
SCALE = 1.35
C, DARK, DECK, WEAK = 0x4d4f48, 0x30322d, 0x3f413a, 0x6d5a45      # WEAK は砲の基部（弱い所）の色
TY, TU = 7.4, 3.9                                                 # 砲耳の高さ、中央の構造の下端
ORIGINS = {"hull": (0, 0, 0), "turret": (0, TU * SCALE, 0), "gun": (0, TY * SCALE, 0), "barrel": (0, TY * SCALE, 0)}
META = {"deck": TU * SCALE, "th": 6.5, "tz": 0, "gunY": (TY - TU) * SCALE, "gunZ": 0, "muzzle": 24.0 * SCALE,
        "box": [[-4.2, 0, -11.8], [4.2, 6.5, 11.8]]}           # 当たり箱は車体の幅の中（手すりやはしごは含めない）


def rail(a, b, r=0.035):
    cyl(a, b, r, DARK, True, seg=5)


def railing(x0, z0, x1, z1, y, h=1.0, step=1.3):
    """手すり（支柱と2本の横棒）"""
    n = max(1, int(math.hypot(x1 - x0, z1 - z0) / step))
    for i in range(n + 1):
        x, z = x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n
        rail((x, y, z), (x, y + h, z))
    for k in (0.55, 1.0):
        rail((x0, y + h * k, z0), (x1, y + h * k, z1))


def ladder(x, z, y0, y1, dz=0.0):
    for s in (-0.28, 0.28):
        rail((x + s, y0, z), (x + s, y1, z + dz), 0.05)
    n = int((y1 - y0) / 0.34)
    for i in range(1, n):
        t = i / n
        rail((x - 0.28, y0 + (y1 - y0) * t, z + dz * t), (x + 0.28, y0 + (y1 - y0) * t, z + dz * t), 0.028)


def rivets(x, y, z0, z1, n, s):
    for i in range(n):
        cyl((x, y, z0 + (z1 - z0) * i / (n - 1)), (x + s * 0.05, y, z0 + (z1 - z0) * i / (n - 1)), 0.07, C, seg=8)


def bogie(x, z0):
    """5軸の台車"""
    for k in range(5):
        z = z0 + (k - 2) * 1.42
        for s in (1, -1):
            cyl((x + s * 0.62, 0.6, z), (x + s * 0.8, 0.6, z), 0.54, BLACK, False, seg=18)
            cyl((x + s * 0.8, 0.6, z), (x + s * 0.87, 0.6, z), 0.2, STEEL, False, seg=10)
            box((x + s * 0.93, 0.66, z), (0.12, 0.34, 0.42), DARK, True)            # 軸箱
        cyl((x - 0.8, 0.6, z), (x + 0.8, 0.6, z), 0.1, STEEL, False, seg=8)
    for s in (1, -1):
        box((x + s * 0.92, 1.08, z0), (0.14, 0.34, 7.6), DARK, True, bevel=0.04)    # 台車の側枠
        for k in range(4):
            for j in range(3):                                                       # 板ばね
                box((x + s * 1.02, 0.86 + j * 0.07, z0 + (k - 1.5) * 1.42), (0.06, 0.05, 0.9 - j * 0.18), STEEL, False)
    box((x, 1.3, z0), (1.85, 0.3, 7.8), DECK, True, bevel=0.06)


def build():
    keep = tanklib.FAR
    tanklib.FAR = False                              # 遠景の書き出しでも細部を作る
    node("hull")
    for x in (-2.35, 2.35):
        s = math.copysign(1, x)
        for z in (-16.6, -8.0, 8.0, 16.6):
            bogie(x, z)
        # 長い車体: 低い端 → 段 → 高い中央
        side_prism([(-23.0, 1.5), (-23.0, 2.1), (-20.6, 2.1), (-20.6, 2.9), (-17.5, 2.9), (-15.0, 3.9), (15.0, 3.9), (17.5, 2.9), (20.6, 2.9), (20.6, 2.1), (23.0, 2.1), (23.0, 1.5)],
                   x - 1.12, x + 1.12, C, bevel=0.1)
        for z in [i * 1.5 for i in range(-10, 11)]:                                   # 縦の骨と鋲
            box((x + s * 1.16, 2.7, z), (0.09, 2.1, 0.22), DARK, True, bevel=0.02)
        for y in (1.75, 3.72):
            box((x + s * 1.17, y, 0), (0.11, 0.2, 31.0), DARK, True, bevel=0.02)
            rivets(x + s * 1.22, y, -15.0, 15.0, 41, s)
        for z0, z1 in ((-23.0, -20.6), (20.6, 23.0)):                                 # 端の足場と手すり
            railing(x - 1.1, z0, x - 1.1, z1, 2.1)
            railing(x + 1.1, z0, x + 1.1, z1, 2.1)
        for z in (-23.0, 23.0):
            d = math.copysign(1, z)
            box((x, 1.75, z + d * 0.08), (2.3, 0.55, 0.2), DARK, True, bevel=0.04)     # 端梁
            for bx in (-0.75, 0.75):                                                   # 緩衝器
                cyl((x + bx, 1.7, z + d * 0.15), (x + bx, 1.7, z + d * 0.55), 0.13, STEEL, False, seg=10)
                cyl((x + bx, 1.7, z + d * 0.55), (x + bx, 1.7, z + d * 0.68), 0.3, STEEL, False, seg=14)
            cyl((x, 1.45, z + d * 0.1), (x, 1.45, z + d * 0.5), 0.09, BLACK, False, seg=8)
        for z in (-18.8, 18.8):                                                        # 端の機器箱
            box((x, 3.35, z), (1.7, 0.85, 1.5), C, True, bevel=0.08)
            box((x, 3.83, z), (1.5, 0.1, 1.3), DARK, True)
            box((x + s * 0.3, 3.4, z + math.copysign(0.77, z)), (0.7, 0.55, 0.05), DECK, True)
        ladder(x + s * 1.3, 12.5, 0.5, 3.9)
        ladder(x + s * 1.3, -12.5, 0.5, 3.9)
        cyl((x + s * 1.2, 2.25, -14), (x + s * 1.2, 2.25, 14), 0.08, STEEL, False, seg=8)  # 側面の配管
    for z in (-21.6, -12.5, 12.5, 21.6):                                               # 左右をつなぐ梁
        box((0, 2.3, z), (2.5, 0.8, 1.3), C, True, bevel=0.08)
        rail((-1.2, 1.9, z + 0.66), (1.2, 2.7, z + 0.66), 0.08)
        rail((-1.2, 2.7, z + 0.66), (1.2, 1.9, z + 0.66), 0.08)
    # 後ろの装填の足場と、待っている砲弾
    box((0, 4.02, -13.0), (7.0, 0.22, 8.0), DECK, True)
    for x in (-3.45, 3.45):
        railing(x, -17.0, x, -9.0, 4.12)
    railing(-3.45, -17.0, 3.45, -17.0, 4.12)
    for x in (-0.9, 0.9):
        cyl((x, 4.2, -14.5), (x, 4.95, -14.5), 0.4, STEEL, False, seg=20)
        cyl((x, 4.95, -14.5), (x, 5.75, -14.5), 0.4, STEEL, False, r1=0.04, seg=20)
    # 2本の揚弾塔（写真でいちばん目立つ形）
    for x in (-2.55, 2.55):
        for dx in (-0.55, 0.55):
            for dz in (-0.55, 0.55):
                box((x + dx, 7.3, -18.0 + dz), (0.17, 6.8, 0.17), DARK, True)
        for i, y in enumerate((4.0, 5.55, 7.1, 8.65)):
            a, b = (0.55, -0.55) if i % 2 else (-0.55, 0.55)
            for dz in (-0.55, 0.55):
                rail((x + a, y, -18.0 + dz), (x + b, y + 1.5, -18.0 + dz), 0.06)
                rail((x - 0.55, y + 1.5, -18.0 + dz), (x + 0.55, y + 1.5, -18.0 + dz), 0.06)
            for dx in (-0.55, 0.55):
                rail((x + dx, y, -18.0 + a), (x + dx, y + 1.5, -18.0 + b), 0.06)
        box((x, 10.75, -18.0), (1.8, 0.18, 2.0), DECK, True)
        railing(x - 0.9, -19.0, x + 0.9, -19.0, 10.85, 0.75, 0.6)
        box((x, 11.2, -17.7), (1.2, 0.7, 0.8), C, True, bevel=0.08)
        cyl((x, 11.0, -17.3), (x, 11.0, -16.2), 0.09, STEEL, False, seg=8)
        rail((x, 11.0, -16.3), (x, 5.8, -16.3), 0.025)                                 # 吊り索
        ladder(x, -18.65, 4.1, 10.7)

    # ---- 中央の構造（当たり判定の上の箱になる）。原点は (0, TU, 0)
    node("turret")

    def up(y):
        return y - TU

    for x in (-2.35, 2.35):
        s = math.copysign(1, x)
        side_prism([(-9.0, up(3.9)), (-5.2, up(6.4)), (-2.6, up(8.6)), (2.6, up(8.6)), (5.2, up(6.4)), (9.0, up(3.9))], x - 0.5, x + 0.5, C, bevel=0.1)
        for z in (-6.2, -3.6, 3.6, 6.2):                                               # 縁の太い骨
            top = 8.6 if abs(z) < 2.6 else 8.6 - (abs(z) - 2.6) * 0.82
            box((x + s * 0.55, up((3.9 + top) / 2), z), (0.14, top - 3.9, 0.34), DARK, True, bevel=0.03)
        for z, y, r in ((-4.9, 4.9, 0.55), (0, 5.4, 0.85), (4.9, 4.9, 0.55)):          # 肉抜き穴の縁
            cyl((x + s * 0.5, up(y), z), (x + s * 0.62, up(y), z), r, DARK, seg=24)
            cyl((x + s * 0.62, up(y), z), (x + s * 0.64, up(y), z), r * 0.72, BLACK, False, seg=24)
        cyl((x - 0.7, up(TY), 0), (x + 0.7, up(TY), 0), 0.95, DARK, seg=28, bevel=0.05)      # 砲耳
        cyl((x + s * 0.7, up(TY), 0), (x + s * 0.85, up(TY), 0), 0.5, STEEL, False, seg=20)
        for i in range(10):
            a = 2 * math.pi * i / 10
            cyl((x + s * 0.7, up(TY + math.sin(a) * 0.72), math.cos(a) * 0.72), (x + s * 0.78, up(TY + math.sin(a) * 0.72), math.cos(a) * 0.72), 0.08, C, seg=8)
        rivets(x + s * 0.52, up(4.2), -8.0, 8.0, 27, s)
        # 3段の作業床と手すり、はしご
        for y, half in ((5.3, 6.4), (7.2, 3.9), (8.75, 2.5)):
            box((x + s * 0.85, up(y), 0), (0.75, 0.1, half * 2), DECK, True)
            railing(x + s * 1.2, -half, x + s * 1.2, half, up(y + 0.05), 0.95, 1.1)
            for z in (-half + 0.3, -half / 2, half / 2, half - 0.3):
                rail((x + s * 0.5, up(y - 0.55), z), (x + s * 1.15, up(y - 0.05), z), 0.05)
        ladder(x + s * 1.1, 6.9, up(3.9), up(5.35), -0.4)
        ladder(x + s * 1.1, -4.4, up(5.3), up(7.25))
        ladder(x + s * 1.1, 2.9, up(7.2), up(8.8))
        box((x, up(9.05), -1.7), (0.9, 0.55, 1.1), C, True, bevel=0.1)                 # 照準手の箱
        box((x, up(9.05), 1.5), (0.7, 0.4, 0.8), DARK, True, bevel=0.08)
        cyl((x, up(8.6), 0.2), (x, up(9.9), 0.2), 0.07, STEEL, False, seg=8)
        cyl((x + s * 0.55, up(4.3), -7.5), (x + s * 0.55, up(8.3), -2.2), 0.09, STEEL, False, seg=8)   # 斜めの配管
    for z, y in ((-6.0, 4.5), (-2.8, 5.4), (2.8, 5.4)):                                # 左右をつなぐ梁と筋交い
        box((0, up(y), z), (3.7, 0.45, 0.5), C, True, bevel=0.06)
        rail((-1.8, up(3.9), z), (1.8, up(y), z), 0.09)
        rail((1.8, up(3.9), z), (-1.8, up(y), z), 0.09)
    # 砲の基部（正面に見える弱い所）: 色の違う厚い箱に、鋲と点検扉
    box((0, up(5.15), 7.2), (3.5, 2.4, 1.6), WEAK, True, bevel=0.14)
    box((0, up(6.55), 6.9), (2.8, 0.45, 1.4), WEAK, True, bevel=0.1)
    for x in (-1.5, -0.9, -0.3, 0.3, 0.9, 1.5):
        for y in (4.15, 6.15):
            cyl((x, up(y), 8.0), (x, up(y), 8.09), 0.09, STEEL, False, seg=8)
    for x in (-0.85, 0.85):
        box((x, up(5.15), 8.02), (1.15, 1.35, 0.06), DARK, True, bevel=0.02)
        cyl((x, up(5.15), 8.05), (x, up(5.15), 8.13), 0.22, STEEL, False, seg=14)

    node("gun")                                     # 揺架（砲身を抱える）、駐退機、尾栓
    box((0, -0.3, 0.3), (2.9, 1.8, 7.2), C, bevel=0.3)
    for z in (-2.6, -0.4, 1.8, 3.6):
        box((0, -0.3, z), (3.05, 2.0, 0.24), DARK, bevel=0.06)
    for x in (-0.95, 0.95):
        cyl((x, 1.05, -3.8), (x, 1.05, 3.0), 0.36, DARK, seg=20, bevel=0.03)
        cyl((x, 1.05, 3.0), (x, 1.05, 6.4), 0.2, STEEL, False, seg=14)
        cyl((x, 1.05, 6.4), (x, 1.05, 6.8), 0.3, C, seg=16)
    box((0, 0.05, -4.9), (2.5, 2.4, 2.9), DARK, bevel=0.28)                             # 尾栓
    cyl((0, 0.05, -6.55), (0, 0.05, -6.3), 0.85, STEEL, False, seg=28)
    cyl((0, 0.05, -6.75), (0, 0.05, -6.55), 0.35, BLACK, False, seg=20)
    for x in (-1.3, 1.3):
        box((x, 0.6, -4.9), (0.18, 0.5, 2.0), C, bevel=0.05)
    railing(-1.45, -3.4, 1.45, -3.4, 0.62, 0.7, 0.7)

    node("barrel")
    seg = 32
    cyl((0, 0, -3.6), (0, 0, 3.2), 1.18, C, r1=1.12, seg=seg, bevel=0.05)
    cyl((0, 0, 3.2), (0, 0, 8.6), 1.02, C, r1=0.95, seg=seg)
    cyl((0, 0, 8.6), (0, 0, 15.0), 0.84, C, r1=0.76, seg=seg)
    cyl((0, 0, 15.0), (0, 0, 23.3), 0.69, C, r1=0.6, seg=seg)
    for z, r in ((3.2, 1.2), (8.6, 1.08), (15.0, 0.9), (19.2, 0.72)):                    # 継ぎ目の帯
        cyl((0, 0, z - 0.18), (0, 0, z + 0.18), r, DARK, seg=seg, bevel=0.03)
    cyl((0, 0, 23.3), (0, 0, 24.0), 0.7, DARK, seg=seg, bevel=0.04)
    cyl((0, 0, 23.9), (0, 0, 24.02), 0.44, BLACK, False, seg=seg)                        # 80cm の口

    for objs in tanklib.OBJS.values():
        for o in objs:
            o.data.transform(Matrix.Scale(SCALE, 4))
    tanklib.FAR = keep                               # 遠景の書き出しでは面を細かく割らない（容量を抑える）
