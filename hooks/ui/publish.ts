// The UI's one source: the `pilot-mode.view` atom in $.state, written here and read by every drawing. The router and
// the guardian call publish() where their state already changes; publish reads their snapshots and the engine's usage,
// builds the view (view.ts), and writes it only when it differs from the last one, so a publish that changes nothing
// redraws nothing and no update can feed itself. A drawing never calls publish: a ui.render hook may not write.
// publish never throws and never makes a model call.
import { readSwitches } from '../lib/switches.ts'
import { atom, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'
import { buildView, type GuardSnap, type RouterSnap, type UsageSnap, type View } from './view.ts'
import { sid, sessionModel, usageNow } from '../lib/io.ts'

export const viewAtom = atom({ plugin: 'pilot-mode', key: 'view' } as const, null as View | null)

// Set by register.ts at register: the router's and the guardian's snapshot functions. Kept as functions handed in, so this
// module imports neither (they import it).
type Sources = { router: (sessionModel: string | null, now: number) => RouterSnap; guardian: () => GuardSnap }
let sources: Sources | null = null
export const setSources = (s: Sources) => { sources = s }

// Off with PILOT_MODE_UI=off: nothing is written, and the drawings step aside.
let uiOffFlag: boolean | null = null
export async function isUiOff($: EngineInterface): Promise<boolean> {
  const sw = await readSwitches($) // /mods: pilot-mode off or hidden
  if (sw.off || sw.hidden) return true
  if (uiOffFlag === null) { try { uiOffFlag = ['off', '0', 'false'].includes(String((await $.env.get('PILOT_MODE_UI')) ?? '').trim().toLowerCase()) } catch { uiOffFlag = false } }
  return uiOffFlag
}
export const __resetPublish = () => { uiOffFlag = null; last = '' }

export async function usageSnap($: EngineInterface): Promise<UsageSnap> {
  try {
    const u: any = await usageNow($)
    const limits = Array.isArray(u?.rateLimits) ? u.rateLimits.filter((r: any) => Number.isFinite(r?.percentUsed)).map((r: any) => ({ name: String(r.kind ?? r.window ?? r.name ?? 'usage'), percent: Number(r.percentUsed) })) : []
    return {
      costUsd: typeof u?.cost?.usd === 'number' ? u.cost.usd : null,
      contextTokens: typeof u?.context?.tokens === 'number' ? u.context.tokens : null,
      window: typeof u?.context?.window === 'number' && u.context.window > 0 ? u.context.window : null,
      percent: typeof u?.context?.percent === 'number' ? u.context.percent : null,
      limits,
    }
  } catch { return { costUsd: null, contextTokens: null, window: null, percent: null, limits: [] } }
}

// snapshotView: the view as it stands now, without writing it (the /pilot-mode status command prints this).
export async function snapshotView($: EngineInterface): Promise<View | null> {
  if (!sources) return null
  let now = Date.now()
  try { now = await $.clock.now() } catch {}
  let model: string | null = null
  try { model = (await sessionModel($)) ?? null } catch {}
  return buildView(sources.router(model, now), sources.guardian(), await usageSnap($), now)
}

let last = ''
// The structural compare leaves out `at` (the time of the build): a view that only got older is the same view. The
// session id is part of the key: two sessions in one process each get their own first write.
const keyOf = (session: string, v: View) => `${session}|${JSON.stringify({ ...v, at: 0 })}`

// Total by construction: every step is inside the try, so a caller never needs its own guard and a UI fault can never
// stop a routing or guardian step that awaits it.
export async function publish($: EngineInterface): Promise<void> {
  try {
    if (await isUiOff($)) return
    const v = await snapshotView($)
    if (!v) return
    let session = ''
    try { session = await sid($) } catch {}
    const k = keyOf(session, v)
    if (k === last) return
    last = k
    await update($, viewAtom, () => v)
  } catch { /* the UI never interrupts routing or the guardian */ }
}
