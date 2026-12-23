# 戦車の部品と書き出し。座標はゲームと同じ: +x=左, +y=上, +z=前（Blender では (x, -z, y) に置く）
import bpy, bmesh, math, random, base64, json
from mathutils import Vector
from mathutils.bvhtree import BVHTree

FAR = False                       # True のとき細部を省いた遠景用を作る
NODE = "hull"
OBJS = {"hull": [], "turret": [], "gun": [], "barrel": []}
ORIGIN = {}                       # ノードの原点（車体座標）。AO の計算で使う
TREAD = 0                         # 0 以外の間に作った部品は履帯（ゲームで回して見せる）。値 1〜254 は板が動く向き（_toward）
TRACKINFO = {}                    # 履帯の板の間隔（pitch）と、上下の境の高さ（mid）。build.py が meta に入れる

# 色（sRGB）。paint=True の面だけ迷彩がかかる
RUBBER, STEEL, TRACK, BLACK, GLASS, WOOD, RUST, WHITE, LAMP = 0x2a2a27, 0x45433c, 0x37342f, 0x111110, 0x24333a, 0x6a4a2a, 0x4a3326, 0xe6e4d8, 0xd8d2b0


def reset():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    for m in list(bpy.data.meshes):
        bpy.data.meshes.remove(m)
    for k in OBJS:
        OBJS[k] = []
    TRACKINFO.clear()


def node(name):
    global NODE
    NODE = name


def mesh(verts, faces, color, paint=False, smooth=False, bevel=0.0, far=True):
    """閉じた立体を1つ作る。far=False の部品は遠景用では省く"""
    if FAR and not far:
        return None
    me = bpy.data.meshes.new("m")
    me.from_pydata([(v[0], -v[2], v[1]) for v in verts], [], faces)
    bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free()
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
        me.set_sharp_from_angle(angle=math.radians(38))
    o = bpy.data.objects.new("o", me)
    bpy.context.collection.objects.link(o)
    if bevel and not FAR:
        md = o.modifiers.new("b", "BEVEL")
        md.width, md.segments, md.limit_method, md.angle_limit = bevel, 1, "ANGLE", math.radians(30)
    o["color"], o["paint"], o["tread"] = color, paint, TREAD
    OBJS[NODE].append(o)
    return o


# ------------------------------------------------------------ 基本の形
def solid(a, b, color, paint=True, bevel=0.018, smooth=False, far=True):
    """同じ頂点数の2つの輪郭を面でつないだ立体"""
    n = len(a)
    faces = [list(range(n)), list(range(n, 2 * n))] + [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)]
    return mesh(list(a) + list(b), faces, color, paint, smooth, bevel, far)


def box(c, s, color, paint=True, rot=(0, 0, 0), bevel=0.012, far=True):
    """中心 c、大きさ s=(幅x, 高さy, 奥z)、rot=(x, y, z) 軸まわりの回転"""
    from mathutils import Euler
    R = Euler(rot, "XYZ").to_matrix()
    v = [Vector(c) + R @ Vector((sx * s[0] / 2, sy * s[1] / 2, sz * s[2] / 2)) for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)]
    f = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]]
    if FAR and max(s) < 0.3:
        return None
    return mesh(v, f, color, paint, False, bevel if min(s) > 0.05 else 0, far)


def loft(rings, color, paint=True, smooth=False, bevel=0.0, far=True):
    """同じ点数の輪を順につないで、両端をふさぐ"""
    n = len(rings[0]); v = [p for r in rings for p in r]; f = [list(range(n)), list(range(len(v) - n, len(v)))]
    for k in range(len(rings) - 1):
        for i in range(n):
            a, b = k * n + i, k * n + (i + 1) % n
            f.append([a, b, b + n, a + n])
    return mesh(v, f, color, paint, smooth, bevel, far)


def cyl(p0, p1, r0, color, paint=True, r1=None, seg=14, smooth=True, bevel=0.0, far=True):
    r1 = r0 if r1 is None else r1
    if FAR:
        if max(r0, r1) < 0.05:
            return None
        seg = max(5, seg // 2)
    p0, p1 = Vector(p0), Vector(p1); d = (p1 - p0).normalized()
    u = d.orthogonal().normalized(); w = d.cross(u)
    ring = lambda p, r: [p + (u * math.cos(t) + w * math.sin(t)) * r for t in (2 * math.pi * i / seg for i in range(seg))]
    return loft([ring(p0, r0), ring(p1, r1)], color, paint, smooth, bevel, far)


def tube(pts, r, color, paint=False, seg=6, far=False):
    """折れ線に沿った管（ワイヤー、手すり）"""
    for a, b in zip(pts, pts[1:]):
        cyl(a, b, r, color, paint, seg=seg, far=far)


def lathe_x(c, profile, color, paint=True, seg=24):
    """x軸まわりの回転体。profile=[(半径, xのずれ), ...]（輪切りの順）"""
    if FAR:
        seg = 8
    rings = [[Vector((c[0] + dx, c[1] + math.sin(2 * math.pi * i / seg) * r, c[2] + math.cos(2 * math.pi * i / seg) * r)) for i in range(seg)] for r, dx in profile]
    return loft(rings, color, paint, True)


def side_prism(prof, x0, x1, color, paint=True, bevel=0.018, far=True):
    """横から見た輪郭 [(z, y)] を x0→x1 に押し出す"""
    return solid([(x0, y, z) for z, y in prof], [(x1, y, z) for z, y in prof], color, paint, bevel, far=far)


def plan_prism(plan, y0, y1, color, paint=True, top=None, bevel=0.018, far=True):
    """上から見た輪郭 [(x, z)] を y0→y1 に立ち上げる。top は上面の輪郭（点数は同じ）"""
    top = top or plan
    return solid([(x, y0, z) for x, z in plan], [(x, y1, z) for x, z in top], color, paint, bevel, far=far)


def mirror(half):
    """右半分ではなく +x 側の輪郭（前から後ろ）を左右対称にする"""
    return half + [(-x, z) for x, z in reversed(half) if x != 0]


def smooth_closed(pts, n):
    """閉じた輪郭をなめらかにして n 点に取り直す（Catmull-Rom）"""
    m = len(pts); dense = []
    for i in range(m):
        p0, p1, p2, p3 = (Vector(pts[(i + k - 1) % m]) for k in range(4))
        for s in range(8):
            t = s / 8
            dense.append(0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
    L = [0]
    for i in range(len(dense)):
        L.append(L[-1] + (dense[(i + 1) % len(dense)] - dense[i]).length)
    out, j = [], 0
    for k in range(n):
        d = L[-1] * k / n
        while L[j + 1] < d:
            j += 1
        f = (d - L[j]) / max(1e-9, L[j + 1] - L[j])
        out.append(tuple(dense[j].lerp(dense[(j + 1) % len(dense)], f)))
    return out


def cast(plan, layers, color, far=True):
    """鋳造砲塔。plan=[(x,z)] を層 (y, 横の倍率, 前後の倍率, 前後のずれ) で積む"""
    base = smooth_closed(plan, 16 if FAR else 56)
    return loft([[(x * sx, y, z * sz + dz) for x, z in base] for y, sx, sz, dz in layers], color, True, True, 0, far)


def bolts(pts, r=0.022, color=None, axis=(0, 1, 0), h=0.018):
    if FAR:
        return
    a = Vector(axis)
    for p in pts:
        cyl(p, Vector(p) + a * h, r, color, True, seg=6, smooth=False, far=False)


def weld(pts, color, r=0.012):
    """溶接の盛り上がり"""
    tube(pts, r, color, True, seg=5)


# ------------------------------------------------------------ 走行装置
def road_wheel(x, y, z, r, col, style="disc", width=0.2, side=1):
    """side=+1 は左の戦車側（外は +x）"""
    w = width / 2; s = side
    if FAR:                                                        # 遠景はゴムと円盤を4段ずつに
        lathe_x((x, y, z), [(r * 0.8, -w * s), (r, -w * 0.7 * s), (r, w * 0.7 * s), (r * 0.8, w * s)], RUBBER, False)
        lathe_x((x, y, z), [(r * 0.82, -w * 0.9 * s), (r * 0.82, w * 0.92 * s), (r * 0.3, w * 0.55 * s), (r * 0.12, w * 1.35 * s)], col)
        return
    lathe_x((x, y, z), [(r * 0.8, -w * s), (r * 0.98, -w * s), (r, -w * 0.7 * s), (r, w * 0.7 * s), (r * 0.98, w * s), (r * 0.8, w * s)], RUBBER, False)
    lathe_x((x, y, z), [(r * 0.82, -w * 0.9 * s), (r * 0.82, w * 0.92 * s), (r * 0.74, w * 1.04 * s), (r * 0.66, w * 0.6 * s), (r * 0.3, w * 0.55 * s), (r * 0.26, w * 1.15 * s), (r * 0.12, w * 1.35 * s)], col)
    if FAR:
        return
    n = {"disc": 12, "spoke": 5, "dish": 8}[style]
    for i in range(n):
        a = 2 * math.pi * i / n
        if style == "spoke":
            box((x + s * w * 0.68, y + math.sin(a) * r * 0.47, z + math.cos(a) * r * 0.47), (w * 0.3, r * 0.11, r * 0.5), col, rot=(-a, 0, 0), far=False)
            for k in (0.5, 0.78):
                b = a + math.pi / n * (1 if k > 0.6 else 0.4)
                cyl((x + s * w * 0.6, y + math.sin(b) * r * k * 0.7, z + math.cos(b) * r * k * 0.7), (x + s * w * 0.74, y + math.sin(b) * r * k * 0.7, z + math.cos(b) * r * k * 0.7), r * 0.09, BLACK, False, seg=8, far=False)
        else:
            bolts([(x + s * w * 0.58, y + math.sin(a) * r * 0.48, z + math.cos(a) * r * 0.48)], r * 0.045, col, (s, 0, 0))
    for i in range(6):
        a = 2 * math.pi * i / 6
        bolts([(x + s * w * 1.3, y + math.sin(a) * r * 0.19, z + math.cos(a) * r * 0.19)], r * 0.028, col, (s, 0, 0))


def sprocket(x, y, z, r, col, width, teeth=18, side=1):
    s = side; w = width / 2
    for k in (-1, 1):                                              # 歯のある輪が内外に2枚
        xx = x + k * w * 0.72
        lathe_x((xx, y, z), [(r * 0.6, -0.03), (r * 0.9, -0.03), (r * 0.9, 0.03), (r * 0.6, 0.03)], col)
        if not FAR:
            for i in range(teeth):
                a = 2 * math.pi * i / teeth
                box((xx, y + math.sin(a) * r * 0.95, z + math.cos(a) * r * 0.95), (0.05, r * 0.09, r * 0.14), STEEL, False, rot=(-a, 0, 0), bevel=0, far=False)
    lathe_x((x, y, z), [(r * 0.66, -w * 0.6 * s), (r * 0.66, w * 0.5 * s), (r * 0.45, w * 0.9 * s), (r * 0.2, w * 1.0 * s), (r * 0.12, w * 1.25 * s)], col)
    bolts([(x + s * w * 0.95, y + math.sin(a) * r * 0.34, z + math.cos(a) * r * 0.34) for a in (i * math.pi / 4 for i in range(8))], r * 0.045, col, (s, 0, 0))


def _hull2d(pts):
    pts = sorted(set(pts))
    def cross(o, a, b):
        return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    lo, up = [], []
    for p in pts:
        while len(lo) > 1 and cross(lo[-2], lo[-1], p) <= 0:
            lo.pop()
        lo.append(p)
    for p in reversed(pts):
        while len(up) > 1 and cross(up[-2], up[-1], p) <= 0:
            up.pop()
        up.append(p)
    return lo[:-1] + up[:-1]          # (z, y) で反時計回り


def track(x, width, circles, pitch=0.17, sag=None, style="plain"):
    """circles=[(z, y, r)] を外から包む履帯。sag=[(z, y)] は上側が垂れて乗る点"""
    pts = [(z + math.cos(a) * r, y + math.sin(a) * r) for z, y, r in circles for a in (2 * math.pi * i / 40 for i in range(40))]
    path = _hull2d(pts)
    if sag:
        # 上側の直線を、垂れた曲線に置きかえる
        ends = sorted(circles, key=lambda c: c[0]); back, front = ends[0], ends[-1]
        lower = [p for p in path if not (back[0] + 0.02 < p[0] < front[0] - 0.02 and p[1] > min(back[1], front[1]))]
        key = [(front[0], front[1] + front[2])] + sorted(sag, reverse=True) + [(back[0], back[1] + back[2])]
        curve = []
        for (z0, y0), (z1, y1) in zip(key, key[1:]):
            for s in range(1, 8):
                t = s / 8
                curve.append((z0 + (z1 - z0) * t, y0 + (y1 - y0) * t - math.sin(math.pi * t) * 0.035))
            curve.append((z1, y1))
        i = max(range(len(lower)), key=lambda k: (lower[k][1] >= front[1]) * 10 + (lower[k][0] >= front[0] - 0.02) * 5 + lower[k][1])
        path = lower[:i + 1] + curve[:-1] + lower[i + 1:]
    L = [0]
    for i in range(len(path)):
        L.append(L[-1] + math.dist(path[i], path[(i + 1) % len(path)]))

    def at(d):
        d %= L[-1]; j = 0
        while L[j + 1] < d:
            j += 1
        a, b = path[j], path[(j + 1) % len(path)]; f = (d - L[j]) / max(1e-9, L[j + 1] - L[j])
        return a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f
    n = int(round(L[-1] / pitch)); step = L[-1] / n
    global TREAD
    ys = [p[1] for p in path]
    TRACKINFO.update(pitch=round(step, 4), mid=round((min(ys) + max(ys)) / 2, 3))
    TREAD = 1
    try:
        _track_links(path, at, L, n, step, x, width, style)
    finally:
        TREAD = 0


def _toward(dz, dy):
    """z-y 面の向きを 1〜254 にする（0 は履帯でない、255 は迷彩の印）"""
    return 1 + round(math.atan2(dy, dz) / (2 * math.pi) * 254) % 254


def _track_links(path, at, L, n, step, x, width, style):
    if FAR:
        NT = 30                                                    # 遠景の履帯の分割数
        outer = [at(L[-1] * i / NT) for i in range(NT)]
        inner = []
        for i in range(NT):
            p, q = at(L[-1] * i / NT - 0.02), at(L[-1] * i / NT + 0.02)
            tz, ty = q[0] - p[0], q[1] - p[1]; l = math.hypot(tz, ty)
            inner.append((outer[i][0] - ty / l * 0.07, outer[i][1] + tz / l * 0.07))
        for i in range(NT):
            j = (i + 1) % NT
            side_prism([outer[i], outer[j], inner[j], inner[i]], x - width / 2, x + width / 2, TRACK, False, 0)
        return
    for i in range(n):
        z, y = at(i * step); p, q = at(i * step - 0.03), at(i * step + 0.03)
        a = math.atan2(q[1] - p[1], q[0] - p[0])                    # z-y 面での向き
        tz, ty = math.cos(a), math.sin(a); nz, ny = -ty, tz           # 内向きの法線
        rot = (-a, 0, 0)
        global TREAD
        back = at((i - 1) * step)                                     # 前進すると板は1つ後ろの板の位置へ動く（車輪を回り込む所でも経路から外れない）
        TREAD = _toward(back[0] - z, back[1] - y)
        def link(off, dz, size, col, dx=0.0):
            box((x + dx, y + ty * dz + ny * off, z + tz * dz + nz * off), size, col, False, rot, bevel=0, far=False)
        link(0.028, 0, (width, 0.032, step * 0.84), TRACK)
        link(0.0, step * 0.12, (width * (0.98 if style == "plain" else 0.9), 0.028, step * 0.3), STEEL)    # 接地面の滑り止め
        for dx in (-width * 0.36, width * 0.36):
            link(0.03, step * 0.48, (width * 0.16, 0.045, step * 0.3), STEEL, dx)                        # つなぎ目
        if i % 2 == 0:
            link(0.075, 0, (0.04, 0.085, step * 0.5), TRACK)                                             # 中央の案内歯


# ------------------------------------------------------------ 小物
def hatch(x, y, z, r, col, hinge=True):
    cyl((x, y, z), (x, y + 0.045, z), r, col, seg=20, bevel=0.01)
    if hinge:
        box((x - r * 0.95, y + 0.045, z), (r * 0.3, 0.04, r * 0.7), col, far=False)
        tube([(x + r * 0.35, y + 0.045, z - 0.1), (x + r * 0.35, y + 0.09, z - 0.07), (x + r * 0.35, y + 0.09, z + 0.07), (x + r * 0.35, y + 0.045, z + 0.1)], 0.011, col, True)


def periscope(x, y, z, col, yaw=0.0, w=0.18):
    box((x, y + 0.045, z), (w, 0.09, 0.11), col, rot=(0, yaw, 0), far=False)
    box((x + math.sin(yaw) * 0.058, y + 0.055, z + math.cos(yaw) * 0.058), (w * 0.75, 0.045, 0.012), GLASS, False, (0, yaw, 0), bevel=0, far=False)


def cupola(x, y, z, r, h, col, blocks=6):
    cyl((x, y, z), (x, y + h, z), r, col, r1=r * 0.94, seg=28, bevel=0.015)
    for i in range(blocks):
        a = 2 * math.pi * (i + 0.5) / blocks
        box((x + math.sin(a) * r * 0.93, y + h * 0.68, z + math.cos(a) * r * 0.93), (r * 0.36, h * 0.2, 0.06), col, rot=(0, a, 0), far=False)
        box((x + math.sin(a) * r * 1.02, y + h * 0.68, z + math.cos(a) * r * 1.02), (r * 0.26, h * 0.1, 0.012), GLASS, False, (0, a, 0), bevel=0, far=False)
    hatch(x, y + h, z, r * 0.68, col)


def mg(x, y, z, col=BLACK, yaw=0.0, length=1.1):
    """架台つきの機関銃（銃口は前）"""
    f = Vector((math.sin(yaw), 0, math.cos(yaw)))
    base = Vector((x, y, z))
    cyl(base, base + Vector((0, 0.22, 0)), 0.03, col, False, seg=8)
    c = base + Vector((0, 0.27, 0))
    box(c, (0.09, 0.11, 0.4), col, False, (0, yaw, 0), far=False)
    cyl(c + f * 0.2, c + f * length * 0.75, 0.022, col, False, seg=8, far=False)
    cyl(c + f * 0.3, c + f * 0.55, 0.034, col, False, seg=10, far=False)
    box(c + Vector((f.z * 0.11, -0.02, -f.x * 0.11)), (0.12, 0.14, 0.18), col, False, (0, yaw, 0), far=False)


def cable(pts, col=STEEL):
    """牽引ワイヤー（両端に環）"""
    tube(pts, 0.022, col, False)
    for p in (pts[0], pts[-1]):
        lathe_x(p, [(0.03, -0.02), (0.07, -0.02), (0.07, 0.02), (0.03, 0.02)], col, False, 10) if not FAR else None


def tool(kind, x, y, z, length=0.9):
    """フェンダーの上に前後向きで置く工具"""
    if FAR:
        return
    cyl((x, y + 0.03, z - length / 2), (x, y + 0.03, z + length / 2), 0.022, WOOD, False, seg=8, far=False)
    if kind == "shovel":
        box((x, y + 0.025, z + length / 2 + 0.13), (0.2, 0.02, 0.27), STEEL, False, far=False)
    elif kind == "axe":
        box((x + 0.06, y + 0.03, z + length / 2 - 0.05), (0.16, 0.04, 0.1), STEEL, False, far=False)
    for k in (-0.3, 0.3):
        box((x, y + 0.045, z + k * length), (0.08, 0.05, 0.035), STEEL, False, far=False)


def lamp(x, y, z, r=0.09):
    cyl((x, y - r - 0.08, z - 0.03), (x, y - r * 0.5, z - 0.03), 0.02, STEEL, False, seg=8, far=False)
    cyl((x, y, z - 0.09), (x, y, z + 0.03), r * 0.6, STEEL, True, r1=r, seg=16)
    cyl((x, y, z + 0.03), (x, y, z + 0.045), r * 0.85, LAMP, False, seg=16, far=False)


def muzzle_brake(z, r, col, rings=2):
    """二室の砲口制退器（y=0, x=0 の砲身の先）"""
    for i in range(rings):
        z0 = z - 0.17 * (rings - i)
        cyl((0, 0, z0), (0, 0, z0 + 0.12), r * 1.9, col, seg=20, bevel=0.012)
        cyl((0, 0, z0 + 0.12), (0, 0, z0 + 0.17), r * 1.15, col, seg=16)
    cyl((0, 0, z - 0.004), (0, 0, z + 0.004), r * 0.75, BLACK, False, seg=16)


# ------------------------------------------------------------ 書き出し
def _triangles(o, deps):
    e = o.evaluated_get(deps); me = e.to_mesh()
    bm = bmesh.new(); bm.from_mesh(me)
    if not FAR:
        # 大きな面は分けておく（頂点に焼く陰がにじまないように）
        for _ in range(2):
            long = [ed for ed in bm.edges if ed.calc_length() > 0.55]
            if long:
                bmesh.ops.subdivide_edges(bm, edges=long, cuts=1, use_grid_fill=True)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    tmp = bpy.data.meshes.new("t"); bm.to_mesh(tmp); bm.free()
    if me.polygons and me.polygons[0].use_smooth:
        for p in tmp.polygons:
            p.use_smooth = True
        tmp.set_sharp_from_angle(angle=math.radians(38))
    normals = tmp.corner_normals
    out = []
    for p in tmp.polygons:
        for li in p.loop_indices:
            co = tmp.vertices[tmp.loops[li].vertex_index].co
            n = normals[li].vector
            out.append(((co.x, co.z, -co.y), (n.x, n.z, -n.y)))
    e.to_mesh_clear(); bpy.data.meshes.remove(tmp)
    return out


def _dirs():
    out = []
    for i in range(20):                              # 半球にほぼ均等
        y = (i + 0.5) / 20; r = math.sqrt(1 - y * y); a = i * 2.39996
        out.append(Vector((math.cos(a) * r, y, math.sin(a) * r)))
    return out


def export(origins):
    """origins: ノードごとの原点（車体座標）。戻り値は {ノード: 詰めた配列}, 三角形数, 範囲"""
    deps = bpy.context.evaluated_depsgraph_get()
    raw = {k: [(t, o["color"], o["paint"], int(o.get("tread", 0))) for o in v for t in [_triangles(o, deps)]] for k, v in OBJS.items()}
    # 陰（AO）の計算用に、全部の面を車体座標に集める
    vs, fs = [], []
    for k, parts in raw.items():
        off = Vector(origins[k])
        for tris, _, _, _ in parts:
            for i in range(0, len(tris), 3):
                n = len(vs); vs += [Vector(tris[i + j][0]) + off for j in range(3)]; fs.append((n, n + 1, n + 2))
    n = len(vs); vs += [Vector((-9, 0, -12)), Vector((9, 0, -12)), Vector((9, 0, 12)), Vector((-9, 0, 12))]; fs.append((n, n + 1, n + 2, n + 3))
    bvh = BVHTree.FromPolygons(vs, fs)
    D, cache = _dirs(), {}

    def ao(p, nr):
        key = (round(p.x, 2), round(p.y, 2), round(p.z, 2), round(nr.x, 1), round(nr.y, 1), round(nr.z, 1))
        if key not in cache:
            t = nr.orthogonal().normalized(); b = nr.cross(t); occ = 0.0
            o = p + nr * 0.015
            for d in D:
                hit = bvh.ray_cast(o, t * d.x + nr * d.y + b * d.z, 0.7)
                if hit[0] is not None:
                    occ += 1 - hit[3] / 0.7 * 0.6
            cache[key] = max(0.32, 1 - occ / len(D) * 0.85)
        return cache[key]

    data, total, lo, hi = {}, 0, {}, {}
    for k, parts in raw.items():
        off = Vector(origins[k]); index, pos, nrm, col, idx = {}, [], [], [], []
        lo[k], hi[k] = [1e9] * 3, [-1e9] * 3
        for tris, color, paint, tread in parts:
            for p, nr in tris:
                P = Vector(p); N = Vector(nr)
                a = ao(P + off, N)
                qp = tuple(int(round(c * 1000)) for c in P); qn = tuple(int(round(max(-1, min(1, c)) * 127)) for c in N)
                qc = ((color >> 16) & 255, (color >> 8) & 255, color & 255, int(a * 255), 255 if paint else tread)   # 5番目: 迷彩 255・履帯は動く向き 1〜254
                key = qp + qn + qc
                i = index.get(key)
                if i is None:
                    i = index[key] = len(pos) // 3
                    pos += qp; nrm += qn; col += qc
                    for j in range(3):
                        lo[k][j] = min(lo[k][j], P[j]); hi[k][j] = max(hi[k][j], P[j])
                idx.append(i)
        import array
        b64 = lambda t, v: base64.b64encode(array.array(t, v).tobytes()).decode()
        big = len(pos) // 3 > 65535
        data[k] = {"p": b64("h", pos), "n": b64("b", nrm), "c": b64("B", col), "i": b64("I" if big else "H", idx), "w": 4 if big else 2}
        total += len(idx) // 3
    return data, total, lo, hi
