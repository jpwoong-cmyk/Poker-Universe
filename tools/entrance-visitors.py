"""Flatten existing Poker Universe Blender sprite layers into a compact film atlas.
Run from repo root: python tools/entrance-visitors.py (Pillow required).
The original character assets are unmodified; row order is S, SW, W, NW, N, NE, E, SE.
"""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
LOOKS = [
    ('broad', ['body-light', 'shoes-normal', 'bottom-pants', 'top-teal', 'hair-short', 'held-deck']),
    ('slim', ['body-light', 'shoes-brown', 'bottom-black', 'top-wine', 'bag-satchel', 'hair-pony']),
    ('broad', ['body-deep', 'shoes-normal', 'bottom-denim', 'top-white', 'hair-spiky', 'held-deck']),
    ('slim', ['body-brown', 'shoes-brown', 'bottom-denim', 'top-indigo', 'hair-brunette', 'held-deck']),
    ('broad', ['body-light', 'shoes-normal', 'bottom-denim', 'top-olive', 'hair-ash', 'held-deck']),
    ('slim', ['body-light', 'shoes-brown', 'bottom-black', 'top-rose', 'hair-copper', 'held-deck']),
]
W, H, FRAMES, DIRECTIONS = 72, 100, 16, 8
# Only the directions used by the choreography are exported, in this order.
# Keep this layout in sync with ROWS in entrance/visitors.js.
ROWS = [[3,4,6],[1,3,4],[0],[0],[0,7],[0,1]]
out = Image.new('RGBA', (W * FRAMES, H * sum(map(len, ROWS))))
row_offset = 0
for i, (build, layers) in enumerate(LOOKS):
    character = Image.new('RGBA', (W * FRAMES, H * DIRECTIONS))
    for layer in layers:
        with Image.open(ROOT / 'assets' / 'sprites' / build / (layer + '.png')) as im:
            assert im.size == (72*26, 100*8), (layer, im.size)
            rgba = im.convert('RGBA')
            character.alpha_composite(rgba.crop((0,0,W*12,H*DIRECTIONS)))
            character.alpha_composite(rgba.crop((W*16,0,W*20,H*DIRECTIONS)), (W*12,0))
    for direction in ROWS[i]:
        out.alpha_composite(character.crop((0,H*direction,W*FRAMES,H*(direction+1))), (0,H*row_offset))
        row_offset += 1
out.save(ROOT / 'entrance' / 'visitors.webp', quality=90, alpha_quality=100, method=6)
