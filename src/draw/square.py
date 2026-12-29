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
        mat = 'dry' if season() == 'autumn' else 'grass'; base = {'spring': 8.1, 'summer': 7.7, 'autumn': 7.3}[season()]
        q = flat(base + 1.7 * (wide - .5) + .9 * (fine - .5) - .8 * np.clip((yy - 372) / 48., 0, 1) + 1.6 * (noise(RIGHT / 3.6, AHEAD / 2.6, 42) - .5), land, (2, 7), 2)
        s.area(land, q, mat, 1.8 * (noise((RIGHT + .8) / 9., AHEAD / 6., 3) - wide) * 6, .25 + .6 * fine)
    rough = (noise(RIGHT / 1.1, AHEAD / 1.3, 21) - .5) * .55; hub = np.hypot(AHEAD - HUB[0], RIGHT - HUB[1]); turn = np.arctan2(RIGHT - HUB[1], AHEAD - HUB[0]); paved = np.zeros((H, W), bool); joint = np.zeros((H, W), bool); trod = np.zeros((H, W))
    for path, half in [(p, 1.5) for p in STAR] + [(WALK, 1.45), (ROAD, 3.1)]:
        d, along = way(path); on = (d + rough < half) & land; slab = np.floor(along / (1.7 if half < 2 else 3.4)); joint = np.where(on & ~paved, seams(slab), joint); trod = np.where(on & ~paved, 1 - d / half, trod); paved |= on
    court = (np.hypot(AHEAD - COURT[0], RIGHT - COURT[1]) + rough < COURT[2]) & (AHEAD < 104) & land; joint &= ~court; trod = np.where(court & ~paved, .35, trod); paved |= court
    apron = (AHEAD > 103) & (AHEAD < 116) & (np.abs(RIGHT) < 20) & land; trod = np.where(apron & ~paved, .2, trod); paved |= apron
    round_ = hub + rough * .4 < HUB[2]; ring = np.floor(hub / 2.12).astype(int); spoke = np.floor((turn + math.pi) / (2 * math.pi) * np.where(ring < 1, 1, np.where(ring < 2, 8, np.where(ring < 3, 16, 32)))).astype(int); joint = np.where(round_, seams(ring * 100 + spoke), joint); trod = np.where(round_, .8, trod); paved |= round_
    dust = noise(RIGHT / 1.9, AHEAD / 2.4, 33) * .7 + noise(RIGHT / .7, AHEAD / .9, 34) * .3; quiet = court | (AHEAD > 97.6) & paved
    tone = 5.7 + 1.5 * (noise(RIGHT / 1.6, AHEAD / 1.6, 35) - .5) + .9 * trod - 1.7 * joint + np.where(round_ & (ring >= 3), 3.4, np.where(round_ & (ring == 1), .9, 0))
    tone = np.where(quiet, 6.9 + .8 * (noise(RIGHT / 4., AHEAD / 2., 36) - .5) - 1.1 * joint, tone)
    if winter():
        white = paved & (dust > np.where(quiet, .43, .54) + .26 * trod) & ~(round_ & (ring >= 3)); s.area(paved, np.clip(tone, 2.4, 10), 'pave', 0, .25 + .5 * dust); s.area(white, 8.1 + 2. * (dust - .5), 'snow', 0, .4)
        up, down = np.roll(paved, 1, 0), np.roll(paved, -1, 0); snow = land & ~paved      # the cut edge beyond a path faces us and lies in shade, the near one catches light
        s.area(snow & down, 5.9, 'snow', 0, .15); s.area(snow & np.roll(down, -1, 0) & ~down, 11.8, 'snow', 0, .9); s.area(snow & up & ~down, 12.2, 'snow', 0, .9)
    else:
        s.area(paved, np.clip(tone, 2.4, 10), 'pave', 0, .25 + .5 * dust)
        worn = paved & (trod > .55) & (noise(RIGHT / .7, AHEAD / .7, 44) > .52); s.area(worn, np.clip(tone + 1.2, 2.4, 10.5), 'pave', 0, .5)
        curb = paved & ~np.roll(paved, 1, 0); s.area(land & ~paved & np.roll(paved, -1, 0), 8.9, 'grass' if season() != 'autumn' else 'dry', 0, .3)
        lawn = land & ~paved & (s.m == M[mat]); rr = np.random.default_rng(77); tuft_mat = 'grass' if season() != 'autumn' else 'dry'
        for _ in range(560):      # blades in small clean tufts, now and then a lighter tip
            X, Y = int(rr.integers(246, 936)), int(rr.integers(300, 414))
            if 1 <= Y < H - 2 and 0 <= X < W - 1 and lawn[Y, X] and lawn[Y - 1, X] and lawn[Y + 1, X]:
                base_t = s.a[Y, X]
                s.put(X, Y, base_t + 1.25, tuft_mat, 0, .5); s.put(X + 1, Y - 1, base_t + 1.65, tuft_mat, 0, .5); s.put(X + 1, Y + 1, base_t - .9, tuft_mat, 0, .3)
        for _ in range(26):      # little groups of clover
            X, Y = int(rr.integers(310, 890)), int(rr.integers(318, 402))
            for k in range(int(rr.integers(3, 7))):
                px, py = X + int(rr.normal(0, 1.5)), Y + int(rr.normal(0, .7))
                if 0 <= px < W and 0 <= py < H and lawn[py, px]: s.put(px, py, s.a[py, px] + 1., tuft_mat, 0, .5)
    s.deep = np.where(land, np.clip(250 - 1.2 * AHEAD, 102, 250).astype(int), s.deep); return land, paved


def _lawn_spots(lawns, r, count, x0, x1, y0, y1, rx, ry):
    spots = []
    for _ in range(count * 40):
        if len(spots) >= count: break
        x, y = int(r.integers(x0, x1)), int(r.integers(y0, y1)); w, h = rx(r), ry(r)
        if y - h - 2 < 0 or y + h + 3 >= H or x - w - 1 < 0 or x + w + 2 >= W: continue
        if lawns[y - h - 1:y + h + 2, x - w - 1:x + w + 2].mean() < .97: continue
        if any((x - a) ** 2 / (w + 12) ** 2 + (y - b) ** 2 / (h + 7) ** 2 < 1 for a, b, _, _ in spots): continue
        spots.append((x, y, w, h))
    return spots


def _flower_bed_at(s, lawns, r, x, y, w, h, paints, tulip, groups=2):
    for Y in range(y - h - 2, y + h + 3):      # a dark curb of soil, the bed itself a shade darker than the lawn
        for X in range(x - w - 2, x + w + 3):
            if not (0 <= X < W and 0 <= Y < H) or not lawns[Y, X] or s.m[Y, X] != M['grass']: continue
            e = ((X - x) / (w + 1.4)) ** 2 + ((Y - y) / (h + 1.4)) ** 2
            if e > 1.14: continue
            if e > .86: s.put(X, Y, s.a[Y, X] - 1.9, 'grass', 0, .3)
            elif (X * 2 + Y * 3) % 5 < 2: s.put(X, Y, s.a[Y, X] - 2.1, 'grass', 0, .3)
    for j in range(-h + 1, h, 3 if h > 4 else 2):      # planted in rows, one colour band beside the other
        row = (j + h) // 3
        for i in range(-w + 1, w, 2 if tulip else 3):
            if (i / (w + .2)) ** 2 + (j / (h + .6)) ** 2 > 1: continue
            X, Y = x + i + (row % 2), y + j
            if not (0 <= X < W and 1 <= Y < H) or not lawns[Y, X] or s.m[Y, X] != M['grass']: continue
            grp = min(groups - 1, int((i + w) / (2. * w) * groups)); col = paints[grp % len(paints)]
            s.put(X, Y, col[1] + (.25 if row % 2 else 0), col[0], 0, .7)
            if tulip and lawns[Y - 1, X] and s.m[Y - 1, X] == M['grass']: s.put(X, Y - 1, 4.8 + (row % 2) * .5, 'spring', 0, .4)


def _ring_beds(s, lawns, r, paints, count, rx, ry, groups, tulip):
    """Parterre beds on the lawn round the plaza, in the sectors between the paths. Only a sector clear of paths takes a bed."""
    placed, offs = [], []
    for ring_ in (10.2, 13.6, 17.4, 22.):
        for deg in range(8, 360, 13):
            if len(placed) >= count: break
            ang = math.radians(deg); a_, q_ = HUB[0] + ring_ * math.cos(ang), HUB[1] + ring_ * math.sin(ang); x, y = see(a_, q_); x, y = int(round(x)), int(round(y)); w, h = rx(r, ring_), ry(r, ring_)
            if x - w - 2 < 0 or x + w + 3 > W or y - h - 4 < 0 or y + h + 4 > H: continue
            if lawns[y - h - 2:y + h + 3, x - w - 2:x + w + 3].mean() < .985: continue
            if any((x - a) ** 2 + (y - b) ** 2 < (w + 9) ** 2 for a, b in placed): continue
            placed.append((x, y)); _flower_bed_at(s, lawns, r, x, y, w, h, paints[offs.__len__() % len(paints):] + paints[:offs.__len__() % len(paints)], tulip, groups); offs.append(deg)


def _outer_beds(s, lawns, r, paints, count, rx, ry, groups, tulip):
    for _ in range(count * 30):
        if len(_outer_beds.done) >= count: break
        x, y = int(r.integers(330, 880)), int(r.integers(332, 400)); w, h = rx(r), ry(r)
        if x - w - 2 < 0 or x + w + 3 > W or y - h - 4 < 0 or y + h + 4 > H: continue
        if lawns[y - h - 2:y + h + 3, x - w - 2:x + w + 3].mean() < .985: continue
        if any((x - a) ** 2 + (y - b) ** 2 < (w + 10) ** 2 for a, b in _outer_beds.done): continue
        _outer_beds.done.append((x, y)); _flower_bed_at(s, lawns, r, x, y, w, h, paints, tulip, groups)


def _leaf_drift(s, lawns, paved, r, ax, ay, mat, count, rx=19, ry=7):
    pal = [(mat, 9.8), (mat, 9.0), (mat, 8.6), (mat, 10.2), ('gold', 9.2), ('ember', 9.0), ('wood', 8.2), ('gold', 8.0)] if mat != 'bloom' else [('bloom', 11.0), ('bloom', 10.2), ('bloom', 9.4), ('white', 12.2), ('spring', 8.6), ('bloom', 11.6)]
    for _ in range(max(8, count // 4)):      # each dab is a small cluster of leaves, not a stray pixel
        a = r.uniform(0, 2 * math.pi); d = abs(r.normal(0, .42)); X = int(ax + math.cos(a) * d * rx); Y = int(ay + 2 + math.sin(a) * d * ry)
        col = pal[int(r.integers(len(pal)))]; n = int(r.integers(2, 4))
        for k in range(n):
            xx, yy = X + k, Y + (1 if k == n - 1 else 0)
            if 0 <= xx < W and 0 <= yy < H and (lawns[yy, xx] or paved[yy, xx]): s.put(xx, yy, col[1] - .3 * k + r.uniform(-.2, .2), col[0], 0, .6 + .3 * (k == 0))
    for _ in range(max(2, count // 75)):      # a small pile where the wind left them
        X, Y = int(ax + r.normal(0, rx * .32)), int(ay + 2 + r.normal(0, ry * .32))
        for j in range(-2, 2):
            for i in range(-3, 4):
                if (i / 3.5) ** 2 + (j / 1.9) ** 2 <= 1 and 0 <= X + i < W and 0 <= Y + j < H and (lawns[Y + j, X + i] or paved[Y + j, X + i]):
                    col = pal[(i + j) % len(pal)]; s.put(X + i, Y + j, col[1] + r.uniform(-.25, .25), col[0], 0, .65)


def _bloom(s, lawns, r, x, y, mat, tone):
    """A small upright flower: a two-pixel cup of petals with a lit edge, a shaded lower petal, a stem and a leaf."""
    if not (1 <= x < W - 2 and 4 <= y < H - 3) or not lawns[y, x]: return
    if lawns[y + 3, x + 1]: s.put(x + 1, y + 3, 5.4, 'spring', 0, .35)
    if r.random() < .45 and lawns[y + 2, x - 1]: s.put(x - 1, y + 2, 4.4, 'green', 0, .4)
    s.put(x, y, tone + 1.1, mat, 0, .82); s.put(x + 1, y, tone + .2, mat, 0, .76)
    s.put(x, y + 1, tone - .35, mat, 0, .7); s.put(x + 1, y + 1, tone - 1.1, mat, 0, .62)


def _spring_drift(s, lawns, r, cx, cy, rx, ry, col, seed, dense=.75, accent=None, fringe=True):
    """One colour in an irregular mound of leaves: a full, clean bed of flowers rather than dots sprinkled on grass."""
    mat, tone = col
    for Y in range(int(cy - ry * 1.45) - 1, int(cy + ry * 1.45) + 2):
        for X in range(int(cx - rx * 1.30) - 1, int(cx + rx * 1.30) + 2):
            if not (0 <= X < W and 0 <= Y < H) or not lawns[Y, X] or s.m[Y, X] != M['grass']: continue
            nx, ny = (X - cx) / rx, (Y - cy) / ry; d = nx * nx + ny * ny
            wob = .14 * (n1(X / 3.3, Y / 2.4, seed) - .5) + .10 * (n1(X / 7.1, Y / 4.1, seed + 5) - .5)
            if d > 1.45: continue
            if fringe and d > .80 and d < 1.10 + wob: s.put(X, Y, s.a[Y, X] - .65, 'grass', 0, .3)
            if d <= .93 + wob:
                v = max(0., 1 - d / .96); t = 4.9 + 1.9 * v + 1.0 * (n1(X / 1.9, Y / 1.4, seed + 3) - .5) + .4 * (n1(X / 5.0, Y / 3.4, seed + 11) - .5)
                s.put(X, Y, t, 'green', 0, .5)
                if n1(X / 2.0, Y / 1.8, seed + 7) > .64: s.put(X, Y, t + 1.15, 'spring', 0, .42)      # sunlit leaf tips
    for k in range(max(2, int(rx * ry * dense / 4.2))):
        a = r.uniform(0, 2 * math.pi); rad = math.sqrt(r.uniform(0, 1)) * .78
        bx, by = cx + math.cos(a) * rad * rx, cy + math.sin(a) * rad * ry
        use_accent = accent is not None and r.random() < .16; m2, t2 = accent if use_accent else (mat, tone)
        for _ in range(int(r.integers(3, 7))):
            fx = int(round(bx + r.normal(0, 2.2))); fy = int(round(by + r.normal(0, 1.15)))
            if .5 < fy < H - 5 and 2 < fx < W - 3 and lawns[fy, fx] and s.m[fy, fx] in (M['green'], M['spring'], M['grass'], M['bloom'], M['red'], M['white'], M['gold']):
                _bloom(s, lawns, r, fx, fy, m2, t2 + r.uniform(-.35, .45))


def season_dress(s, land, paved):
    """Flowers of spring, daisies of summer, fallen leaves of autumn: after the ground and under the trees."""
    r = np.random.default_rng(4242); lawns = land & ~paved & (yy > 298) & (yy < 412) & (s.deep >= 104)
    if season() == 'spring':
        # Cool white and pale lilac in the shade of the two weeping trees, kept clear of their trunks.
        for (a_, q_, side, sd, col) in ((66.6, 31.6, -1, 31, ('cream', 11.8)), (63.4, -17.6, 1, 37, ('bloom', 10.4))):
            x, y = see(a_, q_); _spring_drift(s, lawns, r, x + side * 13, y + 2, 15, 4.5, col, sd, .55)
        # Each end of the bench gets its own colour: red tulips on the left, butter-yellow on the right.
        _spring_drift(s, lawns, r, 318, 401, 13, 4.9, ('red', 10.2), 41, .78)
        _spring_drift(s, lawns, r, 406, 399, 9, 3.9, ('gold', 10.3), 43, .72)
        # Broad single-colour drifts on the open lawn: blush, ivory, red, and gold.
        placed = []; beds = [(( 0, 0), 0, 0, 0, 0)]
        for k, (mat_, tone_, acc_, sd) in enumerate((('bloom', 10.4, None, 51), ('cream', 11.3, None, 58), ('red', 10.2, None, 65), ('gold', 10.3, None, 72))):
            for _ in range(80):
                x, y = int(r.integers(380, 830)), int(r.integers(330, 396)); rx = int(r.integers(15, 22)); ry = int(r.integers(4, 6))
                if x - rx - 2 < 0 or x + rx + 3 > W or y - ry * 2 < 0 or y + ry * 2 + 3 > H: continue
                if lawns[y - ry:y + ry + 1, x - rx:x + rx + 1].mean() < .94: continue
                if any((x - a) ** 2 / (rx + rx2 + 12) ** 2 + (y - b) ** 2 / (ry + ry2 + 9) ** 2 < 1 for a, b, rx2, ry2 in placed): continue
                if abs(x - 318) < rx + 26 and abs(y - 401) < 15: continue
                if abs(x - 406) < rx + 22 and abs(y - 399) < 13: continue
                placed.append((x, y, rx, ry)); _spring_drift(s, lawns, r, x, y, rx, ry, (mat_, tone_), sd, .78 if mat_ == 'cream' else .68, acc_); break
        for (a_, q_, mat_, n_) in ((88, 33, 'bloom', 80), (76.4, 40, 'bloom', 70), (76.5, -31.5, 'bloom', 60)):      # petals under the Judas trees
            px, py = see(a_, q_); _leaf_drift(s, lawns, paved, r, px, py, mat_, n_, rx=13, ry=5)
    elif season() == 'summer':
        paints = [('white', 12.4), ('cream', 11.8), ('white', 12.0), ('gold', 11.0)]
        _ring_beds(s, lawns, r, paints, 6, lambda r, ring: int(4 + ring * .28), lambda r, ring: max(2, int((4 + ring * .28) * r.uniform(.32, .42))), 2, False)
    elif season() == 'autumn':
        for (a, q, mat, n) in ((66.6, 31.6, 'gold', 240), (63.4, -17.6, 'ember', 230), (88, 33, 'gold', 170), (76.4, 40, 'ember', 160), (76.5, -31.5, 'gold', 160)):
            x, y = see(a, q); _leaf_drift(s, lawns, paved, r, x, y, mat, n)
        for _ in range(30):      # a few carried onto the paths and the plaza
            X, Y = int(r.integers(246, 936)), int(r.integers(300, 416)); col = [('gold', 9.4), ('ember', 9.0), ('gold', 8.4), ('ember', 8.6)][int(r.integers(4))]
            if 0 <= X < W and 0 <= Y < H and paved[Y, X] and r.random() < .6:
                s.put(X, Y, col[1], col[0], 0, .55); s.put(X + 1, Y, col[1] - .5, col[0], 0, .5)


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
        mat, base_t, hi = leaf_color(seed)
        for row, (dy, wid, rad_k) in enumerate(((0.10, .74, .30), (0.30, .94, .34), (0.52, .88, .32))):
            for k in range(5):
                u = (k - 2) / 2 * wid; rad = r * rad_k + (k % 2) * 1.4
                puff(s, cx + u * r, top + h * dy + 4, rad, h * .135, seed + row * 10 + k, mat, base_t - row * .28 + (0.25 if k % 2 else 0), hi)
        for k, u in ((0, -.86), (1, .86)):
            puff(s, cx + u * r, base - h * .33, r * .20, h * .10, seed + 80 + k, mat, base_t - .7, hi * .9)
    s.wind = None


COUPLE_MAN = [
    "...HHHH....", "..HHHHHH...", "..HHHHHH...", "..HHSSSS...", "..HSSSSS...", "..HSeSeS...", "..HSSSSS...", "..HsSSSs...", "...sSSs....", "...SSSS....",
    "..CCCCCC...", ".CCLLCCCC..", ".CCCCCCCC..", "CCcCCCCCC..", "CCcCCCCCC..", "CCcCCCCcC..", "CCcCCCCcC..", "CCcCCCCcS..", "CCcCCcCcSS.", "cCcCCcCcS..",
    "CCcCCCCcC..", ".CCCCCCC...", ".JJJJJJJJ..", "..JJJJJJJ..", "..JJJ..JJ..", "..JJJ..JJ..", "..JJJ..JJ..", "..JJJ..JJ..", "..JJJ..JJ..", "..JJJ..JJ..",
    "..JJj..jJ..", "..DDD..DD..", "..DDD..DD.."]
COUPLE_GIRL = [
    "...HHHH.....", "..HHHHHH....", ".HHhHHhhH...", "HHhHHHHHhHH.", "HHhHSSSSHHH.", "HHhSSSSSSHh.", "HHSSSSeSeSH.", "HHhSSSSSSHH.", "HHhSSSSmSHH.", ".HHhSSSSHH..",
    ".HHHHHHHH...", "..RRRRRR....", ".RRRYYRRRR..", "RRRRRRRRRRR.", "RRrRRRRRRrR.", "RRrRRRRRRrR.", "RRrRRRRRrRR.", "RRrRRRRRrRR.", "SrRRRRrRRRR.", "sRrRRRrRRRR.",
    ".RRRRRRRRR..", "..JJJJJJJ...", ".JJJJJJJJJ..", ".JJJ..JJJ...", "..JJJ.JJJ...", "..JJJ.JJJ...", "..JJJ.JJJ...", "..JJJ.JJJ...", "..JJJ.JJJ...", "..JJJ.JJJ...",
    "..JJj.jJJ...", "..DDD.DDD...", "..DDD.DDD..."]
COUPLE_KEY = {'.': None, 'H': (2.3, 'ink'), 'h': (4.1, 'ink'), 'k': (5.4, 'ink'), 'S': (11.8, 'brick'), 's': (10.2, 'brick'), 'e': (0.8, 'ink'), 'm': (8.0, 'red'),
              'C': (4.6, 'slate'), 'c': (3.0, 'slate'), 'L': (6.3, 'slate'), 'R': (7.0, 'cloth'), 'r': (5.4, 'cloth'), 'Q': (8.6, 'cloth'), 'Y': (11.6, 'cream'),
              'J': (3.1, 'slate'), 'j': (4.8, 'slate'), 'D': (1.0, 'ink')}


def seated_couple(s, top_x, top_y):
    """Two students sitting close on the bench in autumn: a dark-haired young man and a girl with a cloud of black curls, hands touching."""
    for rows, x0 in ((COUPLE_MAN, top_x), (COUPLE_GIRL, top_x + 10)):
        for j, row in enumerate(rows):
            for i, ch in enumerate(row):
                k = COUPLE_KEY.get(ch)
                if not k: continue
                tone, mat = k; s.put(x0 + i, top_y + j, tone, mat, rel=.6 if mat in ('brick', 'cream') else .45)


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
        for j in range(4):      # a blue and cream checked blanket on the left seat, so the ginger cat has a cool ground to lie on
            for i in range(21):
                check = (i // 3 + j) % 3 == 0
                s.put(x + 2 + i, y - 12 + j, (11.7 - .3 * j) if check else (6.3 - .45 * j), 'white' if check else 'slate', rel=.4)
        for j in range(1, 5):      # the shallow dent the sleeper makes
            for i in range(1, 21):
                if ((i - 10.5) / 10.5) ** 2 + ((j - 2.2) / 2.3) ** 2 <= 1: s.put(x + 1 + i, y - 12 + j, s.a[y - 12 + j, x + 1 + i] - 1.4, 'slate', 0, .3)
        seated_couple(s, x + 25, y - 33)
        s.box(x + 52, y - 4, 12, 1, 6.2, 'iron', rel=.7); s.box(x + 52, y - 3, 12, 1, 4.2, 'iron', rel=.5)
        s.box(x + 54, y - 2, 2, 4, 3.6, 'iron', rel=.4); s.box(x + 60, y - 2, 2, 4, 3.6, 'iron', rel=.4)
        place['cat'] = [x + 1, y - 9]; place['tea'] = [x + 56, y - 2]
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
    for a, q, rx, ry, k in ((105, 24.6, 9, 5, 1), (102.6, 31, 8, 4.4, 2), (99.6, 41.5, 7, 4, 3), (99.6, 48, 9, 5, 4), (105.4, 8.6, 7, 3.6, 5), (105.6, -9.4, 8, 4, 6), (94, 22.6, 8, 4.6, 7), (77.4, 5.6, 14, 5.4, 8), (69, 30., 10, 5, 9), (88, -22.5, 9, 4.6, 10), (60.5, -29, 13, 6, 11), (57.4, 36, 14, 7, 12), (84.2, 51, 10, 6, 13)): stand(a, q, lambda x, y, rx=rx, ry=ry, k=k: shrub(s, x, y, rx, ry + 1.5, k * 13, .26))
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
    for ahead, right, cols in ((97.3, 31.5, ('cream', 'red')), (97.8, 43.5, ('cream', 'white'))):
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
