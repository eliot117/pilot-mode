// The status bar above the prompt: text in the person's theme. It reports and changes nothing, apart from its buttons: the
// routing toggle (right), the history arrow (left), which only opens or closes a panel of the last run's model usage, and
// Hide (just left of the toggle), which folds everything Pilot Mode draws into one line with the model. A press on that line unfolds it.
// One row for the route (mode, effective model and effort, pending change, context, cache, cost, guardian, stage), and
// above it one line when something needs attention (the guardian, a judge or model that stopped answering, a cold cache).
// view.ts decides what is shown and fits it to the width; this file only draws it.
import type { Alert, View } from '../../types/index.d.ts'
import type { Tokens } from './tokens.ts'
import type { EngineInterface } from 'claude-code'
import { barSegments, barText, helperLines, historyLines, type Metric, type Segment } from './view.ts'
import { toggleRouting } from './switch.ts'

export interface Ctx { els: any; t: Tokens; now: number; surface: string; term: boolean; cols: number }

const GLYPH: Record<Alert['kind'], string> = { paused: '■', judge: '●', handoff: '▲', compact: '▲', warning: '▲', cold: '❄', limit: '▲', restored: '✓' }

export function drawAlert(c: Ctx, a: Alert) {
  const { Text } = c.els
  const tone = a.tone === 'error' ? c.t.error : a.tone === 'guard' ? c.t.guard : a.tone === 'cyan' ? c.t.dim : c.t.warn
  // Advice, never an action: the plugin or you run the command; the bar only says what it sees.
  return (
    <Text key={`alert-${a.kind}`} color={tone} wrap="wrap">{`${GLYPH[a.kind]} ${a.title}. ${a.line}`}</Text>
  )
}

// The usage row: one row at the very top of the band. The 5-hour window is on the left, with the percent used and then the
// bar. The weekly window is at the far right, with the bar and then the percent. Each bar has the size of Cache Clock's bar
// (20 cells of ━, in the same plain Text as the words next to it): the filled part in a colour that turns from good to warn
// to error as the window fills, the rest dim. The values are the engine's `five_hour` and `seven_day` rate-limit windows
// (View.usage.limits). No value, no bar: it is hidden, never drawn as 0%. A band too narrow for both puts the weekly bar on
// the next line, still at the right: its box takes the free width of its line and draws at the end of it.
export const USAGE_BAR = 20
export function limitPercent(v: View, name: 'five_hour' | 'seven_day'): number | null {
  const w = v.usage?.limits?.find((l) => l.name === name)
  return w && Number.isFinite(w.percent) ? Math.min(100, Math.max(0, w.percent)) : null
}
function drawLimit(c: Ctx, key: string, p: number, percentLast: boolean) {
  const { Box, Text } = c.els
  const filled = Math.round((p / 100) * USAGE_BAR)
  const color = p >= 90 ? c.t.error : p >= 70 ? c.t.warn : c.t.guard
  const percent = <Text bold color={color}>{`${Math.round(p)}%`}</Text>
  return (
    <Box key={key} flexDirection="row" flexShrink={0} {...(percentLast ? { flexGrow: 1, justifyContent: 'flex-end' } : {})}>
      <Text>
        {percentLast ? null : percent}
        {percentLast ? null : <Text> </Text>}
        <Text color={color}>{'━'.repeat(filled)}</Text>
        <Text color={c.t.dim}>{'━'.repeat(USAGE_BAR - filled)}</Text>
        {percentLast ? <Text> </Text> : null}
        {percentLast ? percent : null}
      </Text>
    </Box>
  )
}
export function drawUsageBar(c: Ctx, v: View) {
  const { Box } = c.els
  const session = limitPercent(v, 'five_hour')
  const week = limitPercent(v, 'seven_day')
  if (session === null && week === null) return null
  return (
    <Box key="hm-usage" flexDirection="row" flexWrap="wrap" columnGap={1}>
      {session === null ? null : drawLimit(c, 'hm-usage-5h', session, false)}
      {week === null ? null : drawLimit(c, 'hm-usage-week', week, true)}
    </Box>
  )
}

// The on/off toggle for routing in this session: one Button, `• ON` / `◦ OFF`, at the right end of the bar.
// The host centres a label by its line box, so only the characters decide how centred it looks. Capitals and these two dots
// share one middle; lowercase letters and the larger `●` sit lower. It is a Button
// because nothing else takes a press (an Svg cannot, and a hidden Button laid over a drawing is not laid over it in VS
// Code), so the host draws it in its own button style. Shown only where it can mean something: the session is on the
// Pilot Mode row and the router is not killed. Elsewhere there is no toggle, because a mod cannot change the model.
export function drawSwitch($: EngineInterface, c: Ctx, v: View) {
  const { Button } = c.els
  const r = v.router
  if (!r.enabled || r.killed || !r.active) return null
  const routing = r.mode !== 'off'
  // On is the host's filled button, off its outlined ghost (dimColor): the usual active and idle look, in the person's theme.
  return <Button key="hm-switch" plain dimColor={!routing} hotkey={c.term ? 'm' : undefined} label={routing ? '• ON' : '◦ OFF'} onPress={() => toggleRouting($)} />
}

// The history dropdown. Closed until the arrow on the left of the bar is pressed; open, it prints the last run's model usage
// (tokens per model, per role) above the bar. The open state lives here, in the UI layer only; nothing else reads it.
let historyOpen = true
// Open from the start and it stays open, task after task; only the arrow closes it (until the next reload).
export function drawHistoryToggle($: EngineInterface, c: Ctx) {
  const { Button } = c.els
  return <Button key="hm-history" plain dimColor={!historyOpen} label={historyOpen ? '[ ▲ ]' : '[ ▼ ]'} onPress={() => { historyOpen = !historyOpen; try { $.ui.invalidate('ui.render') } catch {} }} />
}
export function drawHistory(c: Ctx, v: View) {
  const { Box, Text } = c.els
  if (!historyOpen) return null
  return (
    <Box key="hm-history-panel" flexDirection="column" paddingX={1}>
      {historyLines(v.router.lastRun).map((l, i) => <Text key={`hist-${i}`} color={c.t.text} wrap="truncate">{l}</Text>)}
    </Box>
  )
}

// The helpers (subagents and nested sessions), one line each in the session line's own style, then a divider that
// sets them apart from this session's own rows and line, which all sit under it. Nothing is drawn when there are none.
export function drawHelpers(c: Ctx, v: View) {
  const { Box, Text } = c.els
  const lines = helperLines(v)
  if (!lines.length) return null
  return (
    <Box key="hm-helpers" flexDirection="column" paddingX={1}>
      {lines.map((l, i) => <Text key={`helper-${i}`} color={c.t.text} wrap="truncate">{l}</Text>)}
      <Text key="helper-divider" color={c.t.dim} wrap="truncate">{'─'.repeat(Math.max(24, c.cols - 4))}</Text>
    </Box>
  )
}

// Hide folds all of Pilot Mode's rows into one line: the model and effort the bar names (the live route, or the last task's
// main one). The whole line is a Button, and a press shows everything again. The state lives here, in the UI layer only, so
// it lasts until the person's next message. A paused turn, or a judge or model that stopped answering, keeps its title on the line,
// because a stop must never look like a quiet bar.
const HIDE = 'Hide'
let barHidden = false
export const isBarHidden = () => barHidden
export function unhideBar($: EngineInterface) { if (barHidden) setBarHidden($, false) }
function setBarHidden($: EngineInterface, hidden: boolean) {
  barHidden = hidden
  try { $.ui.invalidate('ui.render') } catch {}
}
export function drawHide($: EngineInterface, c: Ctx) {
  const { Button } = c.els
  return <Button key="hm-hide" plain dimColor label={HIDE} onPress={() => setBarHidden($, true)} />
}
export function drawHiddenLine($: EngineInterface, c: Ctx, v: View, working = true) {
  const { Box, Button } = c.els
  const alert = v.alert && (v.alert.kind === 'paused' || v.alert.tone === 'error') ? ` · ${GLYPH[v.alert.kind]} ${v.alert.title}` : ''
  return (
    <Box key="hm-hidden" flexDirection="row">
      <Button key="hm-show" plain label={`${barText(barSegments(v, 999, c.now, [], working))}${alert}`} onPress={() => setBarHidden($, false)} />
    </Box>
  )
}

// The cells of a terminal row that the segments cannot use: the frame and its padding (4), the arrow (5), a space, a space,
// Hide, and the routing toggle with the space before it when it is drawn (6 for `◦ OFF`).
const FIXED = 4 + 5 + 1 + HIDE.length + 1
const SWITCH = 6

export function drawBar($: EngineInterface, c: Ctx, v: View, metrics: Metric[], minimal: boolean, working = true) {
  const { Box, Text } = c.els
  const t = c.t
  // The terminal reports its real width; VS Code reports a fixed 50 columns at any width, so there every item is offered and
  // the one-row wrap below drops whole items from the end when the window is narrow. Only the items wrap: the buttons stay.
  const toggle = drawSwitch($, c, v)
  const segs = barSegments(v, c.term ? Math.max(0, c.cols - FIXED - (toggle ? SWITCH : 0)) : 999, c.now, minimal ? ['context', 'guardian'] : metrics, working)
  const tone = (s: Segment) => (s.key === 'model' ? (s.tone === 'dim' ? t.dim : t.text) : s.key === 'effort' ? (s.tone === 'dim' ? t.dim : t.text) : t[s.tone])
  const item = (s: Segment, i: number) => (
    <Box key={`item-${s.key}`} flexShrink={0} flexDirection="row">
      {i ? <Text color={t.dim}>{s.sep ?? ' · '}</Text> : null}
      <Text color={tone(s)} bold={!!s.bold} wrap="truncate">{s.text}</Text>
    </Box>
  )
  return (
    // VS Code and desktop already frame the band; a second border inside it would double the line. Only the terminal,
    // which draws no frame of its own, gets one.
    <Box key="hm-bar" flexDirection="row" overflow="hidden" {...(c.term ? { paddingX: 1, borderStyle: 'round', borderColor: t.edge } : { height: 1 })}>
      {drawHistoryToggle($, c)}
      <Text> </Text>
      <Box key="hm-items" flexDirection="row" flexGrow={1} flexShrink={1} overflow="hidden" {...(c.term ? {} : { flexWrap: 'wrap', height: 1 })}>
        {segs.map(item)}
      </Box>
      <Box key="hm-buttons" flexDirection="row" flexShrink={0}>
        <Text> </Text>
        {drawHide($, c)}
        {toggle ? <Text> </Text> : null}
        {toggle}
      </Box>
    </Box>
  )
}
