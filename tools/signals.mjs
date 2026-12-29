// Signal test for the hermes-guney page. It runs the built plugin in tools/window.html, drives the
// stand-in host, records every message the page posts to its worker, and checks the state the scene
// is told after each step. One line per check; exits 1 on any failure.
//
// The fake answers have the shapes Hermes really sends:
//   delegation.status  tui_gateway/methods_session.py:2057-2062 returns {active, paused,
//                      max_spawn_depth, max_concurrent_children}; active rows come from
//                      agent/subagents/registry.py:303-306 and carry the fields registered at
//                      agent/subagents/child_run.py:518-539 (subagent_id, parent_id, depth, goal,
//                      task_index, delegation_id, model, started_at, status, tool_count).
//   cli.exec           tui_gateway/methods_tools.py:460-478 returns {blocked, code, output} and
//                      tui_gateway/contracts/tools_commands.py:186-199 names CliExecResult.
//   subagent.* events  tui_gateway/contracts/events.py:719-758 (SubagentEventPayload; goal,
//                      task_count and task_index are required, identity fields are optional).
//   approval/clarify   gateway/session_pending_controls.py:59-100 builds the request payloads
//                      (kind, prompt_id, execution_generation, command/description/choices or
//                      question/choices/multi_select); :112-122 and :147-148 publish
//                      {prompt_id, execution_generation} as approval.settled / clarify.settled.
//   event envelope     {type, session_id, payload} as in apps/shared/src/gateway-events.ts:57-81,
//                      delivered whole to plugin listeners by apps/desktop/src/contrib/events.ts:11.
//   host.state atoms   apps/desktop/src/sdk/index.ts:502-545 (focusedSessionId,
//                      focusedStoredSessionId, activeSessionId, awaitingResponse, busyBySession,
//                      gateway).
//   /api/system/stats  hermes_cli/web_routers/status.py:760-816 returns platform, memory, disk,
//                      process counters and cpu_percent (line 780); the plugin reads cpu_percent.
//   quota cache        the quota plugin's quota_cache.py:165-198 _result_to_record and :219-268
//                      _expand_accounts put each Claude account in its own row named
//                      "anthropic:<id>" (provider, account_id, account_label, windows); the plain
//                      "anthropic" row can be empty. The local `hermes quota status --cached --json`
//                      has "anthropic" with no-credentials and two "anthropic:<id>" rows whose
//                      window labels are "Current session" and "Current week".
import { spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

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

const home = mkdtempSync(join(process.env.TMPDIR || tmpdir(), 'guney-signals-'))
const env = { ...process.env }
delete env.DISPLAY          // headless Chrome gets WebGL 2 here only without a display
const chrome = spawn('nice', ['-n', '10', 'google-chrome', '--headless=new', '--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--hide-scrollbars', '--window-size=1200,800', `--user-data-dir=${home}`, '--remote-debugging-port=0', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'], detached: true, env })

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
process.on('unhandledRejection', error => { console.error(String(error && error.stack || error)); end(1) })
setTimeout(() => { console.error('time limit'); end(1) }, 120000)
const sleep = ms => new Promise(r => setTimeout(r, ms))

const port = await new Promise(done => { let text = ''; chrome.stderr.on('data', d => { text += d; const m = text.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/); if (m) done(m[1]) }) })
let target = null
for (let i = 0; i < 60 && !target; i++) {
  await sleep(150)
  try { const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); target = list.find(t => t.type === 'page' && t.webSocketDebuggerUrl) || null } catch {}
}
if (!target) { console.error('FAIL no page target in headless Chrome'); end(1); await sleep(500) }

ws = new WebSocket(target.webSocketDebuggerUrl); await new Promise(r => { ws.onopen = r })
let id = 0, events = []
const open = new Map()
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { open.get(m.id)?.(m.result ?? m.error); open.delete(m.id) } else events.push(m) }
const call = (method, params = {}) => new Promise(r => { open.set(++id, r); ws.send(JSON.stringify({ id, method, params })) })
const js = async expression => { try { return (await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }))?.result?.value } catch { return undefined } }

function problems() {
  const out = []
  for (const m of events) {
    if (m.method === 'Runtime.exceptionThrown') out.push('exception: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text))
    else if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') out.push('log: ' + m.params.entry.text + (m.params.entry.url ? ' (' + m.params.entry.url + ')' : ''))
    else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') out.push('console.error: ' + m.params.args.map(a => a.value ?? a.description ?? '').join(' '))
  }
  return out
}

let failures = 0, total = 0
const check = (name, ok, detail = '') => {
  total++; if (!ok) failures++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !detail ? '' : '  [' + String(detail).slice(0, 260) + ']'}`)
  return ok
}
const near = (a, b, eps = .003) => typeof a === 'number' && Number.isFinite(a) && Math.abs(a - b) <= eps
const j = JSON.stringify

const state = {}
const all = []
let readIdx = 0
const drain = async () => {
  const n = await js('window.__workerLog ? window.__workerLog.messages.length : 0')
  if (typeof n !== 'number' || n <= readIdx) return
  const batch = await js(`window.__workerLog.messages.slice(${readIdx}, ${n})`)
  readIdx = n
  for (const m of batch || []) {
    all.push(m)
    if (m.type === 'set' && Array.isArray(m.args) && m.args[0] && typeof m.args[0] === 'object') Object.assign(state, m.args[0])
  }
}
const summary = () => j({ subs: state.subs, ask: state.ask, work: state.work, steps: state.steps, load: state.load, tea: state.tea, dark: state.dark, talk: state.talk, dim: state.dim, words: state.words, lines: state.lines, left: state.left, right: state.right, veil: state.veil, fall: state.fall })
const until = async (pred, ms = 4000) => {
  const t0 = Date.now()
  for (;;) {
    await drain()
    let ok = false; try { ok = !!pred() } catch {}
    if (ok) return true
    if (Date.now() - t0 >= ms) return false
    await sleep(50)
  }
}
const untilAsync = async (pred, ms = 4000) => {
  const t0 = Date.now()
  for (;;) {
    await drain()
    let ok = false; try { ok = !!(await pred()) } catch {}
    if (ok) return true
    if (Date.now() - t0 >= ms) return false
    await sleep(60)
  }
}
const untilJs = async (expr, ms = 10000) => {
  const t0 = Date.now()
  for (;;) { if (await js(expr)) return true; if (Date.now() - t0 >= ms) return false; await sleep(100) }
}
const expect = async (name, pred, ms = 4000) => check(name, await until(pred, ms), summary())

const emit = (type, payload, sessionId) => js(`window.__guney.emit(${j(type)}, ${j(payload)}, ${j(sessionId)})`)
const setAtoms = values => js(`(() => { const s = window.__guney.host.state; ${Object.entries(values).map(([k, v]) => `s.${k}.set(${j(v)})`).join('; ')} })()`)
const setHostTest = obj => js(`Object.assign(window.__hostTest, ${j(obj)})`)
const setCli = (result, throwIt = false) => js(`(() => { const t = window.__hostTest; t.cliError = ${!!throwIt}; t.cli = ${j(result)} })()`)
const quotaCalls = async () => (await js('window.__hostTest.calls && window.__hostTest.calls.quota || 0')) || 0

// Real shapes, filled with values a person can check in their head.
const subRecord = id => ({
  subagent_id: id, parent_id: null, depth: 0, goal: `inspect ${id}`, task_index: 0,
  delegation_id: 'delegation-1', model: 'claude-sonnet-4-5', started_at: 1798534800, status: 'running', tool_count: 2
})
const subEvent = (id, extra = {}) => ({
  goal: `inspect ${id}`, task_count: 3, task_index: 0, subagent_id: id, parent_id: null,
  child_session_id: null, delegation_id: 'delegation-1', depth: 0, model: 'claude-sonnet-4-5',
  status: 'running', ...extra
})
const approvalPayload = id => ({
  kind: 'approval', prompt_id: id, execution_generation: 0,
  command: 'rm -rf build/tmp', description: 'Run a command that changes files',
  choices: ['once', 'deny', 'session', 'always']
})
const clarifyPayload = id => ({
  kind: 'clarify', prompt_id: id, execution_generation: 0,
  question: 'Which file should be opened?', choices: ['a.txt', 'b.txt'], multi_select: false
})
const settledPayload = id => ({ prompt_id: id, execution_generation: 0 })

const statsShape = cpu => ({
  system: 'Linux', release: '7.0.0', version: '#1 SMP', platform: 'Linux-7.0.0-aarch64', arch: 'aarch64',
  hostname: 'stand-in', python_version: '3.14.0', python_impl: 'CPython', hermes_version: '0.1.0', cpu_count: 4,
  memory: { total: 8589934592, available: 5368709120, used: 3221225472, percent: 37.5 },
  disk: { total: 42949672960, used: 21474836480, free: 21474836480, percent: 50.0 },
  cpu_percent: cpu, load_avg: [0.42, 0.38, 0.31], uptime_seconds: 86400,
  process: { pid: 1234, rss: 104857600, create_time: 1798448400, num_threads: 12 }, psutil: true
})
const windowRec = (label, sessionUsed, weekUsed) => ({
  label, plan: 'Pro', unavailable_reason: null, details: [], account_balances: [], api_calls_available: null,
  windows: [
    { label: 'Current session', used_percent: sessionUsed, reset_at: '2026-12-29T15:00:00Z' },
    { label: 'Current week', used_percent: weekUsed, reset_at: '2027-01-04T00:00:00Z' }
  ]
})
const quotaAnswer = providers => ({
  blocked: false, code: 0,
  output: j({
    age_s: 12.5, fetched_at: '2026-12-29T12:00:00Z', plugin_version: '0.9.0', installed_sha: null,
    timezone: 'Europe/Istanbul', codex_special_reset: { unavailable_reason: null, stale: false, fetched_at: '2026-12-29T12:00:00Z' },
    providers
  })
})
const oneAccount = quotaAnswer({ anthropic: windowRec('anthropic', 25, 40) })
const twoAccounts = quotaAnswer({
  anthropic: { label: 'anthropic', plan: null, unavailable_reason: 'no-credentials', details: [], account_balances: [], api_calls_available: null, windows: [] },
  'anthropic:one': { ...windowRec('anthropic · One', 20, 10), provider: 'anthropic', account_id: 'one', account_label: 'One' },
  'anthropic:two': { ...windowRec('anthropic · Two', 80, 95), provider: 'anthropic', account_id: 'two', account_label: 'Two' }
})
const errorAnswer = { blocked: false, code: 1, output: 'Error: quota plugin failed to read its cache' }
const noAccountAnswer = quotaAnswer({})

const setField = text => js(`(() => { const f = document.querySelector('[data-slot="composer-rich-input"]'); f.focus(); f.textContent = ${j(text)} })()`)
const pressEnter = shift => js(`(() => { const f = document.querySelector('[data-slot="composer-rich-input"]'); f.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', shiftKey: ${!!shift}, bubbles: true, cancelable: true })) })()`)
const pressSend = () => js(`(() => { const b = document.querySelector('.portal-composer-send'); b.dispatchEvent(new PointerEvent('pointerdown', { button: 0, isPrimary: true, bubbles: true, cancelable: true, clientX: 0, clientY: 0 })) })()`)

// Push the page clock past the snow lull. The stage lets the snow rest and tells the host it is
// asleep; a pointer move wakes it, and the plugin asks both the stats and the quota again.
const sleepAndWake = async () => {
  await js('window.__advanceClock(310000)')
  const slept = await until(() => state.fall === 0, 3000)
  await js(`window.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 20, clientY: 20, isPrimary: true }))`)
  const woke = await until(() => state.fall === 1, 3000)
  return slept && woke
}
const waitTea = async (before, expected) => {
  const called = await untilAsync(async () => (await quotaCalls()) > before, 4000)
  if (!called) return false
  await sleep(150)
  return until(() => expected === null ? state.tea === null : near(state.tea, expected, .005), 1500)
}

try {
  await call('Page.enable'); await call('Runtime.enable'); await call('Log.enable')
  await call('Emulation.setDeviceMetricsOverride', { width: 1200, height: 800, deviceScaleFactor: 1, mobile: false })
  await call('Page.navigate', { url: base })

  const up = await untilJs(`!!window.__guney && (window.LOG || []).some(l => l.includes('the scene stands'))`, 45000)
  if (!up) {
    check('the scene stands in the worker', false, await js(`(window.LOG || []).join(' | ')`))
    throw Error('scene did not start')
  }
  await setAtoms({ focusedStoredSessionId: 'stored-1', activeSessionId: 's1', focusedSessionId: 's1' })
  const startOk = await until(() => state.talk === 0 && state.subs === 0 && state.ask === 0 && state.work === 0 && state.steps === 0 && near(state.load, .18, .002) && state.tea === null && Array.isArray(state.words) && state.words.length === 4 && Array.isArray(state.lines) && state.lines.length === 2, 7000)
  check('the scene starts with the empty-chat state and the first polls', startOk, summary())

  /* subagents: 0 -> 3 -> 2 -> 0, and after a reconnect */
  await setHostTest({ active: [subRecord('sa-1'), subRecord('sa-2'), subRecord('sa-3')] })
  for (const id of ['sa-1', 'sa-2', 'sa-3']) await emit('subagent.start', subEvent(id), 's1')
  await expect('subagents 0 -> 3', () => state.subs === 3, 3000)
  await setHostTest({ active: [subRecord('sa-1'), subRecord('sa-2')] })
  await emit('subagent.complete', subEvent('sa-3', { status: 'completed' }), 's1')
  await expect('subagents 3 -> 2', () => state.subs === 2, 3000)
  await setHostTest({ active: [] })
  await emit('subagent.complete', subEvent('sa-2', { status: 'completed' }), 's1')
  await emit('subagent.complete', subEvent('sa-1', { status: 'completed' }), 's1')
  await expect('subagents 2 -> 0', () => state.subs === 0, 3000)
  await setHostTest({ active: [subRecord('sa-4'), subRecord('sa-5')] })
  await setAtoms({ gateway: 'reconnecting' })
  await sleep(200)
  await setAtoms({ gateway: 'open' })
  await expect('subagents after a reconnect', () => state.subs === 2, 3000)
  await setHostTest({ active: [] })
  await emit('subagent.complete', subEvent('sa-4', { status: 'completed' }), 's1')
  await emit('subagent.complete', subEvent('sa-5', { status: 'completed' }), 's1')
  await until(() => state.subs === 0, 3000)

  /* approval and clarify cards */
  await emit('approval.request', approvalPayload('apr-1'), 's1')
  await expect('approval request raises ask', () => state.ask === 1, 1500)
  await emit('approval.settled', settledPayload('apr-1'), 's1')
  await expect('approval settled clears ask', () => state.ask === 0, 1500)
  await emit('clarify.request', clarifyPayload('clr-1'), 's1')
  await expect('clarify request raises ask', () => state.ask === 1, 1500)
  await emit('clarify.settled', settledPayload('clr-1'), 's1')
  await expect('clarify settled clears ask', () => state.ask === 0, 1500)
  await emit('approval.request', approvalPayload('apr-a'), 's1')
  await emit('clarify.request', clarifyPayload('clr-b'), 's1')
  await expect('two requests at once keep ask at 1', () => state.ask === 1, 1500)
  await emit('approval.settled', settledPayload('apr-a'), 's1')
  await emit('approval.settled', settledPayload('apr-a'), 's1')
  await sleep(180); await drain()
  check('one request settled twice does not clear the other', state.ask === 1, summary())
  await emit('clarify.settled', settledPayload('clr-b'), 's1')
  await expect('the last settled clears ask', () => state.ask === 0, 1500)
  await emit('approval.request', approvalPayload('apr-other'), 's2')
  await sleep(220); await drain()
  check('a request in another session is ignored', state.ask === 0, summary())
  await emit('approval.request', approvalPayload('apr-focus'), 's1')
  await expect('a request in the focused session raises ask', () => state.ask === 1, 1500)
  await emit('approval.settled', settledPayload('apr-other'), 's2')
  await sleep(180); await drain()
  check('a settled event from another session does not clear this one', state.ask === 1, summary())
  await emit('approval.settled', settledPayload('apr-focus'), 's1')
  await expect('the focused approval settled clears ask', () => state.ask === 0, 1500)
  await js(`(() => { const d = document.createElement('div'); d.setAttribute('data-slot', 'tool-approval-card'); d.id = 'signals-card'; d.textContent = 'Run this command?'; d.style.width = '240px'; d.style.height = '80px'; document.querySelector('[data-slot="thread"]').append(d) })()`)
  await expect('approval card in the DOM raises ask without an event', () => state.ask === 1, 3000)
  await js(`document.getElementById('signals-card')?.remove()`)
  await expect('card removed clears ask', () => state.ask === 0, 3000)
  await js(`(() => { const d = document.createElement('div'); d.setAttribute('data-slot', 'tool-approval-card'); d.setAttribute('aria-hidden', 'true'); d.setAttribute('inert', ''); d.style.display = 'none'; d.style.width = '240px'; d.style.height = '80px'; d.id = 'signals-old'; document.querySelector('[data-slot="thread"]').append(d) })()`)
  await sleep(500); await drain()
  check('a spent card left in the transcript does not raise ask', state.ask === 0, summary())
  await js(`document.getElementById('signals-old')?.remove()`)

  /* work in two sessions */
  await setAtoms({ busyBySession: { s1: true, s2: true } })
  await expect('work on with two sessions raises work', () => state.work === 1, 1500)
  check('work marks the page while busy', await js(`document.documentElement.hasAttribute('data-guney-busy')`) === true, 'data-guney-busy')
  await setAtoms({ busyBySession: { s1: true, s2: false } })
  await sleep(180); await drain()
  check('one of two busy sessions still counts as work', state.work === 1, summary())
  await setAtoms({ busyBySession: { s1: false, s2: false } })
  await expect('work off clears work', () => state.work === 0, 1500)

  /* steps: Enter and the button send; Shift+Enter and an empty box do not; another chat resets */
  await setAtoms({ awaitingResponse: false })
  await setField('a draft')
  await pressEnter(true)
  await setAtoms({ awaitingResponse: true })
  await sleep(220); await drain()
  check('Shift+Enter does not raise steps', state.steps === 0, summary())
  await setAtoms({ awaitingResponse: false })
  await setField('')
  await pressEnter(false)
  await setAtoms({ awaitingResponse: true })
  await sleep(220); await drain()
  check('an empty box does not raise steps', state.steps === 0, summary())
  await setAtoms({ awaitingResponse: false })
  await setField('hello')
  await pressEnter(false)
  await setAtoms({ awaitingResponse: true })
  await expect('Enter in a filled box raises steps', () => state.steps === 1, 1500)
  await setAtoms({ awaitingResponse: false })
  await setField('again')
  await pressSend()
  await setAtoms({ awaitingResponse: true })
  await expect('the send button raises steps', () => state.steps === 2, 1500)
  await setAtoms({ awaitingResponse: false })
  await setField('')
  await pressSend()
  await setAtoms({ awaitingResponse: true })
  await sleep(220); await drain()
  check('an empty box does not raise steps from the button', state.steps === 2, summary())
  await setAtoms({ awaitingResponse: false })
  await setAtoms({ focusedStoredSessionId: 'stored-2', activeSessionId: 's2', focusedSessionId: 's2' })
  await expect('another chat resets steps', () => state.steps === 0, 2000)

  /* CPU and tea */
  check('CPU from /api/system/stats reaches the scene', near(state.load, .18, .003), summary())
  await setHostTest({ stats: statsShape(64) })
  await setCli(oneAccount)
  let beforeQuota = await quotaCalls()
  const bumped = await sleepAndWake()
  if (!bumped) check('the scene sleeps and wakes for the next poll', false, summary())
  const cpuOk = await until(() => near(state.load, .64, .003), 3500)
  check('CPU updates after the next poll', cpuOk, summary())
  const teaOne = await waitTea(beforeQuota, .75)
  check('tea with one Claude account', teaOne, summary())

  await setCli(twoAccounts)
  beforeQuota = await quotaCalls()
  await sleepAndWake()
  const teaTwo = await waitTea(beforeQuota, .8)
  check('tea with two Claude accounts (anthropic:<id> rows)', teaTwo, summary())

  await setCli(errorAnswer)
  beforeQuota = await quotaCalls()
  await sleepAndWake()
  const teaErr = await waitTea(beforeQuota, null)
  check('tea with a quota error', teaErr, summary())

  await setCli(noAccountAnswer)
  beforeQuota = await quotaCalls()
  await sleepAndWake()
  const teaNone = await waitTea(beforeQuota, null)
  check('tea with no Claude account', teaNone, summary())

  /* dark and light while running */
  await js(`document.documentElement.classList.remove('dark')`)
  const lightOk = await until(() => state.dark === false && Array.isArray(state.veil) && state.veil[0] > .8, 2500)
  check('light mode reaches the scene while running', lightOk, summary())
  const run = await js(`({ workers: window.__workerLog.workers.length, killed: window.__workerLog.workers.some(w => w.terminated), intervals: window.__timerLog.intervals.size })`)
  check('the scene keeps its worker and timers across the switch', run && run.workers === 1 && !run.killed && run.intervals === 3, j(run))
  await js(`document.documentElement.classList.add('dark')`)
  await expect('dark mode reaches the scene again', () => state.dark === true && Array.isArray(state.veil) && state.veil[0] < .2, 2500)

  /* empty chat -> chat with messages */
  const emptyOk = await until(() => state.talk === 0 && near(state.dim, 1, .001) && Array.isArray(state.words) && Array.isArray(state.lines), 2500)
  check('empty chat is told talk 0, dim 1, words and lines', emptyOk, summary())
  await js(`(() => {
    const surface = document.querySelector('[data-chat-surface]')
    surface.dataset.chatLanding = 'false'
    document.getElementById('greeting')?.remove()
    document.getElementById('messages').innerHTML = '<div class="message-group" data-slot="aui_message-group"><div data-slot="aui_turn-pair"><div data-slot="aui_user-message-root"><div class="aui-md composer-human-message"><p style="margin:0">Could you show me the square?</p></div></div><div data-slot="aui_assistant-message-root"><div class="aui-md"><p>The snow lies on the message box and the lamps are lit along the parapet.</p></div></div></div></div>'
  })()`)
  const chatOk = await until(() => state.talk === 1 && near(state.dim, .40, .01) && state.words === null && Array.isArray(state.lines) && state.lines.length === 2 && state.lines[0] >= 0 && state.lines[1] <= 1, 3500)
  check('a chat with messages is told talk 1, dim, lines and no words', chatOk, summary())

  /* both side panels */
  await js(`(() => { const r = document.createElement('aside'); r.id = 'signals-right-panel'; r.style.cssText = 'flex:none;width:300px;height:100%;background:#111'; document.getElementById('app').append(r) })()`)
  const panelsOk = await until(() => state.left > .15 && state.right > .15, 3500)
  check('both side panels reach the scene', panelsOk, summary())
  await js(`(() => { document.querySelector('[data-slot="sidebar-wrapper"]').style.display = 'none'; document.getElementById('signals-right-panel').style.display = 'none' })()`)
  const noPanels = await until(() => state.left === 0 && state.right === 0, 3500)
  check('no side panels is told as zero on both sides', noPanels, summary())
  await js(`(() => { document.querySelector('[data-slot="sidebar-wrapper"]').style.display = ''; document.getElementById('signals-right-panel').remove() })()`)
  await until(() => state.left > .15 && state.right === 0, 3500)

  /* another theme chosen, then chosen again */
  await drain()
  let beforeOff = all.length
  await js(`document.documentElement.dataset.hermesTheme = 'vinterdal'`)
  const offOk = await untilJs(`(() => {
    const L = window.__workerLog
    return L.workers.length === 1 && L.workers[0].terminated && !document.querySelector('.guney-scene') &&
      document.body.querySelectorAll('canvas').length === 0 && window.__timerLog.intervals.size === 1 &&
      window.__timerLog.timeouts.size === 0 && !document.documentElement.hasAttribute('data-guney-busy')
  })()`, 3500)
  check('another theme removes the scene, its timers and its worker', offOk, await js(`JSON.stringify({ workers: window.__workerLog.workers, intervals: window.__timerLog.intervals.size, timeouts: window.__timerLog.timeouts.size, canvases: document.body.querySelectorAll('canvas').length })`))
  await sleep(550); await drain()
  check('no worker is left to hear a message', all.length === beforeOff, `messages after off: ${all.length - beforeOff}`)
  beforeOff = all.length
  await js(`document.documentElement.dataset.hermesTheme = 'guney'`)
  const backDom = await untilJs(`!!document.querySelector('.guney-scene') && window.__workerLog.workers.length === 2 && !window.__workerLog.workers[1].terminated`, 9000)
  const backSig = await until(() => all.slice(beforeOff).some(m => m.worker === 1 && m.type === 'set' && m.args[0] && near(m.args[0].load, .64, .01) && m.args[0].steps === 0 && m.args[0].dark === true), 7000)
  const backTalk = await until(() => all.slice(beforeOff).some(m => m.worker === 1 && m.type === 'set' && m.args[0] && m.args[0].talk === 1), 7000)
  check('choosing the theme again brings the scene back with the current signals', backDom && backSig && backTalk, `dom ${backDom} sig ${backSig} talk ${backTalk}`)

  /* tab hidden and visible again */
  await sleep(350)
  await setHostTest({ stats: statsShape(27) })
  await drain()
  const beforeHide = all.length
  const statsBefore = (await js('window.__hostTest.calls && window.__hostTest.calls.stats || 0')) || 0
  await js(`Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange'))`)
  const held = await until(() => all.slice(beforeHide).some(m => m.type === 'hold' && Array.isArray(m.args) && m.args[0] === true), 2000)
  check('a hidden tab holds the scene', held, JSON.stringify(all.slice(beforeHide).map(m => m.type)))
  await js('window.__advanceClock(310000)')
  await sleep(1800); await drain()
  const statsHidden = (await js('window.__hostTest.calls && window.__hostTest.calls.stats || 0')) || 0
  check('a hidden tab does not poll', statsHidden === statsBefore, `stats calls ${statsBefore} -> ${statsHidden}`)
  const beforeShow = all.length
  await js(`delete document.hidden; document.dispatchEvent(new Event('visibilitychange'))`)
  const shown = await until(() => all.slice(beforeShow).some(m => m.type === 'hold' && Array.isArray(m.args) && m.args[0] === false), 2000)
  check('a visible tab lets the scene go on', shown, JSON.stringify(all.slice(beforeShow).map(m => m.type)))
  const cpuBack = await until(() => near(state.load, .27, .004), 4000)
  check('the first poll after the tab returns reads stats again', cpuBack, summary())

  const errs = problems()
  check('the page raised no errors', errs.length === 0, errs.join(' | '))
} catch (error) {
  check('the signal test ran to the end', false, String(error && error.message || error))
}

console.log(`${total - failures} of ${total} checks passed`)
end(failures ? 1 : 0)
await sleep(700)
