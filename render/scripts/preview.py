# 組み立てた戦車を Cycles（CPU）で撮って、形を確かめる（ブラウザが使えない環境向け）
#   blender -b --factory-startup --python scripts/preview.py -- <出力フォルダ> tiger t34
# id の後ろに :far を付けると遠景用を撮る（例 tiger:far）。1両につき 斜め前・真横・斜め後ろ・真上 の4枚を <id>_<向き>.png に書く。迷彩は付けず、色は部品の色のまま
import sys, math, pathlib, importlib

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import bpy
from mathutils import Vector
import tanklib as L

args = sys.argv[sys.argv.index("--") + 1:]
OUT, ids = pathlib.Path(args[0]).resolve(), args[1:]
OUT.mkdir(parents=True, exist_ok=True)
VIEWS = {"front": (0.75, 0.32), "side": (math.pi / 2, 0.08), "rear": (math.pi + 0.75, 0.3), "top": (0.0, 1.5)}


def srgb(c):
    v = c / 255
    return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4


def material(color):
    name = f"c{color:06x}"
    m = bpy.data.materials.get(name)
    if m is None:
        m = bpy.data.materials.new(name); m.use_nodes = True
        b = m.node_tree.nodes["Principled BSDF"]
        b.inputs["Base Color"].default_value = (srgb(color >> 16 & 255), srgb(color >> 8 & 255), srgb(color & 255), 1)
        b.inputs["Roughness"].default_value = 0.8
    return m


def shoot(arg):
    tid, far = arg.split(":")[0], arg.endswith(":far")
    mod = importlib.import_module("t_" + tid)
    L.FAR = far; L.reset(); mod.build()
    for k, objs in L.OBJS.items():
        ox, oy, oz = mod.ORIGINS[k]
        for o in objs:
            o.location = (ox, -oz, oy)
            o.data.materials.append(material(o["color"]))
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"; sc.cycles.device = "CPU"; sc.cycles.samples = 24; sc.cycles.use_denoising = False
    sc.render.resolution_x, sc.render.resolution_y = 900, 560
    sc.view_settings.view_transform = "Standard"
    w = bpy.data.worlds.new("w"); w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = (0.42, 0.47, 0.52, 1); w.node_tree.nodes["Background"].inputs[1].default_value = 0.9
    sc.world = w
    bpy.ops.mesh.primitive_plane_add(size=40); bpy.context.object.data.materials.append(material(0x8a8270))
    sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN")); sun.data.energy = 3.2
    sun.rotation_euler = (0.7, 0.2, 0.6); sc.collection.objects.link(sun)
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); sc.collection.objects.link(cam); sc.camera = cam
    cam.data.lens = 50
    for view, (yaw, pitch) in VIEWS.items():
        d = 15.0; tgt = Vector((0, -0.2, 1.2))
        # ゲームの +z（前）は Blender の -y。yaw=0 で真正面
        cam.location = tgt + Vector((math.sin(yaw) * math.cos(pitch), -math.cos(yaw) * math.cos(pitch), math.sin(pitch))) * d
        cam.rotation_euler = (tgt - cam.location).to_track_quat("-Z", "Y").to_euler()
        sc.render.filepath = str(OUT / f"{tid}{'_far' if far else ''}_{view}.png")
        bpy.ops.render.render(write_still=True)
    print(arg, "ok")


for tid in ids:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    shoot(tid)
