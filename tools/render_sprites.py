#!/usr/bin/env python3
"""Render the plaza character layers as shaded 3D sprites.

Usage: python3 tools/render_sprites.py [out_dir]   (needs numpy + Pillow)
Sheet layout: 26 animation frames x 8 directions, one PNG per wearable layer.
"""
import math, os, sys
from multiprocessing import Pool
import numpy as np
from PIL import Image

OUT = sys.argv[1] if len(sys.argv) > 1 else 'assets/sprites'
# Cell window inside the 64-unit character space used by plaza.js (feet anchor 32,46).
X0, Y0, CW, CH = 14, 3, 36, 62
RES, SS = 2, 3
S = RES * SS
W, H = CW * S, CH * S
ELEV = math.radians(22)
CE, SE = math.cos(ELEV), math.sin(ELEV)
LIGHT = np.array([-.45, .62, .64]); LIGHT /= np.linalg.norm(LIGHT)
HALF = LIGHT + np.array([0, SE, CE]); HALF /= np.linalg.norm(HALF)

def V(*a): return np.array(a, float)

# ---------------------------------------------------------------- skeleton
def pose(build, clip, f, n):
    slim = build == 'slim'
    t = f / n
    wave = math.sin(2 * math.pi * t)
    sit = clip == 'sit'
    bob = 0.0
    breath = .18 * wave if clip in ('idle', 'sit', 'talk') else 0
    hipw = 2.25 if slim else 2.0
    shw = 3.35 if slim else 4.1
    thigh, shin = 9.6, 9.2
    legs = {}; arms = {}
    if clip == 'walk':
        bob = .45 * abs(math.cos(2 * math.pi * t))
    pel = V(0, 12.6 if sit else 20.2 + bob, -1.0 if sit else 0)
    for side in (-1, 1):                      # -1 = character's right
        ph = 2 * math.pi * t + (0 if side < 0 else math.pi)
        a, k = 0.0, 0.03
        if clip == 'walk':
            a = .37 * math.sin(ph)
            k = .08 + .85 * max(0, math.cos(ph)) ** 2
        if sit: a, k = 1.50, 1.50
        hip = pel + V(side * hipw, 0, 0)
        knee = hip + thigh * V(side * .012, -math.cos(a), math.sin(a))
        b = a - k
        ankle = knee + shin * V(0, -math.cos(b), math.sin(b))
        legs[side] = (hip, knee, ankle)
    chest = pel + V(0, 8.4 + breath, 0)
    neck = pel + V(0, 12.1 + breath, .05)
    head = pel + V(0, 16.1 + breath, .25)
    for side in (-1, 1):
        sh = chest + V(side * shw, 1.9, -.1)
        a, k, out = 0.02, .16, .13
        if clip == 'walk':
            a = -.40 * math.sin(2 * math.pi * t + (0 if side < 0 else math.pi)); k = .25 + max(0, a) * .5
        if sit: a, k, out = .22, 1.12, .05
        ua, fa = 6.6, 6.2
        u = V(side * out, -math.cos(a), math.sin(a)); u /= np.linalg.norm(u)
        elbow = sh + ua * u
        fv = V(side * (-.02 if not sit else -.28), -math.cos(a + k), math.sin(a + k)); fv /= np.linalg.norm(fv)
        if clip == 'talk' and side < 0:
            k2 = 1.55 + .28 * wave
            fv = V(.12 + .1 * math.cos(2 * math.pi * t), -math.cos(k2), math.sin(k2)); fv /= np.linalg.norm(fv)
        if clip == 'wave' and side < 0:
            u = V(-.82, -.12, .15); u /= np.linalg.norm(u); elbow = sh + ua * u
            fv = V(-.12 + .45 * wave, .95, .12); fv /= np.linalg.norm(fv)
        wrist = elbow + fa * fv
        arms[side] = (sh, elbow, wrist, wrist + 1.15 * fv)
    return dict(slim=slim, pel=pel, chest=chest, neck=neck, head=head, legs=legs, arms=arms,
                ground=V(32, 57 if sit else 46, 0))

# ---------------------------------------------------------------- primitives
# A primitive is (centre, radii(x,y,z), colour, gloss)
def ell(out, c, r, col, gloss=.05): out.append((np.asarray(c, float), np.asarray(r, float), col, gloss))

def chain(out, a, b, ra, rb, col, gloss=.05, flat=1.0, n=None):
    d = np.linalg.norm(b - a)
    n = n or max(2, int(d / (.3 * min(ra, rb) + .12)) + 1)
    for i in range(n):
        u = i / (n - 1); r = ra + (rb - ra) * u
        ell(out, a + (b - a) * u, (r, r, r * flat), col, gloss)

def stack(out, base, rows, col, gloss=.05):
    """rows: (height offset, half width, half depth, z offset) - smooth loft."""
    for (h0, w0, d0, z0), (h1, w1, d1, z1) in zip(rows, rows[1:]):
        n = max(2, int(abs(h1 - h0) / .38) + 1)
        for i in range(n):
            u = i / (n - 1)
            ell(out, base + V(0, h0 + (h1 - h0) * u, z0 + (z1 - z0) * u),
                (w0 + (w1 - w0) * u, .8, d0 + (d1 - d0) * u), col, gloss)

def torso_rows(slim, pad=0.0):
    if slim:
        r = [(0, 3.15, 2.0, 0), (1.6, 2.75, 1.75, 0), (3.6, 2.3, 1.6, .05), (6.6, 2.95, 1.95, .25),
             (8.4, 3.2, 1.85, .1), (10.2, 3.55, 1.55, 0), (11.2, 2.2, 1.25, 0)]
    else:
        r = [(0, 2.9, 1.95, 0), (2.2, 2.8, 1.85, 0), (4.4, 3.05, 1.95, .05), (7.0, 3.9, 2.3, .15),
             (9.0, 4.1, 2.15, 0), (10.6, 3.85, 1.75, -.05), (11.6, 2.6, 1.45, 0)]
    return [(h, w + pad, d + pad, z) for h, w, d, z in r]

# ---------------------------------------------------------------- layers
SKIN = {'body-light': (226, 172, 138), 'body-deep': (128, 82, 58), 'body-brown': (166, 111, 78)}

def mix(c, k): return tuple(max(0, min(255, int(v * k))) for v in c)

def body(P, name):
    o = []; sk = SKIN[name]; slim = P['slim']; h = P['head']
    under = (198, 190, 180)
    for side, (hip, knee, ankle) in P['legs'].items():
        chain(o, hip, knee, 1.7 if slim else 1.65, 1.05, sk)
        chain(o, knee, ankle, 1.08, .62, sk)
        ell(o, ankle + V(0, -.9, .9), (.85, .7, 1.8), sk)
    stack(o, P['pel'] + V(0, -.6, 0), [(a, w, d, z) for a, w, d, z in torso_rows(slim, -.12)], sk)
    stack(o, P['pel'] + V(0, -1.2, 0), [(0, 2.3, 1.7, 0), (2.6, 2.85, 1.9, 0)], under)
    chain(o, P['neck'] + V(0, -1.2, -.1), P['neck'] + V(0, 1.6, 0), 1.0 if slim else 1.3, .95 if slim else 1.15, mix(sk, .93))
    for side, (sh, el, wr, hand) in P['arms'].items():
        chain(o, sh, el, 1.05 if slim else 1.38, .72 if slim else .9, sk)
        chain(o, el, wr, .76 if slim else .95, .48 if slim else .6, sk)
        chain(o, wr, hand, .55 if slim else .68, .5 if slim else .6, sk, flat=.62)
    # head: cranium, jaw, chin
    ell(o, h + V(0, .35, -.15), (2.55, 2.95, 2.75), sk, .08)
    ell(o, h + V(0, -.85, .45), (2.02 if slim else 2.28, 2.1, 2.25), sk, .08)
    ell(o, h + V(0, -2.3, 1.45), (.95 if slim else 1.28, .75, .95), sk)
    for s in (-1, 1):
        ell(o, h + V(s * 2.5, -.35, -.2), (.4, .85, .55), mix(sk, .93))
        ell(o, h + V(s * .98, .0, 2.55), (.56, .32, .3), (234, 228, 220), .3)     # sclera
        ell(o, h + V(s * .96, -.01, 2.79), (.29, .29, .16), (58, 36, 24), .6)      # iris
        chain(o, h + V(s * .45, .65, 2.76), h + V(s * 1.6, .72 if slim else .62, 2.4),
              .17 if slim else .23, .12, mix(sk, .38))                             # brow
    chain(o, h + V(0, .25, 2.65), h + V(0, -.85, 3.05), .23, .38, mix(sk, 1.02), flat=.9)
    lip = (176, 88, 84) if slim else mix(sk, .74)
    ell(o, h + V(0, -1.62, 2.55), (.78 if slim else .85, .2, .3), lip, .15)
    return o

HAIR = {'hair-short': (92, 58, 36), 'hair-spiky': (34, 30, 30), 'hair-auburn': (128, 58, 34),
        'hair-ash': (112, 94, 72), 'hair-pony': (48, 34, 30), 'hair-copper': (166, 78, 40),
        'hair-brunette': (96, 56, 32)}
SLIM_HAIR = {'hair-short': (38, 32, 30), 'hair-pony': (204, 164, 96)}

def hair(P, name):
    o = []; h = P['head']; slim = P['slim']
    col = (SLIM_HAIR.get(name) if slim else None) or HAIR[name]
    rng = np.random.default_rng(sum(map(ord, name)))
    ell(o, h + V(0, 1.2, -.45), (2.85, 2.45, 3.0), col, .22)
    ell(o, h + V(0, .0, -1.2), (2.7, 2.7, 2.1), col, .22)
    for i in range(11):                                    # swept fringe
        u = i / 10 * 2 - 1
        ell(o, h + V(u * 2.0, 2.35 - abs(u) * .75 + rng.uniform(-.12, .12), 1.85 - u * u * .9),
            (.62, .55, .65), mix(col, rng.uniform(.9, 1.14)), .25)
    if name == 'hair-spiky':
        for i in range(20):
            a = rng.uniform(0, 2 * math.pi); r = rng.uniform(.2, 2.2)
            base = h + V(math.cos(a) * r, 3.0 - r * r * .2, math.sin(a) * r - .3)
            chain(o, base, base + V(math.cos(a) * .5, rng.uniform(.8, 1.7), math.sin(a) * .5 + .4), .55, .13, mix(col, rng.uniform(.9, 1.3)), .25)
    if slim:
        if name == 'hair-pony':
            chain(o, h + V(0, 1.0, -3.0), h + V(0, -2.6, -4.0), 1.25, 1.15, col, .22)
            chain(o, h + V(0, -2.6, -4.0), h + V(0, -6.2, -3.2), 1.15, .3, col, .22)
        else:
            drop = 5.2 if name == 'hair-brunette' else 3.8 if name == 'hair-copper' else 2.2
            for s in (-1, 1):
                chain(o, h + V(s * 2.35, 1.0, -.2), h + V(s * 2.55, -drop, -.7), 1.05, .7, col, .22)
            for x in (-1.4, 0, 1.4):
                chain(o, h + V(x, .5, -2.0), h + V(x, -drop - .3, -1.9), 1.35, .9, col, .22)
    return o

TOPS = {'top-blue': (54, 92, 168), 'top-white': (232, 224, 204), 'top-teal': (42, 128, 122),
        'top-wine': (142, 40, 56), 'top-violet': (104, 58, 152), 'top-rose': (178, 92, 116),
        'top-indigo': (74, 76, 146), 'top-gold': (198, 150, 44), 'top-olive': (122, 142, 52),
        'top-singlet': (226, 222, 214), 'guest-white-top': (234, 236, 238), 'npc-suit': (38, 46, 58)}

def top(P, name):
    o = []; col = TOPS[name]; slim = P['slim']; pel = P['pel']
    singlet = name in ('top-gold', 'top-olive', 'top-singlet')
    suit = name == 'npc-suit'
    pad = .42 if suit else .26
    stack(o, pel + V(0, -.45, 0), torso_rows(slim, pad), col)
    for side, (sh, el, wr, hand) in P['arms'].items():
        r = 1.05 if slim else 1.38
        if singlet:
            continue
        end = el if suit else sh + (el - sh) * .72
        chain(o, sh, end, r + .14, (.72 if slim else .9) + .3, col)
        if suit:
            chain(o, el, el + (wr - el) * .9, 1.1, .85, col)
            chain(o, el + (wr - el) * .9, el + (wr - el) * .97, .8, .8, (230, 228, 220))
    d = torso_rows(slim, pad)[3][2]
    n = P['neck']
    if suit:
        for i in range(12):
            u = i / 11; y = n[1] - .9 - u * 4.6
            z = n[2] + d - .5 + min(u * 3, .65)
            ell(o, V(0, y, z), (1.25 * (1 - u) + .12, .34, .35), (232, 230, 222))
            for s in (-1, 1):
                ell(o, V(s * (1.55 * (1 - u) + .28), y, z + .12), (.34, .38, .3), (66, 76, 90))
        chain(o, V(0, n[1] - 1.4, n[2] + d + .28), V(0, n[1] - 5.2, n[2] + d + .42), .28, .45, (168, 40, 48), flat=.6)
    elif not singlet:
        for s in (-1, 1):                                  # collar
            chain(o, V(s * 1.25, n[1] - .25, n[2] + .5), V(s * .2, n[1] - 1.35, n[2] + d - .35), .38, .28, mix(col, 1.2))
    return o

BOTTOMS = {'bottom-denim': (62, 92, 134), 'bottom-pants': (68, 72, 80), 'bottom-black': (36, 34, 40),
           'bottom-shorts': (78, 72, 74), 'guest-white-bottom': (222, 224, 228)}

def bottom(P, name):
    o = []; col = BOTTOMS[name]; slim = P['slim']; pel = P['pel']
    stack(o, pel + V(0, -1.55, 0), [(0, 2.2, 1.85, 0), (1.5, 3.4 if slim else 3.15, 2.25, 0), (3.0, 3.0 if slim else 3.1, 2.1, 0)], col)
    stack(o, pel + V(0, 1.0, 0), [(0, 3.05 if slim else 3.15, 2.15, 0), (.65, 2.95 if slim else 3.1, 2.1, 0)], mix(col, .55))
    short = name == 'bottom-shorts'
    for side, (hip, knee, ankle) in P['legs'].items():
        if short:
            chain(o, hip, hip + (knee - hip) * .82, 2.05, 1.45, col)
        else:
            chain(o, hip, knee, 2.1, 1.45, col)
            chain(o, knee, knee + (ankle - knee) * .93, 1.45, 1.12, col)
    return o

SHOES = {'shoes-red': ((160, 44, 48), (232, 228, 220)), 'shoes-teal': ((34, 132, 116), (232, 228, 220)),
         'shoes-normal': ((40, 36, 40), (24, 22, 24)), 'shoes-brown': ((104, 66, 40), (50, 32, 22)),
         'shoes-slippers': ((134, 106, 76), (86, 68, 50)), 'guest-white-shoes': ((230, 232, 236), (170, 174, 182))}

def shoes(P, name):
    o = []; up, sole = SHOES[name]
    for side, (hip, knee, ankle) in P['legs'].items():
        x, y, z = ankle
        ell(o, V(x, y - 1.55, z + .85), (1.15, .5, 2.25), sole)
        ell(o, V(x, y - .95, z + .9), (1.08, .9, 2.05), up, .35)
        if name != 'shoes-slippers':
            ell(o, V(x, y - .35, z - .05), (.95, .95, 1.05), up, .35)
    return o

def headwear(P, name):
    o = []; h = P['head']
    col = {'head-cap': (168, 38, 44), 'head-gold': (188, 142, 46), 'head-navy': (36, 50, 112)}[name]
    ell(o, h + V(0, 1.85, -.35), (3.1, 2.15, 3.25), col, .12)
    stack(o, h + V(0, 1.15, -.35), [(0, 3.12, 3.27, 0), (.5, 3.14, 3.29, 0)], mix(col, .7))
    ell(o, h + V(0, 1.55, 3.1), (2.05, .34, 1.75), mix(col, .85), .15)
    ell(o, h + V(0, 3.95, -.35), (.5, .35, .5), mix(col, .7))
    return o

def accessory(P, name):
    o = []; pel = P['pel']; d = torso_rows(P['slim'], .55)
    if name == 'accessory-apron':
        col = (136, 92, 54)
        for i in range(22):
            u = i / 21; y = 8.2 - u * 14
            w = 1.6 + min(u * 2.4, 1) * 1.35
            z = 2.55 + .1 * math.sin(u * 3)
            legz = max(P['legs'][s][1][2] for s in (-1, 1)) * max(0, u - .65) * .8
            ell(o, pel + V(0, y, z + legz), (w, .5, .28), mix(col, .9 if 14 < i < 17 else 1))
        for s in (-1, 1):
            chain(o, pel + V(s * 1.4, 8.2, 2.5), P['neck'] + V(s * 1.1, -.2, .2), .25, .25, mix(col, .75))
    else:                                                   # emerald pendant
        n = P['neck']
        for s in (-1, 1):
            chain(o, n + V(s * 1.15, -.5, .8), n + V(0, -3.1, d[3][2]), .17, .17, (214, 176, 84), .5)
        ell(o, n + V(0, -3.6, d[3][2] + .15), (.65, .85, .4), (32, 160, 106), .9)
    return o

def card(o, c, col, w=1.45, h=2.0):
    ell(o, c, (w, h, .22), col, .3)

def held(P, name):
    o = []
    sh, el, wr, hand = P['arms'][-1]
    p = hand + V(0, 0, .65)
    if name == 'held-deck':
        for i, col in enumerate([(236, 230, 214), (236, 230, 214), (136, 34, 44)]):
            card(o, p + V(-.25 + i * .22, .25 + i * .08, i * .22), col)
        ell(o, p + V(.2, .35, .75), (.38, .48, .12), (222, 184, 108), .6)
    elif name == 'held-teddy':
        c = p + V(-.3, -.6, .6); fur = (166, 112, 66)
        ell(o, c, (1.55, 1.9, 1.3), fur); ell(o, c + V(0, 2.6, .2), (1.35, 1.25, 1.2), fur)
        for s in (-1, 1):
            ell(o, c + V(s, 3.65, .1), (.55, .55, .35), fur); ell(o, c + V(s * .5, 2.85, 1.35), (.2, .2, .15), (30, 20, 16), .6)
            ell(o, c + V(s * 1.45, .4, .4), (.55, 1.0, .55), fur); ell(o, c + V(s * .9, -1.8, .7), (.65, .65, .9), fur)
        ell(o, c + V(0, 2.3, 1.3), (.65, .48, .45), (220, 182, 134))
    elif name == 'held-flowers':
        for dx, dy, col in [(-1.3, 3.4, (192, 58, 76)), (0, 4.4, (224, 180, 76)), (1.2, 3.3, (224, 134, 142)), (-.1, 2.8, (142, 76, 140))]:
            chain(o, p + V(0, -.4, 0), p + V(dx, dy, .4), .18, .18, (58, 98, 56))
            for k in range(5):
                a = k * 1.256
                ell(o, p + V(dx + math.cos(a) * .55, dy + math.sin(a) * .55, .5), (.52, .52, .4), col, .1)
            ell(o, p + V(dx, dy, .95), (.3, .3, .3), (240, 208, 100))
        chain(o, p + V(0, -1.8, .1), p + V(0, 2.0, .2), .35, 1.5, (222, 210, 186), flat=.7)
    elif name == 'held-present':
        c = p + V(-.2, -.3, .6)
        for i in range(9): ell(o, c + V(0, -1.6 + i * .4, 0), (1.9, .42, 1.3), (158, 52, 62), .2)
        for i in range(9): ell(o, c + V(0, -1.6 + i * .4, .15), (.32, .44, 1.32), (232, 194, 112), .5)
        for s in (-1, 1): ell(o, c + V(s * .65, 2.0, .3), (.75, .45, .45), (232, 194, 112), .5)
    elif name in ('held-tote', 'held-cup'):
        if name == 'held-cup':
            chain(o, p + V(0, -.7, .2), p + V(0, 1.2, .2), .75, .95, (232, 228, 220), .5)
            ell(o, p + V(0, 1.5, .2), (1.0, .25, 1.0), (104, 70, 48))
        else:
            for i in range(12): ell(o, p + V(0, -5.0 + i * .34, 0), (2.15, .4, .9), (204, 188, 150))
            for s in (-1, 1): chain(o, p + V(s * 1.2, -1.3, 0), p + V(0, .2, -.3), .22, .22, (128, 104, 72))
    return o

def bag(P, name):
    o = []; pel = P['pel']; d = torso_rows(P['slim'], .5)
    if name == 'bag-backpack':
        col = (42, 92, 80)
        for i in range(16):
            u = i / 15; k = math.sin(math.pi * (.14 + .72 * u)) ** .4
            ell(o, pel + V(0, 3.0 + u * 7.6, -3.2), (3.0 * k, .55, 1.75 * k), col, .12)
        ell(o, pel + V(0, 5.0, -4.6), (2.0, 1.9, .65), mix(col, 1.2), .1)
        for s in (-1, 1):
            x = s * (2.0 if P['slim'] else 2.6)
            pts = [V(x, 9.4, -2.2), V(x, 11.4, -.2), V(x, 10.2, d[4][2] - .1), V(x, 6.4, d[3][2]), V(x * 1.1, 4.0, d[1][2])]
            for a, b in zip(pts, pts[1:]):
                chain(o, pel + a, pel + b, .4, .4, mix(col, .75))
    else:
        col = (122, 82, 48); side = 1
        hipx = (4.4 if P['slim'] else 4.3)
        a = pel + V(-2.6, 11.2, .2)
        chain(o, a, pel + V(0, 6.6, d[3][2] + .1), .32, .32, mix(col, .75))
        chain(o, pel + V(0, 6.6, d[3][2] + .1), pel + V(hipx, .8, .9), .32, .32, mix(col, .75))
        chain(o, a, pel + V(0, 6.6, -d[3][2]), .32, .32, mix(col, .75))
        chain(o, pel + V(0, 6.6, -d[3][2]), pel + V(hipx, .8, -.6), .32, .32, mix(col, .75))
        c = pel + V(hipx + .4, -1.2, .1)
        for i in range(10): ell(o, c + V(0, -1.6 + i * .38, 0), (1.15, .5, 2.2), col, .3)
        ell(o, c + V(.55, .7, 0), (.85, 1.15, 2.25), mix(col, 1.3), .3)
        ell(o, c + V(1.35, .0, 0), (.25, .45, .35), (218, 180, 96), .8)
    return o

def face(P, name):
    o = []; h = P['head']
    rim = (172, 134, 56) if name == 'face-glasses' else (20, 22, 26)
    for s in (-1, 1):
        for k in range(16):
            a = k / 16 * 2 * math.pi
            ell(o, h + V(s * 1.0 + math.cos(a) * .78, -.02 + math.sin(a) * .56, 3.1), (.15, .15, .12), rim, .6)
        if name == 'face-shades':
            ell(o, h + V(s * 1.0, -.02, 3.08), (.78, .56, .1), (28, 36, 46), .9)
        chain(o, h + V(s * 1.75, .1, 3.0), h + V(s * 2.65, -.1, -.1), .14, .14, rim, .5)
    chain(o, h + V(-.25, .12, 3.15), h + V(.25, .12, 3.15), .13, .13, rim, .6)
    return o

def wrist(P, name):
    o = []
    sh, el, wr, hand = P['arms'][1]
    d = (wr - el) / np.linalg.norm(wr - el)
    c = wr - d * .55
    col = (198, 156, 66) if name == 'wrist-watch' else (176, 188, 194)
    chain(o, c - d * .3, c + d * .3, .82, .8, col, .8)
    ell(o, c + V(.55, 0, .5), (.55, .65, .55), (236, 232, 216), .7)
    return o

# ---------------------------------------------------------------- raster
def project(P, p, yaw):
    c, s = math.cos(yaw), math.sin(yaw)
    x, y, z = p
    xr, zr = x * c - z * s, x * s + z * c      # row 1 (sw) turns toward screen-left
    g = P['ground']
    return g[0] + xr, g[1] - (y * CE - zr * SE), zr * CE + y * SE

def raster(prims, P, yaw):
    depth = np.full((H, W), -1e9)
    nrm = np.zeros((H, W, 3)); rgb = np.zeros((H, W, 3)); gl = np.zeros((H, W))
    c, s = math.cos(yaw), math.sin(yaw)
    Ry = np.array([[c, 0, -s], [0, 1, 0], [s, 0, c]])
    Rx = np.array([[1, 0, 0], [0, CE, -SE], [0, SE, CE]])     # world -> view(x, up, toward)
    R = Rx @ Ry
    for centre, rad, col, gloss in prims:
        sx, sy, dz = project(P, centre, yaw)
        M = R @ np.diag(1 / rad ** 2) @ R.T                   # quadric in view space
        cov = R @ np.diag(rad ** 2) @ R.T
        ex, ey = math.sqrt(cov[0, 0]), math.sqrt(cov[1, 1])
        x0 = max(int((sx - ex - X0) * S), 0); x1 = min(int((sx + ex - X0) * S) + 2, W)
        y0 = max(int((sy - ey - Y0) * S), 0); y1 = min(int((sy + ey - Y0) * S) + 2, H)
        if x0 >= x1 or y0 >= y1: continue
        u = (np.arange(x0, x1) + .5) / S + X0 - sx
        v = sy - ((np.arange(y0, y1) + .5) / S + Y0)
        u, v = np.meshgrid(u, v)
        a = M[2, 2]
        b = M[0, 2] * u + M[1, 2] * v
        cc = M[0, 0] * u * u + 2 * M[0, 1] * u * v + M[1, 1] * v * v - 1
        disc = b * b - a * cc
        hit = disc > 0
        if not hit.any(): continue
        w = (-b + np.sqrt(np.where(hit, disc, 0))) / a
        z = dz + w
        sub = depth[y0:y1, x0:x1]
        win = hit & (z > sub)
        if not win.any(): continue
        sub[win] = z[win]
        pts = np.stack([u[win], v[win], w[win]], 1) @ M
        nrm[y0:y1, x0:x1][win] = pts / np.linalg.norm(pts, axis=1)[:, None]
        rgb[y0:y1, x0:x1][win] = col
        gl[y0:y1, x0:x1][win] = gloss
    return depth, nrm, rgb, gl

def blur(a, r):
    for ax in (0, 1):
        acc = a.copy()
        for k in range(1, r + 1):
            acc += np.roll(a, k, ax) + np.roll(a, -k, ax)
        a = acc / (2 * r + 1)
    return a

def shade(depth, nrm, rgb, gl, mask, ground_y):
    m = mask.astype(float)
    n = blur(nrm * m[..., None], 2)                           # hide loft banding
    n /= np.maximum(np.linalg.norm(n, axis=2), 1e-6)[..., None]
    ndl = n @ LIGHT
    diff = np.clip((ndl + .35) / 1.35, 0, 1)
    lit = .40 + .78 * diff
    # soft contact occlusion: darker where neighbours sit in front
    dz = np.where(mask, depth, 0)
    avg = blur(dz * m, 5) / np.maximum(blur(m, 5), 1e-6)
    ao = 1 - np.clip((avg - dz) * .22, 0, .30)
    yy = (np.arange(H) / S + Y0)[:, None]
    fall = 1 - .14 * np.clip((yy - (ground_y - 22)) / 22, 0, 1)
    spec = np.clip(n @ HALF, 0, 1) ** 18 * gl * 110
    rim = np.clip(1 - np.abs(n[..., 2]), 0, 1) ** 3 * np.clip(n[..., 0] + .2, 0, 1) * 38
    out = rgb * (lit * ao * fall)[..., None] + spec[..., None] + rim[..., None] * np.array([.8, .9, 1.0])
    return np.clip(out, 0, 255)

def down(col, mask):
    a = mask.astype(float)
    def box(x): return x.reshape(CH * RES, SS, CW * RES, SS, *x.shape[2:]).mean((1, 3))
    al = box(a)
    pm = box(col * a[..., None])
    c = pm / np.maximum(al, 1e-6)[..., None]
    # faint dark edge keeps figures readable on the plaza floor
    edge = np.clip(1 - al, 0, 1)
    c *= (1 - .45 * edge)[..., None]
    return np.dstack([c, al * 255]).round().astype(np.uint8)

LAYERS = dict(body=body, hair=hair, top=top, bottom=bottom, shoes=shoes, headwear=headwear,
              accessory=accessory, held=held, bag=bag, face=face, wrist=wrist)
CLIPS = [('idle', 4), ('walk', 8), ('sit', 4), ('talk', 4), ('wave', 6)]
SHARED = ['held-deck', 'held-teddy', 'held-flowers', 'held-present', 'held-tote', 'bag-satchel',
          'bag-backpack', 'face-glasses', 'face-shades', 'wrist-watch', 'wrist-silver']

def manifest():
    jobs = []
    broad = ['body-light', 'body-deep', 'hair-short', 'hair-spiky', 'hair-auburn', 'hair-ash', 'top-blue', 'top-teal',
             'top-wine', 'top-gold', 'top-violet', 'top-olive', 'top-white', 'npc-suit', 'guest-white-top',
             'bottom-denim', 'bottom-shorts', 'bottom-pants', 'guest-white-bottom', 'shoes-red', 'shoes-teal',
             'shoes-normal', 'shoes-slippers', 'guest-white-shoes', 'head-cap', 'head-gold', 'head-navy']
    slim = ['body-light', 'body-brown', 'hair-short', 'hair-pony', 'hair-copper', 'hair-brunette', 'top-white',
            'top-teal', 'top-wine', 'top-indigo', 'top-rose', 'top-singlet', 'bottom-black', 'bottom-denim',
            'shoes-brown', 'shoes-normal', 'shoes-slippers', 'accessory-apron', 'accessory-emerald', 'held-cup']
    for build, names in (('broad', broad), ('slim', slim)):
        for n in names + SHARED:
            kind = n.replace('guest-white-', '').replace('npc-suit', 'top').split('-')[0]
            kind = {'head': 'headwear'}.get(kind, kind)
            if kind == 'shoe': kind = 'shoes'
            jobs.append((build, kind, n))
    return jobs

def occluder(build, P, kind):
    sk = 'body-light'
    prims = list(body(P, sk))
    if kind in ('bag', 'wrist', 'accessory', 'held'):           # also hide behind clothing
        prims += top(P, 'top-blue') if kind != 'wrist' else []
        prims += bottom(P, 'bottom-denim')
    return prims

def sheet(job):
    build, kind, name = job
    img = np.zeros((CH * RES * 8, CW * RES * 26, 4), np.uint8)
    for row in range(8):
        yaw = row * math.pi / 4
        col_i = 0
        for clip, n in CLIPS:
            for f in range(n):
                P = pose(build, clip, f, n)
                d, nr, rgb, gl = raster(LAYERS[kind](P, name), P, yaw)
                mask = d > -1e8
                colour = shade(d, nr, rgb, gl, mask, P['ground'][1])
                if kind != 'body':
                    od = raster(occluder(build, P, kind), P, yaw)[0]
                    slack = 1.0 if kind in ('top', 'bottom', 'shoes') else .35
                    mask = mask & (d >= od - slack)
                y, x = row * CH * RES, col_i * CW * RES
                img[y:y + CH * RES, x:x + CW * RES] = down(colour, mask)
                col_i += 1
    path = os.path.join(OUT, build, name + '.png')
    os.makedirs(os.path.dirname(path), exist_ok=True)
    Image.fromarray(img, 'RGBA').save(path, optimize=True)
    return path

if __name__ == '__main__':
    with Pool() as p:
        done = p.map(sheet, manifest(), chunksize=1)
    print(len(done), 'sheets written to', OUT)
