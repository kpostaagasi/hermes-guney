/**
 * Güney: Boğaziçi University's South Campus behind Hermes Desktop.
 *
 * One theme, light and dark. The hour, the sun and the moon are Istanbul's, wherever the desk stands.
 * What moves in the picture follows what Hermes and the machine it runs on are doing:
 *   - each running subagent lights a room in Hamlin Hall, and the hall under the clock brightens while Hermes answers;
 *   - the cat on the bench gets up and looks at you while an approval or a question waits;
 *   - each message you send is a letter somebody carries across the square, and the footprints stay in the snow;
 *   - the tea is what is left of Claude for the next hours, the traffic on the bridge the processor of the machine Hermes runs on.
 * Snow settles on the message box. Brush it, or press and hold for a snowball.
 *
 * The whole picture is drawn by code, cell by cell, on a small raster and then enlarged by a whole
 * number: tones and materials are stored, never colours, so one drawing serves every hour of the day.
 * The scene lives in a worker; the page only looks after the snow on the message box.
 *
 * Like Vinterdal, whose idea of a drift on the message box started all this, it leans on app markup
 * in two ways that are not SDK API: the CSS clears the app's surfaces, and the script finds the
 * message box by its data-slot. The clearing rules follow Adolanium/hermes-snowdrift.
 *
 * Follows Vinterdal: Copyright (c) 2026 Arts Bro, MIT License.
 * Parts follow hermes-snowdrift: Copyright (c) 2026 Adolanium, MIT License.
 * The full notices are in LICENSE and NOTICE.md.
 */

import { host, THEMES_AREA } from '@hermes/plugin-sdk'

const NAME = 'guney'
const VERSION = '@@VERSION@@'

/* ═════════════════════════ the scene (runs in a worker) ═════════════════════════ */
const WORKER = @@WORKER@@
const ART = '@@ART@@'
const PLACE = @@PLACE@@

/* ═════════════════════════ the page ═════════════════════════ */
@@STAGE@@

/* ═════════════════════════ Hermes ═════════════════════════ */
const T = `:root:is([data-hermes-theme="${NAME}"], [data-hermes-theme^="${NAME}-accent-"])`
const mine = name => name === NAME || name.startsWith(`${NAME}-accent-`)
const root = document.documentElement, dark = () => root.classList.contains('dark')
const SURFACE = '[data-slot="composer-surface"]', DOCK = '[data-slot="composer-dock"]', TRAY = '[data-slot="composer-status-stack"] > div', FIELD = '[data-slot="composer-rich-input"]'
const BARE = '[data-slot="aui_intro"], [data-chat-empty-host]', SAID = '[data-slot="aui_turn-pair"], [data-slot="aui_message-group"], [data-slot="aui_user-message-root"], [data-slot="aui_assistant-message-root"], [data-slot="aui_system-message-root"]'

// The snow lies on the message box, or on the tray of tasks when one is open above it.
function ledge(el) {
  const rect = el.getBoundingClientRect(), tray = el.closest(DOCK)?.querySelector(TRAY), over = tray?.getBoundingClientRect()
  const top = over && over.height > 6 && over.width > 120 && Math.abs(over.bottom - rect.top) < 14 ? tray : el
  return { el, rect: top === el ? rect : over, radius: Math.max(4, parseFloat(getComputedStyle(top).borderTopLeftRadius) || 0) }
}
function box(known) {
  if (known) return known.isConnected ? ledge(known) : null
  if (root.hasAttribute('data-route-covered')) return null
  const typing = document.activeElement?.closest?.(SURFACE); if (typing && typing.getBoundingClientRect().width > 119) return ledge(typing)      // two chats side by side: the one you write in
  let best = null, wide = 119
  for (const el of document.querySelectorAll(SURFACE)) {
    const r = el.getBoundingClientRect(); if (r.width <= wide || r.height < 20 || r.bottom < 0 || r.top > innerHeight) continue
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
    if (top && (el.contains(top) || top.contains(el))) { best = el; wide = r.width }
  }
  return best && ledge(best)
}
let lastSides = [0, 0]
function sides() {
  const r = document.querySelector('[data-composer-target="main"]')?.getBoundingClientRect()
  if (r && r.width > 200) lastSides = [Math.max(0, r.left / innerWidth), Math.max(0, 1 - r.right / innerWidth)].map(v => Math.round(v * 1000) / 1000)
  return lastSides
}
// Is there a conversation to read? A chat without a message is empty, whether Hermes greets in it or not. While an old one is still loading the light stays as it was.
let talking = true, unsure = 0
const seenAt = el => el.offsetWidth > 119 && el.checkVisibility({ visibilityProperty: true })
function talk() {
  if (root.hasAttribute('data-route-covered')) return true
  const all = [...document.querySelectorAll('[data-chat-surface]')].filter(seenAt); let open = 0
  if (!all.length || all.some(e => e.querySelector(SAID))) { unsure = 0; return talking = true }
  for (const e of all) if (e.dataset.chatLanding !== 'true' && (e.hasAttribute('data-chat-empty-owned') || !e.querySelector(BARE))) open++
  if (!open) { unsure = 0; return talking = false }
  unsure ||= performance.now(); if (performance.now() - unsure > (/^#?\/?$/.test(location.hash) ? 200 : 1500) && all.every(e => e.querySelector(SURFACE) && !e.hasAttribute('data-chat-empty-owned') && !e.querySelector('[role="status"] [role="presentation"]'))) talking = false
  return talking
}
const draft = () => [...document.querySelectorAll(FIELD)].some(e => /[^\s\u200b\ufeff]/.test(e.textContent) && seenAt(e))
// Is there something in the message box of this chat? Enter and the button only send when there is.
const typed = el => { const field = el?.closest?.(SURFACE)?.querySelector(FIELD); return !!field && /[^\s\u200b\ufeff]/.test(field.textContent || '') }
// Where the greeting of an empty chat stands.
function words() {
  const all = [...document.querySelectorAll('[data-chat-landing="true"] [data-slot="composer-dock"] :is(h1, h2, p)')].slice(0, 2).map(e => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect() }).filter(r => r.width > 20)
  if (!all.length) return null
  const x = Math.min(...all.map(r => r.left)), y = Math.min(...all.map(r => r.top)); return [x, y, Math.max(...all.map(r => r.right)) - x, Math.max(...all.map(r => r.bottom)) - y].map(Math.round)
}
// The two edges of the conversation column as fractions of the window width.
let lastLines = null
function lines() {
  let l = Infinity, r = -Infinity
  for (const el of [...document.querySelectorAll(SURFACE), ...[...document.querySelectorAll(SAID)].slice(-12)]) {      // the last few will do: all of them stand in one column
    if (!el.offsetWidth || !el.checkVisibility?.({ visibilityProperty: true })) continue
    const q = el.getBoundingClientRect(); if (q.width < 80 || q.bottom < 0 || q.top > innerHeight) continue
    l = Math.min(l, q.left); r = Math.max(r, q.right)
  }
  if (!Number.isFinite(l) || r - l < 120) return lastLines
  lastLines = [Math.max(0, Math.round(l / innerWidth * 1000) / 1000), Math.min(1, Math.round(r / innerWidth * 1000) / 1000)]
  return lastLines
}
function caret(field) {
  const s = getSelection()
  if (s?.rangeCount && field.contains(s.anchorNode)) { const r = s.getRangeAt(0).cloneRange(); r.collapse(false); const q = r.getClientRects()[0]; if (q) return q.left }
  return field.getBoundingClientRect().left + 20
}
// The app's own ground colour as numbers, whatever notation it is written in.
function ground() {
  try {
    const probe = document.createElement('i'); probe.style.cssText = 'position:absolute;visibility:hidden;color:var(--ui-bg-chrome)'; document.body.append(probe)
    const colour = getComputedStyle(probe).color; probe.remove(); const g = new OffscreenCanvas(1, 1).getContext('2d'); g.fillStyle = colour; g.fillRect(0, 0, 1, 1)
    return [...g.getImageData(0, 0, 1, 1).data.slice(0, 3)].map(v => v / 255)
  } catch { return dark() ? [.04, .06, .125] : [.92, .95, .98] }
}
// Test hooks: ?at=<ISO time> replaces the clock, ?want=<json> sets signals.
function readTest() {
  try {
    const q = new URLSearchParams(location.search)
    const at = q.get('at'), want = q.get('want')
    const ms = at ? Date.parse(at) : NaN
    const data = want ? JSON.parse(want) : null
    return { at: Number.isFinite(ms) ? ms : null, want: data && typeof data === 'object' && !Array.isArray(data) ? data : null }
  } catch { return { at: null, want: null } }
}
// The first JSON object in a CLI answer that carries `key`, around any diagnostics.
function parseJson(text, key) {
  if (!text) return null
  const s = String(text)
  for (let i = 0; i < s.length; i++) if (s[i] === '{') {
    let depth = 0, str = false, esc = false
    for (let j = i; j < s.length; j++) {
      const c = s[j]
      if (str) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') str = false; continue }
      if (c === '"') { str = true; continue }
      if (c === '{') depth++
      else if (c === '}' && --depth === 0) {
        try { const v = JSON.parse(s.slice(i, j + 1)); if (v && typeof v === 'object' && key in v) return v } catch {}
        i = j; break
      }
    }
  }
  return null
}
// What is left of Claude for the next hours, 0..1, or null. Each account has a five hour window and a week. An account with a used up week
// gives nothing more, so its window counts for no more than about six times what the week has left. Of several accounts the fullest one counts.
function remaining5h(data) {
  const providers = data?.providers; if (!providers || typeof providers !== 'object') return null
  let best = null
  for (const [name, rec] of Object.entries(providers)) {
    if (!/^(anthropic|claude)/i.test(name) || !rec || rec.unavailable_reason) continue
    for (const windows of [rec.windows, ...(Array.isArray(rec.accounts) ? rec.accounts.map(a => a?.windows) : [])]) {
      if (!Array.isArray(windows)) continue
      const left = what => { const w = windows.find(w => what.test(String(w?.label || ''))), used = w && w.used_percent != null ? Number(w.used_percent) : NaN; return Number.isFinite(used) ? Math.max(0, Math.min(1, 1 - used / 100)) : null }
      const session = left(/current session|5\s*h|five/i), week = left(/^current week$|^weekly$|^week$/i)
      if (session !== null) best = Math.max(best ?? 0, week === null ? session : Math.min(session, week * 6))
    }
  }
  return best === null ? null : Math.round(best * 100) / 100
}

// The calendar of Istanbul: spring from March, summer from June, autumn from September, winter from December.
const seasonOf = ms => { const m = new Date(ms + 3 * 36e5).getUTCMonth(); return m >= 2 && m <= 4 ? 'spring' : m >= 5 && m <= 7 ? 'summer' : m >= 8 && m <= 10 ? 'autumn' : 'winter' }

function weather(ctx) {
  let stage = null, frame = 0, journal = [], awake = true, later = null, off = false, rebuilt = false, mended = false
  const seen = { load: .1, subs: 0, work: 0, ask: 0, tea: null, steps: 0 }
  const test = readTest(), override = test.want, winterNow = () => seasonOf(test.at ?? Date.now()) === 'winter'
  let steps = 0
  const jot = text => { const line = `${(performance.now() / 1000).toFixed(1)}s ${text}`; journal.push(line); if (journal.length > 60) journal.splice(20, 1); try { (window.LOG ||= []).push(line) } catch {} }
  const atomSub = (atom, fn) => { try { if (!atom?.subscribe) return () => {}; const undo = atom.subscribe(fn); return typeof undo === 'function' ? undo : () => {} } catch { return () => {} } }

  /* Every signal fails quietly: no signal, no change. */
  const within = (job, ms) => new Promise((done, fail) => {
    let stop = () => {}
    try { const cancel = ctx.setTimeout(() => fail(Error('late')), ms); stop = typeof cancel === 'function' ? cancel : () => clearTimeout(cancel) } catch {}
    Promise.resolve(job).then(v => { stop(); done(v) }, e => { stop(); fail(e) })
  })
  const read = async path => { try { return await within(window.hermesDesktop?.api?.({ path, passive: true }), 8000) } catch { return null } }
  const live = () => stage && !document.hidden
  const payload = () => override ? { ...seen, ...override } : { ...seen }
  const say = next => {
    let news = false
    for (const k in next) if (JSON.stringify(seen[k]) !== JSON.stringify(next[k])) { seen[k] = next[k]; news = true }
    if (news) stage?.set(payload())
  }
  const tellSteps = () => { seen.steps = steps; stage?.set({ steps }) }

  /* What Hermes is doing */
  let cancelTurn = null
  const busyAtom = host.state?.busyBySession
  const onBusy = map => {
    say({ work: Object.values(map || {}).some(Boolean) ? 1 : 0 })
    const busy = seen.work === 1 && !!stage
    if (busy !== root.hasAttribute('data-guney-busy')) {
      root.setAttribute('data-guney-turn', ''); if (cancelTurn) cancelTurn()
      cancelTurn = ctx.setTimeout(() => { cancelTurn = null; root.removeAttribute('data-guney-turn') }, 1400)
    }
    root.toggleAttribute('data-guney-busy', busy)
  }
  ctx.onDispose(atomSub(busyAtom, onBusy))
  try { if (busyAtom?.get) onBusy(busyAtom.get()) } catch {}

  /* Approval and clarify cards: one per prompt, and only for the chat in front. A settled event removes its own prompt;
   * the card in the DOM is a second source, for a request whose event was missed. */
  const asks = new Map()      // "approval:<prompt_id>" -> runtime session id, or '' when the event names none
  let askSep = 0
  const inFront = () => { try { return host.state?.focusedSessionId?.get?.() ?? host.state?.activeSessionId?.get?.() ?? null } catch { return null } }
  const cardUp = () => {
    // Hermes keeps spent approval cards in the transcript, hidden with aria-hidden and inert; only a live one counts.
    const card = document.querySelector('[data-slot="tool-approval-card"]:not([aria-hidden="true"]):not([inert])')
    if (!card) return false
    const r = card.getBoundingClientRect(); return r.width > 0 && r.height > 0
  }
  const askNow = () => {
    const front = inFront(); let open = false
    for (const session of asks.values()) if (!front || !session || session === front) { open = true; break }
    say({ ask: open || cardUp() ? 1 : 0 })
  }
  for (const kind of ['approval', 'clarify']) {
    try { ctx.onEvent(`${kind}.request`, e => {
      const ev = e && typeof e === 'object' ? e : {}, p = ev.payload ?? ev, id = p?.prompt_id ?? p?.request_id
      asks.set(id != null ? `${kind}:${id}` : `${kind}:?${++askSep}`, typeof ev.session_id === 'string' ? ev.session_id : '')
      askNow()
    }) } catch {}
    try { ctx.onEvent(`${kind}.settled`, e => {
      const ev = e && typeof e === 'object' ? e : {}, p = ev.payload ?? ev, id = p?.prompt_id ?? p?.request_id
      if (id != null) asks.delete(`${kind}:${id}`)
      askNow()
    }) } catch {}
  }
  ctx.onDispose(atomSub(host.state?.focusedSessionId, () => askNow()))

  /* Running subagents: delegation.status at the start and after reconnects, then the subagent events */
  let counting = false, again = false, cancelSoon = null
  const count = async () => {
    if (!live()) return
    if (counting) { again = true; return }
    counting = true
    let n = 0
    try {
      const r = await within(Promise.resolve().then(() => host.request('delegation.status', {})), 8000)
      if (Array.isArray(r?.active)) n = Math.max(0, r.active.length)
    } catch { n = 0 }
    say({ subs: n })
    counting = false
    if (again) { again = false; count() }
  }
  const recount = () => { if (cancelSoon) cancelSoon(); cancelSoon = ctx.setTimeout(() => { cancelSoon = null; count() }, 300) }
  for (const type of ['subagent.spawn_requested', 'subagent.start', 'subagent.complete']) { try { ctx.onEvent(type, recount) } catch {} }
  let gate = null
  try { gate = host.state?.gateway?.get?.() ?? null } catch {}
  ctx.onDispose(atomSub(host.state?.gateway, v => { if (v === 'open' && gate !== 'open') count(); gate = v }))

  /* A message of your own: Enter or the button in a message box, and then the chat in front starts to wait. One of each. */
  let pressed = 0
  ctx.addEventListener(window, 'keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.target instanceof Element && typed(e.target)) pressed = performance.now() }, true)
  ctx.addEventListener(window, 'pointerdown', e => { if (e.target instanceof Element && e.button === 0 && typed(e.target) && e.target.closest('.portal-composer-send, .composer-send-label, [data-slot="composer-root"] button[type="submit"]')) pressed = performance.now() }, true)
  let waiting = Boolean(host.state?.awaitingResponse?.get?.())
  ctx.onDispose(atomSub(host.state?.awaitingResponse, on => {
    const fresh = on && !waiting; waiting = Boolean(on)
    if (fresh && pressed && performance.now() - pressed < 4000) {
      pressed = 0; steps += 1; tellSteps(); stage?.sent()
    }
  }))
  // Another chat means a lower count; a draft that becomes its first session keeps its steps.
  let session = null
  try { session = host.state?.focusedStoredSessionId?.get?.() ?? host.state?.activeSessionId?.get?.() ?? null } catch {}
  const syncSession = () => {
    askNow()
    let next = null
    try { next = host.state?.focusedStoredSessionId?.get?.() ?? host.state?.activeSessionId?.get?.() ?? null } catch {}
    if (next === session) return
    const keptDraft = session === null && next !== null
    session = next
    if (!keptDraft && steps !== 0) { steps = 0; tellSteps() }
  }
  ctx.onDispose(atomSub(host.state?.focusedStoredSessionId, syncSession))
  ctx.onDispose(atomSub(host.state?.activeSessionId, syncSession))

  /* The machine Hermes runs on, and the quota cache of Claude's five hour window */
  let nextLoad = 0, nextTea = 0, reading = false, teaBusy = false
  const askTea = async () => {
    let ok = false, left = null
    try {
      const r = await within(Promise.resolve().then(() => host.request('cli.exec', { argv: ['quota', 'status', '--cached', '--json'] })), 10000)
      if (r && !r.blocked && (r.code === 0 || r.code === undefined)) {
        const data = parseJson(r.output, 'providers')
        if (data) { ok = true; left = remaining5h(data) }
      }
    } catch { left = null }
    nextTea = performance.now() + (ok ? 300000 : 1800000)
    say({ tea: left })
  }
  const poll = async () => {
    if (!stage || document.hidden) return
    const n = performance.now()
    try { askNow() } catch {}
    if (awake && !reading && n >= nextLoad) {
      reading = true; nextLoad = n + 15000
      const stats = await read('/api/system/stats'); reading = false
      const v = stats?.cpu_percent
      say({ load: v != null && Number.isFinite(+v) && +v >= 0 ? Math.min(1, +v / 100) : seen.load })
    }
    if (awake && !teaBusy && n >= nextTea) { teaBusy = true; await askTea(); teaBusy = false }
  }
  const pollStop = ctx.setInterval(() => { poll() }, 1500)

  /* On stage while the theme is on, and only then */
  const start = () => {
    jot('start')
    try {
      const mine_ = guneyStage({
        worker: WORKER, art: ART, place: PLACE, layer: 45, again: mended, winter: winterNow(),
        box, sides, words, lines, caret, talk, draft, page: () => root.hasAttribute('data-route-covered'),
        store: { get: (k, d) => ctx.storage.get(k, d), set: (k, v) => ctx.storage.set(k, v) }, log: jot,
        awake: on => { awake = on; if (on) { nextLoad = 0; nextTea = 0; poll() } },
        lost: (why, wish) => { jot(why); if (stage === mine_) restart(wish) },
        heard: m => { if (m.stands) jot('the scene stands') },
        state: { ...seen, steps, ...(override || {}), dark: dark(), veil: ground(), at: test.at ?? null }
      })
      stage = mine_
      root.toggleAttribute('data-guney-busy', seen.work === 1)
      mended = false
      mine_.ready.then(() => {
        if (stage !== mine_) return
        jot(`up, ${mine_.cost().worker ? 'in a worker' : 'in the page'}`)
        poll(); count()
      }, e => { if (stage === mine_) { jot(String(e)); stop(); off = true } })
    } catch (e) { jot(String(e)); stage = null; off = true }      // no WebGL here: the colours stay, the picture does not come
  }
  const stop = () => {
    if (later) { later(); later = null }
    if (cancelSoon) { cancelSoon(); cancelSoon = null }
    if (cancelTurn) { cancelTurn(); cancelTurn = null }
    stage?.stop(); stage = null
    root.removeAttribute('data-guney-busy'); root.removeAttribute('data-guney-turn')
  }
  // A lost context is rebuilt once; a second loss stays off until the theme is chosen again.
  const restart = wish => {
    stop(); mended = true
    if (wish) { later = ctx.setTimeout(() => { later = null; sync() }, 300); return }
    if (rebuilt) { off = true; return }
    rebuilt = true; later = ctx.setTimeout(() => { later = null; sync() }, 600)
  }
  const sync = () => {
    frame = 0; const on = mine(root.dataset.hermesTheme ?? ''); if (!on) { off = mended = false; rebuilt = false }
    if (on && !stage && !off && !later) start()
    else if (!on && (stage || later)) stop()
    else if (stage && stage.state.dark !== dark()) stage.set({ dark: dark(), veil: ground() })
  }
  const observer = new MutationObserver(() => { frame ||= requestAnimationFrame(sync) })
  observer.observe(root, { attributes: true, attributeFilter: ['data-hermes-theme', 'class'] }); sync()
  ctx.onDispose(() => { observer.disconnect(); cancelAnimationFrame(frame); pollStop(); stop() })

  return {
    report() {
      return [`Güney ${VERSION}`, navigator.userAgent, `theme "${root.dataset.hermesTheme ?? ''}", shell "${root.dataset.shell ?? ''}", ${innerWidth}x${innerHeight} @${devicePixelRatio}`, JSON.stringify(seen), JSON.stringify(stage?.cost() ?? null), ...journal].join('\n')
    }
  }
}

/* ── the look: vivid night blue, snow white and clear winter blue, warm lamp gold, and tile red as the day's accent ── */
const CSS = `
${T} {
  --guney-veil: 80%;
  background-color: var(--ui-bg-chrome) !important;
  --ui-chat-surface-background: transparent;
  --ui-sidebar-surface-background: transparent;
  --ui-editor-surface-background: transparent;
  --ui-terminal-surface-background: var(--ui-bg-chrome);
  --ui-selection-background: #35558a;
}
/* by day the ground is snow white: the faint inks go a step darker, and marked words sit on tile red */
${T}:not(.dark) {
  --guney-veil: 86%;
  --ui-selection-background: #f3cfc8;
  --portal-text-tertiary: color-mix(in srgb, var(--ui-base) 76%, transparent) !important;
  --portal-text-quaternary: color-mix(in srgb, var(--ui-base) 71%, transparent) !important;
}
${T}:not(.dark) :is([data-slot='code-card'], [data-slot='file-diff-panel'], .preview-source-code) { background-color: #f8fbff !important; }
${T} body { background: transparent !important; }
/* the snow white the scene is painted on: Hermes keeps its window clear for its glass, and before the picture stands one would look into a black hole */
${T} body::before { content: ''; position: fixed; inset: 0; z-index: -2; background: var(--ui-bg-chrome); pointer-events: none; }
${T} [data-contrib-shell], ${T} [data-slot='sidebar-wrapper'] { background-color: transparent !important; }
/* what covers its own neighbours stays filled, or text shows through text */
${T} [data-glass-opaque], ${T} [data-glass-raised] {
  --ui-chat-surface-background: var(--ui-bg-chrome);
  --ui-editor-surface-background: var(--ui-bg-chrome);
  --ui-sidebar-surface-background: var(--ui-bg-sidebar);
}
${T}[data-shell='portal'] {
  --portal-surface-canvas: transparent !important;
  --portal-surface-stage: var(--ui-bg-chrome) !important;
  --ui-chat-surface-background: transparent !important;
  --ui-editor-surface-background: transparent !important;
  --artwork-paint: linear-gradient(transparent) !important;
  --portal-surface-stage-veil: transparent !important;
  --portal-surface-stage-veil-conversation: transparent !important;
  --artwork-panel-noise: linear-gradient(transparent) !important;
  --artwork-stage-noise: linear-gradient(transparent) !important;
  --portal-sidebar-panel-background: color-mix(in srgb, var(--ui-bg-chrome) var(--guney-veil), transparent) !important;
}
/* The shell's own accent: tile red by day, the gold of the lamp by night. */
:root[data-hermes-theme="${NAME}"] { --portal-raw-accent: #b23a28 !important; --portal-raw-accent-ink-light: #9c2f20 !important; --portal-raw-accent-on: #fff8f5 !important; }
:root[data-hermes-theme="${NAME}"].dark { --portal-raw-accent: #f6c46e !important; --portal-raw-accent-ink-dark: #ffdca0 !important; --portal-raw-accent-on: #1a1408 !important; }
@media (max-width: 639.98px) { ${T}[data-shell='portal'][data-portal-sheet] { --portal-surface-canvas: var(--ui-bg-chrome) !important; } }
/* The frame. Hermes seats one round-cornered card a little above a plain field; the scene is cut to the inside of the card's hairline. */
@media (min-width: 640px) {
  ${T}[data-shell='portal'] .guney-scene {
    clip-path: inset(calc(var(--portal-workspace-inset-top, 6px) + 1px) calc(var(--portal-workspace-inset-end, 6px) + 1px) calc(var(--portal-workspace-inset-bottom, 6px) + 1px) calc(var(--global-nav-width, 0px) + 1px) round calc(var(--portal-radius-frame, 15px) - 1px));
  }
}
${T} [data-slot="statusbar"] { background-color: var(--ui-bg-chrome) !important; }
/* The strip with the tabs and the window buttons is held back a little against the scene below it, by day and by night. */
${T} { --guney-strip: rgb(4 9 22 / .46); }
${T}:not(.dark) { --guney-strip: rgb(236 244 252 / .62); }
${T} [data-tree-group]:not([data-zone-page], [data-zone-pane='sessions'], [data-zone-pane='files'], [data-zone-pane='review'], [data-zone-pane^='preview-tile']) > [data-panel-header] { background-color: var(--guney-strip) !important; }
${T} [data-slot="sidebar"] { background-color: color-mix(in srgb, var(--ui-bg-chrome) var(--guney-veil), transparent) !important; }
/* tables and fields that stand straight on the picture keep a little of the ground under them */
${T} .aui-md .aui-md-table, ${T} [data-slot='card-stack-surface'] :is([data-slot='input'], [data-slot='textarea']) {
  background-color: color-mix(in srgb, var(--ui-bg-chrome) var(--guney-veil), transparent) !important;
}

@container chat-stage (min-height: 34rem) {
  ${T} [data-chat-landing='true']:where(:not([data-chat-empty-owned])) [data-slot='composer-dock'][data-redesigned-composer]:not([data-popped-out]) { top: calc(50% - .9375rem); }
}

/* words that stand straight on the scene carry a little of the ground with them */
${T} [data-chat-landing="true"] :is(h1, h2, p), ${T} [data-slot="aui_intro"] { text-shadow: 0 0 1px var(--ui-bg-chrome), 0 0 3px var(--ui-bg-chrome), 0 1px 9px var(--ui-bg-chrome), 0 2px 22px var(--ui-bg-chrome); }
${T} [data-chat-landing="true"] .discovery-landing-greeting { translate: 0 -8px; }
${T} [data-chat-landing="true"] p { color: color-mix(in srgb, var(--theme-foreground) 90%, var(--theme-midground)); }

/* your own messages stand on a pane of their own; the transparency chosen in Settings still counts */
${T}[data-shell='portal'] .composer-human-message { background-color: color-mix(in srgb, color-mix(in srgb, var(--ui-chat-bubble-background) 86%, transparent) var(--user-bubble-keep, 100%), transparent); }

/* a question from Hermes has to be read before it is answered: it gets the same quiet pane as the message box */
${T} [data-slot='card-stack-surface']:has([data-slot='tool-approval-card']) { background-color: color-mix(in srgb, var(--ui-bg-editor) 90%, transparent) !important; }
/* the message box: a dark pane, warm while Hermes is at work */
${T} ${SURFACE} {
  --composer-fill: color-mix(in srgb, var(--ui-bg-editor) 88%, transparent) !important;
  border-color: color-mix(in srgb, var(--theme-midground) 22%, transparent) !important;
}
/* the slow change belongs to work beginning and ending alone. Left on, every passing pointer would run it at the rate of the screen */
${T}[data-guney-turn] ${SURFACE} { transition: border-color 1.2s, box-shadow 1.2s; }
${T}[data-guney-busy] ${SURFACE} {
  border-color: color-mix(in srgb, #ffc482 46%, transparent) !important;
  box-shadow: 0 0 34px rgb(255 170 90 / .11), inset 0 1px 14px rgb(255 180 105 / .10);
}
@media (prefers-reduced-motion: reduce) { ${T}[data-guney-turn] ${SURFACE} { transition: none; } }
`

const THEME = {
  name: NAME,
  label: 'Güney',
  description: 'Boğaziçi University\'s South Campus at your own hour. Lit rooms are subagents, the hall under the clock is Hermes at work, the cat gets up when you are asked something.',
  colors: {
    background: '#eef4fa', foreground: '#14233a', card: '#ffffff', cardForeground: '#14233a', muted: '#dce8f4', mutedForeground: '#465a78',
    popover: '#ffffff', popoverForeground: '#14233a', primary: '#1b5fae', primaryForeground: '#ffffff', secondary: '#dce8f4', secondaryForeground: '#14233a',
    accent: '#f7dcd5', accentForeground: '#a1301f', border: '#bfd1e4', input: '#a9c1da', ring: '#1b5fae', midground: '#b23a28', midgroundForeground: '#fff8f5',
    composerRing: '#1b5fae', destructive: '#b23a28', destructiveForeground: '#ffffff', sidebarBackground: '#e7f0f8', sidebarBorder: '#c6d6e7', userBubble: '#dbe8f5', userBubbleBorder: '#bfd1e4'
  },
  darkColors: {
    background: '#081226', foreground: '#eef2f9', card: '#0e1b33', cardForeground: '#eef2f9', muted: '#13233f', mutedForeground: '#93a6c4',
    popover: '#101f39', popoverForeground: '#eef2f9', primary: '#f6c46e', primaryForeground: '#1a1408', secondary: '#152846', secondaryForeground: '#eef2f9',
    accent: '#1c3157', accentForeground: '#ffe0a8', border: '#1d3154', input: '#283f68', ring: '#f6c46e', midground: '#f6c46e', midgroundForeground: '#1a1408',
    composerRing: '#f6c46e', destructive: '#ff8d84', destructiveForeground: '#1d0706', sidebarBackground: '#081226', sidebarBorder: '#162846', userBubble: '#152a4d', userBubbleBorder: '#27416c'
  },
  terminal: {
    foreground: '#14233a', cursor: '#b23a28', selectionBackground: '#1b5fae33', black: '#14233a', red: '#b23a28', green: '#1f7a4a', yellow: '#8a5a00', blue: '#1b5fae', magenta: '#6a449c', cyan: '#0f6f7e', white: '#5c6f89',
    brightBlack: '#465a78', brightRed: '#c9493a', brightGreen: '#2a9157', brightYellow: '#a06a0c', brightBlue: '#2a74c8', brightMagenta: '#8457b5', brightCyan: '#1b8796', brightWhite: '#14233a'
  },
  darkTerminal: {
    foreground: '#eef2f9', cursor: '#f6c46e', selectionBackground: '#f6c46e38', black: '#081226', red: '#ff8d84', green: '#8fd6a3', yellow: '#f6c46e', blue: '#8fbdf2', magenta: '#c9a9e6', cyan: '#8ed8de', white: '#c8d3e3',
    brightBlack: '#62738f', brightRed: '#ffb1a8', brightGreen: '#b3e6bd', brightYellow: '#fbd9a2', brightBlue: '#b2d2f9', brightMagenta: '#dec8f4', brightCyan: '#b3e8e9', brightWhite: '#ffffff'
  },
  customCSS: CSS
}

export default {
  id: NAME,
  name: 'Güney',
  register(ctx) {
    ctx.register({ id: NAME, area: THEMES_AREA, data: THEME })
    weather(ctx)
  }
}
