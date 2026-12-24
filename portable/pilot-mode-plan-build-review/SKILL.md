---
name: pilot-mode-plan-build-review
description: Plan, build, check and review a change with effort that fits its risk. Use for coding work, and for any task whose mistakes are costly to undo. Skip it for quick questions, small talk and one-line edits.
---

# Pilot Mode: plan, build, check, review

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

For S2 and S3, state the band and the reason in one line.

## 2. Match the thinking level

You cannot change the model or the thinking level. The person can. Say so only when it matters, in one line, once per task:

- For S3 work, or after two failed attempts, suggest a higher thinking level if the person may be on a low one.
- For a long run of S0 work, suggest a lower level.

Then continue with the task. Do not wait for an answer.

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
