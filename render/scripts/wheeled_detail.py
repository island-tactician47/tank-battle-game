# 装輪車の細部の共通部品（wheeled.py が使う）。座標はゲームと同じ +x=左, +y=上, +z=前
#  遠景（tanklib.FAR）では細かい部品を省く
from tanklib import *
from tanklib import node
import tanklib as L
import math

DARK = 0x33332c          # 内側の暗い鉄
TREADC = 0x3b3b35        # タイヤの山
CANVAS = 0x726c50        # 偽装網・帆布
RED, AMBER = 0x6a1e18, 0x8a5a1a


def tire(C, x, z, r, w, s, hub="modern"):
    """作り込んだタイヤ。s=+1 は左（外は +x）。hub: modern（8本のナットと中央のふた）/ ww2（穴あきの皿）/ split（ボルト輪の割りリム）
    溝は rocket.wheel と同じく16山で、履帯と同じ仕組み（TREAD）で回して見せる（板の間隔と高さも同じ）"""
    c = (x, r, z)
    # 胴: 肩が丸く、横がふくらむ
    lathe_x(c, [(r * 0.62, -w * s), (r * 0.74, -w * 1.06 * s), (r * 0.88, -w * 1.04 * s), (r * 0.96, -w * 0.9 * s), (r * 0.99, -w * 0.6 * s),
                (r * 0.99, w * 0.6 * s), (r * 0.96, w * 0.9 * s), (r * 0.88, w * 1.04 * s), (r * 0.74, w * 1.06 * s), (r * 0.62, w * s)], RUBBER, False, 32)
    cyl((x - s * w * 0.85, r, z), (x - s * w * 0.95, r, z), r * 0.63, DARK, False, seg=20)               # 内側をふさぐ
    if not L.FAR:
        n = 16
        L.TRACKINFO.update(pitch=round(2 * math.pi * r / n, 4), mid=round(r, 3))
        ln = 2 * math.pi * r / n
        for i in range(n):
            for k, dx in ((0, -1), (1, 1)):                                                             # 左右の山を半分ずらして矢羽根形に
                q = 2 * math.pi * (i + 0.5 * k) / n
                L.TREAD = L._toward(math.sin(q), -math.cos(q))
                for yaw in ((0.35 * dx),):
                    box((x + dx * w * 0.42, r + math.sin(q) * r * 1.0, z + math.cos(q) * r * 1.0), (w * 0.8, 0.05, ln * 0.4), TREADC, False, (-q + math.pi / 2, yaw, 0), bevel=0.006, far=False)
            q = 2 * math.pi * (i + 0.25) / n
            L.TREAD = L._toward(math.sin(q), -math.cos(q))
            box((x, r + math.sin(q) * r * 1.0, z + math.cos(q) * r * 1.0), (w * 0.2, 0.035, ln * 0.25), TREADC, False, (-q + math.pi / 2, 0, 0), bevel=0, far=False)
        L.TREAD = 0
    o = s
    pre = [(r * 0.02, w * 0.6 * o), (r * 0.63, w * 0.6 * o), (r * 0.63, w * 1.0 * o), (r * 0.6, w * 1.14 * o)]      # 胴のふた（x=w）より外に皿を出す
    if hub == "ww2":
        lathe_x(c, pre + [(r * 0.52, w * 1.14 * o), (r * 0.46, w * 1.08 * o), (r * 0.26, w * 1.1 * o), (r * 0.2, w * 1.25 * o), (r * 0.12, w * 1.35 * o), (r * 0.02, w * 1.35 * o)], C, True, 24)
        if not L.FAR:
            for i in range(6):                                                                       # 皿の穴
                a = 2 * math.pi * (i + 0.5) / 6
                p = (r + math.sin(a) * r * 0.36, z + math.cos(a) * r * 0.36)
                cyl((x + o * w * 1.08, *p), (x + o * w * 1.11, *p), r * 0.06, BLACK, False, seg=8, far=False)
            bolts([(x + o * w * 1.25, r + math.sin(a) * r * 0.16, z + math.cos(a) * r * 0.16) for a in (i * math.pi / 3 for i in range(6))], 0.02, C, (o, 0, 0), 0.03)
    elif hub == "split":
        lathe_x(c, pre + [(r * 0.53, w * 1.14 * o), (r * 0.5, w * 1.07 * o), (r * 0.28, w * 1.07 * o), (r * 0.24, w * 1.24 * o), (r * 0.15, w * 1.34 * o), (r * 0.02, w * 1.36 * o)], C, True, 24)
        bolts([(x + o * w * 1.14, r + math.sin(a) * r * 0.565, z + math.cos(a) * r * 0.565) for a in (i * math.pi / 6 for i in range(12))], 0.022, C, (o, 0, 0), 0.025)
        bolts([(x + o * w * 1.07, r + math.sin(a) * r * 0.36, z + math.cos(a) * r * 0.36) for a in (i * math.pi / 4 for i in range(8))], 0.026, C, (o, 0, 0), 0.04)
    else:
        lathe_x(c, pre + [(r * 0.52, w * 1.14 * o), (r * 0.46, w * 1.06 * o), (r * 0.27, w * 1.06 * o), (r * 0.24, w * 1.18 * o), (r * 0.17, w * 1.28 * o), (r * 0.02, w * 1.28 * o)], C, True, 24)
        bolts([(x + o * w * 1.06, r + math.sin(a) * r * 0.36, z + math.cos(a) * r * 0.36) for a in (i * math.pi / 4 for i in range(8))], 0.026, STEEL, (o, 0, 0), 0.04)
        if not L.FAR:                                                                                  # 空気圧の管（中央のふたから縁へ）
            tube([(x + o * w * 1.28, r + r * 0.12, z), (x + o * w * 1.14, r + r * 0.5, z + r * 0.12)], 0.012, STEEL, False)


def fender(C, s, z, r, x0, x1, a0=0.35, a1=2.8, gap=0.08, t=0.04):
    """車輪にかぶさる曲がった泥よけ（中心 (r, z)、半径 r+gap、角度 a0〜a1。0 が前）"""
    n = 4 if L.FAR else 10
    R = r + gap
    pt = lambda a, rr: (r + math.sin(a) * rr, z + math.cos(a) * rr)
    for i in range(n):
        a, b = a0 + (a1 - a0) * i / n, a0 + (a1 - a0) * (i + 1) / n
        (y0, z0), (y1, z1), (y2, z2), (y3, z3) = pt(a, R), pt(b, R), pt(b, R + t), pt(a, R + t)
        solid([(s * x0, y0, z0), (s * x0, y1, z1), (s * x0, y2, z2), (s * x0, y3, z3)],
              [(s * x1, y0, z0), (s * x1, y1, z1), (s * x1, y2, z2), (s * x1, y3, z3)], C, bevel=0.006)
    if not L.FAR:                                                                                      # 外の縁
        tube([(s * x1, *pt(a0 + (a1 - a0) * i / n, R + t * 0.5)) for i in range(n + 1)], 0.014, C, True)


def door(C, s, x, y, z, w, h, hinge=1, visor=True):
    """側面の扉（外の面 x、中心 (y, z)、幅 w・高さ h）。hinge=+1 は前側に蝶番"""
    box((s * x, y, z), (0.035, h, w), C, bevel=0.01)
    if L.FAR:
        return
    for dy in (-0.3, 0.3):
        cyl((s * (x + 0.03), y + dy * h, z + hinge * w * 0.5 - 0.05), (s * (x + 0.03), y + dy * h + 0.12, z + hinge * w * 0.5 - 0.05), 0.025, C, seg=8, far=False)
    tube([(s * (x + 0.02), y - 0.05, z - hinge * w * 0.38), (s * (x + 0.06), y - 0.05, z - hinge * w * 0.38), (s * (x + 0.06), y + 0.08, z - hinge * w * 0.38), (s * (x + 0.02), y + 0.08, z - hinge * w * 0.38)], 0.01, STEEL)
    if visor:
        vision(C, s, x + 0.02, y + h * 0.28, z, 0.14)


def vision(C, s, x, y, z, w=0.16, yaw=0.0):
    """横向きの覗き窓（装甲のふたと細いガラス）"""
    if L.FAR:
        return
    box((s * (x + 0.025), y, z), (0.05, 0.1, w), C, rot=(0, yaw, 0), bevel=0.008, far=False)
    box((s * (x + 0.052), y - 0.005, z), (0.006, 0.03, w * 0.75), GLASS, False, (0, yaw, 0), bevel=0, far=False)


def visor_front(C, x, y, z, w, slope=0.6):
    """前の傾いた板の上の、跳ね上げ式の覗き窓（下向きの傾き slope）"""
    box((x, y, z), (w, 0.2, 0.05), C, rot=(-slope, 0, 0), bevel=0.012)
    if L.FAR:
        return
    box((x, y - 0.02, z + 0.03), (w * 0.7, 0.025, 0.012), GLASS, False, (-slope, 0, 0), bevel=0, far=False)
    for sx in (-1, 1):
        cyl((x + sx * w * 0.4, y + 0.1, z - 0.06), (x + sx * w * 0.2, y + 0.1, z - 0.06), 0.022, C, seg=8, far=False)


def jerrycan(C, x, y, z, yaw=0.0):
    """燃料の缶（20L）。底が y"""
    box((x, y + 0.23, z), (0.17, 0.46, 0.35), C, rot=(0, yaw, 0), bevel=0.02)
    if L.FAR:
        return
    for k in (-1, 1):                                                                                  # X の打ち出し
        box((x, y + 0.22, z), (0.18, 0.36, 0.025), C, rot=(k * 0.75, yaw, 0), bevel=0, far=False)
    box((x, y + 0.48, z + 0.06), (0.06, 0.04, 0.16), C, rot=(0, yaw, 0), bevel=0.01, far=False)
    cyl((x, y + 0.46, z - 0.12), (x, y + 0.52, z - 0.12), 0.03, STEEL, False, seg=8, far=False)


def rack_cans(C, s, x, y, z0, n, yaw=0.0):
    """側面に並べて縛った燃料の缶と帯（外へ向く面 x）"""
    for i in range(n):
        jerrycan(C, s * x, y, z0 - i * 0.38, yaw)
    if not L.FAR:
        for dy in (0.12, 0.36):
            box((s * (x + 0.09), y + dy, z0 - (n - 1) * 0.19), (0.012, 0.03, n * 0.38), STEEL, False, bevel=0, far=False)


def stowbox(C, x, y, z, sx, sy, sz, yaw=0.0):
    """ふたの付いた収納箱（中心が底）"""
    box((x, y + sy / 2, z), (sx, sy, sz), C, rot=(0, yaw, 0), bevel=0.015)
    if L.FAR:
        return
    box((x, y + sy + 0.012, z), (sx + 0.025, 0.025, sz + 0.025), C, rot=(0, yaw, 0), bevel=0.006, far=False)
    for k in (-0.3, 0.3):
        box((x + k * sx * math.cos(yaw), y + sy - 0.03, z - k * sx * math.sin(yaw) + 0 * sz), (0.04, 0.06, sz + 0.03), STEEL, False, (0, yaw, 0), bevel=0, far=False)


def tow(C, x, y, z, front=1):
    """牽引の鉤（前 front=1 / 後ろ -1）"""
    if L.FAR:
        return
    for sx in (-1, 1):
        box((x + sx * 0.06, y, z + front * 0.06), (0.03, 0.13, 0.14), C, far=False)
    cyl((x - 0.1, y, z + front * 0.1), (x + 0.1, y, z + front * 0.1), 0.025, STEEL, False, seg=8, far=False)
    lathe_x((x, y - 0.02, z + front * 0.2), [(0.03, -0.02), (0.07, -0.02), (0.07, 0.02), (0.03, 0.02)], STEEL, False, 10)


def grab(C, x0, y, z0, x1, z1, h=0.06):
    """手すり（コの字）"""
    if L.FAR:
        return
    tube([(x0, y, z0), (x0, y + h, z0), (x1, y + h, z1), (x1, y, z1)], 0.012, C, True)


def exhaust(C, x, y, z, length, s=1):
    """マフラーと、それを囲う穴あきの覆い（前後向き）"""
    cyl((x, y, z + length / 2), (x, y, z - length / 2), 0.09, DARK, False, seg=12)
    if L.FAR:
        return
    cyl((x, y, z - length / 2), (x, y - 0.04, z - length / 2 - 0.12), 0.04, BLACK, False, seg=8, far=False)
    for k in range(4):
        box((x + s * 0.11, y, z - length / 2 + (k + 0.5) * length / 4), (0.02, 0.24, length / 4 * 0.7), C, bevel=0.005, far=False)


def taillights(x, y, z, s=1):
    """後ろの小さな灯火（赤と橙）と覆い"""
    if L.FAR:
        return
    box((s * x, y, z), (0.16, 0.1, 0.05), DARK, False, far=False)
    box((s * (x - 0.035), y, z - 0.03), (0.06, 0.06, 0.012), RED, False, bevel=0, far=False)
    box((s * (x + 0.035), y, z - 0.03), (0.06, 0.06, 0.012), AMBER, False, bevel=0, far=False)


def camnet(x, y, z, length, r=0.11, axis="x"):
    """丸めた偽装網（帯で縛る）"""
    if axis == "x":
        cyl((x - length / 2, y + r, z), (x + length / 2, y + r, z), r, CANVAS, False, seg=12, smooth=True)
        if not L.FAR:
            for k in (-0.3, 0.3):
                cyl((x + k * length, y + r, z), (x + k * length + 0.04, y + r, z), r * 1.06, DARK, False, seg=12, far=False)
    else:
        cyl((x, y + r, z - length / 2), (x, y + r, z + length / 2), r, CANVAS, False, seg=12, smooth=True)
        if not L.FAR:
            for k in (-0.3, 0.3):
                cyl((x, y + r, z + k * length), (x, y + r, z + k * length + 0.04), r * 1.06, DARK, False, seg=12, far=False)


def periscopes(C, pts, yaw=0.0):
    for x, y, z in pts:
        periscope(x, y, z, C, yaw)


def rivets(C, a, b, n, s=None, r=0.016):
    """a から b までの直線に並ぶ鋲。s は向き（(x,y,z) の軸）"""
    if L.FAR:
        return
    bolts([tuple(a[j] + (b[j] - a[j]) * i / (n - 1) for j in range(3)) for i in range(n)], r, C, s or (0, 1, 0), 0.012)


def tiles(C, s, x, y0, y1, z0, z1, nz, ny=1):
    """増加装甲の板（ボルト留めの板の並び。外の面 x）"""
    dz, dy = (z1 - z0) / nz, (y1 - y0) / ny
    for i in range(nz):
        for j in range(ny):
            zc, yc = z0 + dz * (i + 0.5), y0 + dy * (j + 0.5)
            box((s * x, yc, zc), (0.05, dy - 0.03, dz - 0.03), C, bevel=0.012)
            if not L.FAR:
                bolts([(s * (x + 0.025), yc + ky * dy * 0.36, zc + kz * dz * 0.4) for ky in (-1, 1) for kz in (-1, 1)], 0.02, C, (s, 0, 0), 0.015)


def sight(C, x, y, z, w=0.26, h=0.24, l=0.3):
    """照準器の箱（前に暗いガラス）。底が y"""
    box((x, y + h / 2, z), (w, h, l), C, bevel=0.03)
    if not L.FAR:
        box((x, y + h * 0.55, z + l / 2 + 0.005), (w * 0.72, h * 0.5, 0.012), GLASS, False, bevel=0, far=False)
        box((x, y + h + 0.01, z + l * 0.4), (w * 0.9, 0.02, 0.12), C, bevel=0.005, far=False)


def lifting_eyes(C, pts):
    if L.FAR:
        return
    for x, y, z in pts:
        lathe_x((x, y + 0.05, z), [(0.025, -0.015), (0.055, -0.015), (0.055, 0.015), (0.025, 0.015)], C, True, 10)


def mantlet_bolts(C, z, w, h, y=0.0, n=4):
    """防盾の前面のボルト（gun ノードで、前の面 z）"""
    if L.FAR:
        return
    bolts([(x, y + yy, z) for x in (-w * 0.38, w * 0.38) for yy in [(-h * 0.35) + h * 0.7 * k / (n - 1) for k in range(n)]], 0.02, C, (0, 0, 1), 0.015)


def barrel_bands(C, r, zs, k=1.25):
    """砲身の熱よけの帯（barrel ノード）"""
    if L.FAR:
        return
    for z in zs:
        cyl((0, 0, z - 0.03), (0, 0, z + 0.03), r * k, C, seg=16, far=False)
