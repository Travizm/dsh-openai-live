#!/usr/bin/env node
/**
 * Host compatibility matrix — the suite against other versions of the DeepSeek Harness packages.
 *
 * The repo pins one `@deepseek-ai/dsh*` version in its devDependencies; that is the runtime the
 * day's gate proves, and it says nothing about the one the harness publishes next. The difference
 * was last found after an app upgrade, by hand. This script makes the measurement repeatable:
 * for each version it makes a throwaway copy of the repo, points every `@deepseek-ai/dsh*`
 * dependency at that version, installs, runs `pnpm gate`, and reports one line per version.
 *
 * Usage:
 *   node scripts/host-compat.mjs                      # the pinned version only
 *   node scripts/host-compat.mjs 0.3.0-rc.5           # one explicit version
 *   node scripts/host-compat.mjs 0.3.0-rc.5 0.4.0-alpha.2
 *   node scripts/host-compat.mjs --keep ...           # leave the copies behind to read
 *
 * Exits 1 if any version fails. The happy path of the network is the npm registry and the lockfile.
 */
import { execFileSync, spawnSync } from 'node:child_process'
import { copyFile, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const args = process.argv.slice(2)
const keep = args.includes('--keep')
const requested = args.filter(arg => !arg.startsWith('--'))

/** Any @deepseek-ai/dsh or @deepseek-ai/dsh-* package name. */
const HOST_PACKAGE = /^@deepseek-ai\/dsh(-|$)/

/** The version the repo's own devDependencies pin — the runtime the day's gate is proving. */
async function pinned() {
  const manifest = JSON.parse(await readFile(join(root, 'packages/realtime-agent/package.json'), 'utf8'))
  return manifest.devDependencies['@deepseek-ai/dsh-llm']
}

/**
 * Copy the workspace by its tracked-file view (`git ls-files`), not by filtering directories:
 * excluding a `lib/` by name would drop `dsh-realtime-panel/lib`, which is tracked and has no build
 * script, while `lib/`, `node_modules/`, `coverage/` and `*.tsbuildinfo` of the rest are ignored by
 * the repo's own .gitignore and are rebuilt in the copy. Untracked, non-ignored files — an edit in
 * progress — are included, so a check run before a commit tests what is on disk.
 */
async function copyWorkspace(destination) {
  const files = execFileSync('git', ['-C', root, 'ls-files', '-z', '--cached', '--others', '--exclude-standard'], { encoding: 'utf8' })
    .split('\0').filter(Boolean)
  for (const file of files) {
    const target = join(destination, file)
    await mkdir(dirname(target), { recursive: true })
    await copyFile(join(root, file), target)
  }
}

/** Point every @deepseek-ai/dsh* dependency in the copy's manifests at `version`. */
async function retarget(workspace, version) {
  const files = [
    join(workspace, 'package.json'),
    ...(await readdir(join(workspace, 'packages'), { withFileTypes: true }))
      .filter(entry => entry.isDirectory())
      .map(entry => join(workspace, 'packages', entry.name, 'package.json')),
  ]
  for (const file of files) {
    const manifest = JSON.parse(await readFile(file, 'utf8'))
    let changed = false
    for (const field of ['dependencies', 'devDependencies']) {
      for (const name of Object.keys(manifest[field] ?? {})) {
        if (!HOST_PACKAGE.test(name)) continue
        manifest[field][name] = version
        changed = true
      }
    }
    for (const name of Object.keys(manifest.peerDependencies ?? {})) {
      if (!HOST_PACKAGE.test(name)) continue
      manifest.peerDependencies[name] = `^${version}`
      changed = true
    }
    if (changed) await writeFile(file, `${JSON.stringify(manifest, null, 2)}\n`)
  }
}

function run(command, commandArgs, cwd) {
  const result = spawnSync(command, commandArgs, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  return { ok: result.status === 0, status: result.status, output: `${result.stdout ?? ''}${result.stderr ?? ''}` }
}

function tail(text, lines = 25) {
  return text.trimEnd().split('\n').slice(-lines).join('\n')
}

async function runOne(version) {
  const started = Date.now()
  const scratch = await mkdtemp(join(tmpdir(), 'dsh-host-compat-'))
  const workspace = join(scratch, 'repo')
  try {
    await copyWorkspace(workspace)
    await retarget(workspace, version)
    // `pnpm leakscan` (inside `pnpm gate`) reads `git ls-files`, so the copy needs an index. This is a
    // stand-in for the tracked-file view, not a clone: everything present is staged as-is.
    run('git', ['init', '-q'], workspace)
    run('git', ['add', '-A'], workspace)

    const install = run('pnpm', ['install', '--no-frozen-lockfile'], workspace)
    if (!install.ok) return { version, ok: false, seconds: (Date.now() - started) / 1000, detail: `install: ${tail(install.output, 15)}` }

    const gate = run('pnpm', ['gate'], workspace)
    return {
      version,
      ok: gate.ok,
      seconds: (Date.now() - started) / 1000,
      detail: gate.ok ? '' : tail(gate.output),
    }
  } catch (error) {
    return { version, ok: false, seconds: (Date.now() - started) / 1000, detail: String(error?.stack ?? error) }
  } finally {
    if (!keep) await rm(scratch, { recursive: true, force: true })
  }
}

const versions = [...new Set(requested.length > 0 ? requested : [await pinned()])]
if (versions.length === 0) {
  console.error('host-compat: no versions to test (could not read the pinned @deepseek-ai/dsh-llm version)')
  process.exit(1)
}

const results = []
for (const version of versions) {
  console.error(`host-compat: testing @deepseek-ai/dsh* ${version} …`)
  const result = await runOne(version)
  results.push(result)
  console.error(`host-compat: ${version} ${result.ok ? 'ok' : 'FAIL'} (${result.seconds.toFixed(0)}s)`)
  if (!result.ok && result.detail !== '') console.error(result.detail)
}

console.log('host compat:')
for (const result of results) console.log(`  ${result.version.padEnd(16)} ${result.ok ? 'ok  ' : 'FAIL'}  ${result.seconds.toFixed(0)}s`)
process.exit(results.every(result => result.ok) ? 0 : 1)
