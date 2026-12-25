"""Building blocks for the video: shapes, text, small robots and animation. Nothing in here knows the story."""
import math
from pathlib import Path

import bpy
from mathutils import Vector

FPS = 24
FACING_CAMERA = (math.radians(90), 0, 0)
FONT = Path(bpy.utils.system_resource('DATAFILES')) / 'fonts' / 'Inter.woff2'

INK, PAPER, GREY = '#1F2933', '#FFFFFF', '#9AA5B1'
BLUE, RED, GREEN = '#2F80ED', '#E5484D', '#2FA66A'
ORANGE, PURPLE, YELLOW, TEAL = '#F2994A', '#8E6CEF', '#F2C14E', '#26A6A6'

_materials = {}


def _linear(color):
    channels = [int(color[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in channels] + [1]


def material(color, glow=False, alpha=1.0):
    """glow: shown in exactly this color, whatever the light."""
    key = (color, glow, alpha)
    if key in _materials:
        return _materials[key]
    made = bpy.data.materials.new(f'{color}{" glow" if glow else ""}')
    made.use_nodes = True
    shader = made.node_tree.nodes['Principled BSDF'].inputs
    shader['Base Color'].default_value = _linear('#000000' if glow else color)
    shader['Roughness'].default_value = 1 if glow else 0.45
    shader['Alpha'].default_value = alpha
    if glow:
        shader['Specular IOR Level'].default_value = 0
        shader['Emission Color'].default_value = _linear(color)
        shader['Emission Strength'].default_value = 1
    _materials[key] = made
    return made


def _add(name, data, at, parent):
    thing = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(thing)
    thing.location = at
    thing.parent = parent
    return thing


def group(at=(0, 0, 0), parent=None):
    return _add('group', None, at, parent)


def block(size, at, color, parent=None, round_by=0.06, glow=False, alpha=1.0):
    x, y, z = (s / 2 for s in size)
    corners = [(a, b, c) for a in (-x, x) for b in (-y, y) for c in (-z, z)]
    faces = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    mesh = bpy.data.meshes.new('block')
    mesh.from_pydata(corners, [], faces)
    mesh.materials.append(material(color, glow, alpha))
    made = _add('block', mesh, at, parent)
    if round_by:
        bevel = made.modifiers.new('round', 'BEVEL')
        bevel.width, bevel.segments = min(round_by, min(size) * 0.49), 6
        mesh.shade_smooth()
        made.modifiers.new('normals', 'WEIGHTED_NORMAL')
    return made


def ball(size, at, color, parent=None, glow=False):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=0.5)
    made = bpy.context.object
    made.data.shade_smooth()
    made.data.materials.append(material(color, glow))
    made.location, made.scale, made.parent = at, size, parent
    return made


def text(body, size, at, color=INK, parent=None, align='CENTER', bold=False):
    curve = bpy.data.curves.new('text', 'FONT')
    curve.font = bpy.data.fonts.load(str(FONT), check_existing=True)
    curve.body, curve.size, curve.align_x, curve.align_y = body, size, align, 'CENTER'
    curve.offset = size * 0.004
    curve.materials.append(material(color, glow=True))
    made = _add('text', curve, at, parent)
    made.rotation_euler = FACING_CAMERA
    # Inter has no bold here, and a larger offset fills the letter A. Copies beside it make the lines thicker.
    copies = [_add('text', curve, (side * size * 0.014, 0, 0), made) for side in (-1, 1)] if bold else []
    for part in (made, *copies):
        part.visible_shadow = False
    return made


def card(lines, at, width, color=PAPER, ink=INK, size=0.2, parent=None):
    """A flat card with centered lines, facing the camera."""
    made = group(at, parent)
    line_height = size * 1.45
    block((width, 0.08, line_height * len(lines) + size * 1.1), (0, 0, 0), color, made, 0.04)
    for i, line in enumerate(lines):
        text(line, size, (0, -0.06, line_height * ((len(lines) - 1) / 2 - i)), ink, made, bold=True)
    return made


def robot(name, color, at, parent=None):
    """A small floating robot that looks at the camera, with its name below."""
    made = group(at, parent)
    body = group(parent=made)
    ball((1.0, 0.86, 0.92), (0, 0, 0), color, body)
    block((0.72, 0.2, 0.42), (0, -0.38, 0.04), INK, body, 0.12)
    for side in (-1, 1):
        ball((0.11, 0.05, 0.15), (side * 0.15, -0.49, 0.05), PAPER, body, glow=True)
        ball((0.16, 0.3, 0.34), (side * 0.52, 0, 0), INK, body)
    block((0.05, 0.05, 0.24), (0, 0, 0.55), INK, body, 0.02)
    ball((0.15, 0.15, 0.15), (0, 0, 0.7), color, body)
    if name:
        text(name, 0.21, (0, -0.5, -0.72), INK, made, bold=True)
    floating = body.driver_add('location', 2).driver
    floating.expression = f'sin(frame / 11 + {at[0]}) * 0.05'
    return made


# Animation. All times are in seconds.
def frame(second):
    return round(second * FPS) + 1


def move(thing, second, to, takes=0.8):
    """Moves from wherever the last move ended."""
    thing.keyframe_insert('location', frame=frame(second))
    thing.location = to
    thing.keyframe_insert('location', frame=frame(second + takes))


def show(thing, second=0, until=None):
    """Is there only between these two times."""
    times = [(0, second == 0), (second, True)] + ([(until, False)] if until is not None else [])
    for part in (thing, *thing.children_recursive):
        for at, shown in times:
            part.hide_render = not shown
            part.keyframe_insert('hide_render', frame=frame(at))


def appear(thing, second, until=None):
    """Like show, but pops up."""
    full = thing.scale.copy()
    show(thing, second, until)
    for after, share in ((0, 0.01), (0.25, 1.07), (0.4, 1)):
        thing.scale = full * share
        thing.keyframe_insert('scale', frame=frame(second + after))


def grow(thing, second, takes=1.0):
    """Rises from its origin."""
    show(thing, second)
    for after, share in ((0, 0.01), (takes, 1)):
        thing.scale.z = share
        thing.keyframe_insert('scale', frame=frame(second + after))


class Camera:
    """Looks at a point. Things that are fixed to it stay in place on the screen."""

    def __init__(self, at, looking_at):
        self.target = group(looking_at)
        self.camera = _add('camera', bpy.data.cameras.new('camera'), at, None)
        self.camera.data.lens = 50
        follow = self.camera.constraints.new('TRACK_TO')
        follow.target, follow.track_axis, follow.up_axis = self.target, 'TRACK_NEGATIVE_Z', 'UP_Y'
        bpy.context.scene.camera = self.camera

    def go(self, second, at, looking_at, takes=1.2):
        move(self.camera, second, at, takes)
        move(self.target, second, looking_at, takes)

    def cut(self, second, at, looking_at):
        self.go(second - 1 / FPS, at, looking_at, takes=1 / FPS)

    def fix(self, thing, x, y, distance=5):
        """x and y: from -1 to 1, the edges of the picture."""
        thing.parent = self.camera
        half = distance * 18 / self.camera.data.lens
        thing.location = Vector((x * half, y * half * 9 / 16, -distance))
        thing.rotation_euler = (0, 0, 0)
        for part in (thing, *thing.children_recursive):
            part.visible_shadow = part.visible_diffuse = part.visible_glossy = False
        return thing


def set_stage(floor, wall):
    """An empty bright room with soft light."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    world = scene.world = bpy.data.worlds.new('world')
    world.use_nodes = True
    nodes, link = world.node_tree.nodes, world.node_tree.links.new
    # The camera sees the color of the wall, which should be that of the floor in this light. The light from there is white.
    light, seen = nodes['Background'], nodes.new('ShaderNodeBackground')
    light.inputs['Color'].default_value, light.inputs['Strength'].default_value = _linear('#FFFFFF'), 0.55
    seen.inputs['Color'].default_value = _linear(wall)
    mix, path = nodes.new('ShaderNodeMixShader'), nodes.new('ShaderNodeLightPath')
    link(path.outputs['Is Camera Ray'], mix.inputs['Fac'])
    link(light.outputs[0], mix.inputs[1])
    link(seen.outputs[0], mix.inputs[2])
    link(mix.outputs[0], nodes['World Output'].inputs['Surface'])
    block((300, 300, 0.1), (0, 0, -0.05), floor, round_by=0)
    for direction, strength, softness in (((48, 0, -28), 1.95, 25), ((60, 0, 45), 0.5, 60)):
        sun = _add('sun', bpy.data.lights.new('sun', 'SUN'), (0, 0, 20), None)
        sun.data.energy, sun.data.angle = strength, math.radians(softness)
        sun.rotation_euler = [math.radians(d) for d in direction]
    scene.view_settings.view_transform = 'Standard'
    scene.render.fps = FPS
    return scene
