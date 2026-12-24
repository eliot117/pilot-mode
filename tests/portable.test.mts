// The rules pack for ChatGPT and Codex. OpenAI's limits and names, and the pack's honesty: no feature of the mod, no saving claim.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'

const read = (path: string) => readFileSync(new URL(`../portable/${path}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n')
const NAME = 'pilot-mode-plan-build-review'
const skill = read(`${NAME}/SKILL.md`)
const short = read('custom-instructions.txt')
const page = read('README.md')
const models = read(`${NAME}/references/models.md`)

test('the skill has the front matter that ChatGPT and Codex need', () => {
  const front = /^---\n([\s\S]*?)\n---\n/.exec(skill)?.[1] ?? ''
  const field = (key: string) => new RegExp(`^${key}: (.+)$`, 'm').exec(front)?.[1] ?? ''
  // The Agent Skills rules: the name is the folder's name, in lowercase with single hyphens, at most 64 characters.
  assert.equal(field('name'), NAME)
  assert.match(NAME, /^(?=.{1,64}$)[a-z0-9]+(?:-[a-z0-9]+)*$/)
  const description = field('description')
  assert.ok(description.length > 0 && description.length <= 1024)
  // Unquoted YAML ends a value at ": " or " #".
  assert.doesNotMatch(description, /: | #/)
})

test('an upload holds exactly one SKILL.md', () => {
  const files = readdirSync(new URL(`../portable/${NAME}/`, import.meta.url), { recursive: true, encoding: 'utf8' })
  assert.equal(files.filter((f) => /(^|[\\/])skill\.md$/i.test(f)).length, 1)
})

test('the custom instructions fit the smallest plan', () => {
  // Free and Go allow 1,500 characters. A paste can turn each line end into two characters.
  assert.ok(short.replace(/\n/g, '\r\n').length <= 1500)
})

test('the rules name no part of the mod, which only Claude Code can run', () => {
  for (const text of [skill, short]) assert.doesNotMatch(text, /\/pilot-mode|\b(?:Opus|Sonnet|Haiku|guardian)\b/i)
})

test('every page opens with what Pilot Mode was made for', () => {
  const main = readFileSync(new URL('../README.md', import.meta.url), 'utf8')
  for (const text of [main, page, skill.replace(/^---[\s\S]*?\n---\n/, '')]) {
    const top = text.trimStart().split(/\r?\n/).slice(0, 4).join(' ')
    assert.match(top, /designed and programmed for Claude Code/)
    assert.match(top, /core job is choosing models and effort levels/)
  }
  assert.match(short.split('\n')[0], /built for Claude Code.*core job is choosing the model and effort level/)
})

test('one dated list of OpenAI names, and every file agrees with it', () => {
  // Checked on OpenAI's pages on this date. To change a name, check the pages again and change the date in each file.
  const DATE = 'December 24, 2026'
  const MODELS = new Set(['gpt-6-luna', 'gpt-6.1-terra', 'gpt-6.2-sol', 'gpt-6.3-astra', 'gpt-6-pro'])
  for (const text of [models, page, skill]) assert.ok(text.includes(DATE))
  for (const text of [models, page, skill, short])
    for (const [name] of text.matchAll(/\bgpt-\d[\d.]*[ -][a-z]+/gi)) assert.ok(MODELS.has(name.toLowerCase().replace(' ', '-')), name)
  // The band table in the skill is the one in the reference.
  const bands = (text: string) => text.split('\n').filter((l) => /^\| S[0-3] \| (?:GPT|gpt)/.test(l))
  assert.equal(bands(skill).length, 4)
  assert.deepEqual(bands(skill), bands(models))
  // Each band's line in the custom instructions names that band's own pick.
  for (const row of bands(skill)) {
    const [, band, pick] = row.split('|').map((cell) => cell.trim())
    const line = short.split('\n').find((l) => l.startsWith(`${band} `)) ?? ''
    assert.ok(line.includes(`: ${band === 'S0' ? 'Instant' : pick}.`), row)
  }
  const tiers = (text: string) => text.split('\n').filter((l) => /^\| (?:Quick, low cost|Everyday work|Strongest) \|/.test(l))
  assert.equal(tiers(page).length, 3)
  assert.deepEqual(tiers(page), tiers(models))
})

test('the pack claims no saving', () => {
  for (const text of [page, models, skill, short]) assert.doesNotMatch(text, /\d\s?%|\bcheaper\b|\$\d/)
})
