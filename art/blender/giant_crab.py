# Giant crab: the brood of Karkinos, the crab Hera sent against Heracles at Lerna. methodical pixel's CC0 animated
# crab with a bronze-red shell and ember eyes, on the hero file's stage (D15).
#   source: isometric_hero_heroine_blend/isometric_hero_blender/clothes.blend (stage only) + crab/crab/crab.blend
# Frames: idle 1-4, walk 5-12, death 13-18.
from beasts import crab

FRAMES = '1-18'
crab(0.75, (0.46, 0.2, 0.12), (0.6, 0.3, 0.16), (1.0, 0.36, 0.1))

# Eye-level framing (flare_render.py VIEW=eye): low and wide: its legs reach toward the viewer
FP_ZOOM = 0.95
FP_DROP = 0.19
