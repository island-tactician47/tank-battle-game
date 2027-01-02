# ヘリの細かい部品（外板の継ぎ目・リベット・点検扉・迷彩・標識・アンテナ・ローター基部・遮熱筒など）
from tanklib import *
from mathutils import Vector
from tanklib import node, mesh
import tanklib as L
import math
import random
import _heli as H

C_DARK, C_METAL = H.DARK, H.METAL


def shade(c, k):
    return sum(min(255, int(((c >> s) & 255) * k)) << s for s in (16, 8, 0))


def surf(secs, z, t, off=0.0):
    """胴の表面の点。secs は body() に渡すのと同じ断面（前から後ろ）、t は周りの角度（0=左, 90°=上）"""
    for a, b in zip(secs, secs[1:]):
        if a[0] >= z >= b[0]:
            break
    else:
        a = b = secs[0] if z > secs[0][0] else secs[-1]
    u = 0 if a[0] == b[0] else (a[0] - z) / (a[0] - b[0])
    w, y0, y1, p = (a[i] + (b[i] - a[i]) * u for i in (1, 2, 3, 4))
    c, s = math.cos(t), math.sin(t)
    yc = (y0 + y1) / 2
    return (math.copysign(abs(c) ** (2 / p), c) * (w + off), yc + math.copysign(abs(s) ** (2 / p), s) * ((y1 - y0) / 2 + off), z)


def on_top(secs, z, x):
    """胴の上側の表面で、中心から x だけ横の高さ"""
    for a, b in zip(secs, secs[1:]):
        if a[0] >= z >= b[0]:
            break
    else:
        a = b = secs[0] if z > secs[0][0] else secs[-1]
    u = 0 if a[0] == b[0] else (a[0] - z) / (a[0] - b[0])
    w, y0, y1, p = (a[i] + (b[i] - a[i]) * u for i in (1, 2, 3, 4))
    return (y0 + y1) / 2 + max(0.0, 1 - min(1.0, abs(x) / w) ** p) ** (1 / p) * (y1 - y0) / 2


def canopy(C, nose, sides, tops, lean=0.25):
    """胴と一体の操縦席（角ばった8角の断面）。sides の区画は肩から上の側面、tops の区画は上の面を、面ごとそのままガラスにして境目に枠を通す。
    nose は (z, 半幅, 下, 肩の高さ＝窓の下の縁, 上の高さ) を前から後ろへ。側面の傾き lean をそろえて、面がねじれないようにする"""
    R = []
    for z, w, y0, ys, y1 in nose:
        wt = w - lean * (y1 - ys)
        R.append([Vector(q) for q in ((w, y0 + 0.32, z), (w, ys, z), (wt, y1, z), (-wt, y1, z), (-w, ys, z), (-w, y0 + 0.32, z), (-w * 0.6, y0, z), (w * 0.6, y0, z))])
    loft([[tuple(p) for p in r] for r in R], C, True, False)
    faces = [(i, e) for i in sides for e in ((1, 2), (3, 4))] + [(i, (2, 3)) for i in tops]
    for i, (a, b) in faces:
        q = [R[i][a], R[i + 1][a], R[i + 1][b], R[i][b]]
        mid = sum(q, Vector()) / 4
        n = (q[2] - q[0]).cross(q[3] - q[1]).normalized()
        if n.dot(mid - Vector((0, (R[i][6].y + R[i][2].y) / 2, mid.z))) < 0:      # 外向きにそろえる
            n = -n
        for tri in ((q[0], q[1], q[2]), (q[0], q[2], q[3])):
            if (tri[1] - tri[0]).cross(tri[2] - tri[0]).dot(n) < 0:
                tri = (tri[0], tri[2], tri[1])
            solid([tuple(p + n * 0.004) for p in tri], [tuple(p + n * 0.016) for p in tri], H.GLS, False, 0)
        H.frame([tuple(p + n * 0.004) for p in q + [q[0]]], C, 0.024)


def patch(secs, z0, z1, t0, t1, col, off=0.012, paint=False, nz=5, nt=5, jag=0.0, rnd=None):
    """胴の表面に沿った薄い板（点検扉・迷彩のまだら）"""
    rings = []
    for i in range(nz + 1):
        z = z0 + (z1 - z0) * i / nz
        j = (rnd.random() - 0.5) * jag if rnd else 0.0
        k = 0.45 + 0.55 * math.sin(math.pi * (i + 0.5) / (nz + 1)) if jag else 1.0
        tm, th = (t0 + t1) / 2 + j, (t1 - t0) / 2 * k
        ts = [tm - th + 2 * th * q / nt for q in range(nt + 1)]
        rings.append([surf(secs, z, t, off) for t in ts] + [surf(secs, z, t, -0.02) for t in reversed(ts)])
    loft(rings, col, paint, False, 0.0, far=False)


def seams(secs, C, zs, ts, rivets=True):
    """外板の継ぎ目（輪と前後の線）と、そのわきのリベット"""
    dark = shade(C, 0.55)
    for z in zs:
        tube([surf(secs, z, math.pi * 2 * i / 28, 0.004) for i in range(29)], 0.007, dark, False, seg=4)
        if rivets:
            for i in range(28):
                box(surf(secs, z - 0.05, math.pi * 2 * (i + 0.5) / 28, 0.006), (0.022, 0.022, 0.022), shade(C, 1.25), False, bevel=0, far=False)
    for t in ts:
        for s in (t, math.pi - t):
            z0, z1 = secs[1][0], secs[-2][0]
            n = int((z0 - z1) / 0.45)
            tube([surf(secs, z0 + (z1 - z0) * i / n, s, 0.004) for i in range(n + 1)], 0.006, dark, False, seg=4)


def camo(secs, C, seed, spots=22):
    """上面と側面のまだら迷彩"""
    r = random.Random(seed)
    z0, z1 = secs[1][0], secs[-2][0]
    for i in range(spots):
        z = z0 + (z1 - z0) * (i + r.random() * 0.7) / spots
        t = r.uniform(-0.25, 1.25) * math.pi
        dz, dt = r.uniform(0.5, 1.4), r.uniform(0.45, 0.95)
        col = shade(C, r.choice((0.68, 0.74, 1.22)))
        patch(secs, z, max(z1, z - dz), t - dt / 2, t + dt / 2, col, 0.008 + i * 0.00012, False, 6, 5, 0.5, r)


def hatches(secs, C, list_):
    """点検扉: 少し浮いた板と、縁の線、留め金"""
    for z0, z1, t0, t1 in list_:
        for a, b in ((t0, t1), (math.pi - t1, math.pi - t0)):
            patch(secs, z0, z1, a, b, shade(C, 1.1), 0.014)
            edge = [surf(secs, z, a, 0.018) for z in (z0, (z0 + z1) / 2, z1)] + [surf(secs, z1, a + (b - a) * q / 4, 0.018) for q in range(1, 5)] + \
                   [surf(secs, (z0 + z1) / 2, b, 0.018), surf(secs, z0, b, 0.018)] + [surf(secs, z0, b - (b - a) * q / 4, 0.018) for q in range(1, 5)]
            tube(edge, 0.008, shade(C, 0.45), False, seg=4)
            for z in (z0 - 0.08, z1 + 0.08):
                box(surf(secs, z, a + 0.08, 0.02), (0.03, 0.03, 0.07), C_METAL, False, bevel=0, far=False)


def louvres(x, y, z, n=7, step=0.11, h=0.22):
    """通気の細いすき間（左右）"""
    for s in (1, -1):
        for k in range(n):
            box((s * x, y, z - k * step), (0.025, h, 0.035), C_DARK, False, rot=(0.35, 0, 0), bevel=0, far=False)


def star(x, y, z, r, col, side):
    """横を向いた星の標識"""
    pts = []
    for i in range(10):
        a = math.pi / 2 + i * math.pi / 5
        q = r if i % 2 == 0 else r * 0.42
        pts.append((y + math.sin(a) * q, z + math.cos(a) * q))
    n = len(pts)
    v = [(x, y, z), (x + side * 0.012, y, z)] + [(x, p, q) for p, q in pts] + [(x + side * 0.012, p, q) for p, q in pts]
    f = []
    for i in range(n):
        j = (i + 1) % n
        f += [[0, 2 + i, 2 + j], [1, 2 + n + j, 2 + n + i], [2 + i, 2 + n + i, 2 + n + j, 2 + j]]
    mesh(v, f, col, False, far=False)


def marking(secs, z, t, r, kind):
    for s, a in ((1, t), (-1, math.pi - t)):
        x, y, _ = surf(secs, z, a, 0.02)
        if kind == "ru":
            star(x, y, z, r * 1.18, 0xd8d4c4, s)
            star(x + s * 0.008, y, z, r, 0xa8201c, s)
        else:                                   # 低視認の星と帯
            for dz in (r * 1.55, -r * 1.55):
                box((x, y, z + dz), (0.015, r * 0.55, r * 1.2), 0x23251e, False, bevel=0, far=False)
            star(x, y, z, r, 0x23251e, s)


def antennas(list_):
    """(x, y, z, 高さ, 上向き=1/下向き=-1) の板アンテナ"""
    for x, y, z, h, d in list_:
        side_prism([(z + 0.12, y), (z - 0.02, y + d * h), (z - 0.12, y + d * h), (z - 0.1, y)], x - 0.012, x + 0.012, C_DARK, False, 0.0, far=False)
        box((x, y, z), (0.07, 0.03, 0.34), C_METAL, False, bevel=0, far=False)


def wipers(list_):
    for a, b in list_:
        tube([a, b], 0.012, C_DARK, False, seg=5)
        tube([(b[0] - 0.14, b[1] - 0.02, b[2]), (b[0] + 0.14, b[1] + 0.02, b[2])], 0.014, C_DARK, False, seg=5)


def steps(C, x, ys, z):
    """乗り降りの足掛けと取っ手"""
    for y in ys:
        tube([(x, y, z + 0.14), (x * 1.09, y, z + 0.13), (x * 1.09, y, z - 0.13), (x, y, z - 0.14)], 0.014, C_METAL, False, seg=5)


def suppressor(C, x, y, z, r, d):
    """排気の遮熱筒（穴の列）"""
    d = Vector(d).normalized()
    p = Vector((x, y, z))
    q = p + d * 0.55
    cyl(p, q, r, C, True, r1=r * 0.9, seg=16, far=False)
    for k in range(3):
        c = p + d * (0.12 + 0.15 * k)
        cyl(c - d * 0.02, c + d * 0.02, r * 1.07, C_DARK, False, seg=16, far=False)
    cyl(q, q + d * 0.012, r * 0.72, BLACK, False, seg=14, far=False)


def head(n, hub, root, chord, a0, y=0.0, R=0.0, droop=0.0, band=None):
    """ローターの基部の機構（回る節の中で呼ぶ）: 傾斜板・操作棒・ダンパー・翼端の帯"""
    cyl((0, y - 0.34, 0), (0, y - 0.28, 0), hub * 1.55, C_DARK, False, seg=20, far=False)
    cyl((0, y - 0.28, 0), (0, y - 0.22, 0), hub * 1.3, C_METAL, False, seg=20, far=False)
    for i in range(10):
        a = math.pi * 2 * i / 10
        cyl((math.cos(a) * hub * 0.8, y + 0.06, math.sin(a) * hub * 0.8), (math.cos(a) * hub * 0.8, y + 0.1, math.sin(a) * hub * 0.8), 0.022, C_METAL, False, seg=6, far=False)
    for i in range(n):
        a = a0 + 2 * math.pi * i / n
        c, s = math.cos(a), math.sin(a)
        P = lambda r, q, h: (c * r - s * q, y + h, s * r + c * q)
        cyl(P(hub * 1.3, 0.2, -0.3), P(hub * 2.0, 0.24, -0.02), 0.022, C_METAL, False, seg=8, far=False)        # 操作棒
        cyl(P(hub * 1.0, -0.14, 0.02), P(root * 0.95, -0.12, 0.02), 0.04, shade(C_METAL, 0.8), False, seg=10, far=False)   # ダンパー
        box(P(hub * 1.9, 0, 0), (0.24, 0.14, 0.2), C_METAL, False, rot=(0, -a, 0), bevel=0.02, far=False)
        for q in (-0.07, 0.07):
            cyl(P(root * 0.92, q, -0.07), P(root * 0.92, q, 0.07), 0.03, C_DARK, False, seg=8, far=False)
        if R:
            d = lambda r: y - droop * R * ((r / R) ** 2) + 0.022
            r0, r1 = R * 0.9, R * 0.93
            mesh([(c * r - s * q, d(r), s * r + c * q) for r, q in ((r0, -chord / 2), (r1, -chord / 2), (r1, chord / 2), (r0, chord / 2))] +
                 [(c * r - s * q, d(r) + 0.008, s * r + c * q) for r, q in ((r0, -chord / 2), (r1, -chord / 2), (r1, chord / 2), (r0, chord / 2))],
                 [[0, 1, 2, 3], [4, 7, 6, 5], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]], band or 0xc8a21e, False, far=False)


def pod_rings(x, y, z, l, r):
    """ロケット弾ポッドの帯と後ろの配線"""
    for k in (-0.32, 0.0, 0.3):
        cyl((x, y, z + l * k - 0.025), (x, y, z + l * k + 0.025), r * 1.045, C_DARK, False, seg=22, far=False)
    tube([(x, y + r, z - l * 0.3), (x * 0.96, y + r + 0.12, z - l * 0.36), (x * 0.94, y + r + 0.2, z - l * 0.2)], 0.014, C_DARK, False, seg=5)
