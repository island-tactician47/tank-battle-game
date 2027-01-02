# CH-47 チヌーク（軍事基地の駐機した置き物）。寸法は三面図（ウィキメディア・コモンズ）に合わせる: 胴長15.5m・回転翼の直径18.3m・後ろの回転翼の高さ5.7m
#  置き物なので、回転翼も含めて全部を車体の節に入れる。x は左が+、z は前が+
from tanklib import *
from tanklib import node
import math
import _heli as H

OLIVE, LIGHT, DARKG, SEAM, BLACK, GLASS = 0x4c5240, 0x686d5a, 0x2f332a, 0x3a3f31, 0x18191a, 0x26343c
SIMPLE = dict(n=4, wr=0.3, rr=0, tt="square")
ORIGINS, META = H.meta((2.0, 0.0), (2.0, 0.0), 5.7)
L, LG = 15.6, 15.6
# 胴の断面: (z, 半幅, 下, 上, 角, 太い所)
S = [(7.75, 0.35, 1.35, 2.15, 2.2, 0.5), (7.35, 0.85, 0.98, 2.85, 2.6, 0.45), (6.5, 1.18, 0.80, 3.35, 3.2, 0.45), (5.2, 1.26, 0.76, 3.50, 3.8, 0.45),
     (-4.2, 1.26, 0.76, 3.50, 3.8, 0.45), (-5.8, 1.16, 1.05, 3.45, 3.4, 0.5), (-7.0, 0.95, 1.75, 3.30, 3.0, 0.5), (-7.7, 0.55, 2.35, 2.95, 2.6, 0.5)]


def wheel(x, y, z, r, w):
    cyl((x - w / 2, y, z), (x + w / 2, y, z), r, BLACK, False, seg=16)
    cyl((x - w / 2 - 0.01, y, z), (x + w / 2 + 0.01, y, z), r * 0.5, DARKG, False, seg=10)


def ring_pts(z):
    """胴の表面の輪（断面の間は、胴の面と同じく頂点どうしを直線で結ぶ）"""
    rings = [H.ring(*q[:6], n=32) for q in S]
    for k in range(len(S) - 1):
        a, b = S[k][0], S[k + 1][0]
        if b <= z <= a:
            t = (a - z) / (a - b)
            return [tuple(u + (v - u) * t for u, v in zip(p0, p1)) for p0, p1 in zip(rings[k], rings[k + 1])]
    return rings[0] if z > S[0][0] else rings[-1]


def width(z, y):
    """高さ y での胴の半幅（胴の外なら 0）"""
    pts, best = ring_pts(z), 0.0
    for (x0, y0, _), (x1, y1, _) in zip(pts, pts[1:] + pts[:1]):
        if (y0 - y) * (y1 - y) <= 0 and y0 != y1:
            best = max(best, x0 + (x1 - x0) * (y - y0) / (y1 - y0))
    return best


def zsurf(x, y):
    """正面から見て (x, y) の位置の、機首の表面の前後"""
    x, lo, hi = max(x, 0.02), 5.0, S[0][0]                 # 中心の線でも、胴の中かどうかを半幅で見分ける
    if width(hi, y) >= x:
        return hi
    for _ in range(24):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if width(m, y) >= x else (lo, m)
    return lo


def glazing(grid, out):
    """表面の点の格子 grid[行][列] を、out だけ外へ出した窓ガラスにする"""
    for r0, r1 in zip(grid, grid[1:]):
        for c in range(len(r0) - 1):
            quad = [r0[c], r0[c + 1], r1[c + 1], r1[c]]
            solid([tuple(a + b * 0.4 for a, b in zip(q, out)) for q in quad], [tuple(a + b for a, b in zip(q, out)) for q in quad], GLASS, False, 0.001)
    edge = grid[0] + [r[-1] for r in grid[1:]] + grid[-1][::-1][1:] + [r[0] for r in grid[::-1][1:]]
    tube([tuple(a + b * 1.2 for a, b in zip(q, out)) for q in edge], 0.022, DARKG, False, seg=6)


def cockpit():
    """図面の窓割り: 上に大きい3枚、あごに左右1枚ずつ（下が尖る）、横に1枚。枠は細い"""
    def grid(c, n=8):                                       # 4隅 [左下, 右下, 右上, 左上] の間を刻む
        def mix(a, b, t):
            return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
        return [[mix(mix(c[0], c[3], r / n), mix(c[1], c[2], r / n), k / n) for k in range(n + 1)] for r in range(n + 1)]
    def front(c):
        glazing([[(x, y, zsurf(abs(x), y)) for x, y in row] for row in grid(c)], (0, 0, 0.03))
    front([(-0.17, 1.98), (0.17, 1.98), (0.17, 2.90), (-0.17, 2.90)])
    for s in (1, -1):
        front([(s * 0.24, 1.94), (s * 1.06, 1.92), (s * 0.90, 2.78), (s * 0.24, 2.90)])
        front([(s * 0.42, 1.00), (s * 0.66, 1.06), (s * 1.00, 1.78), (s * 0.16, 1.74)])
        glazing([[(s * width(z, y), y, z) for z, y in row] for row in grid([(5.55, 1.90), (6.45, 1.86), (6.20, 2.82), (5.55, 2.82)])], (s * 0.022, 0, 0))


def rotor(y, z, turn):
    cyl((0, y - 0.35, z), (0, y + 0.22, z), 0.3, DARKG, False, seg=16)
    for i in range(3):
        a = i * 2 * math.pi / 3 + turn
        dx, dz, px, pz = math.cos(a), math.sin(a), -math.sin(a), math.cos(a)
        def q(r, off, yy):
            return (dx * r + px * off, yy, z + dz * r + pz * off)
        for r0, r1, y0, y1, col in ((0.4, 4.6, y + 0.05, y - 0.02, DARKG), (4.6, 8.6, y - 0.02, y - 0.25, DARKG), (8.6, 9.14, y - 0.25, y - 0.3, LIGHT)):
            face = [q(r0, -0.38, y0 - 0.03), q(r1, -0.38, y1 - 0.03), q(r1, 0.38, y1 + 0.03), q(r0, 0.38, y0 + 0.03)]
            solid(face, [(x, yy + 0.05, zz) for x, yy, zz in face], col, False, 0.004)


def build():
    node("hull")
    H.body(OLIVE, S, n=32)
    cockpit()
    # 左右の長い張り出し（燃料と脚）
    for s in (1, -1):
        loft([H.ring(z, w, y0, y1, 3.0, dx=s * 1.4) for z, w, y0, y1 in ((4.3, 0.15, 1.0, 1.75), (3.7, 0.48, 0.72, 1.95), (-4.4, 0.5, 0.72, 1.95), (-5.1, 0.12, 1.2, 1.75))], OLIVE, True, True)
        tube([(s * 1.89, 1.35, 3.6), (s * 1.89, 1.35, -4.3)], 0.014, SEAM, False, seg=4)
        for z in (1.2, -2.0):
            tube([(s * 1.9, 0.78, z), (s * 1.9, 1.9, z)], 0.012, SEAM, False, seg=4)
        # 丸窓5つと乗り口
        for z in (3.8, 1.9, -0.1, -2.1, -4.1):
            cyl((s * 1.245, 2.6, z), (s * 1.285, 2.6, z), 0.3, DARKG, False, seg=16)
            cyl((s * 1.25, 2.6, z), (s * 1.295, 2.6, z), 0.24, GLASS, False, seg=16)
        box((s * 1.27, 2.35, 4.55), (0.02, 1.4, 0.04), SEAM, bevel=0.002)
        box((s * 1.27, 2.35, 5.35), (0.02, 1.4, 0.04), SEAM, bevel=0.002)
        # エンジン: 後ろの柱の左右
        loft([H.ring(z, r, 3.35 - r, 3.35 + r, 2.0, dx=s * 1.5) for z, r in ((-3.3, 0.3), (-3.75, 0.47), (-5.2, 0.44), (-5.6, 0.3))], OLIVE, True, True)
        cyl((s * 1.5, 3.35, -3.27), (s * 1.5, 3.35, -3.33), 0.24, BLACK, False, seg=16)
        cyl((s * 1.5, 3.35, -5.55), (s * 1.5, 3.35, -6.0), 0.27, DARKG, False, seg=14)
        box((s * 1.12, 3.3, -4.4), (0.6, 0.18, 0.9), OLIVE, bevel=0.03)
        # 脚: 前は2輪ずつ、後ろは1輪ずつ
        for dx in (-0.15, 0.15):
            wheel(s * 1.5 + dx, 0.33, 1.9, 0.33, 0.2)
        cyl((s * 1.5, 0.8, 1.9), (s * 1.5, 0.35, 1.9), 0.09, LIGHT, False, seg=8)
        cyl((s * 1.45, 0.9, -4.5), (s * 1.45, 0.35, -4.5), 0.09, LIGHT, False, seg=8)
        wheel(s * 1.5, 0.33, -4.5, 0.33, 0.26)
    # 前の柱と、後ろの高い柱
    loft([H.ring(z, w, 3.2, top, 2.6) for z, w, top in ((7.0, 0.3, 3.45), (6.2, 0.5, 4.35), (5.2, 0.48, 4.45), (4.2, 0.25, 3.6))], OLIVE, True, True)
    loft([H.ring(z, w, 3.0, top, 2.6) for z, w, top in ((-3.2, 0.3, 3.55), (-4.6, 0.55, 5.15), (-5.6, 0.62, 5.4), (-6.7, 0.55, 5.2), (-7.55, 0.22, 3.1))], OLIVE, True, True)
    # 背の筋と、後ろの扉の継ぎ目
    box((0, 3.52, 0.6), (0.5, 0.12, 7.4), DARKG, bevel=0.03)
    tube([(-0.95, 1.9, -7.05), (-0.5, 2.7, -7.72), (0.5, 2.7, -7.72), (0.95, 1.9, -7.05), (-0.95, 1.9, -7.05)], 0.018, SEAM, False, seg=4)
    rotor(4.75, 5.6, math.pi / 2)
    rotor(5.7, -5.7, math.pi / 6)
    # 細部: 胴の継ぎ目、回転翼の頭の棒と重り、排気口、後ろの扉、アンテナ、吊り下げの鉤、ワイパー、灯り
    for z in (6.5, 5.2, 2.85, 0.9, -1.1, -3.1, -4.2, -5.8):
        w, y0, y1, p = (1.2, 0.8, 3.36, 3.2) if z > 6 else (1.165, 1.06, 3.46, 3.4) if z < -5 else (1.265, 0.755, 3.505, 3.8)
        pts = H.ring(z, w, y0, y1, p, 0.45, n=32)
        tube(pts + pts[:1], 0.01, SEAM, False, seg=4)
    for y, z, turn in ((4.75, 5.6, math.pi / 2), (5.7, -5.7, math.pi / 6)):
        cyl((0, y + 0.22, z), (0, y + 0.42, z), 0.14, LIGHT, False, seg=10)
        for i in range(3):
            a = i * 2 * math.pi / 3 + turn
            tube([(0, y + 0.16, z), (math.cos(a) * 0.85, y + 0.06, z + math.sin(a) * 0.85)], 0.075, DARKG, False, seg=8)
            cyl((math.cos(a) * 0.55 - 0.08, y + 0.1, z + math.sin(a) * 0.55), (math.cos(a) * 0.55 + 0.08, y + 0.1, z + math.sin(a) * 0.55), 0.11, LIGHT, False, seg=10)
            tube([(math.cos(a + 0.5) * 0.35, y - 0.3, z + math.sin(a + 0.5) * 0.35), (math.cos(a) * 0.65, y + 0.02, z + math.sin(a) * 0.65)], 0.03, LIGHT, False, seg=6)
    for s in (1, -1):
        cyl((s * 1.5, 3.35, -6.0), (s * 1.5, 3.35, -6.03), 0.2, BLACK, False, seg=14)
        cyl((s * 1.5, 3.35, -3.4), (s * 1.5, 3.35, -3.5), 0.5, LIGHT, False, seg=18)
        tube([(s * 1.5, 3.9, -3.9), (s * 1.5, 3.9, -5.0)], 0.012, SEAM, False, seg=4)
        tube([(s * x, y, zsurf(x, y) + 0.035) for x, y in ((0.35, 2.05), (0.55, 2.3), (0.72, 2.55))], 0.016, BLACK, False, seg=6)
        cyl((s * 1.89, 1.5, 2.9), (s * 1.93, 1.5, 2.9), 0.1, 0xb02a22 if s > 0 else 0x2a9a3a, False, seg=10)
        tube([(s * 0.5, 0.76, 7.0), (s * 0.5, 0.55, 7.15), (s * 0.5, 0.55, 7.4)], 0.025, DARKG, False, seg=6)
        for z in (1.9, -4.5):
            tube([(s * 1.3, 0.95, z + 0.4), (s * 1.5, 0.4, z)], 0.05, LIGHT, False, seg=6)
    for z in (2.6, -0.6, -2.6):
        solid([(0, 3.55, z), (0, 3.95, z - 0.15), (0, 3.95, z - 0.35), (0, 3.55, z - 0.45)], [(0.04, 3.55, z), (0.04, 3.95, z - 0.15), (0.04, 3.95, z - 0.35), (0.04, 3.55, z - 0.45)], DARKG, False, 0.005)
    for z in (1.8, 0.0, -1.8):
        tube([(-0.14, 0.76, z), (-0.14, 0.6, z), (0.14, 0.6, z), (0.14, 0.76, z)], 0.03, DARKG, False, seg=6)
    for z in (-6.9, -7.3):
        tube([(-0.9, 1.7 + (-6.9 - z) * 1.1, z), (0.9, 1.7 + (-6.9 - z) * 1.1, z)], 0.014, SEAM, False, seg=4)
    for name in ("turret", "gun", "barrel"):
        node(name)
        box((0, 0, 0), (0.05, 0.05, 0.05), DARKG, bevel=0.005)
