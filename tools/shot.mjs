// Pictures of the stand-in Hermes window (tools/window.html) with the built plugin, in headless Chrome with software WebGL 2.
//
//   node tools/shot.mjs [options]
//     --out <file.png>      one picture (default: four pictures into --out-dir)
//     --mode dark|light     mode for one picture (default dark)
//     --chat 0|1            empty chat or a chat with text (default 0)
//     --at <ISO time>       replace the clock, e.g. 2026-12-29T20:30:00+03:00
//     --want '<json>'       extra signals, e.g. '{"work":1,"subs":2}'
//     --size 1440x900       window size
//     --dpr 2               device pixels per CSS pixel (default 1)
//     --wait 3              seconds to wait after the scene stands
//     --out-dir <dir>       where the four pictures go (default .)
//
// Serves the repository over HTTP on 127.0.0.1, closes Chrome on exit, SIGINT, SIGTERM and SIGHUP, and gives up after 90 s.
import { spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const argv = process.argv.slice(2)
const opt = (name, fallback = null) => { const i = argv.indexOf('--' + name); return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : fallback }
const size = opt('size', '1440x900'), [width, height] = size.split('x').map(Number)
const wait = Number(opt('wait', '3')), at = opt('at'), want = opt('want'), out = opt('out'), outDir = opt('out-dir', '.')
const mode = opt('mode', 'dark') === 'light' ? 'light' : 'dark', chat = opt('chat', '0') === '1' ? 1 : 0

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const server = createServer((req, res) => {
  try {
    const url = new URL(req.url, 'http://127.0.0.1')
    if (url.pathname === '/favicon.ico') { res.writeHead(204); res.end(); return }
    const file = resolve(repo, '.' + decodeURIComponent(url.pathname))
    if (file !== repo && !file.startsWith(repo + sep)) { res.writeHead(403); res.end('forbidden'); return }
    const data = readFileSync(file)
    const type = file.endsWith('.html') ? 'text/html; charset=utf-8' : file.endsWith('.js') || file.endsWith('.mjs') ? 'text/javascript; charset=utf-8' : file.endsWith('.png') ? 'image/png' : file.endsWith('.json') ? 'application/json' : 'application/octet-stream'
    res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' })
    res.end(data)
  } catch { res.writeHead(404); res.end('not found') }
})
await new Promise(done => server.listen(0, '127.0.0.1', done))
const base = `http://127.0.0.1:${server.address().port}/tools/window.html`

const home = mkdtempSync(join(process.env.TMPDIR || tmpdir(), 'guney-chrome-'))
const env = { ...process.env }
delete env.DISPLAY          // headless Chrome gets WebGL 2 here only without a display
const chrome = spawn('google-chrome', ['--headless=new', '--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--hide-scrollbars', `--window-size=${width},${height}`, `--user-data-dir=${home}`, '--remote-debugging-port=0', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'], detached: true, env })
let over = false, ws = null
const end = code => {
  if (over) return; over = true
  try { process.kill(-chrome.pid, 'SIGKILL') } catch {}
  try { ws?.close() } catch {}
  try { server.close() } catch {}
  setTimeout(() => { try { rmSync(home, { recursive: true, force: true }) } catch {} process.exit(code) }, 300)
}
for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => end(1))
process.on('uncaughtException', error => { console.error(String(error && error.stack || error)); end(1) })
setTimeout(() => { console.log('time limit'); end(1) }, 90000)
const sleep = ms => new Promise(r => setTimeout(r, ms))

const port = await new Promise(done => { let text = ''; chrome.stderr.on('data', d => { text += d; const m = text.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/); if (m) done(m[1]) }) })
let target = null
for (let i = 0; i < 40 && !target; i++) {
  await sleep(150)
  try { const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); target = list.find(t => t.type === 'page' && t.webSocketDebuggerUrl) || null } catch {}
}
if (!target) throw Error('no page target in headless Chrome')
ws = new WebSocket(target.webSocketDebuggerUrl); await new Promise(r => { ws.onopen = r })
let id = 0, events = []
const open = new Map()
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { open.get(m.id)?.(m.result ?? m.error); open.delete(m.id) } else events.push(m) }
const call = (method, params = {}) => new Promise(r => { open.set(++id, r); ws.send(JSON.stringify({ id, method, params })) })
const js = async expression => { try { return (await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }))?.result?.value } catch { return undefined } }

await call('Page.enable'); await call('Runtime.enable'); await call('Log.enable')

function problems() {
  const out = []
  for (const m of events) {
    if (m.method === 'Runtime.exceptionThrown') out.push('exception: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text))
    else if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') out.push('log: ' + m.params.entry.text + (m.params.entry.url ? ' (' + m.params.entry.url + ')' : ''))
    else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') out.push('console.error: ' + m.params.args.map(a => a.value ?? a.description ?? '').join(' '))
  }
  return out
}

async function shoot(m, c, file) {
  const url = new URL(base)
  url.searchParams.set('mode', m); url.searchParams.set('chat', String(c))
  if (at) url.searchParams.set('at', at)
  if (want) url.searchParams.set('want', want)
  events = []
  await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: Number(opt('dpr', '1')), mobile: false })
  await call('Page.navigate', { url: url.toString() })
  let log = ''
  for (let i = 0; i < 120; i++) {
    await sleep(250); log = await js("(window.LOG || []).join(' | ')") || ''
    if (/the scene stands|no worker|lost|Error|error|threw/i.test(log)) break
  }
  await sleep(Math.max(0, wait) * 1000)
  const { data } = await call('Page.captureScreenshot', { format: 'png' })
  writeFileSync(file, Buffer.from(data, 'base64'))
  const finalLog = await js("(window.LOG || []).join(' | ')") || ''
  const errs = problems()
  console.log(`\n${file}\n  ${finalLog || '(no log)'}`)
  for (const e of errs) console.log('  console: ' + e)
  return errs.length
}

let errors = 0
if (out) errors += await shoot(mode, chat, out)
else for (const m of ['dark', 'light']) for (const c of [0, 1]) errors += await shoot(m, c, join(outDir, `guney-${m}-${c ? 'chat' : 'empty'}.png`))
end(errors ? 1 : 0)
