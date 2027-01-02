# 試作: A-10 の胴と尾に、オスプレイの翼・傾くナセル・回転翼（0.75倍）を付け、翼の下へ爆装
#  低い直線翼（外側は少し上反り、翼端は下向き）、胴の後ろの上のエンジン2基、両端に垂直尾翼のあるH型の尾、
#  丸い風防、機首の30mm 7砲身、右へ寄せた前脚、翼の下の脚の収納と吊り下げ物。x は左が+
from tanklib import *
from tanklib import node
import math
import _heli as H

GREY, LIGHT, DARKG, SEAM, BLACK, GLASS = 0x24252b, 0x3c3e47, 0x17181c, 0x121317, 0x0c0c0e, 0x4a1f24   # 八咫烏の黒
RED = 0xa3231f
GEAR = True                                              # False で脚をしまった姿（飛行中）
SIMPLE = dict(n=4, wr=0.3, rr=0, tt="square")
HX, PY, PZ, HUB, R, K = 5.4, 3.45, 0.45, 2.02, 4.35, 0.75
ORIGINS, META = H.meta((PY + HUB, PZ), (PY + HUB, PZ), 5.4)
ORIGINS.update({"turret": (HX, PY + HUB, PZ), "gun": (-HX, PY + HUB, PZ), "barrel": (0, PY, PZ)})
META.update({"tx": HX, "gx": -HX, "tiltY": PY, "tiltH": HUB})
L, LG = 16.3, 16.3
# 胴の断面: (z, 半幅, 下, 上, 角, 太い所)
S = [(8.05, 0.14, 2.02, 2.28, 2.0, 0.5), (7.75, 0.38, 1.76, 2.50, 2.3, 0.5), (7.0, 0.55, 1.65, 2.68, 2.6, 0.5), (5.4, 0.66, 1.58, 2.85, 2.8, 0.5),
     (3.6, 0.72, 1.55, 3.05, 3.0, 0.5), (1.0, 0.74, 1.56, 3.15, 3.0, 0.5), (-1.8, 0.66, 1.66, 3.12, 2.8, 0.5), (-4.2, 0.46, 1.98, 3.04, 2.4, 0.55),
     (-6.4, 0.28, 2.18, 2.90, 2.2, 0.55), (-7.95, 0.14, 2.34, 2.70, 2.0, 0.55)]


def ring_at(z):
    for a, b in zip(S, S[1:]):
        if b[0] <= z <= a[0]:
            t = (a[0] - z) / (a[0] - b[0])
            return (z,) + tuple(a[i] + (b[i] - a[i]) * t for i in range(1, 6))
    return S[-1]


def seam(z):
    _, w, y0, y1, p, wy = ring_at(z)
    mid = y0 + (y1 - y0) * wy
    pts = H.ring(z, w * 1.006, mid - (mid - y0) * 1.006, mid + (y1 - mid) * 1.006, p, wy, n=32)
    tube(pts + pts[:1], 0.011, SEAM, False, seg=4)


def wheel(x, y, z, r, w):
    cyl((x - w / 2, y, z), (x + w / 2, y, z), r, BLACK, False, seg=20)
    cyl((x - w / 2 - 0.01, y, z), (x + w / 2 + 0.01, y, z), r * 0.48, LIGHT, False, seg=14)


def build():
    node("hull")
    H.body(GREY, S, n=32)
    for z in (6.8, 5.4, 2.2, 0.4, -1.8, -3.4, -5.2, -6.8):
        seam(z)
    for z in (7.55, -4.9):                                   # 赤い帯
        _, w, y0, y1, p, wy = ring_at(z)
        mid = y0 + (y1 - y0) * wy
        pts = H.ring(z, w * 1.012, mid - (mid - y0) * 1.012, mid + (y1 - mid) * 1.012, p, wy, n=32)
        tube(pts + pts[:1], 0.06, RED, False, seg=8)
    # 丸い風防（鼻先寄り。天辺は地上3.75m）と、その後ろの背
    H.body(GLASS, [(6.7, 0.10, 2.66, 2.82, 2.0, 0.4), (6.0, 0.40, 2.66, 3.40, 2.1, 0.35), (5.1, 0.45, 2.75, 3.76, 2.2, 0.35), (4.0, 0.40, 2.85, 3.56, 2.2, 0.35)], n=24)
    H.body(GREY, [(4.05, 0.42, 2.85, 3.56, 2.2, 0.35), (2.6, 0.38, 2.9, 3.36, 2.4, 0.4), (0.0, 0.3, 2.95, 3.26, 2.4, 0.4), (-2.0, 0.1, 2.9, 3.14, 2.0, 0.5)], n=24)
    for z, w, top in ((5.9, 0.43, 3.48), (4.05, 0.43, 3.59)):
        tube([(w, 2.85, z), (w * 0.8, top - 0.08, z), (0, top + 0.02, z), (-w * 0.8, top - 0.08, z), (-w, 2.85, z)], 0.035, DARKG, False, seg=6)
    # あごの下の旋回銃座（360度回せる形）: 付け根の輪、丸い銃座、左右の耳軸、30mm 7砲身
    CZ = 6.8
    cyl((0, 1.74, CZ), (0, 1.52, CZ), 0.5, DARKG, False, seg=28)
    tube([(math.cos(i * math.pi / 16) * 0.53, 1.6, CZ + math.sin(i * math.pi / 16) * 0.53) for i in range(33)], 0.028, LIGHT, False, seg=6)
    loft([[(math.cos(t) * r, y, CZ + math.sin(t) * r) for t in (i * 2 * math.pi / 28 for i in range(28))] for y, r in ((0.82, 0.14), (0.93, 0.32), (1.12, 0.43), (1.38, 0.43), (1.54, 0.34))], GREY, True, True)
    for s in (1, -1):
        cyl((s * 0.3, 1.18, CZ), (s * 0.5, 1.18, CZ), 0.16, DARKG, False, seg=16)
    cyl((0, 1.15, CZ + 0.25), (0, 1.15, CZ + 0.75), 0.2, DARKG, False, seg=18)
    for k in range(7):
        a = k * 2 * math.pi / 7
        px, py = math.cos(a) * 0.11, 1.15 + math.sin(a) * 0.11
        cyl((px, py, CZ + 0.7), (px, py, CZ + 1.75), 0.038, BLACK, False, seg=8)
    for z in (CZ + 1.15, CZ + 1.62):
        cyl((0, 1.15, z), (0, 1.15, z + 0.07), 0.165, DARKG, False, seg=18)
    box((0.0, 2.7, 7.0), (0.2, 0.03, 0.4), DARKG, bevel=0.005)
    # 翼: 胴の背に載せる。両端に傾くナセル
    H.body(GREY, [(2.0, 0.3, 2.9, 3.25, 2.6, 0.5), (1.2, 0.8, 2.85, 3.68, 3.2, 0.5), (-0.6, 0.8, 2.85, 3.68, 3.2, 0.5), (-1.9, 0.25, 2.85, 3.15, 2.4, 0.5)])
    for s in (1, -1):
        H.wing(GREY, 0.0, s * HX, 3.38, PY + 0.08, 1.05, -0.9, 1.4, -0.45, 0.36, 0.3)
        tube([(s * 0.8, 3.55, -0.45), (s * (HX - 0.6), PY + 0.24, -0.05)], 0.014, SEAM, False, seg=4)
        tube([(s * 1.0, 3.62, 0.35), (s * (HX - 0.7), PY + 0.31, 0.6)], 0.035, RED, False, seg=6)
        cyl((s * (HX - 0.75), PY, PZ), (s * (HX - 0.4), PY, PZ), 0.38, DARKG, False, seg=20)
        # 脚の張り出し（翼の脚が無くなるぶん）
        loft([H.ring(z, w, y0, y1, 2.6, dx=s * 0.8) for z, w, y0, y1 in ((2.6, 0.05, 1.7, 1.95), (1.4, 0.4, 1.4, 2.15), (-0.8, 0.45, 1.4, 2.15), (-2.4, 0.05, 1.8, 2.05))], GREY, True, True)
        if GEAR:
            cyl((s * 1.15, 1.5, -0.4), (s * 1.6, 0.5, -0.4), 0.09, LIGHT, False, seg=10)
            wheel(s * 1.62, 0.5, -0.4, 0.5, 0.3)
        # 爆装はロケット弾の筒だけ: 片側2本（各7発）
        for x in (2.2, 3.7):
            top = 3.38 + (PY + 0.08 - 3.38) * x / HX - 0.16
            y = top - 0.56
            box((s * x, top - 0.14, 0.2), (0.09, 0.3, 0.9), GREY, bevel=0.02)
            cyl((s * x, y, -0.85), (s * x, y, 1.15), 0.32, LIGHT, False, seg=22)
            cyl((s * x, y, 1.15), (s * x, y, 1.18), 0.32, DARKG, False, seg=22)
            cyl((s * x, y, 0.86), (s * x, y, 1.02), 0.328, RED, False, seg=22)
            cyl((s * x, y, -1.05), (s * x, y, -0.85), 0.2, DARKG, False, r1=0.32, seg=22)
            for k in range(7):
                t = k * math.pi / 3
                d = 0.0 if k == 6 else 0.19
                px, py = s * x + math.cos(t) * d, y + math.sin(t) * d
                cyl((px, py, 1.17), (px, py, 1.2), 0.07, BLACK, False, seg=8)
    # H型の尾: 水平尾翼は地上2.35m、垂直尾翼は1.9〜4.55m
    for s in (1, -1):
        H.wing(GREY, 0.0, s * 2.85, 2.38, 2.38, -5.8, -7.7, -6.0, -7.65, 0.16)
        H.fin(GREY, s * 2.9, [(-5.9, 2.05), (-6.5, 4.35), (-6.9, 4.57), (-7.55, 4.4), (-7.75, 2.05), (-7.1, 1.85), (-6.3, 1.9)], 0.12)
        tube([(s * 2.9, 4.4, -6.55), (s * 2.9, 4.57, -6.9), (s * 2.9, 4.4, -7.55)], 0.09, RED, False, seg=8)
        tube([(s * 2.97, 2.1, -7.15), (s * 2.97, 4.3, -7.15)], 0.012, SEAM, False, seg=4)
    # 前脚は右へ寄せる（中心線は機関砲）
    if GEAR:
        cyl((-0.42, 1.75, 5.05), (-0.42, 0.36, 5.18), 0.08, LIGHT, False, seg=10)
        wheel(-0.42, 0.36, 5.18, 0.36, 0.22)
        box((-0.66, 1.45, 4.95), (0.03, 0.55, 0.9), GREY, bevel=0.005)
    H.lights(3.35, 1.9, 0.5)
    nacelles()


def nacelles():
    from tanklib import cyl as c0, box as b0, loft as l0, tube as t0, solid as s0
    m = lambda p: tuple(a * K for a in p)
    cyl = lambda a, b, r, col, sm=False, r1=None, seg=16: c0(m(a), m(b), r * K, col, sm, seg=seg, **({} if r1 is None else {"r1": r1 * K}))
    box = lambda p, d, col, bevel=0.01: b0(m(p), m(d), col, bevel=bevel * K)
    loft = lambda rings, col, a, b: l0([[m(p) for p in ring] for ring in rings], col, a, b)
    tube = lambda pts, r, col, sm=False, seg=6: t0([m(p) for p in pts], r, col, sm, seg=seg)
    solid = lambda a, b, col, sm, bevel: s0([m(p) for p in a], [m(p) for p in b], col, sm, bevel)
    HX0, R0 = HX / K, R / K
    # 左右のナセル（立てた状態。原点は傾く軸）
    node("barrel")
    for s in (1, -1):
        def sec(y, r, dz=0.0, x=s * HX0):
            return [(x + math.cos(t) * r * 0.9, y, dz + math.sin(t) * r) for t in (i * 2 * math.pi / 28 for i in range(28))][::-1]
        shape = ((-2.2, 0.42, 0.0), (-1.5, 0.56, 0.0), (-0.6, 0.82, 0.05), (1.0, 0.86, 0.08), (1.95, 0.72, 0.03), (2.4, 0.5, 0.0))
        loft([sec(y, r, dz) for y, r, dz in shape], GREY, True, True)
        for y, r, dz in shape[1:-1]:
            pts = sec(y, r * 1.006, dz)
            tube(pts + pts[:1], 0.012, SEAM, False, seg=4)
        pts = sec(1.5, 0.81, 0.05)
        tube(pts + pts[:1], 0.07, RED, False, seg=8)
        box((s * HX0, -2.4, 0.0), (0.86, 0.42, 1.05), DARKG, bevel=0.08)                          # 角張った排気口
        box((s * HX0, -2.62, 0.0), (0.62, 0.02, 0.8), BLACK, bevel=0.002)
        loft([H.ring(z, w, y0, y1, 2.4, dx=s * HX0) for z, w, y0, y1 in ((1.05, 0.34, 0.5, 1.15), (0.82, 0.46, 0.35, 1.3), (0.3, 0.3, 0.15, 1.05))], DARKG, True, False)  # 吸気口
        cyl((s * HX0, 0.82, 1.03), (s * HX0, 0.82, 1.09), 0.27, BLACK, False, seg=18)
        cyl((s * HX0, 2.4, 0), (s * HX0, 2.68, 0), 0.36, DARKG, False, seg=18)                     # 軸の根元
    for name, turn in (("turret", 1), ("gun", -1)):
        node(name)
        cyl((0, -0.06, 0), (0, 0.24, 0), 0.42, DARKG, False, seg=22)
        cyl((0, 0.24, 0), (0, 0.78, 0), 0.34, LIGHT, False, r1=0.06, seg=22)
        for i in range(3):                                   # 幅が広くて、根元ほどひねった長い羽根3枚
            a = i * 2 * math.pi / 3 + 0.35 * turn
            def q(r, off, y):
                return (math.cos(a) * r - math.sin(a) * off * turn, y, math.sin(a) * r + math.cos(a) * off * turn)
            cyl((math.cos(a) * 0.35, 0.1, math.sin(a) * 0.35), (math.cos(a) * 0.9, 0.1, math.sin(a) * 0.9), 0.1, DARKG, False, seg=10)
            secs = [(0.85, 0.34, 0.16), (2.0, 0.44, 0.11), (3.6, 0.36, 0.06), (5.1, 0.27, 0.03), (R0 - 0.12, 0.23, 0.02), (R0, 0.12, 0.015)]
            for (r0, w0, t0), (r1, w1, t1) in zip(secs, secs[1:]):
                col = RED if r0 > 5.0 else DARKG
                face = [q(r0, -w0, 0.1 - t0), q(r1, -w1, 0.1 - t1), q(r1, w1, 0.1 + t1), q(r0, w0, 0.1 + t0)]
                solid(face, [(x, y + 0.03, z) for x, y, z in face], col, False, 0.004)
