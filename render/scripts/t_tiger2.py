# ティーガーII（ヘンシェル砲塔の量産型、88mm KwK 43 L/71）
from tanklib import *
from tanklib import node, mesh
import math

C = 0xa58f56
ORIGINS = {"hull": (0, 0, 0), "turret": (0, 1.92, -0.15), "gun": (0, 2.3, 0.7), "barrel": (0, 2.3, 0.7)}
META = {"deck": 1.92, "th": 0.8, "tz": -0.15, "gunY": 0.38, "gunZ": 0.85, "box": [[-1.24, 0, -1.96], [1.24, 0, 1.0]], "muzzle": 5.9}

NOSE_Z, NOSE_Y = 3.62, 1.13         # 上下の前面板が合わさる鼻先
GLACIS_Z = 2.68                     # 上部前面板（150mm・50度）の上端
DECK = 1.92                         # 車体上面
SPON = 1.13                         # 履帯の上に張り出す部分の下面（上側の履帯を隠す）


def side_w(y):
    """車体上部の半幅（側面は25度で内へ傾く）"""
    return 1.8 - (y - SPON) * 0.466


def inner_wheel(x, y, z, r, width, side):
    """外の転輪の陰になる内側の転輪（ボルトを省いて軽く）"""
    w = width / 2; s = side
    lathe_x((x, y, z), [(r * 0.8, -w * s), (r, -w * 0.7 * s), (r, w * 0.7 * s), (r * 0.8, w * s)], RUBBER, False)
    lathe_x((x, y, z), [(r * 0.82, -w * 0.9 * s), (r * 0.82, w * 0.92 * s), (r * 0.66, w * 0.6 * s), (r * 0.3, w * 0.55 * s), (r * 0.12, w * 1.3 * s)], C)


def gy(z):
    """上部前面板の高さ"""
    return NOSE_Y + (NOSE_Z - z) * (DECK - NOSE_Y) / (NOSE_Z - GLACIS_Z)


def roof_y(z):
    """砲塔の天板の高さ（前の部分は前へ下がる）"""
    return 0.8 if z <= 0.15 else 0.8 - (z - 0.15) / 0.78 * 0.22


def turret_body():
    """平面で組んだヘンシェル砲塔。前面は平らでやや後ろへ傾き、側面は内へ傾き、天板の前は前へ下がる"""
    lo = [(0.74, 1.0), (1.2, 0.47), (1.24, 0.15), (1.24, -1.8), (1.13, -1.95), (0.0, -1.96)]
    hi = [(0.52, 0.92), (0.93, 0.44), (0.96, 0.15), (0.96, -1.78), (0.86, -1.91), (0.0, -1.92)]
    b = [(x, 0.02, z) for x, z in mirror(lo)]
    t = [(x, roof_y(z), z) for x, z in mirror(hi)]
    n = len(b)
    faces = [list(range(n))[::-1]] + [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)]
    front = [n + i for i in range(n) if t[i][2] >= 0.15 - 1e-6]          # 前へ下がる天板
    rear = [n + i for i in range(n) if t[i][2] <= 0.15 + 1e-6]           # 平らな天板
    order = lambda idx: sorted(idx, key=lambda k: math.atan2(t[k - n][0], t[k - n][2] + 0.6))
    faces += [order(front), order(rear)]
    mesh(b + t, faces, C, True, False, 0.03)
    return hi


def build():
    node("hull")
    # 車体下部と、下部前面（100mm・50度）
    side_prism([(2.8, 0.49), (NOSE_Z, NOSE_Y), (NOSE_Z, 1.26), (-3.5, 1.26), (-3.32, 0.6), (-3.1, 0.49)], -1.04, 1.04, C)
    # 履帯の上まで張り出す車体上部。上部前面・側面・傾いた後面をひと続きに
    prof = [(NOSE_Z, SPON), (GLACIS_Z, DECK), (-3.15, DECK), (-3.5, SPON)]
    solid([(-side_w(y), y, z) for z, y in prof], [(side_w(y), y, z) for z, y in prof], C, bevel=0.03)
    gl = math.atan2(DECK - NOSE_Y, NOSE_Z - GLACIS_Z)                     # 前面板の傾き（水平から）
    nz, ny = math.sin(gl), math.cos(gl)                                    # 前面板の外向きの法線
    for s in (1, -1):
        # 側面板が前面板の前へ少し出る組み継ぎと、溶接
        for i in range(5):
            f = (i + 0.5) / 5
            z, y = NOSE_Z + (GLACIS_Z - NOSE_Z) * f, NOSE_Y + (DECK - NOSE_Y) * f
            box((s * (side_w(y) - 0.05), y + ny * 0.02, z + nz * 0.02), (0.1, 0.06, 0.1), C, rot=(-gl, 0, 0), bevel=0.008, far=False)
        weld([(s * side_w(SPON), SPON + 0.02, NOSE_Z), (s * side_w(DECK), DECK, GLACIS_Z)], C)
        weld([(s * side_w(DECK), DECK, GLACIS_Z), (s * side_w(DECK), DECK, -3.15)], C)
        # 下部側面板を前へ延ばした牽引用の耳と環
        side_prism([(3.3, 0.66), (3.74, 0.82), (3.76, 1.06), (3.5, 1.12)], s * 0.94, s * 1.03, C)
        lathe_x((s * 1.06, 0.9, 3.6), [(0.045, -0.02), (0.12, -0.02), (0.12, 0.02), (0.045, 0.02)], STEEL, False, 12)
        # 張り出しの下縁に沿った細い泥よけと、前の大きな泥よけ
        box((s * 1.75, SPON - 0.02, -0.05), (0.24, 0.03, 6.7), C, bevel=0.006)
        box((s * 1.48, 1.1, 3.55), (0.8, 0.03, 0.42), C, rot=(0.32, 0, 0))
        box((s * 1.48, 1.04, -3.55), (0.8, 0.03, 0.3), C, rot=(-0.5, 0, 0))
        # 機関室: 後ろの角の丸い冷却ファンと、その前の四角い吸気格子
        cyl((s * 0.93, DECK, -2.72), (s * 0.93, DECK + 0.06, -2.72), 0.36, C, seg=32, bevel=0.012)
        cyl((s * 0.93, DECK + 0.06, -2.72), (s * 0.93, DECK + 0.075, -2.72), 0.3, STEEL, False, seg=28, far=False)
        for i in range(7):
            box((s * 0.93, DECK + 0.08, -2.72), (0.6, 0.012, 0.025), STEEL, False, rot=(0, i * math.pi / 7, 0), bevel=0, far=False)
        box((s * 1.0, DECK + 0.012, -1.62), (0.66, 0.025, 0.62), C, bevel=0.006)          # 砲塔の張り出しの下の低い格子
        for i in range(8):
            box((s * 1.0, DECK + 0.03, -1.36 - i * 0.075), (0.58, 0.012, 0.03), STEEL, False, bevel=0, far=False)
        # 後面: 装甲の覆いつきの長い排気管2本
        zr = lambda y: -3.5 + (y - SPON) / (DECK - SPON) * 0.35
        box((s * 0.52, 1.5, zr(1.5) - 0.12), (0.4, 0.42, 0.22), C, rot=(-0.46, 0, 0), bevel=0.04)
        cyl((s * 0.52, 1.45, -3.64), (s * 0.52, 2.38, -3.64), 0.085, RUST, False, seg=14)
        cyl((s * 0.52, 2.34, -3.64), (s * 0.52, 2.38, -3.64), 0.06, BLACK, False, seg=12, far=False)
        box((s * 0.52, 1.95, -3.58), (0.06, 0.05, 0.14), STEEL, False, far=False)
        # 後面下の牽引用の耳
        side_prism([(-3.3, 0.62), (-3.62, 0.72), (-3.62, 0.95), (-3.45, 1.08)], s * 0.86, s * 0.94, C)
        # 操縦手（左）と無線手（右）のハッチ、操縦手の潜望鏡
        hatch(s * 0.64, DECK, 2.15, 0.27, C)
        periscope(s * 0.64, DECK + 0.02, 2.55, C, 0, 0.16)
        bolts([(s * (side_w(DECK) - 0.08), DECK + 0.005, 2.6 - i * 0.48) for i in range(13)], 0.02, C)
    # 中央の機関点検ぶたと通風口、燃料の注ぎ口
    box((0, DECK + 0.02, -2.7), (0.86, 0.04, 0.95), C, bevel=0.02)
    cyl((0, DECK + 0.04, -2.7), (0, DECK + 0.12, -2.7), 0.16, C, r1=0.11, seg=16, bevel=0.01)
    bolts([(x, DECK + 0.04, z) for x in (-0.36, 0.36) for z in (-2.3, -3.1)], 0.025, C)
    for x in (-0.3, 0.3):
        cyl((x, DECK, -1.25), (x, DECK + 0.015, -1.25), 0.09, C, seg=14, far=False)
    # 後面の点検ぶた、始動用の穴、牽引具
    zr = lambda y: -3.5 + (y - SPON) / (DECK - SPON) * 0.35
    cyl((0, 1.6, zr(1.6) + 0.02), (0, 1.6 - 0.04, zr(1.6) - 0.06), 0.26, C, seg=22, bevel=0.012)
    cyl((0, 1.0, -3.42), (0, 1.0, -3.5), 0.06, C, seg=10, far=False)
    box((0.0, 0.78, -3.38), (0.2, 0.14, 0.22), STEEL, False)
    box((-1.0, 1.4, -3.66), (0.18, 0.5, 0.12), STEEL, False)                                    # ジャッキ
    # 上部前面: 無線手の球形銃架（右）と前照灯（左）
    z0 = 3.05; y0 = gy(z0)
    cyl((-0.6, y0, z0), (-0.6, y0 + ny * 0.1, z0 + nz * 0.1), 0.2, C, seg=22, bevel=0.02)
    cyl((-0.6, y0 + ny * 0.1, z0 + nz * 0.1), (-0.6, y0 + ny * 0.1 + 0.02, z0 + nz * 0.1 + 0.12), 0.11, C, r1=0.07, seg=16)
    cyl((-0.6, y0 + ny * 0.1 + 0.02, z0 + nz * 0.1 + 0.1), (-0.6, y0 + ny * 0.1 + 0.05, z0 + nz * 0.1 + 0.4), 0.02, BLACK, False, seg=8)
    lamp(0.58, gy(2.9) + 0.15, 2.95, 0.1)
    # 側面のワイヤー2本と清掃棒の筒（左）
    for s in (1, -1):
        cable([(s * (side_w(1.36) + 0.03), 1.36, 2.4), (s * (side_w(1.36) + 0.04), 1.36, 0.2), (s * (side_w(1.36) + 0.03), 1.36, -2.6)])
        for zz in (1.6, -0.6, -2.2):
            box((s * (side_w(1.5) + 0.02), 1.5, zz), (0.05, 0.1, 0.08), C, far=False)
    cyl((side_w(1.7) + 0.05, 1.7, 2.2), (side_w(1.7) + 0.05, 1.7, -1.9), 0.065, C, seg=12)
    tool("shovel", -(side_w(1.75) + 0.04), 1.71, 1.0, 1.0)
    tool("axe", -(side_w(1.75) + 0.04), 1.71, -1.0, 0.9)
    # 走行装置: 前が起動輪、後ろが誘導輪、挟み込みの大きな転輪9組（内と外が交互）
    for s in (1, -1):
        x = s * 1.477
        for i in range(9):
            z = 2.12 - i * 0.53
            ks = (0.29, 0.13) if i % 2 == 0 else (-0.13, -0.29)
            road_wheel(x + s * ks[0], 0.47, z, 0.4, C, "dish", 0.11, s)
            inner_wheel(x + s * ks[1], 0.47, z, 0.4, 0.11, s)
        sprocket(x, 0.72, 3.2, 0.37, C, 0.66, 18, s)
        road_wheel(x + s * 0.08, 0.7, -3.22, 0.34, C, "disc", 0.12, s)
        road_wheel(x - s * 0.14, 0.7, -3.22, 0.34, C, "disc", 0.12, s)
        track(x, 0.8, [(3.2, 0.72, 0.4), (-3.22, 0.7, 0.37), (2.12, 0.47, 0.47), (-2.12, 0.47, 0.47)], 0.152,
              sag=[(2.12, 0.94), (1.06, 0.935), (0.0, 0.935), (-1.06, 0.935), (-2.12, 0.94)])

    node("turret")
    hi = turret_body()
    cyl((0, -0.02, 0), (0, 0.04, 0), 0.95, STEEL, False, seg=40)
    # 天板の溶接と、前面板と側面板の組み継ぎ
    weld([(x, roof_y(z), z) for x, z in mirror(hi)] + [(hi[0][0], roof_y(hi[0][1]), hi[0][1])], C, 0.012)
    for s in (1, -1):
        for i in range(4):
            y = 0.1 + i * 0.15
            f = y / roof_y(0.92)
            box((s * (0.74 - 0.22 * f), y, 1.0 - 0.08 * f), (0.07, 0.08, 0.06), C, far=False)
    # 車長の鋳造キューポラ（左後ろ）と対空機銃の環
    cupola(0.58, 0.8, -0.5, 0.33, 0.3, C, 7)
    cyl((0.58, 1.02, -0.5), (0.58, 1.05, -0.5), 0.38, STEEL, False, seg=28, far=False)
    # 装填手のハッチ（右）、近接防御兵器、換気扇、砲手の潜望鏡、吊り上げ用の台座
    hatch(-0.5, 0.8, -0.55, 0.26, C)
    cyl((-0.42, 0.8, -1.3), (-0.42, 0.92, -1.3), 0.11, C, seg=14, bevel=0.01)
    cyl((-0.2, 0.8, -0.05), (-0.2, 0.88, -0.05), 0.15, C, r1=0.1, seg=16, bevel=0.01)
    periscope(0.42, roof_y(0.45), 0.45, C, 0, 0.16)
    for p in ((0.7, 0.3), (-0.72, 0.3), (0.0, -1.55)):
        cyl((p[0], roof_y(p[1]), p[1]), (p[0], roof_y(p[1]) + 0.06, p[1]), 0.06, C, seg=10, far=False)
    # 前面板の照準口（左）
    cyl((0.42, 0.52, 0.93), (0.42, 0.52, 0.96), 0.045, BLACK, False, seg=12)
    # 後面の大きな脱出ハッチ（丸い蓋、上に蝶番）
    cyl((0, 0.4, -1.94), (0, 0.4, -2.02), 0.34, C, seg=28, bevel=0.015)
    cyl((0, 0.4, -2.02), (0, 0.4, -2.05), 0.1, C, seg=14, far=False)
    for x in (-0.18, 0.18):
        box((x, 0.72, -1.96), (0.12, 0.06, 0.12), C, far=False)
    # 側面の予備履帯（傾いた側面に沿って縦に）と吊り環
    lean = math.atan2(0.28, 0.78)
    for s in (1, -1):
        for i in range(5):
            zz = -0.05 - i * 0.17
            box((s * (1.24 - 0.4 * 0.36 + 0.035), 0.4, zz), (0.05, 0.56, 0.15), TRACK, False, rot=(0, 0, s * lean))
        for zz in (0.08, -0.95):
            box((s * (1.24 - 0.62 * 0.36 + 0.03), 0.62, zz), (0.04, 0.05, 0.08), STEEL, False, rot=(0, 0, s * lean), far=False)
        for zz in (0.3, -1.5):
            lathe_x((s * 0.98, 0.83, zz), [(0.02, -0.02), (0.05, -0.02), (0.05, 0.02), (0.02, 0.02)], STEEL, False, 10)
    tube([(-0.75, 0.8, -1.6), (-0.75, 1.95, -1.64)], 0.012, BLACK, False, far=True)                # アンテナ

    node("gun")
    # ザウコップ防盾（鋳造の円錐形）と同軸機銃（右）
    cyl((0, 0, 0.02), (0, 0, 0.2), 0.37, C, r1=0.36, seg=28, bevel=0.02)
    cyl((0, 0, 0.2), (0, 0, 0.5), 0.36, C, r1=0.22, seg=28)
    cyl((0, 0, 0.5), (0, 0, 0.66), 0.22, C, r1=0.17, seg=24, bevel=0.012)
    cyl((-0.27, 0.05, 0.25), (-0.25, 0.05, 0.35), 0.035, BLACK, False, seg=10)

    node("barrel")
    # 二つ割りの長い砲身（つなぎ目に環）と二室の砲口制退器
    cyl((0, 0, 0.6), (0, 0, 2.95), 0.115, C, r1=0.1, seg=24)
    cyl((0, 0, 2.9), (0, 0, 3.05), 0.118, C, seg=24, bevel=0.01)
    cyl((0, 0, 3.0), (0, 0, 5.56), 0.092, C, r1=0.078, seg=24)
    muzzle_brake(5.9, 0.07, C)
