"""The paper: 960 by 420 cells. A cell knows what it is made of and how light it is, never its colour; src/scene/palette.js turns both into the hour."""
import math

import numpy as np
from PIL import Image
from scipy.ndimage import uniform_filter

W, H = 960, 420
NAMES = 'snow stone trim slate tile leaf bark wood iron fort pave glow glass far water sky fur red cream brick cloth white bridge led grass spring green bloom gold ember dry ink'.split()
M = {name: i for i, name in enumerate(NAMES)}
SEASON = 'winter'      # winter, spring, summer or autumn: the month the drawing is made for


def season(): return SEASON
def winter(): return SEASON == 'winter'
yy, xx = np.mgrid[0:H, 0:W]

# One looks out of a window of Anderson Hall, 22.6 m above the lawn, straight across the square to Hamlin Hall.
# Places on the ground are metres ahead and metres to the right, as measured from OpenStreetMap.
X0, RIM, F, K = 585., 208., 460., 10400.
AHEAD = np.where(yy > RIM + 6, K / np.maximum(yy + .5 - RIM, .5), 1e4)
RIGHT = (xx + .5 - X0) * AHEAD / F


def see(ahead, right, up=0.): return X0 + F * right / ahead, RIM + (K - F * up) / ahead
def layer(ahead): return int(max(102, min(250, 250 - 1.2 * ahead)))      # who stands in front of whom


def noise(u, v, seed):
    """Smooth noise between 0 and 1 that stays where it is."""
    u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float)); i, j = np.floor(u).astype(np.int64), np.floor(v).astype(np.int64)
    f, g = u - i, v - j; f, g = f * f * (3 - 2 * f), g * g * (3 - 2 * g)

    def h(a, b):
        n = (a * 73856093 ^ b * 19349663 ^ seed * 83492791) & 0xffffffff
        for m in (1181783497, 2127912213): n = (n ^ n >> 15) * m & 0xffffffff
        return ((n ^ n >> 16) & 0xffff) / 65535.
    return (h(i, j) * (1 - f) + h(i + 1, j) * f) * (1 - g) + (h(i, j + 1) * (1 - f) + h(i + 1, j + 1) * f) * g


def n1(u, v, seed): return float(noise(u, v, seed))
def curve(points, x): return np.interp(x, *zip(*points))


def shade_ground(s, cx, base, rx, ry, amt=1.5):
    """The shadow a thing throws to the lower right on ground without snow. Only the ground darkens."""
    if winter() or rx <= 0 or ry <= 0: return
    sx, sy = cx + rx * .24, base + ry * .30
    x0, x1 = max(0, int(cx - rx)), min(W, int(cx + rx * 1.25 + 1)); y0, y1 = max(0, int(base - ry * .5)), min(H, int(base + ry * .95 + 1))
    if x1 <= x0 or y1 <= y0: return
    xs, ys = xx[y0:y1, x0:x1], yy[y0:y1, x0:x1]
    m = (((xs - sx) / (rx * .92)) ** 2 + ((ys - sy) / (ry * .62)) ** 2 <= 1) & np.isin(s.m[y0:y1, x0:x1], [M['grass'], M['dry'], M['pave']])
    aa, bb = s.a[y0:y1, x0:x1].copy(), s.b[y0:y1, x0:x1].copy(); aa[m] -= amt; bb[m] -= amt; s.a[y0:y1, x0:x1], s.b[y0:y1, x0:x1] = aa, bb


def flat(q, mask, size=(3, 5), passes=2):
    """Each cell joins the tone most of its neighbours have: whole shapes with grown edges instead of grain."""
    q = np.where(mask, np.clip(np.round(q), 0, 14), -1)
    for _ in range(passes):
        best, count = q.copy(), np.zeros(q.shape)
        for t in range(15):
            n = uniform_filter((q == t).astype(np.float32), size) + (q == t) * 1e-3; more = n > count; best = np.where(more, t, best); count = np.where(more, n, count)
        q = np.where(mask, best, -1)
    return q


class Sheet:
    def __init__(self):
        new = lambda v=0, t=float: np.full((H, W), v, t)
        self.a, self.b, self.rel, self.heat = new(), new(), new(.5), new()      # tone with the light from the left and from the right; relief; lamp light
        self.m, self.family, self.room, self.deep, self.sway = new(M['sky'], int), new(0, int), new(0, int), new(0, int), new(0, int)
        self.layer, self.wind = 0, None

    def put(self, x, y, tone, mat, turn=0., rel=.5, room=0, dark=None):
        """turn > 0 faces right. A window (glow) keeps two tones: lit, and as a dark pane."""
        x, y = int(math.floor(x)), int(math.floor(y))
        if not (0 <= x < W and 0 <= y < H): return
        self.a[y, x], self.b[y, x] = (tone - turn, tone + turn) if dark is None else (tone, dark)
        self.m[y, x], self.rel[y, x], self.room[y, x], self.deep[y, x] = M[mat], rel, room, self.layer
        self.heat[y, x] = self.family[y, x] = 0; self.sway[y, x] = self.wind(x, y) if self.wind else 0

    def box(self, x, y, w, h, tone, mat, turn=0., rel=.5, **k):
        for j in range(int(h)):
            for i in range(int(w)): self.put(x + i, y + j, tone, mat, turn, rel, **k)

    def area(self, mask, tone, mat, turn=0., rel=.5):
        full = lambda v: np.broadcast_to(np.asarray(v, float), (H, W))[mask]
        self.a[mask], self.b[mask] = full(tone) - full(turn), full(tone) + full(turn); self.m[mask], self.rel[mask], self.deep[mask] = M[mat], full(rel), self.layer
        self.heat[mask] = 0; self.family[mask] = self.room[mask] = self.sway[mask] = 0

    def art(self, rows, x, y, key, flip=False):
        rows = rows.strip('\n').split('\n') if isinstance(rows, str) else rows
        for j, row in enumerate(rows):
            for i, ch in enumerate(row[::-1] if flip else row):
                if ch in key: self.put(x + i, y + j, *key[ch])

    def warm(self, mask, value, family, room=0):
        """Lamp light: the stronger one keeps the cell."""
        value = np.broadcast_to(np.asarray(value, float), (H, W)); more = mask & (value > np.maximum(self.heat, .16)) & (self.m != M['glow']) & (self.m != M['sky']) & (self.m != M['water'])
        self.heat[more] = value[more]; self.family[more] = family; own = more & (self.m != M['glow']); self.room[own] = room

    def is_(self, *names): return np.isin(self.m, [M[n] for n in names])

    def array(self):
        byte = lambda v: np.clip(np.round(v), 0, 255).astype(np.uint8); out = np.zeros((H * 3, W, 3), np.uint8); A, B, C = out[:H], out[H:2 * H], out[2 * H:]
        A[..., 0], A[..., 1] = byte(np.clip(self.a, 0, 15) * 17), byte(np.clip(self.b, 0, 15) * 17); A[..., 2] = byte(np.clip(np.round(self.heat / .5333), 0, 15) * 16 + self.family)
        B[..., 0], B[..., 1], B[..., 2] = byte(self.m * 8), byte(np.round(np.clip(self.rel, 0, 1) * 15) * 16), byte(self.room); C[..., 0], C[..., 1] = byte(self.deep), byte(self.sway)
        return out

    def save(self, path): Image.fromarray(self.array()).save(path, optimize=True)
