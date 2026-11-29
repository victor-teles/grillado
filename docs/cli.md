# Running Grillado

```sh
npx grillado
```

A browser tab opens. Describe the idea, answer rounds of questions (number keys pick, Enter
sends, the recommendation is preselected), confirm the decisions, and get a plan, saved as
`docs/plans/0001-<title>.md`, that cites the answer behind every decision.

## Getting back in

The link Grillado prints when it starts carries a token, and the browser keeps it only until it
is closed. If a tab says "This window isn’t connected", or your coding agent started Grillado for
you and you never saw a link, run:

```sh
npx grillado open            # the running app, or a new one started in the background
npx grillado open <plan-id>  # straight to one plan (ids: npx grillado plan list)
```

It opens the browser and prints the link. `--no-open` only prints it; `--json` gives
`{ "url", "opened", "app" }`. If you run Grillado with `--data-dir` or `$GRILLADO_HOME`, give
`open` the same one: that is how it finds the running app. An app it starts quits after 30 minutes with no browser open and
nothing running.

## Seeing options before you choose

When a question's options differ in how something looks, how a caller would use it, or how its
parts connect, the agent can give every option a preview: a UI mock, a code sketch or a diagram.
A small version of each shows under the question. **Compare** opens them side by side at full
size (one at a time on a phone); press a number or **Choose** to pick one there, and Enter sends
the round as usual. **Show me another** asks the agent for one more option with its preview, up
to six per question. The source of each preview you chose is saved in the plan under
"Chosen previews". Limits per preview: 32 KiB for a UI mock, 16 KiB and 200 lines for code,
16 KiB and 150 lines for a diagram.

## Building from a plan

A written plan has a **Build** tab: its build steps, each with a check that tells it is done.
Until your coding agent reports its first step, the tab shows the request to paste into it:
"Build the Grillado plan <id>. First run `npx -y grillado skills get build` and follow it." That
works in any agent with a shell, with nothing to set up. The agent then works through the steps
with `grillado build` (see [agents.md](agents.md)) and the tab shows what it started, what it
finished and what it verified.

- Edit a step's title or done check, move it with the arrows or Alt+↑ / Alt+↓, add one, remove
  one. Reopen a step the agent marked done when it isn't.
- When the agent needs a decision the plan doesn't cover, its question appears as a card above
  the plan, marked "Agent is waiting". Pick an option with a number key and press Enter, or type
  your own answer. Your answer is added to the plan as a decision; nothing ever answers for you.
  While a question is waiting, the browser tab's title says so and Home marks the plan.
- Send to issues uses the build steps: one issue per step.

## Your project's own words and decisions

When the project keeps a glossary (`CONTEXT.md` or `GLOSSARY.md` at the top, with a
`CONTEXT-MAP.md` or `GLOSSARY-MAP.md` when it has several) or decision records (`docs/adr`), an
agent that reads the project starts there. It uses the glossary's words, and when your idea goes
against a decision record it asks you which holds and names the record. A project without these
files is asked nothing about them.

A plan can come with **decision records**: the few decisions that are hard to reverse, would
surprise someone later, and came from a real trade-off. Most plans have none. They are listed at
the top of the plan's **Decisions** tab, each with the answers it rests on:

- **Keep in the project** saves it as the next `NNNN-<title>.md` in the project's decision records
  folder: the one it already has (`docs/adr`, `docs/adrs`, `docs/decisions`, `doc/adr` or `adr`),
  else a new `docs/adr`. It is a title, one to three sentences, and a link to the plan.
- **Not needed** drops it. Nothing is saved until you keep one, and a kept record never replaces
  a file.

## Where plans are saved

Run Grillado from your project folder. A plan is saved there when it is written, named after its
title and numbered in the order plans were written: `docs/plans/0007-saved-carts.md`. The number
follows the folder's highest one, in the width the folder already uses. Once a plan has a file,
its name stays, even when its title changes. Plans written by earlier versions keep their
`grillado-plan-<id>.md` names.

To plan for another project without restarting, click the project name in the composer and pick a
project you planned in before, or type its folder under **Other folder**. The same menu has
**Save plans in**: a folder inside the project (like `notes/plans`) or a full path elsewhere (like
`~/vault/plans`). Grillado remembers it per project. `--plans-dir <path>` sets it for one run.
Session history, settings and credentials stay in `~/.grillado`. Each session remembers its
project when you reopen it. Existing plans and imported copies keep their original storage location.

When a new session is created, Grillado takes one bounded snapshot of existing plan files in the
project (`PLAN.md`, known plan folders, and earlier Grillado exports). It uses those references as
possibly stale background for consistent follow-up questions and never refreshes them during the
session. Explicit context and current answers take precedence. Use `--no-scan` or
`GRILLADO_NO_SCAN=1` to disable both this snapshot and project-source discovery.

## Options

```
--port <n>          Port (default 4747, or the next free one). With --port, a busy port is an error.
--provider <id>     claude | codex | grok | pi
--model <id>        Passed through to the agent CLI
--max-rounds <n>    Question rounds before the plan is written (default 2)
--no-open           Don't open a browser; just print the URL
--no-scan           Don't read existing plans for context or import (also GRILLADO_NO_SCAN=1)
--no-code           Don't let the agent read this project's files (also GRILLADO_NO_CODE=1)
--plans-dir <path>  Where this folder's plans are saved (default docs/plans; relative paths
                    are inside the folder). Home can switch projects and change it too.
--exit-when-idle    Quit after 30 minutes with no browser open and nothing running
--data-dir <path>   Session data (default ~/.grillado, or $GRILLADO_HOME)
```

Requires Node.js 22 or newer.

Agent-facing commands (`grillado plan`, `grillado build`, `grillado skills`, `grillado mcp`) are
described in [agents.md](agents.md).
