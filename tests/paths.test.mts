// The config folder must never be built from a missing variable. Windows sets USERPROFILE and not HOME.
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { configDir, pluginConfigDir } from '../hooks/lib/io.ts'

const ROOT = '/srv/u/.claude/plugins/cache/pilot-mode'
const engine = (env: Record<string, string>, root = ROOT) => ({ env: { get: async (name: string) => env[name] }, plugin: { root } }) as any

test('Windows with no HOME takes USERPROFILE', async () => {
  assert.equal(await configDir(engine({ OS: 'Windows_NT', USERPROFILE: 'D:/people/sam' })), 'D:/people/sam/.claude')
})

test('Windows prefers USERPROFILE, other systems prefer HOME', async () => {
  const both = { HOME: '/home/u', USERPROFILE: 'D:/people/sam' }
  assert.equal(await configDir(engine({ ...both, OS: 'Windows_NT' })), 'D:/people/sam/.claude')
  assert.equal(await configDir(engine(both)), '/home/u/.claude')
})

test('CLAUDE_CONFIG_DIR wins, and an empty one means the default', async () => {
  assert.equal(await configDir(engine({ CLAUDE_CONFIG_DIR: '/cfg', HOME: '/home/u' })), '/cfg')
  assert.equal(await configDir(engine({ CLAUDE_CONFIG_DIR: '', HOME: '/home/u' })), '/home/u/.claude')
})

test('no home variable at all: the plugin location, never "undefined" or a relative path', async () => {
  assert.equal(await configDir(engine({})), '/srv/u/.claude')
  assert.equal(await configDir(engine({}, 'D:\\people\\sam\\.claude\\mods\\pilot-mode')), 'D:/people/sam/.claude')
})

test('a refused environment read reaches the caller, and the fallback is the plugin location', async () => {
  const refused = { env: { get: async () => { throw new Error('refused') } }, plugin: { root: ROOT } } as any
  await assert.rejects(configDir(refused), /refused/)
  assert.equal(pluginConfigDir(refused), '/srv/u/.claude')
})

test('only configDir builds paths from HOME', () => {
  const hooks = fileURLToPath(new URL('../hooks/', import.meta.url))
  const readers = readdirSync(hooks, { recursive: true, encoding: 'utf8' })
    .filter((f) => /\.tsx?$/.test(f) && readFileSync(join(hooks, f), 'utf8').includes("env.get('HOME')"))
    .map((f) => f.replace(/\\/g, '/'))
    .sort()
  // register-ui reads HOME only to shorten a path it shows.
  assert.deepEqual(readers, ['lib/io.ts', 'ui/register-ui.tsx'])
})
