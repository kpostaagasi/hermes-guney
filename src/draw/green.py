"""What grows on the hill: cypresses, stone pines, spruces, shrubs, and the trees that stand bare in winter."""
from sheet import *


def swings(base, top, much, seed): return lambda x, y: int(max(0, min(15, 15 * much * (base - y) / max(1, base - top)))) << 4 | (seed * 5 + int(x) // 9) % 16


def cypress(s, cx, base, top, half, seed, snow=.62):
    s.wind = swings(base, top, .55, seed)
    for y in range(int(top), int(base)):
        v = max(0., (y - top) / (base - top)); w = half * min(1., (v / .30) ** .62) * (1 - .35 * max(0., (v - .8) / .2) ** 2) * (.84 + .30 * n1(y / 4.3, .5, seed)); lean = 1.4 * (n1(y / 19., 3.5, seed) - .5)
        for i in range(-int(w + .5), int(w + .5) + 1):
            u = i / (w + .7); tuft = n1((i + lean) / 2.4 + 9, y / 5.5 - abs(i) * .35, seed)
            if n1(i / 2.1 + 31, y / 3.4 + abs(i) * .4, seed + 7) > snow + .10 * v and tuft > .42: s.put(cx + i + lean, y, 8.4 + 3. * tuft, 'snow', 1.5 * u, .3 + .5 * tuft)
            else: s.put(cx + i + lean, y, 1.9 + 3.6 * tuft - 1.1 * abs(u), 'leaf', 1.4 * u, .15 + .6 * tuft)
    s.wind = None


def spruce(s, cx, base, top, half, seed):
    s.wind = swings(base, top, .35, seed); tall = base - top; n = max(4, int(tall / 7.5)); s.box(cx - 1, base - 3, 2, 4, 2.6, 'bark')
    for t in range(n - 1, -1, -1):
        y0 = top + tall * .92 * (t / n) ** 1.08; y1 = min(base - 2, y0 + tall / n * 1.85); wide = max(1.6, half * ((t + 1) / n) ** .88)
        for y in range(int(y0), int(y1) + 1):
            v = max(0., (y - y0) / max(1., y1 - y0)); w = max(.4, wide * v ** .78 * (.88 + .24 * n1(y / 2.3, t + .5, seed)))
            for i in range(-int(w + .3), int(w + .3) + 1):
                u = i / (w + .6); fringe = n1(i / 1.7 + 50, t * 3.3, seed)
                if v > .80 and fringe > .62: continue
                load = .62 + .5 * (n1(i / 3.2 + 20, t * 2.7 + y / 6., seed) - .5) - .16 * abs(u)
                if v < load: s.put(cx + i, y, 12.2 - 3.6 * v / load - .6 * abs(u), 'snow', 2.0 * u, .85 - .5 * v)
                else: s.put(cx + i, y, 1.6 + 2.6 * fringe, 'leaf', 1.2 * u, .2 + .3 * fringe)
    s.wind = None


def clump(s, cx, cy, rx, ry, seed, snow=.52, tone=2.6):
    """One cushion of needles: round above, nearly flat below, with its load of snow."""
    for i in range(-int(rx), int(rx) + 1):
        u = i / (rx + .5); up = ry * math.sqrt(1 - u * u) * (.82 + .32 * n1(i / 2.9, 1.5, seed)); low = ry * .42 * (1 - u * u) * (.5 + n1(i / 2.1, 5.5, seed)); cap = (up + low) * (snow + .5 * (n1(i / 3.1, 9.5, seed) - .5))
        for y in range(int(round(cy - up)), int(round(cy + low)) + 1):
            d = y - (cy - up)
            if d < cap: s.put(cx + i, y, 12.4 - 4. * d / max(1., cap) - .5 * abs(u), 'snow', 2. * u, .9 - .5 * d / max(1., cap))
            else: s.put(cx + i, y, tone + 2.6 * (n1(i / 1.7, y / 1.5, seed) - .35) - .8 * (d / (up + low + 1)), 'leaf', 1.1 * u, .2)


def pine(s, cx, base, top, half, seed, lean=0.):
    """The stone pine of the Bosphorus: a bare leaning trunk and one wide umbrella."""
    r = np.random.default_rng(seed); s.wind = swings(base, top, .35, seed); tall = base - top; fork = base - tall * .52; crown = top + tall * .24
    def limb(x0, y0, x1, y1, w0, w1):
        n = int(max(abs(x1 - x0), abs(y1 - y0))) + 1
        for i in range(n + 1):
            t = i / n; w = w0 + (w1 - w0) * t; x = x0 + (x1 - x0) * t ** 1.25; y = y0 + (y1 - y0) * t
            for j in range(max(1, int(round(w)))): u = (j + .5) / max(1, round(w)) * 2 - 1; s.put(x - w / 2 + j, y, 3.6 - .8 * abs(u) + n1(j / 1.4, y / 3.1, seed), 'bark', 1.9 * u, .3)
    thick = min(13., tall * .066); limb(cx, base, cx + lean, fork, thick, thick * .74); clumps = [(d, r.uniform(-.10, .12)) for d in np.linspace(-.80, .80, 7)]
    for d, e in clumps[::2]: limb(cx + lean, fork, cx + lean + d * half * .86, crown + e * min(tall, half * 1.6) + 3, thick * .5, 1)
    for d, e in sorted(clumps, key=lambda c: -abs(c[0])): clump(s, cx + lean + d * half, crown + e * min(tall, half * 1.6) - (1 - d * d) * min(tall * .10, half * .2), half * .36, min(tall * .105, half * .20), seed + int(d * 50), .55)
    s.wind = None


def bare(s, cx, base, tall, seed, wide=.55, thick=None, snow=True):
    r = np.random.default_rng(seed); s.wind = swings(base, base - tall, .7, seed)
    def limb(x, y, way, long, w, k):
        n = max(2, int(long)); bend = r.uniform(-.30, .30) / n; twig = []
        for i in range(n):
            ww = w * (1 - .42 * i / n); way += bend + r.normal(0, .03); x += math.sin(way); y -= math.cos(way); c = max(1, int(round(ww)))
            for j in range(c): u = (j + .5) / c * 2 - 1 if c > 1 else 0; s.put(x - c / 2 + j, y, 3.4 + .5 * k * .5, 'bark', 1.7 * u, .4)
            if snow and abs(math.sin(way)) > .42 and ww < 3.2 and r.random() < .72: s.put(x, y - (c + 1) / 2 - .5, 11.4, 'snow', 0, .7)
            if k < 4 and i > n * .35 and r.random() < 1.5 / n: twig.append((x, y, way + r.choice([-1, 1]) * r.uniform(.5, .95)))
        for tx, ty, tw in twig: limb(tx, ty, tw, long * r.uniform(.42, .60), max(1, w * .42), k + 1)
        if k < 5 and long > 3.5:
            for side in (-1, 1): limb(x, y, way * .92 + side * r.uniform(.22, .62) * wide / .55, long * r.uniform(.60, .80), max(1, w * .62), k + 1)
    limb(cx, base, r.uniform(-.05, .05), tall * .30, thick or max(1.6, tall / 13.), 0); s.wind = None


def shrub(s, cx, base, rx, ry, seed, snow=.55):
    s.wind = swings(base, base - ry * 2, .3, seed)
    for i in range(-int(rx), int(rx) + 1):
        u = i / (rx + .5); dome = ry * (1 - u * u) ** .5 * (.84 + .32 * n1(i / 3.1, 1.5, seed)); cap = dome * (snow + .55 * (n1(i / 2.6, 7.5, seed) - .5))
        for y in range(int(round(base - dome)), int(base)):
            d = y - (base - dome)
            if d < cap: s.put(cx + i, y, 12.5 - 4.2 * d / max(1., cap) - .5 * abs(u), 'snow', 2.1 * u, .9 - .5 * d / max(1., cap))
            else: s.put(cx + i, y, 1.8 + 3.2 * n1(i / 1.6, y / 1.5, seed), 'leaf', 1.2 * u, .3)
    s.wind = None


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
                elif k == 'b': bare(s, x, y + big * .7, big * 2.1, q, .7, 1.4)
                else: clump(s, x, y, big * r.uniform(.85, 1.25), big * r.uniform(.75, 1.0), q, r.uniform(.34, .6), 2.4)
            x += big * r.uniform(1.05, 1.6)
        y += big * .62
