# オイ車の後ろの銃塔（機銃2挺）。幅の広い防盾。原点は回る中心の底
from tanklib import *
from tanklib import node

C, CD = 0x55602f, 0x454d27
ORIGINS = {"hull": (0, 0, 0), "turret": (0, 0, 0), "gun": (0, 0.34, 0), "barrel": (0, 0.34, 0)}
META = {"deck": 0, "th": 0.6, "tz": 0, "gunY": 0.34, "gunZ": 0, "box": [[-0.6, 0, -0.6], [0.6, 0.6, 0.55]], "muzzle": 0.95}
FAR_ONLY = True
FULL_FAR = True
PLAN = [(0.34, 0.55), (0.6, 0.28), (0.6, -0.28), (0.3, -0.58)]
TOP = [(0.3, 0.5), (0.54, 0.25), (0.54, -0.26), (0.27, -0.52)]


def build():
    node("hull")
    cyl((0, 0, 0), (0, 0.08, 0), 0.52, CD, seg=24, bevel=0.01)
    node("turret")
    plan_prism(mirror(PLAN), 0.06, 0.54, C, top=mirror(TOP), bevel=0.016)
    for s in (1, -1):
        bolts([(s * 0.585, 0.12, -0.2 + i * 0.13) for i in range(4)], 0.02, CD, (s, 0, 0))
        bolts([(s * 0.55, 0.48, -0.2 + i * 0.13) for i in range(4)], 0.02, CD, (s, 0, 0))
    cupola(0, 0.54, -0.1, 0.22, 0.12, C, 4)
    node("gun")
    box((0, 0, 0.55), (0.6, 0.26, 0.14), CD, bevel=0.03)
    node("barrel")
    for s in (1, -1):
        cyl((s * 0.15, 0, 0.6), (s * 0.15, 0, 0.74), 0.05, CD, seg=12, bevel=0.008)
        cyl((s * 0.15, 0, 0.74), (s * 0.15, 0, 0.95), 0.022, BLACK, False, seg=8)
