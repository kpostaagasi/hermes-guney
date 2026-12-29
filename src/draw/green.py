"""What grows on the hill: cypresses, stone pines, spruces, shrubs, and the broadleaf trees, in the colours of the month."""
from sheet import *


def west(): return season() == 'spring'


def leaf_color(seed=0, evergreen=False):
    """(material, base tone, highlight) for one tree or bush. One colour to a crown, so that trees stay clean shapes and are not confetti."""
    if evergreen: return ('leaf', 3.2 if west() else 2.7, 2.6)
    if west():
        if seed % 9 == 0: return ('bloom', 5.0 + .2 * (seed % 2), 2.9)      # a wild cherry or redbud among the green
        return ('spring', 4.8 + .25 * (seed % 3), 3.0)
    if season() == 'summer': return ('green', 5.3 + .25 * (seed % 3), 3.0)
    pal = [('gold', 4.8), ('ember', 4.6), ('gold', 4.4), ('ember', 4.2), ('gold', 5.0), ('ember', 4.8), ('gold', 4.3)]
    mat, base = pal[seed % len(pal)]; return (mat, base, 3.0)


def swings(base, top, much, seed): return lambda x, y: int(max(0, min(15, 15 * much * (base - y) / max(1, base - top)))) << 4 | (seed * 5 + int(x) // 9) % 16


def puff(s, cx, cy, rx, ry, seed, mat, base, hi=2.8, gap=.10):
    """One cushion of leaves in three clean bands: a lit shoulder, a mid body, a shaded underside; only the outline wobbles."""
    for i in range(-int(rx), int(rx) + 1):
        u = i / (rx + .6); q = max(0., 1 - u * u)
        up = ry * math.sqrt(q) * (.90 + .14 * n1(i / 3.6, 1.5, seed)); low = ry * .34 * q * (.68 + .32 * n1(i / 2.8, 5.5, seed))
        if up < .35: continue
        top, bot = cy - up, cy + low; rt, rb = int(round(top)), int(round(bot))
        for y in range(rt, rb + 1):
            v = (y - top) / max(.8, bot - top)
            if v < .20 and n1(i / 2.7, y / 2.1, seed + 13) < .16: continue      # a little sky through the crown
            if y == rb and q < .55 and (int(abs(i)) + seed) % 3 == 0: continue      # scalloped underside
            if v < .27: t_ = base + hi * (1 - v / .36) + .6 * (1 - abs(u))
            elif v < .78: t_ = base + hi * .30 - 1.0 * max(0., v - .50)
            else: t_ = base - 1.25 - .8 * (v - .78) / .22
            s.put(cx + i, y, t_ - .6 * u, mat, 1.5 * u, .3 + .5 * (1 - v))


def boughs(cx, cy, rx, ry, seed, n=11):
    """Where the boughs of a round crown sit: a broad heart, then smaller ones around it, those further down nearer to us."""
    r = np.random.default_rng(seed); lobes = []
    for k in range(n):
        a = k * 2.39996 + r.uniform(-.3, .3); d = math.sqrt((k + .6) / n) * r.uniform(.86, 1.)
        big = r.uniform(.30, .42) * (1.12 - .3 * d); lobes.append((cx + math.cos(a) * d * rx * .74, cy + math.sin(a) * d * ry * .66, big * rx, big * ry * 1.18))
    return [(cx, cy, rx * .74, ry * .72)] + sorted(lobes, key=lambda b: b[1])


def foliage(s, lobes, seed, mat, base, hi=5.):
    """Leaves in masses. Every bough is lit from the upper left and throws its lower edge into shade, so the crown has depth;
    the leaves show as small clusters along the light, never as single cells."""
    x0, x1 = min(b[0] - b[2] for b in lobes), max(b[0] + b[2] for b in lobes); y0, y1 = min(b[1] - b[3] for b in lobes), max(b[1] + b[3] for b in lobes)
    mx, my, hx, hy = (x0 + x1) / 2, (y0 + y1) / 2, max(1., (x1 - x0) / 2), max(1., (y1 - y0) / 2)
    X0, X1, Y0, Y1 = max(0, int(x0) - 2), min(W, int(x1) + 3), max(0, int(y0) - 2), min(H, int(y1) + 3)
    if X1 <= X0 or Y1 <= Y0: return
    Y, X = np.mgrid[Y0:Y1, X0:X1]; rag = noise(X / 2.4, Y / 1.9, seed + 5) - .5; leafy = noise(X / 2.3 + 7, Y / 1.5, seed + 9) - .5; far = (X - mx) / hx * -.45 + (Y - my) / hy * -.75
    tone, there = np.zeros(X.shape), np.zeros(X.shape, bool)
    for k, (lx, ly, rx, ry) in enumerate(lobes):
        u, v = (X + .5 - lx) / rx, (Y + .5 - ly) / ry; d = np.hypot(u, v); rim = 1 + .42 * rag * min(1., 5. / max(1., rx)) ; on = d < rim
        light = -.50 * u - .80 * v; q = base + hi * (.34 + .42 * light) + 1.1 * far + 2.1 * leafy - np.where((d > rim - .20) & (v > .1), 1.5, 0)
        tone = np.where(on, q, tone); there |= on
    tone = np.round(tone / 1.3) * 1.3      # a few clear steps instead of grain
    for y, x in zip(*np.nonzero(there)):
        u = (x + X0 - mx) / hx; s.put(x + X0, y + Y0, float(tone[y, x]), mat, 1.0 * u, .35 + .4 * max(0., min(1., .5 + .5 * far[y, x])))


def crown(s, cx, cy, rx, ry, seed, mat, base, hi=2.8, n=7):
    """A small crown on the hillside."""
    if mat == 'bloom': foliage(s, boughs(cx, cy, rx, ry, seed, 7), seed, mat, base - .2, 4.4); return
    r = np.random.default_rng(seed); n = max(1, int(n)); pts = [(cy + ry * .16, cx, rx * .58, ry * .56, seed + 1)]
    for k in range(n - 1):
        a = 2 * math.pi * k / (n - 1) + r.uniform(-.22, .22); rad = r.uniform(.58, .82)
        pts.append((cy + math.sin(a) * rad * ry * .52, cx + math.cos(a) * rad * rx * .74, rx * r.uniform(.34, .46), ry * r.uniform(.34, .46), seed + 10 + k))
    if n > 1: puff(s, cx + rx * .10, cy + ry * .24, rx * .82, ry * .68, seed + 99, mat, base - 2.3, .5)
    for py, px, pr_x, pr_y, sd in sorted(pts): puff(s, px, py, pr_x, pr_y, sd, mat, base + r.uniform(-.35, .35), hi)


def cypress(s, cx, base, top, half, seed, snow=.62):
    s.wind = swings(base, top, .55, seed); cold = snow if winter() else 3.; shade_ground(s, cx, base, half * 1.5, max(2., half * .45))
    for y in range(int(top), int(base)):
        v = max(0., (y - top) / (base - top)); w = half * min(1., (v / .30) ** .62) * (1 - .35 * max(0., (v - .8) / .2) ** 2) * (.84 + .30 * n1(y / 4.3, .5, seed)); lean = 1.4 * (n1(y / 19., 3.5, seed) - .5)
        for i in range(-int(w + .5), int(w + .5) + 1):
            u = i / (w + .7); tuft = n1((i + lean) / 2.4 + 9, y / 5.5 - abs(i) * .35, seed)
            if n1(i / 2.1 + 31, y / 3.4 + abs(i) * .4, seed + 7) > cold + .10 * v and tuft > .42: s.put(cx + i + lean, y, 8.4 + 3. * tuft, 'snow', 1.5 * u, .3 + .5 * tuft)
            else: s.put(cx + i + lean, y, 1.9 + 3.6 * tuft - 1.1 * abs(u) + (.6 if west() else 0.), 'leaf', 1.4 * u, .15 + .6 * tuft)
    s.wind = None


def spruce(s, cx, base, top, half, seed):
    s.wind = swings(base, top, .35, seed); tall = base - top; n = max(4, int(tall / 7.5)); s.box(cx - 1, base - 3, 2, 4, 2.6, 'bark'); shade_ground(s, cx, base, half * 1.25, max(2., half * .4))
    for t in range(n - 1, -1, -1):
        y0 = top + tall * .92 * (t / n) ** 1.08; y1 = min(base - 2, y0 + tall / n * 1.85); wide = max(1.6, half * ((t + 1) / n) ** .88)
        for y in range(int(y0), int(y1) + 1):
            v = max(0., (y - y0) / max(1., y1 - y0)); w = max(.4, wide * v ** .78 * (.88 + .24 * n1(y / 2.3, t + .5, seed)))
            for i in range(-int(w + .3), int(w + .3) + 1):
                u = i / (w + .6); fringe = n1(i / 1.7 + 50, t * 3.3, seed)
                if v > .80 and fringe > .62: continue
                load = .62 + .5 * (n1(i / 3.2 + 20, t * 2.7 + y / 6., seed) - .5) - .16 * abs(u)
                if winter() and v < load: s.put(cx + i, y, 12.2 - 3.6 * v / load - .6 * abs(u), 'snow', 2.0 * u, .85 - .5 * v)
                else: s.put(cx + i, y, 1.6 + 2.6 * fringe + (2.9 if not winter() else 0.) * (1 - v) + (.5 if west() else 0.), 'leaf', 1.2 * u, .2 + .3 * fringe)
    s.wind = None


def clump(s, cx, cy, rx, ry, seed, snow=.52, tone=2.6, evergreen=False):
    """A crown on the hillside: a white dome in winter, a crown of leaves in the other months."""
    if not winter():
        mat, base, hi = leaf_color(seed, evergreen); crown(s, cx, cy + ry * .10, rx, ry, seed, mat, base, hi, n=max(3, int(rx * ry / 30) + 2)); return
    for i in range(-int(rx), int(rx) + 1):
        u = i / (rx + .5); up = ry * math.sqrt(1 - u * u) * (.82 + .32 * n1(i / 2.9, 1.5, seed)); low = ry * .42 * (1 - u * u) * (.5 + n1(i / 2.1, 5.5, seed)); cap = (up + low) * (snow + .5 * (n1(i / 3.1, 9.5, seed) - .5))
        for y in range(int(round(cy - up)), int(round(cy + low)) + 1):
            d = y - (cy - up)
            if d < cap: s.put(cx + i, y, 12.4 - 4. * d / max(1., cap) - .5 * abs(u), 'snow', 2. * u, .9 - .5 * d / max(1., cap))
            else: s.put(cx + i, y, tone + 2.6 * (n1(i / 1.7, y / 1.5, seed) - .35) - .8 * (d / (up + low + 1)), 'leaf', 1.1 * u, .2)


def pine(s, cx, base, top, half, seed, lean=0.):
    """The stone pine of the Bosphorus: a bare leaning trunk and one wide umbrella."""
    r = np.random.default_rng(seed); s.wind = swings(base, top, .35, seed); tall = base - top; fork = base - tall * .52; crown_ = top + tall * .24; shade_ground(s, cx, base, half * 1.15, tall * .085)
    def limb(x0, y0, x1, y1, w0, w1):
        n = int(max(abs(x1 - x0), abs(y1 - y0))) + 1
        for i in range(n + 1):
            t = i / n; w = w0 + (w1 - w0) * t; x = x0 + (x1 - x0) * t ** 1.25; y = y0 + (y1 - y0) * t
            for j in range(max(1, int(round(w)))): u = (j + .5) / max(1, round(w)) * 2 - 1; s.put(x - w / 2 + j, y, 3.6 - .8 * abs(u) + n1(j / 1.4, y / 3.1, seed), 'bark', 1.9 * u, .3)
    thick = min(13., tall * .066); limb(cx, base, cx + lean, fork, thick, thick * .74)
    for i in range(0, 0 if winter() else max(1, int((base - fork) / 2))):      # light on the left of the trunk, shade on its right, roots where it meets the grass
        t = i / max(1, int((base - fork) / 2)); w = thick * (1 - .42 * t); xc = cx + lean * t
        if w > 2: s.put(xc - w * .26, base - i * 2, 5.4, 'bark', rel=.75); s.put(xc + w * .30, base - i * 2, 2.7, 'bark', rel=.45)
    clumps = [(d, r.uniform(-.10, .12)) for d in np.linspace(-.80, .80, 7)]
    for d, e in clumps[::2]: limb(cx + lean, fork, cx + lean + d * half * .86, crown_ + e * min(tall, half * 1.6) + 3, thick * .5, 1)
    for d, e in sorted(clumps, key=lambda c: -abs(c[0])): clump(s, cx + lean + d * half, crown_ + e * min(tall, half * 1.6) - (1 - d * d) * min(tall * .10, half * .2), half * .36, min(tall * .105, half * .20), seed + int(d * 50), .55, evergreen=True)
    s.wind = None


def skeleton(s, cx, base, tall, seed, wide=.55, thick=None, snow=True):
    """The bare limbs of a broadleaf tree. Returns its tips: the larger k the finer the twig."""
    r = np.random.default_rng(seed); s.wind = swings(base, base - tall, .7, seed); tips = []
    def limb(x, y, way, long, w, k):
        n = max(2, int(long)); bend = r.uniform(-.30, .30) / n; twig = []
        for i in range(n):
            ww = w * (1 - .42 * i / n); way += bend + r.normal(0, .03); x += math.sin(way); y -= math.cos(way); c = max(1, int(round(ww)))
            for j in range(c): u = (j + .5) / c * 2 - 1 if c > 1 else 0; s.put(x - c / 2 + j, y, 3.4 + .5 * k * .5, 'bark', 1.7 * u, .4)
            if snow and winter() and abs(math.sin(way)) > .42 and ww < 3.2 and r.random() < .72: s.put(x, y - (c + 1) / 2 - .5, 11.4, 'snow', 0, .7)
            if k < 4 and i > n * .35 and r.random() < 1.5 / n: twig.append((x, y, way + r.choice([-1, 1]) * r.uniform(.5, .95)))
        tips.append((x, y, k, ww))
        for tx, ty, tw in twig: limb(tx, ty, tw, long * r.uniform(.42, .60), max(1, w * .42), k + 1)
        if k < 5 and long > 3.5:
            for side in (-1, 1): limb(x, y, way * .92 + side * r.uniform(.22, .62) * wide / .55, long * r.uniform(.60, .80), max(1, w * .62), k + 1)
    limb(cx, base, r.uniform(-.05, .05), tall * .30, thick or max(1.6, tall / 13.), 0); s.wind = None
    return tips


def bare(s, cx, base, tall, seed, wide=.55, thick=None, snow=True):
    shade_ground(s, cx, base, tall * .34, tall * .095)
    tips = skeleton(s, cx, base, tall, seed, wide, thick, snow)
    if winter(): return
    mat, tone, hi = leaf_color(seed); xs, ys = [q[0] for q in tips if q[2] >= 1], [q[1] for q in tips if q[2] >= 1]
    x0, x1, y0 = min(xs), max(xs), min(ys); y1 = base - tall * .34
    foliage(s, boughs((x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) * .52 + 2, (y1 - y0) * .56 + 1, seed + 3, 15), seed, mat, tone, 5.2)


def shrub(s, cx, base, rx, ry, seed, snow=.55):
    if not winter():
        shade_ground(s, cx, base + 1, rx * 1.15, max(2., ry * .55))
        ever = seed % 5 == 0; mat, base_t, hi = leaf_color(seed, ever)
        if west() and not ever and seed % 3 == 0: mat, base_t, hi = 'bloom', 5.3, 2.9      # a flowering almond, one colour to the whole bush
        if ever: base_t = 4.0
        foliage(s, boughs(cx, base - ry * .52, rx, ry * .78, seed, max(4, int(rx / 2))), seed, mat, base_t, 4.6)
        return
    s.wind = swings(base, base - ry * 2, .3, seed)
    for i in range(-int(rx), int(rx) + 1):
        u = i / (rx + .5); dome = ry * (1 - u * u) ** .5 * (.84 + .32 * n1(i / 3.1, 1.5, seed)); cap = dome * (snow + .55 * (n1(i / 2.6, 7.5, seed) - .5))
        for y in range(int(round(base - dome)), int(base)):
            d = y - (base - dome)
            if d < cap: s.put(cx + i, y, 12.5 - 4.2 * d / max(1., cap) - .5 * abs(u), 'snow', 2.1 * u, .9 - .5 * d / max(1., cap))
            else: s.put(cx + i, y, 1.8 + 3.2 * n1(i / 1.6, y / 1.5, seed), 'leaf', 1.2 * u, .3)
    s.wind = None


def erguvan(s, cx, base, tall, half, seed):
    """The Judas tree of the Bosphorus: a few stems from one root under a wide low crown, magenta in April, green or gold later on."""
    r = np.random.default_rng(seed); s.wind = swings(base, base - tall, .45, seed); shade_ground(s, cx, base, half * 1.05, tall * .13)
    if s.m[min(H - 1, int(base) + 1), int(cx)] == M['pave']:      # on the paving it stands in a square of earth
        s.box(cx - 8, base - 1, 17, 4, 9.6, 'pave', rel=.6); s.box(cx - 7, base, 15, 2, 4.2, 'wood', rel=.3)
    for way, thick in ((-.62, 2.), (.58, 2.), (-.12, 3.2)):
        x, y = float(cx), float(base)
        for i in range(int(tall * .62)):
            t = i / (tall * .62); w = max(1, int(round(thick * (1.25 - .6 * t)))); lean = way * min(1., t * 1.9); x += math.sin(lean) + .10 * math.sin(i / 4. + seed); y -= math.cos(lean)
            for k in range(w): s.put(x - w / 2 + k, y, 5.2 - 2.2 * k / max(1, w - 1) if w > 1 else 4., 'bark', rel=.5)
    mat, tone = ('bloom', 5.0) if season() == 'spring' else leaf_color(seed)[:2]
    foliage(s, boughs(cx, base - tall * .67, half * .98, tall * .35, seed, 14), seed, mat, tone, 5.2); s.wind = None


def grove(s, top, low, x0, x1, seed, size=1., kinds='rrrrcb'):
    """A wooded slope: crowns behind crowns, larger the nearer they are."""
    r = np.random.default_rng(seed); y = float(min(top(x) for x in range(x0, x1, 7)))
    end = max(low(x) for x in range(x0, x1, 7))
    while y < end + 5:
        near = (y - 200) / 100.; big = (3.6 + 4.6 * near) * size; x = x0 + r.uniform(-4, 4)
        while x < x1:
            if top(x) <= y <= low(x) + 4:
                k = kinds[int(r.integers(len(kinds)))]; q = int(r.integers(1, 9999)); s.layer = int(40 + 22 * near)
                if k == 'c': cypress(s, x, y + big * .9, y - big * 2.0, big * .42, q, .60)
                elif k == 'b' and winter(): bare(s, x, y + big * .7, big * 2.1, q, .7, 1.4)
                elif k == 'b': clump(s, x, y + big * .3, big * .95, big * 1.05, q)
                elif k == 'e' and not winter(): erguvan(s, x, y + big * .3, big * 2.2, big * 1.2, q)
                else: clump(s, x, y, big * r.uniform(.85, 1.25), big * r.uniform(.75, 1.0), q, r.uniform(.34, .6), 2.4)
            x += big * r.uniform(1.05, 1.6)
        y += big * .62
