// The three lanes end to end (config modelRules: lanes): quick Haiku, general Sonnet, hard or coding Opus.
import { describe, expect, test } from 'claude-code/testing'
import { harness, judge, says } from './harness.ts'

const on_ = (lane: string, effort: string) => ({ policy: 'auto', judge: judge({ lane, effort, newTask: true, confidence: 0.9 }), effortJudge: says('sonnet', 'medium'), config: { modelRules: 'lanes' } })
const last = (h: ReturnType<typeof harness>) => h.steps[h.steps.length - 1]

describe('model lanes', () => {
  // The quick lane picks Haiku only where Haiku is reachable (reachHaiku). With it off (the code default; the shipped config.json turns it on, and ships mainModel 'hold', under which lanes only set effort and never move the main chat; this harness runs mainModel 'route') a new task on a
  // session whose prompt size is known has Haiku ruled out by the T1 floor, and the quick lane runs on Sonnet at the
  // effort the effortless judge gave (medium here), not at the lane's low.
  for (const [lane, effort, family, familyEffort] of [['quick', 'low', 'sonnet', 'medium'], ['general', 'medium', 'sonnet', 'medium'], ['hard', 'high', 'opus', 'high']] as const) {
    test(`${lane} runs on ${family} at ${familyEffort} while Haiku is not reachable`, async ($, on) => {
      const h = harness(on, on_(lane, effort))
      // One request first: until the prompt size is known, Haiku is never picked.
      await h.submit($, 'hello there')
      await h.step($)
      await h.complete($)
      await h.submit($, 'please look at this')
      await h.step($)
      expect(last(h).model).toContain(family)
      expect(last(h).effort).toBe(familyEffort)
    })
  }

  test('quick runs on haiku at the judged effort once Haiku is reachable (reachHaiku)', async ($, on) => {
    const h = harness(on, { ...on_('quick', 'low'), config: { modelRules: 'lanes', reachHaiku: true } })
    // One request first: until the prompt size is known, Haiku is never picked.
    await h.submit($, 'hello there')
    await h.step($)
    await h.complete($)
    await h.submit($, 'please look at this')
    await h.step($)
    expect(last(h).model).toContain('haiku')
    expect(last(h).effort).toBe('low')
  })

  test('a model the prompt names still beats the lane', async ($, on) => {
    const h = harness(on, on_('hard', 'high'))
    await h.submit($, 'use sonnet: please look at this')
    await h.step($)
    expect(last(h).model).toContain('sonnet')
  })

  test('a quick question inside coding work, then "continue": the coding goes back to Opus', async ($, on) => {
    let lane = 'hard', effort = 'high', newTask = true
    const h = harness(on, { policy: 'auto', judge: () => judge({ lane, effort, newTask, confidence: 0.9 }), effortJudge: says('sonnet', 'medium'), config: { modelRules: 'lanes' } })
    await h.submit($, 'fix the failing parser test')
    await h.step($)
    await h.complete($)
    expect(last(h).model).toContain('opus')
    lane = 'quick'; effort = 'low'; newTask = false
    await h.submit($, 'is it done yet?')
    await h.step($)
    await h.complete($)
    await h.submit($, 'continue')
    await h.step($)
    expect(last(h).model).toContain('opus')
  })

  test('a failed judge after a quick question keeps the coding on Opus', async ($, on) => {
    let reply = judge({ lane: 'hard', effort: 'high', newTask: true, confidence: 0.9 })
    const h = harness(on, { policy: 'auto', judge: () => reply, effortJudge: says('sonnet', 'medium'), config: { modelRules: 'lanes' } })
    await h.submit($, 'fix the failing parser test')
    await h.step($)
    await h.complete($)
    reply = judge({ lane: 'quick', effort: 'low', newTask: false, confidence: 0.9 })
    await h.submit($, 'is it done yet?')
    await h.step($)
    await h.complete($)
    reply = 'not json'
    await h.submit($, 'now also handle empty input in the parser')
    await h.step($)
    expect(last(h).model).toContain('opus')
  })

  test('a lane model that does not answer is not retried in the same turn', async ($, on) => {
    const h = harness(on, on_('hard', 'high'))
    h.failModel('claude-opus-5-5')
    await h.submit($, 'please look at this')
    await h.step($)
    expect(last(h).model).toContain('opus')
    await h.step($, 'claude-sonnet-5-5', undefined, { index: 1 })
    expect(last(h).model).not.toContain('opus')
  })

  test('with the rules off the lane changes nothing', async ($, on) => {
    const h = harness(on, { ...on_('hard', 'high'), config: {} })
    await h.submit($, 'please look at this')
    await h.step($)
    expect(last(h).model).toContain('sonnet')
  })
})
