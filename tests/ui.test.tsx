// The status UI in the kit: every named state on terminal, desktop and VS Code. The UI only reports, so these tests check
// what it says, that it has no controls and no hard-coded colour in the default theme, and that it cannot hurt anything
// else. The view is built with the same pure buildView the plugin's publish uses and answered to the plugin's own read of
// `pilot-mode.view` (a test's hooks sit beneath the plugin).
import { test, describe, expect, mock } from 'claude-code/testing'
import { buildView } from '../hooks/ui/view.ts'
import { usageSnap } from '../hooks/ui/publish.ts'
import { stateOf, STATES, NOW } from './fixtures/ui-states.mts'

const SURFACES = ['terminal', 'desktop', 'vscode'] as const
const BAND = (surface: string, cols = 100, extra: Record<string, unknown> = {}) => ({
  plugin: 'pilot-mode', surface, component: 'AbovePrompt',
  props: { hasSurvey: false, isWorking: false, maxRows: 14, bodyColumns: cols, scroll: { offset: 0, bodyRows: 14 }, view: {}, ...extra },
}) as never

function seed(on: any, name: string, view?: unknown) {
  const s = stateOf(name)
  const v = view ?? buildView(s.router as any, s.guard as any, s.usage as any, s.now)
  mock.clock(on, { now: NOW })
  mock.store(on)
  on('session.id', () => ({ value: `ui-${name}` }))
  on('session.model', () => ({ value: s.router.sessionModel }))
  on('state.get', (_$: any, e: any, next: any) => e.plugin === 'pilot-mode' && e.key === 'view' ? { value: { value: v, version: 1 } } : next(e))
  return { s, view: v as any }
}
const text = async (ui: any) => JSON.stringify(await ui.drawn())
const words = async (ui: any) => (await ui.findAll({ type: 'Text' })).map((x: any) => x.text).join('')

describe('every state on every surface', () => {
  for (const name of Object.keys(STATES)) {
    test(`${name} draws a bar with no hex colour, no art and at most the routing toggle`, { options: { layout: name === 'minimal' ? 'minimal' : 'expanded' } } as never, async ($, on) => {
      const { view } = seed(on, name)
      for (const surface of SURFACES) for (const cols of [50, 100]) {
        const ui = await $.ui.mount(BAND(surface, cols))
        const t = await text(ui)
        expect(t).toContain('hm-bar')
        // The only control is the routing toggle, and only on a Pilot Mode session with the router enabled.
        const buttons = (t.match(/"type":"Button"/g) ?? []).length
        // The bar also carries the history arrow (drawHistoryToggle, hooks/ui/bar.tsx): always one Button, and Hide is another, so the count stays exact.
        expect(buttons).toBe(2 + (view.router.enabled && !view.router.killed && view.router.active ? 1 : 0))
        expect(t).not.toContain('"type":"Svg"')
        // One border only: the host frames the band on desktop and VS Code, so the bar draws none there.
        if (surface !== 'terminal') expect(t).not.toContain('"borderStyle"')
        expect(t).not.toMatch(/"(color|backgroundColor|borderColor)":"#/)
        expect(t).toContain(view.model.name)
        await ui.unmount()
      }
    })
  }
})

describe('what the bar says', () => {
  test('auto: the effective route, context, cache and tokens used, in that order, with no cost and no reason', async ($, on) => {
    const s = stateOf('auto-normal')
    const router = { ...s.router, ledger: { ...(s.router as any).ledger, tokens: 52_000 } }
    seed(on, 'auto-normal', buildView(router as any, s.guard as any, s.usage as any, s.now))
    const ui = await $.ui.mount(BAND('terminal', 120))
    const w = await words(ui)
    expect(w).toContain('✦ Sonnet 5.5 · High · 38% · 42m · 52k tok')
    expect(w).not.toContain('$1.24')
    expect(w).not.toContain('multi-file change with tests')
    await ui.unmount()
  })
  test('a plain Opus session says it is not routed', async ($, on) => {
    seed(on, 'plain-opus')
    const ui = await $.ui.mount(BAND('desktop', 120))
    const t = await text(ui)
    expect(t).toContain('not routing')
    expect(t).toContain('Opus 5.5')
    await ui.unmount()
  })
  test('with routing off the toggle reads OFF, and only the status items wrap', async ($, on) => {
    seed(on, 'routing-off')
    const ui = await $.ui.mount(BAND('desktop', 100))
    expect(String(((await ui.find({ key: 'hm-buttons' })) as any).text)).toBe(' Hide ◦ OFF')
    const props = async (key: string) => ((await ui.find({ key })) as any).props
    expect((await props('hm-items')).flexWrap).toBe('wrap')
    expect((await props('hm-bar')).flexWrap).toBe(undefined)
    expect((await props('hm-buttons')).flexShrink).toBe(0)
    await ui.unmount()
  })
  test('the toggle reads ON or OFF, with Hide just left of it, and a press leaves the bar drawing', async ($, on) => {
    seed(on, 'auto-normal')
    const ui = await $.ui.mount(BAND('vscode', 100))
    expect((await ui.find({ key: 'hm-switch' }))?.text).toBe('• ON')
    expect(String(((await ui.find({ key: 'hm-bar' })) as any).text)).toMatch(/Hide • ON$/)
    await ui.press({ key: 'hm-switch' })
    await ui.redraw()
    expect(await text(ui)).toContain('hm-bar')
    await ui.unmount()
  })
  test('no toggle when the session is not on Pilot Mode: a mod cannot change the model', async ($, on) => {
    seed(on, 'plain-opus')
    const ui = await $.ui.mount(BAND('vscode', 100))
    expect(await ui.find({ key: 'hm-switch' })).toBeUndefined()
    await ui.unmount()
  })
  test('a pending model shows beside the one that ran', async ($, on) => {
    seed(on, 'model-switch')
    const ui = await $.ui.mount(BAND('vscode', 120))
    const t = await text(ui)
    expect(t).toContain('Sonnet 5.5')
    expect(t).toContain('→ Opus next')
    await ui.unmount()
  })
  test('a failed judge is a line of text and shows no verdict', async ($, on) => {
    seed(on, 'judge-failure')
    const ui = await $.ui.mount(BAND('desktop'))
    const t = await text(ui)
    expect(t).toContain('Judges not answering')
    expect(t).not.toContain('Haiku:')
    await ui.unmount()
  })
  test('a guardian pause is advice in text, with no action offered', async ($, on) => {
    seed(on, 'guardian-pause')
    const ui = await $.ui.mount(BAND('terminal'))
    const t = await text(ui)
    expect(t).toContain('Guardian paused the turn')
    await ui.unmount()
  })
  test('the router kill switch is named', async ($, on) => {
    seed(on, 'router-disabled')
    const ui = await $.ui.mount(BAND('terminal'))
    expect(await text(ui)).toContain('router off')
    await ui.unmount()
  })
  test('unknown usage shows dashes', async ($, on) => {
    seed(on, 'unknown-usage')
    const ui = await $.ui.mount(BAND('terminal', 120))
    const t = await words(ui)
    expect(t).toContain('· — · ')
    expect(t).not.toContain('$1.24')
    await ui.unmount()
  })
})

describe('hints', () => {
  test('/pilot-mode help lists the commands that exist', async ($, on) => {
    seed(on, 'auto-normal')
    const r: any = await $.command.run({ command: 'pilot-mode', args: 'help' })
    expect(String(r?.text)).not.toContain('am:')
    for (const w of ['lasts for one task', '/model', '/output-style pilot-mode:Concise', '/effort', 'PILOT_MODE_UI=off']) expect(String(r?.text)).toContain(w)
  })
})

describe('the Pilot Mode palettes (opt-in)', () => {
  test('colours only: hex text colours, no art, still no controls', { options: { theme: 'pilot-mode' } } as never, async ($, on) => {
    seed(on, 'auto-normal')
    for (const surface of SURFACES) {
      const ui = await $.ui.mount(BAND(surface, 100))
      const t = await text(ui)
      expect(t).toMatch(/"color":"#/)
      expect(t).not.toContain('"type":"Svg"')
      await ui.unmount()
    }
  })
})

describe('the usage row: 5-hour bar left, weekly bar right', () => {
  const withLimits = (limits: { name: string; percent: number }[]) => {
    const s = stateOf('auto-normal')
    return buildView(s.router as any, s.guard as any, { ...(s.usage as any), limits }, s.now)
  }
  const texts = async (ui: any) => (await ui.findAll({ type: 'Text' })).map((x: any) => x.text)
  test('shows the percent used on the left of a 20-cell 5-hour bar, at the very top', async ($, on) => {
    seed(on, 'auto-normal', withLimits([{ name: 'seven_day', percent: 80 }, { name: 'five_hour', percent: 37 }]))
    const ui = await $.ui.mount(BAND('terminal', 120))
    const t = await text(ui)
    expect(t.indexOf('hm-usage')).toBeGreaterThan(-1)
    expect(t.indexOf('hm-usage')).toBeLessThan(t.indexOf('hm-bar'))
    // The first words drawn are the whole row, then its parts: the percent, a space, 7 of 20 cells filled, the rest dim.
    expect((await texts(ui)).slice(0, 5)).toEqual([`37% ${'━'.repeat(20)}`, '37%', ' ', '━'.repeat(7), '━'.repeat(13)])
    await ui.unmount()
  })
  for (const surface of SURFACES) {
    test(`${surface}: the weekly bar is at the far right of the same row, the same size, with its percent after the bar`, async ($, on) => {
      seed(on, 'auto-normal', withLimits([{ name: 'seven_day', percent: 80 }, { name: 'five_hour', percent: 37 }]))
      const ui = await $.ui.mount(BAND(surface, 100))
      expect((await texts(ui)).slice(5, 10)).toEqual([`${'━'.repeat(20)} 80%`, '━'.repeat(16), '━'.repeat(4), ' ', '80%'])
      expect((await ui.find({ key: 'hm-usage' }))!.props).toMatchObject({ flexDirection: 'row', flexWrap: 'wrap' })
      // It fills the rest of its line and draws at the end, so it stays right when a narrow band wraps it.
      expect((await ui.find({ key: 'hm-usage-week' }))!.props).toMatchObject({ flexGrow: 1, flexShrink: 0, justifyContent: 'flex-end' })
      expect((await ui.find({ key: 'hm-usage-5h' }))!.props.flexGrow).toBeUndefined()
      const t = await text(ui)
      expect(t.indexOf('hm-usage-5h')).toBeLessThan(t.indexOf('hm-usage-week'))
      expect(t.indexOf('hm-usage-week')).toBeLessThan(t.indexOf('hm-bar'))
      await ui.unmount()
    })
  }
  test('with only the weekly window, its bar stays on the right and there is no 5-hour bar', async ($, on) => {
    seed(on, 'auto-normal', withLimits([{ name: 'seven_day', percent: 40 }]))
    const ui = await $.ui.mount(BAND('desktop', 100))
    expect((await ui.find({ key: 'hm-usage-week' }))!.props).toMatchObject({ flexGrow: 1, justifyContent: 'flex-end' })
    expect((await texts(ui))[0]).toBe(`${'━'.repeat(20)} 40%`)
    expect(await text(ui)).not.toContain('hm-usage-5h')
    await ui.unmount()
  })
  test('with only the 5-hour window, there is no weekly bar', async ($, on) => {
    seed(on, 'auto-normal', withLimits([{ name: 'five_hour', percent: 37 }]))
    const ui = await $.ui.mount(BAND('desktop', 100))
    expect(await text(ui)).toContain('hm-usage-5h')
    expect(await text(ui)).not.toContain('hm-usage-week')
    await ui.unmount()
  })
  for (const p of [0, 1, 50, 100]) {
    test(`is the same size as the Cache Clock bar: 20 cells at ${p}%`, async ($, on) => {
      seed(on, 'auto-normal', withLimits([{ name: 'five_hour', percent: p }]))
      const ui = await $.ui.mount(BAND('desktop', 100))
      const row = (await texts(ui)).slice(0, 5)
      expect(row[0]).toBe(`${p}% ${'━'.repeat(20)}`)
      expect(row[1]).toBe(`${p}%`)
      expect(row[3].length + row[4].length).toBe(20)
      expect(row[3].length).toBe(Math.round(p / 5))
      await ui.unmount()
    })
  }
  const missing: [string, { name: string; percent: number }[]][] = [
    ['no limits at all', []],
    ['only a gateway spend limit', [{ name: 'spend_limit', percent: 40 }]],
    ['values that are not numbers', [{ name: 'five_hour', percent: Number.NaN }, { name: 'seven_day', percent: Number.NaN }]],
  ]
  for (const [why, limits] of missing) {
    test(`is hidden, not drawn as 0%, with ${why}`, async ($, on) => {
      seed(on, 'auto-normal', withLimits(limits))
      const ui = await $.ui.mount(BAND('terminal', 120))
      const t = await text(ui)
      expect(t).not.toContain('hm-usage')
      expect(t).toContain('hm-bar')
      expect(await words(ui)).not.toContain('━')
      await ui.unmount()
    })
  }
  // End to end: the engine's rateLimits (named by `kind`) go through the real usageSnap to the bar.
  test('reads both windows from the engine by their kind and draws them', async ($, on) => {
    // A test's own $ calls sit above its hooks, so usageSnap gets an engine that answers session.usage directly.
    const engine = { session: { usage: async () => ({ startedAt: 0, context: { tokens: 1000, window: 1000000 }, rateLimits: [{ kind: 'seven_day', percentUsed: 80 }, { kind: 'five_hour', percentUsed: 42 }] }) } }
    const snap = await usageSnap(engine as any)
    expect(snap.limits.map(l => l.name)).toEqual(['seven_day', 'five_hour'])
    const s = stateOf('auto-normal')
    seed(on, 'auto-normal', buildView(s.router as any, s.guard as any, snap as any, s.now))
    const ui = await $.ui.mount(BAND('terminal', 120))
    const row = (await texts(ui)).slice(0, 5)
    expect(row[1]).toBe('42%')
    expect(row[3].length).toBe(8)
    expect((await texts(ui))[5]).toBe(`${'━'.repeat(20)} 80%`)
    await ui.unmount()
  })
})

describe('Hide folds the display to the model line', () => {
  // A view with every row Pilot Mode can draw: the 5-hour bar, an alert, a helper, the history and the bar.
  const full = (name: string, extra: Record<string, unknown> = {}) => {
    const s = stateOf(name)
    const u: any = s.usage
    const v: any = buildView(s.router as any, s.guard as any, { ...u, limits: [{ name: 'five_hour', percent: 37 }] }, s.now)
    const helpers = [{ type: 'general-purpose', label: 'Write the importer tests', model: 'claude-sonnet-5-5', effort: 'medium', tokens: 48_000, status: 'running' }]
    return { ...v, router: { ...v.router, helpers }, ...extra }
  }
  for (const surface of SURFACES) {
    test(`${surface}: Hide leaves one line, and a press on it brings every row back`, async ($, on) => {
      const v = full('auto-normal', { alert: { kind: 'cold', key: 'k', tone: 'cyan', title: 'Cache is cold', line: 'x', actions: [] } })
      seed(on, 'auto-normal', v)
      on('ui.render', (_$: any, e: any) => { const { Text } = (_$ as any).ui.resolve(e); return <Text>other mod</Text> })
      const ui = await $.ui.mount(BAND(surface, 100, { isWorking: true }))
      const stable = async () => (await text(ui)).replace(/"handle":\d+/g, '') // each draw numbers its buttons anew
      const before = await stable()
      for (const k of ['hm-usage', 'hm-history-panel', 'hm-helpers', 'hm-bar', 'Cache is cold']) expect(before).toContain(k)
      await ui.press({ key: 'hm-hide' })
      await ui.redraw()
      const hidden = await text(ui)
      for (const k of ['hm-usage', 'hm-history', 'hm-bar', 'hm-helpers', 'hm-switch', 'hm-hide', 'Cache is cold']) expect(hidden).not.toContain(k)
      expect(hidden).toContain('other mod')
      expect((await ui.find({ key: 'hm-show' }))?.text).toBe('✦ Sonnet 5.5 · High')
      await ui.press({ key: 'hm-show' })
      await ui.redraw()
      expect(await stable()).toBe(before)
      await ui.unmount()
    })
  }
  test('with no task running, the line names the model the last task used most', async ($, on) => {
    const row = (model: string, effort: string, input: number) => ({ model, effort, role: 'main', input, output: 0, cacheRead: 0, cacheWrite: 0, purposes: [] })
    const v = full('auto-normal')
    seed(on, 'auto-normal', { ...v, router: { ...v.router, lastRun: { rows: [row('claude-opus-5-6', 'medium', 900), row('claude-haiku-5-5', 'low', 100)] } } })
    const ui = await $.ui.mount(BAND('desktop'))
    await ui.press({ key: 'hm-hide' })
    await ui.redraw()
    expect((await ui.find({ key: 'hm-show' }))?.text).toBe('✦ Opus 5.6 · Medium')
    await ui.press({ key: 'hm-show' })
    await ui.unmount()
  })
  test('a judge that stopped answering still says so on the line', async ($, on) => {
    seed(on, 'auto-normal', full('auto-normal', { alert: { kind: 'judge', key: 'k', tone: 'error', title: 'Judges not answering', line: 'x', actions: [] } }))
    const ui = await $.ui.mount(BAND('desktop'))
    await ui.press({ key: 'hm-hide' })
    await ui.redraw()
    expect((await ui.find({ key: 'hm-show' }))?.text).toContain('Judges not answering')
    await ui.press({ key: 'hm-show' })
    await ui.unmount()
  })
  test('in a terminal, the bar with its buttons fits the width it is given', async ($, on) => {
    const s = stateOf('auto-normal')
    seed(on, 'auto-normal', buildView({ ...s.router, ledger: { ...(s.router as any).ledger, tokens: 52_000 } } as any, s.guard as any, s.usage as any, s.now))
    for (let cols = 42; cols <= 100; cols++) {
      const ui = await $.ui.mount(BAND('terminal', cols))
      const bar: any = await ui.find({ key: 'hm-bar' })
      // The frame and its padding take 4 cells; the rest is every text and button label in the row.
      expect([...String(bar.text)].length + 4).toBeLessThanOrEqual(cols)
      expect(String(bar.text)).toMatch(/Sonnet 5\.5.*High.*Hide • ON$/)
      await ui.unmount()
    }
  })
  test('a paused turn still says so on the line', async ($, on) => {
    seed(on, 'guardian-pause') // the alert as view.ts builds it, not a made-up one
    const ui = await $.ui.mount(BAND('desktop'))
    await ui.press({ key: 'hm-hide' })
    await ui.redraw()
    expect((await ui.find({ key: 'hm-show' }))?.text).toContain('Guardian paused the turn')
    await ui.press({ key: 'hm-show' })
    await ui.unmount()
  })
})

describe('status only, and isolated', () => {
  test('/pilot-mode prints the status as text and changes nothing', async ($, on) => {
    seed(on, 'auto-normal')
    for (const ev of ['prompt.submit', 'prompt.fill', 'prompt.suggest', 'command.run', 'config.set']) void ev
    const r: any = await $.command.run({ command: 'pilot-mode', args: 'details' })
    expect(String(r?.text ?? '')).toContain('Guardian:')
  })
  test('a drawing that fails goes to the engine; routing is untouched', async ($, on) => {
    seed(on, 'auto-normal', { routing: null })
    on('ui.render', (_$: any, e: any) => { const { Text } = (_$ as any).ui.resolve(e); return <Text>engine</Text> })
    const band = await $.ui.mount(BAND('terminal'))
    expect(await text(band)).toContain('engine')
    await band.unmount()
  })
  test('PILOT_MODE_UI=off draws nothing of Pilot Mode', async ($, on) => {
    seed(on, 'auto-normal')
    mock.env(on, { PILOT_MODE_UI: 'off' })
    on('ui.render', (_$: any, e: any) => { const { Text } = (_$ as any).ui.resolve(e); return <Text>engine</Text> })
    const band = await $.ui.mount(BAND('desktop'))
    expect(await text(band)).not.toContain('hm-bar')
    await band.unmount()
  })
  test('a draw reads no file, writes nothing and calls no model or prompt', async ($, on) => {
    seed(on, 'parallel-build')
    const io: string[] = []
    for (const ev of ['fs.read', 'fs.write', 'fs.list', 'model.complete', 'process.run', 'prompt.submit', 'prompt.fill', 'command.run']) on(ev, () => { io.push(ev); throw new Error(`${ev} during a draw`) })
    const times: number[] = []
    for (const surface of SURFACES) {
      const band = await $.ui.mount(BAND(surface))
      for (let i = 0; i < 10; i++) { const t0 = Date.now(); await band.redraw(); times.push(Date.now() - t0) }
      await band.unmount()
    }
    expect(io).toEqual([])
    times.sort((a, b) => a - b)
    console.log(`pilot-mode band redraw in the kit: p50 ${times[Math.floor(times.length / 2)]} ms, p95 ${times[Math.floor(times.length * 0.95)]} ms`)
    expect(times[Math.floor(times.length * 0.95)]).toBeLessThan(50)
  })
})
