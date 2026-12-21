// What Pilot Mode may change. It never switches the main chat's model; a /model or /effort pick made while it is on lasts
// for one task; off means off. Every test here runs as a real session does (`routing: false`, no test seam).
import { describe, expect, test } from 'claude-code/testing'
import { harness, judge, perModel } from './harness.ts'

const SONNET = 'claude-sonnet-5-5'
const OPUS = 'claude-opus-5-5'
const hard = judge({ tier: 'T3', complexity: 'complex', risk: 'critical', riskWhy: 'payment path' })
const wantsOpus = perModel({ opus: ['opus', 'high'], sonnet: ['opus', 'high'], haiku: ['opus', 'high'] })
const real = (o: Record<string, unknown> = {}, config: Record<string, unknown> = {}) => ({ policy: 'auto', routing: false, model: SONNET, judge: judge({ tier: 'T1', complexity: 'standard' }), effortJudge: perModel({ sonnet: ['sonnet', 'low'], opus: ['opus', 'low'] }), ...o, config: { activation: 'always', ...config } })

// One prompt and its turn: `steps` requests on whatever the session runs, then the turn completes and time passes.
const task = async ($: any, h: any, turnId: string, text = 'add a flag to the importer', steps = 1, effort = 'medium') => {
  await h.submit($, text)
  for (let index = 0; index < steps; index++) await h.step($, h.sessionNow(), undefined, { turnId, index, effort })
  await finish($, h, turnId)
}
const finish = async ($: any, h: any, turnId: string) => {
  await h.complete($, h.sessionNow(), undefined, 'done', { turnId })
  await h.clock.advance(1000)
}
const sent = (h: any) => h.steps.at(-1)
const nagging = (h: any) => h.toasts.filter((t: string) => /routing is off|am:reset|turn it back on/i.test(t))

describe('The main model never moves on its own', () => {
  test('no config.json key turns routing of the main model on', async ($, on) => {
    const h = harness(on, real({ judge: hard, effortJudge: wantsOpus }, { mainModel: 'route', routeModels: true, executor: 'sonnet', modelRules: 'lanes', opusStart: 'judge', haikuFirst: 't3' }))
    await task($, h, 't1', 'change how the payment webhook retries', 3)
    expect(h.steps.map((s: any) => s.model)).toEqual([SONNET, SONNET, SONNET])
    expect(h.modelRuns).toEqual([])
  })

  test('no panel setting turns it on', { options: { mainModel: 'route', routeModels: 'on', executor: 'sonnet' } } as never, async ($, on) => {
    const h = harness(on, real({ judge: hard, effortJudge: wantsOpus }))
    await task($, h, 't1', 'change how the payment webhook retries')
    expect(sent(h).model).toBe(SONNET)
  })

  test('a model named in the prompt does not move it, and am: words are ordinary text', async ($, on) => {
    const h = harness(on, real())
    for (const [i, text] of ['use opus to review the parser', 'am:opus review the parser', 'am:reset then add a flag'].entries()) {
      await task($, h, `t${i}`, text)
      expect(sent(h).model).toBe(SONNET)
    }
    expect(h.judged.length).toBeGreaterThan(0)
    expect(h.modelRuns).toEqual([])
  })

  test('am:max sets no effort', async ($, on) => {
    const h = harness(on, real())
    await task($, h, 't1', 'am:max add a flag')
    expect(sent(h).effort).toBe('low')
  })

  test('the picker model, chosen as the chat model, is the model every request runs on', async ($, on) => {
    const HM = 'claude-sonnet-5-5[1m]'
    const h = harness(on, real({ model: HM, judge: hard, effortJudge: wantsOpus }))
    await task($, h, 't1', 'change how the payment webhook retries', 2)
    await task($, h, 't2', 'go on with the retries')
    expect(h.steps.map((s: any) => s.model)).toEqual([HM, HM, HM])
  })
})

describe('/model lasts for one task', () => {
  test('a typed /model runs the next task, tool loop included, then the chat goes back', async ($, on) => {
    const h = harness(on, real())
    await task($, h, 't1')
    await h.command($, 'model', OPUS)
    await h.submit($, 'review the parser')
    for (let index = 0; index < 3; index++) await h.step($, h.sessionNow(), undefined, { turnId: 't2', index })
    expect(h.steps.slice(-3).map((s: any) => s.model)).toEqual([OPUS, OPUS, OPUS])
    expect(h.modelRuns).toEqual([OPUS]) // nothing returns before the reply is complete
    await finish($, h, 't2')
    expect(h.modelRuns).toEqual([OPUS, SONNET])
    expect(h.sessionNow()).toBe(SONNET)
    expect(h.toasts.filter((t: string) => t.includes('back on'))).toHaveLength(1)
    await task($, h, 't3', 'add a second flag')
    expect(sent(h)).toMatchObject({ model: SONNET, effort: 'low' })
    expect(h.modelRuns).toEqual([OPUS, SONNET])
    expect(nagging(h)).toEqual([])
  })

  test('/pilot-mode opus keeps the newest Opus past the task, unlike /model', async ($, on) => {
    const h = harness(on, real())
    await task($, h, 't1')
    const said: any = await h.command($, 'pilot-mode', 'opus')
    expect(said.text).toContain('claude-opus-5-5')
    await task($, h, 't2')
    await task($, h, 't3')
    expect(h.sessionNow()).toBe('claude-opus-5-5')
    expect(h.modelRuns).toEqual(['claude-opus-5-5']) // never returned
  })

  test('a pick in the model picker is returned the same way', async ($, on) => {
    const h = harness(on, real())
    await task($, h, 't1')
    await h.pick($, OPUS)
    await task($, h, 't2')
    expect(h.modelRuns).toEqual([SONNET])
    expect(h.sessionNow()).toBe(SONNET)
    expect(nagging(h)).toEqual([])
  })

  test('a pick before the first prompt of the session is returned too', async ($, on) => {
    const h = harness(on, real())
    await h.command($, 'model', OPUS)
    await task($, h, 't1')
    expect(h.sessionNow()).toBe(SONNET)
  })

  test('two picks before the task return to the model from before the first', async ($, on) => {
    const h = harness(on, real())
    await task($, h, 't1')
    await h.command($, 'model', OPUS)
    await h.command($, 'model', 'claude-haiku-5-5')
    await task($, h, 't2')
    expect(h.sessionNow()).toBe(SONNET)
  })

  test('picking the previous model again leaves nothing to return', async ($, on) => {
    const h = harness(on, real())
    await task($, h, 't1')
    await h.command($, 'model', OPUS)
    await h.command($, 'model', SONNET)
    await task($, h, 't2')
    expect(h.modelRuns).toEqual([OPUS, SONNET])
  })

  test('a pick made during a turn is for the next prompt, not the end of this one', async ($, on) => {
    const h = harness(on, real())
    await h.submit($, 'add a flag')
    await h.step($, SONNET, undefined, { turnId: 't1' })
    await h.command($, 'model', OPUS)
    await finish($, h, 't1')
    expect(h.sessionNow()).toBe(OPUS)
    await task($, h, 't2')
    expect(h.sessionNow()).toBe(SONNET)
  })

  test('if the session cannot be set back, requests name the previous model and the toast says the picker differs', async ($, on) => {
    const h = harness(on, real())
    await task($, h, 't1')
    await h.command($, 'model', OPUS)
    h.failModelCommand(true)
    await task($, h, 't2')
    expect(h.sessionNow()).toBe(OPUS)
    expect(h.toasts.filter((t: string) => t.includes('picker still shows'))).toHaveLength(1)
    await task($, h, 't3', 'add a second flag', 2)
    expect(h.steps.slice(-2).map((s: any) => s.model)).toEqual([SONNET, SONNET])
    // Choosing the shown model again is a new pick: one task on it.
    await h.command($, 'model', OPUS).catch(() => {})
    h.failModelCommand(false)
    await h.command($, 'model', OPUS)
    await task($, h, 't4')
    expect(sent(h).model).toBe(OPUS)
  })

  test('a pick followed by /clear is still returned after its task', async ($, on) => {
    const h = harness(on, real())
    await task($, h, 't1')
    await h.command($, 'model', OPUS)
    h.setSession('after-clear')
    await task($, h, 't2')
    expect(h.sessionNow()).toBe(SONNET)
  })

  test('a chat that already runs another model is left alone', async ($, on) => {
    const h = harness(on, real())
    await task($, h, 't1')
    await h.command($, 'model', OPUS)
    h.setSession('resumed-elsewhere', 'claude-haiku-5-5')
    await task($, h, 't2')
    expect(h.sessionNow()).toBe('claude-haiku-5-5')
    expect(h.modelRuns).toEqual([OPUS])
  })

  test('the picker-activation build returns the model too', async ($, on) => {
    const HM = 'claude-sonnet-5-5[1m]'
    const h = harness(on, real({ model: HM }, { activation: 'picker' }))
    await task($, h, 't1')
    await h.command($, 'model', OPUS)
    await task($, h, 't2')
    expect(h.sessionNow()).toBe(HM)
  })

  test('an engine fallback switch is not a pick', async ($, on) => {
    const h = harness(on, real())
    await task($, h, 't1')
    await h.pick($, OPUS, 'auto')
    await task($, h, 't2')
    expect(h.modelRuns).toEqual([])
    expect(h.sessionNow()).toBe(OPUS)
  })

  test('a fallback during the task passes once, then the request names the chosen model again', async ($, on) => {
    const h = harness(on, real())
    await task($, h, 't1')
    await h.command($, 'model', OPUS)
    await h.submit($, 'review the parser')
    await h.step($, OPUS, undefined, { turnId: 't2', index: 0 })
    await h.step($, SONNET, undefined, { turnId: 't2', index: 1 })
    await h.step($, SONNET, undefined, { turnId: 't2', index: 2 })
    expect(h.steps.slice(-3).map((s: any) => s.model)).toEqual([OPUS, SONNET, OPUS])
    await finish($, h, 't2')
    expect(h.sessionNow()).toBe(SONNET)
  })
})

describe('/effort lasts for one task', () => {
  test('a typed /effort stands for the next task, then Pilot Mode sets the effort again', async ($, on) => {
    const h = harness(on, real())
    await task($, h, 't1')
    await h.command($, 'effort', 'max')
    await task($, h, 't2', 'add a second flag', 2, 'max')
    expect(h.steps.slice(-2).map((s: any) => s.effort)).toEqual(['max', 'max'])
    await task($, h, 't3', 'add a third flag', 1, 'max')
    expect(sent(h).effort).toBe('low')
    expect(nagging(h)).toEqual([])
  })

  test('an effort picked without a command is seen on the request, for that task only', async ($, on) => {
    const h = harness(on, real())
    await task($, h, 't1')
    await task($, h, 't2', 'add a second flag', 1, 'xhigh')
    expect(sent(h).effort).toBe('xhigh')
    await task($, h, 't3', 'add a third flag', 1, 'xhigh')
    expect(sent(h).effort).toBe('low')
    expect(nagging(h)).toEqual([])
  })
})

describe('Off means off', () => {
  for (const [command, args] of [['pilot-mode', 'off'], ['pilot-mode-mod', 'off']] as const) {
    test(`/${command} ${args}: /model sticks and nothing is rewritten`, async ($, on) => {
      const h = harness(on, real())
      await task($, h, 't1')
      await h.command($, command, args)
      await h.command($, 'model', OPUS)
      await h.command($, 'effort', 'max')
      await task($, h, 't2', 'add a second flag', 1, 'max')
      await task($, h, 't3', 'add a third flag', 1, 'max')
      expect(sent(h)).toMatchObject({ model: OPUS, effort: 'max' })
      expect(h.modelRuns).toEqual([OPUS])
    })
  }

  test('turning off drops a pick that was waiting; turning on again applies the rule to new picks', async ($, on) => {
    const h = harness(on, real())
    await task($, h, 't1')
    await h.command($, 'model', OPUS)
    await h.command($, 'pilot-mode', 'off')
    await task($, h, 't2')
    expect(h.sessionNow()).toBe(OPUS)
    await h.command($, 'pilot-mode', 'on')
    await task($, h, 't3')
    expect(h.sessionNow()).toBe(OPUS)
    await h.command($, 'model', 'claude-haiku-5-5')
    await task($, h, 't4')
    expect(h.sessionNow()).toBe(OPUS)
  })
})
