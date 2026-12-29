"""Draws the South Campus in four seasons and writes build/art.png and build/place.json. Usage: python scene.py [folder] [season...]"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from sheet import *
import sheet
import halls, square, strait

SEASONS = ['winter', 'spring', 'summer', 'autumn']


def scene(which):
    sheet.SEASON = which
    s = Sheet(); place = dict(columns=[], cable=[], deck=[], beacons=[], rooms=[], porch=[], lamps=[], lit=[])
    strait.water(s); strait.hills(s, place); strait.bridge(s, place); strait.behind_the_halls(s); strait.slope(s); strait.fortress(s, place); strait.boats(s)
    land, paved = square.ground(s); square.season_dress(s, land, paved); square.parapet(s); halls.hamlin(s, place); halls.gable(s, place, halls.albert(s, place)); halls.kiosk(s, place); halls.vines(s)
    for lamp in sorted(square.LAMPS, key=lambda l: -l[0]): square.lamp(s, place, *lamp)
    square.foot_shadows(s); square.summer_court(s); square.growth(s, place); square.front(s, place)
    s.layer = 245; x, y = 401, 407; near_lamp(s, place, x, y); square.shine(s, place)
    hub = see(*square.HUB[:2]); place.update(frame=[332, 828], hub=[round(hub[0]), round(hub[1])], stand=366, dawn=112, shore=strait.SHORE)
    place['tree'] = new_year(hub[0], hub[1] + 2)
    place['star'] = [[[round(v, 1) for v in see(*p)] for p in path] for path in square.STAR]; place['walk'] = [[round(v, 1) for v in see(*p)] for p in square.WALK]; place['road'] = [[round(v, 1) for v in see(*p)] for p in square.ROAD]; del place['lit']
    return s, place


def new_year(cx, base):
    """The tree that stands in the middle of the square around the turn of the year: its cells, its bulbs and its star."""
    from green import spruce
    keep = sheet.SEASON; sheet.SEASON = 'winter'
    t = Sheet(); t.layer = layer(68); cx, base = int(round(cx)), int(round(base)); top = base - 47; spruce(t, cx, base, top, 17, 77); t.box(cx - 3, base - 3, 6, 4, 7.4, 'red', rel=.5); cells, bulbs = [], []
    for y, x in zip(*np.nonzero(t.deep)):
        low = (y - top) / (base - top); a, b = t.a[y, x], t.b[y, x]; cells.append([int(x), int(y), round(float(a), 1), round(float(b), 1), int(t.m[y, x]), round(float(t.rel[y, x]), 1), round(float(1.1 + 2.2 * low), 1), 1, 0, int(t.layer)])
    for k in range(8):      # the string of lights winds round it
        y = top + 7 + k * 4.9; half = 15.5 * ((y - top) / 47) ** .9
        for i in range(2 + k): u = (i + .5) / (2 + k) * 2 - 1; bulbs.append([int(round(cx + u * half)), int(round(y + 1.8 * u * (1 if k % 2 else -1)))])
    sheet.SEASON = keep
    return dict(cells=cells, bulbs=[b for b in bulbs if t.deep[b[1], b[0]]], top=[cx, top - 1])


def near_lamp(s, place, x, y):
    """The lamp beside the bench: the same globes, seen from close by."""
    h, r = 62, 5.2; s.box(x - 3, y - 3, 8, 3, 3.4, 'iron', .8, .6); s.box(x - 2, y - 7, 6, 4, 3.8, 'iron', .8, .6); s.box(x, y - h, 2, h - 6, 3.9, 'iron', .9, .7); s.box(x - 1, y - 40, 4, 1, 5.2, 'iron', rel=.7); s.box(x - 2, y - h, 6, 2, 4.8, 'iron', .6, .7)
    cy = y - h - 5; cx = x + .5
    for j in range(-6, 7):
        for i in range(-6, 8):
            d = math.hypot(x + i - cx, j)
            if d <= r + .3: s.put(x + i, cy + j, 14 if d < 3.6 else 13. if d < 4.8 else 11.6, 'glow', room=104, dark=9.4)
    s.box(x - 4, y, 10, 1, 7.6, 'snow') if winter() else None
    halls.load(s, x - 3, x + 5, cy - 5, 2.6, 9); place['lamps'].append([cx, cy, 58, 1, 4])
    d = np.hypot(xx + .5 - cx, (yy - y + 2) * 2.35); u = np.hypot(xx + .5 - cx, (yy - cy) * .8); near = s.deep >= 240; flat_ = (s.deep > 101) & ~near
    s.warm(flat_, 9. / (1 + (d / 41.) ** 2) ** 1.5 - .7, 4); s.warm(near & (yy > cy), 5.6 / (1 + (u / 44.) ** 2) ** 1.3 - .5, 4)


if __name__ == '__main__':
    out = Path(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).parents[2] / 'build'); out.mkdir(parents=True, exist_ok=True)
    wanted = sys.argv[2:] or SEASONS
    parts, place, seats = [], None, {}
    for name in SEASONS:
        if name not in wanted: continue
        s, pl = scene(name); parts.append(s.array()); seats[name] = {'cat': pl['cat'], 'tea': pl['tea']}
        if name == 'winter': place = pl
    if place is not None: place['seats'] = seats
    if len(wanted) == len(SEASONS):
        art = np.vstack(parts)
    else:
        old = np.asarray(Image.open(out / 'art.png').convert('RGB')); art = old.copy()
        for name, part in zip(wanted, parts): k = SEASONS.index(name); art[k * H * 3:(k + 1) * H * 3] = part
    Image.fromarray(art).save(out / 'art.png', optimize=True)
    if place is not None: (out / 'place.json').write_text(json.dumps(place, separators=(',', ':')))
    print((out / 'art.png').stat().st_size, 'bytes,', art.shape, 'season:', ','.join(wanted))
