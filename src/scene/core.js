/* The scene. It runs in a worker and knows nothing of Hermes: the page tells it what to show (`want`), and it walks there slowly (`live`).
 * Everything is worked out on a small raster of about 600 by 380 cells; the browser enlarges it by a whole number. */
function createScene(canvas, cfg, tell) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' })
  if (!gl) return null
  const AW = 960, AH = 420, PLACE = cfg.place, { max, min, round, floor, ceil, sin, cos, abs, exp, PI } = Math
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
  const rand = (a, b) => a + Math.random() * (b - a), chance = n => { const v = sin(n * 127.1 + 3.7) * 43758.5453; return v - floor(v) }

  /* ── the clock of the scene: it stands still while no picture is drawn, so whoever was on his way goes on from where he stood ── */
  const raw = () => performance.now() / 1000, halt_ = { away: 0, at: null, beat: raw() }
  const now = () => (halt_.at ?? raw()) - halt_.away + cfg.shift
  const goOn = () => { const r = raw(), gap = r - (halt_.at ?? halt_.beat); if (halt_.at !== null || gap > 1.5) halt_.away += max(0, gap - .03); halt_.at = null; halt_.beat = r }
  let lost = false; canvas.addEventListener('webglcontextlost', () => { if (lost) return; lost = true; stop(); tell({ lost: true }) })

  /* ── the drawing: four seasons, each three sheets of 960 by 420 cells, one season under the other in the picture (see src/draw/scene.py) ── */
  const SEASONS = ['winter', 'spring', 'summer', 'autumn'], SIZES = AW * AH * 4
  const calendar = ms => { const m = new Date(ms + CAMPUS.zone * 36e5).getUTCMonth(); return m >= 2 && m <= 4 ? 'spring' : m >= 5 && m <= 7 ? 'summer' : m >= 8 && m <= 10 ? 'autumn' : 'winter' }
  const paper = new OffscreenCanvas(AW, AH * 3).getContext('2d', { willReadFrequently: true, colorSpace: 'srgb' })
  const clean = [0, 1, 2].map(() => new Uint8Array(SIZES)), art = [0, 1, 2].map(() => new Uint8Array(SIZES)), dirt = []
  let season = calendar(Date.now())
  const dress = key => {      // fold one season's three sheets off the picture
    const k = Math.max(0, SEASONS.indexOf(key)); paper.clearRect(0, 0, AW, AH * 3); paper.drawImage(cfg.art, 0, k * AH * 3, AW, AH * 3, 0, 0, AW, AH * 3)
    const all = paper.getImageData(0, 0, AW, AH * 3).data
    for (const s of [0, 1, 2]) { clean[s].set(all.subarray(s * SIZES, (s + 1) * SIZES)); art[s].set(clean[s]) }
    season = key
  }
  dress(season)
  const at = (x, y) => (y * AW + x) * 4, matter = (x, y) => clean[1][at(x, y)] >> 3, layer = (x, y) => clean[2][at(x, y)]
  const SKY = MATERIALS.sky, WATER = MATERIALS.water

  /* Whoever moves is written into the sheets, so he stands in the light of the hour like everything else.
   * A cell is [x, y, tone from the left, tone from the right, material, relief, heat, lamp family, room, layer]. */
  const cast = new Map()
  const write = ([x, y, a, b, mat, rel = .5, heat = 0, family = 0, room = 0, deep = 200]) => {
    if (x < 0 || x >= AW || y < 0 || y >= AH) return; const i = at(x, y); if (clean[2][i] > deep) return
    art[0][i] = clamp(a, 0, 15) * 17; art[0][i + 1] = clamp(b, 0, 15) * 17; art[0][i + 2] = clamp(round(heat / .5333), 0, 15) * 16 + family; art[1][i] = mat * 8; art[1][i + 1] = clamp(rel, 0, 1) * 240; art[1][i + 2] = room; art[2][i] = deep; art[2][i + 1] = 0
  }
  const boxOf = cells => { let x0 = AW, y0 = AH, x1 = -1, y1 = -1; for (const [x, y] of cells) { x0 = min(x0, x); y0 = min(y0, y); x1 = max(x1, x); y1 = max(y1, y) } x0 = max(0, x0); y0 = max(0, y0); x1 = min(AW - 1, x1); y1 = min(AH - 1, y1); return x1 < x0 || y1 < y0 ? null : [x0, y0, x1, y1] }
  const meet = (a, b) => a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3]
  const put = (name, cells) => {
    const had = cast.get(name)?.box, box = cells?.length ? boxOf(cells) : null; if (!had && !box) return; cast.delete(name); if (box) cast.set(name, { cells, box })
    for (const area of [had, box]) if (area) { for (let y = area[1]; y <= area[3]; y++) for (const s of [0, 1, 2]) art[s].set(clean[s].subarray(at(area[0], y), at(area[2], y) + 4), at(area[0], y)); dirt.push(area) }
    for (const other of cast.values()) if (had && meet(other.box, had) || box && meet(other.box, box)) other.cells.forEach(write)
  }

  // Midnight turns the calendar: the same view in the colours of the new month. What is out on the square stays out.
  const reseason = key => {
    if (key === season) return
    dress(key); for (const q of cast.values()) q.cells.forEach(write)
    for (const s of [0, 1, 2]) { on(['a', 'b', 'c'][s]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, AW, AH, 0, gl.RGBA, gl.UNSIGNED_BYTE, art[s]) }
    dirt.length = 0; lastScene = -1; heavensAt = -1e9; starsAt = -1e9
  }

  /* ── the graphics card ── */
  const build = (v, f) => {
    const p = gl.createProgram()
    for (const [type, text] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw Error('shader: ' + gl.getShaderInfoLog(s)); gl.attachShader(p, s) }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw Error('link: ' + gl.getProgramInfoLog(p))
    const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n.replace('[0]', '')] = gl.getUniformLocation(p, n) } return { p, u }
  }
  const scene = build(QUAD, SCENE), dots = build(DOT_V, DOT_F), flakes = build(FLAKE_V, FLAKE_F), last = build(QUAD, LAST)
  const UNIT = { a: 0, b: 1, c: 2, lut: 3, noise: 4, rooms: 5, stars: 6, still: 7, moving: 8 }, tex = {}
  const on = name => { gl.activeTexture(gl.TEXTURE0 + UNIT[name]); gl.bindTexture(gl.TEXTURE_2D, tex[name]) }
  const texture = (name, w, h, px, filter = gl.NEAREST, wrap = gl.CLAMP_TO_EDGE) => {
    if (!tex[name]) { tex[name] = gl.createTexture(); on(name); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, filter); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, wrap) } else on(name)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, px)
  }
  ;['a', 'b', 'c'].forEach((n, s) => texture(n, AW, AH, art[s]))
  const rooms = new Uint8Array(256 * 4), STARS_H = 300, starMap = new Uint8Array(AW * STARS_H * 4); texture('rooms', 256, 1, rooms); texture('stars', AW, STARS_H, starMap); texture('lut', TONES * WARM, Object.keys(MATERIALS).length, null)
  {      // smooth noise that tiles, two independent channels
    const n = 256, px = new Uint8Array(n * n * 4)
    for (const ch of [0, 1]) {
      const sum = new Float32Array(n * n); let amp = .5, seed = 1863 + ch * 97; const r = () => (seed = seed * 16807 % 2147483647) / 2147483647
      for (let cells = 5; cells <= 80; cells *= 2, amp *= .5) {
        const g = Float32Array.from({ length: cells * cells }, r)
        for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const X = x / n * cells, Y = y / n * cells, i = X | 0, j = Y | 0, i1 = (i + 1) % cells, j1 = (j + 1) % cells; let u = X - i, v = Y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); sum[y * n + x] += amp * mix(mix(g[j * cells + i], g[j * cells + i1], u), mix(g[j1 * cells + i], g[j1 * cells + i1], u), v) }
      }
      for (let i = 0; i < n * n; i++) px[i * 4 + ch] = clamp(((sum[i] / .97 - .5) * 1.7 + .5) * 255, 0, 255)
    }
    texture('noise', n, n, px, gl.LINEAR, gl.REPEAT)
  }
  const quad = gl.createVertexArray(); gl.bindVertexArray(quad); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  const pairs = buffer => { const v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16) } return v }
  const dotInk = gl.createBuffer(), dotField = pairs(dotInk), seeds = gl.createBuffer(), snowField = pairs(seeds), frames = { still: gl.createFramebuffer(), moving: gl.createFramebuffer() }; let sown = 0
  const send = () => {      // only the corner that changed goes to the graphics card
    if (!dirt.length) return; gl.pixelStorei(gl.UNPACK_ROW_LENGTH, AW)
    for (const [x0, y0, x1, y1] of dirt) ['a', 'b', 'c'].forEach((n, s) => { on(n); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, x0); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, y0); gl.texSubImage2D(gl.TEXTURE_2D, 0, x0, y0, x1 - x0 + 1, y1 - y0 + 1, gl.RGBA, gl.UNSIGNED_BYTE, art[s]) })
    for (const p of [gl.UNPACK_ROW_LENGTH, gl.UNPACK_SKIP_PIXELS, gl.UNPACK_SKIP_ROWS]) gl.pixelStorei(p, 0); dirt.length = 0
  }

  /* ── what is asked for, and where the picture has got to ── */
  const want = { dark: true, at: null, dim: 1, fall: 1, run: 1, work: 0, load: .1, subs: 0, ask: 0, tea: .8, steps: 0, floor: .85, words: null, talk: 0, left: 0, right: 0, pace: 1, hurry: 0, cloud: null, air: null, party: 0, veil: [.04, .06, .125] }
  const live = { dim: -1, half: 1, ember: 1, fall: 0, work: 0, load: .1, words: 0, alt: null, eve: 0, side: 0, shine: .3, front: 0, cover: .4, lamp: cfg.still ? 1 : 0, gust: 0, ox: 0, oy: 0, left: 0, right: 0, tea: null, cars: .1 }
  const air = { fine: .42, mid: .08, big: 0, speed: .85, wind: 1, swing: .8, thick: .08 }, aloft = { fell: 40, blown: 0, drift: Date.now() / 6e6 % 50 }
  let cols = 1, rows = 1, k = 3, ox = 0, oy = 0, words = null, ramp = palette(-30), rampKey = '', birth = now()
  const ink = (name, tone, warm = 0) => { const o = (MATERIALS[name] * TONES * WARM + clamp(warm | 0, 0, WARM - 1) * TONES + clamp(round(tone), 0, TONES - 1)) * 4, l = ramp.lut; return [l[o] / 255, l[o + 1] / 255, l[o + 2] / 255] }

  /* ── the sky over Istanbul ── */
  const clockMs = () => want.at ?? Date.now(), istanbul = ms => new Date(ms + CAMPUS.zone * 36e5)
  let heavens = null, heavensAt = -1e9, starsAt = -1e9
  const look = force => {
    const ms = clockMs(), sea = calendar(ms); if (sea !== season) reseason(sea)
    if (!force && heavens && abs(ms - heavensAt) < 5000 && heavens.dark_ === want.dark) return heavens; heavensAt = ms
    const sky = almanac(ms), high = sky.sun.alt, d = istanbul(ms), hour = d.getUTCHours() + d.getUTCMinutes() / 60 + d.getUTCSeconds() / 3600, morning = hour < 12
    // Light words need a dark sky, dark words a bright one. In the dark mode the day never gets further than dawn, in the light mode the evening never gets darker than dusk.
    const alt = want.dark ? high > -9 ? min(-2.2, -9 + (high + 9) * .30) : high : max(3.2, high), eve = want.dark ? 0 : clamp((2 - high) / 8, 0, 1)
    const [sx, sy] = onPicture(sky.sun), up = want.dark ? 0 : smooth(-1, 5, high), dawn = 585 + VIEW.scale * Math.tan((sky.sun.az > 40 && sky.sun.az < 170 && high < 8 ? sky.sun.az : PLACE.dawn ?? 112) / 2 * RAD - VIEW.azimuth / 2 * RAD)
    const [mx, my] = onPicture(sky.moon), full = .5 - .5 * cos(sky.moon.phase * 2 * PI), there = smooth(-1.5, 3, sky.moon.alt) * (want.dark ? mix(.35, 1, smooth(-3, -10, alt)) : .45 * smooth(12, 2, high)), glow = want.dark ? smooth(-12, -5, alt) * (morning || high > 0 ? 1 : .62) : (1 - eve) * mix(1, .35, smooth(8, 24, high))
    const away = sky.sun.az > 190 ? smooth(190, 235, sky.sun.az) : 0
    heavens = { ...sky, dark_: want.dark, hour, day_: d, alt, eve, full, sunAt: want.dark ? [dawn, VIEW.horizon + 3, glow, alt] : [high > -1 ? sx : dawn, high > -1 ? sy : VIEW.horizon + 3, glow, max(high, alt - 4)], moonAt: [mx, my, sky.moon.phase, there],
      side: up > .1 ? clamp((sx - 620) / 260, -1, 1) * (1 - away) + .55 * away : there * full > .15 ? clamp((mx - 600) / 300, -1, 1) : -.25, shine: max(up * .95, there * full * .9, want.dark ? .28 + .3 * glow : .4), front: up * away }
    return heavens
  }
  // Every star where it stands tonight. Halls, hills and trees hide them, so a star is only written where the sheet shows sky.
  const fixed = Uint8Array.from(atob(STARS), c => c.charCodeAt(0)), star = new DataView(fixed.buffer)
  const starfield = () => {
    const h = look(); starMap.fill(0)
    for (let i = 0; i < fixed.length; i += 6) {
      const ra = star.getUint16(i, true) / 65535 * 360, dec = star.getUint16(i + 2, true) / 65535 * 180 - 90, mag = star.getUint8(i + 4) / 30 - 2, bv = star.getUint8(i + 5) / 80 - .5, p = h.local(ra, dec); if (p.alt < .5) continue
      const [fx, fy] = onPicture(p), x = floor(fx), y = floor(fy); if (x < 1 || x >= AW - 1 || y < 1 || y >= STARS_H - 1 || matter(x, y) !== SKY) continue
      const power = clamp(1.12 - .185 * mag, .20, 1) * smooth(0, 14, p.alt + 3), hue = bv < 0 ? [.68, .80, 1] : bv < .4 ? [.88, .93, 1] : bv < .9 ? [1, .95, .84] : [1, .82, .62], phase = 1 + floor(chance(i) * 254)
      const dot = (X, Y, q) => { if (matter(X, Y) !== SKY) return; const o = at(X, Y); for (let j = 0; j < 3; j++) starMap[o + j] = max(starMap[o + j], hue[j] * q * 255); starMap[o + 3] = phase }
      dot(x, y, power); if (mag < 1.3) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) dot(x + a, y + b, power * (mag < .3 ? .42 : .26))
    }
    on('stars'); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, AW, STARS_H, gl.RGBA, gl.UNSIGNED_BYTE, starMap)
  }

  /* ── which part of the drawing this window sees. From the bench on the left to the clock on the right is what should be in view ── */
  const aim = () => { const left = want.left * cols, open = (1 - want.left - want.right) * cols, spare = open - (PLACE.frame[1] - PLACE.frame[0]), x = spare >= 0 ? PLACE.frame[0] - spare * .42 : PLACE.hub[0] - open * (PLACE.hub[0] - PLACE.frame[0]) / (PLACE.frame[1] - PLACE.frame[0]); return clamp(round(x - left), 0, max(0, AW - cols)) }
  const tilt = () => min(round(PLACE.stand - want.floor * rows), AH - rows)
  const frame = (w, h) => {
    k = max(2, ceil(w / AW), round(min(w / 620, h / 330))); cols = min(AW, ceil(w / k)); rows = ceil(h / k); ox = live.ox = aim(); oy = live.oy = tilt(); canvas.width = cols; canvas.height = rows
    for (const n of ['still', 'moving']) { texture(n, cols, rows, null); gl.bindFramebuffer(gl.FRAMEBUFFER, frames[n]); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex[n], 0) }
    lastScene = -1; sow(); place()
  }
  const place = () => tell({ grid: [cols, rows, ox, oy, k] })

  /* ── who lives here (life.js) ── */
  const ink4 = []      // loose cells over the picture: x, y, size, colour, how solid
  const spot = (x, y, c, a = 1, size = 1) => { if (a > .03) ink4.push(x - ox, y - oy, size, 0, c[0], c[1], c[2], a) }
  const glows = [], columns = []      // lights that come and go: [x, y, reach, power, tint], and lights that stand in the water: [x, row, strength, length, colour]
  const light = (family, on_) => { groups[family] = on_ }
  const groups = new Float32Array(16)
  const room = (id, v) => { const q = clamp(round(v * 255), 0, 255); if (rooms[id * 4] !== q) { rooms[id * 4] = q; roomsNew = true } }; let roomsNew = true
  const world = { PLACE, want, live, air, seasonNow: () => season, look, now, put, spot, glows, columns, light, room, ink, matter, layer, clean, at, rand, clamp, mix, smooth, chance, tell, still: cfg.still, store: cfg.memory || {}, ramp: () => ramp, view: () => [ox, oy, cols, rows], seen: (x, more = 6) => x > ox + want.left * cols + more && x < ox + (1 - want.right) * cols - more, SKY, WATER }
  const folk = createLife(world)

  /* ── snow that falls: one sees it where there is light ── */
  const sow = () => {
    const cells = min(26, cols * rows / 1e4), a = []
    for (const [kind, per, deep] of [[0, 104, 1.5], [1, 44, 1.1], [2, 10, .8]]) for (let i = round(per * cells); i > 0; i--) a.push(Math.random(), Math.random(), Math.random() ** deep, Math.random(), kind, rand(.3, .9), rand(0, 6.28), Math.random())
    sown = a.length / 8; gl.bindBuffer(gl.ARRAY_BUFFER, seeds); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(a), gl.STATIC_DRAW)
  }
  const beamAt = new Float32Array(24 * 4), beamInk = new Float32Array(24 * 3)
  const beams = () => {
    const l = live.lamp * (1 - .8 * ramp.day), all_ = PLACE.lamps.map(([x, y, r, p, f]) => [x, y, r, p * l * (groups[f] || 0), 1, .80, .50]), h = look()
    if (h.moonAt[3] * h.full > .1) all_.push([h.moonAt[0], h.moonAt[1], 52, .6 * h.full * h.moonAt[3] * ramp.dark, .90, .95, 1])
    const seen = all_.filter(b => b[3] > .03 && b[0] > ox - 40 && b[0] < ox + cols + 40).slice(0, 24); seen.forEach((b, i) => { beamAt.set([b[0] - ox, b[1] - oy, 1 / (b[2] * b[2]), b[3]], i * 4); beamInk.set(b.slice(4, 7), i * 3) }); return seen.length
  }
  const snowing = t => {
    const all_ = live.fall * smooth(.4, 2.6, t - birth + (cfg.still ? 9 : 0)); if (all_ < .01 || !sown) return
    const u = flakes.u, n = beams(), calm = 1 - ramp.day * clamp(1.6 - air.fine / .1, 0, 1), cold = ink('snow', 12.5), full = look().full * look().moonAt[3], talk = clamp((1 - live.dim) / .5, 0, 1), c = cfg.cell || 1
    gl.useProgram(flakes.p); gl.uniform2f(u.uGrid, cols, rows); gl.uniform1f(u.uTime, t % 9000); gl.uniform1f(u.uFell, aloft.fell); gl.uniform1f(u.uBlown, aloft.blown); gl.uniform1f(u.uSwing, air.swing); gl.uniform1f(u.uAll, all_); gl.uniform1f(u.uBase, mix(.42 + .14 * full, .92, ramp.day)); gl.uniform3f(u.uHow, air.fine * calm, air.mid * calm, air.big * calm); gl.uniform3fv(u.uCold, cold)
    if (n) { gl.uniform4fv(u.uBeam, beamAt); gl.uniform3fv(u.uTone, beamInk) } gl.uniform1i(u.uBeams, n); gl.uniform4f(u.uCalm, words ? words[0] : 0, words ? words[1] : 0, words && live.words > .5 ? words[2] + 8 : 0, words ? words[3] + 6 : 0); gl.uniform4f(u.uLines, cols * (want.lines?.[0] ?? .1), cols * (want.lines?.[1] ?? .95), 0, want.talk * talk * (want.dark ? 1 : .5))
    gl.bindVertexArray(snowField); gl.drawArrays(gl.POINTS, 0, sown)
  }

  /* ── one picture ── */
  let lastScene = -1
  const v3 = new Float32Array(18), lightAt = new Float32Array(48), lightInk = new Float32Array(36), columnAt = new Float32Array(112), columnInk = new Float32Array(84)
  const paintScene = t => {
    const h = look(), u = scene.u, key = `${season}|${live.alt.toFixed(2)}|${live.eve.toFixed(2)}`
    if (key !== rampKey) { rampKey = key; ramp = palette(live.alt, live.eve, season); on('lut'); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, TONES * WARM, Object.keys(MATERIALS).length, gl.RGBA, gl.UNSIGNED_BYTE, ramp.lut) }
    if (abs(clockMs() - starsAt) > 20000 && ramp.dark > .02) { starsAt = clockMs(); starfield() }
    if (roomsNew) { roomsNew = false; on('rooms'); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, 1, gl.RGBA, gl.UNSIGNED_BYTE, rooms) }
    send(); gl.useProgram(scene.p); for (const [n, unit] of [['uA', 'a'], ['uB', 'b'], ['uC', 'c'], ['uLut', 'lut'], ['uNoise', 'noise'], ['uRooms', 'rooms'], ['uStars', 'stars']]) { gl.uniform1i(u[n], UNIT[unit]); on(unit) }
    gl.uniform2i(u.uGrid, cols, rows); gl.uniform2i(u.uOrg, ox, oy); ramp.sky.forEach((c, i) => v3.set(c, i * 3)); gl.uniform3fv(u.uSky, v3); gl.uniform3fv(u.uGlow, ramp.glow); const [pole, core] = galaxy(h); gl.uniform3fv(u.uPole, pole); gl.uniform3fv(u.uCore, core)
    const set = { uTime: t % 9000, uDay: ramp.day, uDark: ramp.dark, uSide: live.side, uShine: live.shine, uFront: live.front, uCover: live.cover, uThick: air.thick * live.fall, uDrift: aloft.drift, uGust: live.gust, uMist: smooth(-14, -7, h.sun.alt) * smooth(16, 5, h.sun.alt) * (h.hour < 12 ? 1 : .25) * (1 - air.thick) }; for (const n in set) gl.uniform1f(u[n], set[n])
    gl.uniform4fv(u.uSun, h.sunAt); gl.uniform4fv(u.uMoon, h.moonAt); gl.uniform4f(u.uWords, ...(words && live.words > .02 ? [words[0], words[1], words[2] * mix(.6, 1, live.words), words[3] * mix(.6, 1, live.words)] : [0, 0, 0, 0])); gl.uniform1fv(u.uGroup, groups)
    const L = glows.slice(0, 12), C = columns.filter(c => c[0] > ox - 30 && c[0] < ox + cols + 30).slice(0, 28); L.forEach((g, i) => { lightAt.set(g.slice(0, 4), i * 4); lightInk.set(g[4] || [1, .7, .4], i * 3) }); C.forEach((c, i) => { columnAt.set(c.slice(0, 4), i * 4); columnInk.set(c[4], i * 3) })
    gl.uniform1i(u.uLights, L.length); if (L.length) { gl.uniform4fv(u.uLight, lightAt); gl.uniform3fv(u.uTint, lightInk) } gl.uniform1i(u.uColumns, C.length); if (C.length) { gl.uniform4fv(u.uColumn, columnAt); gl.uniform3fv(u.uHue, columnInk) }
    gl.bindFramebuffer(gl.FRAMEBUFFER, frames.still); gl.viewport(0, 0, cols, rows); gl.disable(gl.BLEND); gl.bindVertexArray(quad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }
  const draw = full => {
    if (gl.isContextLost() || cols < 2) return; const t = now()
    if (full || t < lastScene || t - lastScene > 1 / cfg.sceneFps - .006) { paintScene(t); lastScene = t }
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, frames.still); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, frames.moving); gl.blitFramebuffer(0, 0, cols, rows, 0, 0, cols, rows, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, frames.moving); gl.viewport(0, 0, cols, rows)
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); ink4.length = 0; folk.dots(t)
    if (ink4.length) { gl.useProgram(dots.p); gl.uniform2f(dots.u.uGrid, cols, rows); gl.bindVertexArray(dotField); gl.bindBuffer(gl.ARRAY_BUFFER, dotInk); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(ink4), gl.DYNAMIC_DRAW); gl.drawArrays(gl.POINTS, 0, ink4.length / 8) }
    snowing(t); gl.disable(gl.BLEND)
    const u = last.u; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cols, rows); gl.useProgram(last.p); on('moving'); gl.uniform1i(u.uTex, UNIT.moving); gl.uniform2f(u.uGrid, cols, rows); gl.uniform1f(u.uDim, live.dim); gl.uniform1f(u.uEmber, min(1, live.ember * 1.22)); gl.uniform1f(u.uPale, want.dark ? 0 : 1); gl.uniform1f(u.uBar, want.bar ? want.bar * rows : 14); gl.uniform3fv(u.uVeil, want.veil)
    gl.uniform4f(u.uLines, cols * (want.lines?.[0] ?? 0), (want.lines?.[1] ?? 1) * cols, 0, want.lines && want.talk ? 1 : 0); gl.bindVertexArray(quad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }

  /* ── time goes by ── */
  const HOW = { settle: ['alt', 'eve', 'side', 'shine', 'front'], cost: { frames: 0, ms: 0 } }
  const arrive = () => {      // everything at once where it is wanted, for a picture that stands still
    const h = look(true); if (cols > 1 && (aim() !== ox || tilt() !== oy)) { ox = live.ox = aim(); oy = live.oy = tilt(); place() }
    for (const n of HOW.settle) live[n] = h[n]; live.dim = live.half = live.ember = want.dim; live.fall = want.fall; live.work = want.work; live.load = live.cars = want.load; live.left = want.left; live.right = want.right; live.cover = want.cloud ?? .4; live.words = want.words ? 1 : 0; words = want.words; if (want.air) Object.assign(air, want.air); live.tea = want.tea
  }
  const step = dt => {
    const t = now(), ease = s => 1 - exp(-dt / s), h = look()
    if (live.alt === null) { const f = live.fall; arrive(); live.fall = f }
    { const down = want.dim < live.dim      // the light is turned down softly: first the cold light of sky and snow, what glows holds on for a moment; on the way back it is the first
      live.half += (want.dim - live.half) * ease(down ? .2 : .38); live.dim += (live.half - live.dim) * ease(down ? .26 : .55); live.ember += (live.half - live.ember) * ease(down ? .85 : .2) }
    for (const n of HOW.settle) live[n] += (h[n] - live[n]) * ease(n === 'alt' || n === 'eve' ? .8 : 1.4)
    live.fall += (want.fall - live.fall) * ease(want.fall > live.fall ? .9 : 1.8); live.work += (want.work - live.work) * ease(want.work > live.work ? .9 : 2.4); live.load += (want.load - live.load) * ease(5); live.lamp += (1 - live.lamp) * ease(.7); live.words += ((want.words ? 1 : 0) - live.words) * ease(.5); if (want.words) words = want.words
    live.left += (want.left - live.left) * ease(.16); live.right += (want.right - live.right) * ease(.16); live.tea = live.tea === null ? want.tea : live.tea + ((want.tea ?? .8) - live.tea) * ease(6)
    if (want.air) for (const n in air) air[n] += ((want.air[n] ?? air[n]) - air[n]) * ease(want.hurry ? 2.5 : 24); live.cover += ((want.cloud ?? .4) - live.cover) * ease(want.hurry ? 2.5 : 20)
    const breath = sin(t * .071 + 2) * sin(t * .0313) * sin(t * .19 + .7), squall = max(0, air.wind - 1.2) * (.20 + .16 * sin(t * .83) * sin(t * .31 + 1)); live.gust = clamp((breath * 2.6 - .35) * min(1.25, .45 + .55 * air.wind) + squall, 0, 1)      // mostly nothing, now and then a breath
    aloft.fell += dt * air.speed * (1 + .35 * live.gust); aloft.blown += dt * (2.4 * sin(t * .11) + 1.6 * sin(t * .037 + 1.3) + 11 * max(0, air.wind - 1) + 16 * live.gust * min(1.5, air.wind)); aloft.drift += dt * .00036 * (.6 + .6 * air.wind)
    if (abs(live.ox - aim()) > .4) { live.ox += (aim() - live.ox) * ease(.16); if (round(live.ox) !== ox) { ox = round(live.ox); lastScene = -1; place() } }      // a panel opens: the view slides along with it
    if (abs(live.oy - tilt()) > .4) { live.oy += clamp((tilt() - live.oy) * ease(.55), -.9, .9); if (round(live.oy) !== oy) { oy = round(live.oy); lastScene = -1; place() } }
    folk.step(t, dt)
  }
  let timer = 0, nap = 0, then = 0, held = !!cfg.still, late = 1, easy = 0
  const stop = () => { halt_.at ??= raw(); clearTimeout(nap); if (timer > 0) cancelAnimationFrame(timer); timer = 0 }, rate = n => cfg.fps * want.pace * (n < easy ? .5 : 1)
  const tick = () => {
    const n = performance.now(), each = 1000 / rate(n); if (n - then < each - 3) { timer = requestAnimationFrame(tick); return }
    goOn(); if (n > easy) { late += (min(6, (n - then) / each) - late) * .02; if (late > 1.6) { late = 1; easy = n + 9e4; tell({ easy: true }) } }      // the machine has other work: half as many pictures will do for a while
    timer = -1; nap = setTimeout(() => { timer = requestAnimationFrame(tick) }, max(0, each - 12))
    const dt = min(.1, (n - then) / 1000); then = n; step(dt); draw(false); HOW.cost.frames++; HOW.cost.ms += performance.now() - n
    if (!want.run && live.fall < .004) { live.fall = 0; draw(true); stop(); tell({ asleep: true }) }
  }
  const start = () => { if (timer || held || lost || cols < 2) return; then = performance.now() - 33; tick() }
  const shot = () => { arrive(); goOn(); folk.step(now(), 0); draw(true); halt_.at = raw() }      // one picture, and nothing moves
  folk.begin?.()
  return {
    size(w, h, d) { frame(round(w * d), round(h * d)); if (held) shot(); else { if (live.alt !== null) draw(true); start() } },
    set(next) { if (next.steps !== undefined && next.steps < want.steps) folk.fresh?.(); const sky = 'dark' in next && next.dark !== want.dark || 'at' in next && next.at !== want.at; Object.assign(want, next); if (sky) heavensAt = -1e9; if (held) { if (cols > 1) shot() } else if (!timer && want.run) start(); else if (!timer && cols > 1) shot() },
    hold(on_) { held = on_; if (on_) { stop(); if (cols > 1) shot() } else start() },
    nudge() { folk.nudge?.(now()) },
    play(name) { folk.play(name, now()) },
    report() { tell({ cost: { ...HOW.cost, grid: [cols, rows, k], folk: folk.report?.() } }); HOW.cost.frames = HOW.cost.ms = 0 },
    end() { lost = true; stop(); gl.getExtension('WEBGL_lose_context')?.loseContext() }
  }
}
