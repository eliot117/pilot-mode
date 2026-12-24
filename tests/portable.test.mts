// The rules pack for ChatGPT and Codex. OpenAI's limits and the pack's honesty: no feature of the mod, no saving claim.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'

const read = (path: string) => readFileSync(new URL(`../portable/${path}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n')
const NAME = 'pilot-mode-plan-build-review'
const skill = read(`${NAME}/SKILL.md`)
const short = read('custom-instructions.txt')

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
  for (const text of [skill, short]) assert.doesNotMatch(text, /\/pilot-mode|\b(?:Claude|Opus|Sonnet|Haiku|guardian|subagents?)\b/i)
})

test('the pack says it is not the mod, and claims no saving', () => {
  const page = read('README.md')
  assert.match(page, /This is not the mod/)
  for (const text of [page, skill, short]) assert.doesNotMatch(text, /\d\s?%|\bcheaper\b|\$\d/)
})
