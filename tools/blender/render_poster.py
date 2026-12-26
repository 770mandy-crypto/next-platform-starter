# Renders public/models/poster.jpg (the menu picture) from the same models the game uses.
# Run from the repository root after build_assets.py.
import math
import os
import sys

import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_assets as a  # noqa: E402

RIDER = Vector((0, 0.3, 0.25))  # where the rider's origin sits on the bike


def load(name, at, turn=0.0):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(a.OUT, name + '.glb'))
    new = [o for o in bpy.data.objects if o not in before]
    holder = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(holder)
    for o in new:
        if o.parent is None:
            o.parent = holder
    holder.location = at
    holder.rotation_euler.z = turn
    return holder, new


a.reset()
rig = a.character(['wheelie'], shirt=0xff7a18, pants=0x26304a, skin=0xf2b48c, hat=0x12b5cb, hat_kind='helmet')
before = set(bpy.data.objects)
a.bike()
parts = [o for o in bpy.data.objects if o not in before]
# Tip bike and rider back around the rear axle: a wheelie.
pivot = Vector((0, 0.92, 0.51))
tip = Matrix.Translation(pivot) @ Matrix.Rotation(math.radians(-34), 4, 'X') @ Matrix.Translation(-pivot)
rig.matrix_world = tip @ Matrix.Translation(RIDER)
bpy.context.view_layer.update()
for o in parts:
    o.matrix_world = tip @ o.matrix_world

# The police car has its own material names, so rename ours before importing.
for m in bpy.data.materials:
    m.name = 'rider_' + m.name
load('car_police', (4.2, 6.5, 0), math.radians(-22))
_, city = load('city', (0, 0, 0))
templates = {o.name: o for o in city if o.type == 'MESH'}
for o in templates.values():
    o.hide_render = True


def place(name, at, turn=0.0):
    c = templates[name].copy()
    bpy.context.collection.objects.link(c)
    c.parent = None
    c.location, c.rotation_mode, c.rotation_euler, c.hide_render = at, 'XYZ', (0, 0, turn), False


for i, (x, y) in enumerate(((-20, 8), (-20, 32), (20, 14), (22, 40), (-2, 62))):
    place('bld%d' % i, (x, y, 0))
for y in (3, 16, 29):
    place('tree', (-7.5, y, 0))
    place('lamp', (7.5, y + 5, 0), math.pi)

bpy.ops.mesh.primitive_plane_add(size=300, location=(0, 0, 0))
bpy.context.object.data.materials.append(a.mat('road', 0x3a3d48, 0.45))
for y in range(-6, 50, 5):
    a.cube((0.3, 2.4, 0.02), (-2.6, y, 0.01), a.mat('line', 0xfde047, 0.5, 0, 0.6))

scene = bpy.context.scene
world = bpy.data.worlds.new('sky')
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes['Background']
bg.inputs['Color'].default_value = (0.55, 0.22, 0.32, 1)
bg.inputs['Strength'].default_value = 0.9
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
sun.data.energy, sun.data.color, sun.data.angle = 4.0, (1.0, 0.72, 0.45), 0.05
sun.rotation_euler = (math.radians(58), 0, math.radians(32))
scene.collection.objects.link(sun)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
scene.collection.objects.link(cam)
cam.location = (-4.3, -5.2, 1.5)
cam.data.lens = 38
cam.rotation_euler = (Vector((0.3, 0.6, 1.75)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
scene.camera = cam
scene.render.engine = 'CYCLES'
scene.cycles.samples = 48
scene.cycles.use_denoising = True
scene.render.resolution_x, scene.render.resolution_y = 1280, 720
scene.render.image_settings.file_format = 'JPEG'
scene.render.image_settings.quality = 85
scene.frame_set(4)
scene.render.filepath = os.path.join(a.OUT, 'poster.jpg')
bpy.ops.render.render(write_still=True)
