// The text of the /pilot-mode subcommands. Pure functions of the view model: no engine call, so tests run them directly.
// register-ui.tsx reads the engine facts (config.json, the plugin version, the home folder) and passes them in.
import type { View } from '../../types/index.d.ts'

export type Facts = {
  folded?: boolean // the bar's Hide button was pressed: only the model line shows
  version: string
  root: string
  home: string | null
  config: Record<string, unknown>   // the shipped config.json
  env: Record<string, string | null> // PILOT_MODE_* values
}

// The subcommands, in the order /pilot-mode help lists them. `aliases` answer the same way.
export const SUBCOMMANDS: { name: string; aliases: string[]; line: string }[] = [
  { name: 'status', aliases: [''], line: 'the bar as text' },
  { name: 'details', aliases: ['stats'], line: 'routing, workflow, guardian and usage as text' },
  { name: 'on', aliases: [], line: 'turn routing on for this session' },
  { name: 'off', aliases: [], line: 'turn routing off for this session: your model and effort run as set' },
  { name: 'setup', aliases: [], line: 'check that Pilot Mode is on, and show the next step' },
  { name: 'settings', aliases: [], line: 'the effective settings and where each comes from' },
  { name: 'debug', aliases: [], line: 'a report to paste in a bug issue, with no prompt text' },
  { name: 'fable', aliases: [], line: 'let subagents use Fable when a task needs it: fable on | off' },
  { name: 'keepwarm', aliases: [], line: 'keep a big chat\'s cache warm: keepwarm <hours> | off' },
  { name: 'learn', aliases: [], line: 'run a learning pass now: learn | learn status' },
  { name: 'learned', aliases: ['insights'], line: 'what Pilot Mode learned from your use: learned | learned reset' },
  { name: '<model>', aliases: [], line: 'keep the chat on a model for the whole session: sonnet | opus | haiku (the newest of it), or a full id of one (not Fable)' },
  { name: 'help', aliases: ['commands'], line: 'this list and what Pilot Mode changes' },
]

export function parse(args: unknown): { sub: string; rest: string } {
  const s = String(args ?? '').trim()
  const i = s.search(/\s/)
  return i < 0 ? { sub: s.toLowerCase(), rest: '' } : { sub: s.slice(0, i).toLowerCase(), rest: s.slice(i + 1).trim() }
}

// resolve returns the subcommand's canonical name, or null for a word we do not know.
export function resolve(sub: string): string | null {
  for (const c of SUBCOMMANDS) if (c.name === sub || c.aliases.includes(sub)) return c.name
  return null
}

export function usageLine(): string {
  return `/pilot-mode [${SUBCOMMANDS.map((c) => c.name).join('|')}]`
}

// helpRows: one aligned line for each command. The column is as wide as the longest label, so no label runs into its text.
function helpRows(): string[] {
  const rows: [string, string][] = [
    ...SUBCOMMANDS.map((c): [string, string] => [`  /pilot-mode ${c.name === 'status' ? '' : c.name}`.trimEnd(), c.line]),
    ['  /pilot-mode:usage [--trace]', 'model calls, tokens, cache use and token totals'],
  ]
  const width = Math.max(...rows.map(([label]) => label.length)) + 2
  return rows.map(([label, line]) => label.padEnd(width) + line)
}

export function helpText(): string {
  return [
    'Pilot Mode picks the effort for each prompt, and the models of its subagents. It changes your chat\'s model only when you ask: /pilot-mode opus.',
    '',
    'Commands:',
    ...helpRows(),
    '',
    'The bar: model · effort · context · cache time left · session cost, then why it was chosen.',
    'While Pilot Mode is on, your /model or /effort pick lasts for one task (your next prompt, until its reply is done).',
    '  Then the chat goes back to the model it had and Pilot Mode sets the effort again. /pilot-mode off makes picks stick.',
    'One prompt\'s effort: say "use max effort" or "effort: low".',
    'Shorter replies: /output-style pilot-mode:Concise. After /clear, a follow-up restores the task checkpoint.',
    'Before a long break: /compact. Fold the bar to one line: its Hide button. No bar at all: PILOT_MODE_UI=off.',
  ].join('\n')
}

export function unknownText(sub: string): string {
  return `Unknown subcommand "${sub.slice(0, 40)}". ${usageLine()}`
}

const yes = (b: boolean) => (b ? 'yes' : 'no')
const home = (s: string, h: string | null) => (h && s.startsWith(h) ? `~${s.slice(h.length)}` : s)

// setupText: a checklist with the live answer for each step, and the one next step.
export function setupText(v: View, f: Facts): string {
  const r = v.router
  const picker = String(f.config.pickerModel ?? 'claude-sonnet-5-5[1m]')
  const lines = ['Pilot Mode setup', '', `✓ The mod is loaded (version ${f.version}).`]
  if (!r.enabled) lines.push('✗ The router is off in config.json (router is not "v4"). Pilot Mode does not route.')
  else if (r.killed) lines.push('✗ PILOT_MODE_ROUTER=off is set. Unset it to route.')
  else lines.push('✓ The router is enabled.')
  if (r.activation === 'always') lines.push('✓ Pilot Mode starts with every session (activation: always).')
  else lines.push(r.active
    ? `✓ This session runs on the Pilot Mode model (${picker}).`
    : `✗ This session runs on ${r.sessionModel ?? 'an unknown model'}, so Pilot Mode is idle (activation: picker).`)
  lines.push(r.mode === 'off' ? '✗ Routing is off for this session. Run /pilot-mode on.' : `✓ Routing mode: ${r.mode}.`)
  lines.push(f.env.PILOT_MODE_UI === 'off' ? '• The bar is hidden (PILOT_MODE_UI=off).' : f.folded ? '• The bar is folded to one line. Click the line to show everything.' : '✓ The bar is shown above the prompt.')
  lines.push('')
  if (!r.active) {
    lines.push('Next step: set "activation": "always" in config.json so Pilot Mode starts with every session.',
      `Or start Claude Code on the Pilot Mode model (picker mode, needs a Claude Code build that keeps the suffix): claude --model '${picker}'`)
  } else if (r.mode === 'off') {
    lines.push('Next step: /pilot-mode on')
  } else {
    lines.push('Nothing to do. Send a prompt, and the bar shows the route. /pilot-mode help lists the commands.')
  }
  lines.push('Optional: /output-style pilot-mode:Concise for shorter replies.')
  return lines.join('\n')
}

// settingsText: the values in force and where they come from. It names the way to change each one.
export function settingsText(v: View, f: Facts): string {
  const r = v.router, g = v.guard, c = f.config
  const row = (k: string, val: unknown, how: string) => `  ${k.padEnd(27)}${String(val).padEnd(24)}${how}`
  const modeHow = r.sessionMode ? '/pilot-mode on|off (this session)' : r.killed ? 'PILOT_MODE_ROUTER' : 'config.json or /plugin configure'
  return [
    'Pilot Mode settings',
    '',
    row('routing mode', r.mode, modeHow),
    row('policy', r.policy, 'config.json: policy'),
    row('main chat model', 'never changed', '/model picks one task while Pilot Mode is on'),
    row('subagents, every session', yes(r.subagentsEverySession), 'config.json: subagentsEverySession'),
    row('activation', r.activation, 'config.json: activation (always or picker)'),
    row('picker model', c.pickerModel ?? 'claude-sonnet-5-5[1m]', 'config.json: pickerModel (picker mode only)'),
    row('review policy', c.reviewPolicy ?? 'risk', 'config.json: reviewPolicy'),
    row('default path', c.defaultPath ?? 'direct', 'config.json: defaultPath'),
    row('max concurrency', c.maxConcurrency ?? 1, 'config.json: maxConcurrency'),
    row('guardian', `${g.mode}${g.killed ? ' (killed by env)' : ''}`, 'config.json: guardian.mode, PILOT_MODE_GUARDIAN'),
    row('hard pause', yes(g.hardPause), 'config.json: guardian.hardPause'),
    row('auto compact', yes(g.autoCompact), 'config.json: guardian.autoCompact'),
    row('bar', f.env.PILOT_MODE_UI === 'off' ? 'hidden' : f.folded ? 'folded to one line' : 'shown', 'PILOT_MODE_UI=off hides it'),
    '',
    'To override a default for good, put a config.json in the plugin data directory, or run /plugin configure pilot-mode@pilot-mode.',
  ].join('\n')
}

// debugText: a report for a bug issue. It holds state and settings, and never a prompt, a path outside the home
// folder, or a key.
export function debugText(v: View, f: Facts, now: number): string {
  const r = v.router, g = v.guard
  const age = (t: number | null) => (t ? `${Math.max(0, Math.round((now - t) / 1000))}s ago` : 'never')
  return [
    'Pilot Mode debug. Paste this in your issue. It holds no prompt text.',
    '',
    `version          ${f.version}`,
    `plugin root      ${home(f.root, f.home)}`,
    `session model    ${r.sessionModel ?? 'unknown'}`,
    `active           ${yes(r.active)} (activation ${r.activation})`,
    `enabled / killed ${yes(r.enabled)} / ${yes(r.killed)}`,
    `mode             ${r.mode} (config ${r.configMode}, session ${r.sessionMode ?? 'none'})`,
    `policy           ${r.policy}`,
    `provider         ${r.provider}${r.providerGuard ? ' (guard on)' : ''}`,
    `route requested  ${r.requested ? `${r.requested.family}/${r.requested.effort} by ${r.requested.owner}: ${r.requested.reason}` : 'none'}`,
    `route effective  ${r.effective.model ?? 'unknown'} / ${r.effective.effort ?? 'unknown'} (${age(r.effective.at)})`,
    `judge            ${v.judge.state}${r.judgeDown.length ? `, down: ${r.judgeDown.join(', ')}` : ''}`,
    `breakers         ${r.breakers.length ? r.breakers.map((b) => `${b.model}${b.cls ? ` (${b.cls})` : ''}`).join(', ') : 'none'}`,
    `plan mode        ${yes(!!r.planMode)}`,
    `stage            ${r.active ? (r.stage ?? 'none') : 'idle'}`,
    `guardian         ${g.mode}, level ${g.level}${g.paused ? ', PAUSED' : ''}${g.killed ? ', killed by env' : ''}`,
    `context          ${v.context.percent === null ? 'unknown' : `${Math.round(v.context.percent)}%`} (${v.context.level})`,
    `cache            ${v.cache.state}`,
    `calls            ${r.ledger.requests}`,
    `env              ${Object.entries(f.env).filter(([, val]) => val !== null).map(([k, val]) => `${k}=${val}`).join(' ') || 'none set'}`,
  ].join('\n')
}
