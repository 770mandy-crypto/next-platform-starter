"""Builds the game's hero models in Blender and bakes soft contact shading into
their vertex colours. Writes public/ride/models.glb.

    uv venv /tmp/bl -p 3.13 && uv pip install -p /tmp/bl/bin/python bpy
    /tmp/bl/bin/python scripts/blender/assets.py
"""
import math
import random
from pathlib import Path

import bpy  # first: it brings bmesh and mathutils with it
import bmesh
from mathutils import Matrix, Vector, noise
from mathutils.bvhtree import BVHTree

OUT = Path(__file__).resolve().parents[2] / 'public' / 'ride' / 'models.glb'


def linear(hex_colour):
    def channel(i):
        c = int(hex_colour[i:i + 2], 16) / 255
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (channel(1), channel(3), channel(5))


class Model:
    """Collects faceted, coloured solids. Blender is Z up and the car's nose is +Y."""

    def __init__(self, seed=1):
        self.bm = bmesh.new()
        self.paint = self.bm.loops.layers.float_color.new('Col')
        self.random = random.Random(seed)

    def _colour(self, faces, hex_colour, shade):
        r, g, b = linear(hex_colour)
        for face in faces:
            k = 1 + (self.random.random() - 0.5) * 2 * shade
            for loop in face.loops:
                loop[self.paint] = (r * k, g * k, b * k, 1)

    def add(self, part, hex_colour, shade=0.04, bevel=0.0, matrix=None):
        """Takes a throwaway bmesh, rounds its edges and merges it in."""
        if bevel:
            bmesh.ops.bevel(part, geom=list(part.edges), offset=bevel, segments=1, affect='EDGES', clamp_overlap=True)
        if matrix:
            part.transform(matrix)
        bmesh.ops.triangulate(part, faces=list(part.faces))
        mesh = bpy.data.meshes.new('part')
        part.to_mesh(mesh)
        part.free()
        before = len(self.bm.faces)
        self.bm.from_mesh(mesh)
        bpy.data.meshes.remove(mesh)
        self.bm.faces.ensure_lookup_table()
        self._colour([self.bm.faces[i] for i in range(before, len(self.bm.faces))], hex_colour, shade)

    def box(self, centre, size, hex_colour, bevel=0.0, shade=0.04):
        part = bmesh.new()
        bmesh.ops.create_cube(part, size=1)
        bmesh.ops.scale(part, vec=size, verts=part.verts)
        bmesh.ops.translate(part, vec=centre, verts=part.verts)
        self.add(part, hex_colour, shade, bevel)

    def prism(self, outline, width, hex_colour, top_width=None, bevel=0.0, shade=0.05):
        """A side outline [(y, z)] extruded across x, narrowing toward its top."""
        low = min(z for _, z in outline)
        high = max(z for _, z in outline)
        top_width = width if top_width is None else top_width
        part = bmesh.new()
        sides = []
        for s in (-1, 1):
            ring = []
            for y, z in outline:
                t = (z - low) / (high - low or 1)
                ring.append(part.verts.new((s * (width + (top_width - width) * t) / 2, y, z)))
            sides.append(ring)
        part.faces.new(sides[0])
        part.faces.new(list(reversed(sides[1])))
        n = len(outline)
        for i in range(n):
            part.faces.new((sides[0][i], sides[1][i], sides[1][(i + 1) % n], sides[0][(i + 1) % n]))
        bmesh.ops.recalc_face_normals(part, faces=part.faces)
        self.add(part, hex_colour, shade, bevel)

    def tube(self, start, end, r0, r1, hex_colour, sides=7, shade=0.08, rough=0.0):
        start, end = Vector(start), Vector(end)
        d = end - start
        part = bmesh.new()
        bmesh.ops.create_cone(part, cap_ends=True, segments=sides, radius1=r0, radius2=r1, depth=d.length)
        if rough:
            for v in part.verts:
                v.co += Vector([(self.random.random() - 0.5) * rough for _ in range(3)])
        turn = d.to_track_quat('Z', 'Y').to_matrix().to_4x4()
        self.add(part, hex_colour, shade, matrix=Matrix.Translation((start + end) / 2) @ turn)

    def blob(self, centre, radius, hex_colour, squash=1.0, detail=2, rough=0.22, shade=0.1):
        part = bmesh.new()
        bmesh.ops.create_icosphere(part, subdivisions=detail, radius=radius)
        for v in part.verts:
            v.co *= 1 + noise.noise(v.co * (2.3 / radius) + Vector(centre)) * rough
            v.co.z *= squash
        self.add(part, hex_colour, shade, matrix=Matrix.Translation(centre))

    def build(self, name, occlusion=0.65, reach=1.6, ground=True):
        """Darkens every corner by how hemmed in it is, then makes the object."""
        self.bm.normal_update()
        tree = BVHTree.FromBMesh(self.bm)
        rays = random.Random(7)
        dirs = []
        while len(dirs) < 40:
            d = Vector((rays.uniform(-1, 1), rays.uniform(-1, 1), rays.uniform(-1, 1)))
            if 0.05 < d.length <= 1:
                dirs.append(d.normalized())
        for face in self.bm.faces:
            mid = face.calc_center_median()
            for loop in face.loops:
                origin = loop.vert.co.lerp(mid, 0.18) + face.normal * 0.012
                hit = total = 0.0
                for d in dirs:
                    w = d.dot(face.normal)
                    if w <= 0:
                        continue
                    total += w
                    found = tree.ray_cast(origin, d, reach)
                    if found[0] is not None:
                        hit += w * (1 - found[3] / reach * 0.5)
                    elif ground and d.z < 0 and -origin.z / d.z < reach:
                        hit += w * 0.6
                k = 1 - occlusion * (hit / total if total else 0)
                c = loop[self.paint]
                loop[self.paint] = (c[0] * k, c[1] * k, c[2] * k, 1)
        mesh = bpy.data.meshes.new(name)
        self.bm.to_mesh(mesh)
        self.bm.free()
        mesh.color_attributes.active_color_index = 0
        mesh.color_attributes.render_color_index = 0
        mesh.materials.append(material())
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.scene.collection.objects.link(obj)
        return obj


def material():
    mat = bpy.data.materials.get('paint')
    if mat:
        return mat
    mat = bpy.data.materials.new('paint')
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    colour = nodes.new('ShaderNodeVertexColor')
    colour.layer_name = 'Col'
    mat.node_tree.links.new(colour.outputs['Color'], nodes['Principled BSDF'].inputs['Base Color'])
    return mat


# ---------------------------------------------------------------- trees

def tree(name, crown, seed, leaf_size, squash=0.85, tall=1.0, detail=2):
    m = Model(seed)
    r = random.Random(seed)
    bark = ['#8a5327', '#7a4721', '#95602f']
    fork = Vector((0, 0, 2.5))
    m.tube((0, 0, -0.05), (0, 0, 0.35), 0.34, 0.2, bark[1], sides=8, rough=0.04)
    m.tube((0, 0, 0.3), (0.05, -0.02, 1.5), 0.2, 0.17, bark[0], rough=0.05)
    m.tube((0.05, -0.02, 1.45), fork, 0.17, 0.14, bark[2], rough=0.05)
    clumps = []
    for i in range(6):
        a = i / 6 * math.tau + r.uniform(-0.3, 0.3)
        out = r.uniform(0.9, 1.35) if i % 2 else r.uniform(0.6, 1.0)
        tip = Vector((math.cos(a) * out, math.sin(a) * out, (3.5 + r.uniform(-0.35, 0.55)) * tall))
        m.tube(fork - Vector((0, 0, 0.3)), tip, 0.09, 0.025, bark[i % 3], sides=5)
        clumps.append((tip, r.uniform(0.72, 0.95)))
    clumps += [(Vector((0, 0, 4.5 * tall)), 1.05), (Vector((0.35, 0.2, 5.0 * tall)), 0.7)]
    for i, (at, size) in enumerate(clumps):
        m.blob(at, size * leaf_size, crown[i % len(crown)], squash=squash, detail=detail, rough=0.34)
        for _ in range(3):  # small sprigs break up the outline
            d = Vector((r.uniform(-1, 1), r.uniform(-1, 1), r.uniform(-0.5, 1))).normalized()
            m.blob(at + d * size * leaf_size * 0.95, size * leaf_size * 0.3, crown[(i + 1) % len(crown)], detail=1, rough=0.4)
    for k in range(20):  # iron grate
        a = k / 20 * math.tau
        m.tube((math.cos(a) * 0.3, math.sin(a) * 0.3, 0.02), (math.cos(a) * 0.76, math.sin(a) * 0.76, 0.02), 0.014, 0.014, '#45424b', sides=4)
        b = (k + 1) / 20 * math.tau
        for ring in (0.3, 0.55, 0.78):
            m.tube((math.cos(a) * ring, math.sin(a) * ring, 0.02), (math.cos(b) * ring, math.sin(b) * ring, 0.02), 0.022, 0.022, '#45424b', sides=4)
    return m.build(name, occlusion=0.55, reach=1.4)


# ---------------------------------------------------------------- cars

TYRE, HUB, DARK = '#1b1a1f', '#c9ced6', '#24232a'


def wheel(m, x, y, r):
    s = 1 if x > 0 else -1
    m.tube((x - 0.15 * s, y, r), (x + 0.13 * s, y, r), r, r, TYRE, sides=16, shade=0.05)
    m.tube((x + 0.11 * s, y, r), (x + 0.145 * s, y, r), r * 0.66, r * 0.62, HUB, sides=16)
    m.tube((x + 0.14 * s, y, r), (x + 0.16 * s, y, r), r * 0.2, r * 0.14, DARK, sides=8)
    for i in range(5):
        a = i / 5 * math.tau
        m.tube((x + 0.14 * s, y, r), (x + 0.155 * s, y + math.sin(a) * r * 0.55, r + math.cos(a) * r * 0.55), 0.035, 0.025, '#8d94a0', sides=4)


def arch(y, r, z):
    """Points over a wheel arch, running from the back of the car to the front."""
    return [(y + math.cos(a) * r, z + math.sin(a) * r) for a in [math.pi - i * math.pi / 6 for i in range(7)]]


def lights(front_y, back_y, z, half, prefix):
    head, tail = Model(), Model()
    for x in (-half, half):
        head.box((x, front_y, z), (0.4, 0.07, 0.13), '#ffffff', bevel=0.02)
        tail.box((x, back_y, z + 0.06), (0.36, 0.07, 0.15), '#ffffff', bevel=0.02)
    head.build(prefix + '_head', occlusion=0)
    tail.build(prefix + '_tail', occlusion=0)


def driver(m, x, y, z):
    m.blob((x, y, z), 0.2, '#3a4a6b', squash=1.25, rough=0.05)
    m.blob((x, y + 0.02, z + 0.36), 0.14, '#d99a70', detail=2, rough=0.03)
    m.blob((x, y - 0.02, z + 0.44), 0.145, '#2a1d18', squash=0.65, rough=0.08)


def sedan(name, paint, taxi=False):
    body = Model(3)
    # The lower shell, with real wheel arches cut from its side outline.
    shell = [(-2.22, 0.42), *arch(-1.42, 0.5, 0.4), *arch(1.42, 0.5, 0.4), (2.2, 0.42), (2.3, 0.62),
             (2.24, 0.82), (1.95, 0.93), (0.82, 1.05), (-1.45, 1.08), (-2.14, 1.0), (-2.27, 0.78)]
    body.prism(shell, 1.94, paint, top_width=1.8, bevel=0.055)
    body.box((0, 0, 0.45), (1.5, 3.9, 0.3), DARK)
    # Roof and pillars; the glass sits inside them.
    body.prism([(-0.95, 1.6), (0.2, 1.63), (0.06, 1.73), (-0.82, 1.72)], 1.5, paint, top_width=1.36, bevel=0.035)
    for s in (-1, 1):
        body.tube((s * 0.86, 0.9, 1.03), (s * 0.71, 0.18, 1.66), 0.05, 0.045, paint, sides=4)
        body.tube((s * 0.87, -0.35, 1.03), (s * 0.73, -0.35, 1.66), 0.055, 0.05, DARK, sides=4)
        body.tube((s * 0.86, -1.52, 1.05), (s * 0.71, -0.92, 1.66), 0.08, 0.06, paint, sides=4)
        body.box((s * 1.03, 0.78, 1.12), (0.2, 0.24, 0.13), paint, bevel=0.035)
        for y in (0.15, -0.8):  # door handles
            body.box((s * 0.945, y, 0.9), (0.03, 0.16, 0.04), DARK)
        body.box((s * 0.962, 0.02, 0.58), (0.015, 1.9, 0.05), DARK)
        if taxi:
            for i in range(12):
                body.box((s * 0.962, 0.78 - i * 0.14, 0.83 - (i % 2) * 0.09), (0.014, 0.14, 0.09), DARK, shade=0)
    body.box((0, 2.27, 0.66), (1.05, 0.08, 0.22), DARK, bevel=0.02)
    for i in range(3):
        body.box((0, 2.315, 0.6 + i * 0.065), (0.95, 0.02, 0.018), '#6d7280')
    body.box((0, 2.27, 0.46), (1.8, 0.14, 0.14), DARK, bevel=0.04)
    body.box((0, -2.27, 0.5), (1.82, 0.14, 0.18), DARK, bevel=0.04)
    for y in (2.335, -2.345):
        body.box((0, y, 0.47 if y > 0 else 0.72), (0.46, 0.02, 0.12), '#f4f4ee', shade=0)
    body.box((0, 0.55, 0.98), (1.4, 0.5, 0.14), DARK)  # dashboard
    if taxi:
        body.box((0, -0.35, 1.83), (0.66, 0.3, 0.19), '#ffd21f', bevel=0.04)
        body.box((0, -0.35, 1.83), (0.44, 0.32, 0.1), DARK)
    driver(body, -0.4, -0.02, 1.12)
    for x in (-0.86, 0.86):
        for y in (-1.42, 1.42):
            wheel(body, x, y, 0.39)
    body.build(name + '_body')
    glass = Model(5)
    glass.prism([(-1.5, 1.04), (0.9, 1.02), (0.17, 1.65), (-0.92, 1.66)], 1.72, '#4b6a8c', top_width=1.38, shade=0.12)
    glass.build(name + '_glass', occlusion=0)
    lights(2.26, -2.28, 0.82, 0.62, name)


def van(name, paint):
    body = Model(9)
    cab = [(-0.9, 0.5), *arch(1.7, 0.54, 0.44), (2.55, 0.5), (2.64, 0.95), (2.45, 1.2), (1.95, 1.32), (1.3, 2.28), (-0.9, 2.36)]
    cargo = [(-2.6, 0.55), *arch(-1.6, 0.54, 0.44), (-0.9, 0.5), (-0.9, 2.36), (-2.52, 2.36), (-2.62, 2.2)]
    body.prism(cargo, 2.08, paint, top_width=1.96, bevel=0.07)
    body.prism(cab, 2.06, paint, top_width=1.84, bevel=0.07)
    body.box((0, 0, 0.55), (1.6, 4.6, 0.3), DARK)
    body.box((0, 2.64, 0.82), (1.1, 0.06, 0.25), DARK, bevel=0.02)
    body.box((0, 2.6, 0.55), (1.96, 0.16, 0.16), DARK, bevel=0.04)
    body.box((0, -2.62, 0.6), (1.98, 0.14, 0.18), DARK, bevel=0.04)
    for s in (-1, 1):
        body.box((s * 1.14, 1.75, 1.55), (0.14, 0.14, 0.32), DARK, bevel=0.035)
        body.box((s * 1.042, -0.55, 1.4), (0.012, 0.03, 1.5), DARK)
        body.box((s * 1.045, -0.75, 1.3), (0.02, 0.18, 0.05), DARK)
    for x in (-0.93, 0.93):
        for y in (-1.6, 1.7):
            wheel(body, x, y, 0.43)
    body.build(name + '_body')
    glass = Model(11)
    glass.prism([(1.975, 1.36), (1.34, 2.25), (1.29, 2.2), (1.9, 1.34)], 1.8, '#4b6a8c', top_width=1.68, shade=0.12)
    for s in (-1, 1):
        glass.box((s * 0.985, 0.85, 1.78), (0.03, 0.78, 0.6), '#4b6a8c', shade=0.12)
    glass.build(name + '_glass', occlusion=0)
    lights(2.66, -2.66, 0.98, 0.72, name)


bpy.ops.wm.read_factory_settings(use_empty=True)
tree('tree_green', ['#8fd02a', '#a5dc33', '#76bd22', '#b4e23c'], 11, 1.0)
tree('tree_gold', ['#ffcf1f', '#ffc20d', '#ffdc3d', '#f7b30a'], 23, 0.92, tall=1.06)
tree('tree_maple', ['#f4511f', '#ff6d1f', '#e33a17', '#ff8a24'], 37, 0.95, squash=0.75)
tree('tree_amber', ['#ff9a14', '#ffb81f', '#f57a12', '#ffc933'], 51, 1.05)
sedan('taxi', '#ffb80f', taxi=True)
sedan('red', '#e02a26')
sedan('white', '#eef0f2')
sedan('blue', '#2a57a8')
van('van', '#2cc4bd')
bpy.ops.export_scene.gltf(filepath=str(OUT), export_format='GLB', export_vertex_color='ACTIVE', export_normals=False,
                          export_texcoords=False, export_materials='EXPORT', export_yup=True)
print('wrote', OUT, OUT.stat().st_size, 'bytes')
for o in bpy.context.scene.collection.objects:
    print(o.name, len(o.data.polygons))
