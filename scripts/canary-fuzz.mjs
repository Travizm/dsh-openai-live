#!/usr/bin/env node
/**
 * Scenario harness for the protocol canary.
 *
 * Why this exists: a canary that has only ever passed has measured one shape of wiring, not the
 * diagnosis it exists to make. The live run of 26 Dec made that concrete — the canary reported the
 * provider had "refused the session" when the provider's own message said the session would continue,
 * and the note said nothing a reader could act on. This drives `scripts/protocol-canary.mjs` against a
 * fake wire (a local HTTP `/models` and a `ws` server standing in for the provider) once per scenario
 * and asserts the exit code **and** the note, so every branch is watched failing before it is trusted
 * passing.
 *
 * The fake wire is local only: nothing leaves the machine, no key is used, no credit is spent.
 *
 * Usage: node scripts/canary-fuzz.mjs
 * Exit:  0 = every scenario behaved as specified · 1 = one did not
 */
import { spawn } from 'node:child_process'
import http from 'node:http'
import { fileURLToPath } from 'node:url'
import { WebSocketServer } from 'ws'

const CANARY = fileURLToPath(new URL('./protocol-canary.mjs', import.meta.url))
const MODEL = 'gpt-live-1.1'
const FAKE_KEY = 'fuzz-key-not-a-credential'
const TIMEOUT_MS = 1500

/** What the canary itself sends: mirrors the literal list in the script under test. */
const ALL_CLIENT_EVENTS = [
  'session.start',
  'session.input_audio.append',
  'session.input_audio.mute',
  'session.input_audio.unmute',
  'session.instructions.append',
  'session.thinking.append',
  'session.commentary.append',
  'session.close',
]

const enumeration = (events) =>
  'Unknown client event received. Supported client events are: '
  + events.map((event) => `'${event}'`).join(', ') + '.'

const sessionStarted = (overrides = {}) => ({
  type: 'session.started',
  session: {
    model: MODEL,
    audio: { output: { voice: 'marin' } },
    delegation: { type: 'client' },
    ...overrides,
  },
})

const serveModels = (body, status = 200) => new Promise((resolve) => {
  const server = http.createServer((request, response) => {
    response.writeHead(status, { 'content-type': 'application/json' })
    response.end(typeof body === 'string' ? body : JSON.stringify(body))
  })
  server.listen(0, '127.0.0.1', () => resolve(server))
})

const serveWire = (onConnection) => new Promise((resolve) => {
  const server = new WebSocketServer({ host: '127.0.0.1', port: 0 }, () => resolve(server))
  server.on('connection', (socket, request) => {
    // The real provider closes the socket after session.close. Keep the fake wire alike, or the
    // canary's process lingers on the open socket and the scenario reads as a kill, not an exit.
    socket.on('message', (raw) => {
      try {
        if (JSON.parse(raw.toString()).type === 'session.close') socket.close()
      } catch {
        // not JSON — the canary ignores those too
      }
    })
    onConnection(socket, request)
  })
})

const runCanary = (env) => new Promise((resolve) => {
  const child = spawn(process.execPath, [CANARY], { env: { ...process.env, ...env } })
  let output = ''
  child.stdout.on('data', (chunk) => { output += chunk })
  child.stderr.on('data', (chunk) => { output += chunk })
  child.on('close', (code) => resolve({ code, output }))
  setTimeout(() => child.kill('SIGKILL'), 8000)
})

let total = 0
let failed = 0

/**
 * Run one scenario and report. `wantCode` is the exit the canary must produce; `wantIncludes` /
 * `wantExcludes` are substrings of its output that must / must not appear.
 */
async function scenario(name, {
  models = { data: [{ id: MODEL }] },
  modelsStatus = 200,
  onConnection = null,
  env = {},
  wantCode,
  wantIncludes = [],
  wantExcludes = [],
}) {
  const modelServer = await serveModels(models, modelsStatus)
  const wireServer = onConnection === null ? null : await serveWire(onConnection)
  const { code, output } = await runCanary({
    OPENAI_LIVE_API_KEY: FAKE_KEY,
    OPENAI_LIVE_MODEL: MODEL,
    OPENAI_LIVE_MODELS_URL: `http://127.0.0.1:${modelServer.address().port}/models`,
    OPENAI_LIVE_ENDPOINT: wireServer === null
      ? 'ws://127.0.0.1:1'
      : `ws://127.0.0.1:${wireServer.address().port}`,
    CANARY_TIMEOUT_MS: String(TIMEOUT_MS),
    ...env,
  })

  if (wireServer !== null) {
    for (const client of wireServer.clients) client.terminate()
    await new Promise((resolve) => wireServer.close(resolve))
  }
  await new Promise((resolve) => modelServer.close(resolve))

  const missing = wantIncludes.filter((needle) => !output.includes(needle))
  const forbidden = wantExcludes.filter((needle) => output.includes(needle))
  const ok = code === wantCode && missing.length === 0 && forbidden.length === 0
  total += 1
  if (!ok) failed += 1

  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  (exit ${code}, want ${wantCode})`)
  if (!ok) {
    for (const needle of missing) console.log(`      missing: ${JSON.stringify(needle)}`)
    for (const needle of forbidden) console.log(`      present, should not be: ${JSON.stringify(needle)}`)
    console.log(output.split('\n').map((line) => `      ${line}`).join('\n'))
  }
}

/** A wire that answers the handshake, then enumerates a vocabulary when the invalid frame arrives. */
const healthy = (events = ALL_CLIENT_EVENTS, extra = {}) => (socket) => {
  socket.on('message', (raw) => {
    const message = JSON.parse(raw.toString())
    if (message.type === 'session.start') socket.send(JSON.stringify(sessionStarted(extra)))
    if (message.type === 'session.input_audio.commit') {
      socket.send(JSON.stringify({
        type: 'error',
        error: { code: 'unknown_event', message: enumeration(events) },
      }))
    }
  })
}

// ── Passes ──────────────────────────────────────────────────────────────────────────────────────
await scenario('healthy wire', {
  wantCode: 0,
  wantIncludes: ['PASS protocol canary', `model=${MODEL}`, 'clientEvents=8'],
  onConnection: healthy(),
})

await scenario('malformed frames are survivable', {
  wantCode: 0,
  wantIncludes: ['PASS protocol canary'],
  onConnection: (socket) => {
    socket.on('message', (raw) => {
      const message = JSON.parse(raw.toString())
      if (message.type === 'session.start') {
        socket.send('not json at all')
        socket.send(Buffer.from([0xff, 0x00, 0xfe, 0x01]))
        socket.send(JSON.stringify(sessionStarted()))
      }
      if (message.type === 'session.input_audio.commit') {
        socket.send(JSON.stringify({ type: 'error', error: { message: enumeration(ALL_CLIENT_EVENTS) } }))
      }
    })
  },
})

await scenario('no key skips cleanly', {
  env: { OPENAI_LIVE_API_KEY: '' },
  wantCode: 0,
  wantIncludes: ['SKIP protocol canary'],
})

// ── Drift, each named ───────────────────────────────────────────────────────────────────────────
await scenario('the vocabulary loses an event we send', {
  wantCode: 1,
  wantIncludes: ['DRIFT DETECTED', 'no longer lists the client event "session.commentary.append"'],
  onConnection: healthy(ALL_CLIENT_EVENTS.filter((event) => event !== 'session.commentary.append')),
})

await scenario('the event we rely on being absent now exists', {
  wantCode: 1,
  wantIncludes: ['DRIFT DETECTED', 'now supports "session.input_audio.commit"'],
  onConnection: healthy([...ALL_CLIENT_EVENTS, 'session.input_audio.commit']),
})

await scenario('the model carries a shutdown_date', {
  models: { data: [{ id: MODEL, shutdown_date: '2027-06-01' }] },
  wantCode: 1,
  wantIncludes: ['DRIFT DETECTED', 'shutdown_date 2027-06-01'],
  onConnection: healthy(),
})

await scenario('the model is absent from the list', {
  models: { data: [{ id: 'gpt-live-1.2' }] },
  wantCode: 1,
  wantIncludes: ['DRIFT DETECTED', `model "${MODEL}" is not in the account's model list`],
  onConnection: healthy(),
})

await scenario('the models endpoint refuses', {
  modelsStatus: 403,
  models: { error: { message: 'missing scope' } },
  wantCode: 1,
  wantIncludes: ['DRIFT DETECTED', 'models endpoint returned 403'],
  onConnection: healthy(),
})

await scenario('an error before session.started is quoted, not called a refusal', {
  wantCode: 1,
  wantIncludes: [
    'DRIFT DETECTED',
    'returned an error before session.started:',
    'api.responses.write',
    '(code missing_scope)',
  ],
  wantExcludes: ['accepted an invalid frame'],
  onConnection: (socket) => {
    socket.on('message', (raw) => {
      const message = JSON.parse(raw.toString())
      if (message.type === 'session.start') {
        socket.send(JSON.stringify({
          type: 'error',
          error: {
            code: 'missing_scope',
            message: 'History compaction is disabled for this session because the API key is missing api.responses.write.',
          },
        }))
      }
    })
  },
})

await scenario('an error before session.started with no message', {
  wantCode: 1,
  wantIncludes: ['DRIFT DETECTED', 'returned an error before session.started: (no message)'],
  onConnection: (socket) => {
    socket.on('message', (raw) => {
      const message = JSON.parse(raw.toString())
      if (message.type === 'session.start') socket.send(JSON.stringify({ type: 'error', error: {} }))
    })
  },
})

await scenario('quoted prose is not read as a client vocabulary', {
  wantCode: 1,
  wantIncludes: ['DRIFT DETECTED', 'returned an error before session.started:', 'client vocabulary reported: (none)'],
  onConnection: (socket) => {
    socket.on('message', (raw) => {
      const message = JSON.parse(raw.toString())
      if (message.type === 'session.start') {
        socket.send(JSON.stringify({
          type: 'error',
          error: { code: 'invalid_request', message: "The 'model' field is not right." },
        }))
      }
    })
  },
})

await scenario('the provider accepted a different model, voice and delegation', {
  wantCode: 1,
  wantIncludes: [
    'DRIFT DETECTED',
    'the provider accepted model "gpt-live-1"',
    'the provider accepted voice "coral"',
    'the provider accepted delegation',
  ],
  onConnection: healthy(ALL_CLIENT_EVENTS, {
    model: 'gpt-live-1',
    audio: { output: { voice: 'coral' } },
    delegation: { type: 'server' },
  }),
})

await scenario('an invalid frame accepted without an enumeration', {
  wantCode: 1,
  wantIncludes: ['DRIFT DETECTED', 'accepted an invalid frame without enumerating'],
  onConnection: (socket) => {
    socket.on('message', (raw) => {
      const message = JSON.parse(raw.toString())
      if (message.type === 'session.start') socket.send(JSON.stringify(sessionStarted()))
      if (message.type === 'session.input_audio.commit') socket.send(JSON.stringify({ type: 'session.closed' }))
    })
  },
})

// ── Fails closed ────────────────────────────────────────────────────────────────────────────────
await scenario('the endpoint is unreachable', {
  onConnection: null,
  wantCode: 1,
  wantIncludes: ['DRIFT DETECTED', 'could not complete a handshake'],
})

await scenario('a silent server times out', {
  env: { CANARY_TIMEOUT_MS: '600' },
  wantCode: 1,
  wantIncludes: ['DRIFT DETECTED', 'no usable response within 600ms'],
  onConnection: () => {},
})

console.log(`\n${total - failed}/${total} scenarios behaved as specified`)
process.exit(failed === 0 ? 0 : 1)
