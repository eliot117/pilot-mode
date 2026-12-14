// The Fable route. Fable costs twice Opus, so it is off until the person allows it for a chat with
// `/pilot-mode fable on`. Even then it is only ever a subagent's model: the main chat's model is never set here.
// "Needed" is the routing judge's own Fable verdict on the current task (policy auto). Pure: no `$`, no state.
import type { Effort, Risk } from './types.ts'
import { maxEffort } from './effort.ts'
import { readOnlyTask } from './subagents.ts'

// The agent types the mod may move to Fable by itself: the ones that do the hard work of a task.
export const FABLE_AGENTS = ['general-purpose', 'pilot-mode:architect']

export const FABLE_NOTE = '[Pilot Mode] This task was judged to need Fable, and the person allowed it for this chat (/pilot-mode fable). ' +
  'Keep your own model. Hand the hardest part to ONE subagent: subagent_type "general-purpose", no model named, ' +
  'spawned before any other. Pilot Mode runs that one on Fable. Give it a full brief: the goal, the files, the ' +
  'constraints and what done looks like. Check its result before you use it. Do the rest yourself.'

export function fableNeeded(last: { need: { model: string } | null; taskId: string } | null, taskId: string | undefined): boolean {
  return !!taskId && last?.taskId === taskId && last.need?.model === 'fable'
}

// fableSpawn: whether this spawn moves to Fable, and at which effort. A named model is the caller's choice, a
// workflow picks its own, read-only work does not need it, and one task gets one Fable subagent from the mod.
export function fableSpawn(i: {
  allowed: boolean; last: { need: { model: string; effort: Effort } | null; taskId: string } | null; taskId: string | undefined
  usedTask: string | null; type: string; explicitModel?: string; workflow?: boolean; prompt: string; risk?: Risk
}): { effort: Effort } | null {
  if (!i.allowed || !fableNeeded(i.last, i.taskId) || i.usedTask === i.taskId) return null
  if (i.explicitModel || i.workflow || !FABLE_AGENTS.includes(i.type)) return null
  if (i.type === 'general-purpose' && readOnlyTask(i.prompt)) return null
  // The judge's own effort for the task, any of the five. Critical work starts at high.
  const judged = i.last!.need!.effort
  return { effort: i.risk === 'critical' ? maxEffort('high', judged) : judged }
}

// fableReply: what `/pilot-mode fable [on|off|status]` says, and the new setting when the word changes it.
export function fableReply(rest: string, allowed: boolean): { set: boolean | null; text: string } {
  const word = rest.trim().toLowerCase()
  if (word === 'on') return { set: true, text: 'Fable is allowed in this chat. When a task is judged to need it, Pilot Mode sends one subagent to Fable (about twice the price of Opus). Your chat keeps its model. Turn it off with /pilot-mode fable off.' }
  if (word === 'off') return { set: false, text: 'Fable is off in this chat. Pilot Mode will not send work to it.' }
  if (word === '' || word === 'status') return { set: null, text: allowed ? 'Fable is allowed in this chat, for subagents only. Turn it off with /pilot-mode fable off.' : 'Fable is off in this chat. Allow it with /pilot-mode fable on.' }
  return { set: null, text: 'Use /pilot-mode fable, /pilot-mode fable on or /pilot-mode fable off.' }
}
