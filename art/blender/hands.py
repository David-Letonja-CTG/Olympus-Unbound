# The god's arms posed for first person (spec: asset-pipeline / hands sheets). Flare's own animations hold the hands
# low at the sides, some 50 degrees below the line of sight and outside first person's view, so the hands are posed
# here instead: inverse kinematics puts each hand where a table says, in metres from the eyes (forward, right, up),
# and the elbow toward a pole. Only the arms stay: every vertex weighted mostly to another bone is deleted, and every
# part attached elsewhere (head, helm, cuirass, cape) is hidden.
#
# A sheet is the ready pose (source frames 1-4, a slow breath) and one strike (5-8) of a strike group:
#   thrust  the spears: thunder spear, trident, bident, spear of Athena
#   chop    the war hammer and the soul scythe
#   slash   the flaming sword
#   cast    the lightning orb (wand) and the thunderbolt (rod)
#   draw    the divine bow (in the left hand)
# (render-all.mjs's STRIKE names each weapon's group.) The test renders behind these poses: first-person-hands design.
import math
import os

import bpy
from mathutils import Matrix, Quaternion, Vector

from flare_lib import armature, strip_vertex_groups

# Per group and hand: keys (frame, where the hand is, where the weapon's working end points, where the knuckles face),
# in metres and directions from the eyes (forward, right, up). A key without directions leaves the hand as the arm
# carries it; a hand without keys hangs out of view. The ready pose breathes: frames 1-4 lift the hand a centimetre.
LOW_LEFT = [(1, (0.15, -0.3, -0.75), None, None), (8, (0.15, -0.3, -0.75), None, None)]
OUT = (0, 1, 0)  # knuckles to the right
BOW = (0.15, 0.1, 1)  # the bow upright, its top canted a little to the right


def _breath(p, tip=None, knuckles=OUT):
    f, r, u = p
    return [(1, p, tip, knuckles), (2, (f, r, u + 0.008), tip, knuckles), (3, (f, r, u + 0.012), tip, knuckles),
            (4, (f, r, u + 0.006), tip, knuckles)]


POSES = {
    'thrust': {
        # At rest the spear leans forward to the right, so its head sits far and small beside the centre (seen in
        # play: held upright it filled the right of the view); the strike draws back, then drives at the centre.
        'Right': _breath((0.5, 0.28, -0.25), (1, 0.2, 0.45)) + [
            (5, (0.38, 0.3, -0.19), (0.9, 0.25, 0.55), OUT), (6, (0.8, 0.08, -0.14), (1, -0.1, 0.25), OUT),
            (7, (0.68, 0.15, -0.19), (1, 0.05, 0.35), OUT), (8, (0.54, 0.26, -0.24), (1, 0.18, 0.43), OUT)],
        'Left': LOW_LEFT,
    },
    'chop': {
        # Ready leaning forward like the spear (an upright haft fills the view), raised over the shoulder, then down.
        'Right': _breath((0.5, 0.28, -0.25), (0.8, 0.25, 0.6)) + [
            (5, (0.42, 0.32, 0.0), (-0.2, 0.15, 1), OUT), (6, (0.65, 0.1, -0.18), (1, -0.2, 0.0), OUT),
            (7, (0.6, 0.1, -0.24), (0.8, -0.2, -0.45), OUT), (8, (0.52, 0.26, -0.24), (0.8, 0.25, 0.6), OUT)],
        'Left': LOW_LEFT,
    },
    'slash': {
        'Right': _breath((0.5, 0.3, -0.25), (0.8, 0.2, 0.6)) + [
            (5, (0.45, 0.4, -0.02), (0.1, 0.7, 0.7), OUT), (6, (0.65, 0.08, -0.12), (0.6, -0.8, 0.1), OUT),
            (7, (0.55, -0.08, -0.2), (0.35, -0.9, -0.2), OUT), (8, (0.5, 0.28, -0.24), (0.8, 0.2, 0.6), OUT)],
        'Left': LOW_LEFT,
    },
    'cast': {
        'Right': _breath((0.47, 0.26, -0.25), (0.9, 0.1, 0.45)) + [
            (5, (0.4, 0.25, -0.1), (0.1, 0.1, 1), OUT), (6, (0.72, 0.12, -0.06), (1, -0.1, 0.3), OUT),
            (7, (0.65, 0.15, -0.12), (0.9, 0.0, 0.4), OUT), (8, (0.5, 0.25, -0.23), (0.9, 0.1, 0.45), OUT)],
        'Left': LOW_LEFT,
    },
    'draw': {
        'Left': _breath((0.62, -0.25, -0.22), BOW, (0, -1, 0)) + [
            (5, (0.63, -0.25, -0.21), BOW, (0, -1, 0)), (6, (0.63, -0.25, -0.2), BOW, (0, -1, 0)),
            (7, (0.64, -0.25, -0.21), BOW, (0, -1, 0)), (8, (0.62, -0.25, -0.22), BOW, (0, -1, 0))],
        'Right': [(k[0], k[1], None, None) for k in _breath((0.42, 0.16, -0.32))] + [
            (5, (0.55, -0.12, -0.18), None, None), (6, (0.3, 0.05, -0.12), None, None),
            (7, (0.25, 0.18, -0.1), None, None), (8, (0.4, 0.16, -0.3), None, None)],
    },
}
# Where each body's weapon of a strike group points in the hand's own space (measured in the rest pose of Flare's
# layer files): from the grip to the spear's or hammer's head, the blade's tip, the wand's tip, the bow's upper limb.
AXES = {
    'hero': {'thrust': (-0.158, 0.304, 0.94), 'chop': (-0.158, 0.304, 0.94), 'slash': (-0.01, 0.51, 0.86),
             'cast': (0.0, 0.49, 0.87), 'draw': (-0.019, 0.022, 1.0)},
    'heroine': {'thrust': (-0.825, 0.557, -0.03), 'chop': (-0.825, 0.557, -0.03), 'slash': (-0.838, 0.545, -0.003),
                'cast': (-0.8, 0.6, -0.04), 'draw': (0.931, 0.362, -0.051)},
}
# Each body's turn of the hand round the weapon's axis (degrees), so the grip reads from the eyes: the knuckles out,
# the bow's string toward the archer.
ROLLS = {'hero': {}, 'heroine': {'draw': 270}}
# Elbows: out and down from the shoulder.
POLES = {'Right': (0.0, 0.9, -0.7), 'Left': (0.0, -0.9, -0.7)}
ARM_BONES = ('Upperarm', 'Forearm', 'Hand', 'Fingers1', 'Fingers2', 'Thumb1', 'Thumb2')


def eye_frame():
    """The eyes and the facing in the rest pose: (eye point, forward, right), all in world space."""
    arm = armature()
    bpy.context.view_layer.update()
    w = arm.matrix_world
    head = w @ arm.data.bones['Head'].head_local
    fwd = w.to_3x3() @ Vector((0, -1, 0))  # Flare's figures face -Y in their own space
    fwd = Vector((fwd.x, fwd.y, 0)).normalized()
    return head + Vector((0, 0, 0.12)), fwd, fwd.cross(Vector((0, 0, 1))).normalized()


def stage(group, body, show_body=False):
    """Poses the arms for `group` on this file, keeps only the arms, and returns the settings flare_render reads."""
    sc = bpy.context.scene
    arm = armature()
    platform = bpy.data.objects['RenderPlatform']
    platform.rotation_euler.z = -5 * math.radians(45)  # Flare's row 4, as flare_render.py turns it
    # The fingers keep their grip from Flare's stance (the rest pose holds them straight); every other bone rests.
    sc.frame_set(1)
    fingers = {pb.name: pb.matrix_basis.copy() for pb in arm.pose.bones if pb.name.startswith(('Fingers', 'Thumb'))}
    if arm.animation_data:
        arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.matrix_basis = fingers.get(pb.name, Matrix.Identity(4))
    keep = {f'{b}.{s}' for b in ARM_BONES for s in ('Right', 'Left')}
    # The bow arm is held out before the eyes: what a god carries on that forearm (Athena's Aegis) would fill the view.
    carried = keep - {'Upperarm.Left', 'Forearm.Left'} if group == 'draw' else keep
    for ob in list(sc.objects):
        if ob.type != 'MESH' or ob.name in ('RenderPlatform', 'ShadowPlane'):
            continue
        if any(m.type == 'ARMATURE' and m.object == arm for m in ob.modifiers) and ob.parent_type != 'BONE':
            strip_vertex_groups(ob, [g.name for g in ob.vertex_groups if g.name not in keep], 0.5)
        elif ob.parent == arm and ob.parent_type == 'BONE' and ob.parent_bone not in carried:
            ob.hide_render = True
        if show_body:  # for looking at a pose: the holdout body drawn in grey
            for slot in ob.material_slots:
                if slot.material and slot.material.name.startswith('Invis'):
                    slot.material = _grey()
    eye, fwd, side = eye_frame()

    def at(p):
        f, r, u = p
        return eye + fwd * f + side * r + Vector((0, 0, u))

    basis = Matrix((fwd, side, Vector((0, 0, 1)))).transposed()  # eye space to world

    def turn(local_axis, tip, knuckles):
        """The hand's world rotation that points its weapon at tip with the knuckles toward knuckles."""
        a = Vector(local_axis).normalized()
        r = Vector((1, 0, 0)) - a * a[0]
        r.normalize()
        d = (basis @ Vector(tip)).normalized()
        p = basis @ Vector(knuckles)
        p = (p - d * p.dot(d)).normalized()
        local = Matrix((a, r, a.cross(r))).transposed()
        world = Matrix((d, p, d.cross(p))).transposed()
        roll = Quaternion(d, math.radians(ROLLS[body].get(group, 0)))
        return roll @ (world @ local.transposed()).to_quaternion()

    for hand, keys in POSES[group].items():
        target = bpy.data.objects.new(f'HandTarget.{hand}', None)
        pole = bpy.data.objects.new(f'ElbowPole.{hand}', None)
        for ob in (target, pole):
            sc.collection.objects.link(ob)
        pole.location = at(POLES[hand])
        ik = arm.pose.bones[f'Forearm.{hand}'].constraints.new('IK')
        ik.target, ik.pole_target, ik.chain_count = target, pole, 2
        ik.pole_angle = math.radians(float(os.environ.get('HANDS_POLE_ANGLE', '0')))
        aim = None
        if keys[0][2] is not None:
            aim = bpy.data.objects.new(f'HandAim.{hand}', None)
            sc.collection.objects.link(aim)
            aim.rotation_mode = 'QUATERNION'
            copy = arm.pose.bones[f'Hand.{hand}'].constraints.new('COPY_ROTATION')
            copy.target = aim
        for frame, p, tip, knuckles in keys:
            target.location = at(p)
            target.keyframe_insert('location', frame=frame)
            if aim:
                aim.rotation_quaternion = turn(AXES[body][group], tip, knuckles)
                aim.keyframe_insert('rotation_quaternion', frame=frame)
    return {'eye': eye, 'forward': fwd, 'right': side}


_GREY = []


def _grey():
    if not _GREY:
        m = bpy.data.materials.new('HandsLookGrey')
        m.diffuse_color = (0.7, 0.6, 0.5, 1)
        _GREY.append(m)
    return _GREY[0]


# The sheet's source frames: the ready pose loops (4 back to 1), the strike's last frame blends back to the ready pose.
FRAMES = '1-8'
LOOPS = [(1, 4), (1, 8)]
