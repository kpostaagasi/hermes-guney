"""Draws the South Campus and writes build/art.png and build/place.json. Usage: python scene.py [folder]"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from sheet import *
import halls, square, strait


def scene():
    s = Sheet(); place = dict(columns=[], cable=[], deck=[], beacons=[], rooms=[], porch=[], lamps=[], lit=[])
    strait.water(s); strait.hills(s, place); strait.bridge(s, place); strait.behind_the_halls(s); strait.slope(s); strait.fortress(s, place)
    square.ground(s); square.parapet(s); halls.hamlin(s, place); halls.gable(s, place, halls.albert(s, place)); halls.kiosk(s, place)
    for lamp in sorted(square.LAMPS, key=lambda l: -l[0]): square.lamp(s, place, *lamp)
    square.growth(s, place); square.front(s, place)
    s.layer = 245; x, y = 401, 407; ahead = K / (y - RIM); near_lamp(s, place, x, y); square.shine(s, place)
    hub = see(*square.HUB[:2]); place.update(frame=[332, 828], hub=[round(hub[0]), round(hub[1])], stand=366, dawn=112, shore=strait.SHORE)
    place['star'] = [[[round(v, 1) for v in see(*p)] for p in path] for path in square.STAR]; place['walk'] = [[round(v, 1) for v in see(*p)] for p in square.WALK]; place['road'] = [[round(v, 1) for v in see(*p)] for p in square.ROAD]; del place['lit']
    return s, place


def near_lamp(s, place, x, y):
    """The lamp beside the bench: the same globes, seen from close by."""
    h, r = 62, 5.2; s.box(x - 3, y - 3, 8, 3, 3.4, 'iron', .8, .6); s.box(x - 2, y - 7, 6, 4, 3.8, 'iron', .8, .6); s.box(x - 4, y, 10, 1, 7.6, 'snow'); s.box(x, y - h, 2, h - 6, 3.9, 'iron', .9, .7); s.box(x - 1, y - 40, 4, 1, 5.2, 'iron', rel=.7); s.box(x - 2, y - h, 6, 2, 4.8, 'iron', .6, .7)
    cy = y - h - 5; cx = x + .5
    for j in range(-6, 7):
        for i in range(-6, 8):
            d = math.hypot(x + i - cx, j)
            if d <= r + .3: s.put(x + i, cy + j, 14 if d < 3.6 else 13. if d < 4.8 else 11.6, 'glow', room=104, dark=9.4)
    halls.load(s, x - 3, x + 5, cy - 5, 2.6, 9); place['lamps'].append([cx, cy, 58, 1, 4])
    d = np.hypot(xx + .5 - cx, (yy - y + 2) * 2.35); u = np.hypot(xx + .5 - cx, (yy - cy) * .8); near = s.deep >= 240; flat_ = (s.deep > 101) & ~near
    s.warm(flat_, 9. / (1 + (d / 41.) ** 2) ** 1.5 - .7, 4); s.warm(near & (yy > cy), 5.6 / (1 + (u / 44.) ** 2) ** 1.3 - .5, 4)


if __name__ == '__main__':
    out = Path(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).parents[2] / 'build'); out.mkdir(parents=True, exist_ok=True)
    s, place = scene(); s.save(out / 'art.png'); (out / 'place.json').write_text(json.dumps(place, separators=(',', ':'))); print((out / 'art.png').stat().st_size, 'bytes,', len(place['rooms']), 'rooms,', len(place['lamps']), 'lamps')
