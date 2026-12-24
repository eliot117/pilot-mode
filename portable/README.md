# Pilot Mode for ChatGPT and Codex

This folder holds Pilot Mode's working rules as plain text: size the task, plan, build, check, review and report.

**This is not the mod.** The mod runs only in Claude Code. These rules cannot switch a model, set a thinking level, block a command or draw a bar. The model reads them and can fail to follow them. No benchmark covers them, so this page claims no saving.

| | The mod in Claude Code | These rules in ChatGPT or Codex |
|---|---|---|
| Sets the effort for each prompt | Yes | No. The model can suggest a level, and you set it. |
| Picks subagent models | Yes | No |
| Plan, build, check, review | Yes, in separate agents | Yes, in one chat. The review is a self-review. |
| Guardian and tool guards | Yes | No |
| Cost report and bar | Yes | No |

## Pick one

| Where you work | Use |
|---|---|
| ChatGPT desktop app, Codex CLI or the Codex IDE extension | The skill |
| ChatGPT on the web, in a workspace that allows skill uploads | The skill, as a ZIP |
| Any other ChatGPT plan, and mobile | The custom instructions |

Do not use both. The same rules twice only take space.

## The skill

The skill is the folder [`pilot-mode-plan-build-review`](pilot-mode-plan-build-review/SKILL.md).

**Codex:** copy the folder into `.agents/skills/` in your repository, or into `.agents/skills/` in your home folder for every project. Type `$` in Codex to pick it. If it does not appear, restart Codex.

**ChatGPT desktop app:** the app lists the skills of your projects under **Skills** in the sidebar. Copy the folder into `.agents/skills/` in the project, then type `@` to pick it. If the app does not list it, type `@skill-creator` and ask it to make a skill from the text of `SKILL.md`.

**ChatGPT on the web:** make a ZIP of the folder. The ZIP must hold the folder itself, with one `SKILL.md` in it. Upload it in ChatGPT's Skills page, then type `@` to pick it. OpenAI lists personal skills for Business, Enterprise, Healthcare and Edu workspaces, and an admin can turn uploads off.

## The custom instructions

1. Copy all of [`custom-instructions.txt`](custom-instructions.txt).
2. In ChatGPT, open **Settings**, then **Personalization**, then **Custom instructions**. On a phone, open **Settings**, then **Customize ChatGPT**.
3. Paste the text and save.

The text fits the 1,500 characters that Free and Go allow. Other plans allow 5,000. Custom instructions apply to all your chats, so the text tells ChatGPT to answer simple questions at once.

## Why there is no custom GPT

OpenAI retired custom GPTs on December 11, 2026. Some workspaces keep them until February 28, 2027. Skills and plugins replace them.

## Sources

Read on December 24, 2026. OpenAI changes these pages often.

- [Build skills](https://learn.chatgpt.com/docs/build-skills)
- [Skill bundle rules](https://developers.openai.com/api/docs/guides/tools-skills)
- [Skills in ChatGPT](https://help.openai.com/en/articles/20001066-skills-in-chatgpt)
- [Custom instructions](https://help.openai.com/en/articles/8096356-chatgpt-custom-instructions)
- [Custom GPT retirement](https://help.openai.com/en/articles/20001519-custom-gpt-retirement-and-migration-faq)
