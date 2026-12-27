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


def torso(stations, m, bone, sub=2):
    """A smooth upright shape from (height, half_depth, half_width, forward_offset) slices."""
    o = loft([(h, -d - f, d - f, w) for h, d, w, f in stations], m, 0, 0.75)
    for v in o.data.vertices:  # the loft runs along Y: stand it up
        x, y, z = v.co
        v.co = (x, z, y)
    o.data.flip_normals()
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    mod = o.modifiers.new('smooth', 'SUBSURF')
    mod.levels = mod.render_levels = sub
    bpy.ops.object.convert(target='MESH')
    o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons))
    g = o.vertex_groups.new(name=bone)
    g.add(range(len(o.data.vertices)), 1.0, 'REPLACE')
    return o


def limb(a, b, r1, mid, r2, m, bone):
    """A rounded arm or leg segment that swells in the middle like a muscle."""
    a, b = Vector(a), Vector(b)
    c = a.lerp(b, 0.4)
    return [rod(a, c, r1, m, bone, mid, seg=18), rod(c, b, mid, m, bone, r2, seg=18),
            ball((r1, r1, r1), a, m, bone, 16), ball((r2, r2, r2), b, m, bone, 14)]


def body_parts(shirt, pants, skin, hat, hat_kind, hair=0x3b2314, style='short', extra=''):
    top = mat('Shirt', shirt, 0.75)
    leg = mat('Pants', pants, 0.85)
    face = mat('Skin', skin, 0.5)
    cap = mat('Hat', hat, 0.25, 0.1)
    dark = mat('Dark', 0x15161c, 0.4)
    white = mat('White', 0xffffff, 0.25)
    shoe = mat('Shoe', 0x2b2d38, 0.45)
    sole = mat('Sole', 0xf1f5f9, 0.6)
    iris = mat('Iris', 0x2f6f8f, 0.15)
    locks = mat('Hair', hair, 0.7)
    lip = mat('Mouth', 0xb4535c, 0.4)
    belt = mat('Belt', 0x3a2a1c, 0.5)
    brass = mat('Brass', 0xd4a93c, 0.25, 0.9)

    p = [torso([(0.9, 0.13, 0.2, 0), (1.0, 0.17, 0.25, 0), (1.09, 0.14, 0.21, 0)], leg, 'hips'),
         torso([(1.06, 0.14, 0.21, 0), (1.2, 0.15, 0.22, 0), (1.36, 0.19, 0.29, 0.01), (1.48, 0.17, 0.3, 0),
                (1.55, 0.09, 0.14, 0)], top, 'spine'),
         ring(0.205, 0.028, (0, 0, 1.085), belt, 'Z', 'spine'),
         cube((0.09, 0.04, 0.065), (0, -0.215, 1.085), brass, 'spine', bevel=0.015),
         rod((0, 0, 1.5), (0, 0, 1.64), 0.085, face, 'head'),
         ring(0.11, 0.028, (0, 0, 1.54), white if hat_kind != 'police' else dark, 'Z', 'head'),
         # Head: a skull with a jaw, so it isn't just a ball.
         ball((0.255, 0.25, 0.27), (0, 0, 1.81), face, 'head', 40),
         ball((0.2, 0.2, 0.15), (0, -0.03, 1.71), face, 'head', 28),
         ball((0.045, 0.06, 0.05), (0, -0.255, 1.77), face, 'head', 14),
         ball((0.062, 0.018, 0.022), (0, -0.228, 1.678), lip, 'head', 14)]
    for x in (-1, 1):
        p += [ball((0.045, 0.03, 0.065), (0.253 * x, 0, 1.8), face, 'head', 12),
              ball((0.056, 0.035, 0.062), (0.093 * x, -0.222, 1.835), white, 'head', 16),
              ball((0.031, 0.016, 0.035), (0.093 * x, -0.256, 1.833), iris, 'head', 14),
              ball((0.016, 0.01, 0.019), (0.093 * x, -0.269, 1.833), dark, 'head', 10),
              ball((0.008, 0.006, 0.008), (0.083 * x, -0.278, 1.846), white, 'head', 8),
              cube((0.105, 0.035, 0.024), (0.096 * x, -0.247, 1.912), locks, 'head', bevel=0.01, rot=(0, 0.14 * x, 0))]

    if hat_kind == 'helmet':
        visor = mat('Visor', 0x16324f, 0.05, 0.8)
        p += [ball((0.315, 0.325, 0.255), (0, 0.03, 1.955), cap, 'head', 36),
              ball((0.29, 0.14, 0.2), (0, 0.19, 1.82), cap, 'head', 24),
              cube((0.46, 0.14, 0.055), (0, -0.245, 1.985), visor, 'head', bevel=0.025),
              cube((0.07, 0.5, 0.03), (0, 0.02, 2.205), white, 'head', bevel=0.012)]
        for x in (-1, 1):
            p.append(rod((0.25 * x, -0.02, 1.86), (0.1 * x, -0.17, 1.6), 0.018, dark, 'head', seg=8))
    elif hat_kind == 'police':
        p += [rod((0, 0, 2.0), (0, 0, 2.13), 0.25, cap, 'head', 0.3, 32),
              ring(0.252, 0.024, (0, 0, 2.015), dark, 'Z', 'head'),
              cube((0.34, 0.2, 0.035), (0, -0.27, 2.005), dark, 'head', bevel=0.012),
              ball((0.05, 0.02, 0.05), (0, -0.28, 2.075), brass, 'head', 12),
              ball((0.055, 0.02, 0.065), (-0.13, -0.19, 1.4), brass, 'spine', 10),
              cube((0.12, 0.09, 0.14), (0.24, -0.06, 1.06), dark, 'hips', bevel=0.03)]
    else:
        crown = style != 'bald'
        if crown:
            p += [ball((0.272, 0.272, 0.2), (0, 0.035, 1.945), locks, 'head', 32),
                  ball((0.23, 0.17, 0.2), (0, 0.13, 1.82), locks, 'head', 24)]
        if style == 'short':
            p += [ball((0.13, 0.09, 0.07), (0.07, -0.17, 2.04), locks, 'head', 16),
                  ball((0.1, 0.08, 0.06), (-0.11, -0.16, 2.02), locks, 'head', 16)]
        elif style == 'long':
            p += [torso([(1.45, 0.07, 0.2, -0.16), (1.62, 0.1, 0.27, -0.14), (1.85, 0.12, 0.28, -0.1), (2.02, 0.1, 0.2, -0.05)], locks, 'head'),
                  ball((0.09, 0.09, 0.19), (-0.22, -0.06, 1.79), locks, 'head', 16),
                  ball((0.09, 0.09, 0.19), (0.22, -0.06, 1.79), locks, 'head', 16)]
        elif style == 'bun':
            p += [ball((0.13, 0.13, 0.12), (0, 0.19, 2.1), locks, 'head', 20), ring(0.09, 0.022, (0, 0.14, 2.06), cap, 'Y', 'head')]
        elif style == 'bald':
            p += [ball((0.17, 0.13, 0.12), (0, -0.1, 1.645), locks, 'head', 20),  # a full beard
                  ball((0.1, 0.03, 0.028), (0, -0.245, 1.71), locks, 'head', 12)]
    if extra == 'glasses':
        for x in (-1, 1):
            p.append(ring(0.072, 0.011, (0.095 * x, -0.285, 1.835), dark, 'Y', 'head'))
        p.append(cube((0.06, 0.015, 0.015), (0, -0.285, 1.845), dark, 'head'))
    if extra == 'tie':
        p += [cube((0.07, 0.03, 0.3), (0, -0.195, 1.3), mat('Tie', 0x9f1239, 0.5), 'spine', bevel=0.012, rot=(-0.1, 0, 0))]
    else:
        for h in (1.22, 1.32, 1.42):
            p.append(ball((0.016, 0.01, 0.016), (0, -0.2, h), white, 'spine', 8))

    for side, x in (('L', 1), ('R', -1)):
        a, f, t, s = 'arm' + side, 'fore' + side, 'thigh' + side, 'shin' + side
        hand = dark if hat_kind == 'helmet' else face
        wx = 0.43 * x
        p += limb(BONES[a][0], BONES[a][1], 0.105, 0.095, 0.072, top, a)
        p += limb(BONES[f][0], BONES[f][1], 0.072, 0.074, 0.05, face, f)
        p += [ring(0.078, 0.018, (BONES[f][0][0], 0, BONES[f][0][2] - 0.02), top, 'Z', f),
              ball((0.06, 0.075, 0.085), (wx, -0.005, 0.75), hand, f, 16),
              rod((wx - 0.02 * x, -0.06, 0.78), (wx - 0.05 * x, -0.1, 0.72), 0.026, hand, f, 0.02, seg=10)]
        for k in range(4):
            y = -0.045 + k * 0.03
            p.append(rod((wx, y, 0.7), (wx - 0.012 * x, y, 0.625), 0.019, hand, f, 0.015, seg=8))
        p += limb(BONES[t][0], BONES[t][1], 0.13, 0.12, 0.092, leg, t)
        p += limb(BONES[s][0], BONES[s][1], 0.092, 0.095, 0.066, leg, s)
        sx = 0.18 * x
        p += [cube((0.19, 0.33, 0.12), (sx, -0.07, 0.1), shoe, s, bevel=0.055),
              cube((0.2, 0.345, 0.045), (sx, -0.07, 0.028), sole, s, bevel=0.018),
              ring(0.075, 0.02, (sx, 0, 0.175), sole, 'Z', s)]
        for k in range(3):
            p.append(cube((0.09, 0.016, 0.012), (sx, -0.13 + k * 0.045, 0.165), white, s))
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
    c['idle'] = [(f, pose(arms=(3 * s, -3 * s), head=(0, 0, 8 * s), spine=(1.5 * s, 0, 0)))
                 for f, s in ((0, -1), (30, 1), (60, -1))]
    c['hands'] = [(f, pose(out=(150 + 4 * k, 150 - 4 * k), fore=(-35, -35), head=(8, 0, 0))) for f, k in ((0, -1), (20, 1), (40, -1))]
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


def loft(stations, m, sub=2, squash=0.45):
    """A smooth body from cross-sections: (y, bottom, top, half_width), front to back."""
    n = 16
    verts, faces = [], []
    for y, lo, hi, hw in stations:
        mid, hh = (lo + hi) / 2, (hi - lo) / 2
        for k in range(n):
            a = k * math.tau / n
            cx, sz = math.cos(a), math.sin(a)
            verts.append((hw * math.copysign(abs(cx) ** squash, cx), y, mid + hh * math.copysign(abs(sz) ** squash, sz)))
    for r in range(len(stations) - 1):
        for k in range(n):
            i, j = r * n + k, r * n + (k + 1) % n
            faces.append((i, i + n, j + n, j))
    faces.append(tuple(range(n)))
    faces.append(tuple(reversed(range((len(stations) - 1) * n, len(stations) * n))))
    mesh = bpy.data.meshes.new('loft')
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    o = bpy.data.objects.new('loft', mesh)
    bpy.context.collection.objects.link(o)
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    if sub:
        mod = o.modifiers.new('smooth', 'SUBSURF')
        mod.levels = mod.render_levels = sub
        bpy.ops.object.convert(target='MESH')
    mesh = o.data
    mesh.materials.clear()
    mesh.materials.append(m)
    mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))
    return o


def coat(m):
    m.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value = 1.0
    return m


def wheels(x, front, rear, radius, rim):
    black = mat('Tyre', 0x0c0c10, 0.85)
    dark = mat('Well', 0x08080a, 0.9)
    for tag, sx, y in (('fl', 1, front), ('fr', -1, front), ('rl', 1, rear), ('rr', -1, rear)):
        cx = x * sx
        p = [ring(radius - 0.14, 0.14, (cx, y, radius), black),
             rod((cx - 0.1, y, radius), (cx + 0.1, y, radius), radius - 0.2, dark, seg=24),
             ring(radius - 0.24, 0.035, (cx + 0.11 * sx, y, radius), rim),
             rod((cx, y, radius), (cx + 0.16 * sx, y, radius), 0.09, rim)]
        for i in range(7):
            a = i * math.tau / 7
            p.append(rod((cx + 0.11 * sx, y, radius),
                         (cx + 0.11 * sx, y + (radius - 0.23) * math.sin(a), radius + (radius - 0.23) * math.cos(a)),
                         0.028, rim, seg=8))
        join(p, 'wheel_' + tag, (cx, y, radius))


def moto_wheel(name, y, radius, width, rim, accent):
    black = mat('Tyre', 0x0c0c10, 0.85)
    disc = mat('Disc', 0x9ca3af, 0.3, 1.0)
    z = radius
    p = [ring(radius - width, width, (0, y, z), black), ring(radius - 2 * width, 0.04, (0, y, z), rim),
         rod((-width, y, z), (width, y, z), 0.11, rim),
         ring(radius * 0.42, 0.025, (width * 0.7, y, z), disc), ring(radius * 0.42, 0.025, (-width * 0.7, y, z), disc)]
    for i in range(9):
        a = i * math.tau / 9
        r = radius - 2 * width
        p.append(rod((0, y, z), (0, y + r * math.sin(a), z + r * math.cos(a)), 0.032, accent, seg=8))
    join(p, name, (0, y, z))


def heavy_bike(kind):
    """A big motorcycle: engine block, wide tyres, twin pipes. Same seat and handlebar as the scooter."""
    reset()
    color = {'cruiser': 0x111827, 'super': 0xdc2626, 'touring': 0x1d4ed8, 'chopper': 0x7f1d1d, 'adventure': 0x166534, 'cafe': 0xd97706}[kind]
    paint = coat(mat('Paint', color, 0.18, 0.6))
    chrome = mat('Chrome', 0xe2e8f0, 0.1, 1.0)
    metal = mat('Engine', 0x4b5563, 0.35, 0.9)
    black = mat('Trim', 0x15161c, 0.5, 0.3)
    seat = mat('Seat', 0x1f1a17, 0.65)
    lamp = mat('Lamp', 0xfff3b0, 0.15, 0, 5.0)
    tail = mat('Tail', 0xff1f2f, 0.25, 0, 3.5)
    glass = coat(mat('Glass', 0x1e3a5f, 0.04, 0.7))
    chopper, adventure, cafe = kind == 'chopper', kind == 'adventure', kind == 'cafe'
    cruiser, sporty = kind == 'cruiser' or chopper, kind == 'super'
    fy, ry = (-1.75 if chopper else -1.42 if cruiser else -1.15), 1.12
    fr, rr = (0.58, 0.56) if cruiser else (0.55, 0.57)
    if adventure:
        fr, rr = 0.66, 0.63
    if chopper:
        fr, rr = 0.52, 0.6
    moto_wheel('wheel_front', fy, fr, 0.14 if cruiser else 0.16, chrome, chrome if cruiser else black)
    moto_wheel('wheel_rear', ry, rr, 0.24 if cruiser else 0.21, chrome, chrome if cruiser else black)

    # The engine: the heart of a heavy bike.
    p = [cube((0.5, 0.75, 0.42), (0, 0.02, 0.55), metal, bevel=0.1),
         rod((-0.3, 0.12, 0.52), (0.3, 0.12, 0.52), 0.22, chrome, seg=24)]
    for dy, tilt in ((-0.22, -0.45), (0.22, 0.45)):
        base = Vector((0, dy, 0.7))
        axis = Vector((0, tilt, 1)).normalized()
        p.append(rod(base, base + axis * 0.38, 0.17, black))
        for k in range(5):
            at = base + axis * (0.04 + k * 0.075)
            p.append(rod(at, at + axis * 0.028, 0.215, chrome if cruiser else metal))
    for sx in (-1, 1):
        x = sx * 0.3
        p += [rod((x, -0.35, 0.72), (x, -0.55, 0.38), 0.07, chrome),
              rod((x, -0.55, 0.38), (x, 0.45, 0.34), 0.07, chrome),
              rod((x, 0.45, 0.34), (x * 1.1, 1.55, 0.42 if cruiser else 0.72), 0.09, chrome, r2=0.14),
              rod((sx * 0.17, ry, rr), (sx * 0.2, 0.25, 0.62), 0.07, black),
              rod((sx * 0.21, ry - 0.12, rr + 0.12), (sx * 0.22, 0.75, 1.0), 0.06, chrome),
              rod((sx * 0.19, fy, fr), (sx * 0.19, -0.66, 1.42), 0.075, chrome),
              rod((sx * 0.19, -0.79, 1.08), (sx * 0.19, -0.66, 1.42), 0.095, black),
              rod((sx * 0.19, -0.66, 1.42), (sx * 0.42, -0.62, 1.55), 0.035, chrome),
              rod((sx * 0.4, -0.62, 1.55), (sx * 0.62, -0.58, 1.55), 0.055, black),
              ball((0.11, 0.05, 0.07), (sx * 0.56, -0.66, 1.74), chrome, seg=12),
              rod((sx * 0.46, -0.62, 1.56), (sx * 0.56, -0.66, 1.72), 0.018, chrome, seg=8),
              ball((0.06, 0.08, 0.06), (sx * 0.3, -0.86, 1.2), mat('Blink', 0xffa62b, 0.3, 0, 2.0), seg=10),
              cube((0.16, 0.32, 0.05), (sx * 0.4, -0.35 if cruiser else 0.05, 0.42), black, bevel=0.02)]

    # Tank and saddle.
    p += [loft([(-0.72, 0.98, 1.18, 0.14), (-0.5, 0.9, 1.34, 0.32), (-0.2, 0.86, 1.34, 0.34),
                (0.05, 0.86, 1.14, 0.24)], paint, 2, 0.6),
          ball((0.07, 0.07, 0.03), (0, -0.33, 1.35), chrome, seg=12),
          loft([(0.0, 0.88, 1.06, 0.2), (0.3, 0.84, 1.03, 0.29), (0.62, 0.9, 1.08, 0.24), (0.85, 0.98, 1.24, 0.18)],
               seat, 1, 0.55)]
    # Fenders that hug the tyres.
    for y, r, hw, lo, hi in ((ry, rr, 0.27, -55, 75), (fy, fr, 0.19, -45, 50)):
        steps = 7
        sections = []
        for k in range(steps + 1):
            a = math.radians(lo + (hi - lo) * k / steps)
            top = r + (r + 0.09) * math.cos(a)
            sections.append((y + (r + 0.09) * math.sin(a), top - 0.05, top + 0.06, hw))
        p.append(loft(sections, paint, 1, 0.6))
    p += [cube((0.26, 0.07, 0.09), (0, ry + rr + 0.08, 0.95 if cruiser else 1.1), tail, bevel=0.03),
          cube((0.36, 0.03, 0.2), (0, ry + rr + 0.1, 0.72), mat('Plate', 0xfacc15, 0.4), bevel=0.02)]

    if sporty:
        p += [loft([(-1.12, 1.0, 1.28, 0.1), (-0.95, 0.72, 1.45, 0.33), (-0.6, 0.45, 1.4, 0.4), (-0.15, 0.36, 0.95, 0.42),
                    (0.3, 0.4, 0.72, 0.34), (0.55, 0.5, 0.66, 0.16)], paint, 2, 0.55),
              loft([(0.55, 0.95, 1.12, 0.2), (0.95, 1.05, 1.34, 0.22), (1.35, 1.2, 1.44, 0.15), (1.6, 1.3, 1.4, 0.05)],
                   paint, 2, 0.6),
              loft([(-0.98, 1.4, 1.48, 0.22), (-0.8, 1.45, 1.72, 0.2), (-0.68, 1.55, 1.68, 0.14)], glass, 2, 0.7)]
        for sx in (-1, 1):
            p.append(ball((0.11, 0.07, 0.06), (sx * 0.17, -1.08, 1.2), lamp, seg=12))
    else:
        p += [ball((0.2, 0.17, 0.19), (0, -0.82, 1.38), paint if not cruiser else chrome),
              ball((0.15, 0.06, 0.14), (0, -0.98, 1.38), lamp)]
        if not cruiser:  # tall screen and side cases
            p += [loft([(-0.86, 1.45, 1.6, 0.34), (-0.72, 1.55, 2.02, 0.3), (-0.62, 1.8, 2.04, 0.2)], glass, 2, 0.7),
                  loft([(-1.0, 0.95, 1.3, 0.2), (-0.75, 0.8, 1.52, 0.44), (-0.45, 0.8, 1.3, 0.42),
                        (-0.25, 0.85, 1.05, 0.2)], paint, 2, 0.6)]
            for sx in (-1, 1):
                p.append(cube((0.24, 0.72, 0.46), (sx * 0.46, 1.15, 0.95), paint, bevel=0.1))
        else:  # a backrest for the chopper look
            for sx in (-0.17, 0.17):
                p.append(rod((sx, 0.85, 1.1), (sx, 1.05, 1.68), 0.035, chrome))
            p.append(cube((0.42, 0.1, 0.24), (0, 1.03, 1.62), seat, bevel=0.05))
    if chopper:  # ape hangers, a sissy bar and flames on the tank
        flame = mat('Flame', 0xfbbf24, 0.2, 0.6, 0.6)
        for sx in (-1, 1):
            p += [rod((sx * 0.42, -0.62, 1.55), (sx * 0.5, -0.5, 2.05), 0.04, chrome),
                  rod((sx * 0.5, -0.5, 2.05), (sx * 0.72, -0.46, 2.05), 0.055, black),
                  rod((sx * 0.2, 1.2, 0.9), (sx * 0.06, 1.42, 2.2), 0.04, chrome)]
            for k in range(3):
                p.append(ball((0.02, 0.17 - k * 0.035, 0.035), (sx * 0.34, -0.5 + k * 0.17, 1.16 - k * 0.05), flame, seg=10))
    if adventure:  # a beak, a tall screen, crash bars and aluminium cases
        alu = mat('Alu', 0xaeb6bf, 0.3, 0.9)
        p += [loft([(-1.55, 1.2, 1.28, 0.08), (-1.15, 1.14, 1.34, 0.22), (-0.8, 1.05, 1.4, 0.3)], paint, 2, 0.6),
              loft([(-0.92, 1.5, 1.66, 0.24), (-0.76, 1.62, 2.14, 0.22), (-0.68, 1.9, 2.16, 0.14)], glass, 2, 0.7)]
        for sx in (-1, 1):
            p += [cube((0.3, 0.66, 0.5), (sx * 0.52, 1.18, 0.98), alu, bevel=0.05),
                  rod((sx * 0.45, -0.55, 0.5), (sx * 0.5, -0.45, 1.1), 0.035, black),
                  rod((sx * 0.5, -0.45, 1.1), (sx * 0.22, -0.55, 1.3), 0.035, black),
                  rod((sx * 0.45, -0.55, 0.5), (sx * 0.3, -0.2, 0.35), 0.035, black)]
    if cafe:  # a humped tail, clip-on bars and a round number plate
        p += [loft([(0.62, 0.96, 1.12, 0.2), (0.95, 1.0, 1.36, 0.2), (1.3, 1.08, 1.34, 0.12), (1.45, 1.14, 1.24, 0.04)], paint, 2, 0.6),
              ball((0.2, 0.03, 0.2), (0, -1.03, 1.14), mat('Number', 0xf8fafc, 0.4), seg=20),
              ring(0.21, 0.022, (0, -1.03, 1.38), chrome, 'Y')]
    join(p, 'body')

    orange, white = mat('Box', 0xff7a18, 0.45), mat('Stripe', 0xffffff, 0.4)
    y = 1.4
    box = [cube((0.8, 0.64, 0.66), (0, y, 1.72), orange, bevel=0.08),
           cube((0.84, 0.68, 0.1), (0, y, 2.05), black, bevel=0.04),
           ring(0.16, 0.035, (0, y + 0.33, 1.72), white, 'Y')]
    for sx in (-0.41, 0.41):
        box.append(cube((0.02, 0.58, 0.12), (sx, y, 1.72), white))
    join(box, 'box', (0, y, 1.4))
    export('bike_' + kind)


def hub():
    """The delivery hub: a little warehouse with a counter and stacks of parcels."""
    wall, roof = mat('hubWall', 0xfb923c, 0.7), mat('hubRoof', 0x1e293b, 0.5, 0.3)
    glow = mat('hubGlow', 0xfff1c2, 0.3, 0, 2.0)
    card, tape = mat('card', 0xc8a06a, 0.9), mat('tape', 0x7c4a2d, 0.6)
    # It faces +X, towards the road.
    p = [cube((5.4, 11.6, 4.6), (0, 0, 2.3), wall, bevel=0.25),
         cube((6.2, 12.2, 0.45), (0.2, 0, 4.75), roof, bevel=0.1),
         cube((0.2, 4.2, 2.7), (2.72, -2.6, 1.45), glow, bevel=0.05),
         cube((0.2, 3.2, 2.9), (2.72, 2.8, 1.5), roof, bevel=0.05),
         cube((1.5, 5.0, 0.16), (3.3, -2.6, 3.15), mat('hubAwning', 0xffffff, 0.6), bevel=0.05),
         cube((0.7, 4.4, 0.8), (3.05, -2.6, 0.4), roof, bevel=0.06),
         cube((1.9, 1.9, 1.9), (0, 0, 6.0), card, bevel=0.12), cube((1.92, 0.4, 1.92), (0, 0, 6.0), tape)]
    for x, y, z, s in ((3.6, 3.9, 0.45, 0.9), (3.6, 4.95, 0.4, 0.8), (3.6, 4.35, 1.22, 0.65), (3.9, 1.0, 0.3, 0.6)):
        p += [cube((s, s, s), (x, y, z), card, bevel=0.05), cube((s + 0.02, s * 0.2, s + 0.02), (x, y, z), tape)]
    join(p, 'hub')
    coin = mat('coin', 0xfacc15, 0.2, 0.8, 0.8)
    join([ring(0.62, 0.14, (0, 0, 0), coin, 'Y'), rod((0, -0.08, 0), (0, 0.08, 0), 0.55, coin, seg=28),
          cube((0.14, 0.24, 0.55), (0, 0, 0), mat('coinMark', 0xfff7d6, 0.3, 0.5, 2.0), bevel=0.04)], 'coin')


# Per model: body sections, roof sections, wheel track/axles/radius and paint.
CARS = {
    'sedan': dict(
        color=0x2563eb, wheel=(0.98, -1.3, 1.3, 0.46),
        body=[(-2.15, .42, .74, .62), (-1.98, .34, .92, .9), (-1.2, .3, 1.04, 1.02), (-0.5, .3, 1.12, 1.02),
              (0.9, .3, 1.14, 1.03), (1.75, .34, 1.14, .98), (2.1, .45, 1.02, .78)],
        cabin=[(-0.8, 1.0, 1.12, .8), (-0.2, 1.0, 1.66, .8), (0.35, 1.0, 1.76, .8), (0.9, 1.0, 1.68, .8),
               (1.55, 1.0, 1.16, .76)]),
    'hatch': dict(
        color=0x10b981, wheel=(0.92, -1.1, 1.1, 0.43),
        body=[(-1.78, .42, .78, .62), (-1.6, .34, .96, .88), (-0.9, .3, 1.08, .97), (0.4, .3, 1.16, .98),
              (1.4, .32, 1.18, .95), (1.72, .45, 1.1, .76)],
        cabin=[(-0.8, 1.02, 1.16, .78), (-0.3, 1.02, 1.78, .79), (0.4, 1.02, 1.9, .8), (1.25, 1.02, 1.84, .8),
               (1.62, 1.02, 1.3, .74)]),
    'suv': dict(
        color=0x475569, wheel=(1.02, -1.35, 1.35, 0.56),
        body=[(-2.15, .6, 1.08, .75), (-1.98, .5, 1.3, .98), (-1.1, .46, 1.4, 1.06), (1.0, .46, 1.42, 1.06),
              (1.95, .5, 1.4, 1.02), (2.15, .65, 1.3, .84)],
        cabin=[(-0.9, 1.3, 1.45, .9), (-0.45, 1.3, 2.18, .9), (0.3, 1.3, 2.28, .92), (1.6, 1.3, 2.24, .92),
               (2.0, 1.3, 1.7, .86)]),
    'sport': dict(
        color=0x7c3aed, wheel=(1.02, -1.4, 1.35, 0.47),
        body=[(-2.3, .36, .56, .6), (-2.05, .27, .72, .95), (-1.35, .26, .92, 1.08), (-0.5, .26, .9, 1.0),
              (0.7, .26, 1.02, 1.05), (1.4, .28, 1.12, 1.12), (2.0, .36, 1.04, .98), (2.18, .5, .92, .74)],
        cabin=[(-0.65, .82, .94, .7), (0.05, .82, 1.4, .72), (0.55, .82, 1.48, .72), (1.1, .82, 1.34, .7),
               (1.75, .82, 1.08, .62)]),
    'super': dict(
        color=0xf97316, wheel=(1.08, -1.45, 1.4, 0.48),
        body=[(-2.4, .28, .4, .55), (-2.1, .2, .56, 1.0), (-1.45, .2, .86, 1.16), (-0.8, .2, .7, .98),
              (0.3, .2, .82, .96), (1.2, .22, 1.08, 1.18), (1.95, .3, 1.04, 1.1), (2.2, .45, .94, .84)],
        cabin=[(-1.0, .64, .76, .64), (-0.25, .66, 1.2, .7), (0.35, .7, 1.3, .68), (1.0, .75, 1.14, .56),
               (1.9, .8, 1.0, .46)]),
}
CARS['police'] = dict(CARS['sedan'], color=0xf1f5f9)
CARS['taxi'] = dict(CARS['sedan'], color=0xfacc15)
CARS['van'] = dict(
    color=0x22c55e, wheel=(0.98, -1.35, 1.35, 0.47),
    body=[(-2.15, .45, .9, .75), (-1.95, .34, 1.15, .98), (-1.0, .32, 1.25, 1.04), (1.9, .32, 1.28, 1.04),
          (2.15, .5, 1.2, .86)],
    cabin=[(-1.5, 1.12, 1.3, .9), (-0.85, 1.12, 2.15, .94), (0.2, 1.12, 2.35, .97), (1.85, 1.12, 2.32, .97),
           (2.08, 1.12, 1.6, .9)])


CARS['pickup'] = dict(
    color=0xb91c1c, wheel=(1.04, -1.45, 1.5, 0.56),
    body=[(-2.3, .6, 1.1, .76), (-2.12, .5, 1.34, .98), (-1.2, .46, 1.42, 1.06), (0.7, .46, 1.3, 1.05),
          (2.3, .52, 1.28, 1.02), (2.42, .65, 1.2, .86)],
    cabin=[(-1.1, 1.3, 1.44, .9), (-0.65, 1.3, 2.2, .92), (0.2, 1.3, 2.3, .93), (0.55, 1.3, 2.2, .92), (0.66, 1.3, 1.45, .9)])
CARS['limo'] = dict(
    color=0x0f172a, wheel=(0.98, -2.45, 2.45, 0.47),
    body=[(-3.3, .42, .74, .64), (-3.1, .34, .94, .92), (-2.2, .3, 1.06, 1.02), (0, .3, 1.12, 1.03),
          (2.4, .3, 1.14, 1.02), (3.05, .36, 1.12, .96), (3.3, .48, 1.0, .76)],
    cabin=[(-1.9, 1.0, 1.12, .8), (-1.3, 1.0, 1.68, .82), (0, 1.0, 1.74, .84), (1.8, 1.0, 1.72, .84), (2.55, 1.0, 1.15, .78)])
CARS['classic'] = dict(
    color=0x38bdf8, wheel=(0.94, -1.25, 1.2, 0.46),
    body=[(-1.95, .42, .68, .45), (-1.7, .34, .94, .72), (-1.05, .32, 1.16, .92), (-0.2, .32, 1.02, .9),
          (1.0, .32, 1.14, .96), (1.6, .36, 1.02, .88), (1.95, .5, .82, .6)],
    cabin=[(-0.75, .95, 1.1, .66), (-0.3, .95, 1.74, .72), (0.35, .95, 1.96, .74), (1.0, .95, 1.76, .7), (1.45, .95, 1.1, .6)])


def car(kind):
    reset()
    c = CARS[kind]
    paint = coat(mat('Paint', c['color'], 0.22, 0.55))
    glass = coat(mat('Glass', 0x0b1b33, 0.04, 0.85))
    chrome = mat('Chrome', 0xe2e8f0, 0.12, 1.0)
    trim = mat('Trim', 0x15161c, 0.55, 0.2)
    lamp = mat('Lamp', 0xfff3b0, 0.15, 0, 5.0)
    tail = mat('Tail', 0xff1f2f, 0.25, 0, 3.5)
    body, cabin = c['body'], c['cabin']
    track, front, rear, radius = c['wheel']
    p = [loft(body, paint), loft(cabin, glass)]
    # A painted roof skin over the glass, and pillars.
    roof = [s for s in cabin if s[2] > max(t[2] for t in cabin) - 0.14]
    p.append(loft([(y, hi - 0.13, hi + 0.015, hw * 0.93) for y, lo, hi, hw in roof], paint, 1))
    mid = cabin[len(cabin) // 2]
    for sx in (-1, 1):
        p.append(cube((0.05, 0.12, mid[2] - mid[1]), (sx * mid[3] * 0.985, mid[0], (mid[1] + mid[2]) / 2), trim))
        p.append(ball((0.14, 0.1, 0.08), (sx * (cabin[0][3] + 0.2), cabin[0][0] + 0.35, cabin[0][1] + 0.16), paint, seg=12))
        for y in (front, rear):  # wheel arches
            for k in range(9):
                a = -math.pi / 2 + k * math.pi / 8
                b = a + math.pi / 8
                p.append(rod((sx * track, y + (radius + 0.07) * math.sin(a), radius + (radius + 0.07) * math.cos(a)),
                             (sx * track, y + (radius + 0.07) * math.sin(b), radius + (radius + 0.07) * math.cos(b)),
                             0.06, trim, seg=8))
    nose, stern = body[0], body[-1]
    for sx in (-1, 1):
        p += [ball((0.2, 0.09, 0.08), (sx * nose[3] * 0.82, nose[0] + 0.07, nose[2] - 0.08), lamp, seg=14),
              cube((0.4, 0.07, 0.1), (sx * stern[3] * 0.66, stern[0] + 0.02, stern[2] - 0.14), tail, bevel=0.03),
              rod((sx * 0.5, stern[0] - 0.1, stern[1] + 0.06), (sx * 0.5, stern[0] + 0.1, stern[1] + 0.06), 0.09, chrome),
              cube((0.07, (rear - front) - 2 * radius - 0.1, 0.16), (sx * (track - 0.03), (front + rear) / 2, body[2][1] + 0.08), trim, bevel=0.03)]
    p += [cube((nose[3] * 1.3, 0.1, 0.2), (0, nose[0] + 0.02, nose[1] + 0.1), trim, bevel=0.04),
          cube((nose[3] * 0.9, 0.04, 0.035), (0, nose[0] - 0.04, nose[1] + 0.1), chrome)]
    if kind in ('sport', 'super'):
        y, z = stern[0] - 0.22, stern[2] + (0.34 if kind == 'super' else 0.2)
        p.append(cube((1.9, 0.34, 0.06), (0, y, z), paint if kind == 'sport' else trim, bevel=0.025))
        for sx in (-0.6, 0.6):
            p.append(cube((0.07, 0.16, z - stern[2] + 0.1), (sx, y, (z + stern[2] - 0.1) / 2), trim))
    top = max(s[2] for s in cabin)
    if kind == 'suv':
        for sx in (-0.7, 0.7):
            p.append(rod((sx, -0.2, top + 0.1), (sx, 1.55, top + 0.1), 0.045, chrome))
    if kind == 'police':
        blue = mat('Stripe', 0x1d4ed8, 0.3, 0.3)
        for sx in (-1, 1):
            p.append(cube((0.05, 2.3, 0.2), (sx * 1.035, 0.1, 0.78), blue, bevel=0.02))
        p.append(cube((1.3, 0.34, 0.08), (0, 0.35, top + 0.04), trim, bevel=0.02))
    if kind == 'taxi':
        p.append(cube((0.6, 0.3, 0.24), (0, 0.35, top + 0.13), mat('Sign', 0xfff7ae, 0.3, 0, 2.0), bevel=0.06))
    join(p, 'body')
    wheels(track, front, rear, radius, chrome)
    if kind == 'police':
        for name, x, col in (('light_red', -0.36, 0xff1f1f), ('light_blue', 0.36, 0x1f5bff)):
            join([cube((0.55, 0.3, 0.2), (x, 0.35, top + 0.16), mat(name, col, 0.2, 0, 6.0), bevel=0.08)], name,
                 (x, 0.35, top + 0.16))
    export('car_' + kind)


def bus():
    reset()
    paint = coat(mat('Paint', 0xef4444, 0.3, 0.35))
    white = coat(mat('White', 0xf8fafc, 0.3, 0.2))
    glass = coat(mat('Glass', 0x0b1b33, 0.04, 0.85))
    chrome = mat('Chrome', 0xe2e8f0, 0.15, 1.0)
    trim = mat('Trim', 0x15161c, 0.6)
    p = [cube((2.7, 9.6, 1.5), (0, 0, 1.35), paint, bevel=0.3),
         cube((2.66, 9.5, 1.3), (0, 0, 2.6), glass, bevel=0.22),
         cube((2.74, 9.6, 0.42), (0, 0, 3.4), white, bevel=0.18),
         cube((1.8, 3.0, 0.3), (0, 1.5, 3.72), white, bevel=0.12),
         cube((1.7, 0.1, 0.34), (0, -4.81, 3.34), mat('Sign', 0xffd166, 0.3, 0, 3.0), bevel=0.04),
         cube((2.5, 0.16, 0.22), (0, -4.85, 0.75), chrome, bevel=0.07),
         cube((2.5, 0.16, 0.22), (0, 4.85, 0.75), chrome, bevel=0.07)]
    for y in (-4.7, -2.9, -1.1, 0.7, 2.5, 4.7):
        for sx in (-1.34, 1.34):
            p.append(cube((0.07, 0.16, 1.2), (sx, y, 2.6), paint))
    for y in (-3.7, 0.0):  # doors, on the side facing the pavement
        p += [cube((0.06, 1.2, 2.3), (-1.36, y, 1.75), trim, bevel=0.03),
              cube((0.04, 0.48, 1.8), (-1.4, y - 0.29, 1.85), glass),
              cube((0.04, 0.48, 1.8), (-1.4, y + 0.29, 1.85), glass)]
    for sx in (-0.9, 0.9):
        p += [ball((0.2, 0.07, 0.12), (sx, -4.82, 1.1), mat('Lamp', 0xfff3b0, 0.15, 0, 5.0)),
              cube((0.3, 0.06, 0.3), (sx, 4.82, 1.3), mat('Tail', 0xff1f2f, 0.25, 0, 3.5), bevel=0.04)]
    join(p, 'body')
    wheels(1.26, -3.0, 3.0, 0.62, chrome)
    export('bus')


def shelter():
    reset()
    iron = mat('iron', 0x334155, 0.35, 0.8)
    glass = mat('shelterGlass', 0x7dd3fc, 0.05, 0.3)
    wood = mat('wood', 0xb7793f, 0.7)
    p = [cube((4.2, 1.7, 0.16), (0, 0.35, 2.85), mat('shelterRoof', 0x14b8a6, 0.3, 0.3), bevel=0.07),
         cube((3.8, 0.06, 1.7), (0, 1.0, 1.65), glass),
         cube((3.0, 0.45, 0.1), (0, 0.65, 0.6), wood, bevel=0.03)]
    for x in (-1.9, 1.9):
        p += [rod((x, 1.0, 0), (x, 1.0, 2.8), 0.07, iron), rod((x, -0.3, 0), (x, -0.3, 2.8), 0.07, iron)]
    for x in (-1.2, 1.2):
        p.append(cube((0.1, 0.4, 0.6), (x, 0.65, 0.3), iron))
    yellow = mat('stopSign', 0xfbbf24, 0.3, 0, 1.5)
    p += [rod((2.6, -0.2, 0), (2.6, -0.2, 3.1), 0.06, iron), rod((2.6, -0.26, 3.35), (2.6, -0.14, 3.35), 0.48, yellow, seg=28),
          cube((0.46, 0.03, 0.3), (2.6, -0.27, 3.38), iron, bevel=0.06),
          ball((0.07, 0.03, 0.07), (2.47, -0.27, 3.19), iron, seg=8), ball((0.07, 0.03, 0.07), (2.73, -0.27, 3.19), iron, seg=8)]
    join(p, 'shelter')
    export('busstop')


def dog():
    reset()
    fur, dark = mat('fur', 0xc8893f, 0.9), mat('furDark', 0x5b371c, 0.9)
    p = [ball((0.32, 0.55, 0.3), (0, 0.1, 0.55), fur), ball((0.28, 0.27, 0.27), (0, -0.45, 0.92), fur),
         ball((0.15, 0.2, 0.12), (0, -0.7, 0.85), fur), ball((0.06, 0.05, 0.05), (0, -0.89, 0.89), dark),
         rod((0, 0.6, 0.65), (0, 0.95, 1.05), 0.08, dark, r2=0.03),
         ring(0.2, 0.04, (0, -0.34, 0.72), mat('collar', 0xef4444, 0.4), 'Y')]
    for x in (-0.18, 0.18):
        p += [ball((0.09, 0.07, 0.2), (x * 1.35, -0.4, 1.02), dark), ball((0.045, 0.03, 0.05), (x * 0.65, -0.69, 0.99), dark)]
        for y in (-0.22, 0.42):
            p.append(rod((x, y, 0.5), (x, y, 0.06), 0.085, fur, r2=0.07))
    join(p, 'dog')
    export('dog')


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


def block(i, floors, wall):
    """The shared start of the newer buildings: helpers to put things on each of the four faces."""
    random.seed(i)
    mats = dict(body=mat('wall%d' % i, wall, 0.8), dark=mat('winDark', 0x27405e, 0.08, 0.5),
                lit=mat('winLit', 0xffd27a, 0.3, 0, 2.2), white=mat('paleTrim', 0xf8fafc, 0.6),
                metal=mat('roofMetal', 0x9aa5b1, 0.35, 0.8), green=mat('roofGarden', 0x3fbf6a, 0.9))
    p = []

    def around(size, local, m, bevel=0.0):
        for face in range(4):
            turn = Matrix.Rotation(face * math.pi / 2, 3, 'Z')
            p.append(cube(size, turn @ Vector(local), m, bevel=bevel, rot=(0, 0, face * math.pi / 2)))

    return p, mats, around


def extra_buildings():
    w = 21.0
    # A glass tower that steps in near the top.
    p, m, around = block(5, 9, 0x2b6f8f)
    band = mat('glassBand', 0x9fe3f5, 0.05, 0.7)
    for half, lo, hi in ((10.5, 0, 22), (8.5, 22, 29), (6.0, 29, 34)):
        p.append(cube((half * 2, half * 2, hi - lo), (0, 0, (lo + hi) / 2), m['body'], bevel=0.25))
        z = lo + 4.5
        while z < hi - 0.6:
            around((half * 2 - 1.2, 0.12, 1.5), (0, -half - 0.02, z), band if random.random() < 0.75 else m['lit'])
            z += 2.8
        around((half * 2 + 0.5, 0.5, 0.45), (0, -half, hi), m['white'], 0.08)
    around((7.0, 0.3, 3.2), (0, -10.5, 1.7), m['lit'], 0.1)
    p += [rod((0, 0, 34), (0, 0, 40), 0.22, m['metal'], r2=0.03), ball((0.4, 0.4, 0.4), (0, 0, 40), mat('beaconRed', 0xff3b3b, 0.3, 0, 5.0))]
    join(p, 'bld5')
    # Brick flats with balconies and plants.
    p, m, around = block(6, 5, 0xb4553d)
    h = 19.0
    p += [cube((w, w, h), (0, 0, h / 2), m['body'], bevel=0.3), cube((w + 0.8, w + 0.8, 0.6), (0, 0, h), m['white'], bevel=0.15),
          cube((w - 3, w - 3, 0.3), (0, 0, h + 0.35), m['green'])]
    for f in range(5):
        z = 5.4 + f * 2.8
        for x in (-6.8, 0, 6.8):
            around((2.6, 0.16, 2.0), (x, -w / 2, z), m['lit'] if random.random() < 0.3 else m['dark'])
            around((4.2, 1.2, 0.18), (x, -w / 2 - 0.55, z - 1.15), m['white'], 0.04)
            around((4.2, 0.1, 0.8), (x, -w / 2 - 1.1, z - 0.7), m['metal'])
            around((0.7, 0.6, 0.55), (x + 1.4, -w / 2 - 0.7, z - 0.8), m['green'], 0.2)
    around((5.0, 0.3, 2.8), (0, -w / 2, 1.5), m['dark'], 0.1)
    around((7.0, 1.8, 0.2), (0, -w / 2 - 0.8, 3.2), mat('awnDoor', 0x1f2937, 0.6), 0.05)
    join(p, 'bld6')
    # A shopping centre: low, wide, a glass front and a glowing sign.
    p, m, around = block(7, 2, 0xf1e6d2)
    p += [cube((w, w, 9.0), (0, 0, 4.5), m['body'], bevel=0.7), cube((w - 5, w - 5, 2.5), (0, 0, 10.2), mat('mallTop', 0x14b8a6, 0.5), bevel=0.5),
          ball((4.5, 4.5, 2.6), (0, 0, 11.4), mat('dome', 0x7dd3fc, 0.05, 0.6), seg=28)]
    around((17.0, 0.2, 3.6), (0, -w / 2, 2.0), m['lit'], 0.08)
    for k in range(9):
        around((0.2, 0.35, 3.8), (-8.4 + k * 2.1, -w / 2, 2.0), m['metal'])
    around((12.0, 0.4, 1.9), (0, -w / 2 - 0.1, 6.6), mat('sign', 0xec4899, 0.3, 0, 2.5), 0.3)
    around((10.0, 0.2, 0.35), (0, -w / 2 - 0.35, 6.6), m['white'], 0.1)
    around((19.0, 1.5, 0.3), (0, -w / 2 - 0.6, 4.4), mat('mallAwn', 0x0f766e, 0.6), 0.08)
    join(p, 'bld7')
    # Old stone house with a tiled roof, arched windows and a chimney.
    p, m, around = block(8, 3, 0xe8cf9f)
    tile = mat('roofTile', 0xb0432f, 0.8)
    h = 11.0
    p += [cube((w, w, h), (0, 0, h / 2), m['body'], bevel=0.25),
          rod((0, 0, h), (0, 0, h + 7.5), 14.6, tile, r2=1.2, seg=4), cube((2.0, 2.0, 4.0), (5, 5, h + 4), tile, bevel=0.15),
          ball((0.7, 0.7, 0.7), (0, 0, h + 7.8), mat('gold', 0xf2c14e, 0.2, 0.9))]
    for f in range(2):
        z = 5.3 + f * 3.4
        for k in range(5):
            x = -8 + k * 4
            around((1.8, 0.16, 1.9), (x, -w / 2, z), m['lit'] if random.random() < 0.3 else m['dark'], 0.6)
            around((0.45, 0.2, 2.0), (x - 1.25, -w / 2 - 0.05, z), mat('shutter', 0x2f6f5f, 0.7), 0.05)
            around((0.45, 0.2, 2.0), (x + 1.25, -w / 2 - 0.05, z), mat('shutter', 0x2f6f5f, 0.7), 0.05)
    for x in (-6.5, 0, 6.5):
        around((3.6, 0.2, 2.9), (x, -w / 2, 1.55), m['dark'], 1.0)
    around((w + 0.5, 0.5, 0.4), (0, -w / 2, 3.5), m['white'], 0.1)
    join(p, 'bld8')
    # Art deco: tall fins and a stepped crown.
    p, m, around = block(9, 6, 0x5b4b8a)
    gold = mat('gold', 0xf2c14e, 0.2, 0.9)
    h = 22.0
    p += [cube((w, w, h), (0, 0, h / 2), m['body'], bevel=0.2), cube((15, 15, 3.0), (0, 0, h + 1.5), m['body'], bevel=0.3),
          cube((9, 9, 3.0), (0, 0, h + 4.4), m['body'], bevel=0.3), rod((0, 0, h + 5.9), (0, 0, h + 10), 2.2, gold, r2=0.05, seg=8)]
    for k in range(6):
        x = -9.6 + k * 3.84
        around((0.55, 0.8, h - 3.4), (x, -w / 2 - 0.1, h / 2 + 1.9), gold, 0.1)
    for f in range(6):
        for k in range(5):
            around((2.0, 0.14, 1.9), (-7.7 + k * 3.84, -w / 2, 5.2 + f * 2.8), m['lit'] if random.random() < 0.3 else m['dark'])
    for x in (-6.0, 0, 6.0):
        around((4.0, 0.2, 2.8), (x, -w / 2, 1.5), m['lit'] if x == 0 else m['dark'], 0.3)
    around((w + 0.6, 0.6, 0.5), (0, -w / 2, 3.4), gold, 0.1)
    join(p, 'bld9')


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
    stone, water = mat('stone', 0xd6d3d1, 0.8), mat('water', 0x38bdf8, 0.05, 0.4, 0.6)
    join([rod((0, 0, 0), (0, 0, 0.7), 3.2, stone, seg=32), rod((0, 0, 0.6), (0, 0, 0.74), 2.9, water, seg=32),
          rod((0, 0, 0.7), (0, 0, 2.0), 0.4, stone), rod((0, 0, 1.9), (0, 0, 2.15), 1.3, stone, seg=28),
          rod((0, 0, 2.1), (0, 0, 3.2), 0.16, water, r2=0.03), ball((0.3, 0.3, 0.3), (0, 0, 3.2), water)], 'fountain')


def interiors():
    """Furniture for the rooms. Each piece stands on the floor at the origin, facing +Y."""
    reset()
    wood, dark = mat('wood', 0xb7793f, 0.6), mat('darkWood', 0x6b4226, 0.6)
    iron, white = mat('iron', 0x334155, 0.35, 0.8), mat('white', 0xf8fafc, 0.4)
    screen = mat('screen', 0x38bdf8, 0.2, 0, 2.5)
    red, green, blue = mat('red', 0xef4444, 0.6), mat('green', 0x22a45d, 0.8), mat('fabric', 0x6366f1, 0.9)
    pot, steel = mat('pot', 0xc2410c, 0.7), mat('steel', 0xcbd5e1, 0.2, 0.9)

    def legs(w, d, h):
        return [rod((x, y, 0), (x, y, h), 0.06, iron) for x in (-w, w) for y in (-d, d)]

    join([cube((2.6, 1.4, 0.12), (0, 0, 1.0), wood, bevel=0.04), *legs(1.15, 0.55, 1.0),
          cube((1.1, 0.08, 0.7), (0, -0.3, 1.55), iron, bevel=0.03), cube((0.98, 0.02, 0.58), (0, -0.25, 1.55), screen),
          rod((0, -0.3, 1.0), (0, -0.3, 1.25), 0.06, iron), cube((0.8, 0.3, 0.05), (0, 0.2, 1.08), iron),
          cube((0.8, 0.75, 0.14), (0, 1.0, 0.6), blue, bevel=0.06), cube((0.8, 0.14, 0.9), (0, 1.35, 1.1), blue, bevel=0.06),
          rod((0, 1.0, 0), (0, 1.0, 0.55), 0.08, iron), ball((0.13, 0.13, 0.15), (0.9, 0.1, 1.2), red, seg=10)], 'desk')
    join([cube((4.4, 1.4, 1.2), (0, 0, 0.6), dark, bevel=0.1), cube((4.7, 1.7, 0.12), (0, 0, 1.25), white, bevel=0.04),
          cube((3.6, 0.06, 0.18), (0, 0.72, 0.8), screen), cube((0.8, 0.08, 0.55), (-1.2, -0.2, 1.65), iron, bevel=0.03)], 'reception')
    join([cube((6.0, 1.3, 1.15), (0, 0, 0.58), red, bevel=0.1), cube((6.3, 1.6, 0.14), (0, 0, 1.22), white, bevel=0.04),
          cube((1.3, 0.8, 0.6), (-1.8, 0, 1.6), mat('glassBox', 0x7dd3fc, 0.05, 0.5), bevel=0.08),
          cube((0.6, 0.5, 0.35), (1.7, 0, 1.47), iron, bevel=0.06),
          ball((0.45, 0.45, 0.07), (0.4, 0.1, 1.33), mat('pizza', 0xf59e0b, 0.7), seg=16)], 'counter')
    join([cube((2.2, 1.3, 2.2), (0, 0, 1.1), steel, bevel=0.14), cube((1.4, 0.06, 0.9), (0, 0.67, 1.2), mat('fire', 0xff7a18, 0.3, 0, 3.0), bevel=0.02),
          rod((0, -0.1, 2.2), (0, -0.1, 3.6), 0.28, iron)], 'oven')
    books = [cube((3.0, 0.9, 2.8), (0, -0.1, 1.4), dark, bevel=0.05)]
    for row, z in enumerate((0.55, 1.45, 2.35)):
        for k in range(9):
            books.append(cube((0.22, 0.3, 0.55 + (k + row) % 3 * 0.07), (-1.2 + k * 0.3, 0.3, z), (red, green, blue, white)[(k + row) % 4], bevel=0.02))
        books.append(cube((2.85, 0.5, 0.08), (0, 0.25, z - 0.38), wood))
    join(books, 'shelf')
    join([rod((0, 0, 0), (0, 0, 0.7), 0.35, pot, r2=0.48), ball((0.55, 0.55, 0.65), (0, 0, 1.25), green, seg=10),
          ball((0.38, 0.38, 0.45), (0.25, 0.1, 1.8), green, seg=10)], 'plant')
    join([cube((0.8, 0.8, 1.2), (0, 0, 0.6), white, bevel=0.1), rod((0, 0, 1.2), (0, 0, 2.0), 0.3, mat('water', 0x38bdf8, 0.05, 0.4, 0.6))], 'cooler')
    table = [rod((0, 0, 0.98), (0, 0, 1.08), 1.0, white, seg=28), rod((0, 0, 0), (0, 0, 1.0), 0.1, iron),
             rod((0, 0, 0), (0, 0, 0.08), 0.6, iron), ball((0.12, 0.12, 0.2), (0, 0, 1.25), red, seg=10)]
    for x in (-1.25, 1.25):
        table += [cube((0.6, 0.6, 0.1), (x, 0, 0.6), wood, bevel=0.03), cube((0.1, 0.6, 0.7), (x * 1.22, 0, 1.0), wood, bevel=0.03),
                  rod((x, 0, 0), (x, 0, 0.6), 0.07, iron)]
    join(table, 'table')
    join([cube((4.0, 1.5, 0.6), (0, 0, 0.5), blue, bevel=0.22), cube((4.0, 0.45, 1.0), (0, -0.62, 1.1), blue, bevel=0.2),
          *[cube((0.45, 1.5, 0.8), (x, 0, 0.75), blue, bevel=0.2) for x in (-2.0, 2.0)],
          cube((0.9, 0.3, 0.6), (-1.0, -0.3, 1.1), mat('pillow', 0xfacc15, 0.8), bevel=0.14)], 'sofa')
    join([cube((3.0, 0.8, 0.7), (0, 0, 0.35), dark, bevel=0.08), cube((2.8, 0.14, 1.6), (0, 0, 1.6), iron, bevel=0.04),
          cube((2.62, 0.02, 1.42), (0, 0.09, 1.6), screen)], 'tv')
    join([cube((3.8, 4.2, 0.6), (0, 0, 0.35), dark, bevel=0.1), cube((3.6, 3.9, 0.4), (0, 0, 0.8), white, bevel=0.18),
          cube((3.66, 2.6, 0.16), (0, 0.6, 1.03), red, bevel=0.07), cube((1.4, 0.8, 0.3), (-0.8, -1.4, 1.1), white, bevel=0.14),
          cube((1.4, 0.8, 0.3), (0.8, -1.4, 1.1), white, bevel=0.14), cube((3.8, 0.2, 1.7), (0, -2.1, 0.85), dark, bevel=0.08)], 'bed')
    # The doorway seen from the street; it faces -Y, which is forward in the game.
    frame = mat('doorFrame', 0xfacc15, 0.3, 0.4, 1.2)
    join([cube((2.2, 0.25, 3.1), (0, 0, 1.55), mat('doorGlass', 0x0f2a4a, 0.05, 0.6), bevel=0.04),
          *[cube((0.22, 0.45, 3.3), (x, 0, 1.65), frame, bevel=0.05) for x in (-1.2, 1.2)],
          cube((2.65, 0.45, 0.25), (0, 0, 3.3), frame, bevel=0.06), cube((0.08, 0.3, 3.1), (0, -0.02, 1.55), frame),
          *[rod((x, -0.22, 1.2), (x, -0.22, 1.8), 0.05, steel) for x in (-0.22, 0.22)],
          cube((2.6, 1.1, 0.14), (0, -0.6, 0.07), mat('mat', 0xdc2626, 0.9), bevel=0.04)], 'door')
    export_name = 'interior'
    rack = [cube((0.12, 4.6, 2.2), (0, 0, 1.1), iron, bevel=0.03)]
    for z in (0.35, 1.05, 1.75):
        rack.append(cube((2.2, 4.6, 0.08), (0, 0, z), white, bevel=0.02))
        for side in (-0.65, 0.65):
            for k in range(8):
                c = (red, green, blue, wood, pot, screen)[(k + int(z * 3) + int(side > 0)) % 6]
                if k % 3 == 2:
                    rack.append(rod((side, -1.9 + k * 0.55, z + 0.05), (side, -1.9 + k * 0.55, z + 0.5), 0.17, c, seg=12))
                else:
                    rack.append(cube((0.55, 0.42, 0.32 + (k % 2) * 0.16), (side, -1.9 + k * 0.55, z + 0.24 + (k % 2) * 0.08), c, bevel=0.04))
    join(rack, 'rack')
    export(export_name)


def build():
    os.makedirs(OUT, exist_ok=True)
    reset()
    character(['ride', 'wheelie', 'superman', 'flail', 'victory', 'walk', 'idle', 'hands'],
              shirt=0xff7a18, pants=0x26304a, skin=0xf2b48c, hat=0x12b5cb, hat_kind='helmet')
    export('courier', True)
    reset()
    character(['point', 'walk', 'wave', 'idle'], shirt=0x1d4ed8, pants=0x111c3a, skin=0xd99b72, hat=0x14213d, hat_kind='police')
    export('cop', True)
    for name, look in (('person', dict(skin=0xc98a5e, hair=0x3b2314, style='short', pants=0x2563eb)),
                       ('person_long', dict(skin=0xf2c29b, hair=0x8a3b12, style='long', pants=0x7c2d5e, extra='glasses')),
                       ('person_bun', dict(skin=0x8d5a3b, hair=0x17110d, style='bun', pants=0x334155)),
                       ('person_beard', dict(skin=0xe8b08a, hair=0x6b6b6b, style='bald', pants=0x3f3f46, extra='tie'))):
        reset()
        character(['walk', 'wave', 'cheer', 'idle'], shirt=0xa855f7, hat=0x10b981, hat_kind='hair', **look)
        export(name, True)
    reset()
    bike()
    export('bike')
    for kind in CARS:
        car(kind)
    for kind in ('cruiser', 'super', 'touring', 'chopper', 'adventure', 'cafe'):
        heavy_bike(kind)
    bus()
    shelter()
    dog()
    reset()
    for i, look in enumerate(((0xf4a261, 0x8d4a2b, 5), (0x5fb8c4, 0xf1faee, 3), (0xe76f8a, 0x5c2a4a, 4),
                              (0x8b7fe0, 0xf5e6ff, 6), (0xf2d06b, 0x9a5b13, 3))):
        building(i, *look)
    extra_buildings()
    props()
    hub()
    export('city')
    interiors()


if __name__ == '__main__':
    build()
