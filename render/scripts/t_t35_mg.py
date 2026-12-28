# T-35 の機銃塔。原点は回る中心の底
from tanklib import *
from tanklib import node

C, CD = 0x4d5a36, 0x3f4a2e
ORIGINS = {"hull": (0, 0, 0), "turret": (0, 0, 0), "gun": (0, 0.34, 0), "barrel": (0, 0.34, 0)}
META = {"deck": 0, "th": 0.55, "tz": 0, "gunY": 0.34, "gunZ": 0, "box": [[-0.42, 0, -0.42], [0.42, 0.55, 0.42]], "muzzle": 0.9}
FAR_ONLY = True
FULL_FAR = True        # 近くで見るので、遠景の形を作らず細かい形のまま載せる


def build():
    node("hull")
    cyl((0, 0, 0), (0, 0.08, 0), 0.46, CD, seg=24, bevel=0.01)
    node("turret")
    cyl((0, 0.06, 0), (0, 0.5, 0), 0.42, C, r1=0.36, seg=24, bevel=0.02)
    cyl((0, 0.5, 0), (0, 0.56, 0), 0.34, C, r1=0.28, seg=24, bevel=0.015)
    hatch(0, 0.56, -0.05, 0.18, C)
    node("gun")
    cyl((0, 0, 0.36), (0, 0, 0.46), 0.09, CD, seg=14, bevel=0.012)
    node("barrel")
    cyl((0, 0, 0.44), (0, 0, 0.9), 0.022, BLACK, False, seg=8)
