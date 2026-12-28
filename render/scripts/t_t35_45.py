# T-35 の副砲塔（45mm 20K）。原点は回る中心の底
from tanklib import *
from tanklib import node

C, CD = 0x4d5a36, 0x3f4a2e
ORIGINS = {"hull": (0, 0, 0), "turret": (0, 0, 0), "gun": (0, 0.34, 0), "barrel": (0, 0.34, 0)}
META = {"deck": 0, "th": 0.62, "tz": 0, "gunY": 0.34, "gunZ": 0, "box": [[-0.62, 0, -0.75], [0.62, 0.62, 0.6]], "muzzle": 1.9}
FAR_ONLY = True
FULL_FAR = True        # 近くで見るので、遠景の形を作らず細かい形のまま載せる


def build():
    node("hull")
    cyl((0, 0, 0), (0, 0.1, 0), 0.68, CD, seg=28, bevel=0.012)
    node("turret")
    cyl((0, 0.08, 0), (0, 0.6, 0), 0.62, C, r1=0.55, seg=28, bevel=0.025)
    box((0, 0.34, -0.66), (0.7, 0.4, 0.34), C, bevel=0.04)
    hatch(0.18, 0.6, -0.15, 0.18, C)
    hatch(-0.22, 0.6, -0.15, 0.15, C)
    periscope(-0.15, 0.6, 0.25, C, 0, 0.12)
    node("gun")
    box((0, 0, 0.6), (0.42, 0.34, 0.16), CD, bevel=0.05)
    node("barrel")
    cyl((0, 0, 0.66), (0, 0, 0.95), 0.09, C, seg=14, bevel=0.01)
    cyl((0, 0, 0.95), (0, 0, 1.9), 0.05, C, r1=0.042, seg=14)
    cyl((0, 0, 1.9), (0, 0, 1.906), 0.025, BLACK, False, seg=10)
