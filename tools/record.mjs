// Films of the bare hermes-guney scene, one exact picture per step of a virtual clock.
//
//   node tools/record.mjs --out film.mp4 --at <ISO> --seconds 12 --fps 30 --scale 3 \
//     --want '<json>' --play ferry,letter [--warm 6]
//
// The page built here replaces performance.now, Date.now, requestAnimationFrame, setTimeout,
// clearTimeout and cancelAnimationFrame before the scene code runs. Time is then stepped by
// 1000/fps; every timer and frame that falls due runs, and the canvas is read with gl.readPixels
// in the same task. Raw cells go to the server and then to ffmpeg (nearest neighbour, even size).
// MP4: H.264, yuv420p, crf 16, faststart. GIF: two pass palette, at most 8 MB.
//
// Serves the repository on 127.0.0.1, runs Chrome under nice (no DISPLAY, software WebGL 2),
// closes it on exit, SIGINT, SIGTERM and SIGHUP, and gives up after 120 s.
import { spawn, execFile } from 'node:child_process'
import { createServer } from 'node:http'
import { createWriteStream, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const argv = process.argv.slice(2)
const opt = (name, fallback = null) => { const i = argv.indexOf('--' + name); return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : fallback }
const fail = message => { console.error('record: ' + message); process.exit(1) }

const outFile = opt('out')
if (!outFile) fail('--out is required')
const outPath = resolve(outFile)
const isGif = outPath.toLowerCase().endsWith('.gif')
const isMp4 = outPath.toLowerCase().endsWith('.mp4')
if (!isGif && !isMp4) fail('--out must end in .mp4 or .gif')
const fps = Number(opt('fps', isGif ? '12' : '30'))
const scale = Number(opt('scale', isGif ? '2' : '3'))
const seconds = Number(opt('seconds', '12'))
const warm = Number(opt('warm', '0'))
const at = opt('at', new Date().toISOString())
const atMs = Date.parse(at)
if (!Number.isFinite(atMs)) fail('bad --at: ' + at)
let want = {}
try { want = JSON.parse(opt('want', '{}')) } catch (error) { fail('bad --want: ' + error.message) }
if (!want || typeof want !== 'object' || Array.isArray(want)) fail('--want must be a JSON object')
const play = String(opt('play', '') || '').split(',').map(s => s.trim()).filter(Boolean)
if (!Number.isInteger(fps) || fps < 1 || fps > 60) fail('--fps must be a whole number from 1 to 60')
if (!Number.isInteger(scale) || scale < 1 || scale > 8) fail('--scale must be a whole number from 1 to 8')
if (!Number.isFinite(seconds) || seconds <= 0) fail('--seconds must be positive')
if (!Number.isFinite(warm) || warm < 0) fail('--warm must be zero or positive')

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const sceneCode = ['palette', 'almanac', 'stars', 'shaders', 'life', 'core'].map(n => readFileSync(join(repo, 'src/scene', n + '.js'), 'utf8')).join('\n')
const artB64 = readFileSync(join(repo, 'build/art.png')).toString('base64')
const placeJson = readFileSync(join(repo, 'build/place.json'), 'utf8')
const opts = { fps, warm, seconds, atMs, want, play, seed: 0x9e3779b9 }

const html = `<!doctype html><meta charset=utf-8><title>guney film</title>
<style>html,body{margin:0;background:#000;overflow:hidden}canvas{position:fixed;left:0;top:0;image-rendering:pixelated}</style>
<canvas id=c></canvas>
<script type=module>
window.LOG = []
const note = m => { window.LOG.push(String(m)); console.error(String(m)) }
addEventListener('error', e => note('error: ' + e.message + ' line ' + e.lineno))
addEventListener('unhandledrejection', e => note('rejection: ' + (e.reason && e.reason.stack || e.reason)))
const OPTS = ${JSON.stringify(opts)}
let vnow = 0, seq = 0
const timers = new Map(), stepMs = 1000 / OPTS.fps
performance.now = () => vnow
Date.now = () => OPTS.atMs + vnow
const addTimer = (fn, ms) => { const id = ++seq; timers.set(id, { id, at: vnow + Math.max(0, +ms || 0), fn }); return id }
window.setTimeout = (fn, ms = 0, ...args) => addTimer(() => fn(...args), ms)
window.clearTimeout = id => { timers.delete(id) }
window.requestAnimationFrame = fn => { const n = Math.floor((vnow + 1e-6) / stepMs) + 1; return addTimer(() => fn(n * stepMs), n * stepMs - vnow) }
window.cancelAnimationFrame = id => { timers.delete(id) }
let seed = OPTS.seed >>> 0
Math.random = () => { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const runDue = limit => {
  for (;;) {
    let pick = null
    for (const t of timers.values()) if (t.at <= limit && (!pick || t.at < pick.at || (t.at === pick.at && t.id < pick.id))) pick = t
    if (!pick) break
    timers.delete(pick.id); vnow = pick.at; pick.fn()
  }
}
const advance = limit => { runDue(limit); vnow = Math.max(vnow, limit) }
${sceneCode}
const place = ${placeJson}
const art = await createImageBitmap(await (await fetch('data:image/png;base64,${artB64}')).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
const canvas = document.getElementById('c')
let grid = null
const scene = createScene(canvas, { art, place, fps: OPTS.fps, sceneFps: 24, still: false, shift: 0, cell: 1, memory: {} }, m => { if (m.grid) grid = m.grid; window.last = { ...window.last, ...m } })
if (!scene) { note('no WebGL2'); throw Error('no WebGL2') }
scene.set({ ...OPTS.want, at: OPTS.atMs })
scene.size(1168, 732, 2)
if (!grid) throw Error('the scene gave no grid')
const gl = canvas.getContext('webgl2'), cols = grid[0], rows = grid[1], px = new Uint8Array(cols * rows * 4)
window.film = async () => {
  const warmSteps = Math.round(OPTS.warm * OPTS.fps), nFrames = Math.round(OPTS.seconds * OPTS.fps)
  for (let k = 1; k <= warmSteps; k++) advance(k * stepMs + 1e-7)
  for (const name of OPTS.play) scene.play(name)
  for (let k = 0; k < nFrames; k++) {
    if (k) advance((warmSteps + k) * stepMs + 1e-7)
    gl.readPixels(0, 0, cols, rows, gl.RGBA, gl.UNSIGNED_BYTE, px)
    const answer = await fetch('/frame?i=' + k + '&w=' + cols + '&h=' + rows, { method: 'POST', body: px })
    if (!answer.ok) throw Error('frame ' + k + ' refused: ' + answer.status + ' ' + await answer.text())
  }
  return { frames: nFrames, warmSteps, grid, log: window.LOG, cost: window.last.cost || null }
}
window.FILM_READY = true
</script>`

const home = mkdtempSync(join(process.env.TMPDIR || tmpdir(), 'guney-film-'))
const profile = join(home, 'chrome')
const rawPath = join(home, 'frames.rgba')
const frames = { count: 0, w: 0, h: 0 }
let raw = createWriteStream(rawPath)
raw.on('error', error => fail('raw file: ' + error.message))
let htmlError = null

const server = createServer((req, res) => {
  try {
    const url = new URL(req.url, 'http://127.0.0.1')
    if (url.pathname === '/film.html') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' })
      res.end(html)
      return
    }
    if (url.pathname === '/favicon.ico') { res.writeHead(204); res.end(); return }
    if (url.pathname === '/frame' && req.method === 'POST') {
      const parts = []
      req.on('data', part => parts.push(part))
      req.on('end', () => {
        const body = Buffer.concat(parts), w = Number(url.searchParams.get('w')), h = Number(url.searchParams.get('h')), i = Number(url.searchParams.get('i'))
        if (!(w > 0 && h > 0) || i !== frames.count || body.length !== w * h * 4) { res.writeHead(400); res.end('bad frame'); return }
        if (!frames.count) { frames.w = w; frames.h = h } else if (w !== frames.w || h !== frames.h) { res.writeHead(400); res.end('frame size changed'); return }
        frames.count++
        const done = () => res.end('ok')
        if (raw.write(body)) done(); else raw.once('drain', done)
      })
      req.on('error', () => { try { res.writeHead(500); res.end('read') } catch {} })
      return
    }
    res.writeHead(404); res.end('not found')
  } catch (error) {
    htmlError = error
    try { res.writeHead(500); res.end('server') } catch {}
  }
})
await new Promise(done => server.listen(0, '127.0.0.1', done))
const base = `http://127.0.0.1:${server.address().port}/film.html`

const env = { ...process.env }
delete env.DISPLAY
const chrome = spawn('nice', ['-n', '10', 'google-chrome', '--headless=new', '--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--hide-scrollbars', '--window-size=1168,732', `--user-data-dir=${profile}`, '--remote-debugging-port=0', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'], detached: true, env })
let over = false, ws = null, chromeErr = ''
const end = code => {
  if (over) return
  over = true
  try { process.kill(-chrome.pid, 'SIGKILL') } catch {}
  try { ws?.close() } catch {}
  try { server.close() } catch {}
  try { raw.destroy() } catch {}
  setTimeout(() => { try { rmSync(home, { recursive: true, force: true }) } catch {} process.exit(code) }, 300)
}
for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => end(1))
process.on('uncaughtException', error => { console.error(String(error && error.stack || error)); end(1) })
const watchdog = setTimeout(() => { console.error('record: time limit'); end(1) }, 120000)
const sleep = ms => new Promise(r => setTimeout(r, ms))

let port = null
try {
  port = await new Promise((done, bad) => {
    chrome.stderr.on('data', d => { chromeErr += d; const m = chromeErr.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/); if (m && !port) done(m[1]) })
    chrome.on('error', bad)
    chrome.on('exit', () => bad(Error('Chrome ended before saying its port')))
  })
} catch (error) { console.error('record: ' + error.message); end(1) }
if (!over) {
  let target = null
  for (let i = 0; i < 60 && !target; i++) {
    await sleep(100)
    try { const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); target = list.find(t => t.type === 'page' && t.webSocketDebuggerUrl) || null } catch {}
  }
  if (!target) { console.error('record: no page target in headless Chrome'); end(1) }
  else {
    ws = new WebSocket(target.webSocketDebuggerUrl)
    await new Promise(done => { ws.onopen = done })
    let id = 0
    const open = new Map(), events = []
    ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { open.get(m.id)?.(m.result ?? m.error); open.delete(m.id) } else events.push(m) }
    const call = (method, params = {}) => new Promise(r => { open.set(++id, r); ws.send(JSON.stringify({ id, method, params })) })
    const js = async expression => { try { return (await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }))?.result?.value } catch { return undefined } }
    await call('Page.enable'); await call('Runtime.enable'); await call('Log.enable')
    await call('Page.navigate', { url: base })
    let ready = false
    for (let i = 0; i < 200 && !ready && !over; i++) {
      await sleep(100)
      const state = await js('({ ready: !!window.FILM_READY, log: (window.LOG || []).join(" | ") })')
      if (state && state.ready) ready = true
      else if (state && /error|rejection|no WebGL2/i.test(state.log)) { console.error('record: page: ' + state.log); break }
    }
    const problems = () => events.filter(m => m.method === 'Runtime.exceptionThrown' || (m.method === 'Log.entryAdded' && m.params.entry.level === 'error')).map(m => m.method === 'Runtime.exceptionThrown' ? (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text) : m.params.entry.text)
    if (!ready) {
      for (const p of problems()) console.error('record: ' + p)
      end(1)
    } else {
      const result = await js('window.film()')
      const errs = problems()
      if (!result || !result.frames) {
        console.error('record: filming failed: ' + JSON.stringify(result) + ' ' + errs.join(' | '))
        end(1)
      } else if (result.frames !== frames.count || frames.count !== Math.round(seconds * fps) || result.grid[0] !== frames.w || result.grid[1] !== frames.h) {
        console.error(`record: frame mismatch: scene ${result.frames}, server ${frames.count}, expected ${Math.round(seconds * fps)}`)
        end(1)
      } else if (errs.length || (result.log && result.log.length)) {
        console.error('record: console: ' + errs.join(' | ') + ' ' + (result.log || []).join(' | '))
        end(1)
      } else {
        await new Promise(done => raw.end(done))
        try { process.kill(-chrome.pid, 'SIGKILL') } catch {}
        try { ws.close() } catch {}
        server.close()
        try {
          await encode({ w: frames.w, h: frames.h })
        } catch (error) {
          console.error('record: ' + (error && error.message || error))
          end(1)
        }
      }
    }
  }
}

async function encode({ w, h }) {
  const ow = w * scale, oh = h * scale
  if (ow % 2 || oh % 2) throw Error(`odd output size ${ow}x${oh}`)
  const run = args => new Promise((done, bad) => execFile('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { maxBuffer: 1 << 26 }, (error, stdout, stderr) => error ? bad(Error('ffmpeg: ' + (stderr || error.message).trim())) : done(stdout)))
  const input = ['-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${w}x${h}`, '-r', String(fps), '-i', rawPath]
  const frames_ = Math.round(seconds * fps)
  if (isMp4) {
    await run([...input, '-an', '-vf', `vflip,scale=${ow}:${oh}:flags=neighbor,format=yuv420p`, '-c:v', 'libx264', '-preset', 'medium', '-crf', '16', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', outPath])
    const probe = await probeFile(outPath)
    console.log(`wrote ${outFile}: ${ow}x${oh}, ${frames_} frames at ${fps} fps, ${probe.duration}s, ${probe.size} bytes, ${probe.codec} ${probe.pix_fmt}`)
  } else {
    const palette = join(home, 'palette.png')
    const pre = `fps=${fps},vflip,scale=${ow}:${oh}:flags=neighbor`
    await run([...input, '-vf', `${pre},palettegen=stats_mode=diff:max_colors=256`, palette])
    let lastSize = 0
    for (const tune of ['dither=bayer:bayer_scale=4:diff_mode=rectangle', 'dither=bayer:bayer_scale=5:diff_mode=rectangle', 'dither=none:diff_mode=rectangle']) {
      await run([...input, '-i', palette, '-lavfi', `[0:v]${pre}[x];[x][1:v]paletteuse=${tune}`, '-loop', '0', '-r', String(fps), outPath])
      lastSize = statSync(outPath).size
      if (lastSize <= 8 * 1024 * 1024) break
    }
    const probe = await probeFile(outPath)
    console.log(`wrote ${outFile}: ${ow}x${oh}, ${frames_} frames at ${fps} fps, ${probe.duration}s, ${probe.size} bytes, ${probe.codec} ${probe.pix_fmt}`)
    if (lastSize > 8 * 1024 * 1024) throw Error(`gif is ${lastSize} bytes, over 8 MB`)
  }
  end(0)
}

function probeFile(file) {
  return new Promise((done, bad) => execFile('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=codec_name,pix_fmt,width,height,duration,nb_frames', '-show_entries', 'format=size,duration', '-of', 'json', file], { maxBuffer: 1 << 20 }, (error, stdout, stderr) => {
    if (error) { bad(Error('ffprobe: ' + (stderr || error.message).trim())); return }
    try {
      const j = JSON.parse(stdout), s = j.streams?.[0] || {}, f = j.format || {}
      done({ codec: s.codec_name, pix_fmt: s.pix_fmt, width: s.width, height: s.height, duration: Number(f.duration ?? s.duration), size: Number(f.size) })
    } catch (e) { bad(e) }
  }))
}
