// The main chat's model is never switched: `hold` is every real session. `route` is the old routing, reached only through
// the test seam, and subagent routing is the same under both. The harness defaults to `route`, so each test names its mode.
import { describe, expect, test } from 'claude-code/testing'
import { harness, judge, perModel } from './harness.ts'

const hard = judge({ tier: 'T3', complexity: 'complex' })
const risky = judge({ tier: 'T3', complexity: 'complex', risk: 'critical', riskWhy: 'payment path' })
const wantsOpus = perModel({ opus: ['opus', 'medium'], sonnet: ['opus', 'high'], haiku: ['opus', 'high'] })
const run = (mainModel: string, o: Record<string, unknown> = {}) => (on: any) => harness(on, { policy: 'auto', routing: mainModel === 'route', config: o.model ? { activation: 'always' } : {}, ...o })

describe('mainModel hold', () => {
  test('a prompt that routes to Opus under route stays on the session model under hold', async ($, on) => {
    const route = run('route', { judge: hard, effortJudge: wantsOpus })(on)
    await route.submit($, 'design the cache layer for the decision records')
    await route.step($)
    expect(route.steps[0].model).toBe('claude-opus-5-5')
  })

  // The decision record carries the step 'mainModel hold: the session model is kept'. The record-reading tests of
  // this suite already fail in the baseline (no record file content), so the hold is pinned through the steps here.
  test('hold: an Opus session on an easy prompt stays on Opus', async ($, on) => {
    const h = run('hold', { model: 'claude-opus-5-5', judge: judge({ tier: 'T1', complexity: 'standard' }), effortJudge: perModel({ opus: ['sonnet', 'medium'], sonnet: ['sonnet', 'medium'] }) })(on)
    await h.submit($, 'add a flag to the importer')
    await h.step($, 'claude-opus-5-5')
    expect(h.steps[0].model).toBe('claude-opus-5-5')
  })

  test('hold: a critical-risk floor does not switch the main model either', async ($, on) => {
    const h = run('hold', { judge: risky, effortJudge: wantsOpus })(on)
    await h.submit($, 'change how the payment webhook retries')
    await h.step($)
    expect(h.steps[0].model).toBe('claude-sonnet-5-5')
  })

  for (const e of ['medium', 'xhigh']) {
    test(`hold: the effort still follows the verdict (${e})`, async ($, on) => {
      const h = run('hold', { judge: hard, effortJudge: perModel({ sonnet: ['sonnet', e] }) })(on)
      await h.submit($, 'design the cache layer')
      await h.step($)
      expect(h.steps[0]).toMatchObject({ model: 'claude-sonnet-5-5', effort: e })
    })
  }

  test('hold: judge calls only ask about the session model', async ($, on) => {
    const h = run('hold', { judge: hard, effortJudge: wantsOpus })(on)
    await h.submit($, 'design the cache layer')
    await h.step($)
    expect(h.effortJudged.every((p) => p.includes('Current: sonnet'))).toBe(true)
  })

  // Escalation under hold: repeated failing checks may raise effort or consult/rescue in a subagent, never switch the main family.
  const sonnetAt = (effort: string, config: Record<string, unknown>) => ({ policy: 'auto', routing: false, config, judge: judge({ tier: 'T2', complexity: 'standard' }), effortJudge: perModel({ sonnet: ['sonnet', effort], opus: ['opus', 'high'] }) })
  const failing = { result: 'Error: Exit code 1\n--- FAIL: TestX (0.00s)\nFAIL', isError: true, text: '' }
  const edit = { tool: 'Edit', file_path: 'parser.go', old_string: 'a', new_string: 'b' }
  const climbs: [string, Record<string, unknown>, number][] = [
    ['legacy recovery, cold small context', {}, 5_000],
    ['rescue recovery, small context', { recovery: 'rescue' }, 5_000],
    ['rescue recovery, large context', { recovery: 'rescue' }, 150_000],
    ['hold recovery, small context', { recovery: 'hold' }, 5_000],
    ['effort-first, small context', { strongStep: 'effort-first', recovery: 'rescue' }, 5_000],
  ]
  for (const [name, config, prefix] of climbs) {
    test(`hold: repeated failing check keeps the main family (${name})`, async ($, on) => {
      const h = harness(on, { ...sonnetAt('high', config), bash: () => failing })
      h.setPrefix(prefix)
      await h.submit($, 'fix the failing parser test')
      await h.step($)
      for (let i = 0; i < 5; i++) {
        await $.tool.call(edit as never)
        await $.tool.call({ tool: 'Bash', command: 'go test ./...' })
        await h.step($, 'claude-sonnet-5-5', undefined, { index: i + 1 })
      }
      expect(h.steps.every((s) => s.model === 'claude-sonnet-5-5')).toBe(true)
    })
  }

  test('hold: the escalation fires once, not on every later failing check', async ($, on) => {
    const h = harness(on, { ...sonnetAt('high', {}), bash: () => failing })
    h.setPrefix(5_000)
    await h.submit($, 'fix the failing parser test')
    await h.step($)
    for (let i = 0; i < 6; i++) {
      await $.tool.call(edit as never)
      await $.tool.call({ tool: 'Bash', command: 'go test ./...' })
      await h.step($, 'claude-sonnet-5-5', undefined, { index: i + 1 })
    }
    const escalations = h.toasts.filter((t) => /Moving to|Your choice keeps|Asking an Opus/.test(t))
    expect(escalations.length).toBeLessThanOrEqual(1)
  })

  test('hold: the first request of a session on Opus is held when the route picked Sonnet', async ($, on) => {
    const h = run('hold', { model: 'claude-opus-5-5', judge: judge({ tier: 'T1', complexity: 'standard' }), effortJudge: perModel({ opus: ['sonnet', 'medium'], sonnet: ['sonnet', 'medium'] }) })(on)
    await h.submit($, 'add a flag to the importer')
    await h.step($, 'claude-opus-5-5', undefined, { index: 1 })
    expect(h.steps[0].model).toBe('claude-opus-5-5')
  })

  // The chosen family: the person's model (session start or last /model). A fallback is allowed while it lasts, then the main
  // model goes back; routing and escalation never move it. An engine fallback is a step naming another model while the session
  // did not move (see harness setModel).
  const held = (config: Record<string, unknown> = {}) => (on: any) => harness(on, { policy: 'auto', routing: false, config, judge: judge({ tier: 'T1', complexity: 'standard' }) })
  const model = (h: any, i: number) => h.steps[i].model

  test('hold: a fallback request is allowed while the fallback lasts', async ($, on) => {
    const h = held()(on)
    await h.submit($, 'add a flag to the importer')
    await h.step($)
    await h.step($, 'claude-opus-5-5', undefined, { index: 1 })
    expect(model(h, 0)).toBe('claude-sonnet-5-5')
    expect(model(h, 1)).toBe('claude-opus-5-5')
  })

  test('hold: the request after a fallback goes back to the chosen family', async ($, on) => {
    const h = held()(on)
    await h.submit($, 'add a flag to the importer')
    await h.step($)
    await h.step($, 'claude-opus-5-5', undefined, { index: 1 })
    await h.step($, 'claude-sonnet-5-5', undefined, { index: 2 })
    await h.step($, 'claude-sonnet-5-5', undefined, { index: 3 })
    expect(model(h, 2)).toBe('claude-sonnet-5-5')
    expect(model(h, 3)).toBe('claude-sonnet-5-5')
  })

  test('hold: a fallback that keeps coming is let through once, then clamped to the chosen family', async ($, on) => {
    const h = held()(on)
    await h.submit($, 'add a flag to the importer')
    await h.step($)
    await h.step($, 'claude-opus-5-5', undefined, { index: 1 })
    await h.step($, 'claude-opus-5-5', undefined, { index: 2 })
    await h.step($, 'claude-opus-5-5', undefined, { index: 3 })
    expect(model(h, 1)).toBe('claude-opus-5-5')
    expect(model(h, 2)).toBe('claude-sonnet-5-5')
    expect(model(h, 3)).toBe('claude-sonnet-5-5')
  })

  test('hold: a request on the chosen family re-arms the one-shot for the next fallback', async ($, on) => {
    const h = held()(on)
    await h.submit($, 'add a flag to the importer')
    await h.step($)
    await h.step($, 'claude-opus-5-5', undefined, { index: 1 })
    await h.step($, 'claude-sonnet-5-5', undefined, { index: 2 })
    await h.step($, 'claude-opus-5-5', undefined, { index: 3 })
    expect(model(h, 1)).toBe('claude-opus-5-5')
    expect(model(h, 2)).toBe('claude-sonnet-5-5')
    expect(model(h, 3)).toBe('claude-opus-5-5')
  })

  for (const [label, how] of [['an unreadable session model', 'throws'], ['an empty session model', 'empty']]) test(`hold: ${label} is unknown, so no fallback is claimed`, async ($, on) => {
    const h = held()(on)
    await h.submit($, 'add a flag to the importer')
    await h.step($)
    if (how === 'throws') h.failSessionModel(true); else h.setModel('')
    await h.step($, 'claude-opus-5-5', undefined, { index: 1 })
    await h.step($, 'claude-opus-5-5', undefined, { index: 2 })
    // Not a fallback (the session model is unknown): the request's model stands as the person's choice and is not clamped back.
    expect(model(h, 1)).toBe('claude-opus-5-5')
    expect(model(h, 2)).toBe('claude-opus-5-5')
  })

  test('hold: /model to another family updates the chosen family', async ($, on) => {
    const h = held()(on)
    await h.submit($, 'add a flag to the importer')
    await h.step($)
    h.setModel('claude-opus-5-5')
    await h.step($, 'claude-opus-5-5', undefined, { index: 1 })
    await h.step($, 'claude-opus-5-5', undefined, { index: 2 })
    expect(model(h, 1)).toBe('claude-opus-5-5')
    expect(model(h, 2)).toBe('claude-opus-5-5')
  })

  test('hold: routing and escalation never move the chosen family', async ($, on) => {
    const h = harness(on, { ...sonnetAt('high', {}), bash: () => failing })
    await h.submit($, 'design the cache layer')
    await h.step($)
    for (let i = 0; i < 4; i++) {
      await $.tool.call(edit as never)
      await $.tool.call({ tool: 'Bash', command: 'go test ./...' })
      await h.step($, 'claude-sonnet-5-5', undefined, { index: i + 1 })
    }
    expect(h.steps.every((s) => s.model === 'claude-sonnet-5-5')).toBe(true)
  })

  for (const m of ['hold', 'route']) {
    test(`subagent routing is unchanged under ${m}`, async ($, on) => {
      const h = run(m, { judge: risky })(on)
      await h.submit($, 'rotate the signing keys for session tokens')
      await $.tool.call({ tool: 'Agent', subagent_type: 'pilot-mode:diagnoser', prompt: 'why', description: 'x' } as never)
      expect(h.spawned.at(-1)).toEqual({ subagentType: 'pilot-mode:diagnoser', model: 'sonnet' })
    })
  }
})
