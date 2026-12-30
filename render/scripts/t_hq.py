# 作戦司令部（司令部戦・侵攻戦の目標。敵味方どちらにも出る。撃たない）
#   八角形のコンクリートの掩体の上に、窓の帯が光る管制塔。屋上で大きなレーダーが回る（回すのは game.js）
#   4隅に通信塔、甲板に衛星アンテナと発電機。縁は黄と黒の警告帯、後ろに防爆扉
#   大きさは前の見た目（要塞砲（重）の2倍）とほぼ同じ: 幅12.8・奥行14・甲板2.6。当たり判定とシールドの大きさを変えないため
#   陣営の色の灯り（通信塔の先・屋上の回転灯）は game.js がつける
from tanklib import *
from tanklib import node
import math

FAR_ONLY = True                  # 敵専用と同じ扱い（遠景モデルだけ）
FULL_FAR = True                  # 遠景でも細部を省かない（近くで見る目標なので）

CON, CON_D, BASE = 0x8f8c82, 0x6f6c64, 0x5e5c56          # コンクリート
ARM, ARM_D = 0x59605a, 0x3e433f                           # 装甲（灰緑）
YEL, GLOW, SCREEN, REDL = 0xf0bd2a, 0xffc35a, 0x6fe6ff, 0xff3a2a
DECK, TH = 2.6, 3.0
ORIGINS = {"hull": (0, 0, 0), "turret": (0, DECK, 0), "gun": (0, DECK + TH, 0), "barrel": (0, DECK + TH, 0)}
# 砲塔の当たり箱は管制塔の本体だけ（通信塔・レーダーは含めない）
META = {"deck": DECK, "th": TH, "tz": 0, "gunY": TH, "gunZ": 0, "muzzle": 1.0, "box": [[-3.7, 0, -3.7], [3.7, TH, 3.7]]}


def octa(r, rot=0.5):
    return [(math.sin(2 * math.pi * (i + rot) / 8) * r, math.cos(2 * math.pi * (i + rot) / 8) * r) for i in range(8)]


def ap(r):
    """八角形（頂点の半径 r）の辺の中心までの距離"""
    return r * math.cos(math.pi / 8)


def side(r):
    return 2 * r * math.sin(math.pi / 8)


def faces():
    """8つの辺の向き（0 が正面）"""
    return [2 * math.pi * i / 8 for i in range(8)]


def at(a, d, y, along=0.0):
    """向き a・中心からの距離 d・高さ y の点（along は辺に沿ったずれ）"""
    return (math.sin(a) * d + math.cos(a) * along, y, math.cos(a) * d - math.sin(a) * along)


def hazard(r, y0, y1, n=7, out=0.03):
    """八角形の縦の面に、黄と黒の帯（辺ごとに n 個）"""
    L = side(r)
    for a in faces():
        for k in range(n):
            u = (k + 0.5) / n * L - L / 2
            box(at(a, ap(r) + out, (y0 + y1) / 2, u), (L / n * 0.98, y1 - y0, 0.06), YEL if k % 2 == 0 else BLACK, False, (0, a, 0), bevel=0)


def mast(a, d, h):
    """通信塔: 4本の柱と横桁、先に赤い灯"""
    cx, _, cz = at(a, d, 0)
    y0, w = DECK, 0.32
    pts = [(cx + sx * w, cz + sz * w) for sx, sz in ((1, 1), (-1, 1), (-1, -1), (1, -1))]
    box((cx, y0 + 0.2, cz), (1.1, 0.4, 1.1), ARM_D, False)
    for x, z in pts:
        cyl((x, y0 + 0.35, z), (cx + (x - cx) * 0.35, y0 + h, cz + (z - cz) * 0.35), 0.045, STEEL, False, seg=6)
    for k in range(1, 6):
        y = y0 + 0.35 + (h - 0.35) * k / 6; s = 1 - 0.65 * k / 6
        q = [(cx + (x - cx) * s, y, cz + (z - cz) * s) for x, z in pts]
        for p0, p1 in zip(q, q[1:] + q[:1]):
            cyl(p0, p1, 0.03, STEEL, False, seg=5)
    cyl((cx, y0 + h, cz), (cx, y0 + h + 1.6, cz), 0.05, STEEL, False, seg=6)       # 先の細い棒
    for k in (0.3, 0.75):                                                            # 小さな板アンテナ
        y = y0 + h * k
        box((cx + math.sin(a) * 0.32, y, cz + math.cos(a) * 0.32), (0.5, 0.7, 0.08), WHITE, False, (0, a, 0))
    cyl((cx, y0 + h + 1.6, cz), (cx, y0 + h + 1.85, cz), 0.13, REDL, False, seg=10)   # 赤い灯


def dish(c, yaw, tilt, r):
    """衛星アンテナ: 台・首・皿（浅い円すい）・受信部"""
    x, y, z = c
    box((x, y + 0.25, z), (1.2, 0.5, 1.2), ARM_D, False)
    cyl((x, y + 0.5, z), (x, y + 1.3, z), 0.16, STEEL, False, seg=10)
    d = (math.sin(yaw) * math.cos(tilt), math.sin(tilt), math.cos(yaw) * math.cos(tilt))
    h = (x, y + 1.4, z)
    back = tuple(h[i] - d[i] * 0.15 for i in range(3)); front = tuple(h[i] + d[i] * 0.45 for i in range(3))
    cyl(back, front, 0.3, WHITE, False, r1=r, seg=24)
    cyl(front, tuple(front[i] + d[i] * 0.02 for i in range(3)), r * 0.98, 0xd6d8dc, False, seg=24)
    tip = tuple(h[i] + d[i] * (r * 1.05) for i in range(3))
    for k in range(3):
        b = 2 * math.pi * k / 3
        u = (math.cos(b) * math.cos(yaw), math.sin(b), -math.cos(b) * math.sin(yaw))
        cyl(tuple(front[i] + u[i] * r * 0.85 for i in range(3)), tip, 0.03, STEEL, False, seg=5)
    cyl(tip, tuple(tip[i] + d[i] * 0.25 for i in range(3)), 0.09, ARM_D, False, seg=8)


def build():
    # ---------------------------------------------------------------- 掩体（車体）
    node("hull")
    plan_prism(octa(7.0), 0, 0.3, BASE, False, octa(6.9), bevel=0.04)                   # 基礎
    plan_prism(octa(6.6), 0.3, 2.25, CON, False, octa(5.75), bevel=0.06)                # 斜めの壁
    plan_prism(octa(5.85), 2.25, DECK, ARM_D, False, bevel=0.03)                         # 縁（警告帯）
    hazard(5.85, 2.29, DECK - 0.04)
    plan_prism(octa(5.6), DECK - 0.02, DECK + 0.05, CON_D, False, bevel=0)              # 甲板
    # 壁の光る細窓と、上の庇（後ろの1面は扉）
    for i, a in enumerate(faces()):
        if i == 4:
            continue
        d = ap(6.6) + (ap(5.75) - ap(6.6)) * (1.45 - 0.3) / 1.95
        for u in (-1.2, 0, 1.2):
            box(at(a, d + 0.02, 1.45, u), (0.8, 0.2, 0.3), GLOW, False, (0, a, 0), bevel=0)
            box(at(a, d + 0.12, 1.62, u), (1.0, 0.08, 0.45), ARM_D, False, (0, a, 0), bevel=0)
    # 後ろの防爆扉（黄と黒の枠、両側に赤い灯）
    a = math.pi; dz = ap(6.6) + 0.15
    box(at(a, dz + 0.25, 1.05, 0), (3.6, 1.9, 0.6), YEL, False, (0, a, 0))
    for k in range(8):
        box(at(a, dz + 0.56, 1.05, -1.6 + k * 0.457), (0.22, 1.85, 0.04), BLACK, False, (0, a, 0), bevel=0)
    box(at(a, dz + 0.6, 0.95, 0), (2.8, 1.6, 0.12), ARM, False, (0, a, 0))
    box(at(a, dz + 0.68, 0.95, 0), (0.06, 1.5, 0.06), BLACK, False, (0, a, 0), bevel=0)      # 扉の合わせ目
    for u in (-2.1, 2.1):
        cyl(at(a, dz + 0.5, 1.9, u), at(a, dz + 0.75, 1.9, u), 0.14, REDL, False, seg=10)
    for u in (-1.0, 1.0):                                                                     # 扉までの斜路の縁
        box(at(a, dz + 1.4, 0.18, u * 1.75), (0.25, 0.36, 2.0), CON_D, False, (0, a, 0))
    box(at(a, dz + 1.4, 0.08, 0), (3.3, 0.16, 2.0), BASE, False, (0, a, 0))
    # 正面の大きな装甲板と、陣営の印を出す白い枠（印そのものは game.js の灯り）
    a = 0.0
    box(at(a, ap(6.15) + 0.2, 1.3, 0), (3.2, 1.3, 0.3), ARM, False, (-0.42, a, 0))
    box(at(a, ap(6.15) + 0.37, 1.3, 0), (2.4, 0.18, 0.05), WHITE, False, (-0.42, a, 0), bevel=0)
    # 通信塔（4隅）
    for k, h in zip(range(4), (8.5, 7.0, 8.5, 7.0)):
        mast(math.pi / 4 + k * math.pi / 2, 5.0, h)
    # 衛星アンテナ（前の左右）
    dish(at(0.42, 4.6, DECK, 0), 0.5, 0.75, 1.2)
    dish(at(-0.42, 4.6, DECK, 0), -0.5, 0.55, 0.95)
    # 発電機と通信の箱（後ろの左右）、間をつなぐ管
    for s in (1, -1):
        c = at(math.pi + s * 0.55, 4.6, DECK + 0.55, 0)
        box(c, (1.6, 1.1, 1.0), ARM, False, (0, math.pi + s * 0.55, 0))
        box((c[0], c[1] + 0.58, c[2]), (1.2, 0.06, 0.7), ARM_D, False, (0, math.pi + s * 0.55, 0), bevel=0)
        cyl((c[0] - s * 0.3, c[1] + 0.55, c[2]), (c[0] - s * 0.3, c[1] + 1.0, c[2]), 0.09, BLACK, False, seg=8)   # 排気
        box(at(math.pi + s * 0.55, 4.6 + 0.52, DECK + 0.6, 0), (0.6, 0.3, 0.04), GLOW, False, (0, math.pi + s * 0.55, 0), bevel=0)
    # 土のうの低い壁（前の3面）
    for a in (-math.pi / 4, 0, math.pi / 4):
        for k in range(5):
            u = (k - 2) * 0.62
            box(at(a, ap(7.0) + 0.45, 0.42, u), (0.6, 0.24, 0.4), 0x8a7a55, False, (0, a, 0), bevel=0.05)
            if k < 4:
                box(at(a, ap(7.0) + 0.45, 0.64, u + 0.31), (0.6, 0.22, 0.38), 0x80714f, False, (0, a, 0), bevel=0.05)

    # ---------------------------------------------------------------- 管制塔（砲塔の節。回さない）
    node("turret")
    plan_prism(octa(3.7), 0, 1.55, ARM, False, octa(3.25), bevel=0.05)                  # 下の装甲
    plan_prism(octa(3.28), 1.55, 1.68, ARM_D, False, bevel=0)
    plan_prism(octa(3.25), 1.68, 2.55, 0x1b2731, False, octa(3.58), bevel=0)            # 外へ傾いた窓（管制塔）
    for v in octa(3.28):                                                                  # 窓の柱
        x, z = v; k = 3.6 / 3.28
        cyl((x, 1.66, z), (x * k, 2.56, z * k), 0.07, ARM_D, False, seg=6)
    for a in faces():                                                                     # 窓の中の光る画面と、下の灯りの線
        r = ap(3.25) + 0.04
        box(at(a, r + 0.02, 1.76, 0), (side(3.25) * 0.9, 0.08, 0.06), SCREEN, False, (0, a, 0), bevel=0)
        for u in (-0.55, 0.55):
            box(at(a, r + 0.13, 2.05, u), (0.55, 0.3, 0.04), GLOW if u < 0 else SCREEN, False, (0, a, -0.0), bevel=0)
    plan_prism(octa(3.75), 2.55, 2.72, ARM_D, False, bevel=0.03)                         # 庇
    plan_prism(octa(3.1), 2.72, TH, ARM, False, octa(2.2), bevel=0.04)                   # 屋根
    hazard(3.75, 2.58, 2.70, 5, 0.02)
    for a in faces():                                                                    # 下の装甲の銃眼と鋲
        d = ap(3.7) - 0.18
        box(at(a, d, 0.75, 0), (1.3, 0.16, 0.3), BLACK, False, (0, a, 0), bevel=0)
        for u in (-1.2, 1.2):
            cyl(at(a, d - 0.05, 0.3, u), at(a, d + 0.06, 0.3, u), 0.07, ARM_D, False, seg=8)
    cyl((-1.5, TH - 0.1, -1.0), (-1.5, TH + 0.2, -1.0), 0.4, ARM_D, False, seg=14)       # 屋上の点検口
    cyl((1.6, TH - 0.1, -0.9), (1.6, TH + 2.2, -0.9), 0.04, STEEL, False, seg=6)           # むちアンテナ
    cyl((1.1, TH - 0.1, -1.5), (1.1, TH + 1.6, -1.5), 0.04, STEEL, False, seg=6)

    # ---------------------------------------------------------------- 回るレーダー（砲の節と砲身の節。game.js が回す）
    node("gun")
    cyl((0, -0.05, 0), (0, 0.5, 0), 1.1, ARM_D, False, r1=0.8, seg=20)                  # 台座
    cyl((0, 0.5, 0), (0, 0.75, 0), 0.75, STEEL, False, seg=20)
    box((0, 1.0, 0), (1.1, 0.5, 0.9), ARM, False)                                         # 回る首
    for s in (1, -1):                                                                     # 板を支える腕
        cyl((s * 0.45, 1.1, 0.0), (s * 1.6, 1.55, 0.5), 0.09, STEEL, False, seg=8)
    # 大きな平面アンテナ（前を向き、少し上を向く）
    T = (-0.35, 0, 0)
    box((0, 1.75, 0.55), (4.6, 2.2, 0.35), WHITE, False, T)
    box((0, 1.75 + 0.02, 0.73), (4.3, 1.95, 0.05), 0x26323c, False, T, bevel=0)            # 面
    for i in range(7):                                                                    # 素子の列（光る）
        x = -1.8 + i * 0.6
        box((x, 1.75 + 0.03, 0.77), (0.08, 1.7, 0.03), SCREEN, False, T, bevel=0)
    box((0, 2.95, 0.15), (4.8, 0.12, 0.3), YEL, False, T, bevel=0)                         # 上の縁
    node("barrel")
    # 後ろの小さな敵味方識別のアンテナ
    box((0, 1.4, -0.75), (2.6, 0.45, 0.2), WHITE, False, (0.25, 0, 0))
    for i in range(5):
        box((-1.0 + i * 0.5, 1.4, -0.86), (0.12, 0.35, 0.04), REDL, False, (0.25, 0, 0), bevel=0)
    cyl((0, 1.0, -0.3), (0, 1.25, -0.7), 0.08, STEEL, False, seg=8)
