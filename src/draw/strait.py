"""Across the water and down the hill: the Asian shore, the bridge, the strait, and Rumeli Hisarı below the terrace."""
from sheet import *
from green import *

SHORE = 213
SHORE_ROOMS = range(64, 88)      # families of windows over there that go dark at different hours
QUAY, DECK_LAMPS = 90, 91


def water(s): s.layer = 20; s.area(yy >= SHORE, 5, 'water')


def hills(s, place):
    x = np.arange(W); s.layer = 10; r = np.random.default_rng(1453)
    line = lambda pts, rough, step, seed: curve(pts, x) + rough * (noise(x / step, .5, seed) - .5) * 2 + rough * .5 * (noise(x / 3.1, 2.5, seed) - .5)
    one = line([(0, 188), (120, 184), (240, 190), (352, 194), (430, 190), (520, 185), (640, 187), (760, 192), (860, 196), (960, 194)], 1.2, 31, 3)
    two = line([(0, 197), (90, 193), (200, 199), (330, 203), (410, 202), (470, 196), (540, 191), (620, 193), (700, 198), (800, 202), (900, 199), (960, 200)], 1.5, 23, 7)
    three = line([(0, 204), (150, 206), (300, 208.5), (430, 208), (462, 205), (500, 199), (560, 197), (640, 201), (720, 205), (830, 207), (960, 205)], 1.4, 17, 9)
    white_ = 1. if winter() else .22
    for ridge, tone, seed, white in ((one, 1.2, 5, 0), (two, 3.4, 11, .36 * white_), (three, 5.8, 13, .40 * white_)):
        mask = (yy >= np.round(ridge)[None, :]) & (yy < SHORE); n = noise(xx / 15., yy / 2.6, seed) * .62 + noise(xx / 4.8, yy / 1.7, seed + 1) * .38; edge = yy < np.round(ridge)[None, :] + 1
        q = np.where(n > 1 - white, 9.6 + tone * .28, np.where(n < .30, tone + 1.3, tone)) if white else np.full((H, W), tone); q = np.where(edge & (white > 0), 10.4 + tone * .2, q)
        s.area(mask, flat(q, mask, (1, 3), 1), 'far', 0, noise(xx / 3., yy / 2., seed + 3))

    def lights(X, Y, w, h, every=2, chance=.7):
        for j in range(0, h, 2):
            for i in range(0, w, every):
                if r.random() < chance: s.put(X + i, Y + j, r.uniform(9.4, 12.6), 'glow', room=int(r.choice(SHORE_ROOMS)), dark=3.4)

    # houses on the slopes: mostly a white roof and one or two windows
    for _ in range(150):
        X = int(r.integers(0, W)); top = three[X] if r.random() < .72 else two[X]; Y = int(r.uniform(min(top + 3, 208), 210)); w = int(r.integers(3, 6)); h = int(r.integers(2, 4))
        s.box(X, Y - h, w, h, r.uniform(3.2, 6.4), 'far', rel=.6); s.box(X, Y - h - 1, w, 1, 12.2 if winter() else 8.8, 'far', rel=.8); lights(X + 1, Y - h + 1, w - 1, 1, 2, .62)
    # the wooden mansions along the shore stand shoulder to shoulder, each in a colour of its own
    X = 0; paints = [('white', 5.6), ('cream', 5.4), ('trim', 5.8), ('red', 4.6), ('white', 6.2), ('brick', 5.), ('trim', 5.4), ('wood', 5.2), ('white', 5.4)]; k = 0
    while X < W:
        w = int(r.integers(7, 15)); h = int(r.integers(5, 9))
        if r.random() < .78 and not 444 <= X + w / 2 <= 476:
            mat, q = paints[k % len(paints)]; k += 1; y0 = SHORE - 1 - h
            s.box(X, y0, w, h, q, mat, rel=.5); s.box(X, y0 + h - 1, w, 1, q - 1.8, mat, rel=.3)
            for j, inset in enumerate((-1, 0, 2)):
                if w - 2 * inset > 1: s.box(X + inset, y0 - 1 - j, w - 2 * inset, 1, ((10.4, 11.6, 12.4) if winter() else (7.4, 8.6, 9.6))[j], 'far', rel=.8)
            s.box(X, y0 - 1, w, 1, 4.4, 'tile', rel=.4); lights(X + 1, y0 + 1, w - 1, h - 1, 2, .56)
            if k % 3 == 0: place['columns'].append([X + 1 + 2 * int(r.integers(0, w // 2)), SHORE, .62, int(r.integers(14, 26)), 0])
        elif not 444 <= X + w / 2 <= 476:
            for i in range(w): s.box(X + i, SHORE - 2 - int(2.6 * n1((X + i) / 2.6, .5, 77) + 1), 1, 5, 6.6, 'far', rel=.3)
        X += w + int(r.integers(0, 3))
    # Anadolu Hisarı, small, at the mouth of its stream
    for X, w, h in ((446, 6, 5), (452, 9, 11), (461, 5, 7), (466, 9, 4)):
        s.box(X, SHORE - 1 - h, w, h, 6.4, 'fort', rel=.5)
        for i in range(0, w, 2):
            s.put(X + i, SHORE - 2 - h, 6.6, 'fort')
            if winter(): s.put(X + i, SHORE - 3 - h, 11.6, 'far')
    s.warm((xx >= 446) & (xx < 475) & (yy > 199) & (yy < SHORE) & s.is_('fort'), 1.1 + (yy - 200) * .17, 5)
    s.box(0, SHORE - 1, W, 1, 4.6, 'trim', rel=.4)
    for X in range(5, W, 11): s.put(X, SHORE - 2, 12.4, 'glow', room=QUAY, dark=5)
    for X in (356, 389, 422, 433, 455, 488): place['columns'].append([X, SHORE, .5, 18, 0])


def bridge(s, place):
    """The second one, seen from the European side: the near tower tall, the far one small, the road running into the hill over there."""
    s.layer = 14; near, far = (376.5, 159.), (469., 181.)
    def road(x): return float(np.interp(x, [0, 376, 469, 522], [180., 196.4, 203., 205.6])) - (1.5 * math.sin(math.pi * (x - 376) / 93) if 376 < x < 469 else 0)
    def rope(x):
        if x < near[0]: return near[1] + (near[0] - x) * (road(258) - near[1]) / (near[0] - 258)
        if x > far[0]: return far[1] + (x - far[0]) * .66
        u = (x - near[0]) / (far[0] - near[0]); return near[1] + (far[1] - near[1]) * u + 26.5 * 4 * u * (1 - u) * (1 - .10 * (u - .5))
    for x in range(258, 508):      # the cables, and what hangs from them between the towers
        y = rope(x)
        if y >= road(x) - 1: continue
        for j in range(int(round(y)), int(round(rope(x + 1) if rope(x + 1) > y else y)) + 1): s.put(x, j, 8.4, 'bridge', rel=.6)
        place['cable'].append([x, int(round(y))])
    x, step = near[0] + 7, 7.2
    while x < far[0] - 3:
        for j in range(int(round(rope(x))) + 1, int(road(x))): s.put(x, j, 4.6, 'bridge', rel=.3)
        x += step; step *= .955
    for x in range(0, 516):
        y = int(round(road(x)))
        for j, q in enumerate((9.6, 6.2, 3.4) if x < 470 else (8.6, 4.4)): s.put(x, y + j, q, 'bridge', rel=.6)
        place['deck'].append(y)
        if x % 9 == 4: s.put(x, y - 2, 12.8, 'glow', room=DECK_LAMPS, dark=5)
    def tower(cx, top, foot, leg, gap, beams):
        for side in (0, 1):
            x0 = int(cx - (leg * 2 + gap) / 2 + side * (leg + gap))
            for y in range(int(top), foot):
                for i in range(leg): s.put(x0 + i, y, 8.2 - 1.6 * i, 'bridge', 1.4 * (i / max(1, leg - 1) * 2 - 1), .6)
        for y, h in beams: s.box(int(cx - (leg * 2 + gap) / 2) + leg, y, gap, h, 7., 'bridge', rel=.5); s.box(int(cx - (leg * 2 + gap) / 2) + leg, y + h, gap, 1, 3.4, 'bridge')
        s.box(int(cx - (leg * 2 + gap) / 2), int(top) - 1, leg * 2 + gap, 1, 11.4 if winter() else 7.6, 'snow' if winter() else 'trim', rel=.8); place['beacons'].append([round(cx), int(top) - 3])
    tower(near[0], near[1], SHORE + 3, 3, 6, ((161, 3), (178, 2), (201, 3))); tower(far[0], far[1], SHORE, 2, 4, ((183, 2), (194, 1), (206, 1)))
    s.box(366, SHORE + 1, 22, 3, 5., 'trim', rel=.4); s.box(366, SHORE, 22, 1, 11. if winter() else 5.8, 'snow' if winter() else 'trim', rel=.7)


def masonry(s, x0, x1, y0, y1, tone, seed, mat='stone', high=2, turn=0., long=(3, 8)):
    """Courses of hewn stone from the ground up. Few stones differ, or the wall would be louder than its windows."""
    r = np.random.default_rng(seed); y = y1
    while y > y0:
        h = high + int(r.random() < .35); x = x0 - int(r.integers(0, 4))
        while x < x1:
            w = int(r.integers(*long)); k = r.random(); q = tone + (-1.2 if k < .15 else 1. if k > .86 else -.45 if k < .36 else 0.); rel, joint = r.random(), r.random() < .5
            for j in range(h):
                for i in range(w):
                    if x0 <= x + i < x1 and y - 1 - j >= y0: s.put(x + i, y - 1 - j, q - (.7 if joint and j == 0 else 0.) - (.6 if joint and i == w - 1 else 0.), mat, turn, .2 + .6 * rel)
            x += w
        y -= h


def fortress(s, place):
    glow = np.zeros((H, W)); s.layer = 52

    def merlons(x, y, w, turn=0.):      # battlements with snow on every tooth
        for i in range(w):
            if i % 4 < 3:
                s.box(x + i, y - 3, 1, 3, 6.6, 'fort', turn)
                if winter(): s.put(x + i, y - 4, 11.8, 'snow', turn, .8)

    def tower(cx, top, base, half, seed, light=5.2):
        for y in range(top - 3, top + 2):      # one looks down on its platform
            for i in range(-half, half + 1):
                if (i / (half + .5)) ** 2 + ((y - top + 1) / 2.6) ** 2 < 1: s.put(cx + i, y, 9.6 if winter() else 8.2, 'snow' if winter() else 'fort', 0, .5)
        r = np.random.default_rng(seed); tint = {}
        for i in range(-half, half + 1):
            u = i / (half + .6); round_ = math.sqrt(1 - u * u); arc = math.asin(u) * half
            for y in range(top, base):
                v = (y - top) / (base - top); course = (y + seed) // 3; stone = int((arc + 400 + (course % 2) * 2.5 + course * 1.7) // 5); q = tint.setdefault((course, stone), r.choice([-1.1, -.5, 0, 0, 0, .3, .9]))
                s.put(cx + i, y, 5.4 + 1.9 * round_ + q - (.6 if (y + seed) % 3 == 0 else 0), 'fort', 2.9 * u, .25 + .5 * r.random())
                glow[y, max(0, min(W - 1, cx + i))] = light * 1.42 * (v ** .8) * (.30 + .70 * max(0., math.cos((u + .22) * 1.5)))
        merlons(cx - half, top + 1, half * 2 + 1)
        for dx, y in ((-half // 3, top + 9), (half // 2, top + 15), (-half // 2, top + 24)):
            if y + 3 < base: s.box(cx + dx, y, 1, 3, 1.2, 'fort'); glow[y:y + 3, cx + dx] = 0

    def wall(points, thick, seed):
        for (xa, ya), (xb, yb) in zip(points, points[1:]):      # it climbs the hill in steps
            n = max(1, abs(yb - ya) // 3); w = (xb - xa) / n
            for k in range(n):
                x0, x1 = int(xa + k * w), int(xa + (k + 1) * w); y = int(round(ya + (yb - ya) * (k + .5) / n)); masonry(s, x0, x1, y, y + thick, 6., seed + k, 'fort', 3)
                merlons(x0, y, x1 - x0)
                for i in range(x0, x1): glow[y:y + thick, i] = np.maximum(glow[y:y + thick, i], np.linspace(.6, 5.4, thick) * (.72 + .28 * math.cos((i - x0) / 6.)))

    wall([(262, 292), (302, 279)], 26, 5); tower(316, 246, 312, 15, 3); wall([(331, 276), (380, 283)], 24, 11); wall([(404, 282), (456, 266)], 28, 23); wall([(490, 268), (512, 272)], 26, 31)
    tower(432, 262, 304, 6, 8, 4.4); tower(392, 254, 316, 13, 14); tower(474, 247, 316, 17, 21); tower(474, 236, 247, 12, 27, 2.6)
    s.warm(s.is_('fort') & (glow > 0) & (yy > 230), glow, 5); s.layer = 53
    for y in range(205, 233): s.put(474, y, 5.4 if y > 206 else 11., 'iron', rel=.6)
    place['flag'] = [475, 207]


def slope(s):
    """Trees between the terrace and the sea. Behind the halls only their tips are seen."""
    grove(s, lambda x: curve([(0, 262), (250, 268), (300, 300), (345, 312), (400, 316), (440, 306), (512, 296), (960, 300)], x), lambda x: curve([(0, 372), (289, 352), (390, 330), (461, 314), (512, 302), (960, 300)], x), -6, 516, 5)
    if not winter():      # the Judas trees of April down the slope, green or gold later
        for x, base, h, r, q in ((70, 300, 44, 22, 3), (150, 292, 40, 20, 11), (236, 304, 42, 22, 5), (282, 318, 34, 17, 9)):
            s.layer = layer(K / (base - RIM)); erguvan(s, x, base, h, r, q)


def behind_the_halls(s):
    r = np.random.default_rng(9)
    for x in (506, 534, 549, 592, 641, 655, 668, 676, 690, 716, 729): s.layer = 58; cypress(s, x + r.integers(-2, 3), 262, int(r.integers(215, 226)), r.uniform(3.4, 5.2), int(r.integers(1, 999)))
    grove(s, lambda x: curve([(500, 236), (640, 236), (680, 229), (812, 232), (840, 224), (960, 220)], x), lambda x: curve([(500, 262), (680, 262), (812, 300), (960, 306)], x), 500, 966, 17, .92, 'rrrc')


def boats(s):
    """Two sailing boats on the strait on a July afternoon, a white triangle each."""
    if season() != 'summer': return
    for bx, by in ((196, 246), (272, 241)):
        s.layer = 24
        for i in range(9): s.put(bx + i, by + 2, 5.6 - .3 * abs(i - 4), 'white', .5, .6); s.put(bx + i, by + 3, 3.8 - .2 * abs(i - 4), 'wood', .4, .5)
        s.box(bx + 4, by - 9, 1, 11, 2.6, 'bark')
        for j in range(8):
            w = j // 2 + 1
            for i in range(w):
                s.put(bx + 3 - i, by - 1 - j, 12.3 - .35 * i, 'white', -.8, .7); s.put(bx + 5 + i, by - 1 - j, 12.3 - .3 * i, 'white', .8, .7)
