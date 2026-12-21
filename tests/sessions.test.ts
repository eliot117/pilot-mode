// Nested sessions (hooks/lib/sessions.ts): what Pilot Mode adds to a start_session call, and what it leaves alone.
import { helperLines, MAX_HELPER_LINES } from '../hooks/ui/view.ts'
import { describe, expect, test } from 'claude-code/testing'
import { sessionArgs, sessionBrief } from '../hooks/lib/sessions.ts'
import { parseJudge } from '../hooks/lib/classify.ts'
import { harness, judge } from './harness.ts'

const pick = { model: 'sonnet' as const, parent: 'opus' as const, effort: 'high' as const, chatEffort: 'xhigh' as const }

describe('sessionBrief', () => {
  test('judges only a fresh local start with a brief', () => {
    expect(sessionBrief({ prompt: 'do it' })).toBe('do it')
    for (const input of [{}, { prompt: ' ' }, { prompt: 'x', context: 'fork' }, { prompt: 'x', target: 'cloud' }, { prompt: 'x', preset: 'p' }, { proposal_id: 'a' }]) expect(sessionBrief(input)).toBe(null)
  })
})

describe('sessionArgs', () => {
  test('adds the picked model and the judged effort', () => {
    expect(sessionArgs({}, pick)).toEqual({ model: 'claude-sonnet-5-5', effort: 'high' })
  })
  test('passes every effort, capped at the chat effort', () => {
    for (const effort of ['low', 'medium', 'high', 'xhigh', 'max'] as const) expect(sessionArgs({}, { ...pick, effort, chatEffort: 'max' })).toEqual({ model: 'claude-sonnet-5-5', effort })
    expect(sessionArgs({}, { ...pick, effort: 'max', chatEffort: 'medium' }).effort).toBe('medium')
  })
  test('keeps what the call names', () => {
    expect(sessionArgs({ model: 'x', effort: 'low' }, pick)).toEqual({})
  })
  test('same family is named', () => {
    expect(sessionArgs({}, { ...pick, model: 'opus' })).toEqual({ model: 'claude-opus-5-5', effort: 'high' })
    expect(sessionArgs({}, { ...pick, model: 'opus', parent: 'fable', effort: null })).toEqual({ model: 'claude-opus-5-5' })
  })
  test('higher pick is capped', () => {
    expect(sessionArgs({}, { ...pick, model: 'opus', parent: 'sonnet', effort: null })).toEqual({ model: 'claude-sonnet-5-5' })
  })
  test('an unknown chat family gets no model', () => {
    expect(sessionArgs({}, { ...pick, parent: null })).toEqual({ effort: 'high' })
  })
})

describe('parseJudge', () => {
  test('reads ownSession only when it is true', () => {
    const a = { tier: 'T2', complexity: 'standard', risk: 'none', strategy: 'direct', newTask: true, effort: 'high', confidence: 0.9 }
    expect(parseJudge(JSON.stringify({ ...a, ownSession: true }))?.ownSession).toBe(true)
    expect(parseJudge(JSON.stringify(a))?.ownSession).toBe(undefined)
  })
})

describe('start_session in a routed session', () => {
  test('the judge asks for a nested session once, and the start call gets a model and an effort', async ($, on) => {
    const h = harness(on, { policy: 'auto', routing: false, judge: (p: string) => judge({ tier: 'T2', ownSession: true, newTask: !p.includes('keep going') }), effortJudge: () => JSON.stringify({ model: 'sonnet', effort: 'low', why: 'small' }) })
    const sent = h.toolInputs
    const res: any = await h.submit($, 'build the whole importer as its own project')
    await h.step($)
    expect(JSON.stringify(res)).toContain('nested session')
    await $.tool.call({ tool: 'mcp__ccd_session__start_session', title: 'importer', prompt: 'build the importer', initiation: 'user_asked' })
    expect(sent.at(-1).effort).toBe('low')
    const again: any = await h.submit($, 'keep going on that importer project')
    expect(JSON.stringify(again)).not.toContain('nested session')
    await $.tool.call({ tool: 'mcp__ccd_session__start_session', title: 'importer', prompt: 'build the importer', context: 'fork' })
    expect(sent.at(-1).effort).toBe(undefined)
  })
})

describe('start_session from an Opus chat', () => {
  test('a small brief gets a cheaper model from the tier judge', async ($, on) => {
    const h = harness(on, { policy: 'auto', routing: false, config: { subagentTierJudge: true }, judge: (p: string) => (p.includes('<task>') ? JSON.stringify({ tier: 'balanced', confidence: 0.9, risky: 0 }) : judge({ tier: 'T1' })), effortJudge: () => JSON.stringify({ model: 'sonnet', effort: 'low', why: 'small' }) })
    await h.submit($, 'tidy the importer notes')
    await h.step($, 'claude-opus-5-5')
    await $.tool.call({ tool: 'mcp__ccd_session__start_session', title: 'notes', prompt: 'list the importer notes', initiation: 'user_asked' })
    // The balanced tier is Sonnet, cheaper than the Opus chat.
    expect(h.toolInputs.at(-1).model).toBe('claude-sonnet-5-5')
  })
  test('a brief that keeps the chat family still names it', async ($, on) => {
    const h = harness(on, { policy: 'auto', routing: false, judge: judge({ tier: 'T1' }), effortJudge: () => JSON.stringify({ model: 'opus', effort: 'low', why: 'small' }) })
    await h.submit($, 'tidy the importer notes')
    await h.step($, 'claude-opus-5-5')
    await $.tool.call({ tool: 'mcp__ccd_session__start_session', title: 'notes', prompt: 'list the importer notes', initiation: 'user_asked' })
    expect(h.toolInputs.at(-1).model).toBe('claude-opus-5-5')
  })
  test('a Fable chat names opus, never Fable', async ($, on) => {
    const h = harness(on, { policy: 'auto', routing: false, model: 'claude-fable-5-5', config: { activation: 'always' }, judge: judge({ tier: 'T1' }), effortJudge: () => JSON.stringify({ model: 'opus', effort: 'low', why: 'small' }) })
    await h.submit($, 'tidy the importer notes')
    await h.step($, 'claude-fable-5-5')
    await $.tool.call({ tool: 'mcp__ccd_session__start_session', title: 'notes', prompt: 'list the importer notes', initiation: 'user_asked' })
    expect(h.toolInputs.at(-1).model).toBe('claude-opus-5-5')
  })
  test('nestedSessions false adds nothing', async ($, on) => {
    const h = harness(on, { policy: 'auto', routing: false, config: { nestedSessions: false }, judge: judge({ tier: 'T2', ownSession: true }) })
    const res: any = await h.submit($, 'build the whole importer as its own project')
    await h.step($, 'claude-opus-5-5')
    expect(JSON.stringify(res)).not.toContain('nested session')
    await $.tool.call({ tool: 'mcp__ccd_session__start_session', title: 'importer', prompt: 'build the importer', initiation: 'user_asked' })
    expect(h.toolInputs.at(-1).effort).toBe(undefined)
    expect(h.toolInputs.at(-1).model).toBe(undefined)
  })
})

describe('the helper lines', () => {
  test('one line per helper under its full name, above the rows of this chat, with the effort and tokens of its latest request', async ($, on) => {
    const answers = ['Started session "notes" (session_id: local_1, name: notes).', 'Started session "notes" (session_id: local_2, name: notes-2).', 'Proposed "later" (task_id: task_1).']
    const h = harness(on, { tools: { mcp__ccd_session__start_session: () => ({ result: [{ type: 'text', text: answers.shift() }] }) }, policy: 'auto', routing: false, judge: judge({ tier: 'T2' }), effortJudge: () => JSON.stringify({ model: 'sonnet', effort: 'low', why: 'small' }) })
    await h.submit($, 'tidy the importer notes')
    await h.step($, 'claude-opus-5-5')
    const spawned: any = await $.agent.spawn({ subagentType: 'pilot-mode:implementer', prompt: 'write it', description: 'write', model: 'sonnet' } as never)
    await h.step($, 'claude-sonnet-5-5', spawned.agentId)
    await $.tool.call({ tool: 'mcp__ccd_session__start_session', title: 'notes', prompt: 'list the importer notes', initiation: 'user_asked' })
    await $.tool.call({ tool: 'mcp__ccd_session__start_session', title: 'notes', prompt: 'list the importer notes again', initiation: 'user_asked' })
    await $.tool.call({ tool: 'mcp__ccd_session__start_session', title: 'later', prompt: 'tidy later', initiation: 'own_initiative' })
    const ui = await $.ui.mount({ plugin: 'pilot-mode', surface: 'desktop', component: 'AbovePrompt', props: { hasSurvey: false, isWorking: false, maxRows: 14, bodyColumns: 100, scroll: { offset: 0, bodyRows: 14 }, view: {} } } as never)
    const all = (await ui.findAll({ type: 'Text' })).map((x: any) => String(x.text))
    const lines = all.filter((x) => x.startsWith('🤖 '))
    const divider = all.findLastIndex((x) => /^─+$/.test(x))
    const own = all.findIndex((x) => /^1 (Opus|Sonnet) /.test(x))
    await ui.unmount()
    expect(lines.length).toBe(3) // two sessions with one title are two lines; the proposal card started nothing
    expect(lines[0]).toContain('🤖 pilot-mode:implementer · Sonnet 5.5 · ')
    expect(lines[0]).toContain(' tok')
    expect(lines[1]).toContain('🤖 notes · ')
    expect(lines[1]).toContain('tokens n/a')
    expect(lines[2]).toContain('🤖 notes · ')
    expect(divider > all.lastIndexOf(lines[2])).toBe(true)
    expect(own > divider).toBe(true) // this chat's model and effort rows sit under the divider
  })

  test('a helper line names the exact agent type, never the task description', () => {
    const at = (type: string, label: string | null) => ({ type, model: 'claude-sonnet-5-5', effort: 'medium', tokens: 5000, label })
    const lines = helperLines({ router: { helpers: [
      at('general-purpose', 'tidy the importer'), at('pilot-mode:explorer', 'look around'), at('Explore', 'find the config'),
      at('nested session', 'notes'), at('nested session', null),
    ] } } as never)
    expect(lines[0]).toBe('🤖 general-purpose · Sonnet 5.5 · Medium · 5k tok')
    expect(lines[1]).toBe('🤖 pilot-mode:explorer · Sonnet 5.5 · Medium · 5k tok')
    expect(lines[2]).toBe('🤖 Explore · Sonnet 5.5 · Medium · 5k tok')
    expect(lines[3]).toBe('🤖 notes · Sonnet 5.5 · Medium · 5k tok') // a nested session has no agent type: its own title
    expect(lines[4]).toBe('🤖 nested session · Sonnet 5.5 · Medium · 5k tok')
  })

  test('a spawn that names no agent type is listed as general-purpose, the type the Agent tool defaults to', async ($, on) => {
    const h = harness(on, { policy: 'auto', routing: false, judge: judge({ tier: 'T2' }), effortJudge: () => JSON.stringify({ model: 'sonnet', effort: 'low', why: 'small' }) })
    await h.submit($, 'tidy the importer notes')
    await h.step($, 'claude-opus-5-5')
    const spawned: any = await $.agent.spawn({ prompt: 'look around', description: 'look around' } as never)
    await h.step($, 'claude-sonnet-5-5', spawned.agentId)
    const ui = await $.ui.mount({ plugin: 'pilot-mode', surface: 'desktop', component: 'AbovePrompt', props: { hasSurvey: false, isWorking: false, maxRows: 14, bodyColumns: 100, scroll: { offset: 0, bodyRows: 14 }, view: {} } } as never)
    const all = (await ui.findAll({ type: 'Text' })).map((x: any) => String(x.text))
    await ui.unmount()
    expect(all.filter((x) => x.startsWith('🤖 ')).map((x) => x.split(' · ')[0])).toEqual(['🤖 general-purpose'])
  })

  test('a wide fan-out draws the newest lines and counts the rest', () => {
    const helpers = Array.from({ length: 11 }, (_, i) => ({ type: 'Explore', model: 'claude-haiku-5-5', effort: 'low', tokens: i * 1000, label: null }))
    const lines = helperLines({ router: { helpers } } as never)
    expect(lines.length).toBe(MAX_HELPER_LINES + 1)
    expect(lines[0]).toBe('+3 earlier')
    expect(lines[1]).toContain('· 3k tok')
    expect(lines.at(-1)).toContain('· 10k tok')
  })
})
