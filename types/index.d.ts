// Pilot Mode's $.state contract: `view`, the read-only picture of the router and the guardian that the status bar draws
// (hooks/ui/publish.ts writes it). The UI keeps no other state: it has no controls.
//
// The contract is self-contained (claude plugin validate): the router's unions are written out here, and hooks/ui/view.ts
// imports its types from this file.

export type Effort = 'low' | 'medium' | 'high' | 'xhigh' | 'max'
export type Family = 'haiku' | 'sonnet' | 'opus'
export type Stage = 'lookup' | 'explore' | 'analyze' | 'plan' | 'plan-approved' | 'implement' | 'verify' | 'debug' | 'reconsider' | 'review' | 'repo-op' | 'complete'
export type GuardianMode = 'off' | 'observe' | 'recommend' | 'assist' | 'auto'
export type Level = 'normal' | 'optimize' | 'warning' | 'pause'

export type Mode = 'auto' | 'shadow' | 'off'
export type AgentStatus = 'running' | 'done' | 'failed'

export interface AgentSnap {
  tokens?: number | null        // every token its requests used so far; null when this session cannot see them (nested session)
  task?: string | null          // the task it was started for
  id: string
  type: string                  // the subagent type as spawned: pilot-mode:implementer, Explore, general-purpose
  model: string | null          // the model it runs on, after routing
  effort: Effort | null
  routed: boolean               // Pilot Mode changed its model or type
  explicit: boolean             // the spawn named a model: kept as given
  status: AgentStatus
  result: 'ok' | 'partial' | 'failed' | null // a validated worker report, where there is one
  workflow: { runId: string; index: number } | null
  label: string | null          // the spawn's description, for the workstream
  usd: number | null            // measured: the sum of its priced requests
  startedAt: number
}

export interface Ledger {
  requests: number
  byModel: Record<string, { usd: number; requests: number; tokens?: number }>
  cacheRead: number
  cacheWrite: number
  judgeUsd: number
  judgeCalls: number
  subagentUsd: number
  // Token totals (input + output + cache read + cache write), the figures the bar and details show. Optional: a snapshot
  // saved by an older version has none.
  tokens?: number
  judgeTokens?: number
  subagentTokens?: number
}

// One row of the last run's model usage: who asked (the session itself, one of its subagents, or Pilot Mode's judge calls),
// which model answered, and the tokens of each kind.
export interface LastRunRow {
  role: 'main' | 'subagent' | 'judge'
  model: string
  effort?: string | null          // the effort the request ran at (null for the judge)
  purposes?: string[]             // what this model's tool calls were for, one short word each, most used first
  requests: number
  input: number
  output: number
  cacheRead: number
  cacheWrite: number
}
// The last run: the requests of the session's latest turn, its subagents' and the judge calls that routed it.
// The last task, whole: every request since its task began (a prompt that continues a task stays in it), plus what the task
// did, as one word each, most used first.
export interface LastRunSnap { turnId: string | null; at: number; rows: LastRunRow[]; purposes?: string[] }

// Live savings against the session's starting model (hooks/lib/savings.ts). An estimate: the same tokens at other prices.
export interface SavingsSnap {
  baseline: Family | null
  netUsd: number                // negative while a switch's cache rewrite is paying back
  share: number | null          // net as a share of the baseline cost
  phase: 'none' | 'paying-back' | 'saving'
  baselineUsd: number
  actualUsd: number
  overheadUsd: number
  rewriteUsd: number
  requests: number
  rerouted: number
}

export interface RouterSnap {
  enabled: boolean              // config.json router v4
  killed: boolean               // PILOT_MODE_ROUTER=off
  activation: 'always' | 'picker' // config.json activation: Pilot Mode starts with the session, or only on the model ID in pickerModel
  active: boolean               // Pilot Mode is running in this session (always: yes, unless killed; picker: the model ID matches)
  mode: Mode                    // in effect for this session (config, env, provider guard, session selector)
  configMode: Mode              // before the session selector
  sessionMode: Mode | null      // the bar's selector, this session only
  policy: 'auto' | 'legacy'
  providerGuard: boolean
  provider: string
  learned?: { tasks: number; opusFirst: string[] } // this project's route memory: tasks seen, and kinds of task that start on Opus
  subagentsEverySession: boolean
  sessionModel: string | null   // the app's model for this session
  requested: { family: Family; model: string; effort: Effort; owner: string; reason: string; floor: string } | null
  held: { family: Family; effort: Effort } | null
  effective: { model: string | null; effort: Effort | null; at: number | null }
  deferredEffort: Effort | null // sent, but waits for new input before the API applies it
  verdict: { by: string; why: string; confidence: number | null } | null
  judging: boolean
  judgeDown: string[]           // judge kinds whose breaker is open
  breakers: { model: string; until: number; cls: string | null }[]
  inadequate: { shortfall: number; route: string } | null
  stage: Stage
  planMode: boolean
  review: { required: boolean; because: string[] }
  lastCheck: { command: string; passed: boolean } | null
  consult?: { episode: string; state: 'open' | 'verified_resolved' | 'recurred' | 'escalated' | 'unverified' | 'abandoned' } | null // the task's last ladder consult
  warm: Partial<Record<Family, { until: number; effort: Effort | null }>>
  ttlMs: number
  candidates: { route: string; eligibility: string; usd: number | null; why: string }[] // the last auto decision's, as recorded
  agents: AgentSnap[]
  helpers?: AgentSnap[]         // the ones the bar lists: this task's, any still running, and nested sessions
  ledger: Ledger
  lastRun?: LastRunSnap | null
  savings: SavingsSnap
}

export interface GuardSnap {
  enabled: boolean
  killed: boolean               // PILOT_MODE_GUARDIAN=off
  mode: GuardianMode
  everySession: boolean
  level: Level
  reasons: string[]
  outcomes: number
  sinceOutcome: { requests: number; usd: number }
  gates: { requests: number; usd: number }
  turnUsd: number | null
  checkpoint: { at: number; status: 'open' | 'closed'; sum: string; written: boolean } | null
  offer: { action: 'compact' | 'clear'; at: number; contextTokens: number; saves: string | null } | null
  restored: { from: string; at: number } | null
  paused: { at: number; reasons: string[] } | null
  continued: boolean
  last: { kind: string; at: number; why: string } | null
  hardPause: boolean
  autoCompact: boolean
  reduceOutputs: boolean
}

export interface UsageSnap {
  costUsd: number | null
  contextTokens: number | null
  window: number | null
  percent: number | null
  limits: { name: string; percent: number }[]
}

export type Tone = 'text' | 'dim' | 'route' | 'cyan' | 'effort' | 'guard' | 'warn' | 'error'
export type AlertKind = 'paused' | 'judge' | 'handoff' | 'compact' | 'warning' | 'cold' | 'limit' | 'restored'

export interface Alert {
  kind: AlertKind
  key: string                   // a dismissal is kept per key: the same alert does not come back, a new one does
  tone: Tone
  title: string
  line: string
  actions: ('continue' | 'compact' | 'handoff' | 'details' | 'settings')[]
}

export interface WorkflowStage { name: 'Discover' | 'Plan' | 'Build' | 'Verify' | 'Review'; state: 'done' | 'active' | 'failed' | 'required'; agents: AgentSnap[] }

export interface View {
  at: number
  routing: { label: string; tone: Tone; note: string | null; selectable: boolean }
  model: { name: string; family: Family | null; source: 'effective' | 'next' | 'app' | 'unknown' }
  effort: { name: string; level: Effort | null; source: 'effective' | 'next' | 'app' | 'unknown'; override: boolean }
  pending: string | null
  hold: string | null
  escalation: string | null
  context: { percent: number | null; tokens: number | null; window: number | null; level: 'ok' | 'high' | 'full' }
  cache: { state: 'warm' | 'cold' | 'unknown'; until: number | null; ttlMs: number; family: Family | null }
  cost: { session: number | null; turn: number | null }
  guardian: { glyph: string; tone: Tone; label: string; state: string; on: boolean }
  stage: string | null
  judge: { state: 'idle' | 'routing' | 'down'; line: string | null }
  alert: Alert | null
  why: string | null            // one short reason the route was chosen
  workflow: WorkflowStage[]
  router: RouterSnap
  guard: GuardSnap
  usage: UsageSnap
}

export interface Segment { key: string; text: string; tone: Tone; bold?: boolean; sep?: string }


declare module 'claude-code' {
  interface PluginState {
    'pilot-mode': { view: View | null; history: boolean }
  }
}
