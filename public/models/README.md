# Body-part meshes

`forearm.json` is cut from the MakeHuman base mesh (`makehuman/data/3dobjs/base.obj`,
https://github.com/makehumancommunity/makehuman), released as **CC0 1.0** (public domain) in
September 2020. Regenerate with `scripts/extract-makehuman-region.py (forearm, head, torso)`.

Format: `positions` (x, y, z in scene units, 27 mm each; z runs elbow to wrist, +y is the back of
the hand) and `indices` (triangles). Shapes are an average adult model, not patient anatomy.
