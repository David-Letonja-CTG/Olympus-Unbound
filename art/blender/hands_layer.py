# One layer of the hands sheets (hands.py, spec: asset-pipeline / hands sheets): HANDS_BASE is the layer's own script
# (a god's script with EMPTY_HANDED=1, armour_layer.py or weapon_layer.py), HANDS_GROUP the strike group.
#   source: the base script's own source file
import os
import runpy

import hands

base = runpy.run_path(os.path.join(os.path.dirname(os.path.abspath(__file__)), os.environ['HANDS_BASE']))
HANDS = hands.stage(os.environ['HANDS_GROUP'], os.environ.get('HANDS_BODY', 'hero'), show_body=os.environ.get('HANDS_SHOW') == '1')
FRAMES = hands.FRAMES
LOOPS = hands.LOOPS
