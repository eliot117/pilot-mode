// Three fixed lanes (config `modelRules: "lanes"`). The judge names the lane and the effort of each
// message. The lane sets the model: quick = Haiku, general = Sonnet, hard or coding = Opus. They replace
// the optimizer's choice. A person's /model, /effort and am: commands still win (hooks/v4.ts applies them after).
// Pure: no `$`, no module state.
import type { Effort, Family } from './types.ts'

export type Lane = 'quick' | 'general' | 'hard'
export interface LanePick { lane: Lane; effort: Effort }
export interface Config { family: Family; effort: Effort }

export const LANE_FAMILY: Record<Lane, Family> = { quick: 'haiku', general: 'sonnet', hard: 'opus' }
const LANES: Lane[] = ['quick', 'general', 'hard']
const FAMILIES: Family[] = ['haiku', 'sonnet', 'opus']
const ORDER: Effort[] = ['low', 'medium', 'high', 'xhigh', 'max']

// Added after the judge contract. The "harder" examples follow the /advisor guidance on when stronger
// judgment is worth it: a complex decision, an ambiguous failure, going in circles.
export const LANE_RULES = `Add one more key to the JSON: "lane": "quick" | "general" | "hard". The lane picks the model.
- hard: any coding task, however small (writing, changing, fixing, testing, reviewing or debugging code, scripts or config), and any harder task: planning or architecture, a complex decision, an ambiguous or recurring failure, work that is going in circles, or a final check of important work.
- quick: not coding, and answerable at once: a short question, a lookup, a yes or no, a thanks, a status check, one small direct action.
- general: everything else. Most tasks are general.
A reply that approves or continues work takes the lane of that work.
"effort" is how much time, reading and checking this message needs (not how smart the model is), in any lane. Ask these three questions in order and stop at the first yes:
1. Is it a simple task, or will the person go back and forth on it (brainstorming, a quick rewrite, sorting or tagging, a short summary, a rough draft, a small tweak, a simple question)? Then low.
2. Would a hidden mistake cost money, a client, trust or a wrong decision (checking numbers across sources, open-ended analysis, risk review, fact-checking, long documents, verifying or testing work, building or fixing a skill), or is it a long, hard, critical job handed off to run alone? Then high.
3. Everything else is medium (everyday writing, repurposing, standard reports, quick research). If unsure, medium.
A task being long does not make it high; rule-following work stays low or medium. A message that has Claude change code, files, data or a database, or run a job of many steps, is never low. An approval or "go on" takes the effort of the work it starts.`

// The effort questions above follow Ben AI's Effort Optimizer (four questions, stop at the first yes), cut
// to Pilot Mode's three levels: its xhigh case ("long, hard, critical, walking away") folds into high.

// Effort Optimizer's code rule, enforced: the hard lane holds all coding, and a coding message is never low.
export const laneEffort = (pick: LanePick): Effort => (pick.lane === 'hard' && pick.effort === 'low' ? 'medium' : pick.effort)

export function parseLane(value: unknown): Lane | undefined {
  return LANES.includes(value as Lane) ? (value as Lane) : undefined
}

export const configRank = (c: Config) => FAMILIES.indexOf(c.family) * 10 + ORDER.indexOf(c.effort)
export const pickRank = (p: LanePick) => configRank({ family: LANE_FAMILY[p.lane], effort: laneEffort(p) })

// laneConfig: the model and effort for a pick, or null to leave the router's route alone.
// `allowed` is what can run now (Haiku drops out in a long context). A failed-attempt floor only raises.
export function laneConfig(pick: LanePick, allowed: Family[], floor?: Config | null): Config | null {
  let family = LANE_FAMILY[pick.lane]
  if (!allowed.includes(family)) {
    if (family !== 'haiku' || !allowed.includes('sonnet')) return null
    family = 'sonnet'
  }
  const want: Config = { family, effort: laneEffort(pick) }
  return floor && allowed.includes(floor.family) && configRank(floor) > configRank(want) ? { family: floor.family, effort: floor.effort } : want
}
