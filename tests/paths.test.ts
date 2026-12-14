// End to end: a session with no HOME writes under the user's own folder, never under "undefined".
import { describe, expect, test } from 'claude-code/testing'
import { harness, judge } from './harness.ts'

// The runner on Windows turns /home/u into C:\home\u.
const plain = (path: string) => path.replace(/\\/g, '/').replace(/^[A-Za-z]:/, '')

describe('paths: no HOME', () => {
  test('data and records go under USERPROFILE/.claude', async ($, on) => {
    const h = harness(on, { policy: 'auto', mode: 'auto', env: { CLAUDE_PLUGIN_DATA: '', OS: 'Windows_NT', USERPROFILE: '/home/u' }, judge: judge({ tier: 'T0', complexity: 'trivial', effort: 'low' }) })
    await h.submit($, 'where is the output folder written?')
    await h.step($)
    await h.complete($)
    const paths = Object.keys(h.writes).map(plain)
    expect(paths.filter((p) => p.includes('undefined'))).toEqual([])
    expect(paths.some((p) => p.startsWith('/home/u/.claude/plugins/data/pilot-mode/records/'))).toBe(true)
    // The guardian resolves the data folder on its own path, so check its writes too.
    expect(paths.some((p) => p.startsWith('/home/u/.claude/plugins/data/pilot-mode/guardian/'))).toBe(true)
  })
})
