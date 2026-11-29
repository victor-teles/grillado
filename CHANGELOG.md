# Changelog

## 0.2.0

Grillado now knows your project, shows you options, and stays with your coding agent while it
builds.

**Knows your code**
- Inside a git repository the agent reads your project (and only reads) while it asks and writes
  the plan. Questions show the files they rest on, a "Found in your code" list says what it did
  not need to ask, and the plan lists the files the work touches.
- You see what it is reading as it reads, can skip the reading for one run, and can correct a
  finding that is wrong. Turn reading off per project on Home, or everywhere with `--no-code`.
- Works with Claude Code and Grok. Codex and pi don't read the project yet: they plan from your
  idea and answers, as before.

**See before you choose**
- An option can carry a preview: a UI mock, a code sketch or a diagram. **Compare** puts them
  side by side; **Show me another** asks for one more option.
- Diagrams are drawn by [pele](https://pele.run).

**Your project's words and decisions**
- A plan's file has a name you can read: `docs/plans/0007-saved-carts.md`, numbered in the order
  plans were written. Plans from earlier versions keep their names.
- An agent that reads the project starts with its glossary (`CONTEXT.md` or `GLOSSARY.md`) and
  its decision records (`docs/adr`), uses their words, and asks you before going against a record.
- A plan can propose decision records for the few decisions worth remembering. They are listed
  in the Decisions tab; **Keep in the project** saves one as `docs/adr/NNNN-<title>.md`. Nothing
  is saved until you keep it.

**From plan to build**
- Every plan ends with build steps, each with a check that tells it is done. The **Build** tab
  shows them; edit, reorder, add and remove them there.
- The Build tab gives you the request to paste into your coding agent to start.
- Your coding agent reports each step with what it verified (`grillado build`). When the plan
  doesn't cover a decision it asks you in Grillado, on a card marked "Agent is waiting", and your
  answer becomes a cited decision in the plan.
- Send to issues uses the build steps: one issue per step.

**For coding agents**
- `npx skills add victor-teles/grillado` installs a skill so your agent reaches for Grillado when
  you ask to plan something.
- New shell commands, no setup needed: `grillado plan` (start, wait, get, list, comment),
  `grillado build` (next, start, done, ask, wait, withdraw) and `grillado skills`. Each has a
  matching MCP tool.

**Around the edges**
- `grillado open` gets you back into the app when a tab says it isn't connected, or when your
  agent started Grillado for you.
- Pick the project on Home and choose where its plans are saved (`--plans-dir` for one run).
- A git worktree goes by its repository's name everywhere.
