// The daily check for newer models, and `/pilot-mode <model>` (hooks/v4.ts refreshLatest and modelCommand).
import { describe, expect, test } from 'claude-code/testing'
import { harness, judge } from './harness.ts'

const NEW = ['claude-opus-5-6', 'claude-sonnet-5-6']
const setup = (over = {}) => ({ policy: 'auto', routing: false, model: 'claude-opus-5-5', released: NEW, config: { activation: 'always' }, judge: judge({ tier: 'T1' }), ...over })

describe('the newest model of each family', () => {
  test('one command moves the chat to the newest model and keeps it there across tasks', async ($, on) => {
    const h = harness(on, setup({ model: 'claude-sonnet-5-5' }) as never)
    const said: any = await h.command($, 'pilot-mode', 'opus')
    await h.clock.advance(1)
    expect(said.text).toContain('claude-opus-5-6')
    expect(said.text).toMatch(/^This chat (stays|moves to and stays) on /) // the app puts `pilot-mode: ` in front
    for (const turnId of ['t1', 't2']) {
      await h.submit($, 'tidy the importer notes')
      await h.step($, h.sessionNow(), undefined, { turnId })
      await $.turn.complete({ turnId, reason: 'answer', answer: 'done' } as never)
      await h.clock.advance(1)
    }
    expect(h.sessionNow()).toBe('claude-opus-5-6')
    expect(h.modelRuns).toEqual(['claude-opus-5-6'])
    expect(h.steps.at(-1).model).toBe('claude-opus-5-6')
  })

  test('a refused switch is told, with a way out', async ($, on) => {
    const h = harness(on, setup() as never)
    h.failModelCommand(true)
    await h.command($, 'pilot-mode', 'sonnet')
    await h.clock.advance(1)
    expect(h.sessionNow()).toBe('claude-opus-5-5')
    expect(h.toasts.some((t: string) => t.includes('did not switch to claude-sonnet-5-6'))).toBe(true)
  })

  test('a subagent runs on the newest id, and a second prompt the same day does not check again', async ($, on) => {
    const h = harness(on, setup() as never)
    await h.submit($, 'tidy the importer notes')
    await h.clock.advance(1)
    const asked = h.probed.length
    expect(asked).toBeGreaterThan(0)
    await $.agent.spawn({ subagentType: 'pilot-mode:reviewer', prompt: 'review it', model: 'opus' } as never)
    expect(h.spawned.at(-1).model).toBe('claude-opus-5-6')
    await h.submit($, 'now the exporter notes')
    await h.clock.advance(1)
    expect(h.probed.length).toBe(asked)
  })

  test('with nothing newer released, names go out as before', async ($, on) => {
    const h = harness(on, setup({ released: [] }) as never)
    await h.submit($, 'tidy the importer notes')
    await h.clock.advance(1)
    await $.agent.spawn({ subagentType: 'pilot-mode:reviewer', prompt: 'review it', model: 'opus' } as never)
    expect(h.spawned.at(-1).model).toBe('opus')
  })

  test('a found model that stops answering is dropped at the next daily check', async ($, on) => {
    const released = [...NEW]
    const h = harness(on, setup({ released }) as never)
    const spawned = async () => {
      await h.submit($, 'tidy the importer notes')
      await h.clock.advance(1)
      await $.agent.spawn({ subagentType: 'general-purpose', prompt: 'look', model: 'opus' } as never)
      return h.spawned.at(-1).model
    }
    expect(await spawned()).toBe('claude-opus-5-6')
    released.shift()
    await h.clock.advance(25 * 3_600_000)
    expect(await spawned()).toBe('opus')
    released.push('claude-opus-5-7')
    await h.clock.advance(25 * 3_600_000)
    expect(await spawned()).toBe('claude-opus-5-7')
  })

  test('a stored find is used on the Anthropic API only', async ($, on) => {
    const h = harness(on, setup({ stored: { 'latest-models': { at: 1, models: { opus: 'claude-opus-5-6' } } }, env: { CLAUDE_CODE_USE_BEDROCK: '1' }, config: { activation: 'always', allowUnverifiedProviders: true } }) as never)
    await h.submit($, 'tidy the importer notes')
    await h.clock.advance(1)
    await $.agent.spawn({ subagentType: 'general-purpose', prompt: 'look', model: 'opus' } as never)
    expect(h.spawned.at(-1).model).toBe('opus')
    expect(h.probed).toEqual([])
  })

  for (const [refused, end, name] of [
    [false, 'claude-haiku-5-5', 'a task that ends before the switch lands does not undo it'],
    [true, 'claude-sonnet-5-5', 'a task that ends before a refused switch still returns to its earlier model'],
  ] as [boolean, string, string][]) {
    test(name, async ($, on) => {
      const h = harness(on, setup({ model: 'claude-sonnet-5-5' }) as never)
      await h.command($, 'model', 'claude-opus-5-5')
      await h.submit($, 'tidy the importer notes')
      await h.step($, h.sessionNow(), undefined, { turnId: 't1' })
      await h.command($, 'pilot-mode', 'haiku')
      if (refused) h.failModelCommand('claude-haiku-5-5')
      const land = h.holdModelCommand('claude-haiku-5-5')
      await $.turn.complete({ turnId: 't1', reason: 'answer', answer: 'done' } as never)
      await h.clock.advance(1)
      expect(h.sessionNow()).toBe('claude-opus-5-5') // the switch is still on its way
      land()
      await h.clock.advance(1)
      expect(h.sessionNow()).toBe(end)
      if (!refused) expect(h.modelRuns).toEqual(['claude-opus-5-5', 'claude-haiku-5-5'])
    })
  }

  for (const [word, end, name] of [
    ['haiku', 'claude-sonnet-5-5', 'a refused switch keeps the return of a one-task pick'],
    ['claude-opus-5-5', 'claude-opus-5-5', 'naming the model of a one-task pick keeps the chat on it'],
  ]) {
    test(name, async ($, on) => {
      const h = harness(on, setup({ model: 'claude-sonnet-5-5' }) as never)
      await h.command($, 'model', 'claude-opus-5-5')
      h.failModelCommand(true)
      await h.command($, 'pilot-mode', word)
      await h.clock.advance(1)
      h.failModelCommand(false)
      await h.submit($, 'tidy the importer notes')
      await h.step($, h.sessionNow(), undefined, { turnId: 't1' })
      await $.turn.complete({ turnId: 't1', reason: 'answer', answer: 'done' } as never)
      await h.clock.advance(1)
      expect(h.sessionNow()).toBe(end)
    })
  }
})
