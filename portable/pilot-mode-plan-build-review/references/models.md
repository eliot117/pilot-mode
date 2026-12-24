# Models and effort levels, per platform

Checked on December 24, 2026, against the OpenAI pages at the end. OpenAI changes models and names often. If your picker shows other names, trust the picker.

The model names and effort names are OpenAI's. **The match to Pilot Mode's tiers is ours.** It follows the job that OpenAI and Anthropic give each model. No benchmark tested it.

## Models

| Role | Claude Code (the mod) | ChatGPT | Codex and the API |
|---|---|---|---|
| Quick, low cost | Haiku | GPT-6 Luna, or GPT-6.2 Sol on **Instant** | `gpt-6-luna` |
| Everyday work | Sonnet | GPT-6.2 Sol | `gpt-6.2-sol` |
| Strongest | Opus | GPT-6.3 Astra | `gpt-6.3-astra` |

GPT-6.1 Terra (`gpt-6.1-terra`) has no match here. OpenAI describes it for everyday writing, images and computer use.

## Effort levels

| Claude Code | ChatGPT slider, Codex app and IDE | Codex CLI menu | Codex config and API value |
|---|---|---|---|
| low | Light | Low | `low` |
| medium | Medium | Medium | `medium` |
| high | High | High | `high` |
| xhigh | Extra High | Extra High | `xhigh` |
| max | Max | Max | `max` |

A shared name does not mean equal thinking on two models. OpenAI says to start GPT-6 Luna at High, and GPT-6.3 Astra at Light for a quick first pass.

Three OpenAI levels have no match in Claude Code's effort levels:

- **Instant** is ChatGPT's level for quick replies.
- **Ultra** (`ultra` in Codex) lets the model split work among subagents. ChatGPT calls it **Pro** on the Pro plan. GPT-6 Luna does not have it.
- **None** (`none`) is in the API only, on GPT-6.1 Terra and GPT-6 Luna.

## What to pick for each band

| Band | ChatGPT | Codex |
|---|---|---|
| S0 | GPT-6.2 Sol, Instant | `gpt-6-luna`, `high` |
| S1 | GPT-6.2 Sol, Medium | `gpt-6.2-sol`, `medium` |
| S2 | GPT-6.2 Sol, High | `gpt-6.2-sol`, `high` |
| S3 | GPT-6.3 Astra, High | `gpt-6.3-astra`, `high` |
| Two failed fixes | One level up | One level up |

Astra at High for S3 is our choice, because a mistake there costs the most. It uses more of your allowance than OpenAI's suggested start.

## What your plan shows

- **Free and Go:** Chat uses GPT-6 Luna, with no model to pick. For S2 and S3 work, select **Think** on the web, or **Think harder** in the **+** menu on a phone. It applies to one message, so select it again for the next one.
- **Plus:** with separate Chat and Work tabs, the Chat picker has Instant, Medium and High. GPT-6.3 Astra is in Work and Codex, not in Chat. For S3 work in Chat, use High. The Default slider can show Astra at Light or Medium only. Select Astra by name to see its other levels.
- **Pro, Business, Enterprise and Edu:** the list depends on the plan, the seat and the workspace settings.
- If a level is missing, take the highest one that the model shows.

**Pro** has three meanings in ChatGPT: a subscription, the model GPT-6 Pro, and the top slider level on the Pro plan.

## Other assistants

No names were checked for any other company's models. Use the roles instead: the quick model, the everyday model and the strongest model.

## Sources

- [Models in ChatGPT and Codex](https://learn.chatgpt.com/docs/models)
- [Choosing a model in ChatGPT](https://help.openai.com/en/articles/20001354-choosing-a-model-in-chatgpt)
- [Codex subagents](https://learn.chatgpt.com/docs/agent-configuration/subagents)
- [API models](https://developers.openai.com/api/docs/models)
- [API reasoning effort](https://developers.openai.com/api/docs/guides/reasoning)
