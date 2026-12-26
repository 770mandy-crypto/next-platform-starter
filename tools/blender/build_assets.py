# Models every 3D asset of "Wheelie Express" in Blender and exports them as GLB.
# Run from the repository root:  pip install bpy && python tools/blender/build_assets.py
# Blender is Z-up and the models face -Y, which becomes +Z (forward) in the game.
import math
import os
import random

import bpy
from mathutils import Euler, Matrix, Vector

OUT = os.path.join(os.getcwd(), 'public', 'models')
MATS = {}


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = 30
    MATS.clear()


def mat(name, color, rough=0.6, metal=0.0, glow=0.0):
    if name in MATS:
        return MATS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n = m.node_tree.nodes['Principled BSDF']
    srgb = [((color >> s) & 255) / 255 for s in (16, 8, 0)]
    lin = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in srgb]
    n.inputs['Base Color'].default_value = (*lin, 1)
    n.inputs['Roughness'].default_value = rough
    n.inputs['Metallic'].default_value = metal
    if glow:
        n.inputs['Emission Color'].default_value = (*lin, 1)
        n.inputs['Emission Strength'].default_value = glow
    MATS[name] = m
    return m


def finish(o, m, bone=None, bevel=0.0):
    o.data.materials.clear()
    o.data.materials.append(m)
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    if bevel:
        b = o.modifiers.new('bevel', 'BEVEL')
        b.width = bevel
        b.segments = 3
        bpy.ops.object.convert(target='MESH')
    o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons))
    o.data.set_sharp_from_angle(angle=math.radians(40))
    if bone:
        g = o.vertex_groups.new(name=bone)
        g.add(range(len(o.data.vertices)), 1.0, 'REPLACE')
    return o


def cube(size, at, m, bone=None, bevel=0.0, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=at, rotation=rot)
    o = bpy.context.object
    o.scale = size
    return finish(o, m, bone, bevel)


def ball(size, at, m, bone=None, seg=20):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2 + 2, radius=1, location=at)
    o = bpy.context.object
    o.scale = size
    return finish(o, m, bone)


def rod(a, b, r, m, bone=None, r2=None, seg=14):
    a, b = Vector(a), Vector(b)
    d = b - a
    bpy.ops.mesh.primitive_cone_add(vertices=seg, radius1=r, radius2=r if r2 is None else r2,
                                    depth=d.length, location=(a + b) / 2)
    o = bpy.context.object
    o.rotation_mode = 'QUATERNION'
    o.rotation_quaternion = d.to_track_quat('Z', 'Y')
    return finish(o, m, bone)


def ring(radius, thick, at, m, axis='X', bone=None):
    rot = {'X': (0, math.pi / 2, 0), 'Y': (math.pi / 2, 0, 0), 'Z': (0, 0, 0)}[axis]
    bpy.ops.mesh.primitive_torus_add(major_radius=radius, minor_radius=thick, major_segments=28,
                                     minor_segments=10, location=at, rotation=rot)
    return finish(bpy.context.object, m, bone)


def join(parts, name, origin=(0, 0, 0)):
    bpy.ops.object.select_all(action='DESELECT')
    for p in parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    o = bpy.context.object
    o.name = name
    o.data.name = name
    bpy.context.scene.cursor.location = origin
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    return o


def export(name, animated=False):
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, name + '.glb'), export_format='GLB',
                              export_animations=animated, export_animation_mode='NLA_TRACKS',
                              export_yup=True, export_apply=False)


# ---------------------------------------------------------------- characters
BONES = {  # name: (head, tail, parent)
    'hips': ((0, 0, 0.95), (0, 0, 1.08), None),
    'spine': ((0, 0, 1.08), (0, 0, 1.48), 'hips'),
    'head': ((0, 0, 1.52), (0, 0, 1.95), 'spine'),
}
for side, x in (('L', 1), ('R', -1)):
    BONES['arm' + side] = ((0.34 * x, 0, 1.42), (0.4 * x, 0, 1.13), 'spine')
    BONES['fore' + side] = ((0.4 * x, 0, 1.13), (0.43 * x, 0, 0.82), 'arm' + side)
    BONES['thigh' + side] = ((0.16 * x, 0, 0.95), (0.17 * x, 0, 0.52), 'hips')
    BONES['shin' + side] = ((0.17 * x, 0, 0.52), (0.18 * x, 0, 0.1), 'thigh' + side)


def body_parts(shirt, pants, skin, hat, hat_kind):
    top = mat('Shirt', shirt, 0.7)
    leg = mat('Pants', pants, 0.8)
    face = mat('Skin', skin, 0.55)
    cap = mat('Hat', hat, 0.25, 0.1)
    dark = mat('Dark', 0x15161c, 0.4)
    white = mat('White', 0xffffff, 0.3)
    shoe = mat('Shoe', 0x2b2d38, 0.5)
    p = [
        ball((0.25, 0.19, 0.17), (0, 0, 1.0), leg, 'hips'),
        cube((0.5, 0.33, 0.52), (0, 0, 1.3), top, 'spine', bevel=0.15),
        cube((0.52, 0.35, 0.07), (0, 0, 1.08), dark, 'spine', bevel=0.02),
        rod((0, 0, 1.5), (0, 0, 1.62), 0.09, face, 'head'),
        ball((0.27, 0.26, 0.27), (0, 0, 1.8), face, 'head', 28),
        ball((0.05, 0.05, 0.045), (0, -0.265, 1.76), face, 'head', 10),
    ]
    for x in (-0.1, 0.1):  # big cartoon eyes with brows
        p += [ball((0.066, 0.04, 0.078), (x, -0.235, 1.83), white, 'head', 12),
              ball((0.034, 0.024, 0.044), (x, -0.275, 1.825), dark, 'head', 10),
              cube((0.11, 0.03, 0.025), (x, -0.262, 1.93), dark, 'head', bevel=0.008)]
    p.append(cube((0.13, 0.03, 0.03), (0, -0.245, 1.68), mat('Mouth', 0x9f2d3b), 'head', bevel=0.012))
    if hat_kind == 'helmet':
        p += [ball((0.33, 0.33, 0.26), (0, 0.03, 1.96), cap, 'head', 28),
              cube((0.5, 0.16, 0.05), (0, -0.25, 1.98), dark, 'head', bevel=0.02),
              cube((0.08, 0.5, 0.03), (0, 0.03, 2.215), white, 'head', bevel=0.012)]
    elif hat_kind == 'police':
        p += [rod((0, 0, 1.99), (0, 0, 2.13), 0.25, cap, 'head', 0.3, 28),
              cube((0.34, 0.2, 0.035), (0, -0.27, 2.0), dark, 'head', bevel=0.012),
              ball((0.05, 0.02, 0.05), (0, -0.28, 2.07), mat('Gold', 0xfacc15, 0.2, 0.8), 'head', 10),
              ball((0.06, 0.02, 0.06), (-0.14, -0.18, 1.4), MATS['Gold'], 'spine', 8)]
    else:
        p += [ball((0.29, 0.29, 0.19), (0, 0.04, 1.96), cap, 'head'),
              ball((0.2, 0.17, 0.2), (0, 0.19, 1.82), cap, 'head')]
    for side, x in (('L', 1), ('R', -1)):
        a, f, t, s = 'arm' + side, 'fore' + side, 'thigh' + side, 'shin' + side
        p += [ball((0.12, 0.12, 0.12), BONES[a][0], top, a),
              rod(BONES[a][0], BONES[a][1], 0.1, top, a, 0.082),
              ball((0.083, 0.083, 0.083), BONES[f][0], top, f),
              rod(BONES[f][0], BONES[f][1], 0.08, face, f, 0.062),
              ball((0.1, 0.095, 0.11), (0.435 * x, 0, 0.74), dark if hat_kind == 'helmet' else face, f),
              ball((0.125, 0.125, 0.125), BONES[t][0], leg, t),
              rod(BONES[t][0], BONES[t][1], 0.125, leg, t, 0.1),
              ball((0.102, 0.102, 0.102), BONES[s][0], leg, s),
              rod(BONES[s][0], BONES[s][1], 0.098, leg, s, 0.082),
              cube((0.2, 0.34, 0.14), (0.18 * x, -0.07, 0.08), shoe, s, bevel=0.06)]
    return p


def pose(arms=(0, 0), fore=(0, 0), thigh=(0, 0), shin=(0, 0), spine=(0, 0, 0), head=(0, 0, 0),
         out=(6, 6), up=0.0, hips=(0, 0, 0)):
    """Angles in degrees around the character's own axes. Negative X swings a limb forward,
    positive X leans the back forward, `out` lifts each arm (left, right) sideways."""
    return {'hips': hips, 'spine': spine, 'head': head, 'up': up,
            'armL': (arms[0], -out[0], 0), 'armR': (arms[1], out[1], 0),
            'foreL': (fore[0], 0, 0), 'foreR': (fore[1], 0, 0),
            'thighL': (thigh[0], -5, 0), 'thighR': (thigh[1], 5, 0),
            'shinL': (shin[0], 0, 0), 'shinR': (shin[1], 0, 0)}


def sit(**k):
    base = dict(arms=(-62, -62), fore=(-18, -18), thigh=(-82, -82), shin=(78, 78), spine=(30, 0, 0),
                head=(-22, 0, 0), out=(8, 8))
    base.update(k)
    return pose(**base)


def clips():
    c = {}
    c['ride'] = [(0, sit()), (15, sit(spine=(33, 0, 0), up=-0.02)), (30, sit())]
    # One hand on the bar, the other whirling like a lasso.
    c['wheelie'] = [(f, sit(arms=(-70, -160 + 25 * math.sin(a)), fore=(-10, -35), out=(8, 30 + 35 * math.cos(a)),
                            spine=(2, 0, 8 * math.sin(a)), head=(-8, 0, -15 * math.sin(a))))
                    for f, a in ((i * 4, i * math.pi / 3) for i in range(7))]
    # The show-off: legs fly out behind, hanging on by the handlebar.
    c['superman'] = [(f, sit(arms=(-125, -125), fore=(0, 0), spine=(68, 0, 0), head=(-60, 0, 0), up=0.28 + k,
                             thigh=(75 + 12 * s, 75 - 12 * s), shin=(8, 8)))
                     for f, k, s in ((0, 0, 1), (8, 0.06, -1), (16, 0, 1))]
    # Delivered! Both fists pumping, still in the saddle.
    c['victory'] = [(f, sit(arms=(-165 + k, -165 - k), fore=(-20 - k, -20 + k), out=(28, 28), spine=(4, 0, k * 0.4),
                            head=(-18, 0, 0), up=abs(k) * 0.004))
                    for f, k in ((0, -22), (7, 22), (14, -22))]
    c['flail'] = [(f, pose(arms=(-150 * s, 150 * s), fore=(-40, -40), out=(70, 70), thigh=(-60 * s, 60 * s),
                           shin=(60, 60), spine=(15 * s, 0, 20 * s), head=(20 * s, 0, 0)))
                  for f, s in ((0, 1), (5, -1), (10, 1))]
    c['walk'] = [(f, pose(arms=(28 * s, -28 * s), fore=(-18, -18), thigh=(-32 * s, 32 * s),
                          shin=(12 + 25 * max(0, s), 12 + 25 * max(0, -s)), up=0.04 * (1 - abs(s))))
                 for f, s in ((0, 1), (8, 0), (16, -1), (24, 0), (32, 1))]
    c['wave'] = [(f, pose(arms=(0, -20), out=(8, 150 + 25 * s), fore=(-8, -25), head=(0, 0, 10 * s),
                          up=0.04 * abs(s)))
                 for f, s in ((0, -1), (9, 1), (18, -1))]
    c['cheer'] = [
        (0, pose(thigh=(-45, -45), shin=(80, 80), arms=(30, 30), up=-0.25, spine=(20, 0, 0))),
        (8, pose(out=(155, 155), thigh=(-10, -35), shin=(20, 70), up=0.6, head=(-15, 0, 0), spine=(-10, 0, 0))),
        (16, pose(out=(120, 165), thigh=(-35, -10), shin=(70, 20), up=0.35, spine=(0, 0, 20))),
        (24, pose(thigh=(-45, -45), shin=(80, 80), arms=(30, 30), up=-0.25, spine=(20, 0, 0)))]
    c['point'] = [(f, pose(arms=(-95 + 6 * s, 0), fore=(-6 * s, -100), out=(5, 40), head=(5, 0, 12 * s),
                           spine=(8, 0, 4 * s)))
                  for f, s in ((0, -1), (7, 1), (14, -1))]
    return c


def animate(rig, names):
    rig.animation_data_create()
    rest = {b.name: b.matrix_local.to_3x3() for b in rig.data.bones}
    library = clips()
    for name in names:
        act = bpy.data.actions.new(name)
        rig.animation_data.action = act
        for frame, p in library[name]:
            for pb in rig.pose.bones:
                r = Euler([math.radians(v) for v in p[pb.name]], 'XYZ').to_matrix()
                m = rest[pb.name]
                pb.rotation_mode = 'QUATERNION'
                pb.rotation_quaternion = (m.inverted() @ r @ m).to_quaternion()
                pb.keyframe_insert('rotation_quaternion', frame=frame)
                if pb.name == 'hips':
                    pb.location = m.inverted() @ Vector((0, 0, p['up']))
                    pb.keyframe_insert('location', frame=frame)
        rig.animation_data.action = None
        track = rig.animation_data.nla_tracks.new()
        track.name = name
        track.strips.new(name, 0, act)


def character(clip_names, **look):
    arm = bpy.data.armatures.new('rig')
    rig = bpy.data.objects.new('rig', arm)
    bpy.context.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')
    for name, (head, tail, parent) in BONES.items():
        b = arm.edit_bones.new(name)
        b.head, b.tail = head, tail
        if parent:
            b.parent = arm.edit_bones[parent]
    bpy.ops.object.mode_set(mode='OBJECT')
    mesh = join(body_parts(**look), 'body')
    mesh.parent = rig
    mesh.modifiers.new('rig', 'ARMATURE').object = rig
    animate(rig, clip_names)
    return rig


# ---------------------------------------------------------------- vehicles
def bike():
    paint = mat('Paint', 0xef4444, 0.18, 0.35)
    black = mat('Tyre', 0x101014, 0.85)
    chrome = mat('Chrome', 0xd8dee9, 0.15, 1.0)
    seat = mat('Seat', 0x23202b, 0.6)
    lamp = mat('Lamp', 0xfff3b0, 0.2, 0, 4.0)
    tail = mat('Tail', 0xff2a2a, 0.3, 0, 3.0)
    for name, y in (('wheel_front', -0.92), ('wheel_rear', 0.92)):
        parts = [ring(0.37, 0.14, (0, y, 0.51), black), ring(0.25, 0.035, (0, y, 0.51), chrome),
                 rod((-0.13, y, 0.51), (0.13, y, 0.51), 0.09, chrome)]
        for i in range(5):
            a = i * math.tau / 5
            parts.append(rod((0, y, 0.51), (0, y + 0.26 * math.sin(a), 0.51 + 0.26 * math.cos(a)), 0.03, paint))
        join(parts, name, (0, y, 0.51))
    p = [cube((0.52, 1.05, 0.34), (0, 0.45, 0.82), paint, bevel=0.15),
         cube((0.4, 0.95, 0.14), (0, 0.33, 1.06), seat, bevel=0.06),
         cube((0.46, 0.8, 0.1), (0, -0.2, 0.5), seat, bevel=0.04),
         cube((0.6, 0.25, 0.85), (0, -0.6, 0.95), paint, bevel=0.12, rot=(math.radians(-16), 0, 0)),
         ball((0.2, 0.42, 0.11), (0, -0.95, 1.06), paint),
         ball((0.2, 0.4, 0.1), (0, 0.98, 1.05), paint),
         rod((-0.42, -0.62, 1.55), (0.42, -0.62, 1.55), 0.035, chrome),
         ball((0.18, 0.14, 0.16), (0, -0.76, 1.42), paint),
         ball((0.12, 0.06, 0.11), (0, -0.89, 1.42), lamp),
         cube((0.24, 0.08, 0.09), (0, 1.36, 1.03), tail, bevel=0.03),
         rod((0.3, 0.2, 0.45), (0.33, 1.3, 0.62), 0.08, chrome, r2=0.11)]
    for x in (-0.19, 0.19):
        p += [rod((x, -0.92, 0.51), (x * 0.9, -0.63, 1.45), 0.045, chrome),
              rod((x, 0.92, 0.51), (x, 0.25, 0.65), 0.05, chrome),
              rod((x * 2.2, -0.62, 1.55), (x * 2.75, -0.62, 1.55), 0.055, black)]
    join(p, 'body')
    orange, white = mat('Box', 0xff7a18, 0.45), mat('Stripe', 0xffffff, 0.4)
    b = [cube((0.82, 0.68, 0.7), (0, 1.03, 1.6), orange, bevel=0.08),
         cube((0.86, 0.72, 0.1), (0, 1.03, 1.95), seat, bevel=0.04),
         ring(0.17, 0.035, (0, 1.38, 1.6), white, 'Y')]
    for x in (-0.42, 0.42):
        b.append(cube((0.02, 0.62, 0.12), (x, 1.03, 1.6), white))
    join(b, 'box', (0, 1.03, 1.25))


def car(kind):
    reset()
    color = {'police': 0xf8fafc, 'sedan': 0x3b82f6, 'van': 0x22c55e, 'taxi': 0xfacc15}[kind]
    paint = mat('Paint', color, 0.2, 0.3)
    glass = mat('Glass', 0x1e3a5f, 0.05, 0.6)
    black = mat('Tyre', 0x101014, 0.85)
    chrome = mat('Chrome', 0xd8dee9, 0.2, 1.0)
    lamp = mat('Lamp', 0xfff3b0, 0.2, 0, 3.0)
    tail = mat('Tail', 0xff2a2a, 0.3, 0, 2.5)
    p = [cube((2.0, 3.7, 0.66), (0, 0, 0.78), paint, bevel=0.3)]
    if kind == 'van':
        p += [cube((1.9, 2.7, 1.15), (0, 0.4, 1.6), paint, bevel=0.28),
              cube((1.7, 0.1, 0.55), (0, -0.96, 1.75), glass, bevel=0.04),
              cube((1.94, 0.85, 0.5), (0, -0.4, 1.75), glass, bevel=0.05)]
    else:
        p += [cube((1.74, 1.95, 0.72), (0, 0.2, 1.4), glass, bevel=0.32),
              cube((1.6, 1.25, 0.14), (0, 0.28, 1.76), paint, bevel=0.07),
              cube((1.8, 0.12, 0.62), (0, 0.22, 1.38), paint, bevel=0.04)]
    for x in (-0.98, 0.98):
        for y in (-1.18, 1.18):
            p += [ring(0.3, 0.14, (x, y, 0.45), black), rod((x * 0.9, y, 0.45), (x * 1.1, y, 0.45), 0.2, chrome)]
    for x in (-0.65, 0.65):
        p += [ball((0.2, 0.06, 0.13), (x, -1.83, 0.84), lamp), cube((0.34, 0.06, 0.14), (x, 1.84, 0.86), tail, bevel=0.03)]
    p += [cube((1.9, 0.16, 0.16), (0, -1.86, 0.55), chrome, bevel=0.06),
          cube((1.9, 0.16, 0.16), (0, 1.86, 0.55), chrome, bevel=0.06)]
    if kind == 'police':
        blue = mat('Stripe', 0x1d4ed8, 0.3, 0.2)
        for x in (-1.005, 1.005):
            p.append(cube((0.02, 2.6, 0.2), (x, 0, 0.86), blue))
        p.append(cube((1.3, 0.34, 0.08), (0, 0.2, 1.87), black, bevel=0.02))
    if kind == 'taxi':
        p.append(cube((0.6, 0.3, 0.24), (0, 0.2, 1.96), mat('Sign', 0xfff7ae, 0.3, 0, 2.0), bevel=0.06))
    join(p, 'body')
    if kind == 'police':
        for name, x, c in (('light_red', -0.36, 0xff1f1f), ('light_blue', 0.36, 0x1f5bff)):
            join([cube((0.55, 0.3, 0.22), (x, 0.2, 2.0), mat(name, c, 0.2, 0, 6.0), bevel=0.09)], name, (x, 0.2, 2.0))
    export('car_' + kind)


# ---------------------------------------------------------------- city
def building(i, wall, trim, floors):
    random.seed(i)
    body = mat('wall%d' % i, wall, 0.85)
    edge = mat('trim%d' % i, trim, 0.7)
    dark = mat('winDark', 0x27405e, 0.08, 0.5)
    lit = mat('winLit', 0xffd27a, 0.3, 0, 2.2)
    w, h = 21.0, 4.0 + floors * 3.0
    p = [cube((w, w, h), (0, 0, h / 2), body, bevel=0.35),
         cube((w + 0.7, w + 0.7, 0.55), (0, 0, h + 0.1), edge, bevel=0.12),
         cube((w + 0.4, w + 0.4, 0.3), (0, 0, 3.9), edge, bevel=0.08)]
    for face in range(4):
        turn = Matrix.Rotation(face * math.pi / 2, 3, 'Z')
        rz = (0, 0, face * math.pi / 2)

        def put(size, local, m, bevel=0.0):
            p.append(cube(size, turn @ Vector(local), m, bevel=bevel, rot=rz))

        for f in range(floors):
            z = 5.6 + f * 3.0
            for k in range(5):
                x = -8 + k * 4
                put((2.3, 0.12, 1.85), (x, -w / 2, z), edge)
                put((1.95, 0.16, 1.5), (x, -w / 2 - 0.02, z), lit if random.random() < 0.28 else dark)
                put((2.5, 0.4, 0.14), (x, -w / 2 - 0.1, z - 1.0), edge)
        # Shop front with a striped awning on the ground floor.
        for k in range(3):
            x = -6.6 + k * 6.6
            put((4.4, 0.2, 2.6), (x, -w / 2, 1.6), lit if k == face % 3 else dark)
            for s in range(6):
                stripe = mat('awnA%d' % (i % 3), (0xef4444, 0x10b981, 0x8b5cf6)[i % 3]) if s % 2 == 0 \
                    else mat('awnB', 0xfff7ed)
                p.append(cube((0.8, 1.3, 0.12), turn @ Vector((x - 2 + s * 0.8, -w / 2 - 0.55, 3.15)), stripe,
                              rot=(math.radians(18), 0, face * math.pi / 2)))
    metal = mat('roofMetal', 0x9aa5b1, 0.35, 0.8)
    p += [rod((-4, 3, h + 1.6), (-4, 3, h + 4.2), 1.8, mat('tank', 0x8b5a2b, 0.9)),
          rod((-4, 3, h + 4.2), (-4, 3, h + 5.3), 2.0, edge, r2=0.1),
          cube((3.2, 2.4, 1.2), (4, -3, h + 0.9), metal, bevel=0.15),
          rod((5, 5, h), (5, 5, h + 5), 0.08, metal),
          ball((0.25, 0.25, 0.25), (5, 5, h + 5.1), mat('beaconRed', 0xff3b3b, 0.3, 0, 5.0))]
    for x in (-5.4, -3.0):
        p.append(rod((x, 3, h), (x, 3, h + 1.8), 0.15, metal))
    join(p, 'bld%d' % i)


def props():
    bark, iron = mat('bark', 0x7c4a2d, 0.95), mat('iron', 0x334155, 0.4, 0.7)
    leaves = [mat('leaf%d' % i, c, 0.85) for i, c in enumerate((0x22a45d, 0x3fbf6a, 0x178a50))]
    p = [rod((0, 0, 0), (0, 0, 1.9), 0.22, bark, r2=0.14)]
    for at, r, m in (((0, 0, 2.6), 1.15, 0), ((0.6, 0.2, 3.2), 0.8, 1), ((-0.55, -0.2, 3.15), 0.75, 2),
                     ((0.05, 0.1, 3.75), 0.65, 1)):
        p.append(ball((r, r, r * 0.9), at, leaves[m], seg=12))
    join(p, 'tree')
    join([rod((0, 0, 0), (0, 0, 4.6), 0.1, iron, r2=0.07), rod((0, 0, 4.55), (0.9, 0, 4.75), 0.06, iron),
          ball((0.32, 0.32, 0.18), (1.05, 0, 4.7), mat('bulb', 0xffe9a8, 0.3, 0, 5.0), seg=12),
          rod((0, 0, 0), (0, 0, 0.4), 0.22, iron, r2=0.12)], 'lamp')
    red = mat('hydrant', 0xe11d48, 0.35, 0.3)
    join([rod((0, 0, 0), (0, 0, 0.75), 0.24, red), ball((0.27, 0.27, 0.18), (0, 0, 0.77), red, seg=12),
          rod((-0.38, 0, 0.48), (0.38, 0, 0.48), 0.1, red)], 'hydrant')
    wood = mat('wood', 0xb7793f, 0.75)
    b = [cube((2.2, 0.62, 0.12), (0, 0, 0.55), wood, bevel=0.03), cube((2.2, 0.12, 0.55), (0, 0.33, 1.0), wood, bevel=0.03)]
    for x in (-0.9, 0.9):
        b.append(cube((0.12, 0.55, 0.55), (x, 0, 0.28), iron, bevel=0.02))
    join(b, 'bench')


def build():
    os.makedirs(OUT, exist_ok=True)
    reset()
    character(['ride', 'wheelie', 'superman', 'flail', 'victory'],
              shirt=0xff7a18, pants=0x26304a, skin=0xf2b48c, hat=0x12b5cb, hat_kind='helmet')
    export('courier', True)
    reset()
    character(['point', 'walk'], shirt=0x1d4ed8, pants=0x111c3a, skin=0xd99b72, hat=0x14213d, hat_kind='police')
    export('cop', True)
    reset()
    character(['walk', 'wave', 'cheer'], shirt=0xa855f7, pants=0x2563eb, skin=0xc98a5e, hat=0x3b2314, hat_kind='hair')
    export('person', True)
    reset()
    bike()
    export('bike')
    for kind in ('police', 'sedan', 'van', 'taxi'):
        car(kind)
    reset()
    for i, look in enumerate(((0xf4a261, 0x8d4a2b, 5), (0x5fb8c4, 0xf1faee, 3), (0xe76f8a, 0x5c2a4a, 4),
                              (0x8b7fe0, 0xf5e6ff, 6), (0xf2d06b, 0x9a5b13, 3))):
        building(i, *look)
    props()
    export('city')


if __name__ == '__main__':
    build()
