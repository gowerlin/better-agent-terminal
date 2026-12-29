#!/usr/bin/env node

import { existsSync, readFileSync } from 'fs'
import path from 'path'
import { parseArgs } from 'util'
import { createRequire } from 'module'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const require = createRequire(import.meta.url)

function resolveVersion() {
  const pkgPath = path.join(__dirname, '..', 'package.json')
  if (existsSync(pkgPath)) {
    const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'))
    return pkg.version || '0.0.0'
  }

  const entry = loadServerEntry(false)
  return entry?.getHeadlessBundleVersion?.() || '0.0.0'
}

function printHelp() {
  console.log(`Usage: bat-server [options]

Options:
  --data-dir <path>
  --port <num>
  --bind-interface <localhost|tailscale|all|ip:...>
  --token <token>
  --version
  --help`)
}

function loadServerEntry(required = true) {
  const candidates = [
    process.env.BAT_SERVER_ENTRY,
    path.join(__dirname, '..', 'electron', 'remote', 'server-entry.js'),
    path.join(__dirname, '..', 'dist-server', 'staging', 'electron', 'remote', 'server-entry.js'),
  ].filter(Boolean)

  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return require(candidate)
    }
  }

  if (required) {
    throw new Error(
      'Unable to locate bundled server-entry.js. Run build:server-bundle or set BAT_SERVER_ENTRY.'
    )
  }

  return null
}

function resolveDataDir(dataDirFlag, resolveDefaultDataDir) {
  if (dataDirFlag) return path.resolve(dataDirFlag)
  if (process.env.BAT_SERVER_DATA_DIR) {
    return path.resolve(process.env.BAT_SERVER_DATA_DIR)
  }
  return resolveDefaultDataDir()
}

function resolvePort(portFlag) {
  const raw = portFlag ?? process.env.BAT_SERVER_PORT ?? '54321'
  const port = Number.parseInt(raw, 10)
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error(`Invalid --port value: ${raw}`)
  }
  return port
}

function formatError(error) {
  return error instanceof Error ? (error.stack || error.message) : String(error)
}

async function main() {
  const { values } = parseArgs({
    options: {
      'data-dir': { type: 'string' },
      port: { type: 'string' },
      'bind-interface': { type: 'string' },
      token: { type: 'string' },
      version: { type: 'boolean' },
      help: { type: 'boolean' },
    },
    allowPositionals: false,
  })

  if (values.version) {
    console.log(resolveVersion())
    return
  }

  if (values.help) {
    printHelp()
    return
  }

  const serverEntry = loadServerEntry(true)
  // BUG-206 / T0807: Linux — this process holds every tab's pty master (direct PTYs, node-pty sets
  // no FD_CLOEXEC); every child_process child (claude CLI, git, …) keeps only its stdio fds from
  // here on. Never throws; not Linux → nothing installed. `?.` keeps an older server-entry working.
  serverEntry.installChildProcessFdGuard?.({ log: (line) => console.log(line) })
  const dataDir = resolveDataDir(values['data-dir'], serverEntry.resolveDefaultDataDir)
  const port = resolvePort(values.port)
  const bindInterface = values['bind-interface']
  let server = null
  let stopping = false

  const stop = async () => {
    if (!server || stopping) return
    stopping = true
    try {
      await server.stop()
    } finally {
      process.exit(0)
    }
  }

  process.on('SIGINT', () => void stop())
  process.on('SIGTERM', () => void stop())

  // T0447 (T0445 #3, defence in depth): one bad frame must not take every PTY / agent of the
  // headless server down with it.
  // - unhandledRejection: logged, the server keeps running. A rejection is a failed async
  //   operation, not corrupted process state; RemoteServer already contains every frame.
  // - uncaughtException: logged, then best-effort stop and exit(1). After an uncaught
  //   exception the process state is undefined (Node's documented contract), so it is not
  //   swallowed; the supervisor (systemd unit / launcher) restarts the server.
  process.on('unhandledRejection', (reason) => {
    console.error(`[bat-server] unhandledRejection (server keeps running): ${formatError(reason)}`)
  })
  process.on('uncaughtException', (error) => {
    console.error(`[bat-server] uncaughtException (stopping, exit 1): ${formatError(error)}`)
    if (stopping) return
    stopping = true
    setTimeout(() => process.exit(1), 5000).unref()
    Promise.resolve(server?.stop())
      .catch((stopError) => {
        console.error(`[bat-server] stop after uncaughtException failed: ${formatError(stopError)}`)
      })
      .finally(() => process.exit(1))
  })

  // PLAN-057 / T0755: take the login shell's PATH before anything reads process.env.PATH
  // (`<dataDir>/settings.json` `headlessLoginShellPath`, on unless false). Never throws; a failure
  // leaves PATH unchanged. `?.` keeps an older server-entry without the export working.
  await serverEntry.applyHeadlessLoginShellPath?.({ dataDir, logger: console })

  server = await serverEntry.createHeadlessServer({
    dataDir,
    port,
    bindInterface,
    token: values.token,
    logger: console,
  })

  const started = await server.start()
  // T1192: the version goes at the END of the line, so readers of `listening on <addr>:<port>`
  // (e2e greps / regexes) see the same prefix as before.
  console.log(
    `[bat-server] listening on ${started.bindAddress}:${started.port} ` +
      `(fingerprint: ${started.fingerprint.slice(0, 16)}...) version=${startupVersion()}`
  )
}

// T1192: same value as `--version` (resolveVersion()); a version that cannot be read never
// stops a server that is already listening — it falls back to resolveVersion()'s own '0.0.0'.
function startupVersion() {
  try {
    return resolveVersion()
  } catch {
    return '0.0.0'
  }
}

main().catch((error) => {
  console.error(`[bat-server] ${error instanceof Error ? error.message : String(error)}`)
  process.exit(1)
})
