"""The two halls across the square: Hamlin (1871, slate mansard, nine bays) and Albert Long (1891, the one with the clock)."""
from sheet import *
from strait import masonry
from green import puff

# Rooms: 1 to 36 are Hamlin's, bay by bay from the ground floor up. The rest belongs to Albert Long and the small lights.
HALL, GABLE, MIDDLE, LOWER, CLOCK, PORCH, KIOSK = 40, 41, 42, 43, 44, 45, 46
KINDS = ('lamp', 'curtain', 'books', 'reader', 'plant', 'fairy', 'desk')


def lit(kind, i, j, w, h, seed):
    """What one sees of a room by lamp light, from outside and across a square."""
    v = j / max(1, h - 1); q = 12.6 - 3.2 * v
    if kind == 'curtain': q = 12.8 - 2.4 * v if 0 < i < w - 1 else 7.6 - 1.4 * v
    elif kind == 'books' and v > .52: q = (6.2, 9.4, 5., 10.4, 7.4)[(i * 2 + j + seed) % 5]
    elif kind == 'reader':
        c = w // 2 + (seed % 2); r = abs(i - c)
        if v > .72 and r <= 1 or .48 < v <= .72 and r == 0: q = 3.4
    elif kind == 'plant' and v > .58 and (i + j + seed) % 3: q = 4.4 if i < w * .6 else q
    elif kind == 'fairy' and j < 3: q = 14 if (i + j * 2) % 3 == 0 else 8.6
    elif kind == 'desk': q = 13.4 if v > .62 and i >= w - 2 else 8.8 - 2. * abs(v - .7)
    return q


def window(s, x, y, w, h, room, kind='lamp', arch=False, bars=(.45,), post=True, trim=12.2, sill=True, snow=True, seed=0):
    """An opening in the wall with its pale surround. x, y is the upper left cell of the pane."""
    for j in range(-1, h):      # surround, then the pane, so that an arch keeps its corners in stone
        for i in (-1, w): s.put(x + i, y + j, trim - .7 - (1.1 if (j // 2) % 2 else 0), 'trim', rel=.7)
    for i in range(-1, w + 1): s.put(x + i, y - 1, trim + .4, 'trim', rel=.8)
    if arch:
        for i in range(0 if w > 4 else 1, w if w > 4 else w - 1): s.put(x + i, y - 2, trim + .6, 'trim', rel=.8)
    for j in range(h):
        for i in range(w):
            if arch and j == 0 and i in (0, w - 1): s.put(x + i, y + j, trim, 'trim', rel=.7); continue
            frame = post and w > 3 and i == w // 2 or any(j == int(h * b) for b in bars)
            sheen = 6.4 if (i + j + seed) % 9 < 2 else 4.6 - 1.6 * j / h
            if frame: s.put(x + i, y + j, 4.6, 'glow', room=room, dark=2.2)
            else: s.put(x + i, y + j, lit(kind, i, j, w, h, seed) - (1.6 if j == 0 else 0), 'glow', room=room, dark=sheen - (1.8 if j == 0 else 0))
    if sill:
        for i in range(-1, w + 1): s.put(x + i, y + h, trim + .8, 'trim', rel=.6)
        if snow and winter():
            for i in range(-1, w + 1):
                if (i * 7 + seed) % 5 or i in (0, 1): s.put(x + i, y + h - (1 if (i + seed) % 4 == 1 and 0 <= i < w else 0), 12.2, 'snow', rel=.8)
    area = (xx >= x - 2) & (xx < x + w + 2) & (yy >= y - 3) & (yy <= y + h + 2) & s.is_('trim', 'stone', 'snow', 'slate'); s.warm(area, np.where(yy >= y + h, 2.6, 1.5), 15, room)


def quoins(s, x, y0, y1, side, tone=11.4, long=5, short=3):
    """Dressed corner stones, long and short by turns. side 1 grows to the right."""
    k = 0
    for y in range(y1 - 3, y0 - 3, -3):
        w = long if k % 2 else short; k += 1
        for j in range(3):
            if y + j < y0: continue
            for i in range(w): s.put(x + i * side, y + j, tone - (1.7 if j == 2 else 0) - (.8 if i == w - 1 else 0) + .5 * ((k * 5) % 3 - 1), 'trim', rel=.6)


def band(s, x0, x1, y, tone=12., h=2, snow=False):
    s.box(x0, y, x1 - x0, h, tone, 'trim', rel=.7); s.box(x0, y + h, x1 - x0, 1, 4.4, 'stone', rel=.3)
    if snow: load(s, x0, x1, y - 1, 1.2, y * 3)


def load(s, x0, x1, y, deep, seed, tone=12.6, mat='snow'):
    """Snow along an edge: a soft upper line, a blue underside. y is the lowest row."""
    if not winter(): return
    for x in range(int(x0), int(x1)):
        end = min(x - x0, x1 - 1 - x); d = max(1, int(round(deep * (.62 + .76 * n1(x / 6.5, y * .37, seed)) * min(1., .55 + end / 4.))))
        for j in range(d): s.put(x, y - j, tone - 2.6 * (1 - j / max(1, d - 1)) if d > 1 else tone, mat, rel=.3 + .6 * j / d)


def hamlin(s, place):
    s.layer = layer(113); r = np.random.default_rng(1871); X0, X1, FOOT, EAVE = 511, 657, 300, 251; bays = [520, 536, 552, 568, 584, 600, 616, 632, 648]
    masonry(s, X0, X1, EAVE, FOOT, 7.1, 1871, 'stone', 2, 0, (3, 8)); s.box(X0, FOOT - 3, X1 - X0, 3, 5.2, 'stone', rel=.4)
    for x in (X0 + 18, X1 - 19): s.box(x, EAVE, 1, FOOT - EAVE, 4.2, 'stone', rel=.2)      # the corner pavilions step forward
    band(s, X0, X1, 286, 10.6, 1); band(s, X0, X1, 269, 10.2, 1)
    for x, side in ((X0, 1), (X0 + 17, -1), (X1 - 18, 1), (X1 - 1, -1)): quoins(s, x, EAVE + 2, FOOT, side, long=4, short=2)
    for b, cx in enumerate(bays):
        pick = lambda: KINDS[int(r.integers(len(KINDS)))]; mid = b == 4; w = 9 if mid else 5; x = cx - w // 2
        if not mid: window(s, cx - 2, 291, 5, 7, 1 + b, pick(), True, (.5,), sill=False, seed=b * 3, trim=10.6)
        window(s, x, 273, w, 11, 10 + b, pick(), True, (.36,), seed=b * 5 + 1); window(s, x, 255, w, 12, 19 + b, pick(), False, (.33,), seed=b * 7 + 2)
        place['rooms'] += [[1 + b, cx, 294], [10 + b, cx, 278], [19 + b, cx, 261], [28 + b, cx, 243]] if not mid else [[10 + b, cx, 278], [19 + b, cx, 261], [28 + b, cx, 243]]
    # the cornice: dentils, a pale moulding, snow
    for x in range(X0 - 2, X1 + 2): s.put(x, EAVE, 9.6 if x % 3 else 4.6, 'trim', rel=.6); s.put(x, EAVE - 1, 12.6, 'trim', rel=.7); s.put(x, EAVE - 2, 11.2, 'trim', rel=.7)
    # slate mansard with standing seams; the corner pavilions rise above it
    s.layer += 1
    def mansard(x0, x1, y0, y1, lean, seed):
        for y in range(y0, y1):
            v = (y - y0) / (y1 - y0); a = x0 + lean * (1 - v); b = x1 - lean * (1 - v)
            for x in range(int(round(a)), int(round(b))):
                seam = (x - x0) % 5 == 0; patch = n1(x / 7., y / 3.4, seed)
                if winter() and patch > .70 - .16 * v: s.put(x, y, 10.4 + 2.2 * (patch - .6) * 4, 'snow', rel=.6)
                else: s.put(x, y, 7.2 - 1.7 * v - (1.5 if seam else 0) + .8 * (n1(x / 5., y / 1.4, seed + 1) - .5), 'slate', 1. * ((x - (x0 + x1) / 2) / (x1 - x0)), .3 + .4 * patch)
    mansard(X0 + 17, X1 - 17, 236, EAVE - 2, 0, 5); s.box(X0 + 17, 235, X1 - X0 - 34, 1, 10.4, 'slate', rel=.6); load(s, X0 + 16, X1 - 16, 234, 3.4, 71); load(s, X0 - 2, X1 + 2, EAVE - 3, 1.6, 73)
    for x0, x1 in ((X0 - 1, X0 + 19), (X1 - 19, X1 + 1)): mansard(x0, x1, 229, EAVE - 2, 3, x0); s.box(x0 + 3, 228, x1 - x0 - 6, 1, 11., 'slate', rel=.6); load(s, x0 + 2, x1 - 2, 227, 3.2, x0)
    s.layer += 1
    for b, cx in enumerate(bays):      # dormers with round hoods
        w, h, y = (7, 8, 239) if b == 4 else (4, 8, 239); w += b in (0, 8); x = cx - w // 2
        for i in range(-2, w + 2): s.box(x + i, y - 1, 1, h + 2, 10.8 if -1 <= i <= w else 6., 'trim', rel=.6)
        for j, inset in enumerate((-2, -1, 1)): s.box(x + inset, y - 2 - j, w - 2 * inset, 1, 11.6, 'trim', rel=.8)
        window(s, x, y, w, h, 28 + b, KINDS[int(r.integers(len(KINDS)))], True, (.4,), seed=b, sill=False, trim=11.4); load(s, x - 2, x + w + 2, y - 3, 1.4, b + 90); load(s, x, x + w, y - 4, 1.6, b + 91)
    # chimneys
    s.layer = layer(118)
    for x, y, w, h, mat, q in ((562, 222, 4, 13, 'iron', 8.6), (567, 224, 3, 11, 'iron', 7.4), (606, 220, 7, 14, 'brick', 6.6)):
        for j in range(h):
            for i in range(w):
                if s.deep[y + j, x + i] <= s.layer: s.put(x + i, y + j, q - (.9 if (j % 2 == 0 and mat == 'brick') else 0) - 1.6 * i / w, mat, 1.2 * (i / (w - 1) * 2 - 1), .5)
        s.box(x - 1, y - 1, w + 2, 1, 8.4, 'trim', rel=.6); load(s, x - 1, x + w + 1, y - 2, 1.5, x)
    place['smoke'] = [609, 216]
    porch(s, place)


def porch(s, place):
    """The small yellow porch everybody remembers."""
    s.layer = layer(109); x0, x1, foot = 575, 594, 302
    for y in range(284, foot):
        for x in range(x0, x1): s.put(x, y, 9.6 - 1.4 * (y - 284) / 18 + (.7 if (x + y * 3) % 7 == 0 else 0), 'cream', 1.4 * ((x - 584) / 9.), .5)
    for j, inset in enumerate((-1, 0, 2, 5)): s.box(x0 + inset, 283 - j, x1 - x0 - 2 * inset, 1, 11.8 - j * .3, 'cream', rel=.7)
    load(s, x0 - 1, x1 + 1, 282, 1.6, 3); load(s, x0 + 2, x1 - 2, 281, 1.8, 4); load(s, x0 + 5, x1 - 5, 280, 2, 5)
    for y in range(288, foot):      # an arched double door with a lit fanlight
        for x in range(579, 590):
            if y == 288 and x in (579, 580, 588, 589) or y == 289 and x in (579, 589): continue
            if y < 292: s.put(x, y, 12.6 - .7 * (y - 288) if x % 3 else 6, 'glow', room=PORCH, dark=5)
            else: s.put(x, y, 6.4 if x == 584 else 8.2 - .9 * ((x - 579) % 5 == 2) - (1.4 if y == 292 else 0), 'wood', rel=.4)
    for x in (582, 586): s.box(x - 1, 294, 2, 3, 11., 'glow', room=PORCH, dark=4)
    s.box(x0 - 2, foot, x1 - x0 + 4, 1, 11.4, 'trim', rel=.6); s.box(x0 - 3, foot + 1, x1 - x0 + 6, 1, 9.6, 'trim', rel=.5)
    if season() == 'spring':      # wisteria over the porch
        for k, x in enumerate((578, 585, 592)): puff(s, x, 279 + (k % 2), 5.6, 3.0, 60 + k, 'bloom', 5.2 + .3 * (k % 2), 2.6, gap=.14)
        for k, x in enumerate((579, 584, 588, 593)):
            for j in range(2 + k % 2): s.put(x + j % 2, 282 + j, 6.2 - .4 * j, 'bloom', 0, .6)
    elif season() == 'summer':
        for k, x in enumerate((577, 585, 593)): puff(s, x, 279 + (k % 2), 5.8, 3.0, 60 + k, 'green', 5.2 + .2 * (k % 2), 2.4, gap=.14)
    elif season() == 'autumn':
        for k, x in enumerate((578, 585, 592)): puff(s, x, 279 + (k % 2), 5.6, 2.9, 60 + k, ('gold', 'ember', 'gold')[k], 4.9 + .2 * (k % 2), 2.5, gap=.14)
    for x in (576, 592): s.box(x, 289, 1, 1, 3.4, 'iron'); s.box(x, 290, 1, 2, 14, 'glow', room=PORCH, dark=6); place['porch'].append([x, 291])


def albert(s, place):
    r = np.random.default_rng(1891); stone = 7.7; s.layer = layer(110)
    # the brick lantern in the middle of the roof looks over the ridge
    for y in range(228, 250):
        for x in range(757, 783): s.put(x, y, 6.8 - (1. if y % 2 else 0) + .8 * n1(x / 2.1, y / 1.3, 8) - (.9 if x % 8 == 0 else 0), 'brick', 1.4 * ((x - 770) / 13.), .5)
    s.box(756, 230, 28, 1, 9.6, 'brick', rel=.7)
    for x in range(757, 783, 6): s.box(x, 225, 3, 3, 7.4, 'brick', rel=.6); load(s, x, x + 3, 224, 1.5, x)
    load(s, 757, 783, 227, 1.1, 12)
    # the flank one sees from here
    for x in range(669, 684):
        ahead = 460 * 22.9 / (x + .5 - 585); foot = int(round(208 + K / ahead)); eave = int(round(208 + (K - F * 10.8) / ahead)); course = 3.9 * 107 / ahead
        for y in range(eave, foot):
            k = int((foot - y) / course * 1.6); s.put(x, y, 5.2 + (.8 if (x // 3 + k) % 3 == 0 else -.4 if (x // 2 + k * 2) % 5 == 0 else 0), 'stone', -1.6, .4)
        for up, q in ((.0, 9.4), (.4, 9.), (6.4, 9.2), (10.4, 10.4)): s.put(x, int(round(208 + (K - F * up) / ahead)) - 1, q, 'trim', -1., .6)
        if x in (672, 673, 677, 678): 
            for y in range(int(eave + 9), int(eave + 21)): s.put(x, y, 11.5 - .3 * (y - eave - 9), 'glow', room=HALL, dark=4.)
    # left wing
    s.layer = layer(107); X0, X1, FOOT, EAVE = 683, 740, 305, 259
    masonry(s, X0, X1, EAVE, FOOT, stone, 91, 'stone', 2, 0, (3, 7)); s.box(X0, FOOT - 2, X1 - X0, 2, 9.8, 'trim', rel=.5)
    band(s, X0, X1, 287, 11.8, 2); band(s, X0, X1, 263, 11., 1); quoins(s, X0, EAVE, FOOT, 1, 12.)
    for c in (698, 723):
        for k, x in enumerate((c - 8, c + 2)):
            for j in range(266, 287, 3): s.box(x - 3 + (1 if (j // 3) % 2 else 0), j, 12 - (2 if (j // 3) % 2 else 0), 2, 12.2, 'trim', rel=.7)
            window(s, x, 267, 6, 18, HALL, ('lamp', 'curtain')[k], True, (.30, .66), seed=x); window(s, x, 291, 6, 9, LOWER, KINDS[int(r.integers(7))], False, (.45,), seed=x + 1, trim=11.4)
    for x in range(X0 - 2, X1): s.put(x, EAVE, 10.8 if x % 4 < 2 else 5, 'trim', rel=.5); s.put(x, EAVE - 1, 12.8, 'trim', rel=.7)
    # roof: tiles in rows, snow lying in broad patches so that enough red looks through
    def tiles(x0, x1, y0, y1, left, right, seed, lie=.60):
        for y in range(y0, y1):
            v = (y - y0) / max(1, y1 - y0 - 1); a, b = x0 + left * (1 - v), x1 - right * (1 - v)
            for x in range(int(round(a)), int(round(b))):
                snow = n1(x / 10.5, y / 4.6, seed) + .24 * (1 - v) ** 3 + (.30 if y >= y1 - 2 else 0) - .07
                if winter() and snow > lie: s.put(x, y, 11.2 + 2. * min(1., (snow - lie) * 4) - (1.6 if n1(x / 10.5, (y + 1) / 4.6, seed) < lie - .02 else 0), 'snow', rel=.7)
                else: s.put(x, y, 7.6 - .8 * v - (1.6 if (y - y0) % 2 else 0) + (.7 if (x + y // 2 * 2) % 4 == 0 else 0) + ((.5 if y == y1 - 1 else 0.) if not winter() else 0.), 'tile', rel=.3 + .5 * n1(x / 3., y / 2., seed + 2))
    tiles(X0 - 3, X1 + 6, 243, EAVE - 1, 12, 0, 23); load(s, X0 + 9, 752, 242, 1.6, 31); load(s, X0 - 4, X1 + 4, EAVE - 2, 1.5, 33)
    for x in (701, 727): s.box(x, 238, 5, 6, 7.4, 'stone', rel=.5); s.box(x - 1, 237, 7, 1, 10.6, 'trim', rel=.6); load(s, x - 1, x + 6, 236, 1.6, x)
    # the gable wing
    s.layer = layer(103.5); X0, X1, FOOT, EAVE, PEAK, MIDX = 773, 824, 308, 260, 235, 798
    edge = lambda x: PEAK + abs(x - MIDX) * (EAVE - PEAK) / 25.5; kept = ('a', 'b', 'm', 'rel', 'heat', 'family', 'room', 'deep', 'sway'); before = {n: getattr(s, n).copy() for n in kept}
    masonry(s, X0, X1, EAVE - 25, FOOT, stone, 17, 'stone', 2, 0, (3, 7)); wall = (xx >= X0) & (xx < X1) & (yy < np.round(edge(xx)) + 1) & (yy >= EAVE - 25)
    for n in kept: getattr(s, n)[wall] = before[n][wall]      # above the gable there is whatever stood there before
    return X0, X1, FOOT, EAVE, PEAK, MIDX, edge


def gable(s, place, box):
    X0, X1, FOOT, EAVE, PEAK, MIDX, edge = box; s.layer = layer(103.5)
    s.box(X0, FOOT - 2, X1 - X0, 2, 9.8, 'trim', rel=.5); quoins(s, X1 - 1, EAVE, FOOT, -1, 12.); quoins(s, X0, EAVE, FOOT, 1, 11.6, 4, 2)
    band(s, X0, X1, 287, 11.8, 2); band(s, X0, X1, 270, 11.6, 1)
    for y in range(246, 270):      # the tall window in three parts under one arch
        half = 13 if y > 255 else 13 * math.sqrt(max(0., 1 - ((256 - y) / 11.) ** 2)) + .5
        for x in range(int(round(MIDX - half)), int(round(MIDX + half)) + 1): s.put(x, y, 12.4 - (.8 if (y // 2 + x) % 3 == 0 else 0), 'trim', rel=.7)
    for x, y0, w in ((787, 254, 5), (795, 249, 7), (805, 254, 5)): window(s, x, y0, w, 268 - y0, GABLE, ('curtain', 'lamp', 'curtain')[(x > 790) + (x > 800)], True, (.30, .62), seed=x, trim=12.6, snow=x == 795)
    for k, x in enumerate((786, 796, 806)): window(s, x, 274, 5, 11, MIDDLE, ('books', 'reader', 'plant')[k], False, (.36,), seed=x); window(s, x, 292, 5, 11, LOWER, ('desk', 'lamp', 'books')[k], False, (.4,), seed=x + 2, trim=11.4)
    for x in range(X0 - 2, X1 + 2):      # raking cornice: white edge, tiles, snow
        y = int(round(edge(x))); turn = 1.2 if x > MIDX else -1.2
        s.put(x, y + 2, 5, 'stone', rel=.2); s.put(x, y + 1, 12.8, 'trim', rel=.7); s.put(x, y, 13.2 if x % 2 else 10.4, 'trim', rel=.7); s.put(x, y - 1, 7.4, 'tile', turn, .5)
        if winter(): s.put(x, y - 2, 11.6, 'snow', turn, .7); s.put(x, y - 3, 13., 'snow', turn, .9)
        else: s.put(x, y - 2, 6.6, 'tile', turn, .4); s.put(x, y - 3, 7.8, 'tile', turn, .5)
    # the clock block stands before the ridge
    s.layer = layer(103); X0, X1, TOP = 744, 774, 245
    for x in range(739, 744):
        ahead = 460 * 35.8 / (x + .5 - 585)
        for y in range(TOP + 1, int(208 + K / ahead)): s.put(x, y, 5. + (.7 if (x + y // 2 * 3) % 7 == 0 else 0), 'stone', -1.6, .4)
        s.put(x, 288, 9.4, 'trim', -1, .5); s.put(x, 264, 9.4, 'trim', -1, .5)
    masonry(s, X0, X1, TOP, FOOT, 7.9, 44, 'stone', 2, 0, (3, 7)); s.box(X0, FOOT - 2, X1 - X0, 2, 9.8, 'trim', rel=.5)
    for x, side in ((X0, 1), (X1 - 1, -1)): quoins(s, x, TOP + 2, FOOT, side, 12.2, 4, 3)
    band(s, X0 - 1, X1 + 1, 287, 12., 2); band(s, X0 - 1, X1 + 1, 264, 12.4, 2, True)
    for x in range(738, X1 + 2): s.put(x, TOP - 1, 13., 'trim', rel=.7); s.put(x, TOP, 11.4, 'trim', rel=.6); s.put(x, TOP + 1, 4.6 if x % 3 else 9.6, 'trim', rel=.4)
    load(s, 738, X1 + 2, TOP - 2, 3.2, 1891)
    for x in (753, 760): window(s, x, 269, 4, 15, HALL, 'lamp', True, (.34, .68), post=False, seed=x)
    for x in (750, 757, 764): window(s, x, 292, 3, 11, LOWER, 'lamp', False, (.4,), post=False, seed=x, trim=11.4)
    cx, cy = 758, 255      # the clock: pale ring, lit face; its hands are put in by the clock of the scene
    for y in range(cy - 7, cy + 8):
        for x in range(cx - 7, cx + 8):
            d = math.hypot(x - cx, y - cy)
            if d < 5.4: s.put(x, y, 13. - .28 * d, 'glow', room=CLOCK, dark=11.4)
            elif d < 7.3: s.put(x, y, 13.4 if d < 6.5 else 9.4, 'trim', .5 * (x - cx) / 7., .8)
    for x, y in ((cx, cy - 5), (cx, cy + 5), (cx - 5, cy), (cx + 5, cy)): s.put(x, y, 6., 'glow', room=CLOCK, dark=4.)
    place['clock'] = [cx, cy]; s.warm((np.hypot(xx - cx, yy - cy) < 13) & s.is_('stone', 'trim', 'snow'), 3.4 - .24 * np.hypot(xx - cx, yy - cy), 15, CLOCK)


def kiosk(s, place):
    """A wooden hut for coffee between the hall and the terrace. Its sign bears the year the college was founded."""
    s.layer = layer(103); x0, x1, foot = 474, 501, 311
    s.box(x0 + 1, 297, x1 - x0 - 2, foot - 297, 6.2, 'wood', rel=.5)
    for x in range(x0 + 1, x1 - 1, 3): s.box(x, 297, 1, foot - 297, 4.4, 'wood', rel=.3)
    for y in range(299, 305):      # the hatch: shelves, cups, somebody in an apron is put in later
        for x in range(x0 + 4, x1 - 9): s.put(x, y, 12.8 - .5 * (y - 299) if y != 301 or x % 3 else 6.4, 'glow', room=KIOSK, dark=3)
    s.box(x0 + 3, 305, x1 - x0 - 11, 1, 10.6, 'wood', rel=.8); s.box(x1 - 7, 300, 4, 10, 8.6, 'wood', rel=.5); s.box(x1 - 6, 301, 2, 3, 12, 'glow', room=KIOSK, dark=3)
    for k, x in enumerate(range(x0 + 2, x1 - 7)):      # striped awning
        for j in range(3): s.put(x, 296 + j, (9.4 if j < 2 else 7.6), 'red' if (k // 3) % 2 == 0 else 'white', rel=.6)
        if (k // 3) % 2 == 0: s.put(x, 299, 7., 'red', rel=.4)
    s.box(x0 + 3, 288, 21, 7, 2.6, 'wood', rel=.4)
    digits = {'1': '010110010010111', '8': '111101111101111', '6': '111100111101111', '3': '111001111001111'}
    for k, d in enumerate('1863'):
        for n, bit in enumerate(digits[d]):
            if bit == '1': s.put(x0 + 6 + k * 4 + n % 3, 289 + n // 3, 13.4, 'glow', room=KIOSK, dark=11)
    s.box(x0 - 1, 295, x1 - x0 + 2, 1, 5, 'wood', rel=.5); load(s, x0 - 2, x1 + 2, 294, 2.6, 63); load(s, x0 + 2, x0 + 25, 287, 1.9, 64)
    place['kiosk'] = [x0 + 11, 304]; s.warm((np.abs(xx - 487) < 20) & (yy > 293) & (yy < 313) & s.is_('wood', 'red', 'white', 'snow'), 3.4 - .13 * np.abs(xx - 485), 15, KIOSK)


def vines(s):
    """Ivy on the foot of the walls after the snow has gone: dark green with lighter growing tips, some leaves turned in autumn."""
    if winter(): return
    for cx, cy, rx, ry, seed in ((516, 298, 6, 14, 3), (652, 299, 5, 11, 5), (673, 301, 4, 16, 7), (686, 303, 7, 7, 9), (819, 305, 4, 9, 11), (742, 302, 5, 8, 13)):
        for i in range(-rx, rx + 1):
            u = i / (rx + .5); q = max(0., 1 - u * u); h = ry * math.sqrt(q) * (.8 + .3 * n1(i / 3.1, 1.3, seed))
            for y in range(int(cy - h), cy + 1):
                v = (y - (cy - h)) / max(1., h); x = cx + i
                if not (0 <= x < W and 0 <= y < H): continue
                if s.m[y, x] not in (M['stone'], M['brick'], M['slate']): continue
                if n1(i / 1.8, y / 2.2, seed + 8) < .18: continue
                tone = (3.5 if season() == 'spring' else 3.0) + 1.6 * v + .7 * (n1(i / 1.6, y / 1.5, seed) - .45) - .6 * abs(u); mat = 'leaf'
                if season() == 'autumn' and n1(i / 3., y / 2.5, seed + 11) > .56: mat = 'gold' if seed % 2 else 'ember'; tone -= .3
                s.put(x, y, tone, mat, 1.6 * u, .3 + .5 * v)
