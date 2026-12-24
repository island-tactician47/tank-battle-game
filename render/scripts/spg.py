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


# ============================================================ 車両ごと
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
            tube([(s * 1.38, deck + 0.1, 0.9), (s * 1.27, deck + 0.75, 0.9), (s * 1.27, deck + 0.75, -0.1), (s * 1.38, deck + 0.1, -0.1)], 0.018, C, True)
            box((s * 1.0, deck + 0.9, 2.0), (0.14, 0.12, 0.08), C)
        hatch(0.55, deck + 1.15, 0.35, 0.32, C)
        hatch(-0.55, deck + 1.15, -0.1, 0.32, C)
        cupola(-0.6, deck + 1.15, 0.85, 0.3, 0.1, C)
        periscope(0.55, deck + 1.15, 1.3, C)
        grille(0, deck, -1.1, 1.7, 7)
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
        lathe_x((0.65, deck + 0.4, 2.55), [(0.1, -0.05), (0.26, -0.05), (0.26, 0.05), (0.1, 0.05)], STEEL, False, 16)
        for s in (1, -1):
            box((s * 0.6, 0.5, -3.35), (0.5, 0.5, 0.1), STEEL, False, rot=(-0.4, 0, 0))             # 駐鋤
            box((s * 0.6, 0.85, -3.2), (0.12, 0.12, 0.55), C, rot=(-0.6, 0, 0))
        node("turret")
        for s in (1, -1):                                                                        # 大きな三角の砲架
            side_prism([(1.3, 0.0), (0.75, gunY + 0.22), (0.2, gunY + 0.22), (-1.2, 0.0)], s * 0.34, s * 0.46, C)
            cyl((s * 0.44, gunY, gunZ), (s * 0.6, gunY, gunZ), 0.16, STEEL, False, seg=14)
        box((0, 0.1, 0), (1.0, 0.2, 2.4), C)
        lathe_x((0.68, gunY - 0.35, -0.2), [(0.18, -0.02), (0.24, -0.02), (0.24, 0.02), (0.18, 0.02)], STEEL, False, 16)
        cradle(C, 0.15, 2.4, (-0.42, 0.33))
        barrel(C, muzzle, 0.145, sleeve=0.42, start=0.3)
    return O, M, build


def f3():
    """AMX-13 F3: AMX-13 の車体の後ろに155mm砲がむき出し。後端に大きな駐鋤2枚"""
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
        hatch(0.55, deck, 1.15, 0.26, C)
        for i in (-1, 0, 1):
            periscope(0.55 + i * 0.22, deck, 1.48, C)
        grille(-0.5, deck, 1.25, 0.75, 5)
        lathe_x((0, 1.2, 2.18), [(0.1, -0.02), (0.36, -0.02), (0.36, 0.02), (0.1, 0.02)], RUBBER, False, 18)   # 前に積んだ予備転輪
        for s in (1, -1):
            box((s * 1.05, deck + 0.18, -0.2), (0.4, 0.36, 1.5), C, bevel=0.03)                     # 弾薬と乗員の箱
            tube([(s * 1.22, deck + 0.36, 0.55), (s * 1.22, deck + 0.62, 0.3), (s * 1.22, deck + 0.62, -0.9)], 0.018, C, True)
            box((s * 0.78, 0.82, -2.72), (0.18, 0.2, 0.8), C, rot=(-0.55, 0, 0))                     # 駐鋤の腕
            box((s * 0.78, 0.55, -3.08), (0.72, 0.78, 0.1), C, rot=(-0.3, 0, 0), bevel=0.03)
        node("turret")
        cyl((0, -0.1, 0), (0, 0.14, 0), 0.62, C, seg=22, bevel=0.02)
        for s in (1, -1):
            side_prism([(0.7, 0.1), (0.5, gunY + 0.18), (0.15, gunY + 0.18), (-0.55, 0.1)], s * 0.25, s * 0.36, C)
            cyl((s * 0.34, gunY, gunZ), (s * 0.46, gunY, gunZ), 0.12, STEEL, False, seg=12)
        cradle(C, 0.11, 1.9, (-0.32, 0.26))
        barrel(C, muzzle, 0.108, "double", sleeve=0.45, start=0.3)
    return O, M, build


def _m109_hull(C, W, tk, deck):
    """M109 系の車体: 前が斜めに切れた浅い箱、7個の転輪、上の転輪なし"""
    gear(C, W, tk, 0.3, [1.85, 1.22, 0.59, -0.04, -0.67, -1.3, -1.93], (2.6, 0.78, 0.33), (-2.6, 0.62, 0.28), (), True, "dish", False, 0.15)
    tub(C, W, tk, [(2.9, 1.05), (2.25, 0.46), (-2.6, 0.46), (-2.9, 0.95)])
    side_prism([(3.08, 1.05), (2.2, deck), (-3.1, deck), (-3.1, 0.95), (-2.9, 0.92), (2.9, 0.92)], -W / 2 + 0.05, W / 2 - 0.05, C, bevel=0.03)
    hatch(0.75, deck, 1.85, 0.27, C)
    for i in (-1, 0, 1):
        periscope(0.75 + i * 0.2, deck, 2.14, C)
    grille(-0.6, deck, 2.0, 0.85, 6)
    lamps(C, 1.3, deck - 0.02, 2.55, 0.07)
    for s in (1, -1):
        box((s * 0.55, 0.9, 2.98), (0.1, 0.16, 0.12), C, bevel=0.02)
        box((s * 1.12, 0.85, -3.14), (0.5, 0.55, 0.06), C, bevel=0.015)                            # 後ろの駐鋤（たたんだ状態）
    box((0, 1.05, -3.14), (1.0, 0.9, 0.05), C, bevel=0.02)                                         # 後ろの扉
    cable([(-1.2, 1.0, 3.04), (-0.3, 0.9, 3.12), (0.3, 0.9, 3.12), (1.2, 1.0, 3.04)])


def _m109_turret(C, deck, tz, th, roof_slope=True):
    node("turret")
    side_prism([(1.6, 0.02), (1.25, th), (-1.85, th), (-1.95, th * 0.8), (-1.95, 0.02)], -1.45, 1.45, C, bevel=0.05)
    for s in (1, -1):
        side_details(C, 1.47, th * 0.48, -0.55, 0.75, th * 0.72, s)
        side_details(C, 1.47, th * 0.62, 0.62, 0.45, th * 0.4, s)
        box((s * 0.78, th * 0.45, -2.1), (0.85, th * 0.68, 0.28), C, bevel=0.03)                     # 後ろの物入れ
        tube([(s * 1.46, th + 0.02, 1.0), (s * 1.46, th + 0.14, 0.8), (s * 1.46, th + 0.14, -1.5), (s * 1.46, th + 0.02, -1.7)], 0.016, C, True)
    cyl((-0.7, th, 0.25), (-0.7, th + 0.3, 0.25), 0.42, C, seg=20, bevel=0.02)                      # 車長の背の高い展望塔（右）
    hatch(-0.7, th + 0.3, 0.25, 0.32, C)
    mg(-0.7, th + 0.3, 0.68, length=1.3)
    hatch(0.65, th, -0.35, 0.3, C)
    periscope(0.55, th, 0.85, C, 0, 0.3)
    tube([(1.15, th, -1.7), (1.15, th + 1.1, -1.7)], 0.012, BLACK)


def _m109(C, muzzle, r, brake, extractor, mantlet=True):
    W, tk, deck = 3.15, 0.38, 1.5
    tz, gunY, gunZ, th = -0.95, 0.52, 1.5, 1.1
    O, M = _meta(deck, tz, gunY, gunZ, muzzle, th, None)

    def build():
        node("hull")
        _m109_hull(C, W, tk, deck)
        _m109_turret(C, deck, tz, th)
        node("gun")
        box((0, 0, 0.0), (1.15, 0.7, 0.3), C, bevel=0.09)
        box((0, 0, 0.22), (0.62, 0.55, 0.22), C, bevel=0.1)
        cyl((0, 0, 0.3), (0, 0, 0.85), r * 2.1, C, seg=18, bevel=0.02)
        for x in (-0.3, 0.3):
            cyl((x, 0.2, 0.2), (x, 0.2, 0.75), 0.07, C, seg=10)
        barrel(C, muzzle, r, brake, sleeve=0.3, extractor=extractor, start=0.8)
    return O, M, build


def m109():
    """M109: 短い23口径の155mm。大きな二室の制退器と、そのすぐ後ろの太い排煙器"""
    return _m109(0x4a5533, 2.75, 0.13, "big", (0.62, 0.86))


def m109g():
    """M109G: ドイツ仕様。砲が少し長く、横穴の多いドイツ式の制退器"""
    return _m109(0x5c6338, 3.3, 0.125, "slot", (0.55, 0.76))


def m109a6():
    """M109A6 パラディン: 同じ車体に、後ろへ長く角ばった大きな砲塔と39口径砲"""
    C, W, tk, deck = 0xa89668, 3.15, 0.38, 1.5
    tz, gunY, gunZ, th, muzzle = -1.0, 0.6, 1.55, 1.3, 5.4
    O, M = _meta(deck, tz, gunY, gunZ, muzzle, th, None)

    def build():
        node("hull")
        _m109_hull(C, W, tk, deck)
        node("turret")
        side_prism([(1.6, 0.05), (1.35, th * 0.75), (0.95, th), (-2.3, th), (-2.3, 0.3), (-1.9, 0.02), (1.4, 0.0)], -1.55, 1.55, C, bevel=0.05)
        for s in (1, -1):
            side_details(C, 1.57, th * 0.5, -0.45, 0.8, th * 0.7, s)
            side_details(C, 1.57, th * 0.55, -1.55, 1.0, th * 0.55, s)
            box((s * 0.75, th * 0.55, -2.45), (1.2, th * 0.6, 0.32), C, bevel=0.03)
            box((s * 1.05, th * 0.62, 1.38), (0.55, 0.36, 0.3), C, bevel=0.04)                        # 前の角の張り出し
            smoke(C, 1.3, th * 0.86, 1.2, 3, s)
        cyl((-0.75, th, -0.1), (-0.75, th + 0.2, -0.1), 0.42, C, seg=20, bevel=0.02)
        hatch(-0.75, th + 0.2, -0.1, 0.32, C)
        mg(-0.75, th + 0.2, 0.35, length=1.3)
        hatch(0.7, th, -0.7, 0.3, C)
        box((0.6, th + 0.09, 0.5), (0.45, 0.18, 0.4), C, bevel=0.03)
        for x in (1.25, -1.25):
            tube([(x, th, -2.0), (x, th + 1.1, -2.0)], 0.012, BLACK)
        node("gun")
        box((0, 0, 0.0), (1.0, 0.68, 0.4), C, bevel=0.1)
        cyl((0, 0, 0.2), (0, 0, 0.95), 0.25, C, seg=18, bevel=0.03)
        barrel(C, muzzle, 0.11, "double", sleeve=0.35, extractor=(0.6, 0.76), start=0.9)
    return O, M, build


def t75():
    """75式: 6個の大きな転輪、後ろ寄りの背の高い六角形の砲塔。前面に角形の前照灯"""
    C, W, tk, deck = 0x46512f, 3.09, 0.4, 1.4
    tz, gunY, gunZ, th, muzzle = -1.05, 0.55, 1.45, 1.15, 4.2
    O, M = _meta(deck, tz, gunY, gunZ, muzzle, th, None)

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
        node("turret")
        plan_prism([(0.62, 1.55), (1.45, 0.55), (1.45, -1.75), (-1.45, -1.75), (-1.45, 0.55), (-0.62, 1.55)], 0.02, th, C, True,
                   [(0.55, 1.2), (1.3, 0.45), (1.3, -1.7), (-1.3, -1.7), (-1.3, 0.45), (-0.55, 1.2)], bevel=0.04)
        for s in (1, -1):
            side_details(C, 1.44, th * 0.45, -0.7, 0.85, th * 0.62, s)
            box((s * 0.62, th * 0.55, -1.95), (0.9, th * 0.6, 0.34), C, bevel=0.03)
            tube([(s * 0.2, th * 0.95, -1.9), (s * 1.05, th * 0.95, -2.15), (s * 1.05, th * 0.35, -2.15)], 0.018, C, True)   # 後ろのかご
        turret_fittings(C, 2.9, th, 3.3, 0.6, -0.65, 0.0)
        box((0.8, th + 0.11, 0.55), (0.32, 0.22, 0.34), C, bevel=0.03)
        node("gun")
        box((0, 0, -0.05), (0.85, 0.68, 0.36), C, bevel=0.14)
        cyl((0, 0, 0.1), (0, 0, 0.9), 0.24, C, r1=0.17, seg=18, bevel=0.02)
        barrel(C, muzzle, 0.11, "big", sleeve=0.3, extractor=(0.58, 0.75), start=0.85)
    return O, M, build


def abbot():
    """FV433 アボット: 前が鋭く下がる車体に5個の転輪。後ろ寄りの丸みのある背の高い砲塔と細い105mm"""
    C, W, tk, deck = 0x44502f, 2.64, 0.34, 1.35
    tz, gunY, gunZ, th, muzzle = -0.9, 0.55, 1.2, 1.1, 3.55
    O, M = _meta(deck, tz, gunY, gunZ, muzzle, th, None)

    def build():
        node("hull")
        gear(C, W, tk, 0.31, [1.45, 0.72, -0.01, -0.74, -1.5], (2.2, 0.76, 0.3), (-2.2, 0.66, 0.27), (1.0, -0.6), True, "disc", False, 0.14)
        tub(C, W, tk, [(2.35, 0.95), (1.9, 0.45), (-2.2, 0.45), (-2.5, 0.95)])
        side_prism([(2.55, 0.98), (1.1, deck), (-2.5, deck), (-2.55, 0.98)], -W / 2 + 0.04, W / 2 - 0.04, C, bevel=0.03)
        fenders(C, W, tk, 1.08, -2.55, 2.3)
        lamps(C, 0.95, 1.22, 1.95)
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
        lathe_x((0, th * 0.55, -1.95), [(0.05, -0.03), (0.3, -0.03), (0.3, 0.03), (0.05, 0.03)], C, True, 16)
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
    O, M = _meta(deck, tz, gunY, gunZ, muzzle, th, None)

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
        node("turret")
        cast([(0.75, 1.35), (1.45, 0.6), (1.5, -0.6), (1.25, -1.6), (-1.25, -1.6), (-1.5, -0.6), (-1.45, 0.6), (-0.75, 1.35)],
             [(0.02, 1.0, 1.0, 0), (th * 0.5, 0.98, 0.98, 0), (th * 0.85, 0.86, 0.9, -0.03), (th, 0.72, 0.8, -0.05)], C)
        for s in (1, -1):
            side_details(C, 1.46, th * 0.4, -0.5, 0.6, th * 0.5, s)
            box((s * 0.6, th * 0.45, -1.68), (0.8, th * 0.55, 0.3), C, bevel=0.05)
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
    """2S19 ムスタ: T-80 系の車体に6個の転輪。ほぼ車体幅の背の高い箱形砲塔と、長い47口径砲"""
    C, W, tk, deck = 0x4f5a36, 3.38, 0.56, 1.35
    tz, gunY, gunZ, th, muzzle = -0.55, 0.6, 1.8, 1.45, 6.9
    O, M = _meta(deck, tz, gunY, gunZ, muzzle, th, None)

    def build():
        node("hull")
        gear(C, W, tk, 0.34, [2.0, 1.15, 0.3, -0.65, -1.5, -2.35], (2.85, 0.7, 0.31), (-2.95, 0.74, 0.34), (1.5, 0.0, -1.5), False, "spoke", False, 0.15)
        tub(C, W, tk, [(3.15, 0.95), (2.6, 0.45), (-3.0, 0.45), (-3.3, 0.95)])
        side_prism([(3.5, 0.95), (2.15, deck), (-3.45, deck), (-3.5, 0.95)], -W / 2 + 0.04, W / 2 - 0.04, C, bevel=0.035)
        for s in (1, -1):
            box((s * (W / 2 - 0.03), 1.0, 0.0), (0.06, 0.4, 6.4), C)                                   # 履帯を覆う側板
        hatch(0.0, deck, 2.35, 0.28, C)
        periscope(0.0, deck, 2.62, C)
        lamps(C, 1.3, 1.28, 2.75, 0.09)
        for i in range(2):
            tube([(-1.3, 1.22 + i * 0.05, 2.85 - i * 0.2), (1.3, 1.22 + i * 0.05, 2.85 - i * 0.2)], 0.03, C, True)
        node("turret")
        side_prism([(1.75, 0.02), (1.95, th * 0.3), (1.05, th), (-2.05, th), (-2.15, th * 0.85), (-2.15, 0.02)], -1.62, 1.62, C, bevel=0.06)
        for s in (1, -1):
            side_details(C, 1.64, th * 0.45, -0.35, 0.75, th * 0.68, s)
            box((s * 1.66, th * 0.62, -1.4), (0.1, th * 0.4, 1.0), C, bevel=0.02)
            smoke(C, 1.55, th * 0.55, 1.45, 3, s)
            box((s * 0.85, th * 0.5, -2.3), (1.0, th * 0.62, 0.3), C, bevel=0.03)
        cupola(-0.85, th, -0.2, 0.36, 0.22, C)
        mg(-0.85, th + 0.22, 0.2, length=1.3)
        hatch(0.8, th, -0.6, 0.32, C)
        box((0.75, th + 0.12, 0.45), (0.5, 0.24, 0.45), C, bevel=0.04)
        lathe_x((0, th + 0.05, -1.5), [(0.1, -0.04), (0.35, -0.04), (0.35, 0.04), (0.1, 0.04)], STEEL, False, 14)
        tube([(1.3, th, -1.9), (1.3, th + 1.0, -1.9)], 0.012, BLACK)
        node("gun")
        box((0, 0, -0.1), (0.8, 0.75, 0.5), C, bevel=0.16)
        cyl((0, 0, 0.1), (0, 0, 1.15), 0.24, C, seg=18, bevel=0.03)
        barrel(C, muzzle, 0.11, "slot", sleeve=0.3, extractor=(0.52, 0.66), start=1.1)
    return O, M, build


def t99():
    """99式: 長い車体に7個の転輪、長い角形の砲塔と52口径の長砲身（多孔の制退器）"""
    C, W, tk, deck = 0x46512f, 3.2, 0.45, 1.45
    tz, gunY, gunZ, th, muzzle = -1.0, 0.65, 2.05, 1.5, 7.5
    O, M = _meta(deck, tz, gunY, gunZ, muzzle, th, None)

    def build():
        node("hull")
        gear(C, W, tk, 0.31, [2.45, 1.75, 1.05, 0.35, -0.55, -1.45, -2.35], (3.3, 0.76, 0.32), (-3.3, 0.66, 0.29), (1.4, -0.1, -1.9), True, "dish", False, 0.16)
        tub(C, W, tk, [(3.6, 1.0), (3.0, 0.45), (-3.35, 0.45), (-3.7, 0.95)])
        side_prism([(3.95, 0.98), (3.85, 1.15), (2.4, deck), (-3.9, deck), (-3.95, 0.95)], -W / 2 + 0.04, W / 2 - 0.04, C, bevel=0.035)
        for s in (1, -1):
            box((s * (W / 2 - 0.03), 1.03, -0.1), (0.06, 0.34, 6.6), C)
            box((s * 1.2, 1.32, 3.42), (0.45, 0.24, 0.3), C, bevel=0.03)
            for x in (1.08, 1.31):
                cyl((s * x, 1.32, 3.57), (s * x, 1.32, 3.6), 0.09, LAMP, False, seg=12)
        hatch(0.75, deck, 2.05, 0.28, C)
        periscope(0.75, deck, 2.34, C)
        grille(-0.68, deck, 2.3, 0.9, 7)
        tube([(-0.3, 1.2, 3.3), (0, deck + 0.75, 2.9), (0.3, 1.2, 3.3)], 0.04, C, True)
        node("turret")
        side_prism([(2.15, 0.05), (2.05, th * 0.55), (1.35, th), (-2.45, th), (-2.55, th * 0.8), (-2.55, 0.02)], -1.5, 1.5, C, bevel=0.05)
        for s in (1, -1):
            side_details(C, 1.52, th * 0.45, -0.4, 0.7, th * 0.66, s)
            side_details(C, 1.52, th * 0.55, -1.65, 1.1, th * 0.55, s)
            smoke(C, 1.4, th * 0.8, 1.45, 4, s)
            box((s * 0.75, th * 0.5, -2.72), (1.2, th * 0.6, 0.32), C, bevel=0.03)
        turret_fittings(C, 3.0, th, 4.6, 0.65, -0.7, 0.2)
        box((0.85, th + 0.13, 0.8), (0.4, 0.26, 0.45), C, bevel=0.03)
        box((0, th + 0.05, -1.6), (2.2, 0.1, 0.9), C, bevel=0.02)
        node("gun")
        box((0, 0, -0.05), (0.9, 0.82, 0.46), C, bevel=0.16)
        cyl((0, 0, 0.15), (0, 0, 1.25), 0.26, C, r1=0.19, seg=18, bevel=0.02)
        barrel(C, muzzle, 0.11, "pepper", sleeve=0.3, extractor=(0.55, 0.68), start=1.2)
    return O, M, build


def pzh2000():
    """PzH2000: 前に機関室、後ろに車体幅いっぱいの非常に大きい砲塔。52口径の長砲身"""
    C, W, tk, deck = 0x4a5533, 3.58, 0.55, 1.5
    tz, gunY, gunZ, th, muzzle = -1.15, 0.7, 2.15, 1.65, 7.55
    O, M = _meta(deck, tz, gunY, gunZ, muzzle, th, None)

    def build():
        node("hull")
        gear(C, W, tk, 0.34, [2.35, 1.55, 0.75, -0.05, -0.85, -1.65, -2.45], (3.25, 0.82, 0.34), (-3.3, 0.72, 0.32), (1.4, -0.2, -1.8), True, "dish", False, 0.16)
        tub(C, W, tk, [(3.6, 1.05), (3.0, 0.45), (-3.4, 0.45), (-3.75, 1.0)])
        side_prism([(3.95, 1.05), (3.9, 1.2), (2.2, deck), (-3.9, deck), (-3.95, 1.0)], -W / 2 + 0.04, W / 2 - 0.04, C, bevel=0.04)
        for s in (1, -1):
            for i in range(6):
                box((s * (W / 2 - 0.03), 0.98, 2.6 - i * 1.1), (0.07, 0.5, 1.05), C, bevel=0.012)      # 側面の分割したスカート
        hatch(-0.75, deck, 1.95, 0.28, C)
        periscope(-0.75, deck, 2.24, C)
        grille(0.7, deck, 2.3, 1.0, 8)
        lamps(C, 1.4, 1.45, 3.05, 0.09)
        tube([(-0.35, 1.3, 3.2), (0, deck + 0.75, 2.75), (0.35, 1.3, 3.2)], 0.045, C, True)
        node("turret")
        side_prism([(2.3, 0.05), (2.2, th * 0.45), (1.3, th), (-2.6, th), (-2.7, th * 0.85), (-2.7, 0.02)], -1.74, 1.74, C, bevel=0.07)
        for s in (1, -1):
            side_details(C, 1.76, th * 0.45, -0.3, 0.7, th * 0.66, s)
            side_details(C, 1.76, th * 0.5, -1.7, 1.3, th * 0.6, s)
            smoke(C, 1.62, th * 0.72, 1.35, 4, s)
            tube([(s * 1.72, th, 1.1), (s * 1.72, th + 0.15, 0.9), (s * 1.72, th + 0.15, -2.3), (s * 1.72, th, -2.5)], 0.02, C, True)
        turret_fittings(C, 3.4, th, 4.6, 0.8, -0.85, 0.0)
        box((0.9, th + 0.14, 0.6), (0.5, 0.28, 0.55), C, bevel=0.04)
        box((0, th * 0.5, -2.76), (1.5, th * 0.75, 0.1), C, bevel=0.02)
        node("gun")
        box((0, 0, -0.2), (1.0, 0.9, 0.5), C, bevel=0.18)
        cyl((0, 0, 0.0), (0, 0, 1.3), 0.3, C, r1=0.21, seg=20, bevel=0.03)
        barrel(C, muzzle, 0.12, "pepper", sleeve=0.3, extractor=(0.55, 0.68), start=1.25)
    return O, M, build


def as90():
    """AS-90: 低めで幅の広い角形の砲塔に、前の左右の張り出し。6個の転輪、39口径の砲"""
    C, W, tk, deck = 0x44502f, 3.4, 0.5, 1.4
    tz, gunY, gunZ, th, muzzle = -0.85, 0.55, 1.85, 1.15, 5.5
    O, M = _meta(deck, tz, gunY, gunZ, muzzle, th, None)

    def build():
        node("hull")
        gear(C, W, tk, 0.37, [2.1, 1.22, 0.34, -0.54, -1.42, -2.3], (2.95, 0.82, 0.33), (-3.0, 0.74, 0.3), (1.3, -0.5), True, "dish", False, 0.16)
        tub(C, W, tk, [(3.25, 1.0), (2.7, 0.45), (-3.1, 0.45), (-3.45, 0.98)])
        side_prism([(3.6, 1.0), (2.2, deck), (-3.55, deck), (-3.6, 1.0)], -W / 2 + 0.04, W / 2 - 0.04, C, bevel=0.035)
        fenders(C, W, tk, 1.16, -3.6, 3.35)
        hatch(0.7, deck, 1.95, 0.28, C)
        periscope(0.7, deck, 2.24, C)
        grille(-0.7, deck, 2.1, 0.95, 6)
        lamps(C, 1.3, 1.38, 2.75, 0.08)
        tube([(-0.3, 1.22, 2.95), (0, deck + 0.6, 2.55), (0.3, 1.22, 2.95)], 0.04, C, True)
        node("turret")
        side_prism([(1.85, 0.05), (1.6, th), (-2.2, th), (-2.3, th * 0.8), (-2.3, 0.02)], -1.6, 1.6, C, bevel=0.04)
        for s in (1, -1):
            box((s * 1.05, th * 0.72, 1.78), (0.62, 0.5, 0.42), C, bevel=0.04)                           # 前の左右の張り出し
            side_details(C, 1.62, th * 0.48, 0.2, 0.62, th * 0.62, s)
            side_details(C, 1.62, th * 0.55, -1.2, 1.1, th * 0.55, s)
            smoke(C, 1.5, th * 0.85, 1.0, 4, s)
            box((s * 0.8, th * 0.5, -2.46), (1.25, th * 0.62, 0.3), C, bevel=0.03)
        turret_fittings(C, 3.2, th, 3.9, 0.7, -0.75, 0.05)
        node("gun")
        box((0, 0, -0.1), (0.9, 0.66, 0.44), C, bevel=0.14)
        cyl((0, 0, 0.1), (0, 0, 1.0), 0.23, C, seg=18, bevel=0.03)
        barrel(C, muzzle, 0.11, "double", sleeve=0.35, extractor=(0.62, 0.78), start=0.95)
    return O, M, build


def auf1():
    """AMX-30 AuF1: AMX-30 の車体（5個の大きな転輪、後ろ起動）に、背がとても高い箱形砲塔"""
    C, W, tk, deck = 0x4a5533, 3.15, 0.5, 1.35
    tz, gunY, gunZ, th, muzzle = -0.35, 0.75, 1.6, 1.75, 5.9
    O, M = _meta(deck, tz, gunY, gunZ, muzzle, th, None)

    def build():
        node("hull")
        gear(C, W, tk, 0.36, [1.85, 0.93, 0.01, -0.91, -1.83], (2.65, 0.74, 0.3), (-2.65, 0.76, 0.33), (1.4, 0.45, -0.45, -1.35), False, "disc", False, 0.15)
        tub(C, W, tk, [(2.95, 0.98), (2.4, 0.45), (-2.8, 0.45), (-3.1, 0.98)])
        side_prism([(3.3, 0.98), (1.9, deck), (-3.25, deck), (-3.3, 0.98)], -W / 2 + 0.04, W / 2 - 0.04, C, bevel=0.035)
        fenders(C, W, tk, 1.12, -3.3, 3.05)
        hatch(0.6, deck, 1.65, 0.27, C)
        for i in (-1, 0, 1):
            periscope(0.6 + i * 0.2, deck, 1.94, C)
        lamps(C, 1.15, 1.3, 2.45, 0.085)
        grille(0, deck, -2.3, 1.7, 6)
        node("turret")
        side_prism([(1.6, 0.05), (1.75, th * 0.35), (1.2, th), (-1.75, th), (-1.95, th * 0.82), (-1.95, 0.05)], -1.45, 1.45, C, bevel=0.09)
        for s in (1, -1):
            side_details(C, 1.47, th * 0.42, -0.25, 0.7, th * 0.62, s)
            box((s * 1.49, th * 0.7, -1.2), (0.06, th * 0.32, 0.9), C, bevel=0.015)
            smoke(C, 1.35, th * 0.62, 1.3, 2, s)
            box((s * 0.65, th * 0.45, -2.1), (1.0, th * 0.62, 0.3), C, bevel=0.03)
        cupola(-0.7, th, -0.1, 0.36, 0.24, C)
        mg(-0.7, th + 0.24, 0.3, length=1.3)
        hatch(0.7, th, -0.6, 0.32, C)
        box((0.75, th + 0.13, 0.55), (0.45, 0.26, 0.45), C, bevel=0.04)
        tube([(1.2, th, -1.6), (1.2, th + 1.2, -1.6)], 0.012, BLACK)
        node("gun")
        box((0, 0, -0.05), (0.75, 0.75, 0.4), C, bevel=0.15)
        cyl((0, 0, 0.1), (0, 0, 1.2), 0.22, C, r1=0.17, seg=18, bevel=0.02)
        barrel(C, muzzle, 0.108, "double", sleeve=0.3, start=1.15)
    return O, M, build
