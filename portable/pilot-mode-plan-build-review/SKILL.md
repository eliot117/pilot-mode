---
name: pilot-mode-plan-build-review
description: Choose the model and effort level that fit a task, then plan, build, check and review it. Use for coding work, and for any task whose mistakes are costly to undo. Skip it for quick questions, small talk and one-line edits.
---

# Pilot Mode: plan, build, check, review

> Pilot Mode was designed and programmed for Claude Code. Its core job is choosing models and effort levels. This skill is a version for ChatGPT and Codex, with OpenAI's models and effort names.

Spend effort where a mistake costs the most. Keep small work fast.

## 1. Size the task

Pick one band before you start. If you hesitate between two bands, take the higher one.

| Band | The task | What to do |
|---|---|---|
| S0 | A question, a lookup or a one-line edit | Answer or edit at once. Skip the rest of this skill. |
| S1 | One clear change in one area | Build, then check. |
| S2 | Several areas, an unclear design, or deployment and infrastructure | Plan, build, check, then review. |
| S3 | A risky surface from the list below | Plan, build, check, then review. Ask before a step that cannot be undone. |

A task is S3 when the change touches one of these:

- Sign-in, permissions, credentials or encryption.
- A data migration, a schema change or a bulk delete.
- Code that runs at the same time and shares state.
- A public API, a file format or a message format that others depend on.
- Payments, billing or personal data.

Judge what the change does, not the words in the request. A question about a payment page is not a payment change.
Raise the band when the work turns out larger or riskier than it looked. Do not lower it to finish sooner.

## 2. Choose the model and the effort level

This is the core of Pilot Mode. The names below are OpenAI's, checked on December 24, 2026.

| Band | In ChatGPT | In Codex |
|---|---|---|
| S0 | GPT-6.2 Sol, Instant | `gpt-6-luna`, `high` |
| S1 | GPT-6.2 Sol, Medium | `gpt-6.2-sol`, `medium` |
| S2 | GPT-6.2 Sol, High | `gpt-6.2-sol`, `high` |
| S3 | GPT-6.3 Astra, High | `gpt-6.3-astra`, `high` |

- **The chat:** you cannot change its model or level. The person can. For S2 and S3, open with one line, once per task: the band, the reason, and the model and level to pick. Then continue. Do not wait for an answer.
- **No Astra in the picker:** in ChatGPT's separate Chat tab, Plus has no GPT-6.3 Astra. Say "High, or Astra in Work or Codex". On Free and Go, say "Think" or "Think harder".
- **Subagents in Codex:** when you start a subagent, name its model and reasoning effort. Size its own task with the same table.
- **After two failed fixes:** suggest one level up. In order: Light, Medium, High, Extra High, Max.
- **Other names:** if the person's picker shows other models, use their everyday model for S1 and S2, and their strongest for S3. Never invent a model or a level.

Read [references/models.md](references/models.md) when the person asks about a plan, a missing level or another platform.

## 3. Plan (S2 and S3)

1. Read the files or the material that the change touches. Do not plan from memory.
2. Write the acceptance criteria: what must be true when the work is done.
3. List the steps, the files each step changes, and the check that proves each step.
4. Name what must not change.

Keep the plan short. Ask a question only when the answer changes the plan and you cannot find it yourself.

## 4. Build

- Change only what the task needs. Report other problems, and leave them alone.
- Follow the style of the code or the document around the change.
- Add or update a test when behavior changes.
- Never weaken or delete a test to make it pass.

## 5. Check

- Run the tests, the type check and the build when you have the tools to run them.
- Read the exit code and the output. A run that did not start is not a pass.
- If you cannot run a check, write "not verified" and give the exact command for the person to run.
- When a check fails, find the cause before you edit again. After two failed fixes for the same failure, stop, list what you tried, and take a different approach.

## 6. Review (S2 and S3)

Read the finished change again as a reviewer who did not write it. Start from the request and the diff, not from your own account of the work.

Look for these problems:

- An acceptance criterion that is not met.
- An error path, an empty input or a limit that is not handled.
- A security, data-loss or compatibility problem.
- A test that is missing or weaker than before.

Give one verdict: `approve`, `approve with notes` or `changes required`. For each finding, give the severity (blocker, major or minor), the place, the problem and the fix. Fix each blocker, then check again. Keep a fact you could not confirm apart from a defect.

This is a self-review. For S3 work, tell the person that a second reader or a new chat gives a more independent review.

## 7. Report

Start with the result. Then give:

- What changed, and where.
- What you checked, with the result.
- What is not done or not verified.

Never report a check that you did not run.
