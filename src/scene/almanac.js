/* Sun, moon and stars as they stand over the South Campus. Wherever the desk is, the clock is Istanbul's.
 * Low-precision formulas after the Astronomical Almanac: a few hundredths of a degree for the sun, a third of a degree for the moon. */
const CAMPUS = { lat: 41.0834, lon: 29.0524, zone: 3 }
const RAD = Math.PI / 180, sinD = d => Math.sin(d * RAD), cosD = d => Math.cos(d * RAD), turn = d => (d % 360 + 360) % 360

// Which way the picture looks (degrees from north) and how large the sky is drawn: cells per radian, twice the radius of the projection.
const VIEW = { azimuth: 100, scale: 460, x: 585, horizon: 206 }

/* Days since noon of 1 January 2000, and the angle of the sky over the campus. */
const almanac = ms => {
  const d = ms / 864e5 - 10957.5, tilt = 23.439 - 4e-7 * d, sidereal = turn(280.46061837 + 360.98564736629 * d + CAMPUS.lon)
  const equatorial = (lon, lat) => { const x = cosD(lon) * cosD(lat), y = cosD(tilt) * sinD(lon) * cosD(lat) - sinD(tilt) * sinD(lat), z = sinD(tilt) * sinD(lon) * cosD(lat) + cosD(tilt) * sinD(lat); return [turn(Math.atan2(y, x) / RAD), Math.asin(z) / RAD] }
  const local = (ra, dec) => { const H = sidereal - ra, alt = Math.asin(sinD(CAMPUS.lat) * sinD(dec) + cosD(CAMPUS.lat) * cosD(dec) * cosD(H)) / RAD; return { alt, az: turn(Math.atan2(-sinD(H) * cosD(dec), sinD(dec) * cosD(CAMPUS.lat) - cosD(dec) * cosD(H) * sinD(CAMPUS.lat)) / RAD) } }
  const g = 357.529 + .98560028 * d, sunLon = turn(280.459 + .98564736 * d + 1.915 * sinD(g) + .020 * sinD(2 * g)), sun = local(...equatorial(sunLon, 0))
  const T = d / 36525, L = 218.32 + 481267.881 * T, M = 134.9 + 477198.85 * T
  const moonLon = turn(L + 6.29 * sinD(M) - 1.27 * sinD(259.2 - 413335.38 * T) + .66 * sinD(235.7 + 890534.23 * T) + .21 * sinD(269.9 + 954397.70 * T) - .19 * sinD(357.5 + 35999.05 * T) - .11 * sinD(186.6 + 966404.05 * T))
  const moonLat = 5.13 * sinD(93.3 + 483202.03 * T) + .28 * sinD(228.2 + 960400.87 * T) - .28 * sinD(318.3 + 6003.18 * T) - .17 * sinD(217.6 - 407332.20 * T)
  const moon = local(...equatorial(moonLon, moonLat)); moon.phase = turn(moonLon - sunLon) / 360      // 0 new, a half full
  return { sidereal, sun, moon, local }
}

/* From the sky to the picture: stereographic, so constellations keep their shape. Behind the viewer it runs far out of the frame. */
const onPicture = ({ alt, az }) => {
  const a = az - VIEW.azimuth, x = cosD(alt) * sinD(a), y = sinD(alt), z = cosD(alt) * cosD(a), k = VIEW.scale / Math.max(.12, 1 + z)
  return [VIEW.x + x * k, VIEW.horizon - y * k]
}

/* Rows of the turn that takes a direction in the picture (right, up, ahead) to galactic coordinates; only the pole and the centre of our galaxy matter. */
const galaxy = sky => { const way = (ra, dec) => { const { alt, az } = sky.local(ra, dec), a = az - VIEW.azimuth; return [cosD(alt) * sinD(a), sinD(alt), cosD(alt) * cosD(a)] }; return [way(192.859, 27.128), way(266.405, -28.936)] }
