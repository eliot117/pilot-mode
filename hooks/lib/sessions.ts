// Nested sessions (the desktop app's start_session tool). The chat starts them; Pilot Mode asks for one when the
// judge says the work is its own long strand, and picks the model and effort the new session starts with.
import type { Effort, Family } from './types.ts'
import { EFFORTS } from './types.ts'
import { LATEST } from './latest.ts'

export const SESSION_TOOL = 'mcp__ccd_session__start_session'

export const OWN_SESSION_RULE = `
Also add "ownSession": true to the JSON only when the message starts a long strand of work of its own that deserves a separate session: many rounds, apart from what this session is doing. Otherwise leave it out.`

export const NEST_NOTE = '[Pilot Mode: this work reads as its own long-running strand. If you have a tool that starts a separate session (start_session), follow your rules for it and start or propose a nested session with a self-contained brief. Leave its model and effort out: Pilot Mode picks them. Without such a tool, keep the work here.]'

const RANK: (Family | 'fable')[] = ['haiku', 'sonnet', 'opus', 'fable']

// sessionBrief: the text to judge, or null when this call takes no model or effort: a fork keeps the chat's, a cloud
// session or a saved environment brings its own, and an offer or a proposal id carries no brief.
export function sessionBrief(input: Record<string, unknown>): string | null {
  if (input.context === 'fork' || input.target === 'cloud' || input.preset || input.proposal_id) return null
  return typeof input.prompt === 'string' && input.prompt.trim() ? input.prompt : null
}

// sessionArgs: what to add to the call. What the call already names stays. The app takes a model and an effort at or
// below the chat's own, so both are capped there. The model is always named, also when it is the chat's family: with no
// model the app may use the person's cheaper default subagent model. A Fable chat ranks above opus, and no pick is Fable.
export function sessionArgs(input: Record<string, unknown>, pick: { model: Family | null; parent: Family | 'fable' | null; effort: Effort | null; chatEffort: Effort | null; chatModel?: string | null }): { model?: string; effort?: Effort } {
  const out: { model?: string; effort?: Effort } = {}
  if (!input.model && pick.model && pick.parent) {
    const family = RANK[Math.min(RANK.indexOf(pick.model), RANK.indexOf(pick.parent))]
    // The chat's own family keeps the chat's exact version, without a context suffix such as [1m].
    const own = family === pick.parent && pick.chatModel?.startsWith('claude-') ? pick.chatModel.replace(/\[.*$/, '') : null
    out.model = own ?? LATEST[family as Family]
  }
  if (!input.effort && pick.effort) out.effort = pick.chatEffort && EFFORTS.indexOf(pick.effort) > EFFORTS.indexOf(pick.chatEffort) ? pick.chatEffort : pick.effort
  return out
}
