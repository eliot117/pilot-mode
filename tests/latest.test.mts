import { afterEach, test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { AGENT_FAMILY, LATEST, candidates, drop, found, modelWord, newest, newestSpawn, setLatest, since55 } from '../hooks/lib/latest.ts'
import { DEFAULT_LADDER } from '../hooks/lib/authority.ts'
import { takesEffort } from '../hooks/lib/effort.ts'
import { effortSharesCache } from '../hooks/lib/mode.ts'

afterEach(() => setLatest())
const FOUND = { sonnet: 'claude-sonnet-5-6', opus: 'claude-opus-5-6' }

test('a stored find raises the table and the ladder; an older or foreign id does not', () => {
  setLatest({ ...FOUND, haiku: 'claude-haiku-4-5' })
  assert.equal(DEFAULT_LADDER.models.opus, 'claude-opus-5-6')
  assert.equal(LATEST.haiku, 'claude-haiku-5-5')
  setLatest({ opus: 'claude-sonnet-9-9' })
  assert.equal(LATEST.opus, 'claude-opus-5-5')
})

test('a held family keeps its id and is never checked', () => {
  setLatest(FOUND, { opus: 'claude-opus-5-5' })
  assert.equal(LATEST.opus, 'claude-opus-5-5')
  assert.deepEqual(candidates('opus'), [])
  assert.equal(newest('opus'), 'claude-opus-5-5')
  assert.deepEqual(candidates('sonnet'), ['claude-sonnet-6', 'claude-sonnet-5-8', 'claude-sonnet-5-7'])
})

test('a found id is asked again and can be dropped; a baseline or held id is not', () => {
  setLatest(FOUND, { sonnet: 'claude-sonnet-5-6', haiku: 'claude-haiku-4-5-20251001' })
  assert.equal(LATEST.haiku, 'claude-haiku-4-5-20251001')
  assert.deepEqual([found('opus'), found('sonnet'), found('haiku')], ['claude-opus-5-6', null, null])
  drop('opus'); drop('sonnet')
  assert.deepEqual([LATEST.opus, LATEST.sonnet, found('opus')], ['claude-opus-5-5', 'claude-sonnet-5-6', null])
})

test('newest raises aliases and older ids, keeps the suffix, and leaves names alone while nothing newer is known', () => {
  assert.equal(newest('opus'), 'opus')
  setLatest(FOUND)
  assert.equal(newest('opus[1m]'), 'claude-opus-5-6[1m]')
  assert.equal(newest('claude-sonnet-5-5'), 'claude-sonnet-5-6')
  assert.equal(newest('claude-sonnet-5-7'), 'claude-sonnet-5-7')
  assert.equal(newest('fable'), 'fable')
  assert.equal(newest('haiku'), 'haiku')
})

test('a spawn by alias or by agent file gets the exact id; a full id, a fork and an inherited model stay', () => {
  setLatest(FOUND)
  assert.equal(newestSpawn({ subagentType: 'general-purpose', model: 'sonnet' }).model, 'claude-sonnet-5-6')
  assert.equal(newestSpawn({ subagentType: 'pilot-mode:architect' } as { model?: string; subagentType: string }).model, 'claude-opus-5-6')
  for (const e of [{ subagentType: 'general-purpose', model: 'claude-opus-5-5' }, { subagentType: 'fork' }, { subagentType: 'general-purpose' }]) assert.equal(newestSpawn(e), e)
})

test('AGENT_FAMILY names what each agent file names', () => {
  for (const [type, family] of Object.entries(AGENT_FAMILY)) {
    const file = fs.readFileSync(new URL(`../agents/${type.split(':')[1]}.md`, import.meta.url), 'utf8')
    assert.equal(/^model:\s*(\S+)/m.exec(file)?.[1], family, type)
  }
})

test('5.6 and later take an effort and keep the cache, as 5.5 does; older models do not', () => {
  for (const m of ['claude-haiku-5-5', 'claude-opus-5-6[1m]', 'claude-sonnet-6']) { assert.ok(since55(m) && takesEffort(m) && effortSharesCache({}, m), m) }
  for (const m of ['claude-opus-5', 'claude-sonnet-4-6', 'claude-haiku-4-5-20251001', 'claude-opus-4-20250514']) assert.ok(!takesEffort(m), m)
})

test('the words /pilot-mode <model> accepts', () => {
  assert.deepEqual(modelWord('Opus'), { family: 'opus', id: null })
  assert.deepEqual(modelWord('claude-sonnet-5-5[1m]'), { family: 'sonnet', id: 'claude-sonnet-5-5[1m]' })
  assert.deepEqual(modelWord('claude-haiku-4-5-20251001'), { family: 'haiku', id: 'claude-haiku-4-5-20251001' })
  for (const w of ['status', 'on', 'fable', 'claude-fable-5-2', 'claude-opus-5-6-2025', 'learn', 'opusplan', '']) assert.equal(modelWord(w), null, w)
})
