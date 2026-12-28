# 車両に載せる装備品（のっぺりした面を埋める）。小さい部品は far=False で、遠景の三角形を増やさない
from tanklib import *
import math

TARP, CAN, WOOD = 0x6e6a48, 0x3f4a2c, 0x6b5030


def tarp(x, y, z, length, r=0.13, axis="z"):
    """丸めた幌。axis の向きに寝かせ、2か所を帯で留める"""
    h = length / 2
    a, b = ((x, y, z - h), (x, y, z + h)) if axis == "z" else ((x - h, y, z), (x + h, y, z))
    cyl(a, b, r, TARP, False, seg=12, bevel=0.02)
    for k in (-0.55, 0.55):
        p, q = ((x, y, z + k * h - 0.025), (x, y, z + k * h + 0.025)) if axis == "z" else ((x + k * h - 0.025, y, z), (x + k * h + 0.025, y, z))
        cyl(p, q, r + 0.012, 0x3a3222, False, seg=12, far=False)


def jerry(x, y, z, turn=0.0):
    """携行缶。(x, y, z) は底の中心"""
    box((x, y + 0.22, z), (0.16, 0.42, 0.32), CAN, rot=(0, turn, 0), bevel=0.03)
    box((x, y + 0.45, z), (0.06, 0.05, 0.2), CAN, rot=(0, turn, 0), far=False)


def links(x, y, z, n, s, step=0.2):
    """側面に掛けた予備の履帯。s は外側の向き"""
    for i in range(n):
        zz = z - i * step
        box((x + s * 0.035, y, zz), (0.07, 0.34, step - 0.03), 0x3b342c, False, bevel=0.01)
        box((x + s * 0.085, y, zz), (0.035, 0.1, 0.07), 0x57493a, False, far=False)


def plate(x, y, z, h, l, s, C):
    """側面の点検板と四隅・中ほどの鋲。x は車体の面"""
    box((x + s * 0.012, y, z), (0.025, h, l), C, bevel=0.008, far=False)
    bolts([(x + s * 0.03, y + dy * (h / 2 - 0.05), z + dz * (l / 2 - 0.05)) for dy in (-1, 1) for dz in (-1, 0, 1)], 0.028, C, (s, 0, 0))


def rivet_row(x, y, z0, z1, n, s, C):
    bolts([(x + s * 0.005, y, z0 + (z1 - z0) * i / (n - 1)) for i in range(n)], 0.026, C, (s, 0, 0))


def handle(x, y, z, s, l=0.4):
    tube([(x, y, z), (x + s * 0.07, y, z), (x + s * 0.07, y, z + l), (x, y, z + l)], 0.014, STEEL, False, far=False)


def crate(x, y, z, w, h, l, C):
    """弾薬箱・道具箱。(x, y, z) は底の中心"""
    box((x, y + h / 2, z), (w, h, l), C, bevel=0.02)
    for k in (-0.3, 0.3):
        box((x, y + h / 2, z + k * l), (w + 0.012, h + 0.012, 0.035), STEEL, False, bevel=0, far=False)
