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
 * A host release does not ship alone: `@deepseek-ai/dsh@<version>` also declares the libraries the
 * app runs it with — cordis, schemastery, the cordis plugins. The workspace pins those in its own
 * devDependencies, so a copy that moved only the `dsh*` pins resolved two copies of each: the
 * workspace's pin and the host's. 0.4.0-rc.1 was reported as TS2883 on the inferred type of a
 * Config, in a library the workspace never chose, with the split Context/Events augmentation
 * behind it. What a consumer install resolves is what the host declares, so that is what the copy
 * declares too; and a peer range that does not admit the version the host ships is named as a
 * failure before the gate runs.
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
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const args = process.argv.slice(2)
const keep = args.includes('--keep')
const requested = args.filter(arg => !arg.startsWith('--'))

/** Any @deepseek-ai/dsh or @deepseek-ai/dsh-* package name. */
const HOST_PACKAGE = /^@deepseek-ai\/dsh(-|$)/

/** A library the host ships beside the dsh packages — cordis, schemastery, the cordis plugins. */
const HOST_LIBRARY = /^@deepseek-ai\/(?!dsh(-|$))/

/**
 * The libraries `@deepseek-ai/dsh@<version>` ships, and the range it declares for each.
 *
 * `@deepseek-ai/dsh` is the aggregate the app installs, so its dependencies are what a consumer
 * install resolves for these — not a second opinion, and not the workspace's own pin.
 */
function hostLibraries(version) {
  const manifest = JSON.parse(
    execFileSync('npm', ['view', `@deepseek-ai/dsh@${version}`, 'dependencies', '--json'], { encoding: 'utf8' }),
  )
  return Object.fromEntries(Object.entries(manifest).filter(([name]) => HOST_LIBRARY.test(name)))
}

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

/** The manifests that make up the workspace: the bundle's and every package's. */
async function workspaceManifests(workspace) {
  return [
    join(workspace, 'package.json'),
    ...(await readdir(join(workspace, 'packages'), { withFileTypes: true }))
      .filter(entry => entry.isDirectory())
      .map(entry => join(workspace, 'packages', entry.name, 'package.json')),
  ]
}

/**
 * Point every @deepseek-ai/dsh* dependency in the copy's manifests at `version`, and every host
 * library the copy declares at the range the host declares for it. Peer ranges are left alone: they
 * are the published contract, and the thing this run is testing.
 */
async function retarget(workspace, version, libraries) {
  for (const file of await workspaceManifests(workspace)) {
    const manifest = JSON.parse(await readFile(file, 'utf8'))
    let changed = false
    for (const field of ['dependencies', 'devDependencies']) {
      for (const name of Object.keys(manifest[field] ?? {})) {
        if (HOST_PACKAGE.test(name)) manifest[field][name] = version
        else if (Object.hasOwn(libraries, name)) manifest[field][name] = libraries[name]
        else continue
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

/**
 * Hold every host library to the range the host declares, in the copy's `pnpm-workspace.yaml`.
 *
 * Moving the devDependencies moves what the workspace asks for; it does not move what the lockfile
 * has already resolved, and it does not touch the peer dependency each package declares, which pnpm
 * materialises as a copy of its own. Either keeps the workspace's older library beside the host's,
 * and two copies of schemastery or of cordis is what the last two host releases broke on. An
 * override is the one statement pnpm applies to every requester, and it leaves the manifests' peer
 * ranges where the check below reads them.
 */
async function alignHostLibraries(workspace, libraries) {
  const path = join(workspace, 'pnpm-workspace.yaml')
  const text = await readFile(path, 'utf8')
  const entries = Object.entries(libraries).map(([name, range]) => `  ${JSON.stringify(name)}: ${JSON.stringify(range)}`)
  const aligned = /^overrides:[ \t]*$/m.test(text)
    ? text.replace(/^overrides:[ \t]*$/m, match => [match, ...entries].join('\n'))
    : `${text.trimEnd()}\n\noverrides:\n${entries.join('\n')}\n`
  await writeFile(path, aligned)
}

/**
 * Peer ranges on a host library that do not admit the version the copy installed.
 *
 * The override is what a consumer's node_modules holds; the peer range is what the published
 * manifest promises about it. Without this check the override would hold those two apart in
 * silence, and the run would report the host's library as compatible with a package that never
 * declared it.
 */
async function unmetPeerRanges(workspace, libraries) {
  const unmet = []
  for (const file of await workspaceManifests(workspace)) {
    const manifest = JSON.parse(await readFile(file, 'utf8'))
    const from = createRequire(file)
    for (const [name, range] of Object.entries(manifest.peerDependencies ?? {})) {
      if (!Object.hasOwn(libraries, name)) continue
      let version
      try {
        version = from(`${name}/package.json`).version
      } catch {
        unmet.push(`${manifest.name}: ${name}@${range} is not installed`)
        continue
      }
      if (!from('semver').satisfies(version, range, { includePrerelease: true }))
        unmet.push(`${manifest.name}: ${name}@${range} does not admit ${version}`)
    }
  }
  return unmet
}

function run(command, commandArgs, cwd) {
  const result = spawnSync(command, commandArgs, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  return { ok: result.status === 0, status: result.status, output: `${result.stdout ?? ''}${result.stderr ?? ''}` }
}

function tail(text, lines = 25) {
  return text.trimEnd().split('\n').slice(-lines).join('\n')
}

/**
 * Host libraries that resolved to more than one version in the copy, as `name v1, v2` per library.
 *
 * With the libraries retargeted to what the host declares, a split means the workspace's own peer
 * range excluded the version the host ships: a consumer install gets the same split, and the
 * compiler reports it as an error in whichever file happened to import the other copy. Naming the
 * split puts the cause where the reader is already looking.
 */
async function duplicateLibraries(workspace, libraries) {
  let entries
  try {
    entries = await readdir(join(workspace, 'node_modules', '.pnpm'))
  } catch {
    return [] // pnpm never got as far as a virtual store; the gate's own output says why
  }
  const versions = new Map()
  for (const entry of entries) {
    // The virtual store names a package `@scope+name@version`, with any peer suffix after `_`.
    const at = entry.split('_')[0].lastIndexOf('@')
    if (at <= 0) continue
    const name = entry.slice(0, at).replace('+', '/')
    if (!Object.hasOwn(libraries, name)) continue
    if (!versions.has(name)) versions.set(name, new Set())
    versions.get(name).add(entry.split('_')[0].slice(at + 1))
  }
  return [...versions]
    .filter(([, found]) => found.size > 1)
    .map(([name, found]) => `${name} ${[...found].sort().join(', ')}`)
}

async function runOne(version) {
  const started = Date.now()
  const scratch = await mkdtemp(join(tmpdir(), 'dsh-host-compat-'))
  const workspace = join(scratch, 'repo')
  try {
    await copyWorkspace(workspace)
    const libraries = hostLibraries(version)
    await retarget(workspace, version, libraries)
    await alignHostLibraries(workspace, libraries)
    // `pnpm leakscan` (inside `pnpm gate`) reads `git ls-files`, so the copy needs an index. This is a
    // stand-in for the tracked-file view, not a clone: everything present is staged as-is.
    run('git', ['init', '-q'], workspace)
    run('git', ['add', '-A'], workspace)

    const install = run('pnpm', ['install', '--no-frozen-lockfile'], workspace)
    if (!install.ok) return { version, ok: false, seconds: (Date.now() - started) / 1000, detail: `install: ${tail(install.output, 15)}` }

    const unmet = await unmetPeerRanges(workspace, libraries)
    if (unmet.length > 0) {
      return {
        version,
        ok: false,
        seconds: (Date.now() - started) / 1000,
        detail: `a peer range does not admit the host's library:\n${unmet.join('\n')}`,
      }
    }

    const gate = run('pnpm', ['gate'], workspace)
    const duplicates = gate.ok ? [] : await duplicateLibraries(workspace, libraries)
    return {
      version,
      ok: gate.ok,
      seconds: (Date.now() - started) / 1000,
      detail: gate.ok ? '' : [
        duplicates.length === 0 ? '' : `host libraries resolved to more than one version: ${duplicates.join('; ')}`,
        tail(gate.output),
      ].filter(Boolean).join('\n'),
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
