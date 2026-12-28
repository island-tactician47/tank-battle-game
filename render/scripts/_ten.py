# 追加の車両（第1段）で共通に使う走行装置と小物
from tanklib import *
from tanklib import node
import math


def origins(deck, tz, gy, gz):
    return {"hull": (0, 0, 0), "turret": (0, deck, tz), "gun": (0, deck + gy, tz + gz), "barrel": (0, deck + gy, tz + gz)}


def gear(x, width, zf, zr, yf, yr, rf, rr, n, wr, col, side, front_drive=False, pitch=0.17, style="disc"):
    """片側の走行装置: 転輪 n 個、前後の輪（zf, zr）と履帯。front_drive: 起動輪が前"""
    road = [zr + 0.75 + i * ((zf - zr - 1.5) / (n - 1)) for i in range(n)]
    for z in road:
        road_wheel(x, wr + 0.07, z, wr, col, style, width * 0.75, side)
    (zs, ys, rs), (zi, yi, ri) = ((zf, yf, rf), (zr, yr, rr)) if front_drive else ((zr, yr, rr), (zf, yf, rf))
    sprocket(x, ys, zs, rs, col, width * 0.75, 16, side)
    road_wheel(x, yi, zi, ri, col, "spoke", width * 0.75, side)
    track(x, width, [(zf, yf, rf + 0.04), (zr, yr, rr + 0.04), (road[0], wr + 0.07, wr + 0.02), (road[-1], wr + 0.07, wr + 0.02)], pitch)


def front_kit(y, z, x, col):
    for s in (1, -1):
        lamp(s * x, y, z, 0.09)
        box((s * x * 0.7, y - 0.55, z + 0.03), (0.1, 0.16, 0.14), STEEL, False)


def spares(x, y, z, n, rot=0.0, step=0.19, axis=0):
    """予備履帯の板を並べる。axis=0 は左右、2 は前後に並べる"""
    for i in range(n):
        c = [x, y, z]; c[axis] += (i - (n - 1) / 2) * step
        box(tuple(c), (0.165, 0.3, 0.09) if axis == 0 else (0.09, 0.3, 0.165), TRACK, False, rot=(rot, 0, 0))


def stowage(x, y, z, w, h, d, col):
    """帯を締めた雑具箱"""
    box((x, y, z), (w, h, d), col, bevel=0.05)
    for k in (-0.3, 0.3):
        box((x + k * w, y, z), (0.05, h + 0.02, d + 0.02), STEEL, False, far=False)


def rivet_row(a, b, n, col, axis=(1, 0, 0), r=0.022):
    bolts([tuple(a[k] + (b[k] - a[k]) * i / (n - 1) for k in range(3)) for i in range(n)], r, col, axis)
