# M728 戦闘工兵車（M60 の車体・砲塔は scripts/t_m60.py を借り、105mm 砲を短く太い 165mm 破砕砲 M135 に替え、
# 車体の前にドーザー刃、砲塔の両脇に後ろへ倒したA字クレーン、砲塔の後ろにウインチを付ける）。刃やクレーンの寸法は推定
from tanklib import *
from tanklib import node
import _dress as Z
import math
import _derive as D
import t_m60 as B

C = B.C
SIMPLE = dict(n=6, wr=0.33, rr=3, tt="cast")
L, LG = 7.83, 8.3
ORIGINS = B.ORIGINS
META = dict(B.META, muzzle=2.3)


def build():
    B.build()
    node("turret")
    Z.tarp(0.0, 1.0, -1.35, 1.5, 0.14, "x")
    for s in (1, -1):
        Z.jerry(s * 1.05, 0.18, -1.55)
        Z.crate(s * 0.62, 0.42, -1.75, 0.5, 0.26, 0.4, C)
    node("hull")
    for s in (1, -1):
        Z.tarp(s * 1.66, 1.6, 0.4, 1.2)
        Z.links(s * 1.5, 1.55, -1.9, 4, s)
    D.cut("barrel", lambda *a: True)
    node("barrel")
    cyl((0, 0, 0.6), (0, 0, 2.2), 0.19, C, r1=0.17, seg=22)
    cyl((0, 0, 2.1), (0, 0, 2.3), 0.21, C, seg=22, bevel=0.012)
    cyl((0, 0, 2.296), (0, 0, 2.302), 0.1, BLACK, False, seg=16)
    node("hull")
    # ドーザー刃（中央を前に出さない平らな刃と、両端の折れ、下の刃先）と、車体から伸びる腕と油圧の筒
    box((0, 0.85, 3.95), (3.0, 0.95, 0.09), C, bevel=0.02)
    box((0, 0.36, 4.0), (3.7, 0.12, 0.08), STEEL, False)
    for s in (1, -1):
        box((s * 1.66, 0.85, 4.02), (0.4, 0.95, 0.09), C, rot=(0, -s * 0.35, 0), bevel=0.02)
        tube([(s * 1.05, 0.7, 3.1), (s * 1.2, 0.55, 3.9)], 0.075, C, True)
        tube([(s * 0.6, 1.3, 3.15), (s * 0.7, 0.95, 3.9)], 0.05, STEEL, True)
    node("turret")
    # A字クレーン: 砲塔の前の脇を支点に、後ろへ倒してある
    for s in (1, -1):
        tube([(s * 1.22, 0.3, 0.9), (s * 1.3, 0.75, -0.4), (s * 0.2, 0.98, -2.55)], 0.07, C, True)
        cyl((s * 1.08, 0.3, 0.9), (s * 1.32, 0.3, 0.9), 0.11, C, seg=14)
    tube([(0.22, 0.98, -2.55), (-0.22, 0.98, -2.55)], 0.08, C, True)
    cyl((-0.07, 0.86, -2.62), (0.07, 0.86, -2.62), 0.14, STEEL, False, seg=16)
    # 後ろのウインチ
    cyl((-0.55, 0.42, -2.18), (0.55, 0.42, -2.18), 0.22, STEEL, False, seg=18)
    for s in (1, -1):
        box((s * 0.62, 0.42, -2.12), (0.1, 0.55, 0.45), C, bevel=0.03)
