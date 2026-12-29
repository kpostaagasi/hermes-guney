"""The square itself. Its star of paths follows the footways of OpenStreetMap (© OpenStreetMap contributors), seen from a window of Anderson Hall."""
from sheet import *
from green import *
from halls import load

HUB = (70.05, .1, 7.2)      # metres ahead, metres to the right, radius
STAR = [[(70, 0), (54.2, 8.9), (29.1, 24.)], [(70, 0), (66.4, 7.9), (39.9, 61.2)], [(70, 0), (72.7, 10.4), (73.2, 62.5)], [(70, 0), (72.6, -34.)], [(70, 0), (86.3, -11.2), (100.2, -12.9)], [(54.2, 8.9), (22.8, 10.8)]]
WALK = [(101, -21.5), (96, -24.6), (85.7, -28.), (76.2, -32.2), (72.6, -34.), (60, -33.4), (47.4, -32.3), (40, -26)]      # along the edge of the terrace
ROAD = [(99.4, 75), (99.4, 61.9), (101.2, 20.4), (101.4, 3.3), (100.6, -12.9), (100.9, -21.5)]
COURT = (97.5, 37., 13.4)      # the half circle in front of the clock
EDGE = [(0, 372), (289, 352), (390, 330), (461, 314), (512, 302), (524, 297), (960, 292)]
LAMPS = [      # metres ahead, to the right, family, reach in metres, power
    (63.6, -4.6, 1, 4.6, 1.), (76.6, 3.6, 1, 4.2, .9), (74.2, -7.4, 1, 3.8, .8), (65.2, 7.4, 1, 4.4, .9),
    (91.5, -13.6, 2, 4.6, .9), (75.6, 25.5, 2, 4.4, .9), (74.8, -21.5, 2, 4.2, .85), (56.4, 13.4, 2, 4., .9),
    (97.6, 9.5, 3, 5., .8), (96.4, 23.4, 3, 5., .85), (95.6, 53., 3, 5.4, .9), (83.6, -30.6, 8, 4.6, .8)]


def way(points):
    """How far each cell lies from a path, and how far along it."""
    dist, along, run = np.full((H, W), 1e9), np.zeros((H, W)), 0.
    for (a0, r0), (a1, r1) in zip(points, points[1:]):
        da, dr = a1 - a0, r1 - r0; long = math.hypot(da, dr); t = np.clip(((AHEAD - a0) * da + (RIGHT - r0) * dr) / long ** 2, 0, 1)
        d = np.hypot(AHEAD - a0 - t * da, RIGHT - r0 - t * dr); near = d < dist; dist = np.where(near, d, dist); along = np.where(near, run + t * long, along); run += long
    return dist, along


def seams(index): return (index != np.roll(index, -1, 0)) | (index != np.roll(index, -1, 1))


def ground(s):
    edge = curve(EDGE, np.arange(W))[None, :]; land = yy >= np.round(edge); wide = noise(RIGHT / 9., AHEAD / 6., 3); fine = noise(RIGHT / 2.7, AHEAD / 2.1, 4)
    if winter():
        q = flat(9.7 + 1.5 * (wide - .5) + .9 * (fine - .5) - .9 * np.clip((yy - 372) / 48., 0, 1), land, (2, 7), 2); crust = noise(RIGHT / .95, AHEAD / .8, 41); q = q + np.where(crust > .80, 1.1, np.where(crust < .17, -1.2, 0))
        s.area(land, q, 'snow', 1.1 * (noise((RIGHT + .8) / 9., AHEAD / 6., 3) - wide) * 6, .25 + .6 * fine)
    else:
        mat = 'dry' if season() == 'autumn' else 'grass'; base = {'spring': 8.1, 'summer': 7.7, 'autumn': 7.55}[season()]
        q = flat(base + 1.7 * (wide - .5) + .9 * (fine - .5) - .8 * np.clip((yy - 372) / 48., 0, 1) + 1.6 * (noise(RIGHT / 3.6, AHEAD / 2.6, 42) - .5) + .45 * np.sin(RIGHT * .34 + AHEAD * .11), land, (2, 7), 2)
        s.area(land, q, mat, 1.8 * (noise((RIGHT + .8) / 9., AHEAD / 6., 3) - wide) * 6, .25 + .6 * fine)
    rough = (noise(RIGHT / 1.1, AHEAD / 1.3, 21) - .5) * .55; hub = np.hypot(AHEAD - HUB[0], RIGHT - HUB[1]); turn = np.arctan2(RIGHT - HUB[1], AHEAD - HUB[0]); paved = np.zeros((H, W), bool); joint = np.zeros((H, W), bool); trod = np.zeros((H, W))
    for path, half in [(p, 1.5) for p in STAR] + [(WALK, 1.45), (ROAD, 3.1)]:
        d, along = way(path); on = (d + rough < half) & land; slab = np.floor(along / (1.7 if half < 2 else 3.4)); joint = np.where(on & ~paved, seams(slab), joint); trod = np.where(on & ~paved, 1 - d / half, trod); paved |= on
    court = (np.hypot(AHEAD - COURT[0], RIGHT - COURT[1]) + rough < COURT[2]) & (AHEAD < 104) & land; joint &= ~court; trod = np.where(court & ~paved, .35, trod); paved |= court
    apron = (AHEAD > 103) & (AHEAD < 116) & (np.abs(RIGHT) < 20) & land; trod = np.where(apron & ~paved, .2, trod); paved |= apron
    round_ = hub + rough * .4 < HUB[2]; ring = np.floor(hub / 2.12).astype(int); spoke = np.floor((turn + math.pi) / (2 * math.pi) * np.where(ring < 1, 1, np.where(ring < 2, 8, np.where(ring < 3, 16, 32)))).astype(int); joint = np.where(round_, seams(ring * 100 + spoke), joint); trod = np.where(round_, .8, trod); paved |= round_
    dust = noise(RIGHT / 1.9, AHEAD / 2.4, 33) * .7 + noise(RIGHT / .7, AHEAD / .9, 34) * .3; quiet = court | (AHEAD > 97.6) & paved
    tone = 5.7 + 1.5 * (noise(RIGHT / 1.6, AHEAD / 1.6, 35) - .5) + .9 * trod - 1.7 * joint + np.where(round_ & (ring >= 3), 3.4, np.where(round_ & (ring == 1), .9, 0))
    if not winter(): tone = tone - .4 * joint + .45 * (((spoke * 7 + ring * 11) % 5) - 2) * round_
    tone = np.where(quiet, 6.9 + .8 * (noise(RIGHT / 4., AHEAD / 2., 36) - .5) - 1.1 * joint, tone)
    if winter():
        white = paved & (dust > np.where(quiet, .43, .54) + .26 * trod) & ~(round_ & (ring >= 3)); s.area(paved, np.clip(tone, 2.4, 10), 'pave', 0, .25 + .5 * dust); s.area(white, 8.1 + 2. * (dust - .5), 'snow', 0, .4)
        up, down = np.roll(paved, 1, 0), np.roll(paved, -1, 0); snow = land & ~paved      # the cut edge beyond a path faces us and lies in shade, the near one catches light
        s.area(snow & down, 5.9, 'snow', 0, .15); s.area(snow & np.roll(down, -1, 0) & ~down, 11.8, 'snow', 0, .9); s.area(snow & up & ~down, 12.2, 'snow', 0, .9)
    else:
        s.area(paved, np.clip(tone, 2.4, 10), 'pave', 0, .25 + .5 * dust)
        rim = paved & (hub > HUB[2] - .95) & (hub < HUB[2] - .15); s.area(rim, 11.6, 'pave', 0, .8)      # a pale stone ring at the edge of the plaza
        inner = paved & (hub < 1.15); s.area(inner, 11.8, 'pave', 0, .7)
        star = paved & (hub > 1.35) & (hub < HUB[2] - 1.1) & (np.abs(np.sin(4 * turn)) < .055); s.area(star, 3.9, 'pave', 0, .5)      # an eight-point inlay
        worn = paved & (trod > .55) & (noise(RIGHT / .7, AHEAD / .7, 44) > .52); s.area(worn, np.clip(tone + 1.2, 2.4, 10.5), 'pave', 0, .5)
        edge = land & ~paved & (np.roll(paved, -1, 0) | np.roll(paved, 1, 0) | np.roll(paved, -1, 1) | np.roll(paved, 1, 1))
        s.a[edge] -= 1.0; s.b[edge] -= 1.0      # grass settles into the shade of the path
        lip = paved & ~np.roll(paved, 1, 0); s.a[lip] += .5; s.b[lip] += .5      # the far lip of the paving catches the light
        lawn = land & ~paved & (s.m == M[mat]); rr = np.random.default_rng(77); tuft_mat = 'grass' if season() != 'autumn' else 'dry'
        for _ in range(260):      # blades in small tufts, several together, now and then a lighter tip
            X, Y = int(rr.integers(246, 936)), int(rr.integers(300, 414))
            for k in range(int(rr.integers(2, 5))):
                px, py = X + int(rr.normal(0, 2.0)), Y + int(rr.normal(0, 1.0))
                if 2 <= py < H - 3 and 1 <= px < W - 2 and lawn[py, px] and lawn[py - 1, px] and lawn[py + 1, px]:
                    bt = s.a[py, px]
                    s.put(px, py, bt + 1.15, tuft_mat, 0, .5); s.put(px + 1, py - 1, bt + 1.55, tuft_mat, 0, .5); s.put(px + 1, py + 1, bt - .85, tuft_mat, 0, .3)
        for _ in range(34):      # little groups of clover, and in autumn a few leaves still green
            X, Y = int(rr.integers(310, 890)), int(rr.integers(318, 402))
            for k in range(int(rr.integers(3, 7))):
                px, py = X + int(rr.normal(0, 1.5)), Y + int(rr.normal(0, .7))
                if 0 <= px < W and 0 <= py < H and lawn[py, px]: s.put(px, py, s.a[py, px] + 1., tuft_mat, 0, .5)
    s.deep = np.where(land, np.clip(250 - 1.2 * AHEAD, 102, 250).astype(int), s.deep); return land, paved


def flower(s, x, y, mat, tone, big):
    """One flower on its stem: a lit petal, a shaded one, and a bit of leaf below."""
    s.put(x, y + 1 + big, 5.6, 'spring', rel=.3); s.put(x, y, tone, mat, rel=.8)
    if big: s.put(x + 1, y, tone - 1.6, mat, rel=.7); s.put(x, y + 1, tone - 2.4, mat, rel=.6); s.put(x + 1, y + 1, tone - 3.4, mat, rel=.5); s.put(x + 1, y + 2, 3.6, 'green', rel=.3)


def border(s, bed, colour, seed, thick):
    """A planted strip: dark leaves with a ragged edge, a line of shade in front, and flowers in staggered rows."""
    leafy = noise(xx / 2.2, yy / 1.5, seed); bed = bed & (noise(xx / 3.1, yy / 1.7, seed + 1) > .16)
    s.area(bed, np.round((3.4 + 3.4 * leafy) / 1.2) * 1.2, 'green', 0, .3 + .3 * leafy); front = np.roll(bed, 1, 0) & ~bed & np.isin(s.m, [M['grass']]); s.a[front] -= 1.6; s.b[front] -= 1.6
    r = np.random.default_rng(seed); taken = np.zeros((H, W), bool)
    for y in range(296, 412):
        near = K / (yy[y, 0] + .5 - RIM); big = int(near < 55); step = 4 if big else 3
        if y % (3 if big else 2): continue
        for x in range(240 + (y // 2 % 2) * (step // 2), 940, step):
            if not bed[y, x] or r.random() > thick: continue
            X = x + int(r.integers(0, 2)); col = colour(X, y)
            if not col or taken[max(0, y - 2):y + 1, X:X + 2].any(): continue
            taken[y, X:X + 2] = True; flower(s, X, y - big, col[0], col[1] + r.uniform(-.5, .5), big)


def leaves(s, chance, ground, colours, seed):
    """Fallen leaves: single ones far apart, more and more towards the places where the wind drops them."""
    r = np.random.default_rng(seed); there = ground & (r.random((H, W)) < chance); patch = noise(xx / 5., yy / 2.4, seed + 1); light = r.uniform(-1.3, 1.3, (H, W))
    shade = np.roll(there, 1, 0) & ground & ~there; s.a[shade] -= .8; s.b[shade] -= .8
    for k, (mat, tone) in enumerate(colours): s.area(there & (patch >= k / len(colours)) & (patch < (k + 1) / len(colours) + (k == len(colours) - 1)), tone + light, mat, 0, .6)


def season_dress(s, land, paved):
    """What the month lays on the ground, under the trees: borders in spring and summer, leaves in autumn."""
    if winter(): return
    lawn = land & ~paved; hub = np.hypot(AHEAD - HUB[0], RIGHT - HUB[1]); turn = np.arctan2(RIGHT - HUB[1], AHEAD - HUB[0]); ring = lawn & (hub > HUB[2] + .7) & (hub < HUB[2] + 2.9); paths = np.minimum.reduce([way(p)[0] for p in STAR])
    under = lambda a, q, wide: np.exp(-(((RIGHT - q) / wide) ** 2 + ((AHEAD - a) / (wide * 1.9)) ** 2))
    trees = ((66.6, 31.6, 3.6), (63.4, -17.6, 3.8), (88, 33, 5.), (76.4, 40, 4.), (76.5, -31.5, 3.8), (90, 63, 6.), (97, -31.4, 5.))
    if season() == 'spring':
        # Tulips round the plaza, one colour between two paths, and along both sides of the path that comes towards us.
        tulips = [('red', 11.), ('gold', 11.6), ('white', 13.), ('bloom', 11.4), ('red', 11.), ('white', 13.), ('gold', 11.6), ('bloom', 11.4)]
        border(s, ring, lambda x, y: tulips[int((turn[y, x] + math.pi) / (2 * math.pi) * 7.99)], 301, .86)
        near = lawn & (AHEAD > 42) & (AHEAD < 57) & (way(STAR[0])[0] > 1.9) & (way(STAR[0])[0] < 2.75); border(s, near, lambda x, y: ('bloom', 11.4) if RIGHT[y, x] < np.interp(AHEAD[y, x], [29, 54, 70], [24, 8.9, 0]) else ('gold', 11.6), 302, .8)
        meadow = lawn & (paths > 3.4) & (hub > HUB[2] + 4); drift = np.clip(noise(xx / 26., yy / 8., 311) - .56, 0, 1); leaves(s, drift * .20, meadow & (s.m == M['grass']), [('white', 10.6), ('cream', 11.), ('cream', 10.2)], 312)
        leaves(s, sum(under(a, q, w) for a, q, w in trees[2:5]) * .34, land, [('bloom', 10.4), ('bloom', 11.8)], 313)
    elif season() == 'summer':
        border(s, ring, lambda x, y: ('white', 13.) if (turn[y, x] * 3) % 2 < 1 else ('cloth', 10.6), 321, .62)      # lavender and white roses
        meadow = lawn & (paths > 3.) & (hub > HUB[2] + 4); drift = np.clip(noise(xx / 22., yy / 7., 331) - .60, 0, 1); leaves(s, drift * .20, meadow & (s.m == M['grass']), [('white', 12.6), ('gold', 11.4)], 332)
    else:
        rust = [('ember', 7.4), ('ember', 9.4), ('gold', 9.4), ('gold', 11.)]
        edge = np.exp(-((paths - 1.7) / .55) ** 2) + np.exp(-((hub - HUB[2] - .3) / .6) ** 2) + np.exp(-((way(WALK)[0] - 1.7) / .6) ** 2); gust_ = np.clip(noise(xx / 15., yy / 5., 341) - .36, 0, 1) * 1.5
        carpet = sum(under(a, q, w * 1.15) for a, q, w in trees); bench_ = np.exp(-(((xx - 366) / 46.) ** 2 + ((yy - 409) / 6.) ** 2))
        leaves(s, np.clip(edge * gust_ * .75 + carpet * .62 + bench_ * .22 + .010, 0, .7), land, rust, 342)


def parapet(s):
    """The low wall one leans on to look at the strait."""
    for x in range(0, 474):
        y = curve(EDGE, x + .5); ahead = K / (y - RIM); h = F * 1.05 / ahead; foot, top = int(round(y)), int(round(y - h)); s.layer = layer(ahead); post = x % 34 < 5; top -= 2 * post
        for j in range(top, foot + 1): s.put(x, j, 6.2 - (1.3 if (x + (j // 2) * 3) % 6 == 0 else 0) - (.9 if j == foot else 0) + .8 * post, 'stone', -.4, .5)
        s.put(x, top, 11., 'trim', rel=.7)
        if winter():
            for j in range(2 + int(n1(x / 6., 1.5, 51) > .45)): s.put(x, top - 1 - j, 10.6 + 1.5 * j, 'snow', rel=.7)


def lamp(s, place, ahead, right, family, reach, power, tall=3.5):
    x, y = see(ahead, right); x, y = int(round(x)), int(round(y)); h = int(round(F * tall / ahead)); s.layer = layer(ahead); r = F * .33 / ahead; thick = 2 if ahead < 40 else 1
    shade_ground(s, x, y + 1, max(3., 3.4 * 4 / ahead * 1.4 + 2), 1.8, 1.)
    s.box(x - 1, y - 2, 2 + thick, 2, 3.4, 'iron', rel=.6); s.box(x, y - h, thick, h - 1, 3.8, 'iron', .8, .7); s.box(x - 1, y - h, 2 + thick, 1, 4.4, 'iron', rel=.6)
    if winter(): s.box(x - 2, y, 4 + thick, 1, 7.4, 'snow', rel=.3)
    top = y - h - r; cx = x + (thick - 1) / 2; R = int(math.ceil(r)) + 1
    for j in range(-R, R + 1):
        for i in range(-R, R + 1 + thick):
            d = math.hypot(x + i - cx, j)
            if d <= r + .35: s.put(x + i, top + j, 14. if d < r * .7 else 12.6, 'glow', room=100 + family, dark=9.4)
    if winter():
        for i in range(-int(r), int(r) + thick): s.put(x + i, top - r - .4, 13., 'snow', rel=.9)
    place['lamps'].append([round(cx, 1), round(top, 1), round(F * reach * .92 / ahead, 1), round(power * .85, 2), family]); place['lit'].append([ahead, right, tall, reach, power, family])


def shine(s, place):
    """Every lamp lights the ground in metres, not in cells, so the pools lie flat; upright things are lit by how far they stand from the globe."""
    deep = s.deep.astype(float); grounded = np.abs(deep - np.clip(250 - 1.2 * AHEAD, 102, 250)) < 1.6; a = np.where(grounded, AHEAD, (250 - deep) / 1.2); right = (xx + .5 - X0) * a / F; up = np.where(grounded, 0, (K - (yy + .5 - RIM) * a) / F); near = s.deep > 101
    for ahead, r, tall, reach, power, family in place['lit']:
        flat_ = np.hypot(a - ahead, right - r); d = np.where(grounded, flat_, np.sqrt(flat_ ** 2 + ((up - tall) * .8) ** 2)); s.warm(near, power * np.where(grounded, 8.6, 6.) / (1 + (d / (reach * .74)) ** 2) ** 1.25 - .55, family)


def weeping(s, cx, base, r, h, seed):
    """The umbrella trees of the lawn: in winter a cage of hanging twigs under snow; in leaf a dome of hanging boughs."""
    rand = np.random.default_rng(seed); s.wind = swings(base, base - h, .5, seed); top = base - h; n = int(r * .95); fork = top + h * .34; shade_ground(s, cx, base, r * 1.1, h * .16)
    for y in range(int(fork), int(base) + 1): w = 2 + (y > base - 3); s.box(cx - 1, y, w, 1, 4.2, 'bark', .9, .5)
    arms = [((k + .5) / n * 2 - 1 + rand.uniform(-.04, .04), rand.uniform(.34, .62), rand.uniform(-1, 1)) for k in range(n)]; roof = lambda u: top + 3 + abs(u) ** 2.4 * h * .27
    for u, long, off in arms:
        for i in range(int(r) + 1):      # the arm bends over ...
            t = i / r; s.put(cx + r * u * t, fork + (roof(u) - fork) * math.sin(t * math.pi / 2) ** .8 + 1.5, 4. - .8 * abs(u), 'bark', 1.6 * u, .4)
        if winter():
            y0, count = roof(u) + 1, int(h * long * (1.12 - .3 * abs(u)))
            for j in range(count):      # ... and lets its twigs hang
                v = j / count; x = cx + r * u * (1 + .05 * math.sin(v * 3)) + off * v
                if n1(j / 2.3, u * 9 + 20, seed) > .16: s.put(x, y0 + j, 3.6 + 2.6 * v, 'bark', 1.8 * u, .3 + .5 * v)
    if winter():
        for i in range(-int(r), int(r) + 1):
            u = i / r; y = roof(u) - 2.4 * n1(i / 4.4, .5, seed); deep = 1 + int(round((4.2 * (1 - abs(u) ** 2.2) + .6) * (.55 + .7 * n1(i / 2.6, 2.5, seed))))
            for j in range(deep): s.put(cx + i, y + j, 12.8 - 3.4 * j / deep, 'snow', 2.2 * u, .9 - .5 * j / deep)
    else:
        mat, tone, hi = leaf_color(seed); R_ = int(r * 1.08)
        for i in range(-R_, R_ + 1):      # curtains of leaves: narrow drapes of uneven length, dark where one hangs behind the next
            u = i / (r * 1.08); roof_ = roof(min(1., abs(u))) - 1.5 + 1.8 * n1(i / 3.6, .5, seed); g = i / 4.2 + .7 * n1(i / 5., 3.5, seed); fold = g - math.floor(g)
            low = roof_ + h * (.50 + .30 * n1(math.floor(g) * 1.7, 9.5, seed)) * (1.05 - .25 * abs(u)) - 4.5 * abs(fold - .5) ** 1.5
            for y in range(int(roof_), int(low) + 1):
                v = (y - roof_) / max(1., low - roof_); q = tone + 5.0 * (1 - v) ** 1.6 * (.75 - .45 * u) + (1.3 if fold < .42 else -1.5 if fold > .82 else 0.) + 1.5 * (n1(i / 1.5, y / 4.5, seed + 4) - .5) - (1.1 if v > .86 else 0)
                s.put(cx + i, y, round(q / 1.2) * 1.2, mat, 1.1 * u, .3 + .5 * (1 - v))
    s.wind = None


HE = """
....kkkkkk.....
...kkKKkkkk....
..kkKKkkkkkk...
..kKkkkkkkkk...
..kkkSkSSkkk...
..kkSSSSSSkk...
..kSSSSSSSSk...
..SSeSSSeSSs...
...SeSSSeSs....
...SSSSSSSs....
...sSSmmSSs....
....SSSSSs.....
.....ssss......
....YYYYYY.....
..LNYyYYYyNn...
.LNNNyYYyNNNn..
.LNNNNYyNNNNn..
LNNNNNYyNNNNNn.
LNNNNnYynNNNNn.
LNNnNNYyNNNnNn.
LNNnNNNnNNNnNn.
LNNnNNNnNNNnNn.
LNNnNNNnNNNnNn.
LNNnNNNnNNNnNn.
.NNNnNNnNNnNNn.
.nNNNNNnNNNNNn.
..TTTTTtTTTTt..
.TTTTTtTTTTTtt.
.UUTTTtUUTTTtt.
.UUTTTtUUTTTtt.
..TTTt..TTTt...
..TTTt..TTTt...
..TTTt..TTTt...
..TTTt..TTTt...
..TTTt..TTTt...
..TTTt..TTTt...
.DDDDd.DDDDd...
.DDDDd.DDDDd..."""
SHE = """
....kkk.kkk.....
..kkkKkkkKkkk...
.kkKkkkKkkkkkk..
.kKkkKkkkkKkkkk.
kkkkkkkkKkkkkkk.
kKkkkSSkSSSkkKkk
kkkkSSSSSSSSkkkk
.kKkSSSSSSSSkKkk
kkkSSeSSSeSSkkkk
kKkSSeSSSeSSkKk.
kkkkbSSSSSbkkkkk
.kKkSSSmmSSkKkkk
kkkkkSSSSSkkkkk.
.kKkkkssSkkKkkk.
..kkkCCCCCCkkk..
...kPCcCCcCPk...
..QPPPCccCPPPp..
.QPPPPPPpPPPPPp.
.QPPpPPPpPPPpPp.
.QPPpPPPpPPPpPp.
.QPPpPPPpPPPpPp.
..PPpPPPpPPPpp..
..PPPPPPpPPPPp..
..PPPPPpPPPPPp..
..PPPPPpPPPPPp..
..QQPPPpQQPPPp..
...JJJj.JJJj....
...JJJj.JJJj....
...JJJj.JJJj....
...JJJj.JJJj....
...JJJj.JJJj....
...JJJj.JJJj....
..DDDDd.DDDDd...
..DDDDd.DDDDd..."""
WORN = dict(k=(1.6, 'ink'), K=(6.4, 'ink'), S=(12.7, 'brick'), s=(10.6, 'brick'), e=(.6, 'ink'), b=(9.4, 'tile'), m=(7.4, 'brick'), N=(5., 'slate'), n=(3.2, 'slate'), L=(7.2, 'slate'), Y=(10.2, 'gold'), y=(8., 'gold'),
            T=(5.6, 'bark'), t=(3.8, 'bark'), U=(7.2, 'bark'), P=(8., 'cloth'), p=(5.6, 'cloth'), Q=(10., 'cloth'), C=(12.2, 'cream'), c=(10., 'cream'), J=(3.4, 'ink'), j=(1.6, 'ink'), D=(6., 'wood'), d=(3.6, 'wood'))


def couple(s, x, ground):
    """Two students on the bench in autumn. He has short black hair and a scarf, she has black curls and leans on his shoulder; they hold hands."""
    for picture_, dx in ((HE, 0), (SHE, 12)):
        rows = picture_.strip('\n').split('\n')
        for j, row in enumerate(rows):
            for i, c in enumerate(row):
                if c in WORN: s.put(x + dx + i, ground - len(rows) + j, *WORN[c], turn=.35 * (i - 7) / 7, rel=.6)
    for i, c in enumerate('nSSSSSp'): s.put(x + 10 + i, ground - 13, *WORN[c], rel=.7)
    for i, c in enumerate('nsSSssp'): s.put(x + 10 + i, ground - 12, *WORN[c], rel=.5)


def bench(s, place, x, y, w=52):
    """The bench of whoever lives here: cleared of snow where the cat sleeps, tea at the other end."""
    s.layer = 243; shade_ground(s, x + w / 2 + 4, y + 3, w * .58, 4.5, 1.5); dim = lambda x0, y0, wide, tall, by: [s.put(i, j, s.a[j, i] - by, 'snow', 0, .2) for j in range(y0, y0 + tall) for i in range(x0, x0 + wide) if s.m[j, i] == M['snow'] and (i + j) % 7]
    if winter(): dim(x + 2, y - 2, w + 2, 4, 2.6)
    for px in (x + 4, x + w - 7):
        s.box(px, y - 24, 3, 25, 3.2, 'iron', .8, .6); s.box(px - 1, y, 6, 2, 3.8, 'iron', rel=.6); s.box(px + 3, y - 8, 2, 9, 2.6, 'iron', rel=.4)
    for top, tall in ((y - 24, 4), (y - 18, 3)):
        for j in range(tall):
            for i in range(w): s.put(x + i, top + j, 9.2 - 1.5 * j + (.8 if (i * 5 + top) % 23 < 6 else 0) - (.9 if (i * 3 + j) % 17 == 0 else 0), 'wood', rel=.6 - .1 * j)
    for j in range(4):
        for i in range(w + 2): s.put(x - 1 + i, y - 12 + j, 10. - .5 * j - (2.2 if j == 2 else 0) + (.6 if (i + j * 9) % 19 < 5 else 0), 'wood', rel=.7)
    s.box(x - 1, y - 8, w + 2, 2, 5.6, 'wood', rel=.4); s.box(x, y - 6, w, 1, 2.6, 'wood', rel=.2)
    for px in (x - 1, x + w - 2): s.box(px, y - 17, 3, 2, 4.6, 'iron', rel=.7); s.box(px + 1, y - 15, 1, 4, 3.4, 'iron', rel=.5)
    load(s, x, x + w, y - 25, 3.4, 77); load(s, x + w - 13, x + w - 1, y - 12, 2.6, 78); load(s, x + 17, x + 23, y - 12, 1.1, 79)
    place['bench'] = [x, y - 12, w]
    if season() == 'autumn':
        for j in range(8):      # a knitted blanket for the cat, hanging over the front of the seat
            for i in range(21 if j < 7 else 0): s.put(x + 1 + i, y - 13 + j, 8.6 - .5 * j - (1.5 if j == 4 else 0) + (.7 if (i + j) % 4 == 0 else 0), 'slate', rel=.5)
        for i in range(0, 21, 2): s.put(x + 1 + i, y - 6, 11.4, 'cream', rel=.4)
        couple(s, x + 23, y + 1)
        s.box(x + 54, y - 10, 9, 1, 11., 'wood', rel=.8); s.box(x + 54, y - 9, 9, 1, 6.6, 'wood', rel=.5)      # a small table for the tea
        for px in (x + 55, x + 61): s.box(px, y - 8, 1, 10, 5.2, 'wood', rel=.4)
        s.box(x + 56, y - 4, 5, 1, 4.6, 'wood', rel=.3); place['cat'] = [x + 1, y - 9]; place['tea'] = [x + 56, y - 9]
    else:
        place['cat'] = [x + 27, y - 9]; place['tea'] = [x + 8, y - 10]


def snowman(s, place, cx, y):
    s.layer = 244
    for cy, r in ((y - 7, 8.4), (y - 19, 6.1), (y - 28, 4.6)):
        for j in range(-int(r + 1), int(r + 1) + 1):
            for i in range(-int(r + 1), int(r + 1) + 1):
                d = math.hypot(i, j)
                if d <= r and cy + j <= y: s.put(cx + i, cy + j, 11.6 - 2.6 * max(0, j / r) - .8 * (d / r) ** 3, 'snow', 2.2 * i / r, .3 + .5 * (1 - j / r) / 2)
    s.box(cx - 5, y - 24, 11, 2, 9., 'red', rel=.6); s.box(cx + 3, y - 22, 3, 7, 8., 'red', .4, .5); s.box(cx + 3, y - 16, 3, 1, 11, 'red')
    s.box(cx - 5, y - 33, 11, 1, 3.6, 'iron', rel=.6); s.box(cx - 3, y - 38, 7, 5, 3., 'iron', .6, .5); s.box(cx - 3, y - 34, 7, 1, 9, 'red'); load(s, cx - 3, cx + 4, y - 39, 1.4, 12)
    for i, j in ((-2, -30), (1, -30), (0, -19), (0, -15), (0, -9)): s.put(cx + i, y + j, 1.4, 'iron')
    s.box(cx - 1, y - 28, 1, 1, 9.6, 'tile'); s.box(cx - 4, y - 28, 3, 1, 9., 'tile'); s.put(cx - 5, y - 28, 10, 'tile')
    for side, dx, dy in ((-1, 12, -8), (1, 11, -6)):
        for i in range(dx): s.put(cx + side * (5 + i), y - 20 + dy * i / dx, 3.8, 'bark', rel=.5)
        s.put(cx + side * (4 + dx), y - 21 + dy, 3.8, 'bark'); s.put(cx + side * (5 + dx), y - 18 + dy, 3.8, 'bark')


def growth(s, place):
    """What stands on the square, from far to near."""
    r = np.random.default_rng(1863); things = []
    def stand(ahead, right, draw): things.append((ahead, right, draw))
    m = lambda ahead, metres: F * metres / ahead
    for a, q, h, w in ((119, 64.5, 15, 2.1), (113, 62.6, 17, 2.4), (107, 64.6, 14, 2.), (101, 68.5, 16, 2.3), (117, 73, 16, 2.3), (108, 78, 15, 2.2)): stand(a, q, lambda x, y, a=a, h=h, w=w: cypress(s, x, y, y - m(a, h), m(a, w), int(a * 7), .60))
    stand(104.5, 14.6, lambda x, y: (spruce(s, x, y, y - 47, 14, 8), place.update(spruce=[round(x), round(y), 47, 14])))
    stand(105.4, -16.9, lambda x, y: spruce(s, x, y, y - 24, 7.5, 14))
    for a, q, rx, ry, k in ((105, 24.6, 9, 5, 1), (102.6, 31, 8, 4.4, 2), (99.6, 41.5, 7, 4, 3), (99.6, 48, 9, 5, 4), (105.4, 8.6, 7, 3.6, 5), (105.6, -9.4, 8, 4, 6), (94, 22.6, 8, 4.6, 7), (77.4, 5.6, 14, 5.4, 8), (69, 30., 10, 5, 9), (88, -22.5, 9, 4.6, 10), (60.5, -29, 13, 6, 11), (57.4, 36, 14, 7, 12), (84.2, 51, 10, 6, 13)): (winter() or k in (7, 8, 9, 10, 12)) and stand(a, q, lambda x, y, rx=rx, ry=ry, k=k: shrub(s, x, y, rx, ry + 1.5, k * 13, .26))
    stand(90, 63, lambda x, y: bare(s, x, y, 74, 31)); stand(97, -31.4, lambda x, y: bare(s, x, y, 52, 12, .6))
    stand(66.6, 31.6, lambda x, y: weeping(s, int(x), y, 23, 29, 5)); stand(63.4, -17.6, lambda x, y: weeping(s, int(x), y, 24, 30, 9))
    if not winter():
        for a_, q_, tall_, half_, k_ in ((88, 33, 54, 31, 4), (76.4, 40, 46, 26, 11), (76.5, -31.5, 40, 24, 7)): stand(a_, q_, lambda x, y, tall_=tall_, half_=half_, k_=k_: erguvan(s, int(x), y, tall_, half_, k_))
    for ahead, right, draw in sorted(things, key=lambda t: -t[0]): s.layer = layer(ahead); x, y = see(ahead, right); draw(x, y)


def front(s, place):
    """Closest to us: the bench, the snowman, and one stone pine that holds the right side of the picture."""
    bench(s, place, 336, 404)
    if winter(): snowman(s, place, 806, 411)
    s.layer = 246; pine(s, 893, 428, 62, 104, 41, -20)
    for x, y, rx, ry, k in ((838, 424, 22, 12, 71), (944, 426, 40, 18, 72), (292, 424, 24, 11, 73)): s.layer = 247; shrub(s, x, y, rx, ry, k, .66)


def summer_court(s):
    """Two cafe parasols on the half circle in front of the clock tower, only in summer."""
    if season() != 'summer': return
    for ahead, right, cols in ((96.6, 25., ('cream', 'red')), (96.2, 44.5, ('cream', 'slate'))):
        x, y = see(ahead, right); x, y = int(round(x)), int(round(y)); s.layer = layer(ahead); shade_ground(s, x + 2, y + 2, 11, 4, 1.1)
        s.box(x - 4, y - 2, 9, 2, 6.2, 'wood', rel=.6); s.box(x - 1, y, 2, 3, 4.0, 'iron')
        for dx in (-7, 7): s.box(x + dx - 1, y - 3, 2, 4, 4.6, 'iron'); s.box(x + dx - 1, y - 5, 2, 2, 6.0, 'wood', rel=.6)
        s.box(x - 1, y - 16, 1, 15, 4.8, 'iron')
        for i in range(-10, 11):
            u_ = i / 10.5; hh = int(round(5.8 * math.sqrt(max(0., 1 - u_ * u_))))
            for j in range(-hh, 1):
                mat = cols[(i // 4) % 2]; tone = (10.8 if j < -hh * .45 else 9.4) + .2 * (i % 2)
                s.put(x + i, y - 14 + j, tone, mat, .6 * u_, .6)
            if i % 3 == 0 and hh > 1: s.put(x + i, y - 13, 9.8, cols[0], 0, .5)      # scalloped hem


def foot_shadows(s):
    """The shade the halls throw on the paving at their feet, to the lower right."""
    if winter(): return
    for x0, x1, y, deep in ((511, 657, 300, 5), (683, 740, 305, 5), (744, 824, 308, 5), (474, 501, 311, 4)):
        for j in range(1, deep + 1):
            for x in range(x0 + 3, x1 + 4):
                if 0 <= x < W and 0 <= y + j < H and s.m[y + j, x] in (M['pave'], M['grass'], M['dry']):
                    s.a[y + j, x] -= 1.15 * (1 - (j - 1) / deep); s.b[y + j, x] -= 1.15 * (1 - (j - 1) / deep)
