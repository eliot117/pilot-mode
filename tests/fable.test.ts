// The Fable route (hooks/lib/fable.ts): off until /pilot-mode fable on, subagents only, one per task.
import { describe, expect, test } from 'claude-code/testing'
import { harness, says } from './harness.ts'
import { FABLE_NOTE, fableReply, fableSpawn } from '../hooks/lib/fable.ts'
import { FABLE_RATE, ANTHROPIC } from '../hooks/lib/prices.ts'

const HARD = 'research why the scheduler deadlocks across every service and redesign its locking'
const SPAWN = { subagentType: 'general-purpose', prompt: 'redesign the locking and fix the deadlock', description: 'locking', parentModel: 'claude-opus-5-5' }

const last = { need: { model: 'fable', effort: 'medium' as const }, taskId: 't1' }
const base = { allowed: true, last, taskId: 't1', usedTask: null, type: 'general-purpose', prompt: 'fix the deadlock' }

describe('fableSpawn', () => {
  test('moves a working subagent to Fable at the effort judged for the task', () => {
    expect(fableSpawn(base)).toEqual({ effort: 'medium' })
    for (const effort of ['low', 'medium', 'high', 'xhigh', 'max'] as const) expect(fableSpawn({ ...base, last: { need: { model: 'fable', effort }, taskId: 't1' } })).toEqual({ effort })
    // Critical work starts at high.
    expect(fableSpawn({ ...base, risk: 'critical', last: { need: { model: 'fable', effort: 'low' }, taskId: 't1' } })).toEqual({ effort: 'high' })
    expect(fableSpawn({ ...base, type: 'pilot-mode:architect' })).toEqual({ effort: 'medium' })
  })
  test('stays out of it when it may not or need not', () => {
    for (const change of [
      { allowed: false },
      { last: null },
      { last: { need: { model: 'opus', effort: 'max' as const }, taskId: 't1' } },
      { last: { need: null, taskId: 't1' } },
      { taskId: 't2' },
      { usedTask: 't1' },
      { explicitModel: 'sonnet' },
      { workflow: true },
      { type: 'Explore' },
      { type: 'pilot-mode:reviewer' },
      { prompt: 'find the files that take the lock' },
    ]) expect(fableSpawn({ ...base, ...change })).toBe(null)
  })
})

describe('fableReply', () => {
  test('changes the setting only on on and off', () => {
    expect(fableReply('on', false).set).toBe(true)
    expect(fableReply(' OFF ', true).set).toBe(false)
    expect(fableReply('', true).set).toBe(null)
    expect(fableReply('status', false).text).toContain('off')
    expect(fableReply('yes', false).set).toBe(null)
  })
})

test('the note never asks the model to name Fable itself', () => {
  expect(FABLE_NOTE).toContain('no model named')
  expect(FABLE_NOTE).not.toContain('model "fable"')
})

test('Fable is priced above every routed family', () => {
  expect(FABLE_RATE.input).toBeGreaterThan(ANTHROPIC.rates.opus.input)
  expect(FABLE_RATE.output).toBeGreaterThan(ANTHROPIC.rates.opus.output)
})

describe('Pilot Mode: the Fable route', () => {
  // routing: false is what every real session runs: the main model is held (tests/harness.ts).
  const fableJudge = { routing: false, policy: 'auto' as const, effortJudge: says('fable', 'high') }

  test('a task that needs Fable stays on the routed models until Fable is allowed', async ($, on) => {
    const h = harness(on, fableJudge)
    await h.submit($, HARD)
    await $.agent.spawn(SPAWN)
    expect(h.spawned.at(-1)?.model).not.toBe('fable')
  })

  test('once allowed, one subagent of the task runs on Fable', async ($, on) => {
    const h = harness(on, fableJudge)
    await $.command.run({ command: 'pilot-mode', args: 'fable on' })
    await h.submit($, HARD)
    await $.agent.spawn(SPAWN)
    await $.agent.spawn(SPAWN)
    expect(h.spawned.map((s) => s.model).filter((m) => m === 'fable')).toHaveLength(1)
    expect(h.spawned.at(-2)?.model).toBe('fable')
  })

  test('the Fable subagent is sent its effort', async ($, on) => {
    const h = harness(on, fableJudge)
    await $.command.run({ command: 'pilot-mode', args: 'fable on' })
    await h.submit($, HARD)
    const res = await $.agent.spawn(SPAWN)
    await h.step($, 'claude-fable-5-1', res.agentId, { turnId: 'a1' })
    expect(h.steps.at(-1)?.effort).toBe('high')
  })

  test('parallel spawns get one Fable subagent between them', async ($, on) => {
    const h = harness(on, fableJudge)
    await $.command.run({ command: 'pilot-mode', args: 'fable on' })
    await h.submit($, HARD)
    await Promise.all([$.agent.spawn(SPAWN), $.agent.spawn(SPAWN), $.agent.spawn(SPAWN)])
    expect(h.spawned.filter((s) => s.model === 'fable')).toHaveLength(1)
  })

  test('a Fable subagent the model named is the task\'s one', async ($, on) => {
    const h = harness(on, fableJudge)
    await $.command.run({ command: 'pilot-mode', args: 'fable on' })
    await h.submit($, HARD)
    await $.agent.spawn({ ...SPAWN, model: 'fable' })
    await $.agent.spawn(SPAWN)
    expect(h.spawned.filter((s) => s.model === 'fable')).toHaveLength(1)
  })

  test('the main chat keeps its model on a task that needs Fable', async ($, on) => {
    const h = harness(on, fableJudge)
    await $.command.run({ command: 'pilot-mode', args: 'fable on' })
    await h.submit($, HARD)
    await h.step($, 'claude-sonnet-5-5')
    expect(h.steps.at(-1)?.model).toBe('claude-sonnet-5-5')
  })

  test('a task that does not need Fable is routed as before', async ($, on) => {
    const h = harness(on, { routing: false, policy: 'auto', effortJudge: says('sonnet', 'high') })
    await $.command.run({ command: 'pilot-mode', args: 'fable on' })
    await h.submit($, 'rename the helper in utils')
    await $.agent.spawn(SPAWN)
    expect(h.spawned.at(-1)?.model).not.toBe('fable')
  })
})
