// Nested sessions (hooks/lib/sessions.ts): what Pilot Mode adds to a start_session call, and what it leaves alone.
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
  test('adds a cheaper model and the judged effort', () => {
    expect(sessionArgs({}, pick)).toEqual({ model: 'claude-sonnet-5-5', effort: 'high' })
  })
  test('passes every effort, capped at the chat effort', () => {
    for (const effort of ['low', 'medium', 'high', 'xhigh', 'max'] as const) expect(sessionArgs({}, { ...pick, effort, chatEffort: 'max' })).toEqual({ model: 'claude-sonnet-5-5', effort })
    expect(sessionArgs({}, { ...pick, effort: 'max', chatEffort: 'medium' }).effort).toBe('medium')
  })
  test('keeps what the call names, and never names a model that is not cheaper', () => {
    expect(sessionArgs({ model: 'x', effort: 'low' }, pick)).toEqual({})
    expect(sessionArgs({}, { ...pick, model: 'opus' })).toEqual({ effort: 'high' })
    expect(sessionArgs({}, { ...pick, model: 'opus', parent: 'sonnet', effort: null })).toEqual({})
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
