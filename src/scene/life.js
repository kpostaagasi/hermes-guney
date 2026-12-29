/* Who lives here. Everything Hermes does shows up as something that could happen on the square anyway:
 * rooms light up, the hall brightens, cars cross the bridge, a student carries a letter over the lawn, the cat gets up when somebody has to answer. */
function createLife(w) {
  const { PLACE, want, live, look, now, put, spot, glows, columns, light, room, ink, rand, clamp, mix, smooth, chance, store, seasonNow } = w, { sin, cos, abs, floor, round, min, max, hypot, PI } = Math
  const seat = () => (PLACE.seats && PLACE.seats[seasonNow()]) || { cat: PLACE.cat, tea: PLACE.tea }
  const M = MATERIALS, SHORE = PLACE.shore, S = { t0: 0, rooms: new Float32Array(128), minute: -1, cat: 'sleep', catAt: 0, wink: 0, ear: 0, tea: -1, cars: [], smoke: [], ferry: null, nextFerry: 6, walkers: [], trails: [], steps: null, sent: 0, nextWalk: 25, bursts: [], nextBurst: 0, flag: -1, tree: null, gulls: [], comet: null, nextComet: 90, slow: 0, lampOn: 0 }
  const HALL = 40, GABLE = 41, MIDDLE = 42, LOWER = 43, CLOCK = 44, PORCH = 45, KIOSK = 46, QUAY = 90, DECK = 91, FERRY = 92, TREE = 93, TORCH = 94

  /* ── small pictures: one letter is one cell ── */
  const COAT = { o: [8.2, M.fur], O: [10.4, M.fur], s: [4.6, M.fur], w: [13.2, M.cream], n: [7.4, M.red], e: [1.4, M.iron], p: [2.2, M.fur] }
  const picture = (rows, x, y, key, deep, { flip = false, heat = 0, family = 0, turn = 1.1, room = 0 } = {}) => {
    const out = [], wide = rows[0].length
    rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) { const k = key[row[flip ? row.length - 1 - i : i]]; if (!k) continue; const u = (i / (wide - 1)) * 2 - 1, q = k[0] - j * .10; out.push([x + i, y + j, q - turn * u, q + turn * u, k[1], .5, k[2] ?? heat, family, k[3] ?? room, deep]) } }); return out
  }
  const SLEEP = [
    ['..............o....o..', '......ssooss..oo..oo..', '....oosooosoooooooooo.', '..ooosoososoooososooo.', '.ooosoososooooooooooo.', '.oooooooooooooeeooeeo.', 'ooooooooooooooowwnwwo.', 'osoosoosooooooowwwwww.', '.oososoosowwwwwooooo..'],
    ['......................', '......ssooss..o....o..', '....oosooosoooooooooo.', '..ooosoososoooososooo.', '.ooosoososooooooooooo.', '.oooooooooooooeeooeeo.', 'ooooooooooooooowwnwwo.', 'osoosoosooooooowwwwww.', '.oososoosowwwwwooooo..']]
  const TWITCH = SLEEP[0].map((r, j) => j === 0 ? '...................o..' : j === 1 ? '......ssooss.oo...oo..' : r)
  const SIT = ['.o.......o...', '.oo.....oo...', '.ooosssooo...', 'ooooosooooo..', 'oEeoooooeEo..', 'oEeowwwoeEo..', 'ooowwnwwooo..', '.oowwwwwoo...', '..owwwwwo....', '.osowwwoso...', '.ooowwwooo...', 'osooowoooso..', 'ooooowooooo..', 'osoooooooso..', 'ooooowooooo..', '.wwwo.owww...']
  const TAIL = [[[11, 14], [12, 13], [13, 12], [13, 11], [14, 10], [14, 9]], [[11, 14], [12, 14], [13, 13], [14, 12], [14, 11], [13, 10]], [[11, 14], [12, 13], [12, 12], [12, 11], [13, 10], [12, 9]]]
  const cat = t => {
    const [x, y] = seat().cat, up = want.ask > 0 || S.cat === 'show' && t < S.catAt, was = S.pose; let pose, cells
    if (up) {
      const shut = t % 5.3 < .14, k = floor(t * 1.6) % 3; pose = `sit${shut}${k}`
      if (pose === was) return
      const eye = shut ? [5, M.fur] : [12.4, M.glow, 0, TORCH]; cells = picture(SIT, x + 3, y - 16, { ...COAT, E: eye, e: shut ? [5, M.fur] : COAT.e }, 249, { heat: 2.4, family: 4, turn: .8 })
      for (const [i, j] of TAIL[k]) for (const d of [0, 1]) cells.push([x + 3 + i + d, y - 16 + j, 7.4 + d, 8.6, M.fur, .5, 2.2, 4, 0, 249])
    } else {
      const f = (t * .31) % 1 < .5 ? 0 : 1, twitch = t < S.ear; pose = `sleep${f}${twitch}`; if (pose === was) return
      cells = picture(twitch ? TWITCH : SLEEP[f], x, y - 9, COAT, 249, { heat: 2.6, family: 4, turn: 1 })
    }
    S.pose = pose; put('cat', cells)
  }
  const tea = t => {      // six rows of tea in a tulip glass
    const level = clamp(ceil6(live.tea ?? .8), 0, 6); if (level === S.tea) return; S.tea = level
    const [x, y] = seat().tea, shape = [[0, 4], [0, 4], [1, 3], [1, 3], [0, 4], [0, 4], [1, 3]], cells = []
    shape.forEach(([a, b], j) => { for (let i = a; i <= b; i++) { const full = j >= 7 - level, edge = i === a || i === b; if (full) cells.push([x + i, y - 9 + j, j === 7 - level ? 10.6 : 8.4 - (i === a ? 1.6 : 0), 8.8, M.red, .8, 3, 4, 0, 249]); else if (edge || j === 6) cells.push([x + i, y - 9 + j, 11.6, 12.4, M.white, .6, 1.2, 4, 0, 249]) } })
    for (let i = -1; i < 6; i++) cells.push([x + i, y - 2, 12.6, 13, M.white, .6, 2, 4, 0, 249]); put('tea', cells)
  }
  const ceil6 = v => v <= .02 ? 0 : Math.ceil(v * 6)

  /* ── the clock on Albert Long shows the time of the campus ── */
  const clock = h => {
    const m = floor(h.hour * 60); if (m === S.minute) return; S.minute = m; const [x, y] = PLACE.clock, cells = new Map()
    const hand = (turn, long, tone) => { for (let r = 0; r <= long; r += .5) { const X = x + round(sin(turn) * r), Y = y - round(cos(turn) * r); cells.set(`${X},${Y}`, [X, Y, tone, tone, M.iron, .2, 0, 0, 0, 140]) } }
    hand(h.hour / 12 * 2 * PI, 2.6, 1); hand(m % 60 / 60 * 2 * PI, 4.6, 2.2); put('clock', [...cells.values()])
  }

  /* ── windows ── */
  const ORDER = PLACE.rooms.map((r, i) => [chance(i * 7 + 3), r[0], i]).sort((a, b) => a[0] - b[0]).map(r => [r[1], r[2]])
  const ease = (id, to, dt, up = .5, down = 1.6) => { const v = S.rooms[id]; S.rooms[id] = v + (to - v) * (w.still ? 1 : 1 - Math.exp(-dt / (to > v ? up : down))); room(id, S.rooms[id]) }
  const windows = (h, t, dt) => {
    const hour = h.hour, night = smooth(1.5, -3, live.alt ?? -9) || (want.dark ? 1 : 0), late = hour > 23.2 || hour < 6.6, lampOn = max(night, live.eve > .35 ? 1 : 0) * live.lamp, evening = hour >= 16 || hour < 1.5, wednesday = h.day_.getUTCDay() === 3 && hour > 19 && hour < 22.2; S.lampOn = lampOn
    ORDER.forEach(([id], i) => { const works = i < want.subs, someone = i >= ORDER.length - (late ? 2 : evening ? 7 : 3) && chance(i + floor(t / 340 + chance(i) * 9) * 13) > .25; ease(id, works ? 1 : someone ? .30 * lampOn : 0, dt, .35 + chance(i) * .3) })
    const breath = .94 + .06 * sin(t * 2.1) * sin(t * .73); ease(HALL, max(live.work * breath, wednesday ? .8 : late ? .12 * lampOn : .34 * lampOn), dt, .3); ease(GABLE, max(live.work * breath, wednesday ? .9 : .22 * lampOn), dt, .5); ease(MIDDLE, max(live.work * .7, .16 * lampOn), dt); ease(LOWER, max(live.work * .8, .30 * lampOn), dt)
    ease(CLOCK, lampOn, dt); ease(PORCH, lampOn, dt); ease(KIOSK, hour > 7.5 && hour < 23.8 ? max(.0, lampOn) : .1 * lampOn, dt); ease(TORCH, 1, dt); ease(QUAY, lampOn * .9, dt); ease(DECK, lampOn, dt); ease(FERRY, lampOn, dt)
    for (let i = 64; i < 88; i++) { const bed = 22.4 + chance(i) * 4.6, on = lampOn * (i % 6 === 0 || !(hour > bed || hour + 24 > bed && hour < 6.2) ? 1 : 0); ease(i, on * (.72 + .28 * chance(i + 40)), dt, 1, 3) }
    for (const f of [1, 2, 3, 4, 8]) { light(f, lampOn); room(100 + f, lampOn) } light(5, lampOn * (late && hour > 1 && hour < 6 ? .45 : .92)); light(6, lampOn); light(7, lampOn)
  }

  /* ── the bridge: as many cars as the machine has work ── */
  const deckAt = x => PLACE.deck[clamp(round(x), 0, PLACE.deck.length - 1)], farther = x => x < 376 ? 1 : mix(1, .42, clamp((x - 376) / 100, 0, 1))
  const traffic = (t, dt) => {
    const wish = round(2 + live.load * 30); while (S.cars.length < wish) S.cars.push({ x: S.cars.length > 6 || t - S.t0 > 3 ? (chance(t + S.cars.length) > .5 ? 0 : 508) : rand(150, 505), way: 0, v: rand(13, 21), gone: false, hue: rand(0, 1), wait: rand(0, 4) * (t - S.t0 > 3 ? 1 : 0) })
    let over = S.cars.length - wish
    for (const c of S.cars) { if (!c.way) c.way = c.x > 400 ? -1 : c.x < 60 ? 1 : c.hue > .5 ? 1 : -1; if (c.wait > 0) { c.wait -= dt; continue } c.x += c.way * c.v * farther(c.x) * dt; if (c.x < -2 || c.x > 510) { if (over > 0) { over--; c.gone = true } else { c.x = c.way > 0 ? -2 : 510; c.wait = rand(0, 3); c.v = rand(13, 21) } } }
    if (S.cars.some(c => c.gone)) S.cars = S.cars.filter(c => !c.gone)
  }
  const bridge = (t, h) => {
    const dark = S.lampOn; for (const c of S.cars) { if (c.wait > 0) continue; const x = floor(c.x), y = deckAt(x) - 1, z = farther(x); if (dark > .3) { spot(x, y, c.way > 0 ? [1, .93, .74] : [1, .27, .20], .95 * z); spot(x - c.way, y, c.way > 0 ? [.85, .66, .40] : [.72, .12, .12], .5 * z) } else { spot(x, y, ink(c.hue > .66 ? 'red' : c.hue > .33 ? 'white' : 'iron', 9), .9); spot(x - c.way, y, ink('iron', 6), .8) } }
    if (dark < .3) return
    const d = h.day_, key = (d.getUTCMonth() + 1) * 100 + d.getUTCDate(), feast = [423, 519, 830, 1029, 101, 1231].includes(key)
    PLACE.cable.forEach(([x, y], i) => { if (i % 2) return; const v = .5 + .5 * sin(x * .045 - t * .35), c = feast ? (v > .5 ? [1, .22, .24] : [1, .95, .92]) : [mix(.42, .80, v), mix(.52, .46, v), 1]; spot(x, y, c, (.46 + .24 * v) * farther(x) * dark) })
    PLACE.beacons.forEach(([x, y], i) => { const on = (t * .55 + i * .4) % 1 < .5; spot(x, y, [1, .24, .2], on ? 1 : .35) })
  }

  /* ── the ferry on its evening round ── */
  const BOAT = ['.........yy..............', '.........yy..............', '........kyyk.............', '.....wwwwwwwwwwwww.......', '.....wgwgwgwgwgwgw.......', '...wwwwwwwwwwwwwwwwww....', '...wGwGwGwGwGwGwGwGww....', 'wwwwwwwwwwwwwwwwwwwwwwwww', '.hhhhhhhhhhhhhhhhhhhhhhh.', '..rrrrrrrrrrrrrrrrrrrrr..']
  const HULL = { w: [11.6, M.white], y: [10, M.cream], k: [2.4, M.iron], g: [12.4, M.glow, 0, FERRY], G: [13, M.glow, 0, FERRY], h: [4.6, M.slate], r: [6.4, M.red] }
  const ferry = (t, dt) => {
    if (!S.ferry) { if (t < S.nextFerry || w.air.thick > .6) return; const way = S.sail = -(S.sail || -1); S.ferry = { x: way > 0 ? 196 : 512, way, y: way > 0 ? 233 : 226, at: null } }
    const f = S.ferry; f.x += f.way * 3.1 * dt; const x = round(f.x), y = f.y + (sin(t * .8) > .55 ? 1 : 0), key = x * 1000 + y
    if (key !== f.at) { f.at = key; put('ferry', picture(BOAT, x, y - 9, HULL, 24, { flip: f.way < 0, turn: .4 })) }
    if (f.x > 516 || f.x < 186) { put('ferry', null); S.ferry = null; S.nextFerry = t + rand(50, 160) }
  }
  const wake = t => { const f = S.ferry; if (!f) return; const c = ink('snow', 11), tail = f.way > 0 ? f.x : f.x + 25; for (let i = 0; i < 34; i++) { const d = i * 1.5 + (t * 3 + chance(i) * 5) % 2, x = tail - f.way * d, y = f.y + 1 + round(chance(i * 3) * (1 + d * .10)); if (w.matter(floor(clamp(x, 0, 959)), floor(y)) === w.WATER) spot(x, y, c, .55 * (1 - d / 54) * chance(floor(t * 2) + i)) } }

  /* ── people ── */
  const PERSON = [['.hh.', '.ff.', 'cccc', 'cccc', 'cccc', '.cc.', '.ll.', '.l.l'], ['.hh.', '.ff.', 'cccc', 'cccc', 'cccc', '.cc.', '.ll.', '.ll.'], ['.hh.', '.ff.', 'cccc', 'cccc', 'cccc', '.cc.', '.ll.', 'l.l.']]
  const COATS = ['red', 'cloth', 'cream', 'slate', 'leaf', 'brick'], along = path => { const seg = []; let sum = 0; for (let i = 1; i < path.length; i++) { const d = hypot(path[i][0] - path[i - 1][0], (path[i][1] - path[i - 1][1]) * 2.2); seg.push([sum, d, path[i - 1], path[i]]); sum += d } return { long: sum, at: s => { const g = seg.find(q => s <= q[0] + q[1]) || seg[seg.length - 1], u = clamp((s - g[0]) / g[1], 0, 1); return [mix(g[2][0], g[3][0], u), mix(g[2][1], g[3][1], u), g[3][0] >= g[2][0] ? 1 : -1] } } }
  const [HX, HY] = PLACE.hub, DOOR = [742, 307], letter = k => along([[HX + 38, HY - 4 - k % 3], [HX + 70, HY - 14 + k % 4], [HX + 112, HY - 27 + (k * 3) % 5], [HX + 146, HY - 40 + k % 3], DOOR])
  const print = (x, y, k) => [[x, y, 5.4, 5.4, M.snow, .2, 0, 0, 0, 250], [x + 1, y, 5.8, 5.8, M.snow, .2, 0, 0, 0, 250], [x, y + 1, 12, 12, M.snow, .9, 0, 0, 0, 250]]
  const onSnow = (x, y) => w.matter(clamp(round(x), 0, 959), clamp(round(y), 0, 419)) === M.snow && w.layer(clamp(round(x), 0, 959), clamp(round(y), 0, 419)) < 215
  const tread = (trail, x, y, side) => { const X = round(x), Y = round(y + (side > 0 ? 1 : 0)); if (onSnow(X, Y) && onSnow(X + 1, Y + 1)) trail.cells.push(...print(X, Y)); put('trail' + trail.id, trail.cells) }
  const trailOf = k => { const old = S.trails.length > 5 ? S.trails.shift() : null; if (old) put('trail' + old.id, null); const trail = { id: k % 9, cells: [] }; S.trails.push(trail); return trail }
  const send = (k, whole) => {
    const path = letter(k), trail = trailOf(k); if (whole) { for (let s = 4, i = 0; s < path.long - 8; s += 5, i++) { const [x, y] = path.at(s); tread(trail, x, y, i % 2 ? 1 : -1) } return }
    S.walkers.push({ path, s: 0, v: 17, trail, foot: 4, side: 1, coat: COATS[k % COATS.length], id: 'letter' + k % 5, letter: true })
  }
  const stroll = t => { const star = PLACE.star, a = star[floor(rand(0, star.length - 1))], b = star[floor(rand(0, star.length - 1))]; if (a === b || S.walkers.length > 3) return; const path = along([...a].reverse().concat(b.slice(1))); S.walkers.push({ path, s: 0, v: rand(9, 12), trail: null, coat: COATS[floor(rand(0, COATS.length))], id: 'walk' + floor(t) % 7 }) }
  const people = (t, dt) => {
    for (const p of S.walkers) {
      p.s += p.v * dt; const [x, y, way] = p.path.at(p.s), z = clamp((y - 208) / 148, .6, 1.4), f = floor(p.s / 3.2) % 4, rows = PERSON[f === 3 ? 1 : f], X = round(x) - 2, Y = round(y), tall = z > 1.05 ? 1 : 0
      if (p.trail && p.s > p.foot) { p.foot += 5; p.side *= -1; tread(p.trail, x, y, p.side) }
      if (p.s >= p.path.long || Y > 416) { p.gone = true; put(p.id, null); if (p.letter) S.arrived = t; continue }
      const key = `${X},${Y},${f}`; if (key === p.key) continue; p.key = key; const k = { h: [3, M.bark], f: [10.6, M.cream], c: [7.6, M[p.coat]], l: [2.4, M.iron] }, body = tall ? [...rows.slice(0, 3), rows[3], ...rows.slice(3)] : rows, cells = picture(body, X, Y - body.length + 1, k, round(250 - 1.2 * 10400 / (y - 207.5)) + 2, { flip: way < 0, turn: .8, heat: .9, family: 1 })
      if (p.letter) cells.push([X + (way > 0 ? 4 : -1), Y - 4, 13, 13, M.white, .8, 1, 1, 0, 250]); cells.push([X, Y + 1, 5.6, 5.6, M.snow, .2, 0, 0, 0, 240], [X + 1, Y + 1, 5.6, 5.6, M.snow, .2, 0, 0, 0, 240], [X + 2, Y + 1, 5.8, 5.8, M.snow, .2, 0, 0, 0, 240]); put(p.id, cells)
    }
    if (S.walkers.some(p => p.gone)) S.walkers = S.walkers.filter(p => !p.gone)
  }
  const letters = () => {
    if (S.steps === null) { S.steps = want.steps; for (let k = max(0, want.steps - 4); k < want.steps; k++) send(k, true); return }
    if (want.steps < S.steps) { S.steps = want.steps; clear(); for (let k = max(0, want.steps - 4); k < want.steps; k++) send(k, true) } else while (S.steps < want.steps) { send(S.steps, w.still || want.steps - S.steps > 2); S.steps++ }
  }
  const clear = () => { for (const q of S.trails) put('trail' + q.id, null); S.trails = []; for (const p of S.walkers) if (p.letter) put(p.id, null); S.walkers = S.walkers.filter(p => !p.letter) }

  /* ── flag, smoke, steam, gulls ── */
  const flag = t => {
    const f = floor(t * (2.2 + 4 * live.gust)) % 6; if (f === S.flag) return; S.flag = f; const [x, y] = PLACE.flag, cells = []
    for (let i = 0; i < 12; i++) { const lift = round(sin(i * .75 - f * 1.047) * (i / 11) * 1.3), fold = cos(i * .75 - f * 1.047); for (let j = 0; j < 7; j++) { const moon = hypot(i - 4, j - 3) < 2.3 && hypot(i - 4.9, j - 3) > 1.7, star = i === 7 && j === 3; cells.push([x + i, y + j + lift, moon || star ? 13 : 7.6 + 1.6 * fold, moon || star ? 13 : 7.6 + 1.6 * fold, moon || star ? M.white : M.red, .7, 1.6, 5, 0, 56]) } } put('flag', cells)
  }
  const smoke = (t, dt) => {
    if (S.smoke.length < 26 && t > (S.puff || 0)) { S.puff = t + .42; S.smoke.push({ x: PLACE.smoke[0] + rand(-.8, .8), y: PLACE.smoke[1], age: 0, size: rand(1.4, 2.2), life: rand(8, 12) }) }
    for (const p of S.smoke) { p.age += dt; p.y -= dt * (5.4 - .26 * p.age); p.x += dt * (1.1 + .42 * p.age + 9 * live.gust) } S.smoke = S.smoke.filter(p => p.age < p.life)
  }
  const drawSmoke = () => { const c = ink('snow', mix(6.2, 11.5, w.ramp().day)); for (const p of S.smoke) { const u = p.age / p.life, r = p.size + 2.6 * u; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const d = hypot(i, j * 1.2); if (d < r && chance(i * 3 + j * 7 + round(p.size * 90)) > u * .7) spot(p.x + i, p.y + j, c, .42 * (1 - u) * (1 - .5 * d / r)) } } }
  const steam = (t, [x, y], power, n = 5) => { const c = ink('snow', 12); for (let i = 0; i < n; i++) { const u = (t * .22 + i / n) % 1; spot(x + sin(t * .9 + u * 5 + i) * (.6 + 2.2 * u) + 3 * live.gust * u * 4, y - u * 13, c, power * .55 * sin(u * PI)) } }
  const gulls = (t, h) => {
    if (h.sun.alt < 1 || want.dark || w.air.thick > .5) return; if (!S.gulls.length) for (let i = 0; i < 5; i++) S.gulls.push([rand(300, 460), rand(196, 226), rand(14, 34), rand(5, 11), rand(.12, .24) * (i % 2 ? 1 : -1), rand(0, 6)])
    const c = ink('white', 13); for (const [x, y, a, b, v, p] of S.gulls) { const X = x + a * cos(t * v + p), Y = y + b * sin(t * v + p) + 2 * sin(t * .3 + p), up = sin(t * 5 + p * 3) * (sin(t * .4 + p) > -.2 ? 1 : 0); spot(X, Y, c, .95); spot(X - 1, Y - (up > .1), c, .95); spot(X + 1, Y - (up > .1), c, .95); spot(X - 2, Y - (up > .5 ? 2 : up > -.3 ? 1 : 0) + (up < -.6), c, .7); spot(X + 2, Y - (up > .5 ? 2 : up > -.3 ? 1 : 0) + (up < -.6), c, .7) }
  }

  /* ── the turn of the year ── */
  const season = h => (h.day_.getUTCMonth() * 100 + h.day_.getUTCDate()), feasting = h => { const s = season(h); return s >= 1110 || s <= 10 }
  const tree = (t, h) => {
    const on = feasting(h) && PLACE.tree; if (!!on !== !!S.tree) { S.tree = on ? PLACE.tree : null; put('tree', on ? on.cells : null) }
  }
  const treeLights = t => {
    if (!S.tree || S.lampOn < .2) return; const HUES = [[1, .36, .30], [1, .80, .36], [.42, .78, 1], [.62, 1, .60], [1, .52, .86]]
    S.tree.bulbs.forEach(([x, y], i) => { const v = .55 + .45 * sin(t * (1 + chance(i) * 1.4) + i * 2.4); spot(x, y, HUES[i % 5], S.lampOn * (.35 + .65 * v)) }); const [x, y] = S.tree.top, v = .8 + .2 * sin(t * 1.3); for (const [i, j, a] of [[0, 0, 1], [1, 0, .8], [-1, 0, .8], [0, 1, .8], [0, -1, .9], [2, 0, .3], [-2, 0, .3], [0, -2, .4]]) spot(x + i, y + j, [1, .93, .62], a * v * S.lampOn)
  }
  const party = h => want.party || (season(h) === 1131 ? h.hour > 23.985 ? 1 : h.hour > 20 ? .06 : 0 : season(h) === 1 && h.hour < .4 ? 1 - h.hour * 1.6 : 0)
  const fire = (t, dt, h) => {
    const p = party(h); if (p > 0 && t > S.nextBurst && S.lampOn > .4) {
      S.nextBurst = t + rand(.25, 1.1) / max(.08, p); const x = rand(300, 560), y = rand(64, 150), n = floor(rand(34, 60)), hue = [[1, .36, .34], [1, .82, .42], [.50, .72, 1], [.86, .56, 1], [.56, 1, .74], [1, 1, .92]][floor(rand(0, 6))], ring = Math.random() < .3
      S.bursts.push({ x, y, hue, at: t + .9, from: 214, life: rand(1.8, 2.8), sparks: Array.from({ length: n }, (_, i) => { const a = i / n * 2 * PI + rand(-.08, .08), v = ring ? 25 : rand(6, 32); return [cos(a) * v, sin(a) * v, rand(.7, 1.1)] }) })
    } S.bursts = S.bursts.filter(b => t < b.at + b.life)
  }
  const drawFire = t => {
    for (const b of S.bursts) { const a = t - b.at; if (a < 0) { const u = 1 + a / .9; for (let i = 0; i < 6; i++) spot(b.x + sin(u * 9 + i) * .5, mix(b.from, b.y, 1 - (1 - u) ** 2) + i * 1.6, [1, .86, .6], (1 - i / 6) * .8); continue }
      const u = a / b.life, slow = 1 - Math.exp(-a * 2.6); for (const [vx, vy, q] of b.sparks) for (let k = 0; k < 4; k++) { const s = max(0, slow - k * .045), x = b.x + vx * s, y = b.y + vy * s + 7 * a * a * .5; if (y < 212) spot(x, y, k || a > .25 ? b.hue : [1, 1, 1], max(0, (1 - u) ** .8 * q * (1 - k * .26) * (u > .55 ? .5 + .5 * chance(vx + floor(t * 14)) : 1))) } }
  }

  /* ── lights that stand in the water, and lights that come and go ── */
  const lights = (t, h) => {
    columns.length = glows.length = 0; const on = S.lampOn, GOLD = [1, .74, .38]
    if (on > .1) { PLACE.columns.forEach(([x, y, p, long], i) => columns.push([x, y, p * on * (.7 + .3 * chance(i)), long, i % 4 === 3 ? [1, .88, .66] : GOLD])); columns.push([376, 217, .5 * on, 30, [.62, .62, 1]], [469, 214, .32 * on, 16, [.62, .62, 1]]) }
    if (S.ferry && on > .1) for (const d of [5, 12, 19]) columns.unshift([round(S.ferry.x) + d, S.ferry.y + 1, .8 * on, 20, GOLD])
    for (const b of S.bursts) { const a = t - b.at; if (a > 0 && a < 1.4) { columns.unshift([b.x, 214, 1 - a / 1.4, 60, b.hue]); if (glows.length < 4) glows.push([b.x, 330, 190, .7 * (1 - a / 1.4), b.hue.map(v => .5 + .5 * v)]) } }
    if (S.tree && on > .2) glows.push([S.tree.top[0], HY + 1, 24, .55 * on, [1, .7, .4]]); if (want.ask > 0 && on > .2) glows.push([seat().cat[0] + 9, seat().cat[1] + 6, 16, .30 + .12 * sin(t * 2.4), [1, .7, .4]])
  }

  const step = (t, dt) => {
    const h = look(); S.t0 ||= t; letters(); windows(h, t, dt); clock(h); tea(t); cat(t); tree(t, h); if (w.still) { flag(0); lights(t, h); return }
    if (t > S.wink) { S.wink = t + rand(9, 26); S.ear = t + .22 }
    traffic(t, dt); ferry(t, dt); flag(t); smoke(t, dt); fire(t, dt, h); people(t, dt); lights(t, h); if (t > S.nextWalk) { S.nextWalk = t + (h.hour > 8 && h.hour < 22 ? rand(24, 70) : rand(90, 240)); stroll(t) }
    if (t > S.nextComet) { S.nextComet = t + rand(120, 420); if (w.ramp().dark > .8 && live.cover < .5) S.comet = { x: rand(360, 760), y: rand(30, 90), at: t, way: Math.random() < .5 ? -1 : 1 } }
  }
  const dots = t => {
    const h = look(); bridge(t, h); drawSmoke(); if (!w.still) wake(t); if ((live.tea ?? .8) > .12) steam(t, [PLACE.tea[0] + 2, PLACE.tea[1] - 9], S.lampOn > .3 ? .8 : .5); steam(t, PLACE.kiosk.map((v, i) => i ? v - 5 : v + 2), .45, 4); gulls(t, h); treeLights(t); drawFire(t)
    const c = S.comet; if (c) { const a = t - c.at; if (a > .9) S.comet = null; else for (let i = 0; i < 16; i++) { const s = max(0, a * 80 - i * 1.5), x = c.x + c.way * s, y = c.y + s * .34; if (w.matter(floor(clamp(x, 0, 959)), floor(y)) === w.SKY) spot(x, y, [.92, .96, 1], (1 - i / 16) * sin(min(1, a / .9) * PI)) } }
  }
  return {
    step, dots, begin() { }, fresh() { clear(); S.steps = null },
    nudge(t) { S.ear = t + .3 }, report: () => ({ cars: S.cars.length, walkers: S.walkers.length, trails: S.trails.length, pose: S.pose, bursts: S.bursts.length }),
    play(name, t) { if (name === 'cat') { S.cat = 'show'; S.catAt = t + 8 } if (name === 'ferry') S.nextFerry = 0; if (name === 'walk') stroll(t); if (name === 'letter') send(floor(t) % 90, false); if (name === 'comet') S.comet = { x: 420, y: 50, at: t, way: 1 } }
  }
}
