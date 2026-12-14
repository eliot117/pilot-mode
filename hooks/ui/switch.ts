// toggleRouting: on stops routing in this session, off returns to the configured mode. The toggle's label follows the mode
// in force afterwards, so an environment switch that outranks this one shows as a toggle that did not move.
import type { EngineInterface } from 'claude-code'
import { setSessionMode, v4Snapshot } from '../v4.ts'
import { configDir, fsExists, fsRead, fsWrite } from '../lib/io.ts'
import { __resetSwitches } from '../lib/switches.ts'

export async function toggleRouting($: EngineInterface): Promise<string> {
  const before = v4Snapshot(null, 0)
  const wantOn = before.mode === 'off'
  await setSessionMode($, wantOn ? null : 'off')
  const now = v4Snapshot(null, 0).mode
  if (wantOn && now === 'off') return 'Still off: the configuration or PILOT_MODE_ROUTER keeps routing off.'
  if (!wantOn && now !== 'off') return `Not turned off: PILOT_MODE_ROUTER keeps routing ${now}.`
  return wantOn ? 'Routing is on for this session, from the next prompt.' : 'Routing is off for this session, from the next request. Your model and effort run as set.'
}

// /pilot-mode-mod [on|off]: the same switch as the Pilot Mode row in /mods, so it holds in every chat. With no word it flips.
// "On" also drops this chat's own off, so routing really starts again.
export async function switchMod($: EngineInterface, args: string): Promise<string> {
  const word = args.trim().toLowerCase()
  if (word && word !== 'on' && word !== 'off') return 'Use /pilot-mode-mod, /pilot-mode-mod on or /pilot-mode-mod off.'
  const file = `${await configDir($)}/mods/switches.json`
  let json: Record<string, unknown> = {}
  if (await fsExists($, file)) {
    try {
      const read = JSON.parse(await fsRead($, file))
      if (!read || typeof read !== 'object' || Array.isArray(read)) throw new Error('not a list of switches')
      json = read
    } catch { return `Not changed: ${file} could not be read.` }
  }
  const idle = json['pilot-mode'] === false || v4Snapshot(null, 0).mode === 'off'
  const turnOn = word ? word === 'on' : idle
  if (turnOn) delete json['pilot-mode']
  else json['pilot-mode'] = false
  await fsWrite($, file, `${JSON.stringify(json, null, 2)}
`)
  __resetSwitches()
  if (!turnOn) {
    await setSessionMode($, null) // reloads the switch now, not at the next prompt
    return 'Pilot Mode is off in every chat. Your model and effort run as set.'
  }
  await setSessionMode($, null)
  return v4Snapshot(null, 0).mode === 'off'
    ? 'Pilot Mode is switched on, but the configuration or PILOT_MODE_ROUTER still keeps routing off.'
    : 'Pilot Mode is on. A /model or /effort pick of yours then lasts for one task.'
}
