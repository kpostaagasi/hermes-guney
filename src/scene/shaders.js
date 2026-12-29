/* Everything is worked out on a small raster of about 600 by 380 cells; the browser enlarges it by a whole number. */
const M = MATERIALS
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
`
const QUAD = `#version 300 es
layout(location=0) in vec2 at; void main() { gl_Position = vec4(at, 0., 1.); }`

const SCENE = HEAD + `
uniform sampler2D uA, uB, uC, uLut, uNoise, uRooms, uStars;
uniform ivec2 uGrid, uOrg;
uniform float uTime, uDay, uDark, uSide, uShine, uFront, uCover, uThick, uDrift, uSwell, uGust, uMist;
uniform vec3 uSky[6], uGlow, uPole, uCore;
uniform vec4 uSun, uMoon, uWords;            // place on the picture, then: strength and height | phase and strength
uniform float uGroup[16];                    // how bright each family of lamps is
uniform vec4 uLight[12]; uniform vec3 uTint[12]; uniform int uLights;      // lights that come and go
uniform vec4 uColumn[28]; uniform vec3 uHue[28]; uniform int uColumns;     // lights that stand in the water: x, row, strength, length
out vec4 o;
const float RIM = ${VIEW.horizon}., SHORE = 213.;
float hash(vec2 p) { uvec2 v = uvec2(ivec2(floor(p * 16.) + 40000.)); uint n = v.x * 1597334677u ^ v.y * 3812015801u; n = (n ^ (n >> 15)) * 2246822519u; n = (n ^ (n >> 13)) * 3266489917u; return float((n ^ (n >> 16)) >> 8) / 16777216.; }
float n1(vec2 p) { return textureLod(uNoise, p, 0.).r; }
float n2(vec2 p) { return textureLod(uNoise, p, 0.).g; }
float lum(vec3 c) { return dot(c, vec3(.3, .59, .11)); }
vec3 paint(int mat, float q, float w) { return texelFetch(uLut, ivec2(clamp(int(q + .5), 0, ${TONES - 1}) + ${TONES} * clamp(int(w), 0, ${WARM - 1}), mat), 0).rgb; }

/* ── the sky ── */
// Clouds lie in one layer and run together towards the rim, as they do.
float puff(vec2 p) {
  float h = RIM - p.y, far = 62. / (max(h, -8.) + 24.); vec2 q = vec2((p.x - ${VIEW.x}.) * far * .0030 + uDrift, far * 1.55 + uDrift * .22);
  float a = n1(q) * .56 + n1(q * vec2(2.7, 3.1) + .31) * .28 + n2(q * vec2(6.3, 8.1) + .77) * .16, edge = mix(.74, .33, uCover);
  return smoothstep(edge, edge + .20, a) * smoothstep(-6., 26., h);
}
vec3 heaven(vec2 p, bool mirror) {
  float up = clamp((RIM - p.y) / 212., 0., 1.), wave = (n1(vec2(p.x * .0013, p.y * .0062)) - .5) * 1.5 + (n1(vec2(p.x * .0083, p.y * .043 + .3)) - .5) * .8;
  float s = clamp(floor(pow(1. - up, 1.22) * 5. * 7. + wave) / 7., 0., 4.999); int i = int(s); vec3 c = mix(uSky[i], uSky[i + 1], s - float(i));
  float shut = smoothstep(.15, .85, uThick), clear_ = 1. - shut;
  if (uSun.z > .01) {      // the hour gathers round the sun
    vec2 d = (p - uSun.xy) / vec2(250., 86.); float g = exp(-dot(d, d)) * uSun.z * mix(.25, 1., clear_); c = mix(c, uGlow, max(0., floor(g * 10. + .5 + wave * .6)) / 10. * mix(.80, .42, smoothstep(3., 14., uSun.w)));
    float r = length(p - uSun.xy); if (!mirror && r < 7.2 && uSun.w > -1.) c = mix(c, r < 6. ? vec3(1., .985, .90) : vec3(1., .93, .72), clear_);
  }
  if (uDark > .03 && !mirror) {      // the Milky Way, where it stands tonight
    vec2 a = vec2(p.x - ${VIEW.x}., RIM - p.y) / ${VIEW.scale}.; float q = dot(a, a); vec3 dir = vec3(2. * a, 1. - q) / (1. + q);
    float lat = asin(clamp(dot(dir, uPole), -1., 1.)), wide = .15 + .10 * max(0., dot(dir, uCore)), body = exp(-lat * lat / (wide * wide)), dust = n1(p * vec2(.0071, .0093) + .2) * .62 + n2(p * vec2(.023, .027)) * .38, lane = smoothstep(.05, .0, abs(lat + (n1(p * .006) - .5) * .16)) * smoothstep(.45, .62, n1(p * vec2(.011, .013) + .5));
    float m = body * smoothstep(.30, .74, dust) * (1. - .55 * lane) * smoothstep(.02, .42, up); c += vec3(.050, .062, .105) * floor(m * 5. + hash(p) * .55) / 5. * uDark * clear_ * (1. - .8 * uMoon.w * (.5 - .5 * cos(uMoon.z * 6.28318)));
  }
  float full = .5 - .5 * cos(uMoon.z * 6.28318);
  if (uDark > .03 && !mirror && p.y > 0. && p.y < 299.) { vec4 s = texelFetch(uStars, ivec2(clamp(p.x, 0., 959.), p.y), 0); if (s.a > 0.) { float ph = s.a * 255.; c += s.rgb * (.80 + .20 * sin(uTime * (.7 + fract(ph * .37) * 2.1) + ph * 2.4)) * uDark * clear_ * (1. - .35 * uMoon.w * full); } }
  if (uMoon.w > .01) {
    vec2 d = p - floor(uMoon.xy); float r = length(d), R = 10.5, a = uMoon.z * 6.28318;
    float ring = (exp(-r / 11.) * 1.2 + exp(-r / 46.) * .42) * full * uMoon.w * mix(.3, 1., uDark) * mix(.4, 1., clear_); c += vec3(.36, .49, .74) * floor(ring * 34. + .5) / 34. * .42;
    if (r < R && !mirror) {      // its seas lie where they lie, the edge of its night is soft
      vec3 N = vec3(d / R, sqrt(max(0., 1. - r * r / (R * R)))), L = vec3(sin(a) * .96, sin(a) * .22, -cos(a)); float lit = dot(N, L);
      float sea = max(max(1. - length((d - vec2(-3.4, -3.2)) / vec2(4.0, 2.9)), 1. - length((d - vec2(2.6, -3.5)) / vec2(2.7, 2.1))), max(1. - length((d - vec2(-5.2, 1.7)) / vec2(2.4, 3.4)), max(1. - length((d - vec2(4.6, .3)) / vec2(2.0, 2.5)), 1. - length((d - vec2(-1.6, 5.0)) / vec2(1.9, 1.3)))));
      vec3 face = sea > .42 ? vec3(.76, .79, .82) : sea > .03 ? vec3(.86, .87, .86) : r > R - 1.4 ? vec3(.90, .90, .86) : vec3(1., .975, .90); face = mix(face, mix(c, vec3(.93, .94, .97), .55), 1. - smoothstep(.25, .9, uDark));
      c = mix(c, lit > .10 ? face : lit > -.03 ? max(c, face * .70) : lit > -.13 ? max(c, face * .36) : c * .86 + vec3(.010, .014, .024), clear_ * min(1., uMoon.w * 1.3));
    }
  }
  float th = puff(p); th = mix(th, max(th, .55 + .45 * n1(p * vec2(.0021, .0080) + uDrift)), shut); float step_ = floor(th * 5. + .5) / 5.;
  if (step_ > 0.) {
    bool sunny = uSun.z > .01; vec2 to = uMoon.w * full * uDark > .15 && !sunny ? uMoon.xy : uSun.xy, way = normalize(to - p + vec2(.01, -24.)); float face = clamp((th - puff(p + way * 7.)) * 3.2, -1., 1.), near = exp(-length((p - to) / vec2(190., 100.))) * (sunny ? uSun.z : uMoon.w * full);
    vec3 night = mix(mix(uSky[3], uSky[4], .30 + .40 * (1. - up)), vec3(.34, .28, .42), .16 * uDark), day = mix(mix(uSky[4], vec3(1.), .52), uGlow, .34 * near), shade = mix(uSky[2], uSky[4], .52);
    vec3 cc = mix(night, mix(day, shade, smoothstep(.45, 1., th) * .72), max(uDay, uSun.z * .6)); cc += mix(vec3(.16, .20, .30) * (.25 + 1.5 * near) * uDark, uGlow * .42 * (1. - uDay) * uSun.z + vec3(.12) * uDay, sunny ? 1. : 0.) * floor(max(face, 0.) * 3. + .5) / 3.; cc *= 1. - .13 * floor(max(-face, 0.) * 2. + .5) / 2.;
    if (uDay < .3 && !sunny) cc = max(cc, c * 1.03 + .006);
    c = mix(c, cc, step_ * mix(.62, .92, max(uDay, shut)) * (length(p - floor(uMoon.xy)) < 10.5 ? .7 : 1.));
  }
  return c;
}

/* ── things ── */
vec3 matter(ivec2 m, bool mirror) {
  ivec2 k = clamp(m, ivec2(0), ivec2(959, 419)); vec3 A = texelFetch(uA, k, 0).rgb * 255. + .5, B = texelFetch(uB, k, 0).rgb * 255. + .5; int mat = m.y < 0 ? ${M.sky} : int(B.r) / 8, id = int(B.b); vec2 p = vec2(m);
  if (mat == ${M.sky}) return heaven(p, mirror);
  if (mat == ${M.water}) return paint(${M.water}, 5., 0.);
  float a = A.r / 17., b = A.g / 17., rel = floor(B.g / 16.) / 15.; int family = int(mod(A.b, 16.)); float heat = floor(A.b / 16.) * .5333;
  if (mat == ${M.glow}) {      // a window: what one sees in it by lamp light, and the dark pane it is without
    float on = texelFetch(uRooms, ivec2(id, 0), 0).r; if (on < .04) return paint(${M.glass}, b + (uShine - .4) * uFront * 2., 0.);
    return paint(${M.glow}, a * mix(.42, 1., smoothstep(0., .8, on)) + (on - .8) * 1.5, 0.);
  }
  float calm_ = (a + b) * .5, q = mix(calm_ * .88 + .55, mix(a, b, uSide * .5 + .5), uShine);
  if (mat != ${M.snow} && mat != ${M.far} && mat != ${M.leaf} && mat != ${M.bridge}) q += uFront * uShine * 1.6;
  if (mat == ${M.far}) return paint(mat, calm_, 0.);
  if (mat == ${M.snow} && q > 7. && !mirror) { float h = hash(p + 7.); if (h > .988 && sin(uTime * (.3 + h * 40. - 39.) + h * 8e3 + uSide * 9.) > .86) q += uDay > .5 ? 1.5 : 2.5; }
  float power = family == 15 ? texelFetch(uRooms, ivec2(id, 0), 0).r : uGroup[family], w = heat * power;
  for (int i = 0; i < uLights; i++) { vec4 L = uLight[i]; vec2 v = p - L.xy; if (mat == ${M.snow} || mat == ${M.pave}) v.y *= 2.3; w += max(0., L.w * 3.4 / (1. + dot(v, v) / (L.z * L.z)) - .42 * L.w) * step(uTint[i].b, .5); }
  float lv = w < .12 ? 0. : floor(w + rel * .92); vec3 c = paint(mat, q, lv);
  for (int i = 0; i < uLights; i++) if (uTint[i].b >= .5) { vec4 L = uLight[i]; vec2 v = p - L.xy; float e = floor(max(0., L.w / (1. + dot(v, v) / (L.z * L.z)) - .1) * 5. + rel) / 5.; c += (uTint[i] * 2. - 1.) * e * (.10 + c * .8); }
  return c;
}

/* ── the strait ── */
vec3 strait(ivec2 m) {
  float y = float(m.y) - SHORE, deep = clamp(y / 95., 0., 1.), t = uTime; vec2 p = vec2(m);
  // long flat strokes, larger the nearer they are; the current runs south, out of the picture on the right
  float big = .30 + deep * 1.25; vec2 q = vec2(p.x * .0105 / big - t * .0042, y * .125 / big + t * .006); float n = n1(q) * .62 + n2(q * vec2(2.1, 1.7) + vec2(t * .005, .4)) * .38;
  int jog = int(floor((n - .5) * (3. + 17. * deep) + .5)); ivec2 from = ivec2(m.x + jog, int(SHORE) - 1 - int(y * mix(.86, 1.25, deep) + (n - .5) * 9. * deep));
  vec3 r = matter(from, true); int seen = int(texelFetch(uB, clamp(from, ivec2(0), ivec2(959, 419)), 0).r * 255. + .5) / 8;
  float tone = 4.6 + 3.2 * deep + (n - .5) * 9.; vec3 body = paint(${M.water}, tone, 0.);
  vec3 c = mix(body, r * mix(.80, .92, uDay), mix(.62, .30, deep) * (seen == ${M.glow} ? .3 : 1.));
  if (n > .68) c = mix(c, paint(${M.water}, 11.5, 0.), .34 + .22 * uDay); else if (n < .33) c *= .86;
  // the moon, or a low sun, lays a path across
  float full = .5 - .5 * cos(uMoon.z * 6.28318); bool sunny = uSun.z > .15 && uSun.w < 24. && uSun.w > -1.; vec2 body_ = sunny ? uSun.xy : uMoon.xy; float power = sunny ? uSun.z * (1. - smoothstep(8., 24., uSun.w)) : uMoon.w * full * mix(.2, 1., uDark); power *= 1. - .8 * uThick;
  if (power > .03 && body_.y < RIM) { float line = floor(y / (1. + step(.55, deep))), h = hash(vec2(line, floor(t * .9 + line * .37))), wide = 3. + 24. * deep, dx = abs(p.x - body_.x - (n - .5) * 26. * deep) / wide; if (dx < .5 + .6 * h && hash(vec2(floor(p.x / (2. + 3. * deep)), line + floor(t * 1.3 + h * 9.))) > .30 + .42 * dx) c = mix(c, sunny ? mix(uGlow, vec3(1.), .4) : vec3(.84, .91, 1.), power * mix(.80, .52, deep) * (1. - .55 * dx)); }
  // every lamp over there stands in the water as a long broken column
  for (int i = 0; i < uColumns; i++) {
    vec4 L = uColumn[i]; float dy = p.y - L.y; if (dy < 0. || dy > L.w || L.z < .02) continue; float u = dy / L.w, h = hash(vec2(p.y, float(i) + 11.)), sway = floor((n - .5) * (2. + 16. * u) + .5), wide = .55 + 1.7 * u;
    if (abs(p.x - L.x - sway) <= wide && hash(vec2(p.y + floor(t * 1.7 + h * 6.), float(i))) > .22 + .5 * u) c = mix(c, uHue[i], L.z * (1. - u) * mix(.88, .5, u));
  }
  return c;
}

void main() {
  ivec2 g = ivec2(int(gl_FragCoord.x), uGrid.y - 1 - int(gl_FragCoord.y)), m = g + uOrg, k = clamp(m, ivec2(0), ivec2(959, 419)); vec2 p = vec2(m);
  vec3 B = texelFetch(uB, k, 0).rgb * 255. + .5, C = texelFetch(uC, k, 0).rgb * 255. + .5; int mat = m.y < 0 ? ${M.sky} : int(B.r) / 8; ivec2 from = m;
  // trees give a little: a cell knows how high up it is and how far out on its bough
  if (C.g > 15. && mat != ${M.sky} && mat != ${M.water}) { float up = floor(C.g / 16.) / 15., ph = mod(C.g, 16.) * .3927, g_ = uGust, x = floor(up * ((.30 + 1.9 * g_) * sin(uTime * (.75 + .9 * g_) - p.x * .017 + ph) + 1.2 * g_) + .5); vec3 b2 = texelFetch(uC, clamp(m - ivec2(int(x), 0), ivec2(0), ivec2(959, 419)), 0).rgb * 255. + .5; if (abs(b2.r - C.r) < .6) from = m - ivec2(int(x), 0); }
  vec3 c = mat == ${M.water} ? strait(m) : matter(from, false);
  // thick snow takes the far shore first, then the strait, the halls last
  float layer = C.r; if (uThick > .02 && mat != ${M.sky}) { float gone = (1. - smoothstep(16., 92., layer)) * .92 + .10; gone *= uThick * (1. + (n1(vec2(p.x * .0034 + uDrift * 3., p.y * .013)) - .5) * .8); c = mix(c, mix(uSky[3], uSky[4], .5) * mix(1.25, 1., uDay), floor(clamp(gone, 0., .94) * 9. + .5) / 9.); }
  // a breath of mist over the water before the sun is up
  if (uMist > .01 && layer < 60. && mat != ${M.sky}) { float f = exp(-pow(abs((p.y - 224.) / 15.), 2.)) * (n1(vec2(p.x * .0025 + uTime * .0012, .3 + p.y * .005)) * 1.5 + n2(vec2(p.x * .010 - uTime * .0008, p.y * .024)) * .5 - .72) * uMist; if (f > .04) c = mix(c, mix(uSky[4], vec3(1.), .22), f > .34 ? .62 : f > .20 ? .42 : f > .10 ? .26 : .12); }
  // behind the greeting of an empty chat the sky keeps still
  if (uWords.z > 1. && mat == ${M.sky}) { vec2 v = abs(p - uOrg_(uWords.xy)) / uWords.zw; float d = 1. - smoothstep(.55, 1.5, length(v)); if (d > 0.) { float up = clamp((RIM - p.y) / 212., 0., 1.), s = clamp(pow(1. - up, 1.22) * 5., 0., 4.999); int i = int(s); c = mix(c, mix(uSky[i], uSky[i + 1], s - float(i)) * mix(.94, 1.03, uDay), floor(d * 6. + .5) / 6. * .62); } }
  o = vec4(c, 1.);
}`.replace('uOrg_(uWords.xy)', '(uWords.xy + vec2(uOrg))')

/* A dot is one or more whole cells: place, size, ink. */
const DOT_V = `#version 300 es
layout(location=0) in vec4 aDot; layout(location=1) in vec4 aInk; uniform vec2 uGrid; out vec4 ink;
void main() { ink = aInk; gl_PointSize = aDot.z; vec2 at = floor(aDot.xy) + aDot.z * .5; gl_Position = vec4(at.x / uGrid.x * 2. - 1., 1. - at.y / uGrid.y * 2., 0., 1.); }`
const DOT_F = HEAD + 'in vec4 ink; out vec4 o; void main() { o = vec4(ink.rgb * ink.a, ink.a); }'

/* Falling snow. A flake is a handful of random numbers; where it is follows from how far everything has fallen and drifted. It lies between the cells
 * and each of them shows its share, so even the slow ones glide. The near ones are larger, faster and catch more light. */
const FLAKE_V = `#version 300 es
precision highp float; layout(location=0) in vec4 aSeed; layout(location=1) in vec4 aMore;      // x, y, depth, order | kind, haste, phase, turn
uniform vec2 uGrid; uniform float uTime, uFell, uBlown, uSwing, uAll, uBase; uniform vec3 uHow, uCold; uniform vec4 uBeam[24], uCalm, uLines; uniform vec3 uTone[24]; uniform int uBeams;
out vec3 light; out float solid; flat out vec2 part; flat out float size;
void main() {
  gl_Position = vec4(2.); gl_PointSize = 1.; light = vec3(0.); solid = 0.; part = vec2(0.); size = 1.;
  float z = aSeed.z, how = aMore.x < .5 ? uHow.x : aMore.x < 1.5 ? uHow.y : uHow.z, here = smoothstep(0., .08, how - aSeed.w * 1.08); if (here <= 0.) return;
  float tall = uGrid.y + 20., wide = uGrid.x + 60., fall = aSeed.y + uFell * mix(4., 19., z) * mix(.85, 1.15, aMore.w) * (aMore.x > 1.5 ? .78 : 1.) / tall, lap = floor(fall);
  float x = mod(fract(aSeed.x + lap * .6180) * wide + uBlown * (.3 + z) + uSwing * (1.5 + 6. * z) * sin(uTime * aMore.y + aMore.z), wide) - 30., y = fract(fall) * tall - 10.; vec2 p = vec2(x, y);
  float I = uBase * (.24 + 1.1 * z * z + (aMore.x > 1.5 ? .25 : 0.)); vec3 c = uCold * I;
  for (int i = 0; i < uBeams; i++) { vec2 v = p - uBeam[i].xy; float d = dot(v, v) * uBeam[i].z; if (d < 4.) { float q = uBeam[i].w * exp(-d) * (.45 + .6 * z); I += q; c += uTone[i] * q; } }
  float a = min(1., I * 1.15) * here * uAll;
  if (uCalm.z > 1.) { vec2 w = abs(p - uCalm.xy) / uCalm.zw; a *= .28 + .72 * smoothstep(.7, 1.15, max(w.x, w.y)); }
  if (uLines.w > .01) a *= mix(1., mix(.30, 1., smoothstep(-4., 12., max(uLines.x - p.x, p.x - uLines.y))), uLines.w);      // a bright flake beside a letter reads as a full stop
  if (a < .05) return;
  size = aMore.x < .5 ? 1. : aMore.x < 1.5 ? (z > .6 ? 1.7 : 1.2) : (z > .45 ? 2.7 : 2.1); light = c / I; solid = a; part = fract(p); gl_PointSize = 4.; vec2 at = floor(p) + 2.; gl_Position = vec4(at.x / uGrid.x * 2. - 1., 1. - at.y / uGrid.y * 2., 0., 1.);
}`
const FLAKE_F = HEAD + `in vec3 light; in float solid; flat in vec2 part; flat in float size; out vec4 o;
void main() { vec2 c = floor(gl_PointCoord * 4.), lo = max(c, part), hi = min(c + 1., part + size), s = max(hi - lo, 0.); float a = solid * pow(s.x * s.y, .72); if (a < .03) discard; o = vec4(light * a, a); }`

/* Last of all the picture steps back behind the words. What glows keeps a little more, and beside the column of text it stays livelier. */
const LAST = HEAD + `uniform sampler2D uTex; uniform vec2 uGrid; uniform float uDim, uEmber, uPale, uBar; uniform vec3 uVeil; uniform vec4 uLines; out vec4 o;
void main() {
  ivec2 g = ivec2(gl_FragCoord.xy); vec3 v = texelFetch(uTex, g, 0).rgb; vec2 p = vec2(gl_FragCoord.x, uGrid.y - gl_FragCoord.y);
  float ember = clamp((v.r - v.b) * 1.7 - .2, 0., 1.), beside = uLines.w * smoothstep(0., 34., max(uLines.x - p.x, p.x - uLines.y)), d = mix(uDim, uEmber, ember); d = mix(d, min(1., d * 1.55 + .06), floor(beside * 5. + .5) / 5.);
  float words = pow(clamp((1. - d) / .62, 0., 1.), 1.7), L = dot(v, vec3(.2126, .7152, .0722));
  if (uPale > .5) d *= mix(1., mix(.56, 1., smoothstep(.12, .64, L)), words);
  if (uPale > .5 && p.y < uBar * 2.) d *= 1. - floor((1. - smoothstep(.4, 2., p.y / uBar)) * 5. + .5) / 5. * .34;
  vec3 w = mix(uVeil, v, min(1., d)); if (uPale < .5) { float s = 1. / (1. + words * 4. * max(0., dot(w, vec3(.2126, .7152, .0722)) - .10)); w *= s * mix(vec3(1.), mix(vec3(.72, .95, 1.36), vec3(1.), s), 1. - ember); }
  o = vec4(w, 1.);
}`
