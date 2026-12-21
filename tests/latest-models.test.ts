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
})
