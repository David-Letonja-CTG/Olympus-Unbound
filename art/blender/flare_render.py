# Renders one character of OLYMPUS UNBOUND from a Flare source .blend, the way Flare's own render8dirs.py did:
# the file's orthographic isometric camera and sun, one direction row, every animation frame (D15,
# art/blender/README.md).
#
#   blender -b <source.blend> --python flare_render.py -- <character.py> <out dir> [first-last]
#
# <character.py> runs first and turns the source into the character (see flare_lib.py). Then the old Blender
# Internal materials become Principled BSDF materials in linear colour, Cycles renders each frame with a
# transparent background and a shadow catcher, and the frames land in <out dir> as 0000.png, 0001.png, ... with an
# in-between after every source frame (INBETWEEN=0 leaves them out), plus anchors.json: the top of the head per frame.
# Then the same frames again as normals in <out dir>/normals/ (NORMALS=0 leaves them out): every surface emits its
# camera-space normal as colour (x right, y up, z toward the viewer, n * 0.5 + 0.5), for lighting in the game
# (spec: asset-pipeline / normal sheets).
#
# VIEW=eye renders the eye-level sheet for first person instead (spec: asset-pipeline / eye-level sheets): the camera
# orbits the isometric frame's centre down to EYE_ELEVATION degrees (default 10) at the same azimuth, the figure turns
# to FP_ROW (default 5: toward the viewer, facing right; row 3 turns it away), the frame tightens by FP_ZOOM (default
# 0.85) and is aimed FP_DROP (default 0.06) of the isometric frame lower, leaving room below the feet for a fall toward
# the viewer, and the shadow catcher is off. <out dir>/view.json records where the feet fall in both cameras' frames, both
# orthographic scales and the elevation, so the game can place the figure (art/blender/eye-level.mjs).
import json
import math
import os
import runpy
import shutil
import sys

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Matrix, Vector

argv = sys.argv[sys.argv.index('--') + 1:]
character, out = argv[0], argv[1]
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
settings = runpy.run_path(character)
row = settings.get('ROW', 4)  # Flare's row 4: the right-facing direction the game uses
first, last = (int(x) for x in (argv[2] if len(argv) > 2 else settings.get('FRAMES', '1-32')).split('-'))
sc = bpy.context.scene


def to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


# Old Blender Internal materials (display colours) -> Principled BSDF in linear colour.
for m in bpy.data.materials:
    if m.name.startswith('ShadowCatcher') or m.use_nodes:
        continue
    m.use_nodes = True
    nodes = m.node_tree.nodes
    if m.name.startswith('Invis'):
        # Flare's layer files hide the body with this material: a holdout.
        nodes.clear()
        out_node = nodes.new('ShaderNodeOutputMaterial')
        hold = nodes.new('ShaderNodeHoldout')
        m.node_tree.links.new(hold.outputs[0], out_node.inputs[0])
        continue
    bsdf = nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = tuple(to_linear(c) for c in m.diffuse_color[:3]) + (1,)
    metal = m.specular_intensity >= 0.99
    bsdf.inputs['Roughness'].default_value = 0.3 if metal else 0.6
    bsdf.inputs['Metallic'].default_value = 0.85 if metal else 0.0

sc.render.engine = 'CYCLES'
sc.cycles.samples = int(os.environ.get('SAMPLES', '32'))
sc.cycles.use_denoising = True
sc.render.film_transparent = True
# Render at 4x the sprite size; pack-sheet.mjs halves it down for clean edges (the hero files disagree on size).
sc.render.resolution_x = sc.render.resolution_y = settings.get('RESOLUTION', 512)
sc.render.resolution_percentage = 100
sc.render.image_settings.file_format = 'PNG'
sc.render.image_settings.color_mode = 'RGBA'
sc.view_settings.view_transform = 'Standard'
sc.view_settings.look = 'None'
shadow = bpy.data.objects.get('ShadowPlane')
if shadow:
    shadow.hide_render = False
    shadow.is_shadow_catcher = True
lamp = bpy.data.objects.get('Lamp')
if lamp:
    # The converted 2.49 sun has a 90 degree disc, which washes out every shadow; Flare's renders had crisp ones.
    lamp.data.energy = settings.get('SUN', 3.0)
    lamp.data.angle = math.radians(4)
if sc.world is None:
    sc.world = bpy.data.worlds.new('World')
sc.world.use_nodes = True
ambient = settings.get('AMBIENT', 0.08)
sc.world.node_tree.nodes['Background'].inputs['Color'].default_value = (ambient, ambient, ambient, 1)
try:
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'CUDA'
    prefs.get_devices()
    for d in prefs.devices:
        d.use = True
    sc.cycles.device = 'GPU'
except Exception as error:  # CPU rendering gives the same image, only slower
    print('Rendering on the CPU:', error)

eye = os.environ.get('VIEW', 'iso') == 'eye'
if eye:
    # FP_ROW in the environment picks another facing (render-all.mjs FP_FACING: 4 side, 3 away).
    row = int(os.environ.get('FP_ROW', settings.get('FP_ROW', 5)))
    camera = sc.camera
    feet = Vector((0, 0, 0))  # the platform's origin: where the figure stands


    def frame_point(p):
        q = world_to_camera_view(sc, camera, p)
        return [round(q.x, 4), round(1 - q.y, 4)]


    bpy.context.view_layer.update()
    feet_iso = frame_point(feet)
    ortho_iso = camera.data.ortho_scale
    elevation_iso = math.degrees(math.radians(90) - camera.rotation_euler.x)
    # The isometric frame's centre: where the camera's view ray passes closest to the platform's vertical axis.
    forward = camera.matrix_world.to_quaternion() @ Vector((0, 0, -1))
    flat = Vector((forward.x, forward.y))
    t = -Vector((camera.location.x, camera.location.y)).dot(flat) / flat.length_squared
    pivot = camera.location + forward * t
    pivot.z -= ortho_iso * float(os.environ.get('FP_DROP', settings.get('FP_DROP', 0.06)))
    reach = (camera.location - pivot).length
    away = Vector((camera.location.x - pivot.x, camera.location.y - pivot.y)).normalized()
    elevation = math.radians(float(os.environ.get('EYE_ELEVATION', settings.get('EYE_ELEVATION', 10))))
    camera.location = pivot + Vector((away.x * math.cos(elevation), away.y * math.cos(elevation), math.sin(elevation))) * reach
    camera.rotation_euler.x = math.radians(90) - elevation
    camera.data.ortho_scale = ortho_iso * float(os.environ.get('FP_ZOOM', settings.get('FP_ZOOM', 0.85)))
    if shadow:
        shadow.hide_render = True
    bpy.context.view_layer.update()
    os.makedirs(out, exist_ok=True)
    with open(os.path.join(out, 'view.json'), 'w') as f:
        json.dump({'feet': frame_point(feet), 'feetIso': feet_iso, 'ortho': round(camera.data.ortho_scale, 4),
                   'orthoIso': round(ortho_iso, 4), 'elevation': round(math.degrees(elevation), 3),
                   'elevationIso': round(elevation_iso, 3)}, f)

platform = bpy.data.objects['RenderPlatform']
platform.rotation_euler.z = -(row + 1) * math.radians(45)  # render8dirs.py turned it -45 degrees per row
os.makedirs(out, exist_ok=True)

if os.environ.get('VIEW', 'iso') == 'hands':
    def knob(name, default):
        return float(os.environ.get(name, settings.get(name, default)))

    # The god's own eyes (spec: asset-pipeline / hands sheets): a perspective camera with first person's field of
    # view at the eyes the hands were posed from (hands.py), looking along the figure's facing.
    eye_point, fwd = settings['HANDS']['eye'], settings['HANDS']['forward']
    data = bpy.data.cameras.new('HandsEye')
    data.type = 'PERSP'
    data.sensor_fit = 'VERTICAL'
    data.angle_y = math.radians(knob('HANDS_FOV', 62))
    data.clip_start = knob('HANDS_CLIP', 0.05)
    cam = bpy.data.objects.new('HandsEye', data)
    sc.collection.objects.link(cam)
    cam.location = eye_point
    cam.rotation_mode = 'QUATERNION'
    cam.rotation_quaternion = fwd.to_track_quat('-Z', 'Y')
    sc.camera = cam
    sc.render.resolution_x = int(knob('HANDS_WIDTH', 1024))
    sc.render.resolution_y = int(knob('HANDS_HEIGHT', 576))
    if shadow:
        shadow.hide_render = True

# In-between frames (spec: asset-pipeline / character art): after every source frame f comes a pose halfway to the
# next one, so sheet frame 2 * (f - first) is f and the frame after it is the in-between. A loop's last frame
# blends back to the loop's first; the very last frame is repeated. The blend is of the evaluated poses, not a
# subframe, so it also works for the creatures' baked constant-step poses (flare_lib.bake_poses).
loops = {end: start for start, end in settings.get('LOOPS', [(1, 4), (5, 12)])}
inbetween = os.environ.get('INBETWEEN', '1') != '0'
animated = [ob for ob in sc.objects if ob.animation_data and ob.animation_data.action]
camera = sc.camera
head_bone = settings.get('HEAD', 'Head')
head_arm = next((ob for ob in sc.objects if ob.type == 'ARMATURE' and head_bone in ob.pose.bones), None)


def capture(frame):
    sc.frame_set(frame)
    return [(ob, ob.matrix_basis.copy(),
             {pb.name: pb.matrix_basis.copy() for pb in ob.pose.bones} if ob.type == 'ARMATURE' else {})
            for ob in animated]


def blend(a, b, t):
    """Decomposed lerp of two local transforms (slerp for the rotation)."""
    la, ra, sa = a.decompose()
    lb, rb, sb = b.decompose()
    return Matrix.LocRotScale(la.lerp(lb, t), ra.slerp(rb, t), sa.lerp(sb, t))


def head_anchor():
    """Top of the head in the frame, 0..1 from the top left (the packer only scales frames, so it carries over)."""
    if head_arm is None or camera is None:
        return None
    bpy.context.view_layer.update()
    pb = head_arm.pose.bones[head_bone]
    top = head_arm.matrix_world @ pb.matrix @ Vector((0, pb.bone.length, 0))
    p = world_to_camera_view(sc, camera, top)
    return [round(p.x, 4), round(1 - p.y, 4)]


def render(folder, index):
    sc.render.filepath = os.path.join(folder, f'{index:04d}.png')
    bpy.ops.render.render(write_still=True)


def render_frames(folder):
    """Every frame and its in-between into folder; returns the head anchors."""
    anchors = []
    for frame in range(first, last + 1):
        index = (frame - first) * (2 if inbetween else 1)
        sc.frame_set(frame)
        render(folder, index)
        anchors.append(head_anchor())
        if not inbetween:
            continue
        if frame == last and frame not in loops:
            shutil.copyfile(os.path.join(folder, f'{index:04d}.png'), os.path.join(folder, f'{index + 1:04d}.png'))
            anchors.append(anchors[-1])
            continue
        render_inbetween(folder, index + 1, frame)
        anchors.append(head_anchor())
    return anchors


def render_inbetween(folder, index, frame):
    here, there = capture(frame), capture(loops.get(frame, frame + 1))
    actions = [ob.animation_data.action for ob in animated]
    for ob in animated:
        ob.animation_data.action = None
    for (ob, m0, bones0), (_, m1, bones1) in zip(here, there):
        ob.matrix_basis = blend(m0, m1, 0.5)
        for name, b0 in bones0.items():
            ob.pose.bones[name].matrix_basis = blend(b0, bones1[name], 0.5)
    render(folder, index)
    for ob, action in zip(animated, actions):
        ob.animation_data.action = action


def normal_material():
    """An emission of the shading normal in camera space, mapped to colour."""
    m = bpy.data.materials.new('OlympusNormal')
    m.use_nodes = True
    nodes, links = m.node_tree.nodes, m.node_tree.links
    nodes.clear()
    out_node = nodes.new('ShaderNodeOutputMaterial')
    geometry = nodes.new('ShaderNodeNewGeometry')
    to_camera = nodes.new('ShaderNodeVectorTransform')
    to_camera.vector_type = 'NORMAL'
    to_camera.convert_from = 'WORLD'
    to_camera.convert_to = 'CAMERA'
    # Cycles' camera space looks down +z (y up), so z is turned to face the viewer; checked on a render: the left edge
    # reads red below 0.5, the top edge green above it.
    flip = nodes.new('ShaderNodeVectorMath')
    flip.operation = 'MULTIPLY'
    flip.inputs[1].default_value = NORMAL_AXES
    to_colour = nodes.new('ShaderNodeVectorMath')
    to_colour.operation = 'MULTIPLY_ADD'
    to_colour.inputs[1].default_value = (0.5, 0.5, 0.5)
    to_colour.inputs[2].default_value = (0.5, 0.5, 0.5)
    emit = nodes.new('ShaderNodeEmission')
    links.new(geometry.outputs['Normal'], to_camera.inputs[0])
    links.new(to_camera.outputs[0], flip.inputs[0])
    links.new(flip.outputs[0], to_colour.inputs[0])
    links.new(to_colour.outputs[0], emit.inputs['Color'])
    links.new(emit.outputs[0], out_node.inputs['Surface'])
    return m


NORMAL_AXES = tuple(float(v) for v in os.environ.get('NORMAL_AXES', '1,1,-1').split(','))


def use_normal_materials():
    """Every visible surface emits its normal; holdouts (a layer file's hidden body) stay holdouts."""
    normal = normal_material()
    for ob in sc.objects:
        if ob.type not in ('MESH', 'CURVE', 'SURFACE', 'META', 'FONT') or ob.name == 'ShadowPlane':
            continue
        if not ob.material_slots:
            ob.data.materials.append(normal)
            continue
        for slot in ob.material_slots:
            if slot.material is None or not slot.material.name.startswith('Invis'):
                slot.link = 'OBJECT'
                slot.material = normal
    if shadow:
        shadow.hide_render = True
    lamp_obj = bpy.data.objects.get('Lamp')
    if lamp_obj:
        lamp_obj.hide_render = True
    # The colours are data: no view transform, no dithering, a few samples for the edges, no denoising.
    sc.view_settings.view_transform = 'Raw'
    sc.render.dither_intensity = 0
    sc.cycles.samples = 4
    sc.cycles.use_denoising = False


# NORMALS_ONLY=1 skips the colour pass: the normal sheets of an existing cast, without touching its colour sheets.
if os.environ.get('NORMALS_ONLY', '0') != '1':
    anchors = render_frames(out)
    with open(os.path.join(out, 'anchors.json'), 'w') as f:
        json.dump(anchors, f)
if os.environ.get('NORMALS', '1') != '0':
    use_normal_materials()
    os.makedirs(os.path.join(out, 'normals'), exist_ok=True)
    render_frames(os.path.join(out, 'normals'))
print('RENDERED', first, last)
