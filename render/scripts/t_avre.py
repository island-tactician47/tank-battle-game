# チャーチル AVRE（英・1944）。チャーチルの車体に、太く短い290mmペタード臼砲と、大きな弾を載せる
from tanklib import *
from tanklib import node
import tanklib
import bpy
import math
import t_churchill as B
import _ten as T

C = B.C
ORIGINS = B.ORIGINS
META = dict(B.META, muzzle=1.25)


def build():
    B.build()
    for k in ("gun", "barrel"):
        for o in tanklib.OBJS[k]:
            bpy.data.objects.remove(o)
        tanklib.OBJS[k] = []
    node("hull")
    for s in (1, -1):
        for i in range(6):                                                                # 爆薬の箱と取り付け枠
            box((s * 1.63, 1.6, 2.2 - i * 0.85), (0.08, 0.1, 0.5), STEEL, False, far=False)
    box((0.0, 2.02, -2.9), (1.5, 0.4, 0.6), C, bevel=0.05)
    node("turret")
    for s in (1, -1):
        T.spares(s * 1.09, 0.34, -0.35, 4, 0.0, 0.19, 2)
    node("gun")
    cyl((-0.36, 0, -0.02), (0.36, 0, -0.02), 0.26, C, seg=24, bevel=0.02)
    box((0, 0, 0.18), (0.62, 0.48, 0.24), C, bevel=0.08)
    node("barrel")
    cyl((0, 0, 0.28), (0, 0, 0.95), 0.2, C, seg=24, bevel=0.02)
    cyl((0, 0, 0.95), (0, 0, 1.05), 0.23, C, seg=24, bevel=0.015)
    cyl((0, 0, 1.0), (0, 0, 1.25), 0.07, STEEL, False, seg=12)                             # 差し込みの軸
    cyl((0, 0, 1.05), (0, 0, 1.2), 0.17, CD if False else 0x3f4228, seg=20, bevel=0.03)    # 装填した弾
