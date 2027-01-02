# 自走砲18両（敵専用）。走行装置の部品は共通、車体の上・戦闘室・砲塔・砲は車両ごとに写真（../refs/spg_*.jpg）を見て組む
#  固定戦闘室・屋根なしの車両は、囲いを hull に置いて砲（turret ノードは砲架だけ）だけを動かす
#  戻り値は (ORIGINS, META, build)。座標はゲームと同じ +x=左, +y=上, +z=前
from tanklib import *
from tanklib import node
import math


def _meta(deck, tz, gunY, gunZ, muzzle, th, box3):
    O = {"hull": (0, 0, 0), "turret": (0, deck, tz), "gun": (0, deck + gunY, tz + gunZ), "barrel": (0, deck + gunY, tz + gunZ)}
    M = {"deck": deck, "th": th, "tz": tz, "gunY": gunY, "gunZ": gunZ, "muzzle": muzzle}
    if box3:                                    # 当たり箱（turret ノードの座標）。囲いを hull に置く車両はここで指定する
        M["box"] = box3
    return O, M


# ------------------------------------------------------------ 走行装置
def gear(C, W, tk, wr, zs, front, rear, rollers=(), front_drive=True, wheel="disc", bogie=False, pitch=0.16):
    """front/rear=(z, y, r): 起動輪と誘導輪。rollers=[z]: 上の転輪の位置。bogie: M4系の2個組の台車"""
    xt = W / 2 - tk / 2
    top = max(front[1] + front[2], rear[1] + rear[2])
    for s in (1, -1):
        for z in zs:
            road_wheel(s * xt, wr + 0.08, z, wr, C, wheel, tk * 0.6, s)
        for k, (z, y, r) in enumerate((front, rear)):
            if (k == 0) == front_drive:
                sprocket(s * xt, y, z, r, C, tk * 0.62, 16, s)
            else:
                road_wheel(s * xt, y, z, r, C, "spoke", tk * 0.55, s)
        for z in rollers:
            lathe_x((s * xt, top - 0.09, z), [(0.04, -tk * 0.25), (0.11, -tk * 0.25), (0.11, tk * 0.25), (0.04, tk * 0.25)], RUBBER, False, 10)
        if bogie:
            for i in range(0, len(zs), 2):
                m = (zs[i] + zs[i + 1]) / 2
                side_prism([(m + 0.42, wr + 0.1), (m + 0.16, wr * 2 + 0.3), (m - 0.16, wr * 2 + 0.3), (m - 0.42, wr + 0.1), (m - 0.2, wr + 0.18), (m + 0.2, wr + 0.18)], s * (xt + tk * 0.18), s * (xt + tk * 0.36), C)
                lathe_x((s * xt, wr * 2 + 0.34, m - 0.3), [(0.03, -tk * 0.25), (0.09, -tk * 0.25), (0.09, tk * 0.25), (0.03, tk * 0.25)], RUBBER, False, 10)
        ends = [(front[0], front[1], front[2] + 0.035), (rear[0], rear[1], rear[2] + 0.035)]
        track(s * xt, tk, [(z, wr + 0.08, wr + 0.035) for z in (zs[0], zs[-1])] + ends, pitch)


def tub(C, W, tk, prof, bevel=0.02):
    """履帯の間の車体（横から見た輪郭）"""
    x = W / 2 - tk - 0.02
    side_prism(prof, -x, x, C, bevel=bevel)


def fenders(C, W, tk, y, z0, z1, thick=0.03):
    for s in (1, -1):
        box((s * (W / 2 - tk / 2), y, (z0 + z1) / 2), (tk + 0.04, thick, z1 - z0), C)


def lamps(C, x, y, z, r=0.07, guard=True):
    for s in (1, -1):
        lamp(s * x, y, z, r)
        if guard:
            tube([(s * (x + 0.13), y - 0.14, z), (s * (x + 0.13), y + 0.13, z + 0.02), (s * (x - 0.13), y + 0.13, z + 0.02), (s * (x - 0.13), y - 0.14, z)], 0.012, C, True)


def grille(x, y, z, w, n, gap=0.13):
    box((x, y + 0.004, z - (n - 1) * gap / 2), (w + 0.08, 0.012, n * gap + 0.05), BLACK, False)
    for i in range(n):
        box((x, y + 0.018, z - i * gap), (w, 0.022, gap * 0.5), STEEL, False)


def slats(C, x, y, z0, z1, h, n, t=0.03):
    """横の囲いの板（屋根なしの戦闘室の側面に並ぶ補強）"""
    for i in range(n):
        box((x, y + h / 2, z0 + (z1 - z0) * (i + 0.5) / n), (t, h, 0.05), C)


def shells(x, y, z, cols, rows, r=0.06, h=0.4):
    for i in range(cols):
        for j in range(rows):
            p = (x + i * r * 2.3, y, z - j * r * 2.3)
            cyl(p, (p[0], y + h * 0.75, p[2]), r, RUST, False, seg=8)
            cyl((p[0], y + h * 0.75, p[2]), (p[0], y + h, p[2]), r * 0.9, STEEL, False, r1=r * 0.15, seg=8)


# ------------------------------------------------------------ 砲
def barrel(C, muzzle, r, brake="none", sleeve=0.45, extractor=None, start=0.2):
    """brake: none / double(二室) / big(大型の二室) / slot(横穴の多い太い筒) / pepper(多孔の長い筒)"""
    node("barrel")
    if brake == "window":                                   # 左右に大きな窓が開いた一体の制退器
        barrel(C, muzzle - 0.46, r, "none", sleeve=sleeve, extractor=extractor, start=start)
        cyl((0, 0, muzzle - 0.52), (0, 0, muzzle - 0.4), r * 1.75, C, seg=20, bevel=0.025)
        for y in (-1, 1):
            box((0, y * r * 1.4, muzzle - 0.21), (r * 3.3, r * 0.75, 0.42), C, bevel=0.04)
        for z, t in ((muzzle - 0.23, 0.07), (muzzle - 0.045, 0.09)):
            box((0, 0, z), (r * 3.3, r * 2.4, t), C, bevel=0.025)
        cyl((0, 0, muzzle - 0.005), (0, 0, muzzle + 0.006), r * 0.75, BLACK, False, seg=16)
        return
    lb = {"none": 0, "double": 0.34, "big": 0.5, "slot": 0.62, "pepper": 0.55}[brake]
    end = muzzle - lb
    cyl((0, 0, start), (0, 0, end * sleeve), r * 1.35, C, seg=18, bevel=0.01)
    cyl((0, 0, end * sleeve), (0, 0, end + 0.02), r, C, seg=18)
    if extractor:
        a, b = extractor
        cyl((0, 0, end * a), (0, 0, end * b), r * 1.75, C, seg=18, bevel=0.035)
    if brake == "double":
        muzzle_brake(muzzle, r, C, 2)
    elif brake == "big":
        for i, (z0, rr) in enumerate(((end, 2.3), (end + 0.26, 2.0))):
            cyl((0, 0, z0), (0, 0, z0 + 0.07), r * rr, C, seg=20, bevel=0.012)
            cyl((0, 0, z0 + 0.07), (0, 0, z0 + 0.2), r * 1.1, C, seg=14)
            box((0, 0, z0 + 0.13), (r * rr * 2, r * 0.7, 0.13), C, bevel=0.01)
            cyl((0, 0, z0 + 0.2), (0, 0, z0 + 0.24), r * rr, C, seg=20, bevel=0.012)
    elif brake in ("slot", "pepper"):
        rr = 1.7 if brake == "slot" else 1.35
        cyl((0, 0, end), (0, 0, muzzle), r * rr, C, seg=20, bevel=0.015)
        n = 3 if brake == "slot" else 6
        for i in range(n):
            z = end + lb * (i + 0.5) / n
            for s in (1, -1):
                box((s * r * rr * 0.93, 0, z), (r * 0.3, r * 1.5, lb / n * 0.5), BLACK, False)
    cyl((0, 0, muzzle - 0.006), (0, 0, muzzle + 0.004), r * 0.72, BLACK, False, seg=14)


def cradle(C, r, length=1.3, recoil=(0.19,), breech=True):
    """むき出しの砲の揺架・駐退機・閉鎖機（gun ノード）"""
    node("gun")
    box((0, -r * 1.6, 0.05), (r * 3.0, r * 2.0, length), C, bevel=0.025)
    for y in recoil:
        cyl((0, y, -length * 0.35), (0, y, length * 0.75), r * 0.8, STEEL, False, seg=12)
        cyl((0, y, length * 0.45), (0, y, length * 0.75), r * 0.95, C, seg=12)
    if breech:
        box((0, 0, -length * 0.6), (r * 3.6, r * 4.0, r * 3.4), STEEL, False, bevel=0.03)
        cyl((0, 0, -length * 0.45), (0, 0, 0.3), r * 1.7, C, seg=16)


def pedestal(C, gunY, gunZ, half=0.34, wheel=True):
    """固定式の車両の砲架（turret ノード。車体の囲いの中で少しだけ向きを変える）"""
    node("turret")
    cyl((0, -0.25, 0), (0, 0.12, 0), 0.3, STEEL, False, seg=16)
    for s in (1, -1):
        side_prism([(gunZ + 0.25, 0.0), (gunZ + 0.08, gunY + 0.1), (gunZ - 0.2, gunY + 0.1), (gunZ - 0.55, 0.0)], s * (half - 0.08), s * half, C)
        cyl((s * (half - 0.02), gunY, gunZ), (s * (half + 0.1), gunY, gunZ), 0.09, STEEL, False, seg=12)
    if wheel:
        lathe_x((half + 0.14, gunY - 0.25, gunZ - 0.3), [(0.13, -0.015), (0.17, -0.015), (0.17, 0.015), (0.13, 0.015)], STEEL, False, 14)


def turret_fittings(C, tw, th, tl, hx, cup_x, cup_z, mgun=True, mast=True):
    """砲塔の屋根の共通の小物"""
    node("turret")
    hatch(hx, th, -tl * 0.1, 0.27, C)
    cupola(cup_x, th, cup_z, 0.3, 0.17, C)
    if mgun:
        mg(cup_x, th + 0.17, cup_z + 0.3)
    periscope(hx, th, tl * 0.18, C)
    if mast:
        tube([(hx * 1.5, th, -tl * 0.4), (hx * 1.5, th + 1.0, -tl * 0.4)], 0.012, BLACK)


def smoke(C, x, y, z, n=4, s=1):
    for i in range(n):
        cyl((s * x, y, z - i * 0.13), (s * (x + 0.15), y + 0.12, z - i * 0.13 + 0.04), 0.045, C, seg=8)


def side_details(C, x, y, z, w, h, s):
    """側面の扉や箱（面に薄く貼る）"""
    box((s * x, y, z), (0.04, h, w), C, bevel=0.012)
    bolts([(s * (x + 0.02), y + dy * h * 0.36, z + dz * w * 0.4) for dy in (-1, 1) for dz in (-1, 1)], 0.022, C, (s, 0, 0))


def turret_ring(C, deck, tz, r=1.22):
    """旋回台の輪（車体のノードで呼ぶ）。砲塔の下と天板の間に隙間を見せない"""
    cyl((0, deck - 0.04, tz), (0, deck + 0.05, tz), r, C, seg=40, bevel=0.01)


# ============================================================ 車両ごと
def stowbag(x, y, z, w, h, l, C):
    """蓋と留め帯のある雑具箱（x, y, z は中心）"""
    box((x, y, z), (w, h, l), C, bevel=0.022)
    box((x, y + h / 2, z), (w + 0.02, 0.035, l + 0.02), C, bevel=0.008)
    for d in (-0.3, 0.3):
        box((x, y, z + l * d), (w + 0.014, h + 0.05, 0.04), 0x33352c, False, bevel=0.004, far=False)


def tarp_roll(p0, p1, r, C=0x6a6a48):
    """丸めた幌や網（両端の帯つき）"""
    cyl(p0, p1, r, C, False, seg=14, bevel=r * 0.35)
    for k in (0.18, 0.82):
        a = tuple(p0[i] + (p1[i] - p0[i]) * k for i in range(3))
        b = tuple(p0[i] + (p1[i] - p0[i]) * (k + 0.04) for i in range(3))
        cyl(a, b, r * 1.08, 0x33352c, False, seg=14, far=False)


def spare_links(x, y, z, n, dx, tilt):
    """前の板に掛けた予備の履帯。tilt は板の傾き（x まわり）"""
    for i in range(n):
        box((x + dx * i, y, z), (dx * 0.86, 0.075, 0.24), 0x33352c, False, rot=(tilt, 0, 0), bevel=0.012)
        box((x + dx * i, y + 0.045, z), (dx * 0.4, 0.035, 0.1), 0x33352c, False, rot=(tilt, 0, 0), bevel=0.006, far=False)


def horo():
    """四式自走砲: チハ車体に、前と横を囲う背の高い防盾と15cm榴弾砲。上と後ろは開いている"""
    C, W, tk, deck = 0x6b6a3a, 2.33, 0.33, 1.30
    tz, gunY, gunZ, muzzle = 0.15, 0.48, 0.75, 1.75
    O, M = _meta(deck, tz, gunY, gunZ, muzzle, 1.1, [[-0.9, 0, -0.55], [0.9, 1.1, 1.0]])

    def build():
        node("hull")
        gear(C, W, tk, 0.27, [1.45, 0.82, 0.24, -0.34, -0.92, -1.55], (2.25, 0.72, 0.29), (-2.35, 0.66, 0.26), (1.1, 0.0, -1.1), True, "spoke")
        tub(C, W, tk, [(2.55, 0.95), (2.1, 0.45), (-2.3, 0.45), (-2.6, 0.95)])
        side_prism([(2.6, 0.95), (1.75, deck - 0.18), (1.35, deck), (-2.5, deck), (-2.68, 0.95)], -0.98, 0.98, C, bevel=0.025)
        fenders(C, W, tk, 1.04, -2.65, 2.62)
        lamps(C, 0.82, 1.2, 2.05, 0.06, False)
        grille(0, deck, -1.35, 1.3, 6)
        # 防盾: 前面の板（砲の所は切り欠き）と両側の板。上へ行くほど少しすぼまる
        for s in (1, -1):
            side_prism([(1.3, deck), (1.02, deck + 1.1), (0.05, deck + 1.1), (-0.55, deck + 0.55), (-0.55, deck)], s * 0.86, s * 0.91, C, bevel=0.008)
            box((s * 0.62, deck + 0.55, 1.17), (0.5, 1.13, 0.045), C, rot=(-0.25, 0, 0))
            bolts([(s * 0.83, deck + k * 0.24, 1.34 - k * 0.06) for k in range(1, 5)], 0.022, C, (0, 0.25, 1))
            bolts([(s * 0.91, deck + 0.08, 1.1 - k * 0.3) for k in range(6)], 0.022, C, (s, 0, 0))
            periscope(s * 0.6, deck + 1.1, 0.9, C)
        box((0, deck + 0.1, 1.29), (0.75, 0.2, 0.045), C, rot=(-0.25, 0, 0))
        box((0, deck + 1.02, 1.05), (0.75, 0.16, 0.045), C, rot=(-0.25, 0, 0))
        shells(-0.7, deck, -0.7, 4, 2, 0.075, 0.45)
        cyl((1.06, 1.17, -0.75), (1.06, 1.17, -1.9), 0.1, 0x4a3a28, False, seg=14, bevel=0.03)             # 右の消音器
        for z in (-0.95, -1.7):
            box((1.06, 1.09, z), (0.12, 0.07, 0.06), C, bevel=0.008)
        stowbag(-1.06, 1.17, -1.2, 0.2, 0.22, 0.9, C)
        stowbag(-1.06, 1.14, 0.2, 0.2, 0.16, 0.5, C)
        tarp_roll((-0.7, deck + 0.11, -2.25), (0.7, deck + 0.11, -2.25), 0.12)
        spare_links(-0.36, 1.09, 2.2, 5, 0.18, 0.2)
        pedestal(C, gunY, gunZ)
        cradle(C, 0.11, 0.9, (-0.27, 0.24))
        node("gun")
        cyl((0, 0, 0.15), (0, 0, 0.62), 0.22, C, seg=18, bevel=0.02)
        barrel(C, muzzle, 0.115, sleeve=0.55, start=0.5)
    return O, M, build


def _m3_hull(C, W, tk, deck, nose_round=True):
    """M3/M4系の下回り（M7・セクストン）"""
    gear(C, W, tk, 0.27, [1.75, 1.05, 0.25, -0.45, -1.25, -1.95], (2.55, 0.76, 0.34), (-2.6, 0.7, 0.3), (), True, "spoke", True, 0.15)
    tub(C, W, tk, [(2.5, 0.95), (2.0, 0.48), (-2.5, 0.48), (-2.75, 1.05)])
    if nose_round:                                              # 丸い変速機カバー
        for z0, y0, z1, y1 in ((2.5, 0.62, 2.86, 0.82), (2.86, 0.82, 2.86, 1.05), (2.86, 1.05, 2.5, 1.26)):
            solid([(x, y0, z0) for x in (-0.95, 0.95)] + [(x, y0 - 0.001, z0 - 0.35) for x in (0.95, -0.95)],
                  [(x, y1, z1) for x in (-0.95, 0.95)] + [(x, y1, z1 - 0.35) for x in (0.95, -0.95)], C, bevel=0.04)
        bolts([(x * 0.14, 1.13, 2.76) for x in range(-6, 7)], 0.026, C, (0, 0.6, 0.8))
    for s in (1, -1):
        lathe_x((s * 0.55, 0.78, 2.82), [(0.03, -0.02), (0.08, -0.02), (0.08, 0.02), (0.03, 0.02)], STEEL, False, 12)


def m7():
    """M7 プリースト: 屋根のない大きな戦闘室と、右前に突き出た丸い機銃座（説教壇）。105mm は車体の右寄り"""
    C, W, tk, deck = 0x555a32, 2.87, 0.42, 1.55
    tz, gunY, gunZ, muzzle = 0.55, 0.35, 0.55, 2.3
    O, M = _meta(deck, tz, gunY, gunZ, muzzle, 0.85, [[-1.4, 0, -2.9], [1.4, 0.85, 1.25]])

    def build():
        node("hull")
        _m3_hull(C, W, tk, deck)
        fenders(C, W, tk, 1.18, -2.8, 2.55)
        for s in (1, -1):
            side_prism([(2.55, 1.2), (1.75, deck), (-2.85, deck), (-2.85, 1.2)], s * 0.95, s * 1.36, C, bevel=0.02)
        side_prism([(2.55, 1.2), (1.75, deck), (1.5, deck), (1.5, 1.2)], -0.96, 0.96, C, bevel=0.02)
        box((0, 1.14, -0.6), (1.95, 0.08, 4.4), C)                                             # 戦闘室の床
        lamps(C, 1.12, 1.62, 2.15)
        # 側面の板。右(-x)は機銃座の後ろから、左は前まで
        side_prism([(1.6, deck), (1.25, deck + 0.75), (-1.6, deck + 0.75), (-1.75, deck + 0.45), (-2.85, deck + 0.45), (-2.85, deck)], 1.3, 1.36, C, bevel=0.01)
        side_prism([(0.4, deck), (0.4, deck + 0.75), (-1.6, deck + 0.75), (-1.75, deck + 0.45), (-2.85, deck + 0.45), (-2.85, deck)], -1.36, -1.3, C, bevel=0.01)
        box((0, deck + 0.22, -2.83), (2.7, 0.45, 0.05), C)
        box((0, (1.14 + deck) / 2, -2.83), (2.7, deck - 1.12, 0.05), C)                          # 後ろ板の下段
        # 走行時の砲身受け（A字）と、前の板の予備履帯、後ろの幌と荷物
        for s in (1, -1):
            tube([(0.35 + s * 0.28, 1.42, 2.08), (0.35, deck + 0.22, 1.95)], 0.035, C, True)
            stowbag(s * 1.45, deck + 0.14, -1.2, 0.18, 0.26, 0.7, C)
            bolts([(s * 1.362, deck + 0.08, 1.2 - i * 0.24) for i in range(12) if s > 0 or i > 3], 0.018, C, (s, 0, 0), 0.012)
        spare_links(-0.86, 1.37, 2.22, 4, 0.19, 0.41)
        tarp_roll((-1.1, deck + 0.56, -2.8), (1.1, deck + 0.56, -2.8), 0.13)
        box((0.62, deck + 0.3, 1.55), (1.3, 0.62, 0.05), C, rot=(-0.45, 0, 0))                  # 前の板（左）
        # 説教壇と M2 機銃
        cyl((-0.86, deck - 0.1, 0.95), (-0.86, deck + 0.95, 0.95), 0.52, C, seg=24, bevel=0.02)
        cyl((-0.86, deck + 0.86, 0.95), (-0.86, deck + 0.96, 0.95), 0.43, BLACK, False, seg=24)
        lathe_x((-0.86, deck + 1.0, 0.95), [(0.0, 0)] * 0 + [(0.02, -0.02), (0.05, -0.02), (0.05, 0.02), (0.02, 0.02)], STEEL, False, 8)
        mg(-0.86, deck + 0.92, 1.25, length=1.3)
        shells(0.55, 1.18, -0.6, 4, 5)
        shells(-1.05, 1.18, -0.6, 4, 5)
        for s in (1, -1):
            box((s * 1.4, deck + 0.3, -2.3), (0.08, 0.3, 0.8), C, bevel=0.02)                    # 雑具箱
        pedestal(C, gunY, gunZ)
        cradle(C, 0.08, 1.2, (0.17, -0.3))
        node("gun")
        box((0, 0.02, 0.45), (0.62, 0.5, 0.08), C, bevel=0.03)                                  # 防盾
        barrel(C, muzzle, 0.085, sleeve=0.3, start=0.45)
    return O, M, build


def sexton():
    """セクストン: M7 に似た屋根なし車体。機銃座はなく、側面がまっすぐ高い。25ポンド砲（制退器つき）は左寄り"""
    C, W, tk, deck = 0x575536, 2.72, 0.4, 1.5
    tz, gunY, gunZ, muzzle = 0.45, 0.45, 0.6, 2.5
    O, M = _meta(deck, tz, gunY, gunZ, muzzle, 0.95, [[-1.32, 0, -3.2], [1.32, 0.95, 1.3]])

    def build():
        node("hull")
        _m3_hull(C, W, tk, deck)
        fenders(C, W, tk, 1.16, -2.8, 2.55)
        side_prism([(2.55, 1.18), (1.55, deck), (1.3, deck), (1.3, 1.18)], -0.92, 0.92, C)
        for s in (1, -1):
            side_prism([(2.55, 1.18), (1.7, deck + 0.3), (1.15, deck + 0.9), (-2.75, deck + 0.9), (-2.8, 1.18)], s * 1.26, s * 1.32, C, bevel=0.01)
            slats(C, s * 1.335, deck, -2.7, 0.9, 0.82, 4)
            box((s * 0.7, deck + 0.42, 1.52), (1.05, 0.85, 0.05), C, rot=(-0.55, 0, 0))             # 前の傾いた板（砲の左右）
            lamps(C, 1.12, 1.55, 2.1) if s > 0 else None
        box((0, 1.14, -0.8), (1.9, 0.08, 4.0), C)
        box((0, deck + 0.45, -2.78), (2.6, 0.9, 0.05), C)
        box((0, (1.14 + deck) / 2, -2.78), (2.6, deck - 1.12, 0.05), C)
        for s in (1, -1):
            stowbag(s * 1.42, deck + 0.22, -2.25, 0.2, 0.36, 0.7, C)
            stowbag(s * 1.4, deck + 0.18, 0.35, 0.16, 0.28, 0.55, C)
            for i in range(2):
                box((s * (0.55 + i * 0.22), deck + 0.15, -2.89), (0.18, 0.42, 0.17), 0x55603a, False, bevel=0.035)
            box((s * 0.66, deck - 0.08, -2.88), (0.5, 0.05, 0.2), C, bevel=0.008)
            bolts([(s * 1.322, deck + 0.84, 0.9 - i * 0.28) for i in range(13)], 0.016, C, (s, 0, 0), 0.012)
        tarp_roll((-1.15, deck + 1.0, -2.78), (1.15, deck + 1.0, -2.78), 0.12)
        spare_links(-0.38, 1.38, 2.08, 5, 0.19, 0.4)
        shells(-1.05, 1.18, -1.3, 5, 4, 0.055, 0.36)
        shells(0.45, 1.18, -1.3, 5, 4, 0.055, 0.36)
        mg(-1.2, deck + 0.9, -1.6, length=0.9)
        pedestal(C, gunY, gunZ)
        cradle(C, 0.07, 1.1, (-0.24,))
        node("gun")
        box((0, 0.0, 0.4), (0.52, 0.42, 0.1), C, bevel=0.03)
        barrel(C, muzzle, 0.072, "double", sleeve=0.3, start=0.4)
    return O, M, build


def isu152():
    """ISU-152: IS 系の車体の前寄りに、傾いた厚い固定戦闘室。右寄りの太い防盾と大きな制退器の152mm"""
    C, W, tk, deck = 0x46522e, 3.07, 0.6, 1.3
    tz, gunY, gunZ, muzzle = 0.9, 0.55, 1.35, 3.75
    O, M = _meta(deck, tz, gunY, gunZ, muzzle, 1.15, [[-1.45, 0, -1.55], [1.45, 1.15, 1.35]])

    def build():
        node("hull")
        gear(C, W, tk, 0.3, [2.15, 1.38, 0.6, -0.18, -0.95, -1.75], (2.85, 0.75, 0.3), (-2.8, 0.72, 0.34), (1.6, 0.2, -1.3), False, "dish", False, 0.16)
        tub(C, W, tk, [(3.05, 0.95), (2.55, 0.45), (-2.9, 0.45), (-3.2, 0.95)])
        side_prism([(3.1, 0.95), (2.35, deck), (-3.15, deck), (-3.32, 0.95)], -1.12, 1.12, C, bevel=0.03)
        fenders(C, W, tk, 1.14, -3.2, 2.9)
        for i in range(8):                                                                       # 車体前の予備履帯
            box((-0.84 + i * 0.24, 1.0, 3.02), (0.2, 0.28, 0.1), TRACK, False, rot=(-0.75, 0, 0))
        # 戦闘室: 前面と側面が傾く
        solid([(-1.45, deck - 0.08, 2.3), (1.45, deck - 0.08, 2.3), (1.45, deck - 0.08, -0.65), (-1.45, deck - 0.08, -0.65)],
              [(-1.12, deck + 1.15, 1.8), (1.12, deck + 1.15, 1.8), (1.18, deck + 1.15, -0.6), (-1.18, deck + 1.15, -0.6)], C, bevel=0.05)
        for s in (1, -1):
            cyl((s * 1.3, deck + 0.35, -0.75), (s * 1.3, deck + 0.35, -2.05), 0.2, C, seg=18, bevel=0.03)   # 外付けの燃料タンク
            for z in (-1.0, -1.8):
                box((s * 1.2, deck + 0.08, z), (0.22, 0.18, 0.1), C, bevel=0.012)
            tube([(s * 1.38, deck + 0.1, 0.9), (s * 1.27, deck + 0.75, 0.9), (s * 1.27, deck + 0.75, -0.1), (s * 1.38, deck + 0.1, -0.1)], 0.018, C, True)
            box((s * 1.0, deck + 0.9, 2.0), (0.14, 0.12, 0.08), C)
        hatch(0.55, deck + 1.15, 0.35, 0.32, C)
        hatch(-0.55, deck + 1.15, -0.1, 0.32, C)
        cupola(-0.6, deck + 1.15, 0.85, 0.3, 0.1, C)
        periscope(0.55, deck + 1.15, 1.3, C)
        grille(0, deck, -1.1, 1.7, 7)
        for s in (1, -1):
            # 戦闘室の手すりと吊り環、車体の上の物入れ、曳航索
            for z in (1.35, -0.25):
                tube([(s * 1.15, deck + 1.13, z - 0.1), (s * 1.17, deck + 1.24, z - 0.05), (s * 1.17, deck + 1.24, z + 0.05), (s * 1.15, deck + 1.13, z + 0.1)], 0.022, STEEL, True)
            stowbag(s * 1.32, 1.27, -2.6, 0.34, 0.22, 0.8, C)
            stowbag(s * 1.32, 1.27, 2.35, 0.3, 0.18, 0.55, C)
            tube([(s * 0.75, 0.985, 3.08), (s * 1.0, deck - 0.005, 2.42), (s * 1.04, deck + 0.04, -2.6)], 0.028, 0x3a3a34, False)
        box((-0.62, deck + 0.65, 2.07), (0.2, 0.12, 0.08), C, rot=(-0.4, 0, 0), bevel=0.02)              # 覗き窓
        box((-0.62, deck + 0.66, 2.11), (0.14, 0.035, 0.012), BLACK, False, rot=(-0.4, 0, 0), bevel=0, far=False)
        for s in (1, -1):
            cyl((s * 0.62, deck, -2.5), (s * 0.62, deck + 0.05, -2.5), 0.36, C, seg=18)
        lamps(C, 0.95, 1.4, 2.65, 0.08)
        pedestal(C, gunY, 0.9, 0.3, False)
        node("gun")
        lathe_x((0, 0, 0.0), [(0.3, -0.42), (0.42, -0.3), (0.42, 0.3), (0.3, 0.42)], C, True, 20)        # かまぼこ形の防盾
        box((0, 0, 0.2), (0.8, 0.62, 0.34), C, bevel=0.14)
        cyl((0, 0, 0.3), (0, 0, 0.95), 0.24, C, seg=20, bevel=0.03)
        barrel(C, muzzle, 0.12, "slot", sleeve=0.5, start=0.85)
    return O, M, build


def hummel():
    """フンメル: III/IV号の車体に8個の小さい転輪。後ろ6割が屋根のない大きな囲い。150mm は制退器なし、車体中央の上"""
    C, W, tk, deck = 0xa58f56, 2.97, 0.4, 1.45
    tz, gunY, gunZ, muzzle = -0.25, 0.7, 0.7, 4.0
    O, M = _meta(deck, tz, gunY, gunZ, muzzle, 1.35, [[-1.42, 0, -2.95], [1.42, 1.35, 1.15]])

    def build():
        node("hull")
        gear(C, W, tk, 0.235, [2.3, 1.8, 1.0, 0.5, -0.3, -0.8, -1.6, -2.1], (2.95, 0.78, 0.36), (-2.95, 0.68, 0.3), (2.0, 0.7, -0.6, -1.9), True, "disc", False, 0.14)
        for s in (1, -1):
            for m in (2.05, 0.75, -0.55, -1.85):
                box((s * (W / 2 - 0.06), 0.55, m), (0.08, 0.16, 0.7), C, bevel=0.03)                  # 板ばねの台車
        tub(C, W, tk, [(3.1, 0.95), (2.65, 0.45), (-2.9, 0.45), (-3.2, 0.95)])
        side_prism([(3.15, 0.95), (3.0, 1.22), (2.3, deck), (-3.2, deck), (-3.3, 0.95)], -1.05, 1.05, C, bevel=0.025)
        fenders(C, W, tk, 1.2, -3.35, 3.2)
        # 左前の操縦室の張り出し
        side_prism([(2.55, deck), (2.25, deck + 0.3), (1.5, deck + 0.3), (1.5, deck)], 0.25, 1.0, C)
        box((0.62, deck + 0.15, 2.45), (0.5, 0.1, 0.05), GLASS, False, rot=(-0.75, 0, 0))
        hatch(-0.6, deck, 2.0, 0.28, C)
        # 上部の囲い: 前は傾き、側面は上がやや内側
        for s in (1, -1):
            solid([(s * 1.42, deck - 0.2, 1.3), (s * 1.42, deck - 0.2, -3.2), (s * 1.34, deck - 0.2, -3.2), (s * 1.34, deck - 0.2, 1.3)],
                  [(s * 1.34, deck + 1.35, 0.55), (s * 1.34, deck + 1.35, -3.05), (s * 1.27, deck + 1.35, -3.05), (s * 1.27, deck + 1.35, 0.55)], C, bevel=0.008)
            side_prism([(1.3, deck - 0.2), (0.55, deck + 1.35), (0.5, deck + 1.35), (1.22, deck - 0.2)], s * 0.42, s * 1.36, C, bevel=0.006)
            for i in range(5):                                                                     # 側面後ろの吸気の切れ目
                box((s * 1.4, deck + 0.35 + i * 0.1, -1.0), (0.03, 0.045, 0.75), BLACK, False)
        box((0, deck + 0.5, -3.1), (2.7, 1.45, 0.05), C, rot=(0.07, 0, 0))
        box((0, deck + 0.1, 1.12), (0.9, 0.45, 0.04), C, rot=(-0.45, 0, 0))
        for s in (1, -1):
            # 側面の板の分割線と鋲、泥よけの上の工具と箱
            side_x = lambda y: 1.42 - 0.08 * (y - (deck - 0.2)) / 1.55
            for z in (0.2, -2.0):
                box((s * side_x(deck + 0.5), deck + 0.5, z), (0.018, 1.35, 0.035), C, rot=(0, 0, s * 0.052), bevel=0.003, far=False)
            for y in (deck - 0.05, deck + 1.18):
                bolts([(s * side_x(y), y, 0.35 - i * 0.28) for i in range(12)], 0.02, C, (s, 0, 0), 0.014)
            tube([(s * 1.42, 1.27, 0.9), (s * 1.42, 1.27, -0.1)], 0.03, 0x5a4028, False)
            box((s * 1.42, 1.27, -0.2), (0.05, 0.1, 0.2), 0x33352c, False, bevel=0.008)
            stowbag(s * 1.43, 1.32, 2.0, 0.1, 0.2, 0.6, C)
        box((1.44, 1.35, -1.9), (0.09, 0.2, 0.5), 0x33352c, False, bevel=0.018)                     # ジャッキの台
        cyl((0.0, deck + 0.25, -3.13), (0.0, deck + 0.25, -3.27), 0.36, RUBBER, False, seg=24, bevel=0.03)   # 後ろの予備転輪
        cyl((0.0, deck + 0.25, -3.27), (0.0, deck + 0.25, -3.31), 0.24, C, seg=24, bevel=0.012)
        spare_links(-0.4, 1.2, 2.98, 5, 0.2, 0.95)
        shells(-1.15, deck, -1.9, 3, 4, 0.08, 0.3)
        shells(0.55, deck, -1.9, 3, 4, 0.08, 0.3)
        lamps(C, 1.15, 1.42, 2.6, 0.07, False)
        pedestal(C, gunY, gunZ, 0.38)
        cradle(C, 0.11, 1.5, (-0.3, 0.22))
        node("gun")
        box((0, 0.02, 0.55), (0.82, 0.75, 0.08), C, bevel=0.03)
        barrel(C, muzzle, 0.11, sleeve=0.4, start=0.55)
    return O, M, build


def gpf194():
    """194mm GPF 自走砲（サン・シャモン）: 低い箱形の履帯枠の上に、長い194mm砲がむき出し。囲いも屋根もない"""
    C, W, tk, deck = 0x5c6338, 2.6, 0.42, 1.25
    tz, gunY, gunZ, muzzle = -0.9, 0.75, 0.5, 5.6
    O, M = _meta(deck, tz, gunY, gunZ, muzzle, 1.0, [[-0.75, 0, -1.3], [0.75, 1.05, 1.3]])

    def build():
        node("hull")
        gear(C, W, tk, 0.19, [2.3, 1.85, 1.4, 0.95, 0.5, 0.05, -0.4, -0.85, -1.3, -1.75, -2.2], (2.95, 0.6, 0.38), (-2.95, 0.55, 0.33), (), False, "disc", False, 0.2)
        for s in (1, -1):
            x = s * (W / 2 + 0.02)
            side_prism([(2.7, 0.55), (2.5, 0.95), (-2.6, 0.95), (-2.8, 0.55), (-2.5, 0.42), (2.4, 0.42)], x - 0.03, x + 0.03, C, bevel=0.01)   # 転輪を覆う側板
            bolts([(s * (W / 2 + 0.05), 0.82, 2.3 - i * 0.42) for i in range(12)], 0.035, C, (s, 0, 0))
        tub(C, W, tk, [(3.0, 0.9), (2.7, 0.5), (-2.9, 0.5), (-3.1, 0.9)])
        side_prism([(3.1, 0.9), (3.0, deck - 0.1), (-3.2, deck - 0.1), (-3.2, 0.9)], -W / 2 + 0.03, W / 2 - 0.03, C)
        box((0, deck - 0.02, 0), (W - 0.1, 0.08, 6.2), C)
        for s in (1, -1):                                                                       # 手すり
            for z in (-2.9, -1.8, -0.7, 0.4, 1.5, 2.6):
                tube([(s * 1.2, deck, z), (s * 1.2, deck + 0.7, z)], 0.022, C, True)
            tube([(s * 1.2, deck + 0.7, -2.9), (s * 1.2, deck + 0.7, 2.6)], 0.022, C, True)
        box((0, deck + 0.35, 2.55), (1.1, 0.7, 0.75), C, bevel=0.1)                                # 前の巻き上げ機の箱
        cyl((0.53, deck + 0.4, 2.55), (0.68, deck + 0.4, 2.55), 0.2, C, seg=18, bevel=0.03)
        for s in (1, -1):
            box((s * 0.6, 0.5, -3.35), (0.5, 0.5, 0.1), STEEL, False, rot=(-0.4, 0, 0))             # 駐鋤
            box((s * 0.6, 0.85, -3.2), (0.12, 0.12, 0.55), C, rot=(-0.6, 0, 0))
        node("turret")
        for s in (1, -1):                                                                        # 大きな三角の砲架
            side_prism([(1.3, 0.0), (0.75, gunY + 0.22), (0.2, gunY + 0.22), (-1.2, 0.0)], s * 0.34, s * 0.46, C)
            cyl((s * 0.44, gunY, gunZ), (s * 0.56, gunY, gunZ), 0.13, C, seg=14, bevel=0.02)
        box((0, 0.1, 0), (1.0, 0.2, 2.4), C)
        cradle(C, 0.15, 2.4, (-0.42, 0.33))
        node("hull")
        for s in (1, -1):
            # 履帯枠の側板: へこんだ点検口、縦の帯板と鋲
            xo = s * (W / 2 + 0.05)
            for z in (1.35, 0.25, -0.85):
                box((xo, 0.72, z), (0.02, 0.28, 0.82), 0x464c2c, False, bevel=0.006)
            for z in (1.95, 0.8, -0.3, -1.4, -2.05):
                box((xo + s * 0.015, 0.75, z), (0.045, 0.52, 0.09), C, bevel=0.008)
                bolts([(xo + s * 0.04, 0.55 + i * 0.13, z) for i in range(4)], 0.028, C, (s, 0, 0), 0.018)
            bolts([(s * (W / 2 - 0.02), deck - 0.02, 2.9 - i * 0.3) for i in range(20)], 0.022, C, (s, 0, 0), 0.014)
            box((s * 0.85, deck + 0.17, 1.9), (0.5, 0.32, 0.62), C, bevel=0.03)                     # 道具箱
        cyl((-0.7, deck + 0.27, -2.75), (0.7, deck + 0.27, -2.75), 0.25, C, seg=20, bevel=0.02)       # 後ろの巻き上げ胴
        for x in (-0.72, 0.0, 0.72):
            cyl((x - 0.03, deck + 0.27, -2.75), (x + 0.03, deck + 0.27, -2.75), 0.31, STEEL, False, seg=20)
        for s in (1, -1):
            box((s * 0.8, deck + 0.13, -2.75), (0.08, 0.3, 0.3), C, bevel=0.01)
        node("turret")
        ring = [(0.62, gunY - 0.1 + 0.18 * math.sin(k * math.tau / 14), -0.75 + 0.18 * math.cos(k * math.tau / 14)) for k in range(15)]
        for a, b in zip(ring, ring[1:]):
            tube([a, b], 0.018, STEEL, False)
        tube([(0.4, gunY - 0.1, -0.75), (0.62, gunY - 0.1, -0.75)], 0.035, STEEL, False)
        for a, b in (((0.62, gunY - 0.28, -0.75), (0.62, gunY + 0.08, -0.75)), ((0.62, gunY - 0.1, -0.93), (0.62, gunY - 0.1, -0.57))):
            tube([a, b], 0.016, STEEL, False)
        node("gun")
        barrel(C, muzzle, 0.145, sleeve=0.42, start=0.3)
    return O, M, build


def f3():
    """AMX-13 F3: AMX-13 の車体の後ろに155mm砲がむき出し。前の傾斜板に寝かせた予備転輪、砲の上下の復座筒、後端に大きな駐鋤2枚"""
    C, W, tk, deck = 0x4a5533, 2.7, 0.36, 1.3
    tz, gunY, gunZ, muzzle = -1.55, 0.6, 0.35, 4.5
    O, M = _meta(deck, tz, gunY, gunZ, muzzle, 0.85, [[-0.7, 0, -0.9], [0.7, 0.9, 0.9]])

    def build():
        node("hull")
        gear(C, W, tk, 0.33, [1.45, 0.68, -0.09, -0.86, -1.65], (2.15, 0.72, 0.3), (-2.3, 0.62, 0.26), (1.05, 0.0, -1.1), True, "disc", False, 0.15)
        tub(C, W, tk, [(2.4, 0.98), (2.0, 0.45), (-2.2, 0.45), (-2.4, 0.95)])
        side_prism([(2.44, 0.98), (2.44, 1.02), (1.55, deck), (-2.4, deck), (-2.44, 0.98)], -1.3, 1.3, C, bevel=0.025)
        fenders(C, W, tk, 1.0, -2.45, 2.45)
        lamps(C, 1.0, 1.28, 1.95)
        hatch(0.62, deck, 1.15, 0.26, C)
        for i in (-1, 0, 1):
            periscope(0.62 + i * 0.22, deck, 1.48, C)
        grille(-0.6, deck, 1.25, 0.75, 5)
        # 前の傾斜板に寝かせて積んだ予備転輪
        def gy(z):
            return 1.02 + (2.44 - z) * 0.28 / 0.89
        cyl((0, gy(1.98) - 0.02, 1.98), (0, gy(1.98) + 0.09, 2.015), 0.33, RUBBER, False, seg=28, bevel=0.02)
        cyl((0, gy(1.98) + 0.08, 2.012), (0, gy(1.98) + 0.115, 2.023), 0.22, C, seg=28, bevel=0.012)
        cyl((0, gy(1.98) + 0.11, 2.022), (0, gy(1.98) + 0.15, 2.035), 0.07, C, seg=14)
        for s in (1, -1):
            box((s * 0.85, 0.72, 2.28), (0.12, 0.16, 0.16), C, bevel=0.025)
            # 弾薬と乗員の箱（蓋、留め具、取っ手の手すり）
            box((s * 1.05, deck + 0.17, -0.2), (0.44, 0.38, 1.6), C, bevel=0.03)
            box((s * 1.05, deck + 0.37, -0.2), (0.48, 0.04, 1.64), C, bevel=0.01)
            for z in (-0.75, -0.2, 0.35):
                box((s * 1.28, deck + 0.22, z), (0.03, 0.14, 0.07), C, bevel=0.006, far=False)
            bolts([(s * 1.272, deck + 0.05, -0.9 + i * 0.2) for i in range(8)], 0.018, C, (s, 0, 0), 0.014)
            tube([(s * 1.22, deck + 0.38, 0.55), (s * 1.22, deck + 0.64, 0.3), (s * 1.22, deck + 0.64, -0.9), (s * 1.22, deck + 0.38, -0.95)], 0.018, C, True)
            # 後ろの大きな駐鋤（腕と、爪の付いた板）
            box((s * 0.78, 0.82, -2.72), (0.18, 0.22, 0.85), C, rot=(-0.55, 0, 0), bevel=0.025)
            box((s * 0.78, 0.55, -3.08), (0.74, 0.8, 0.1), C, rot=(-0.3, 0, 0), bevel=0.03)
            for dx in (-0.3, 0.0, 0.3):
                side_prism([(-3.02, 0.2), (-3.26, 0.04), (-3.14, 0.22)], s * 0.78 + dx - 0.05, s * 0.78 + dx + 0.05, C, bevel=0.008, far=False)
            cyl((s * 0.6, 1.08, -2.38), (s * 0.72, 0.7, -2.95), 0.055, STEEL, False, seg=10)
            box((s * 1.0, 1.06, -2.46), (0.16, 0.14, 0.08), C, bevel=0.012)
        box((0, 0.55, -3.06), (0.9, 0.14, 0.1), C, rot=(-0.3, 0, 0), bevel=0.02)
        # 走行時の砲身受け
        top = deck + gunY - 0.14
        for s in (1, -1):
            tube([(s * 0.5, gy(2.25) - 0.03, 2.25), (s * 0.12, top, 2.05)], 0.032, C)
            box((s * 0.5, gy(2.25), 2.25), (0.13, 0.08, 0.13), C, bevel=0.012)
            box((s * 0.14, top + 0.07, 2.05), (0.05, 0.19, 0.11), C, bevel=0.01)
        box((0, top - 0.01, 2.05), (0.32, 0.06, 0.12), C, bevel=0.01)
        node("turret")
        cyl((0, -0.06, 0), (0, 0.14, 0), 0.62, C, seg=28, bevel=0.02)
        bolts([(math.sin(a) * 0.55, 0.14, math.cos(a) * 0.55) for a in (i * math.pi / 8 for i in range(16))], 0.022, C)
        for s in (1, -1):
            side_prism([(0.7, 0.1), (0.5, gunY + 0.18), (0.15, gunY + 0.18), (-0.55, 0.1)], s * 0.25, s * 0.36, C, bevel=0.015)
            cyl((s * 0.34, gunY, gunZ), (s * 0.46, gunY, gunZ), 0.12, STEEL, False, seg=14)
            cyl((s * 0.44, 0.2, -0.3), (s * 0.38, gunY - 0.08, 0.05), 0.065, C, seg=12)
        box((0.56, 0.5, 0.05), (0.2, 0.26, 0.24), C, bevel=0.035)                                  # 照準器
        box((0.56, 0.27, 0.02), (0.06, 0.3, 0.06), C, bevel=0.0)
        lathe_x((-0.44, 0.42, 0.1), [(0.12, -0.015), (0.17, -0.015), (0.17, 0.015), (0.12, 0.015)], STEEL, False, 16)   # 俯仰ハンドル
        cradle(C, 0.11, 1.9, (-0.32, 0.26))
        node("gun")
        for x in (-0.19, 0.19):
            cyl((x, 0.2, -0.75), (x, 0.2, 1.35), 0.085, C, seg=14, bevel=0.012)
            cyl((x, 0.2, 1.35), (x, 0.2, 1.65), 0.045, STEEL, False, seg=10)
        box((0, 0.13, 1.62), (0.52, 0.22, 0.09), C, bevel=0.018)
        barrel(C, muzzle, 0.108, "double", sleeve=0.45, start=0.3)
    return O, M, build


def _m109_hull(C, W, tk, deck, lock):
    """M109 系の車体: 前が斜めに切れた浅い箱、7個の転輪。lock は砲身固定具の受けの高さ"""
    gear(C, W, tk, 0.3, [1.85, 1.22, 0.59, -0.04, -0.67, -1.3, -1.93], (2.6, 0.78, 0.33), (-2.6, 0.62, 0.28), (), True, "dish", False, 0.15)
    tub(C, W, tk, [(2.9, 1.05), (2.25, 0.46), (-2.6, 0.46), (-2.9, 0.95)])
    side_prism([(3.08, 1.05), (2.2, deck), (-3.1, deck), (-3.1, 0.95), (-2.9, 0.92), (2.9, 0.92)], -W / 2 + 0.05, W / 2 - 0.05, C, bevel=0.03)
    hatch(0.75, deck, 1.85, 0.27, C)
    for i in (-1, 0, 1):
        periscope(0.75 + i * 0.2, deck, 2.14, C)
    grille(-0.6, deck, 2.0, 0.85, 6)
    for s in (1, -1):
        # 側面の分割線、鋲、取っ手
        x = s * (W / 2 - 0.05)
        for z in (1.5, 0.1, -1.3, -2.5):
            box((x + s * 0.004, 1.21, z), (0.012, 0.55, 0.025), BLACK, False, bevel=0, far=False)
        bolts([(x, y, 2.5 - i * 0.24) for i in range(23) for y in (0.98, deck - 0.07) if y < 1.2 or i >= 2], 0.018, C, (s, 0, 0), 0.014)
        tube([(x, 1.22, 0.9), (x + s * 0.05, 1.22, 0.86), (x + s * 0.05, 1.22, 0.54), (x, 1.22, 0.5)], 0.012, C, True)
        # 前の角の丸い前照灯の箱と保護枠
        box((s * 1.28, 1.2, 2.86), (0.34, 0.26, 0.28), C, bevel=0.07)
        lamp(s * 1.28, 1.21, 3.02, 0.085)
        tube([(s * 1.06, 1.12, 3.04), (s * 1.06, 1.38, 2.98), (s * 1.5, 1.38, 2.98), (s * 1.5, 1.12, 3.04)], 0.014, C, True)
        box((s * 0.6, 0.86, 2.97), (0.1, 0.18, 0.14), C, bevel=0.025)
        box((s * 1.12, 0.85, -3.14), (0.5, 0.55, 0.06), C, bevel=0.015)                            # 後ろの駐鋤（たたんだ状態）
        tube([(s * 1.36, 1.06, -3.14), (s * 1.12, 0.9, -3.2)], 0.035, C)
        box((s * 1.32, deck - 0.12, -3.13), (0.2, 0.16, 0.06), C, bevel=0.012)
    box((0, 1.05, -3.14), (1.0, 0.9, 0.05), C, bevel=0.02)                                         # 後ろの扉
    for y in (0.75, 1.3):
        box((-0.46, y, -3.175), (0.1, 0.14, 0.04), C, bevel=0.008, far=False)
    tube([(0.3, 1.0, -3.17), (0.3, 1.0, -3.22), (0.3, 1.2, -3.22), (0.3, 1.2, -3.17)], 0.012, C, True)
    box((0.35, 1.0, 3.07), (0.4, 0.11, 0.04), WHITE, False, bevel=0, far=False)
    cable([(-1.2, 1.0, 3.04), (-0.3, 0.9, 3.12), (0.3, 0.9, 3.12), (1.2, 1.0, 3.04)])
    # 砲身固定具（前端から立つ2本の脚と受け）
    for s in (1, -1):
        tube([(s * 0.25, 1.14, 3.06), (s * 0.13, lock - 0.05, 2.62)], 0.032, C, far=True)
        tube([(s * 0.3, 1.38, 2.3), (s * 0.13, lock - 0.12, 2.65)], 0.025, C)
        box((s * 0.25, 1.15, 3.04), (0.14, 0.12, 0.12), C, bevel=0.015)
        box((s * 0.3, 1.39, 2.3), (0.13, 0.07, 0.13), C, bevel=0.012)
        box((s * 0.15, lock + 0.05, 2.62), (0.05, 0.2, 0.11), C, bevel=0.01)
    for t in (0.35, 0.7):
        y, z = 1.14 + (lock - 1.19) * t, 3.06 - 0.44 * t
        tube([(-0.25 + 0.12 * t, y, z), (0.25 - 0.12 * t, y, z)], 0.02, C)
    box((0, lock - 0.02, 2.62), (0.34, 0.05, 0.13), C, bevel=0.01)


def _m109_turret(C, deck, tz, th):
    """M109 の砲塔: 前の角を落とした丸みのある箱。側面の大きな扉、後ろのかご、背の高い車長の展望塔"""
    node("turret")
    def sec(z, w, wt, yt, ym=0.5):
        return [(w, 0.02, z), (w, ym, z), (wt, yt, z), (-wt, yt, z), (-w, ym, z), (-w, 0.02, z)]
    loft([sec(1.62, 0.92, 0.86, 0.72, 0.42), sec(1.25, 1.2, 1.02, th - 0.08), sec(0.6, 1.45, 1.26, th), sec(-1.8, 1.45, 1.28, th), sec(-1.95, 1.4, 1.24, th - 0.12)], C, True, False, 0.045)
    for s in (1, -1):
        # 側面の扉（枠、蝶番、取っ手）と小さな蓋
        box((s * 1.455, 0.27, -0.55), (0.03, 0.44, 0.9), C, bevel=0.012)
        tube([(s * 1.472, y, z) for y, z in ((0.07, -0.13), (0.47, -0.13), (0.47, -0.97), (0.07, -0.97), (0.07, -0.13))], 0.008, BLACK, far=False)
        for z in (-0.9, -0.2):
            box((s * 1.475, 0.47, z), (0.04, 0.07, 0.13), C, bevel=0.008, far=False)
        box((s * 1.49, 0.27, -0.75), (0.05, 0.07, 0.17), C, bevel=0.012, far=False)
        box((s * 1.45, 0.3, 0.3), (0.05, 0.3, 0.4), C, bevel=0.015)
        bolts([(s * 1.45, y, 0.55 - i * 0.22) for i in range(11) for y in (0.07, 0.47)], 0.018, C, (s, 0, 0), 0.014)
        bolts([(s * 1.45, y, z) for y in (0.17, 0.4) for z in (-1.55, -1.25)], 0.022, C, (s, 0, 0), 0.016)
        # 上の斜面の覗き窓の箱
        a = math.atan2(0.17, th - 0.5)
        for z in (0.25, -1.35):
            box((s * 1.37, 0.78, z), (0.1, 0.2, 0.36), C, rot=(0, 0, s * a), bevel=0.02)
            box((s * 1.43, 0.79, z), (0.012, 0.07, 0.24), GLASS, False, (0, 0, s * a), bevel=0, far=False)
        tube([(s * 1.27, th - 0.02, 0.6), (s * 1.3, th + 0.1, 0.55), (s * 1.3, th + 0.1, -1.5), (s * 1.27, th - 0.02, -1.55)], 0.015, C, True)
        # 後ろの物入れ
        box((s * 0.72, 0.5, -2.1), (1.25, 0.7, 0.3), C, bevel=0.04)
        for x in (0.4, 1.05):
            box((s * x, 0.66, -2.26), (0.07, 0.12, 0.03), BLACK, False, bevel=0, far=False)
    for y in (0.08, 0.5, 0.92):
        tube([(1.35, y, -2.2), (1.35, y, -2.4), (-1.35, y, -2.4), (-1.35, y, -2.2)], 0.018, C, True, far=(y != 0.5))
    for i in range(10):
        x = -1.35 + i * 0.3
        tube([(x, 0.92, -2.4), (x, 0.08, -2.4), (x, 0.08, -2.2)], 0.012, C, True)
    cyl((-0.7, th - 0.02, 0.15), (-0.7, th + 0.28, 0.15), 0.43, C, seg=24, bevel=0.06)             # 車長の背の高い展望塔（右）
    for i in range(6):
        a = 2 * math.pi * i / 6
        periscope(-0.7 + math.sin(a) * 0.36, th + 0.26, 0.15 + math.cos(a) * 0.36, C, a, 0.13)
    hatch(-0.7, th + 0.28, 0.15, 0.27, C)
    mg(-0.7, th + 0.36, 0.55, length=1.3)
    box((-0.7, th + 0.33, 0.52), (0.09, 0.12, 0.16), C, bevel=0.01)
    hatch(0.65, th - 0.005, -0.75, 0.32, C)
    cyl((0.72, th - 0.02, 0.35), (0.72, th + 0.16, 0.35), 0.2, C, seg=20, bevel=0.08)              # 丸い照準器の覆い
    box((0.15, th + 0.07, 0.75), (0.34, 0.16, 0.3), C, bevel=0.03)
    for x in (1.05, -1.05):
        cyl((x, th - 0.02, -1.65), (x, th + 0.12, -1.65), 0.055, C, seg=10)
        tube([(x, th + 0.12, -1.65), (x * 1.02, th + 1.2, -1.72)], 0.009, BLACK, far=False)
    for z in (-0.35, -1.25):
        weld([(-1.25, th, z), (1.25, th, z)], C, 0.008)


def _m109(C, muzzle, r, brake, extractor, mantlet=True):
    W, tk, deck = 3.15, 0.38, 1.5
    tz, gunY, gunZ, th = -0.95, 0.52, 1.5, 1.1
    O, M = _meta(deck, tz, gunY, gunZ, muzzle, th, [[-1.508, 0.02, -2.24], [1.508, 2.2, 1.655]])

    def build():
        node("hull")
        _m109_hull(C, W, tk, deck, deck + gunY - r * 1.25)
        turret_ring(C, deck, tz)
        _m109_turret(C, deck, tz, th)
        node("gun")
        box((0, 0, 0.0), (1.15, 0.7, 0.3), C, bevel=0.09)
        box((0, 0, 0.22), (0.62, 0.55, 0.22), C, bevel=0.1)
        bolts([(x, y, 0.15) for x in (-0.48, 0.48) for y in (-0.24, 0.0, 0.24)], 0.026, C, (0, 0, 1), 0.018)
        cyl((0, 0, 0.3), (0, 0, 0.85), r * 2.1, C, seg=18, bevel=0.02)
        for x in (-0.3, 0.3):
            cyl((x, 0.2, 0.2), (x, 0.2, 0.75), 0.07, C, seg=10)
            cyl((x, 0.2, 0.75), (x, 0.2, 0.95), 0.04, STEEL, False, seg=8)
        box((0, 0.15, 0.92), (0.72, 0.1, 0.07), C, bevel=0.012)
        barrel(C, muzzle, r, "window" if brake == "big" else brake, sleeve=0.3, extractor=extractor, start=0.8)
    return O, M, build


def m109():
    """M109: 短い23口径の155mm。大きな二室の制退器と、そのすぐ後ろの太い排煙器"""
    return _m109(0x4a5533, 2.75, 0.13, "big", (0.62, 0.86))


def m109g():
    """M109G: ドイツ仕様。砲が少し長く、横穴の多いドイツ式の制退器"""
    return _m109(0x5c6338, 3.3, 0.125, "slot", (0.55, 0.76))


def m109a6():
    """M109A6 パラディン: 同じ車体に、後ろへ長く張り出した大きな砲塔と39口径砲"""
    C, W, tk, deck = 0xa89668, 3.15, 0.38, 1.5
    tz, gunY, gunZ, th, muzzle = -1.0, 0.6, 1.55, 1.3, 5.4
    O, M = _meta(deck, tz, gunY, gunZ, muzzle, th, [[-1.608, 0.0, -2.61], [1.608, 2.4, 1.587]])

    def build():
        node("hull")
        _m109_hull(C, W, tk, deck, deck + gunY - 0.14)
        turret_ring(C, deck, tz)
        node("turret")
        def sec(z, w, wt, y0, yt, ym=0.8):
            return [(w, y0, z), (w, ym, z), (wt, yt, z), (-wt, yt, z), (-w, ym, z), (-w, y0, z)]
        loft([sec(1.6, 0.9, 0.84, 0.05, 0.8, 0.55), sec(1.1, 1.52, 1.3, 0.02, th - 0.1), sec(0.6, 1.55, 1.4, 0.02, th), sec(-1.75, 1.55, 1.4, 0.02, th)], C, True, False, 0.04)
        loft([sec(-1.75, 1.55, 1.4, 0.4, th), sec(-2.85, 1.55, 1.4, 0.46, th)], C, True, False, 0.04)     # 後ろへ張り出す弾庫
        for s in (1, -1):
            # 側面の扉と、外に付けた物入れ
            box((s * 1.555, 0.5, -0.3), (0.03, 0.68, 0.72), C, bevel=0.012)
            tube([(s * 1.572, y, z) for y, z in ((0.18, 0.02), (0.82, 0.02), (0.82, -0.62), (0.18, -0.62), (0.18, 0.02))], 0.008, BLACK, far=False)
            box((s * 1.585, 0.52, -0.52), (0.05, 0.08, 0.16), C, bevel=0.012, far=False)
            box((s * 1.585, 0.74, -0.95), (0.08, 0.22, 0.34), C, bevel=0.02)
            box((s * 1.59, 0.48, -0.98), (0.1, 0.32, 0.4), C, bevel=0.03)
            box((s * 1.59, 0.45, -1.45), (0.1, 0.44, 0.36), C, bevel=0.03)
            box((s * 1.575, 0.58, 0.45), (0.06, 0.34, 0.5), C, bevel=0.02)
            box((s * 1.56, 0.65, -2.3), (0.03, 0.3, 0.75), C, bevel=0.012)
            bolts([(s * 1.55, y, 0.95 - i * 0.23) for i in range(12) for y in (0.1, 0.76)], 0.018, C, (s, 0, 0), 0.014)
            bolts([(s * 1.55, y, -1.85 - i * 0.2) for i in range(6) for y in (0.52, 0.76)], 0.018, C, (s, 0, 0), 0.014)
            # 前の左右の角の張り出しと発煙弾
            box((s * 1.05, 0.72, 1.32), (0.55, 0.4, 0.34), C, rot=(-0.25, 0, 0), bevel=0.05)
            smoke(C, 1.3, th * 0.86, 1.05, 3, s)
            tube([(s * 1.38, th - 0.02, 0.4), (s * 1.41, th + 0.1, 0.35), (s * 1.41, th + 0.1, -2.5), (s * 1.38, th - 0.02, -2.55)], 0.015, C, True)
            cyl((s * 1.2, th - 0.02, -2.5), (s * 1.2, th + 0.14, -2.5), 0.055, C, seg=10)
            tube([(s * 1.2, th + 0.14, -2.5), (s * 1.22, th + 1.4, -2.56)], 0.009, BLACK, far=False)
            box((s * 0.7, 0.86, -2.9), (1.2, 0.56, 0.1), C, bevel=0.025)
        # 屋根: 車長の展望塔と防盾付きの機銃、ハッチ、機器の箱
        cyl((-0.75, th - 0.02, -0.25), (-0.75, th + 0.2, -0.25), 0.43, C, seg=24, bevel=0.04)
        hatch(-0.75, th + 0.2, -0.25, 0.3, C)
        box((-0.75, th + 0.38, 0.14), (0.6, 0.38, 0.05), C, bevel=0.015)
        mg(-0.75, th + 0.4, 0.28, length=1.3)
        box((-0.75, th + 0.4, 0.23), (0.09, 0.12, 0.18), C, bevel=0.01)
        cyl((-0.75, th + 0.15, 0.2), (-0.75, th + 0.38, 0.2), 0.045, C, seg=8)
        hatch(0.7, th - 0.005, -0.8, 0.32, C)
        box((0.65, th + 0.11, 0.35), (0.45, 0.24, 0.4), C, bevel=0.035)
        box((0.65, th + 0.12, 0.555), (0.3, 0.12, 0.012), GLASS, False, bevel=0, far=False)
        box((0.0, th + 0.05, -2.1), (2.1, 0.11, 1.0), C, bevel=0.025)
        cyl((0.2, th - 0.02, -1.3), (0.2, th + 0.42, -1.3), 0.035, C, seg=10)
        cyl((0.2, th + 0.42, -1.3), (0.2, th + 0.52, -1.3), 0.08, C, seg=12, bevel=0.02)
        for z in (0.0, -1.15):
            weld([(-1.38, th, z), (1.38, th, z)], C, 0.008)
        node("gun")
        box((0, 0, 0.0), (1.0, 0.68, 0.4), C, bevel=0.1)
        bolts([(x, y, 0.2) for x in (-0.4, 0.4) for y in (-0.22, 0.0, 0.22)], 0.026, C, (0, 0, 1), 0.018)
        cyl((0, 0, 0.2), (0, 0, 0.95), 0.25, C, seg=18, bevel=0.03)
        for x in (-0.2, 0.2):
            cyl((x, 0.22, 0.15), (x, 0.22, 0.9), 0.06, C, seg=10)
        barrel(C, muzzle, 0.11, "double", sleeve=0.35, extractor=(0.6, 0.76), start=0.9)
    return O, M, build


def t75():
    """75式: 6個の大きな転輪、後ろ寄りの背の高い六角形の砲塔。前面に角形の前照灯"""
    C, W, tk, deck = 0x46512f, 3.09, 0.4, 1.4
    tz, gunY, gunZ, th, muzzle = -1.05, 0.55, 1.45, 1.15, 4.2
    O, M = _meta(deck, tz, gunY, gunZ, muzzle, th, [[-1.478, 0.02, -2.167], [1.478, 2.15, 1.538]])

    def build():
        node("hull")
        gear(C, W, tk, 0.33, [1.9, 1.15, 0.4, -0.35, -1.1, -1.85], (2.7, 0.75, 0.33), (-2.65, 0.66, 0.29), (), True, "dish", False, 0.15)
        tub(C, W, tk, [(3.0, 1.0), (2.4, 0.45), (-2.7, 0.45), (-3.05, 0.95)])
        side_prism([(3.25, 0.98), (3.2, 1.12), (1.9, deck), (-3.25, deck), (-3.3, 0.95)], -W / 2 + 0.04, W / 2 - 0.04, C, bevel=0.035)
        for s in (1, -1):
            box((s * 1.18, 1.3, 2.62), (0.42, 0.22, 0.3), C, bevel=0.03)
            for x in (1.07, 1.28):
                cyl((s * x, 1.3, 2.77), (s * x, 1.3, 2.8), 0.085, LAMP, False, seg=12)
            box((s * 0.55, 0.9, 3.15), (0.12, 0.18, 0.14), C, bevel=0.02)
        hatch(0.72, deck, 1.45, 0.27, C)
        periscope(0.72, deck, 1.74, C)
        grille(-0.65, deck, 1.6, 0.85, 7)
        box((0, 1.0, -3.33), (1.1, 0.75, 0.05), C, bevel=0.02)
        for s in (1, -1):
            box((s * 1.18, 1.445, 2.62), (0.5, 0.05, 0.4), C, bevel=0.012)                              # 灯の庇
            box((s * 1.18, 1.54, 2.55), (0.18, 0.16, 0.18), C, bevel=0.04)
            box((s * 1.18, 1.55, 2.645), (0.12, 0.08, 0.012), GLASS, False, bevel=0, far=False)
            for z in (-2.4, -1.2, 0.0, 1.2):
                box((s * (W / 2 - 0.035), 1.17, z), (0.012, 0.44, 0.025), BLACK, False, bevel=0, far=False)
            bolts([(s * (W / 2 - 0.04), 1.3, -3.0 + i * 0.24) for i in range(20)], 0.018, C, (s, 0, 0), 0.014)
        for x in (-0.45, 0.45):
            box((x, 1.05, -3.36), (0.08, 0.6, 0.04), C, bevel=0.01, far=False)
        top = deck + gunY - 0.15
        for s in (1, -1):
            tube([(s * 0.4, 1.12, 3.15), (s * 0.13, top, 2.85)], 0.032, C)
            box((s * 0.4, 1.14, 3.14), (0.13, 0.09, 0.13), C, bevel=0.012)
            box((s * 0.15, top + 0.07, 2.85), (0.05, 0.19, 0.11), C, bevel=0.01)
        box((0, top - 0.01, 2.85), (0.34, 0.06, 0.12), C, bevel=0.01)
        turret_ring(C, deck, tz, 1.2)
        node("turret")
        plan_prism([(0.62, 1.55), (1.45, 0.55), (1.45, -1.75), (-1.45, -1.75), (-1.45, 0.55), (-0.62, 1.55)], 0.02, th, C, True,
                   [(0.55, 1.2), (1.3, 0.45), (1.3, -1.7), (-1.3, -1.7), (-1.3, 0.45), (-0.55, 1.2)], bevel=0.04)
        for s in (1, -1):
            side_details(C, 1.44, th * 0.45, -0.7, 0.85, th * 0.62, s)
            box((s * 0.62, th * 0.55, -1.95), (0.9, th * 0.6, 0.34), C, bevel=0.03)
            tube([(s * 0.2, th * 0.95, -1.9), (s * 1.05, th * 0.95, -2.15), (s * 1.05, th * 0.35, -2.15)], 0.018, C, True)   # 後ろのかご
        turret_fittings(C, 2.9, th, 3.3, 0.6, -0.65, 0.0)
        for s in (1, -1):
            box((s * 1.4, 0.5, -0.05), (0.04, 0.72, 0.62), C, rot=(0, 0, s * 0.13), bevel=0.012)
            box((s * 1.43, 0.5, 0.18), (0.05, 0.06, 0.15), C, bevel=0.01, far=False)
            bolts([(s * 1.45, 0.14, 0.4 - i * 0.22) for i in range(10)], 0.02, C, (s, 0, 0), 0.016)
            smoke(C, 1.22, th * 0.72, 0.5, 3, s)
            # 後ろの左右の高いかご
            zb = -2.18
            for y in (th * 0.72, th + 0.32):
                tube([(s * 0.25, y, -1.74), (s * 0.25, y, zb), (s * 1.15, y, zb), (s * 1.15, y, -1.74), (s * 0.25, y, -1.74)], 0.018, C, True)
            for x in (0.25, 0.55, 0.85, 1.15):
                tube([(s * x, th * 0.72, zb), (s * x, th + 0.32, zb)], 0.014, C, True)
            for x in (0.25, 1.15):
                tube([(s * x, th * 0.72, -1.74), (s * x, th + 0.32, -1.74)], 0.018, C, True)
        box((0, th * 0.62, -1.84), (1.0, 0.3, 0.22), C, bevel=0.03)
        for z in (-0.45, -1.3):
            weld([(-1.25, th, z), (1.25, th, z)], C, 0.008)
        box((0.8, th + 0.11, 0.55), (0.32, 0.22, 0.34), C, bevel=0.03)
        node("gun")
        box((0, 0, -0.05), (0.85, 0.68, 0.36), C, bevel=0.14)
        cyl((0, 0, 0.1), (0, 0, 0.9), 0.24, C, r1=0.17, seg=18, bevel=0.02)
        barrel(C, muzzle, 0.11, "window", sleeve=0.3, extractor=(0.58, 0.75), start=0.85)
    return O, M, build


def abbot():
    """FV433 アボット: 前が鋭く下がる車体に5個の転輪。後ろ寄りの丸みのある背の高い砲塔と細い105mm"""
    C, W, tk, deck = 0x44502f, 2.64, 0.34, 1.35
    tz, gunY, gunZ, th, muzzle = -0.9, 0.55, 1.2, 1.1, 3.55
    O, M = _meta(deck, tz, gunY, gunZ, muzzle, th, [[-1.257, 0.021, -2.25], [1.257, 2.1, 1.268]])

    def build():
        node("hull")
        gear(C, W, tk, 0.31, [1.45, 0.72, -0.01, -0.74, -1.5], (2.2, 0.76, 0.3), (-2.2, 0.66, 0.27), (1.0, -0.6), True, "disc", False, 0.14)
        tub(C, W, tk, [(2.35, 0.95), (1.9, 0.45), (-2.2, 0.45), (-2.5, 0.95)])
        side_prism([(2.55, 0.98), (1.1, deck), (-2.5, deck), (-2.55, 0.98)], -W / 2 + 0.04, W / 2 - 0.04, C, bevel=0.03)
        fenders(C, W, tk, 1.08, -2.55, 2.3)
        # 前の低い板に4つ並んだ前照灯
        box((0, 0.98, 2.5), (1.9, 0.26, 0.14), C, bevel=0.035)
        for x in (-0.76, -0.54, 0.54, 0.76):
            cyl((x, 0.99, 2.56), (x, 0.99, 2.59), 0.1, C, seg=16, bevel=0.012)
            cyl((x, 0.99, 2.59), (x, 0.99, 2.6), 0.075, LAMP, False, seg=14)
        box((0, 0.98, 2.575), (0.5, 0.1, 0.012), WHITE, False, bevel=0, far=False)
        for s in (1, -1):
            # 側面の物入れと分割線、鋲
            for z, ln in ((0.5, 0.8), (-1.9, 0.9)):
                box((s * (W / 2 - 0.02), 1.22, z), (0.1, 0.26, ln), C, bevel=0.03)
            bolts([(s * (W / 2 - 0.04), 1.22, 1.5 - i * 0.24) for i in range(3)], 0.018, C, (s, 0, 0), 0.014)
            tube([(s * 0.36, 1.02, 2.3), (s * 0.1, deck + gunY - 0.12, 2.0)], 0.03, C)                   # 砲身受け
            box((s * 0.12, deck + gunY - 0.08, 2.0), (0.05, 0.18, 0.1), C, bevel=0.01)
        box((0, deck + gunY - 0.13, 2.0), (0.28, 0.06, 0.11), C, bevel=0.01)
        cyl((W / 2 - 0.03, 1.22, -0.2), (W / 2 - 0.03, 1.22, -1.4), 0.12, 0x2b2e24, False, seg=16, bevel=0.03)   # 左の消音器
        for i in range(7):
            box((W / 2 + 0.085, 1.22, -0.3 - i * 0.17), (0.015, 0.17, 0.03), C, bevel=0, far=False)
        turret_ring(C, deck, tz, 1.02)
        box((0.6, 1.3, 1.45), (0.55, 0.12, 0.4), C, rot=(0.25, 0, 0), bevel=0.03)
        periscope(0.6, 1.32, 1.6, C)
        for i in range(8):                                                                          # 前面の機関室の格子
            box((-0.55, 1.335 - i * 0.022, 1.2 + i * 0.09), (0.8, 0.02, 0.04), BLACK, False, rot=(0.24, 0, 0))
        for i in range(5):
            box((-0.55 + i * 0.27, 1.14, 2.06), (0.14, 0.14, 0.09), C, rot=(0.24, 0, 0))              # 前の発煙弾の箱
        node("turret")
        side_prism([(1.3, 0.05), (1.15, th * 0.62), (0.6, th), (-1.3, th), (-1.55, th * 0.75), (-1.55, 0.02)], -1.15, 1.15, C, bevel=0.14)
        for s in (1, -1):
            side_details(C, 1.17, th * 0.45, -0.85, 0.6, th * 0.55, s)
            box((s * 0.55, th * 0.5, -1.72), (0.8, th * 0.6, 0.34), C, bevel=0.06)
            smoke(C, 1.08, th * 0.72, 0.95, 3, s)
        cyl((0, th * 0.55, -1.52), (0, th * 0.55, -1.95), 0.3, C, seg=24, bevel=0.015)                 # 後ろの丸い換気蓋
        for i in range(6):
            a = i * math.pi / 6
            tube([(math.cos(a) * 0.25, th * 0.55 + math.sin(a) * 0.25, -1.965), (-math.cos(a) * 0.25, th * 0.55 - math.sin(a) * 0.25, -1.965)], 0.012, BLACK, far=False)
        for s in (1, -1):
            box((s * 1.2, 0.42, 0.35), (0.16, 0.42, 0.55), C, bevel=0.05)                               # 側面の物入れ
            box((s * 1.19, 0.86, -0.25), (0.1, 0.22, 0.4), C, bevel=0.04)
            cyl((s * 1.12, 0.9, -1.25), (s * 1.12, 0.9, -0.55), 0.13, 0x5e5a3c, False, seg=14, bevel=0.045)   # 巻いた覆い
            for z in (-1.1, -0.7):
                cyl((s * 1.12, 0.9, z), (s * 1.12, 0.9, z - 0.05), 0.14, 0x2b2e24, False, seg=14, far=False)
            bolts([(s * 1.082, 0.1, 0.9 - i * 0.22) for i in range(10)], 0.018, C, (s, 0, 0), 0.014)
        for z in (-0.35, -0.95):
            weld([(-0.95, th, z), (0.95, th, z)], C, 0.008)
        turret_fittings(C, 2.3, th, 2.8, 0.5, -0.55, 0.1)
        node("gun")
        box((0, 0, -0.05), (0.7, 0.56, 0.3), C, bevel=0.12)
        cyl((0, 0, 0.05), (0, 0, 0.7), 0.17, C, seg=16, bevel=0.02)
        barrel(C, muzzle, 0.072, "double", sleeve=0.3, extractor=(0.45, 0.6), start=0.65)
    return O, M, build


def s2s3():
    """2S3 アカーツィヤ: 6個の転輪、中ほどの丸みのある大きな砲塔。右上に機銃つきの展望塔、前に砲の固定具"""
    C, W, tk, deck = 0x46522e, 3.25, 0.46, 1.3
    tz, gunY, gunZ, th, muzzle = -0.75, 0.55, 1.35, 1.1, 4.3
    O, M = _meta(deck, tz, gunY, gunZ, muzzle, th, [[-1.532, 0.02, -1.83], [1.533, 1.725, 1.443]])

    def build():
        node("hull")
        gear(C, W, tk, 0.33, [2.0, 1.2, 0.4, -0.45, -1.3, -2.1], (2.8, 0.72, 0.3), (-2.85, 0.68, 0.28), (1.2, -0.4, -1.7), True, "dish", False, 0.15)
        tub(C, W, tk, [(3.1, 0.95), (2.55, 0.45), (-2.9, 0.45), (-3.2, 0.95)])
        side_prism([(3.4, 0.95), (2.0, deck), (-3.4, deck), (-3.45, 0.95)], -W / 2 + 0.04, W / 2 - 0.04, C, bevel=0.03)
        fenders(C, W, tk, 1.08, -3.45, 3.2)
        hatch(0.7, deck, 1.75, 0.27, C)
        periscope(0.7, deck, 2.04, C)
        grille(-0.65, deck, 1.9, 0.9, 6)
        lamps(C, 1.25, 1.22, 2.55, 0.085)
        tube([(-0.25, 1.15, 2.7), (0, deck + 0.55, 2.35), (0.25, 1.15, 2.7)], 0.035, C, True)          # 砲の固定具
        for s in (1, -1):
            x = s * 1.25
            tube([(x - 0.2, 1.1, 2.72), (x - 0.2, 1.4, 2.6), (x + 0.2, 1.4, 2.6), (x + 0.2, 1.1, 2.72)], 0.022, C, True)
            for z, ln in ((1.1, 0.9), (-0.3, 1.1), (-2.5, 0.9)):
                box((s * (W / 2 - 0.03), 1.19, z), (0.12, 0.22, ln), C, bevel=0.03)
            bolts([(s * (W / 2 - 0.04), 1.27, 2.0 - i * 0.24) for i in range(2)], 0.016, C, (s, 0, 0), 0.012)
        box((0, 1.13, 2.92), (1.9, 0.16, 0.05), C, rot=(-0.5, 0, 0), bevel=0.01)                   # 波よけ板
        turret_ring(C, deck, tz, 1.3)
        node("turret")
        cast([(0.75, 1.35), (1.45, 0.6), (1.5, -0.6), (1.25, -1.6), (-1.25, -1.6), (-1.5, -0.6), (-1.45, 0.6), (-0.75, 1.35)],
             [(0.02, 1.0, 1.0, 0), (th * 0.5, 0.98, 0.98, 0), (th * 0.85, 0.86, 0.9, -0.03), (th, 0.72, 0.8, -0.05)], C)
        for s in (1, -1):
            side_details(C, 1.46, th * 0.4, -0.5, 0.6, th * 0.5, s)
            box((s * 0.6, th * 0.45, -1.68), (0.8, th * 0.55, 0.3), C, bevel=0.05)
        for s in (1, -1):
            # 側面の手すりと後ろの水缶、後部の長い箱
            tube([(s * 1.25, th * 0.72, 0.5), (s * 1.38, th * 0.73, 0.35), (s * 1.42, th * 0.73, -0.6), (s * 1.29, th * 0.72, -0.8)], 0.022, C, True)
            tube([(s * 1.3, th * 0.72, -0.15), (s * 1.4, th * 0.73, -0.15)], 0.02, C)
            for z in (-1.05, -1.3):
                box((s * 1.46, th * 0.32, z), (0.16, 0.42, 0.2), C, bevel=0.04)
        box((0, th * 0.74, -1.78), (1.9, 0.2, 0.3), C, bevel=0.05)
        box((-1.04, th + 0.27, 0.22), (0.14, 0.06, 0.1), C, bevel=0.01)                             # 展望塔の横の探照灯
        box((-1.1, th + 0.36, 0.22), (0.06, 0.16, 0.07), C, bevel=0.01)
        cyl((-1.1, th + 0.53, 0.14), (-1.1, th + 0.53, 0.32), 0.13, C, seg=18, bevel=0.025)
        cyl((-1.1, th + 0.53, 0.32), (-1.1, th + 0.53, 0.332), 0.1, GLASS, False, seg=16)
        cyl((-0.7, th - 0.02, 0.1), (-0.7, th + 0.3, 0.1), 0.4, C, seg=20, bevel=0.04)
        hatch(-0.7, th + 0.3, 0.1, 0.3, C)
        mg(-0.7, th + 0.3, 0.5)
        hatch(0.6, th, -0.4, 0.3, C)
        periscope(0.6, th, 0.4, C, 0, 0.28)
        node("gun")
        box((0, 0, -0.05), (0.85, 0.7, 0.34), C, bevel=0.16)
        cyl((0, 0, 0.1), (0, 0, 1.0), 0.23, C, r1=0.16, seg=18, bevel=0.02)
        barrel(C, muzzle, 0.11, "double", sleeve=0.3, extractor=(0.55, 0.74), start=0.95)
    return O, M, build


def s2s19():
    """2S19 ムスタ: T-80 系の車体に6個の転輪。角を大きく落とした背の高い砲塔、側面の上を走る管、穴の並ぶ発煙弾の箱、砲身の上の2本の筒と、車体前の立て板の砲身固定具"""
    C, W, tk, deck = 0x4f5a36, 3.38, 0.56, 1.35
    tz, gunY, gunZ, th, muzzle = -0.55, 0.6, 1.8, 1.45, 6.9
    O, M = _meta(deck, tz, gunY, gunZ, muzzle, th, [[-1.727, 0.02, -2.45], [1.727, 2.45, 1.924]])

    def build():
        node("hull")
        gear(C, W, tk, 0.34, [2.0, 1.15, 0.3, -0.65, -1.5, -2.35], (2.85, 0.7, 0.31), (-2.95, 0.74, 0.34), (1.5, 0.0, -1.5), False, "spoke", False, 0.15)
        tub(C, W, tk, [(3.15, 0.95), (2.6, 0.45), (-3.0, 0.45), (-3.3, 0.95)])
        side_prism([(3.5, 0.95), (2.15, deck), (-3.45, deck), (-3.5, 0.95)], -W / 2 + 0.04, W / 2 - 0.04, C, bevel=0.035)
        for s in (1, -1):
            box((s * (W / 2 + 0.005), 1.04, 0.0), (0.07, 0.3, 6.4), C)                                   # 履帯の上の側板
            for z in (-2.4, -1.2, 0.0, 1.2, 2.4):
                box((s * (W / 2 + 0.042), 1.04, z), (0.012, 0.3, 0.03), BLACK, False, bevel=0, far=False)
            bolts([(s * (W / 2 + 0.04), 1.14, -3.0 + i * 0.25) for i in range(25)], 0.018, C, (s, 0, 0), 0.014)
            for z, ln in ((1.4, 0.9), (0.2, 1.1), (-2.5, 1.2)):
                box((s * (W / 2 - 0.22), 1.27, z), (0.4, 0.2, ln), C, bevel=0.035)                       # 履帯の上の物入れ
            lamp(s * 1.3, 1.33, 2.72, 0.09)
            box((s * 1.3, 1.24, 2.64), (0.24, 0.14, 0.2), C, bevel=0.025)
            tube([(s * 1.1, 1.2, 2.8), (s * 1.1, 1.48, 2.76), (s * 1.5, 1.48, 2.76), (s * 1.5, 1.2, 2.8)], 0.015, C, True)
            box((s * 0.8, 0.72, 2.93), (0.14, 0.2, 0.18), C, bevel=0.03)
        hatch(0.0, deck, 1.85, 0.26, C)
        periscope(0.0, deck, 2.1, C)
        tube([(-1.3, 1.16, 2.85), (0.0, 1.235, 2.6), (1.3, 1.16, 2.85)], 0.035, C, True)                  # 波よけ
        grille(0, deck, -2.5, 1.6, 5)
        # 砲身固定具（前面に立つ、縦の筋の入った板）
        top = deck + gunY - 0.15
        side_prism([(3.12, 1.04), (2.86, top - 0.05), (2.74, top - 0.05), (2.94, 1.14)], -0.46, 0.46, C, bevel=0.015)
        for i in range(6):
            tube([(-0.35 + i * 0.14, 1.16, 3.11), (-0.35 + i * 0.14, top - 0.16, 2.9)], 0.018, C, far=False)
        for s in (1, -1):
            tube([(s * 0.38, 1.33, 2.35), (s * 0.34, top - 0.22, 2.84)], 0.03, C)
            box((s * 0.38, 1.32, 2.35), (0.13, 0.07, 0.13), C, bevel=0.012)
            box((s * 0.18, top + 0.03, 2.8), (0.07, 0.18, 0.12), C, bevel=0.012)

        turret_ring(C, deck, tz)
        node("turret")
        def sec(z, w, wt, yt, y0=0.02, ym=0.42, yn=1.05):
            return [(w, y0, z), (w + 0.04, ym, z), (w, yn, z), (wt, yt, z), (-wt, yt, z), (-w, yn, z), (-w - 0.04, ym, z), (-w, y0, z)]
        loft([sec(1.9, 1.15, 0.92, 0.72, 0.1, 0.34, 0.55), sec(1.55, 1.5, 1.12, 1.15, 0.02, 0.42, 0.82), sec(0.85, 1.62, 1.2, th), sec(-1.65, 1.62, 1.22, th), sec(-2.05, 1.55, 1.12, th - 0.1, 0.1), sec(-2.25, 1.38, 0.98, th - 0.34, 0.28, 0.5, 0.86)], C, True, False, 0.05)
        a = math.atan2(0.42, th - 1.05)                          # 上の斜面の傾き
        for s in (1, -1):
            # 上の肩を前から後ろへ走る管
            tube([(s * 1.3, 0.75, 1.62), (s * 1.5, 1.22, 1.0), (s * 1.52, 1.22, -1.55), (s * 1.4, 1.16, -2.0)], 0.06, C, far=True)
            for z in (0.7, -0.2, -1.1):
                box((s * 1.5, 1.2, z), (0.14, 0.12, 0.08), C, bevel=0.015, far=False)
            # 穴の並ぶ発煙弾の箱と、前の角の発煙弾
            box((s * 1.66, 0.98, 0.55), (0.14, 0.2, 0.82), C, bevel=0.025)
            for i in range(6):
                for y in (0.94, 1.03):
                    cyl((s * 1.72, y, 0.2 + i * 0.14), (s * 1.745, y, 0.2 + i * 0.14), 0.035, BLACK, False, seg=10, far=False)
            for i in range(3):
                p = (s * 1.46, 0.5 + i * 0.16, 1.5 - i * 0.14)
                cyl(p, (p[0] + s * 0.18, p[1] + 0.1, p[2] + 0.1), 0.06, C, seg=10)
            # 側面の四角い扉と丸い蓋
            for z0, z1, y0, y1 in ((-0.15, 0.45, 0.16, 0.76), (-1.5, -0.55, 0.22, 0.72)):
                box((s * 1.655, (y0 + y1) / 2, (z0 + z1) / 2), (0.03, y1 - y0, z1 - z0), C, bevel=0.03)
                tube([(s * 1.673, y, z) for y, z in ((y0 + 0.05, z0 + 0.05), (y1 - 0.05, z0 + 0.05), (y1 - 0.05, z1 - 0.05), (y0 + 0.05, z1 - 0.05), (y0 + 0.05, z0 + 0.05))], 0.01, BLACK, far=False)
                box((s * 1.685, (y0 + y1) / 2, z0 + 0.14), (0.04, 0.06, 0.18), C, bevel=0.012, far=False)
            cyl((s * 1.6, 0.52, -1.85), (s * 1.68, 0.52, -1.85), 0.15, C, seg=20, bevel=0.02)
            cyl((s * 1.68, 0.52, -1.85), (s * 1.69, 0.52, -1.85), 0.07, BLACK, False, seg=16)
            bolts([(s * 1.625, 0.09, 1.2 - i * 0.24) for i in range(13)], 0.02, C, (s, 0, 0), 0.015)
            tube([(s * 1.1, th - 0.02, 0.55), (s * 1.13, th + 0.09, 0.5), (s * 1.13, th + 0.09, -1.4), (s * 1.1, th - 0.02, -1.45)], 0.015, C, True)
            cyl((s * 0.95, th - 0.02, -1.6), (s * 0.95, th + 0.14, -1.6), 0.055, C, seg=10)
            tube([(s * 0.95, th + 0.14, -1.6), (s * 0.97, th + 1.15, -1.66)], 0.009, BLACK, far=False)
        # 後面の大きな扉と物入れ
        box((0, 0.72, -2.3), (0.85, 0.78, 0.1), C, bevel=0.03)
        for s in (1, -1):
            box((s * 0.85, 0.7, -2.28), (0.68, 0.6, 0.2), C, bevel=0.04)
        # 屋根: 車長の展望塔と機銃、装填手のハッチ、前左の角張った照準器の箱
        cupola(-0.75, th - 0.01, -0.25, 0.38, 0.22, C, 7)
        mg(-0.75, th + 0.24, 0.15, length=1.3)
        box((-0.75, th + 0.22, 0.15), (0.08, 0.1, 0.12), C, bevel=0.01)
        hatch(0.7, th - 0.005, -0.75, 0.34, C)
        box((0.72, th + 0.16, 0.45), (0.5, 0.36, 0.45), C, bevel=0.03)
        box((0.72, th + 0.18, 0.68), (0.36, 0.2, 0.012), GLASS, False, bevel=0, far=False)
        cyl((0, th - 0.02, -1.4), (0, th + 0.07, -1.4), 0.34, C, seg=24, bevel=0.02)
        for z in (-0.65, -1.1):
            weld([(-1.18, th, z), (1.18, th, z)], C, 0.008)

        node("gun")
        box((0, 0, -0.1), (0.8, 0.75, 0.5), C, bevel=0.16)
        box((0, 0.08, 0.28), (0.66, 0.6, 0.32), C, bevel=0.1)
        cyl((0, 0, 0.1), (0, 0, 1.15), 0.22, C, seg=18, bevel=0.03)
        for x in (-0.18, 0.18):
            cyl((x, 0.26, 0.3), (x, 0.26, 1.45), 0.095, C, seg=14, bevel=0.012)
            cyl((x, 0.26, 1.45), (x, 0.26, 1.8), 0.055, STEEL, False, seg=10)
        box((0, 0.18, 1.75), (0.52, 0.24, 0.1), C, bevel=0.02)
        barrel(C, muzzle, 0.11, "slot", sleeve=0.3, extractor=(0.52, 0.66), start=1.1)
    return O, M, build


def t99():
    """99式: 長い車体に7個の転輪、後ろ寄りの背の高い角形の砲塔（前面は左右の張り出しの間に砲）と52口径の長砲身、車体前部の砲身固定具"""
    C, W, tk, deck = 0x46512f, 3.2, 0.45, 1.45
    tz, gunY, gunZ, th, muzzle = -1.0, 0.65, 2.05, 1.5, 7.5
    O, M = _meta(deck, tz, gunY, gunZ, muzzle, th, [[-1.58, 0.02, -2.88], [1.58, 2.5, 2.14]])

    def build():
        node("hull")
        gear(C, W, tk, 0.31, [2.45, 1.75, 1.05, 0.35, -0.55, -1.45, -2.35], (3.3, 0.76, 0.32), (-3.3, 0.66, 0.29), (1.4, -0.1, -1.9), True, "dish", False, 0.16)
        tub(C, W, tk, [(3.6, 1.0), (3.0, 0.45), (-3.35, 0.45), (-3.7, 0.95)])
        side_prism([(3.95, 0.98), (3.85, 1.15), (2.4, deck), (-3.9, deck), (-3.95, 0.95)], -W / 2 + 0.04, W / 2 - 0.04, C, bevel=0.035)
        for s in (1, -1):
            # 側面の張り出し（履帯の上）と、分割の線、鋲
            box((s * (W / 2 + 0.005), 1.03, -0.1), (0.07, 0.34, 6.6), C)                  # 上側の履帯より外に出す
            for z in (-2.7, -1.6, -0.5, 0.6, 1.7, 2.7):
                box((s * (W / 2 + 0.042), 1.03, z), (0.012, 0.34, 0.03), BLACK, False, bevel=0, far=False)
            bolts([(s * (W / 2 + 0.04), 1.14, -3.2 + i * 0.22) for i in range(29)], 0.018, C, (s, 0, 0), 0.014)
            # 前の角の前照灯の箱
            box((s * 1.2, 1.32, 3.42), (0.45, 0.24, 0.3), C, bevel=0.03)
            for x in (1.08, 1.31):
                cyl((s * x, 1.32, 3.57), (s * x, 1.32, 3.6), 0.09, LAMP, False, seg=12)
            tube([(s * 0.97, 1.2, 3.62), (s * 0.97, 1.46, 3.6), (s * 1.42, 1.46, 3.6), (s * 1.42, 1.2, 3.62)], 0.014, C, True)
            # 牽引の金具
            box((s * 0.82, 0.72, 3.33), (0.14, 0.2, 0.16), C, bevel=0.03)
            # 後面の灯
            box((s * 1.25, 1.2, -3.94), (0.24, 0.16, 0.08), C, bevel=0.012)
        # 車体前面の下側に、8の字に掛けた牽引索
        def nose(x, y, out=0.06):
            return (x, y, 3.0 + (y - 0.45) * 1.09 + out)
        tube([nose(x, y) for x, y in ((-0.82, 0.72), (-0.72, 0.92), (-0.4, 0.93), (0.0, 0.76), (0.4, 0.6), (0.72, 0.6), (0.82, 0.74), (0.72, 0.92), (0.4, 0.93), (0.0, 0.76), (-0.4, 0.6), (-0.72, 0.6))], 0.028, BLACK, True)
        box((-0.55, 1.06, 3.9), (0.42, 0.11, 0.05), WHITE, False, bevel=0, far=False)
        # 操縦手のハッチ（右前）と左の機関室の格子
        hatch(0.75, deck, 2.05, 0.28, C)
        for dx in (-0.24, 0.0, 0.24):
            periscope(0.75 + dx, deck, 2.36, C)
        grille(-0.68, deck, 2.3, 0.9, 7)
        box((-1.35, deck + 0.03, 1.9), (0.3, 0.08, 1.0), C, bevel=0.02)
        weld([(-1.5, deck, 1.55), (1.5, deck, 1.55)], C, 0.01)
        # 砲身固定具（前面の傾斜板に立つ A 字の枠。走行中の砲身を下から受ける）
        top = deck + gunY - 0.15
        for s in (1, -1):
            tube([(s * 0.46, 1.3, 3.25), (s * 0.15, top, 3.0)], 0.035, C, far=True)
            tube([(s * 0.38, 1.35, 2.7), (s * 0.15, top, 3.0)], 0.028, C)
            box((s * 0.46, 1.31, 3.25), (0.16, 0.08, 0.16), C, bevel=0.015)
            box((s * 0.38, 1.38, 2.7), (0.14, 0.08, 0.14), C, bevel=0.015)
            box((s * 0.16, top + 0.07, 3.0), (0.05, 0.2, 0.12), C, bevel=0.01)
        for y, hw in ((1.52, 0.36), (1.76, 0.25)):
            tube([(-hw, y, 3.25 - (y - 1.3) * 0.39), (hw, y, 3.25 - (y - 1.3) * 0.39)], 0.022, C)
        tube([(-0.36, 1.52, 3.16), (0.25, 1.76, 3.07)], 0.018, C, far=False)
        tube([(0.36, 1.52, 3.16), (-0.25, 1.76, 3.07)], 0.018, C, far=False)
        box((0, top - 0.01, 3.0), (0.34, 0.05, 0.14), C, bevel=0.01)

        turret_ring(C, deck, tz)
        node("turret")
        def sec(z, w=1.5, wt=1.36, ym=0.95, yt=th):
            return [(w, 0.02, z), (w, ym, z), (wt, yt, z), (-wt, yt, z), (-w, ym, z), (-w, 0.02, z)]
        loft([sec(1.45), sec(-2.5), sec(-2.55, 1.46, 1.32, 0.93, th - 0.03)], C, True, False, 0.03)
        # 前面の左右の張り出し（間の溝に砲が入る）
        for s in (1, -1):
            def cheek(z, yt, w=1.5, wt=1.36):
                ym = min(0.95, yt - 0.05)
                if yt >= th:
                    wt_ = wt
                else:
                    wt_ = w - (w - wt) * max(0.0, yt - ym) / (th - 0.95)
                p = [(s * 0.42, 0.02, z), (s * w, 0.02, z), (s * w, ym, z), (s * wt_, yt, z), (s * 0.42, yt, z)]
                return p if s > 0 else p[::-1]
            loft([cheek(2.15, 0.82, 1.44, 1.36), cheek(2.08, 0.88), cheek(1.4, th)], C, True, False, 0.028)

        def lug(x, y, z, s, tilt):
            """装甲の表面に並ぶ、くさび形の取り付け金具（面に少し埋める）"""
            box((x, y, z), (0.07, 0.07, 0.2), C, rot=(tilt, 0, 0), bevel=0.018, far=False)

        for s in (1, -1):
            # 前面: 張り出しの正面と斜面の金具
            for x in (0.62, 1.2):
                box((s * x, 0.45, 2.16), (0.22, 0.09, 0.07), C, bevel=0.02, far=False)
                box((s * x, 0.68, 2.16), (0.09, 0.16, 0.07), C, bevel=0.02, far=False)
            for x in (0.6, 1.1):
                box((s * x, 1.19, 1.74), (0.24, 0.07, 0.12), C, rot=(0.76, 0, 0), bevel=0.018, far=False)
            # 側面: 扉2枚（枠・蝶番・取っ手）
            for z0, z1 in ((-0.55, 0.15), (-2.05, -1.25)):
                zm = (z0 + z1) / 2
                box((s * 1.505, 0.52, zm), (0.03, 0.74, z1 - z0), C, bevel=0.012)
                tube([(s * 1.522, 0.17, z0 + 0.04), (s * 1.522, 0.87, z0 + 0.04), (s * 1.522, 0.87, z1 - 0.04), (s * 1.522, 0.17, z1 - 0.04), (s * 1.522, 0.17, z0 + 0.04)], 0.008, BLACK, far=False)
                for y in (0.3, 0.74):
                    box((s * 1.525, y, z0 + 0.02), (0.035, 0.1, 0.09), C, bevel=0.008, far=False)
                tube([(s * 1.515, 0.42, z1 - 0.14), (s * 1.56, 0.44, z1 - 0.14), (s * 1.56, 0.62, z1 - 0.14), (s * 1.515, 0.64, z1 - 0.14)], 0.012, C, True)
                bolts([(s * 1.52, y, z0 + 0.06 + i * (z1 - z0 - 0.12) / 3) for i in range(4) for y in (0.2, 0.84)], 0.018, C, (s, 0, 0), 0.014)
            # 側面: くさび形の金具と鋲の列
            for z, y, t in ((1.05, 0.66, 0.5), (0.65, 0.4, -0.5), (1.1, 0.25, 0.0), (-0.9, 0.68, 0.5), (-0.9, 0.32, -0.5), (0.38, 0.72, 0.0), (-2.32, 0.62, 0.5)):
                lug(s * 1.51, y, z, s, t)
            bolts([(s * 1.5, 0.08, 1.35 - i * 0.2) for i in range(20)], 0.018, C, (s, 0, 0), 0.014)
            bolts([(s * 1.5, 0.93, 1.35 - i * 0.2) for i in range(20)], 0.018, C, (s, 0, 0), 0.014)
            # 上の斜面の蓋と手すり
            rz = s * math.atan2(0.14, th - 0.95)
            for z in (0.55, -0.55, -1.75):
                box((s * 1.43, 1.22, z), (0.04, 0.34, 0.75), C, rot=(0, 0, rz), bevel=0.012, far=False)
            tube([(s * 1.36, th - 0.02, 1.0), (s * 1.39, th + 0.09, 0.95), (s * 1.39, th + 0.09, -1.9), (s * 1.36, th - 0.02, -1.95)], 0.014, C, True)
            smoke(C, 1.49, th * 0.6, 1.4, 4, s)
            # 後面の物入れ
            box((s * 0.72, 1.06, -2.66), (1.3, 0.52, 0.3), C, bevel=0.035)
            for x in (0.38, 1.06):
                box((s * x, 1.18, -2.815), (0.07, 0.12, 0.03), BLACK, False, bevel=0, far=False)
            # アンテナ
            cyl((s * 1.15, th - 0.02, -2.3), (s * 1.15, th + 0.14, -2.3), 0.055, C, seg=10)
            tube([(s * 1.15, th + 0.14, -2.3), (s * 1.17, th + 1.25, -2.38)], 0.009, BLACK, far=False)
        # 後面の網かご
        zb = -2.86
        for y in (0.12, 0.42, 0.72):
            tube([(1.4, y, -2.52), (1.4, y, zb), (-1.4, y, zb), (-1.4, y, -2.52)], 0.018, C, True, far=(y != 0.42))
        for i in range(13):
            x = -1.4 + i * 2.8 / 12
            tube([(x, 0.72, zb), (x, 0.12, zb), (x, 0.12, -2.52)], 0.012, C, True)
        box((-0.45, 0.32, -2.68), (1.3, 0.38, 0.3), 0x5e5a3c, bevel=0.1)
        # 屋根: 左右のハッチ、車長側の機銃と防盾、照準器
        for x in (-0.75, 0.75):
            cupola(x, th - 0.01, -0.35, 0.34, 0.14, C, 6)
            box((x, th + 0.3, -0.68), (0.6, 0.34, 0.06), C, rot=(-0.2, 0, 0), bevel=0.02)      # 開けて立てた蓋
        mg(-0.75, th + 0.16, 0.02)
        for s in (1, -1):
            box((-0.75 + s * 0.17, th + 0.33, 0.05), (0.2, 0.28, 0.03), C, rot=(0, s * 0.25, 0), bevel=0.008)
        cyl((-0.75, th + 0.1, 0.05), (-0.75, th + 0.3, 0.05), 0.04, C, seg=8)
        box((-0.75, th + 0.27, 0.05), (0.4, 0.05, 0.04), C, bevel=0.0)
        box((0.9, th + 0.12, 0.75), (0.42, 0.26, 0.45), C, bevel=0.04)
        box((0.9, th + 0.13, 0.98), (0.3, 0.13, 0.012), GLASS, False, bevel=0, far=False)
        box((0, th + 0.02, -1.6), (2.0, 0.06, 0.9), C, bevel=0.015)
        bolts([(x * 0.3, th + 0.05, z) for x in range(-3, 4) for z in (-2.0, -1.2)], 0.018, C)
        for z in (0.3, -0.95, -2.15):
            weld([(-1.3, th, z), (1.3, th, z)], C, 0.008)

        node("gun")
        box((0, 0, -0.05), (0.8, 0.8, 0.5), C, bevel=0.14)
        side_prism([(0.15, -0.3), (0.15, 0.3), (0.9, 0.24), (0.9, -0.24)], -0.3, 0.3, C, bevel=0.07)    # 砲の根元の角張った覆い
        cyl((0, 0, 0.85), (0, 0, 1.35), 0.23, C, r1=0.18, seg=18, bevel=0.02)
        bolts([(s * 0.3, y, z) for s in (1, -1) for y in (-0.15, 0.15) for z in (0.3, 0.7)], 0.022, C, (1, 0, 0), 0.016)
        barrel(C, muzzle, 0.11, "pepper", sleeve=0.3, extractor=(0.55, 0.68), start=1.2)
    return O, M, build


def plz05():
    """05式(PLZ-05): 6個の転輪の高い車体、後ろ寄りの面の多い砲塔、砲身の上の2本の復座筒と蛇腹、前部の大きな砲身固定具、砲塔後ろの通気口"""
    C, W, tk, deck = 0x59613f, 3.38, 0.5, 1.54
    tz, gunY, gunZ, th, muzzle = -0.85, 0.68, 1.95, 1.5, 6.75
    O, M = _meta(deck, tz, gunY, gunZ, muzzle, th, [[-1.6, 0.0, -2.75], [1.6, 1.5, 2.0]])

    def build():
        node("hull")
        gear(C, W, tk, 0.36, [2.15, 1.3, 0.45, -0.4, -1.25, -2.1], (3.05, 0.8, 0.33), (-3.05, 0.68, 0.3), (1.4, -0.1, -1.6), True, "dish", False, 0.16)
        tub(C, W, tk, [(3.35, 1.0), (2.75, 0.45), (-3.1, 0.45), (-3.45, 0.95)])
        side_prism([(3.75, 1.0), (3.65, 1.16), (2.3, deck), (-3.65, deck), (-3.7, 0.95)], -W / 2 + 0.04, W / 2 - 0.04, C, bevel=0.035)
        for s in (1, -1):
            box((s * (W / 2 + 0.005), 1.03, -0.15), (0.07, 0.36, 6.4), C)
            for z in (-2.6, -1.5, -0.4, 0.7, 1.8):
                box((s * (W / 2 + 0.042), 1.03, z), (0.012, 0.36, 0.03), BLACK, False, bevel=0, far=False)
            bolts([(s * (W / 2 + 0.04), 1.15, -3.1 + i * 0.24) for i in range(26)], 0.018, C, (s, 0, 0), 0.014)
            side_prism([(3.72, 1.02), (3.3, 1.2), (3.0, 1.2), (3.0, 0.86), (3.6, 0.86)], s * (W / 2 - 0.44), s * (W / 2 + 0.03), C, bevel=0.02)   # 前の泥よけ
            box((s * 1.2, 1.38, 3.05), (0.42, 0.2, 0.28), C, bevel=0.03)
            for x in (1.09, 1.31):
                cyl((s * x, 1.38, 3.18), (s * x, 1.38, 3.215), 0.075, LAMP, False, seg=12)
            tube([(s * 0.96, 1.3, 3.22), (s * 0.96, 1.54, 3.2), (s * 1.44, 1.54, 3.2), (s * 1.44, 1.3, 3.22)], 0.014, C, True)
            box((s * 0.9, 0.72, 3.07), (0.14, 0.2, 0.18), C, bevel=0.03)
            box((s * 1.35, 1.2, -3.69), (0.22, 0.16, 0.06), C, bevel=0.012)

        def nose(x, y, out=0.05):
            return (x, y, 2.75 + (y - 0.45) * 1.09 + out)
        tube([nose(-0.9, 0.72), nose(-0.5, 0.6), nose(0.1, 0.64), nose(0.5, 0.86), nose(0.95, 0.92)], 0.035, 0x6a4a2e, False)
        hatch(-0.8, deck, 2.0, 0.28, C)
        for dx in (-0.24, 0.0, 0.24):
            periscope(-0.8 + dx, deck, 2.31, C)
        grille(0.75, deck, 2.15, 0.95, 7)
        box((0, deck + 0.03, -3.2), (2.6, 0.06, 0.6), C, bevel=0.015)
        weld([(-1.6, deck, 1.5), (1.6, deck, 1.5)], C, 0.01)
        # 砲身固定具（前面に立つ背の高い枠。上の受けに砲身が乗る）
        top = deck + gunY - 0.16
        for s in (1, -1):
            side_prism([(3.55, 1.19), (3.3, top), (3.14, top), (3.3, 1.22)], s * 0.18, s * 0.28, C, bevel=0.018)
            tube([(s * 0.24, 1.38, 2.72), (s * 0.23, top - 0.1, 3.2)], 0.035, C)
            box((s * 0.24, 1.38, 2.72), (0.18, 0.1, 0.18), C, bevel=0.015)
            box((s * 0.23, 1.22, 3.44), (0.18, 0.1, 0.2), C, bevel=0.015)
            box((s * 0.2, top + 0.09, 3.22), (0.07, 0.24, 0.16), C, bevel=0.012)
        for y, z in ((1.55, 3.37), (1.9, 3.26)):
            box((0, y, z), (0.46, 0.08, 0.08), C, bevel=0.012)
        box((0, top - 0.01, 3.22), (0.46, 0.07, 0.18), C, bevel=0.012)

        turret_ring(C, deck, tz)
        node("turret")
        # 砲塔: 上へ行くほどすぼまる面の多い形。前は中央が一段出て、左右は斜めに引く
        def sec(z, w, wt, yt, ym=0.62):
            return [(w, 0.02, z), (w, ym, z), (wt, yt, z), (-wt, yt, z), (-w, ym, z), (-w, 0.02, z)]
        loft([sec(2.0, 0.62, 0.52, 0.95, 0.6), sec(1.35, 1.38, 1.06, th), sec(0.6, 1.52, 1.18, th), sec(-2.35, 1.52, 1.22, th), sec(-2.7, 1.42, 1.18, th - 0.12)], C, True, False, 0.03)
        a = math.atan2(0.34, th - 0.62)                      # 側面の上の斜面の傾き
        def on_side(s, y, out=0.0):
            return s * (1.52 - 0.34 * (y - 0.62) / (th - 0.62) + out)
        for s in (1, -1):
            # 下の垂直な面: 扉と蓋
            for z0, z1 in ((-0.35, 0.35), (-1.55, -0.75)):
                box((s * 1.525, 0.33, (z0 + z1) / 2), (0.03, 0.46, z1 - z0), C, bevel=0.012)
                bolts([(s * 1.54, y, z) for y in (0.16, 0.5) for z in (z0 + 0.07, (z0 + z1) / 2, z1 - 0.07)], 0.02, C, (s, 0, 0), 0.014)
                tube([(s * 1.54, 0.34, z1 - 0.18), (s * 1.575, 0.34, z1 - 0.18), (s * 1.575, 0.34, z1 - 0.4), (s * 1.54, 0.34, z1 - 0.4)], 0.012, C, True)
            bolts([(s * 1.52, 0.07, 0.55 - i * 0.22) for i in range(13)], 0.018, C, (s, 0, 0), 0.014)
            # 上の斜面: 蓋、後ろの大きな通気口（黒い横板）
            for z0, z1 in ((-0.1, 0.5), (-0.95, -0.3)):
                box((on_side(s, 1.04, 0.0), 1.04, (z0 + z1) / 2), (0.04, 0.6, z1 - z0), C, rot=(0, 0, s * a), bevel=0.012, far=False)
            box((on_side(s, 1.08), 1.08, -1.75), (0.05, 0.52, 0.95), BLACK, False, (0, 0, s * a), bevel=0)
            for i in range(5):
                y = 0.87 + i * 0.105
                box((on_side(s, y, 0.035), y, -1.75), (0.035, 0.045, 0.95), C, rot=(0, 0, s * a), bevel=0.006, far=False)
            # 発煙弾発射機（前寄りの斜面に上下2列の筒）
            box((on_side(s, 0.92, -0.01), 0.92, 0.75), (0.12, 0.42, 0.55), C, rot=(0, 0, s * a), bevel=0.02)
            for j, y in enumerate((0.8, 1.03)):
                for i in range(3):
                    p = (on_side(s, y, 0.02), y, 0.57 + i * 0.17)
                    cyl(p, (p[0] + s * 0.17, y + 0.14, p[2] + 0.06), 0.055, C, seg=10)
            tube([(s * 1.22, th - 0.02, 0.35), (s * 1.25, th + 0.09, 0.3), (s * 1.25, th + 0.09, -2.0), (s * 1.22, th - 0.02, -2.05)], 0.014, C, True)
            # 前面の斜めの頬の板
            box((s * 0.98, 0.34, 1.69), (0.5, 0.36, 0.06), C, rot=(0, s * 0.86, 0), bevel=0.015)
            cyl((s * 1.0, th - 0.02, -2.15), (s * 1.0, th + 0.14, -2.15), 0.055, C, seg=10)
            tube([(s * 1.0, th + 0.14, -2.15), (s * 1.02, th + 1.25, -2.22)], 0.009, BLACK, far=False)
        # 後面の物入れとかご
        box((0, 0.72, -2.76), (2.3, 0.6, 0.18), C, bevel=0.03)
        for y in (0.08, 0.34):
            tube([(1.35, y, -2.68), (1.35, y, -2.95), (-1.35, y, -2.95), (-1.35, y, -2.68)], 0.018, C, True)
        for i in range(11):
            x = -1.35 + i * 0.27
            tube([(x, 0.34, -2.95), (x, 0.08, -2.95), (x, 0.08, -2.68)], 0.012, C, True)
        # 屋根: 車長の展望塔と機銃、装填手のハッチ、照準器
        cupola(-0.68, th - 0.01, -0.45, 0.38, 0.2, C, 7)
        mg(-0.68, th + 0.22, -0.05, length=1.3)
        box((-0.68, th + 0.2, -0.05), (0.08, 0.1, 0.12), C, bevel=0.01)
        hatch(0.65, th - 0.005, -0.8, 0.34, C)
        box((0.7, th + 0.1, 0.35), (0.42, 0.24, 0.42), C, bevel=0.04)
        box((0.7, th + 0.11, 0.565), (0.3, 0.12, 0.012), GLASS, False, bevel=0, far=False)
        box((0, th + 0.02, -1.75), (1.9, 0.06, 0.8), C, bevel=0.015)
        for z in (0.0, -1.2, -2.25):
            weld([(-1.17, th, z), (1.17, th, z)], C, 0.008)

        node("gun")
        box((0, 0, -0.05), (0.7, 0.62, 0.5), C, bevel=0.1)
        cyl((0, 0, 0.1), (0, 0, 0.75), 0.24, C, seg=18, bevel=0.02)
        for x in (-0.17, 0.17):                                       # 砲身の上の2本の復座筒
            cyl((x, 0.27, -0.1), (x, 0.27, 1.25), 0.095, C, seg=14, bevel=0.012)
            cyl((x, 0.27, 1.25), (x, 0.27, 1.6), 0.055, STEEL, False, seg=10)
        box((0, 0.19, 1.55), (0.5, 0.24, 0.1), C, bevel=0.02)
        for i in range(9):                                            # 蛇腹の覆い
            z = 0.75 + i * 0.085
            cyl((0, 0, z), (0, 0, z + 0.055), 0.185, BLACK, False, seg=16, bevel=0.012)
            cyl((0, 0, z + 0.055), (0, 0, z + 0.085), 0.155, BLACK, False, seg=16)
        barrel(C, muzzle, 0.11, "slot", sleeve=0.34, extractor=(0.5, 0.62), start=1.5)
    return O, M, build


def pzh2000():
    """PzH2000: 前に機関室、後ろに車体より張り出す大きな砲塔（側面は上が内へ寝て、板と鋲が並ぶ）。角張った防盾の上の初速レーダー、前の赤白の板、52口径の長砲身"""
    C, W, tk, deck = 0x4a5533, 3.58, 0.55, 1.5
    tz, gunY, gunZ, th, muzzle = -1.15, 0.7, 2.15, 1.65, 7.55
    O, M = _meta(deck, tz, gunY, gunZ, muzzle, th, [[-1.798, 0.02, -2.81], [1.798, 2.65, 2.29]])

    def build():
        node("hull")
        gear(C, W, tk, 0.34, [2.35, 1.55, 0.75, -0.05, -0.85, -1.65, -2.45], (3.25, 0.82, 0.34), (-3.3, 0.72, 0.32), (1.4, -0.2, -1.8), True, "dish", False, 0.16)
        tub(C, W, tk, [(3.6, 1.05), (3.0, 0.45), (-3.4, 0.45), (-3.75, 1.0)])
        side_prism([(3.95, 1.05), (3.9, 1.2), (2.2, deck), (-3.9, deck), (-3.95, 1.0)], -W / 2 + 0.04, W / 2 - 0.04, C, bevel=0.04)
        for s in (1, -1):
            # 下の縁が波打つスカート
            for i in range(6):
                z = 2.6 - i * 1.1
                loft([[(s * x, y, zz) for x, y in ((W / 2 - 0.03, 1.24), (W / 2 + 0.04, 1.24), (W / 2 + 0.04, ylo), (W / 2 - 0.03, ylo))][:: s]
                      for zz, ylo in ((z + 0.54, 0.86), (z + 0.25, 0.7), (z - 0.25, 0.7), (z - 0.54, 0.86))], C, True, False, 0.012)
                bolts([(s * (W / 2 + 0.04), y, z + dz) for y in (0.86, 1.16) for dz in (-0.22, 0.22)], 0.028, C, (s, 0, 0), 0.02)
            bolts([(s * (W / 2 - 0.04), 1.4, -3.6 + i * 0.25) for i in range(22)], 0.018, C, (s, 0, 0), 0.014)
            # 前の赤白の警戒の板
            for i in range(5):
                box((s * 1.24 + (i - 2) * 0.095, 1.12, 3.935), (0.09, 0.16, 0.035), 0xa8281c if i % 2 else WHITE, False, (0, 0, 0.5 * s), bevel=0, far=False)
            box((s * 1.3, 1.42, 3.05), (0.4, 0.2, 0.26), C, bevel=0.04)
            lamp(s * 1.3, 1.43, 3.19, 0.09)
            tube([(s * 1.06, 1.33, 3.23), (s * 1.06, 1.6, 3.19), (s * 1.54, 1.6, 3.19), (s * 1.54, 1.33, 3.23)], 0.015, C, True)
            box((s * 0.9, 0.74, 3.33), (0.14, 0.2, 0.18), C, bevel=0.03)
        hatch(-0.75, deck, 1.95, 0.28, C)
        for dx in (-0.22, 0.0, 0.22):
            periscope(-0.75 + dx, deck, 2.26, C)
        grille(0.7, deck, 2.3, 1.0, 8)
        box((0, 1.2, -3.94), (1.5, 0.75, 0.06), C, bevel=0.02)                                     # 後ろの弾薬の扉
        for s in (1, -1):
            box((s * 1.4, 1.2, -3.94), (0.3, 0.5, 0.06), C, bevel=0.015)
        # 砲身固定具
        top = deck + gunY - 0.17
        for s in (1, -1):
            side_prism([(3.72, 1.18), (3.3, top), (3.16, top), (3.35, 1.26)], s * 0.2, s * 0.3, C, bevel=0.018)
            tube([(s * 0.26, 1.42, 2.7), (s * 0.24, top - 0.1, 3.2)], 0.038, C)
            box((s * 0.26, 1.42, 2.7), (0.18, 0.08, 0.18), C, bevel=0.015)
            box((s * 0.22, top + 0.1, 3.23), (0.07, 0.24, 0.16), C, bevel=0.012)
        box((0, top - 0.01, 3.23), (0.5, 0.07, 0.18), C, bevel=0.012)
        box((0, 1.66, 3.47), (0.48, 0.08, 0.08), C, bevel=0.012)

        turret_ring(C, deck, tz)
        node("turret")
        def sec(z, y0, yt=th, w=1.72, wt=1.3, ym=0.72):
            return [(w, y0, z), (w, ym, z), (wt, yt, z), (-wt, yt, z), (-w, ym, z), (-w, y0, z)]
        loft([sec(2.15, 0.06, 0.74, 1.4, 1.3, 0.45), sec(1.35, 0.02, th), sec(-2.25, 0.02, th), sec(-2.75, 0.34, th)], C, True, False, 0.04)
        loft([sec(-2.75, 0.34), sec(-2.92, 0.5, th - 0.35, 1.66, 1.4)], C, True, False, 0.03)     # 斜めの後面
        a = math.atan2(0.42, th - 0.72)
        def sx(y, out=0.0):
            return 1.72 - 0.42 * (y - 0.72) / (th - 0.72) + out
        front = math.atan2(th - 0.74, 0.8)
        for s in (1, -1):
            # 上の寝た面に並ぶ大きな板と留め具
            for z0, z1 in ((-2.55, -1.65), (-1.6, -0.7), (-0.65, 0.35), (0.4, 1.15)):
                zm = (z0 + z1) / 2
                box((s * sx(1.18, 0.005), 1.18, zm), (0.04, 0.82, z1 - z0 - 0.04), C, rot=(0, 0, s * a), bevel=0.012)
                bolts([(s * sx(y, 0.028), y, z) for y in (0.86, 1.5) for z in (z0 + 0.1, z1 - 0.1)], 0.032, C, (s, 0.42, 0), 0.022)
                box((s * sx(1.0, 0.05), 1.0, zm), (0.05, 0.05, 0.2), C, rot=(0, 0, s * a), bevel=0.01, far=False)
            # 下の垂直な面の蓋と鋲
            for z0, z1 in ((-1.9, -0.9), (-0.4, 0.5)):
                box((s * 1.725, 0.37, (z0 + z1) / 2), (0.03, 0.52, z1 - z0), C, bevel=0.012)
                tube([(s * 1.74, 0.46, z1 - 0.15), (s * 1.775, 0.46, z1 - 0.15), (s * 1.775, 0.46, z1 - 0.38), (s * 1.74, 0.46, z1 - 0.38)], 0.012, C, True)
            bolts([(s * 1.72, y, 1.2 - i * 0.23) for i in range(16) for y in (0.08, 0.66)], 0.019, C, (s, 0, 0), 0.015)
            bolts([(s * sx(th - 0.04, 0.0), th - 0.04, 1.2 - i * 0.27) for i in range(14)], 0.022, C, (s, 0.42, 0), 0.018)
            smoke(C, 1.7, 0.86, 1.3, 4, s)
            smoke(C, 1.7, 0.66, 1.3, 4, s)
            tube([(s * 1.18, th - 0.02, 0.8), (s * 1.21, th + 0.1, 0.75), (s * 1.21, th + 0.1, -2.35), (s * 1.18, th - 0.02, -2.4)], 0.016, C, True)
            cyl((s * 1.1, th - 0.02, -2.5), (s * 1.1, th + 0.18, -2.5), 0.065, C, seg=10)
            tube([(s * 1.1, th + 0.18, -2.5), (s * 1.12, th + 1.55, -2.56)], 0.011, BLACK, far=False)
        box((0, 0.98, -2.9), (1.7, 0.8, 0.08), C, bevel=0.025)
        bolts([(-1.2 + i * 0.2, y, -2.93) for i in range(13) for y in (0.62, 1.24)], 0.02, C, (0, 0, -1), 0.016)
        # 屋根: 展望塔と機銃、円筒の照準器、装填手のハッチ、板
        cupola(-0.72, th - 0.01, -0.15, 0.38, 0.2, C, 7)
        mg(-0.72, th + 0.22, 0.25, length=1.4)
        box((-0.72, th + 0.2, 0.25), (0.08, 0.1, 0.12), C, bevel=0.01)
        cyl((-0.15, th - 0.02, 0.6), (-0.15, th + 0.36, 0.6), 0.13, C, seg=16, bevel=0.03)
        box((-0.15, th + 0.25, 0.725), (0.14, 0.12, 0.012), GLASS, False, bevel=0, far=False)
        box((0.75, th + 0.13, 0.65), (0.46, 0.3, 0.45), C, bevel=0.05)
        box((0.75, th + 0.14, 0.88), (0.32, 0.16, 0.012), GLASS, False, bevel=0, far=False)
        hatch(0.7, th - 0.005, -0.75, 0.34, C)
        box((0, th + 0.02, -1.8), (2.1, 0.06, 0.95), C, bevel=0.015)
        bolts([(x * 0.22, th + y, z) for x in range(-4, 5) for z, y in ((-2.22, 0.05), (-1.38, 0.05), (0.05, 0.0), (1.15, 0.0))], 0.022, C, (0, 1, 0), 0.018)
        for z in (-0.65, -1.25):
            weld([(-1.26, th, z), (1.26, th, z)], C, 0.008)

        node("gun")
        box((0, 0, -0.2), (1.0, 0.9, 0.5), C, bevel=0.18)
        side_prism([(0.0, -0.36), (0.0, 0.42), (0.55, 0.36), (0.9, 0.12), (0.9, -0.22)], -0.38, 0.38, C, bevel=0.06)
        box((0, 0.46, 0.3), (0.3, 0.28, 0.34), C, bevel=0.04)                                      # 初速レーダー
        box((0, 0.5, 0.475), (0.2, 0.12, 0.012), GLASS, False, bevel=0, far=False)
        bolts([(s * 0.38, y, z) for s in (1, -1) for y in (-0.16, 0.18) for z in (0.14, 0.45)], 0.026, C, (1, 0, 0), 0.018)
        cyl((0, 0, 0.8), (0, 0, 1.4), 0.24, C, r1=0.2, seg=20, bevel=0.03)
        barrel(C, muzzle, 0.12, "pepper", sleeve=0.3, extractor=(0.55, 0.68), start=1.3)
    return O, M, build


def as90():
    """AS-90: 6個の転輪、前が大きく寝た砲塔、側面に並ぶ3つの角張った物入れ、後ろに張り出す格子の箱、四角い砲の根元と長い蛇腹、枠形の砲口制退器"""
    C, W, tk, deck = 0x44502f, 3.4, 0.5, 1.4
    tz, gunY, gunZ, th, muzzle = -0.85, 0.55, 1.85, 1.15, 5.5
    O, M = _meta(deck, tz, gunY, gunZ, muzzle, th, [[-1.677, 0.02, -2.61], [1.677, 2.15, 1.99]])

    def build():
        node("hull")
        gear(C, W, tk, 0.37, [2.1, 1.22, 0.34, -0.54, -1.42, -2.3], (2.95, 0.82, 0.33), (-3.0, 0.74, 0.3), (1.3, -0.5), True, "dish", False, 0.16)
        tub(C, W, tk, [(3.25, 1.0), (2.7, 0.45), (-3.1, 0.45), (-3.45, 0.98)])
        side_prism([(3.6, 1.0), (3.5, 1.16), (2.2, deck), (-3.55, deck), (-3.6, 1.0)], -W / 2 + 0.04, W / 2 - 0.04, C, bevel=0.035)
        fenders(C, W, tk, 1.16, -3.6, 3.35)
        for s in (1, -1):
            box((s * (W / 2 + 0.005), 1.05, -0.2), (0.07, 0.3, 6.3), C)
            for z0 in (-2.9, -1.35, 0.2, 1.75):
                box((s * (W / 2 + 0.045), 1.06, z0 + 0.5), (0.025, 0.09, 0.95), C, bevel=0.008, far=False)
                for z in (z0 + 0.12, z0 + 0.88):
                    box((s * (W / 2 + 0.055), 1.06, z), (0.03, 0.17, 0.07), C, bevel=0.006, far=False)
            bolts([(s * (W / 2 + 0.04), 1.17, -3.2 + i * 0.25) for i in range(25)], 0.018, C, (s, 0, 0), 0.014)
            box((s * 1.28, 1.4, 2.72), (0.34, 0.2, 0.26), C, bevel=0.03)
            lamp(s * 1.28, 1.41, 2.86, 0.09)
            tube([(s * 1.06, 1.3, 2.9), (s * 1.06, 1.57, 2.86), (s * 1.5, 1.57, 2.86), (s * 1.5, 1.3, 2.9)], 0.015, C, True)
            box((s * 0.85, 0.72, 3.03), (0.14, 0.2, 0.18), C, bevel=0.03)
        hatch(0.7, deck, 1.95, 0.28, C)
        for dx in (-0.2, 0.0, 0.2):
            periscope(0.7 + dx, deck, 2.24, C)
        grille(-0.7, deck, 2.1, 0.95, 6)
        box((0, 1.25, 3.32), (0.5, 0.22, 0.2), C, bevel=0.03)
        # 砲身固定具
        top = deck + gunY - 0.15
        for s in (1, -1):
            side_prism([(3.45, 1.16), (3.08, top), (2.94, top), (3.05, 1.22)], s * 0.2, s * 0.29, C, bevel=0.018)
            tube([(s * 0.25, 1.33, 2.6), (s * 0.23, top - 0.08, 2.98)], 0.035, C)
            box((s * 0.25, 1.33, 2.6), (0.18, 0.08, 0.18), C, bevel=0.015)
            box((s * 0.21, top + 0.09, 3.01), (0.07, 0.22, 0.15), C, bevel=0.012)
        box((0, top - 0.01, 3.01), (0.48, 0.07, 0.17), C, bevel=0.012)
        box((0, 1.52, 3.22), (0.46, 0.08, 0.08), C, bevel=0.012)

        turret_ring(C, deck, tz)
        node("turret")
        def sec(z, w, wt, yt, ym=0.5):
            return [(w, 0.02, z), (w, ym, z), (wt, yt, z), (-wt, yt, z), (-w, ym, z), (-w, 0.02, z)]
        loft([sec(1.85, 1.42, 1.36, 0.36, 0.28), sec(1.6, 1.55, 1.44, 0.6, 0.4), sec(0.5, 1.6, 1.45, th), sec(-2.15, 1.6, 1.45, th), sec(-2.3, 1.55, 1.42, th - 0.1)], C, True, False, 0.035)
        lean = math.atan2(0.15, th - 0.5)
        for s in (1, -1):
            # 側面の大きな物入れ3つ（下側が斜めに切れている）
            for z0, z1 in ((-2.05, -1.25), (-1.1, -0.3), (0.0, 0.72)):
                loft([[(s * x, y, z) for x, y in ((1.42, 1.08), (1.74, 1.06), (1.74, 0.68), (1.5, 0.42))][:: s] for z in (z1, z0)], C, True, False, 0.025)
                box((s * 1.745, 0.88, (z0 + z1) / 2), (0.02, 0.04, (z1 - z0) * 0.45), BLACK, False, bevel=0, far=False)
            # 下の面の扉と鋲
            box((s * 1.605, 0.24, -0.7), (0.03, 0.34, 0.9), C, bevel=0.012)
            bolts([(s * 1.6, 0.07, 1.35 - i * 0.23) for i in range(16)], 0.018, C, (s, 0, 0), 0.014)
            bolts([(s * 1.622, y, z) for y in (0.14, 0.35) for z in (-1.05, -0.7, -0.35)], 0.02, C, (s, 0, 0), 0.015)
            smoke(C, 1.5, 0.62, 1.4, 4, s)
            box((s * 1.48, 0.62, 1.22), (0.16, 0.1, 0.55), C, bevel=0.02)
            tube([(s * 1.36, th - 0.02, 0.35), (s * 1.39, th + 0.09, 0.3), (s * 1.39, th + 0.09, -1.5), (s * 1.36, th - 0.02, -1.55)], 0.015, C, True)
            cyl((s * 1.15, th - 0.02, -1.95), (s * 1.15, th + 0.14, -1.95), 0.055, C, seg=10)
            tube([(s * 1.15, th + 0.14, -1.95), (s * 1.17, th + 1.3, -2.0)], 0.009, BLACK, far=False)
        # 後ろに張り出す箱（横に格子の線）と、屋根の後ろの枠
        box((0, 0.66, -2.46), (2.9, 0.86, 0.34), C, bevel=0.035)
        for s in (1, -1):
            for i in range(7):
                box((s * 1.455, 0.34 + i * 0.105, -2.46), (0.015, 0.035, 0.28), BLACK, False, bevel=0, far=False)
        for i in range(17):
            box((-1.2 + i * 0.15, 0.66, -2.635), (0.035, 0.74, 0.015), BLACK, False, bevel=0, far=False)
        for y in (th + 0.02, th + 0.22):
            tube([(1.25, y, -1.65), (1.25, y, -2.35), (-1.25, y, -2.35), (-1.25, y, -1.65), (1.25, y, -1.65)], 0.018, C, True)
        for x in (-1.25, -0.42, 0.42, 1.25):
            for z in (-1.65, -2.3):
                cyl((x, th - 0.08, z), (x, th + 0.22, z), 0.02, C, seg=8, far=False)
        # 屋根: 車長の展望塔と機銃（左右のハッチ）、照準器
        cupola(-0.75, th - 0.01, -0.35, 0.38, 0.2, C, 7)
        mg(-0.75, th + 0.22, 0.05, length=1.3)
        box((-0.75, th + 0.2, 0.05), (0.08, 0.1, 0.12), C, bevel=0.01)
        hatch(0.7, th - 0.005, -0.75, 0.34, C)
        box((0.72, th + 0.13, 0.15), (0.4, 0.3, 0.4), C, bevel=0.04)
        box((0.72, th + 0.14, 0.355), (0.28, 0.16, 0.012), GLASS, False, bevel=0, far=False)
        for z in (-1.2, -0.05):
            weld([(-1.4, th, z), (1.4, th, z)], C, 0.008)

        node("gun")
        box((0, 0.0, -0.3), (0.86, 0.66, 1.2), C, bevel=0.07)                      # 四角い砲の根元
        box((0.0, 0.36, 0.05), (0.3, 0.1, 0.4), C, bevel=0.02)
        bolts([(s * 0.43, y, z) for s in (1, -1) for y in (-0.2, 0.2) for z in (-0.2, 0.15)], 0.022, C, (1, 0, 0), 0.016)
        for i in range(12):                                                          # 蛇腹
            z = 0.3 + i * 0.09
            cyl((0, 0, z), (0, 0, z + 0.055), 0.215, C, seg=18, bevel=0.012)
            cyl((0, 0, z + 0.055), (0, 0, z + 0.09), 0.175, C, seg=18)
        barrel(C, muzzle - 0.4, 0.11, "none", sleeve=0.35, start=1.35)
        # 枠形の砲口制退器（左右の枠の間が抜けている）
        m = muzzle
        cyl((0, 0, m - 0.46), (0, 0, m - 0.34), 0.17, C, seg=18, bevel=0.015)
        for s in (1, -1):
            box((s * 0.185, 0, m - 0.17), (0.07, 0.22, 0.4), C, bevel=0.015)
        box((0, 0, m - 0.19), (0.34, 0.2, 0.06), C, bevel=0.01)
        box((0, 0, m - 0.02), (0.44, 0.22, 0.07), C, bevel=0.015)
        cyl((0, 0, m + 0.012), (0, 0, m + 0.02), 0.08, BLACK, False, seg=14)
    return O, M, build


def auf1():
    """AMX-30 AuF1: AMX-30 の車体（5個の大きな転輪、後ろ起動）に、背がとても高い箱形砲塔。丸い防盾、砲身の上下の筒、前の右の大きな箱、屋根の照準塔"""
    C, W, tk, deck = 0x4a5533, 3.15, 0.5, 1.35
    tz, gunY, gunZ, th, muzzle = -0.35, 0.75, 1.6, 1.75, 5.9
    O, M = _meta(deck, tz, gunY, gunZ, muzzle, th, [[-1.527, 0.05, -2.25], [1.527, 2.95, 1.727]])

    def build():
        node("hull")
        gear(C, W, tk, 0.36, [1.85, 0.93, 0.01, -0.91, -1.83], (2.65, 0.74, 0.3), (-2.65, 0.76, 0.33), (1.4, 0.45, -0.45, -1.35), False, "disc", False, 0.15)
        tub(C, W, tk, [(2.95, 0.98), (2.4, 0.45), (-2.8, 0.45), (-3.1, 0.98)])
        side_prism([(3.3, 0.98), (1.9, deck), (-3.25, deck), (-3.3, 0.98)], -W / 2 + 0.04, W / 2 - 0.04, C, bevel=0.035)
        fenders(C, W, tk, 1.12, -3.3, 3.05)
        for s in (1, -1):
            # 丸い前の泥よけ、履帯の上の細長い物入れと排気
            side_prism([(3.42, 0.86), (3.36, 1.0), (3.08, 1.14), (3.0, 1.1), (3.24, 0.97), (3.34, 0.84)], s * (W / 2 - tk - 0.02), s * (W / 2 + 0.02), C, bevel=0.012)
            for z, ln in ((1.25, 1.0), (0.1, 1.1), (-1.2, 1.3), (-2.55, 1.1)):
                box((s * (W / 2 - 0.24), 1.28, z), (0.44, 0.22, ln), C, bevel=0.035)
                box((s * (W / 2 - 0.015), 1.29, z), (0.02, 0.05, ln * 0.6), BLACK, False, bevel=0, far=False)
            # 前照灯（傾斜板の上、枠つき）
            for x in (0.95, 1.2):
                lamp(s * x, 1.3, 2.42, 0.085)
            box((s * 1.075, 1.2, 2.34), (0.44, 0.14, 0.2), C, bevel=0.02)
            tube([(s * 0.8, 1.16, 2.5), (s * 0.8, 1.43, 2.46), (s * 1.35, 1.43, 2.46), (s * 1.35, 1.16, 2.5)], 0.014, C, True)
            box((s * 0.75, 0.74, 2.72), (0.14, 0.2, 0.2), C, bevel=0.03)
        hatch(0.6, deck, 1.65, 0.27, C)
        for i in (-1, 0, 1):
            periscope(0.6 + i * 0.2, deck, 1.94, C)
        grille(0, deck, -2.3, 1.7, 6)
        cyl((0, deck - 0.04, tz), (0, deck + 0.06, tz), 1.3, C, seg=40, bevel=0.012)

        node("turret")
        def sec(z, w, wt, yt, y0=0.05, ym=0.7):
            return [(w, y0, z), (w, ym, z), (wt, yt, z), (-wt, yt, z), (-w, ym, z), (-w, y0, z)]
        loft([sec(1.72, 1.32, 1.28, 0.6, 0.12, 0.45), sec(1.55, 1.45, 1.36, 0.85, 0.05, 0.6), sec(1.0, 1.45, 1.3, th), sec(-1.8, 1.45, 1.3, th), sec(-1.98, 1.4, 1.27, th - 0.18)], C, True, False, 0.04)
        lean = math.atan2(0.15, th - 0.7)
        def sx(y, out=0.0):
            return 1.45 - 0.15 * max(0.0, y - 0.7) / (th - 0.7) + out
        front = math.atan2(th - 0.85, 0.55)                       # 前面の上の斜面（水平からの角）
        # 前の右の大きな箱（斜面に埋めて立てる）と、左の張り出し
        box((-0.98, 1.2, 1.37), (0.62, 0.95, 0.34), C, rot=(-0.32, 0, 0), bevel=0.05)
        box((-0.98, 1.24, 1.545), (0.48, 0.74, 0.03), C, rot=(-0.32, 0, 0), bevel=0.012)
        box((1.02, 1.12, 1.35), (0.5, 0.5, 0.32), C, rot=(-0.5, 0, 0), bevel=0.06)
        for s in (1, -1):
            # 側面の扉と蓋、取っ手、鋲
            box((s * 1.455, 0.42, -0.1), (0.03, 0.55, 0.85), C, bevel=0.012)
            box((s * sx(1.12), 1.12, -1.15), (0.04, 0.82, 0.72), C, rot=(0, 0, s * lean), bevel=0.02)
            tube([(s * sx(y, 0.03), y, z) for y, z in ((0.75, -0.85), (1.5, -0.85), (1.5, -1.45), (0.75, -1.45), (0.75, -0.85))], 0.01, BLACK, far=False)
            tube([(s * sx(1.0, 0.02), 1.0, -0.95), (s * sx(1.0, 0.08), 1.0, -0.98), (s * sx(1.2, 0.08), 1.2, -0.98), (s * sx(1.2, 0.02), 1.2, -0.95)], 0.012, C, True)
            box((s * sx(1.15), 1.15, 0.15), (0.06, 0.42, 0.8), C, rot=(0, 0, s * lean), bevel=0.02)
            bolts([(s * 1.452, y, 1.2 - i * 0.24) for i in range(13) for y in (0.13, 0.66)], 0.018, C, (s, 0, 0), 0.014)
            bolts([(s * 1.47, y, z) for y in (0.22, 0.62) for z in (-0.46, 0.26)], 0.022, C, (s, 0, 0), 0.016)
            # 前の下の角の発煙弾発射筒（2本）
            box((s * 1.43, 0.32, 1.32), (0.16, 0.14, 0.4), C, bevel=0.02)
            for z in (1.2, 1.42):
                cyl((s * 1.46, 0.34, z), (s * 1.62, 0.58, z + 0.08), 0.065, C, seg=12)
            tube([(s * 1.28, th - 0.02, 0.85), (s * 1.31, th + 0.1, 0.8), (s * 1.31, th + 0.1, -1.6), (s * 1.28, th - 0.02, -1.65)], 0.015, C, True)
            box((s * 0.68, 0.72, -2.08), (1.15, 1.0, 0.26), C, bevel=0.035)
            for y in (0.5, 0.95):
                box((s * 0.68, y, -2.215), (0.8, 0.05, 0.03), C, bevel=0.0, far=False)
            cyl((s * 1.05, th - 0.02, -1.75), (s * 1.05, th + 0.12, -1.75), 0.055, C, seg=10)
            tube([(s * 1.05, th + 0.12, -1.75), (s * 1.07, th + 1.3, -1.8)], 0.009, BLACK, far=False)
        # 屋根: 左右の展望塔、機銃、照準塔、換気筒
        cupola(-0.7, th - 0.01, -0.1, 0.36, 0.24, C, 7)
        mg(-0.7, th + 0.26, 0.3, length=1.3)
        box((-0.7, th + 0.24, 0.28), (0.08, 0.1, 0.12), C, bevel=0.01)
        cupola(0.65, th - 0.01, -0.5, 0.34, 0.14, C, 5)
        box((0.85, th + 0.07, 0.55), (0.34, 0.16, 0.34), C, bevel=0.03)
        box((0.85, th + 0.34, 0.55), (0.24, 0.42, 0.24), C, bevel=0.03)
        box((0.85, th + 0.4, 0.675), (0.16, 0.16, 0.012), GLASS, False, bevel=0, far=False)
        cyl((-0.2, th - 0.02, 0.6), (-0.2, th + 0.14, 0.6), 0.11, C, seg=14, bevel=0.03)
        box((0, th + 0.02, -1.2), (1.5, 0.06, 0.8), C, bevel=0.015)
        for z in (0.35, -0.75, -1.65):
            weld([(-1.26, th, z), (1.26, th, z)], C, 0.008)

        node("gun")
        box((0, 0, -0.1), (0.9, 0.85, 0.35), C, bevel=0.2)
        cyl((0, 0, 0.0), (0, 0, 0.42), 0.46, C, r1=0.27, seg=28, bevel=0.05)      # 丸い防盾
        cyl((0, 0, 0.4), (0, 0, 1.0), 0.2, C, seg=18, bevel=0.02)
        for x, y in ((0.0, 0.29), (0.24, -0.17), (-0.24, -0.17)):                  # 砲身の上と下の復座筒
            cyl((x, y, 0.15), (x, y, 1.3), 0.095, C, seg=14, bevel=0.012)
            cyl((x, y, 1.3), (x, y, 1.6), 0.055, STEEL, False, seg=10)
        box((0, 0.1, 1.55), (0.16, 0.44, 0.09), C, bevel=0.02)
        box((0, -0.12, 1.55), (0.6, 0.14, 0.09), C, bevel=0.02)
        barrel(C, muzzle, 0.108, "double", sleeve=0.3, start=1.0)
    return O, M, build
