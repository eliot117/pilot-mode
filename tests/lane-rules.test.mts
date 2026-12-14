import { test } from 'node:test'
import assert from 'node:assert/strict'
import { LANE_RULES, laneConfig, parseLane } from '../hooks/lib/rules.ts'
import { parseJudge } from '../hooks/lib/classify.ts'

const all = ['haiku', 'sonnet', 'opus'] as const

test('each lane names its model and keeps the judged effort', () => {
  assert.deepEqual(laneConfig({ lane: 'quick', effort: 'low' }, [...all]), { family: 'haiku', effort: 'low' })
  assert.deepEqual(laneConfig({ lane: 'general', effort: 'medium' }, [...all]), { family: 'sonnet', effort: 'medium' })
  assert.deepEqual(laneConfig({ lane: 'hard', effort: 'high' }, [...all]), { family: 'opus', effort: 'high' })
  // Effort Optimizer rule: coding (hard lane) is never low; quick and general may be low.
  assert.deepEqual(laneConfig({ lane: 'hard', effort: 'low' }, [...all]), { family: 'opus', effort: 'medium' })
  assert.deepEqual(laneConfig({ lane: 'general', effort: 'low' }, [...all]), { family: 'sonnet', effort: 'low' })
  assert.match(LANE_RULES, /stop at the first yes/)
  assert.match(LANE_RULES, /never low/)
})

test('quick falls back to Sonnet when Haiku cannot run; a missing Opus leaves the router route', () => {
  assert.deepEqual(laneConfig({ lane: 'quick', effort: 'low' }, ['sonnet', 'opus']), { family: 'sonnet', effort: 'low' })
  assert.equal(laneConfig({ lane: 'hard', effort: 'high' }, ['sonnet']), null)
})

test('a failed-attempt floor only raises', () => {
  assert.deepEqual(laneConfig({ lane: 'general', effort: 'medium' }, [...all], { family: 'opus', effort: 'high' }), { family: 'opus', effort: 'high' })
  assert.deepEqual(laneConfig({ lane: 'hard', effort: 'high' }, [...all], { family: 'sonnet', effort: 'high' }), { family: 'opus', effort: 'high' })
})

test('the judge lane is read when valid and ignored otherwise', () => {
  const reply = (lane: string) => JSON.stringify({ tier: 'T1', complexity: 'standard', risk: 'none', strategy: 'direct', newTask: true, effort: 'low', confidence: 0.9, lane })
  assert.equal(parseJudge(reply('quick'))?.lane, 'quick')
  assert.equal(parseJudge(reply('huge'))?.lane, undefined)
  assert.equal(parseLane(undefined), undefined)
})
