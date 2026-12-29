/* The hour as a palette.
 * The drawing stores what a cell is made of and how light it is, never a colour. This table turns both into the colour of
 * the hour: one column per tone and lamp light, one row per material, mixed in OKLab between a few painted hours. */
const TONES = 15, WARM = 9
const MATERIALS = { snow: 0, stone: 1, trim: 2, slate: 3, tile: 4, leaf: 5, bark: 6, wood: 7, iron: 8, fort: 9, pave: 10, glow: 11, glass: 12, far: 13, water: 14, sky: 15, fur: 16, red: 17, cream: 18, brick: 19, cloth: 20, white: 21, bridge: 22, led: 23, grass: 24, spring: 25, green: 26, bloom: 27, gold: 28, ember: 29, dry: 30, ink: 31 }
const palette = (() => {
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255)
  const linear = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, gamma = v => v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055
  const fromLinear = ([r, g, b]) => { const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b); return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s] }
  const toLinear = ([L, a, b]) => { const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3; return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s] }
  const lab = h => fromLinear(hex(h).map(linear)), labs = s => s.split(' ').map(lab), rgb = c => toLinear(c).map(v => gamma(Math.max(0, Math.min(1, v))))
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), unit = v => Math.max(0, Math.min(1, v))
  const along = (stops, t) => { const s = unit(t) * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(s)); return mix(stops[i], stops[i + 1], s - i) }

  // height of the sun | snow, shade to light | sky, top to rim | glow round the sun | how much a lamp still counts | how much colour is left in things
  const hour = (alt, snow, sky, glow, lamp, hue) => ({ alt, snow: labs(snow), sky: labs(sky), glow: lab(glow), lamp, hue })
  const HOURS = [
    hour(-15, '#070c22 #13265a #2e4f91 #6690cc #aeccee #f0f7fe', '#050919 #091230 #10204d #1b3169 #34437f #66588f', '#8d6a9a', 1, .55),
    hour(-8, '#0b1235 #21356f #476aad #829fd6 #bccfee #f3f6fd', '#0b1540 #162a63 #2c4789 #5367a3 #8d82b2 #cf9ca6', '#eba08a', .95, .62),
    hour(-2, '#171a42 #3c4079 #7068a6 #ab8fba #e6b9bd #ffe9d6', '#22327a #44539a #7568a8 #b47fa6 #ea9a92 #ffc48f', '#ffb273', .80, .82),
    hour(4, '#223056 #4a679d #8099c4 #b9c0d8 #f0dac8 #fff6e2', '#4a78b6 #7098c6 #9db2d0 #cfc7cf #f4d6b9 #ffe7b6', '#ffe0a0', .56, .95),
    hour(14, '#2a4766 #4f7ca6 #84aece #b7d5e6 #e2eff6 #fffefa', '#2a72c4 #4a93d8 #76b3e6 #a5cff0 #cfe6f6 #eef6f8', '#fff7e4', .38, 1)]
  // An evening one can still read dark words on: the light mode after sunset.
  const PALE = hour(0, '#3d4f7e #667cae #93a8d1 #bbcae5 #dce6f3 #f9fbfe', '#6f87bd #899dce #a5b6db #c2cce6 #dcdef0 #f3e6ec', '#f6dde2', .74, .88)
  const NOON = HOURS[4].snow

  // what things look like at noon, dark to light
  const OWN = {
    stone: '#1d2430 #374455 #5a6a80 #8291a6 #afbbc9 #e0e7ed', trim: '#434956 #767f8f #a5acb8 #cdd1d6 #e8e8e5 #fffcf4', slate: '#161f2e #2b3a52 #465a78 #6a80a0 #97abc6 #ccd9e8',
    tile: '#36120f #6b251a #a23e28 #cb613f #e38c69 #f6c5a6', leaf: '#081619 #12292b #22463c #3f6b4b #779c6a #bdd1a1', bark: '#140f10 #2c2122 #4e3a33 #785e4f #a78c77 #dbc7b1',
    wood: '#200f0c #4a2415 #7e421f #b56c34 #dfa05e #f8d6a3', iron: '#090e14 #151f29 #283743 #465866 #798d9b #bccad3', fort: '#1c2032 #39405a #626a86 #969bac #cbc7c4 #f6ecd8',
    pave: '#262d38 #475160 #6c7788 #949dab #c0c6cd #e9ebea', fur: '#32130c #75290f #c0591c #f0913a #fdbe6e #ffeac6', red: '#25060a #5d1018 #a11c25 #da3634 #f3806a #fdd0bd',
    cream: '#33240f #67491c #a77e36 #dbb15b #f4d695 #fff3d2', brick: '#2a1110 #54241d #86402f #b1604a #d28d74 #efc4ae', cloth: '#1a1330 #33265c #574496 #7f6cc4 #aca0e2 #dcd6f6', white: '#59616f #8d96a4 #bcc3cc #dfe3e7 #f3f4f4 #ffffff', bridge: '#1a2333 #33445f #56708f #8099b4 #b0c2d3 #e0e9f0',
    grass: '#0c1d0e #1a3a18 #2c5c1f #477f2a #6ea03e #abc977', spring: '#1b2a14 #36491b #556c25 #78923a #a3bd62 #d9e5a6', green: '#0a1a10 #12301a #1c4a24 #2f6a32 #57924d #9bc486',
    bloom: '#2a0c2b #511551 #7f2a70 #a84493 #c56fae #e3a3d0', gold: '#33240c #5e4314 #8a661d #b3892c #d6b452 #f1dc9a', ember: '#34110d #5c1d14 #862b1c #ad4326 #d16c44 #efb38c', dry: '#1f2611 #3d4b1a #586724 #77852f #9da64a #cbcc84', ink: '#07090d #10131b #1c202b #2b3140 #444d60 #727d92'
  }
  for (const k in OWN) OWN[k] = labs(OWN[k])
  const LIT = { fort: labs('#4a2a14 #8a5626 #c98d42 #ecc06c #f8dc9c #fff2cc'), stone: labs('#2c2620 #594a3e #8c7862 #b9a386 #dcc8a8 #f6e9d0') }      // what flood light makes of old stone
  const GLOW = labs('#120912 #4d1b18 #a14a1c #e68b34 #fdc665 #fff4cf'), GLASS = labs('#03060f #0a1428 #15264a #2b4678 #6187bd #c0daf2'), LED = labs('#0b1030 #2a2f8f #4f63e0 #6fa8ff #a9dcff #f2fcff')
  // Lamp light on blue snow does not turn grey on its way: it passes through mauve and rose before it is gold.
  const LAMPLIT = labs('#28306a #55478a #8f5f93 #cb7579 #ee985f #fab868 #fed080 #ffe3a4 #fff2cd'), POWER = [0, .10, .24, .44, .70, 1.02, 1.42, 1.9, 2.5]
  const VIVID = { fur: .9, red: .62, tile: .5, cream: .5, wood: .45, cloth: .7, grass: .12, spring: .15, green: .12, bloom: .30, gold: .35, ember: .40, dry: .12, ink: .2 }
  const PLANT = { grass: .62, spring: .55, green: .62, bloom: .30, gold: .15, ember: .10, dry: .55 }      // how much of its own green a leaf loses under a lamp

  // A light breath of the month on the light itself: fresh in spring, warm and bright in summer, golden in autumn.
  const SEASON = { winter: null, spring: [.015, -.005, .006], summer: [.02, .004, .028], autumn: [.004, .012, .046] }
  const cache = new Map(), MONTHS = ['winter', 'spring', 'summer', 'autumn']
  return (alt, evening = 0, month = 'winter') => {
    const sea = MONTHS.includes(month) ? month : 'winter'
    const eve = Math.round(unit(evening) * 40) / 40, key = (Math.round(alt * 20) + eve * 1e5) * 4 + MONTHS.indexOf(sea); if (cache.has(key)) return cache.get(key)
    let i = 0; while (i < HOURS.length - 2 && alt > HOURS[i + 1].alt) i++
    const A = HOURS[i], B = HOURS[i + 1], t = unit((alt - A.alt) / (B.alt - A.alt))
    const both = n => A[n].map((c, j) => mix(mix(c, B[n][j], t), PALE[n][j], eve)), number = n => (A[n] + (B[n] - A[n]) * t) * (1 - eve) + PALE[n] * eve
    let snow = both('snow'), sky = both('sky'); const tint = SEASON[sea]
    if (tint) { const add = c => c.map(([L, a, b]) => [Math.min(1, L + tint[0]), a + tint[1], b + tint[2]]); snow = add(snow); sky = add(sky) }
    const lamp = number('lamp'), hue = number('hue'), day = 1 - (lamp - .38) / .62
    const names = Object.keys(MATERIALS), lut = new Uint8Array(TONES * WARM * names.length * 4)
    for (const name of names) for (let q = 0; q < TONES; q++) {
      const u = q / (TONES - 1), lit = along(snow, u), noon = along(NOON, u); let base
      if (name === 'snow') base = lit
      else if (OWN[name]) { const own = along(OWN[name], u), vivid = VIVID[name] || 0, dark = Math.min(1.06, lit[0] / Math.max(.05, noon[0])), keep = hue + (1 - hue) * vivid, cast = .82 * (1 - vivid * .6); base = [unit(own[0] * (dark + (1 - dark) * vivid * .16)), own[1] * keep + (lit[1] - noon[1]) * cast, own[2] * keep + (lit[2] - noon[2]) * cast] }
      else if (name === 'glow') base = along(GLOW, u)
      else if (name === 'led') base = along(LED, u)
      else if (name === 'glass') base = mix(along(GLASS, u), mix(sky[2], lit, .3), .10 + .42 * day)
      else if (name === 'far') base = q < 9 ? mix(mix(along(snow, .10), sky[0], .25), sky[4], .10 + .66 * (1 - q / 8)) : mix(along(snow, .30 + (q - 9) * .10), sky[4], .34)      // 0..8 mist to dark, 9..14 snow over there
      else if (name === 'water') base = mix(mix(along(snow, .04 + u * .74), along(sky, .15 + u * .75), .55), [.30, -.02, -.07], .16 * day)
      else base = sky[0]
      const sleepy = PLANT[name] ? 1 - .20 * (1 - day) : 1; if (sleepy < 1) base = [base[0] * sleepy, base[1] * .85, base[2]]
      const plain = toLinear(base)
      for (let w = 0; w < WARM; w++) {
        let c = base
        if (w && name !== 'glow' && name !== 'led' && name !== 'sky') {
          if (name === 'snow' || name === 'water') {
            const hot = LAMPLIT[w], over = unit([0, .46, .76, .92, 1][w] ?? 1) * unit(lamp ** 1.7 * 1.04), wish = mix(base, [Math.min(1, hot[0] * (.70 + .022 * w + (.36 - .02 * w) * u)), hot[1], hot[2]], over)
            c = [Math.max(wish[0], base[0]), wish[1], wish[2]]
          } else {      // everything else gives back what it has of the lamp's own colour
            const own = toLinear(LIT[name] ? along(LIT[name], .16 + u * .84) : OWN[name] ? along(OWN[name], .16 + u * .84) : base), p = POWER[w] * lamp ** 1.4 * .92
            if (PLANT[name]) { const grey = (own[0] * .3 + own[1] * .6 + own[2] * .1) * 1.05; for (let j = 0; j < 3; j++) own[j] += (grey - own[j]) * PLANT[name] }
            c = fromLinear([plain[0] + own[0] * p * 1.22, plain[1] + own[1] * p * .70, plain[2] + own[2] * p * .27].map(v => v / (1 + Math.max(0, v - .55) * .55)))
          }
        }
        const v = rgb(c), o = (names.indexOf(name) * TONES * WARM + w * TONES + q) * 4
        for (let j = 0; j < 3; j++) lut[o + j] = Math.round(v[j] * 255); lut[o + 3] = 255
      }
    }
    const out = { sky: sky.map(rgb), glow: rgb(mix(mix(A.glow, B.glow, t), PALE.glow, eve)), lut, lamp, day, dark: unit((-alt - 4) / 8) * (1 - eve) }
    if (cache.size > 40) cache.clear(); cache.set(key, out); return out
  }
})()
