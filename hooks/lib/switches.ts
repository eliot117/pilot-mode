// The /mods switchboard (the "mods" plugin) keeps one file of switches for every mod: <config dir>/mods/switches.json.
// "pilot-mode": false turns Pilot Mode off (no routing, no bar); "pilot-mode:hidden": true only hides the bar. Read on demand,
// cached for a few seconds, and any problem reads as "on" so a bad file can never disable the mod by accident.
import type { EngineInterface } from 'claude-code'
import { configDir, fsRead } from './io.ts'

export interface Switches { off: boolean; hidden: boolean }
let cached: { at: number; value: Switches } | null = null

export async function readSwitches($: EngineInterface, now = Date.now()): Promise<Switches> {
  if (cached && now - cached.at < 3000) return cached.value
  let value: Switches = { off: false, hidden: false }
  try {
    const dir = await configDir($)
    const json = JSON.parse(await fsRead($, `${dir}/mods/switches.json`)) as Record<string, unknown>
    value = { off: json['pilot-mode'] === false, hidden: json['pilot-mode:hidden'] === true }
  } catch { /* no file, or unreadable: on */ }
  cached = { at: now, value }
  return value
}
export const __resetSwitches = () => { cached = null }
