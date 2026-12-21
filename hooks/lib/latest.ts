// The newest model of each family, and the words `/pilot-mode <model>` accepts. Pure: no `$` and no I/O.
//
// LATEST starts at the oldest ids this mod supports. v4.ts (refreshLatest) asks the ids in `candidates` for a one-word
// answer about once a day. An id that answers replaces the entry, so a new release needs no code change, and no request
// ever names a model this account cannot use. A found id is asked again at each check, and a clear no takes the family
// back. The result is stored for every chat, and used on the Anthropic API only. Claude Code's own aliases are not
// enough: 2.1.352 still ran `opus` on 5.5 after 5.6 was out.
// The `latestModels` setting in config.json holds a family on one id: that family is never checked.
import type { Family } from './types.ts'

export type Models = Record<Family, string>
const BASELINE: Models = { haiku: 'claude-haiku-5-5', sonnet: 'claude-sonnet-5-5', opus: 'claude-opus-5-5' }
const FAMILIES = Object.keys(BASELINE) as Family[]
// authority.ts uses this object as its model table, so it is changed in place.
export const LATEST: Models = { ...BASELINE }
let held: Partial<Models> = {}

export const CHECK_EVERY_MS = 24 * 3_600_000
export const PROBE_SYSTEM = 'You answer an availability check. Reply with the word ok.'

const ID = /^claude-(haiku|sonnet|opus)-(\d+)(?:-(\d{1,2}))?$/
export const bare = (model: string): string => model.trim().toLowerCase().replace(/\[[^\]]*\]$/, '')
const rank = (id: string): number => { const m = ID.exec(bare(id)); return m ? Number(m[2]) * 100 + Number(m[3] ?? 0) : -1 }

// since55: a Haiku, Sonnet or Opus of version 5.5 or later. The effort docs list 5.5 and 5.6 alike for effort levels and
// for an effort change that keeps the cache. A later version is taken to keep both.
export const since55 = (model: string): boolean => {
  const m = /(haiku|sonnet|opus)-(\d+)(?:-(\d{1,2})(?!\d))?/i.exec(model)
  return !!m && Number(m[2]) * 100 + Number(m[3] ?? 0) >= 505
}

// A full id as a person writes it: a release date may follow the version ("claude-haiku-4-5-20251001").
const FULL = /^claude-(haiku|sonnet|opus)-\d+(?:-\d{1,2})?(?:-\d{8})?$/

const known = (f: Family, id: unknown): id is string => typeof id === 'string' && ID.exec(id)?.[1] === f

// setLatest rebuilds the table: baseline, then stored finds that are newer, then the ids the person holds.
export function setLatest(stored?: Partial<Models> | null, hold?: Partial<Models> | null) {
  held = {}
  for (const f of FAMILIES) {
    const s = stored?.[f], h = hold?.[f]
    LATEST[f] = known(f, s) && rank(s) > rank(BASELINE[f]) ? s : BASELINE[f]
    if (typeof h === 'string' && FULL.exec(h)?.[1] === f) held[f] = LATEST[f] = h
  }
}

// found: the id a check must ask again, or null when the family is held or still on the baseline.
export const found = (f: Family): string | null => (held[f] || LATEST[f] === BASELINE[f] ? null : LATEST[f])
// drop takes a family back to the baseline: its found id no longer answers on this account.
export function drop(f: Family) { if (!held[f]) LATEST[f] = BASELINE[f] }

// candidates: the ids a next release could have, newest first. A held family has none.
export function candidates(f: Family): string[] {
  if (held[f]) return []
  const m = ID.exec(LATEST[f])!
  const major = Number(m[2]), minor = Number(m[3] ?? 0)
  return [`claude-${f}-${major + 1}`, `claude-${f}-${major}-${minor + 2}`, `claude-${f}-${major}-${minor + 1}`]
}

// newest turns an alias or an older id into the family's newest id and keeps a "[1m]" suffix. While nothing newer than the
// baseline is known the name stays as written, so the engine resolves its own alias.
export function newest<T extends string | undefined>(model: T): T {
  if (!model) return model
  const word = bare(model)
  const f = FAMILIES.find((x) => x === word) ?? (ID.exec(word)?.[1] as Family | undefined)
  if (!f || (LATEST[f] === BASELINE[f] && !held[f])) return model
  if (word !== f && !held[f] && rank(word) >= rank(LATEST[f])) return model
  return (LATEST[f] + (/\[[^\]]*\]$/.exec(model.trim())?.[0] ?? '')) as T
}

// The family each agent file names in its `model:` line. The builder is left out: its caller sets the model.
export const AGENT_FAMILY: Record<string, Family> = {
  'pilot-mode:explorer': 'haiku', 'pilot-mode:diagnoser': 'haiku', 'pilot-mode:implementer': 'sonnet', 'pilot-mode:verifier': 'sonnet', 'pilot-mode:architect': 'opus', 'pilot-mode:reviewer': 'opus',
}

// newestSpawn: a spawn that names a family by alias, or an agent of this mod that names none, gets the exact id. A full
// id is a deliberate choice and stays. A fork keeps its parent's model.
export function newestSpawn<T extends { model?: string; subagentType?: string; fork?: unknown }>(e: T): T {
  if (e.fork || e.subagentType === 'fork' || (e.model && /^claude-/i.test(e.model))) return e
  const own = AGENT_FAMILY[e.subagentType ?? '']
  const model = newest(e.model ?? own)
  return !model || model === (e.model ?? own) ? e : { ...e, model }
}

// modelWord reads the word after `/pilot-mode`: a family name, or a full id. Anything else is null.
export function modelWord(word: string): { family: Family; id: string | null } | null {
  const w = word.trim().toLowerCase()
  const f = FAMILIES.find((x) => x === w)
  if (f) return { family: f, id: null }
  const m = FULL.exec(bare(w))
  return m ? { family: m[1] as Family, id: w } : null
}
