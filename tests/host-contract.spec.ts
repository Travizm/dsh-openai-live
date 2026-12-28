/**
 * The host contract — what version of DeepSeek Harness this plugin says it runs on, and the check the
 * harness itself will make.
 *
 * `@deepseek-ai/dsh` 0.4 reads a plugin manifest's `engines.dsh` (or, absent that, its
 * `@deepseek-ai/dsh*` peers) and refuses an install or a profile boot that does not match —
 * `packages/boot/app-boot/src/plugin-compatibility.ts` in `deepseek-ai/deepseek-harness`, with
 * `includePrerelease: true`. Before this existed, `dsh-openai-live` declared neither, so it passed
 * that gate by omission: the bundle manifest said nothing at all and the runtime let it through.
 *
 * These tests make the declaration, and hold it to the two things that can silently turn it into a
 * lie: moving the tested runtime past the declared range by a dependency bump, and a range that
 * quietly widens to admit a major the plugin has never run on.
 */
import { readFileSync, readdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import semver from 'semver'

const root = fileURLToPath(new URL('..', import.meta.url))
const read = (path: string) => JSON.parse(readFileSync(join(root, path), 'utf8'))

const manifests: Array<{ path: string, json: any }> = [
  { path: 'package.json', json: read('package.json') },
  ...readdirSync(join(root, 'packages'))
    .map(name => ({ path: `packages/${name}/package.json`, json: read(`packages/${name}/package.json`) })),
]

/**
 * The harness package the suite compiles against — read from the installed tree, not from the
 * manifest, so it is the version the code was actually built and run against.
 */
const requireFromAgent = createRequire(new URL('../packages/realtime-agent/package.json', import.meta.url))
const testedRuntime: string = requireFromAgent('@deepseek-ai/dsh-llm/package.json').version

describe('the DSH host contract', () => {
  it('declares engines.dsh on every package, all the same range', () => {
    const undeclared = manifests.filter(({ json }) => typeof json.engines?.dsh !== 'string').map(({ path }) => path)
    expect(undeclared).toEqual([])
    const ranges = new Set(manifests.map(({ json }) => json.engines.dsh as string))
    expect([...ranges]).toHaveLength(1)
  })

  it('admits the runtime the suite is tested on, as the harness gate checks it', () => {
    const range = manifests[0]!.json.engines?.dsh as string
    expect(semver.satisfies(testedRuntime, range, { includePrerelease: true })).toBe(true)
  })

  it('does not admit a line the plugin has never run on', () => {
    const range = manifests[0]!.json.engines?.dsh as string
    // 0.5.0-alpha.1 is the next line the harness will publish; 0.3.0-rc.5 is the line this release
    // leaves behind. Moving the range has to be a deliberate edit to the contract together with a
    // tested dependency bump — never a side effect.
    expect(semver.satisfies('0.5.0-alpha.1', range, { includePrerelease: true })).toBe(false)
    expect(semver.satisfies('0.5.0', range, { includePrerelease: true })).toBe(false)
    expect(semver.satisfies('0.3.0-rc.5', range, { includePrerelease: true })).toBe(false)
  })

  it('every @deepseek-ai/dsh* peer dependency admits the tested runtime', () => {
    const offenders: string[] = []
    for (const { path, json } of manifests) {
      for (const [name, range] of Object.entries<string>(json.peerDependencies ?? {})) {
        if (name !== '@deepseek-ai/dsh' && !name.startsWith('@deepseek-ai/dsh-')) continue
        if (!semver.satisfies(testedRuntime, range, { includePrerelease: true })) offenders.push(`${path}: ${name}@${range}`)
      }
    }
    expect(offenders).toEqual([])
  })
})
