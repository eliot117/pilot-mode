// The person's own choices and the escalation ladder, end to end in the mocked engine (policy auto). The app's model and
// effort stay what the app asks for: a rewrite this mod sends changes the request, never the app's value.
import { describe, expect, test } from 'claude-code/testing'
import { harness, judge, perModel, records } from './harness.ts'

const auto = (o: Record<string, unknown> = {}) => ({ policy: 'auto', ...o })
const easy = judge({ tier: 'T1' })
const sonnetMedium = perModel({ sonnet: ['sonnet', 'medium'], opus: ['sonnet', 'medium'], haiku: ['sonnet', 'medium'] })
const opusHigh = perModel({ opus: ['opus', 'high'], sonnet: ['opus', 'high'] })
const pins = (w: Record<string, string>) => records(w).filter((x) => x.kind === 'pin')
const escalations = (w: Record<string, string>) => records(w).filter((x) => x.kind === 'escalation')
const FABLE = 'claude-fable-5-5'
// A /model pick moves the session's model, so these tests start with the session itself, not the picker row.
const always = { config: { activation: 'always' } }
const failing = { result: 'Error: Exit code 1\n--- FAIL: TestX (0.00s)\n    x_test.go:9: got 1 want 2\nFAIL', isError: true, text: '' }
const person = { origin: { kind: 'composer' } }
const edit = (path = 'parser.go', o: Record<string, unknown> = {}) => ({ tool: 'Edit', file_path: path, old_string: 'a', new_string: 'b', ...o })

describe('The app\'s own model and effort', () => {
  test('an engine fallback is no pin: one step on another model, and a later easy task routes freely', async ($, on) => {
    let n = 0
    const h = harness(on, auto({ ...always, model: 'claude-opus-5-5', judge: () => judge(n++ === 0 ? { tier: 'T3', complexity: 'complex' } : { tier: 'T1', newTask: true }), effortJudge: (p: string) => (n > 1 ? sonnetMedium(p) : opusHigh(p)) }))
    await h.submit($, 'design the cache layer')
    await h.step($, 'claude-opus-5-5')
    await h.step($, 'claude-sonnet-5-5', undefined, { index: 1, effort: 'high' }) // the engine fell back for one step
    await h.step($, 'claude-opus-5-5', undefined, { index: 2 })
    await h.complete($, 'claude-opus-5-5')
    expect(pins(h.writes).filter((x) => x.action === 'one-task').length).toBe(0)
    expect(pins(h.writes).some((x) => x.why === 'model: the session did not move')).toBe(true)
    await h.clock.advance(2 * 3_600_000)
    await h.submit($, 'rename the flag')
    await h.step($, 'claude-opus-5-5', undefined, { turnId: 't2' })
    expect(h.steps.at(-1)?.model).toBe('claude-sonnet-5-5')
  })

  test('an unknown or Fable app model passes through unrewritten, with no judge call', async ($, on) => {
    const h = harness(on, auto({ judge: easy, effortJudge: sonnetMedium }))
    await h.submit($, 'add a flag to the importer')
    await h.step($, FABLE, undefined, { effort: 'low' })
    expect(h.steps[0]).toMatchObject({ model: FABLE, effort: 'low' })
    expect(pins(h.writes).at(-1)).toMatchObject({ action: 'unroutable', axis: 'model' })
    expect(h.toasts.join(' ')).toContain('No routing for')
    await h.complete($, FABLE)
    const judged = h.judged.length
    await h.submit($, 'add a second flag')
    await h.step($, FABLE, undefined, { turnId: 't2', effort: 'low' })
    expect(h.steps.at(-1)).toMatchObject({ model: FABLE, effort: 'low' })
    expect(h.judged.length).toBe(judged) // no judge call for a model outside the routed families
    expect(records(h.writes).filter((x) => x.kind === 'request').every((x) => x.sent.model === FABLE)).toBe(true)
  })

  test('a routed model after an unroutable one is routed again', async ($, on) => {
    const h = harness(on, auto({ ...always, judge: easy, effortJudge: sonnetMedium }))
    await h.submit($, 'add a flag')
    await h.step($, FABLE)
    await h.complete($, FABLE)
    h.setModel('claude-sonnet-5-5')
    await h.submit($, 'add a second flag')
    await h.step($, 'claude-sonnet-5-5', undefined, { turnId: 't2' })
    expect(pins(h.writes).some((x) => x.action === 'routable')).toBe(true)
    expect(h.steps.at(-1)?.model).toBe('claude-sonnet-5-5')
  })

  test('a model change in plan mode and on the way out is no pick, and says so in a record', async ($, on) => {
    const h = harness(on, auto({ judge: easy, effortJudge: sonnetMedium }))
    await h.submit($, 'add a flag')
    await h.step($)
    await h.complete($)
    await $.prompt.attachment({ type: 'plan_mode', text: 'plan mode', origin: { kind: 'engine' }, detail: { reminder: 'full' } })
    await h.step($, 'claude-opus-5-5', undefined, { turnId: 't2' }) // opusplan
    await h.complete($, 'claude-opus-5-5', undefined, 'done', { turnId: 't2' })
    await $.prompt.attachment({ type: 'plan_mode_exit', text: 'exit', origin: { kind: 'engine' }, detail: { hasPlan: true } })
    await h.step($, 'claude-sonnet-5-5', undefined, { turnId: 't3' })
    expect(pins(h.writes).filter((x) => x.action === 'one-task').length).toBe(0)
    expect(pins(h.writes).filter((x) => x.action === 'skipped').map((x) => x.why)).toEqual(['model: plan mode', 'model: plan mode'])
  })

  test('an /effort pick applies to helpers, with no judge call', async ($, on) => {
    const h = harness(on, auto({ judge: easy, effortJudge: sonnetMedium }))
    await h.submit($, 'add a flag')
    await h.step($)
    await h.complete($)
    await h.step($, 'claude-sonnet-5-5', undefined, { turnId: 't2', effort: 'low' }) // /effort low
    const res: any = await $.agent.spawn({ subagentType: 'Explore', prompt: 'find the flag', description: 'find', parentModel: 'claude-sonnet-5-5', fork: false, background: false, tool_use_id: 'z' } as never)
    await h.step($, 'claude-haiku-5-5', res.agentId)
    expect(h.steps.at(-1)).toMatchObject({ model: 'claude-haiku-5-5', effort: 'low' })
    expect(records(h.writes).some((x) => x.kind === 'model-call' && x.purpose === 'effortless-helper')).toBe(false)
  })

  test('an escalation the person\'s effort pick undoes claims no move', async ($, on) => {
    const h = harness(on, auto({ judge: easy, effortJudge: perModel({ sonnet: ['sonnet', 'medium'] }) }))
    await h.submit($, 'fix the parser')
    await h.step($)
    await h.complete($)
    await h.step($, 'claude-sonnet-5-5', undefined, { turnId: 't2', effort: 'low' }) // /effort low
    await $.tool.call({ tool: 'Bash', command: 'go test ./...' })
    await $.tool.call(edit())
    const out = await $.tool.call({ tool: 'Bash', command: 'go test ./...' })
    expect(JSON.stringify(out)).not.toContain('escalated')
    expect(JSON.stringify(out)).toContain('the route stays')
    expect(h.toasts.join(' ')).not.toContain('Moving to')
    expect(escalations(h.writes).at(-1)).toMatchObject({ action: 'held-by-pin', level: 'weak' })
  })
})

describe('The ladder', () => {
  const sonnetAt = (effort: string) => auto({ judge: judge({ tier: 'T2', complexity: 'standard' }), effortJudge: perModel({ sonnet: ['sonnet', effort], opus: ['opus', 'high'] }) })
  const fail = async ($: any) => { await $.tool.call(edit()); return $.tool.call({ tool: 'Bash', command: 'go test ./...' }) }

  test('Sonnet high: effort to xhigh, then the Opus consult, then the model, whatever the prefix size', async ($, on) => {
    const h = harness(on, sonnetAt('high'))
    await h.submit($, 'fix the failing parser test')
    await h.step($)
    await $.tool.call({ tool: 'Bash', command: 'go test ./...' })
    const weak = await fail($)
    expect(JSON.stringify(weak)).toContain('escalated to T2 (sonnet xhigh)')
    await h.step($, 'claude-sonnet-5-5', undefined, { index: 1 })
    expect(h.steps.at(-1)).toMatchObject({ model: 'claude-sonnet-5-5', effort: 'xhigh' })
    const strong = await fail($)
    expect(JSON.stringify(strong)).toContain('pilot-mode:architect')
    await h.step($, 'claude-sonnet-5-5', undefined, { index: 2 })
    expect(h.steps.at(-1)?.model).toBe('claude-sonnet-5-5')
    const again = await fail($)
    expect(JSON.stringify(again)).toContain('escalated to T3 (opus high)')
    await h.step($, 'claude-sonnet-5-5', undefined, { index: 3 })
    expect(h.steps.at(-1)?.model).toBe('claude-opus-5-5')
    expect(escalations(h.writes).map((x) => [x.level, x.action])).toEqual([['weak', 'raise'], ['strong', 'consult-opus'], ['strong', 'switch']])
  })

  test('a floor from the ladder holds on the next prompt and ends with its own check', async ($, on) => {
    let fixed = false
    const h = harness(on, { ...sonnetAt('medium'), judge: judge({ tier: 'T1', newTask: false }), bash: () => (fixed ? { result: 'ok', isError: false, text: '' } : failing) })
    await h.submit($, 'fix the parser')
    await h.step($)
    await $.tool.call({ tool: 'Bash', command: 'go test ./...' })
    await fail($)
    await h.step($, 'claude-sonnet-5-5', undefined, { index: 1 })
    expect(h.steps.at(-1)?.effort).toBe('high')
    await h.complete($)
    await h.submit($, 'try the other parser path')
    await h.step($, 'claude-sonnet-5-5', undefined, { turnId: 't2' })
    expect(h.steps.at(-1)?.effort).toBe('high')
    expect(escalations(h.writes).length).toBe(1) // the floor holds, and no second raise on its own
    fixed = true
    await $.tool.call({ tool: 'Bash', command: 'go test ./...' })
    await h.complete($, 'claude-sonnet-5-5', undefined, 'done', { turnId: 't2' })
    await h.submit($, 'tidy the parser path')
    await h.step($, 'claude-sonnet-5-5', undefined, { turnId: 't3' })
    expect(h.steps.at(-1)?.effort).toBe('medium')
  })

  test('a failure right after an escalation is not read as a repair: the edit flag clears', async ($, on) => {
    const h = harness(on, sonnetAt('high'))
    await h.submit($, 'fix the failing parser test')
    await h.step($)
    await $.tool.call({ tool: 'Bash', command: 'go test ./...' })
    await fail($)
    await $.tool.call({ tool: 'Bash', command: 'go test ./...' }) // a rerun, no edit
    expect(escalations(h.writes).length).toBe(1)
  })

  test('a stale failure is no regression: a check fails, an edit fixes it, and three later tool errors stay weak', async ($, on) => {
    let fixed = false
    const h = harness(on, { ...sonnetAt('medium'), bash: () => (fixed ? { result: 'ok', isError: false, text: '' } : failing), tools: { Read: () => ({ result: 'no', isError: true, text: '' }) } })
    await h.submit($, 'fix the parser')
    await h.step($)
    await $.tool.call(edit())
    await $.tool.call({ tool: 'Bash', command: 'go test ./...' })
    await h.clock.advance(1000)
    await $.tool.call(edit())
    fixed = true
    await $.tool.call({ tool: 'Bash', command: 'go test ./...' })
    await h.clock.advance(1000)
    for (let i = 0; i < 3; i++) await $.tool.call({ tool: 'Read', file_path: 'a.go' })
    expect(escalations(h.writes).map((x) => x.level)).toEqual(['weak'])
  })

  test('a check that passed and now fails is strong on its first failure', async ($, on) => {
    let broken = false
    const h = harness(on, { ...sonnetAt('high'), bash: () => (broken ? failing : { result: 'ok', isError: false, text: '' }) })
    await h.submit($, 'fix the parser')
    await h.step($)
    await $.tool.call({ tool: 'Bash', command: 'go test ./...' })
    await h.clock.advance(1000)
    broken = true
    const out = await fail($)
    expect(JSON.stringify(out)).toContain('pilot-mode:architect')
    expect(escalations(h.writes)[0]).toMatchObject({ level: 'strong', action: 'consult-opus' })
  })

  test('three tool errors in a row raise the effort once; a success resets the count', async ($, on) => {
    let errors = true
    const h = harness(on, { ...sonnetAt('medium'), tools: { Grep: () => (errors ? { result: 'no', isError: true, text: '' } : { result: 'ok', text: '' }) } })
    await h.submit($, 'fix the parser')
    await h.step($)
    await $.tool.call({ tool: 'Grep', pattern: 'a' })
    await $.tool.call({ tool: 'Grep', pattern: 'a' })
    errors = false
    await $.tool.call({ tool: 'Grep', pattern: 'a' })
    errors = true
    await $.tool.call({ tool: 'Grep', pattern: 'a' })
    await $.tool.call({ tool: 'Grep', pattern: 'a' })
    expect(escalations(h.writes).length).toBe(0)
    const third: any = await $.tool.call({ tool: 'Grep', pattern: 'a' })
    expect(JSON.stringify(third.context)).toContain('escalated to T2 (sonnet high)')
    expect(JSON.stringify(third.context)).not.toContain('review')
    expect(escalations(h.writes)[0]).toMatchObject({ level: 'weak', action: 'raise' })
  })

  test('a revert of the task work is strong', async ($, on) => {
    const h = harness(on, { ...sonnetAt('high'), bash: () => ({ result: 'ok', isError: false, text: '' }) })
    await h.submit($, 'fix the parser')
    await h.step($)
    await $.tool.call({ tool: 'Bash', command: 'git reset --hard' })
    expect(escalations(h.writes).length).toBe(0) // nothing of the task's to revert yet
    await $.tool.call(edit())
    const out = await $.tool.call({ tool: 'Bash', command: 'git reset --hard' })
    expect(JSON.stringify(out)).toContain('pilot-mode:architect')
  })

  test('v6: a revert alone holds; the checks and the stop decide', async ($, on) => {
    const h = harness(on, { ...sonnetAt('high'), config: { recovery: 'rescue' }, bash: () => ({ result: 'ok', isError: false, text: '' }) })
    await h.submit($, 'fix the parser')
    await h.step($)
    await $.tool.call(edit())
    const out = await $.tool.call({ tool: 'Bash', command: 'git checkout -- src/a.ts' })
    expect(JSON.stringify(out)).not.toContain('pilot-mode:')
    expect(escalations(h.writes)).toEqual([])
  })

  test('a revert that keeps the work is no evidence', async ($, on) => {
    // A model proves its tests catch the bug: it checks out the old file, runs the tests, then copies its fix back.
    let status = '## main\n M src/a.ts\n'
    const git = (argv: string[]) => ({ exitCode: 0, stdout: argv.includes('status') ? status : '' })
    const h = harness(on, { ...sonnetAt('high'), git, bash: () => ({ result: 'ok', isError: false, text: '' }) })
    await h.submit($, 'fix the parser')
    await h.step($)
    await $.tool.call(edit())
    const kept = await $.tool.call({ tool: 'Bash', command: 'cp src/a.ts /tmp/a.ts && git checkout -- src/a.ts && node t.js; cp /tmp/a.ts src/a.ts' })
    expect(JSON.stringify(kept)).not.toContain('pilot-mode:architect')
    expect(escalations(h.writes).length).toBe(0)
    status = '## main\n'
    const lost = await $.tool.call({ tool: 'Bash', command: 'git checkout -- src/a.ts' })
    expect(JSON.stringify(lost)).toContain('pilot-mode:architect')
  })

  test('a reviewer blocker is strong, and its note reaches the next main tool result', async ($, on) => {
    const h = harness(on, { ...sonnetAt('high'), bash: () => ({ result: 'ok', isError: false, text: '' }) })
    await h.submit($, 'fix the parser')
    await h.step($)
    const res: any = await $.agent.spawn({ subagentType: 'pilot-mode:reviewer', prompt: 'review', description: 'review', parentModel: 'claude-sonnet-5-5', fork: false, background: false, tool_use_id: 'z' } as never)
    await h.complete($, 'claude-opus-5-5', res.agentId, 'Verdict: changes_required\nblocker a.go:1')
    expect(escalations(h.writes)[0]).toMatchObject({ level: 'strong', action: 'consult-opus' })
    const out = await $.tool.call({ tool: 'Bash', command: 'ls' })
    expect(JSON.stringify(out)).toContain('pilot-mode:architect')
    const later = await $.tool.call({ tool: 'Bash', command: 'ls' })
    expect(JSON.stringify(later)).not.toContain('pilot-mode:architect')
  })

  test('a subagent edit and a subagent check count in the task, and the note waits for the main session', async ($, on) => {
    const h = harness(on, { ...sonnetAt('medium') })
    await h.submit($, 'fix the parser')
    await h.step($)
    await $.tool.call({ tool: 'Bash', command: 'go test ./...', agentId: 'sub1' })
    await $.tool.call(edit('src/auth/login.go', { agentId: 'sub1' }))
    const seen = await $.tool.call({ tool: 'Bash', command: 'go test ./...', agentId: 'sub1' })
    expect(JSON.stringify(seen)).not.toContain('escalated')
    expect(escalations(h.writes)[0]).toMatchObject({ level: 'weak' })
    const main = await $.tool.call({ tool: 'Read', file_path: 'a.go' })
    expect(JSON.stringify(main)).toContain('escalated')
    await h.complete($)
    await h.submit($, 'continue')
    await h.step($, 'claude-sonnet-5-5', undefined, { turnId: 't2' })
    const last = records(h.writes).filter((x) => x.kind === 'decision').at(-1)
    expect(last.risk.reviewRequired).toBe(true) // a subagent's edit of an auth path counts as hard evidence
  })

  test('wrapped checks count: a failing `timeout 60 go test` repeats like a plain one', async ($, on) => {
    const h = harness(on, sonnetAt('medium'))
    await h.submit($, 'fix the parser')
    await h.step($)
    await $.tool.call({ tool: 'Bash', command: 'timeout 60 go test ./...' })
    await $.tool.call(edit())
    const out = await $.tool.call({ tool: 'Bash', command: 'timeout 60 go test ./...' })
    expect(JSON.stringify(out)).toContain('escalated')
  })
})

describe('Consequence controls', () => {
  test('judge-only critical gets a Sonnet reviewer and keeps its routing floor', async ($, on) => {
    const h = harness(on, auto({ judge: judge({ tier: 'T1', risk: 'critical', riskWhy: 'looks risky' }), effortJudge: sonnetMedium }))
    const out = await h.submit($, 'rename a helper in the importer')
    expect(out.context.join('\n')).toContain('"pilot-mode:reviewer" (Sonnet, read-only)')
    await h.step($)
    expect(h.steps[0]).toMatchObject({ model: 'claude-sonnet-5-5', effort: 'high' }) // the Sonnet high minimum stays
    const res: any = await $.agent.spawn({ subagentType: 'pilot-mode:reviewer', prompt: 'review', description: 'review', parentModel: 'claude-sonnet-5-5', fork: false, background: false, tool_use_id: 'z' } as never)
    expect(res.agentId).toBeTruthy()
    expect(h.spawned.at(-1)).toMatchObject({ subagentType: 'pilot-mode:reviewer', model: 'sonnet' })
  })

  test('hard evidence moves the review to Opus: an edited path after a judge-only verdict', async ($, on) => {
    const h = harness(on, auto({ judge: judge({ tier: 'T1', risk: 'critical', riskWhy: 'looks risky' }), effortJudge: sonnetMedium }))
    await h.submit($, 'rename a helper in the importer')
    await h.step($)
    const review = () => $.agent.spawn({ subagentType: 'pilot-mode:reviewer', prompt: 'review', description: 'review', parentModel: 'claude-sonnet-5-5', fork: false, background: false, tool_use_id: 'z' } as never)
    await review()
    expect(h.spawned.at(-1)?.model).toBe('sonnet')
    await $.tool.call(edit('db/migrations/0004.sql'))
    await review()
    expect(h.spawned.at(-1)?.model).toBeUndefined() // the agent's own model: Opus
  })

  test('text alone buys no review; a Bash operation is hard evidence that does', async ($, on) => {
    const h = harness(on, auto({ judge: easy, effortJudge: sonnetMedium, bash: () => ({ result: 'ok', isError: false, text: '' }) }))
    const out = await h.submit($, 'add roles to the footer')
    expect(out.context.join('\n')).not.toContain('pilot-mode:reviewer')
    await h.step($)
    await $.tool.call({ tool: 'Bash', command: 'git push --force origin main' })
    await h.complete($)
    await h.submit($, 'continue')
    await h.step($, 'claude-sonnet-5-5', undefined, { turnId: 't2' })
    const last = records(h.writes).filter((x) => x.kind === 'decision').at(-1)
    expect(last.risk.reviewRequired).toBe(true)
  })
})

describe('The Bash guard fails closed', () => {
  test('a guard that throws before the call denies it', async ($, on) => {
    let broken = false
    const h = harness(on, auto({ judge: easy, effortJudge: sonnetMedium, agentList: () => (broken ? null : []) })) // the guard reads this list first
    await h.submit($, 'add a flag')
    broken = true
    const out: any = await $.tool.call({ tool: 'Bash', command: 'ls', agentId: 'sub1' })
    expect(out.deny).toContain('guard failed')
    expect(h.toolsRun).not.toContain('Bash')
  })
})
