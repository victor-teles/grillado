# Grillado

Plan software with your coding agent. Describe the idea, answer a few rounds of questions in your
browser, and get a plan in which every decision is yours, cited to the answer behind it.

![A round of questions in Grillado. One question shows three UI mocks to compare, with the suggested one selected.](docs/img/round.png)

```sh
npx grillado
```

Run it from your project folder. A browser tab opens; the plan is saved there under a name you
can read, like `docs/plans/0007-saved-carts.md`, so you can commit it with your code. Inside a git
repository the agent reads the project (and only reads), its glossary and decision records too.

Needs Node.js 22 or newer and one coding agent CLI, logged in: Claude Code, Codex, Grok or pi.
No API keys: Grillado uses your CLI's own login.

## What you get

**You see options before you choose.** Options that differ in look, use or structure come with a
UI mock, a code sketch or a diagram, and Compare puts them side by side.

![Compare: three options side by side, each a different mock of the same shopping list.](docs/img/compare.png)

**Every decision is yours.** The plan cites your answer next to each line it shaped, and offers
the few decisions worth remembering as decision records for `docs/adr`, saved when you keep one.

![A written plan with its decisions listed under the text they shaped.](docs/img/plan.png)

**Your agent builds step by step.** It reports what it verified on each build step, and asks you
in Grillado, not itself, when the plan doesn't cover a decision.

![The Build tab: one step done with what was verified, one in progress, and a question from the coding agent marked "Agent is waiting".](docs/img/build.png)

## Use it from your coding agent

Install the skill once, so your agent knows when to use Grillado:

```sh
npx skills add victor-teles/grillado
```

Then ask it to "plan … with Grillado", or just "help me plan …". It runs
`npx -y grillado plan start`, you answer in the browser, and it builds from your plan.

**Claude Code**: the skill above is all you need. To use MCP instead:

```sh
claude mcp add --scope user grillado -- npx -y grillado mcp
```

**Codex**: the skill above, or MCP:

```sh
codex mcp add grillado -- npx -y grillado mcp
```

**Cursor**: the skill above, or MCP in `~/.cursor/mcp.json`:

```json
{ "mcpServers": { "grillado": { "type": "stdio", "command": "npx", "args": ["-y", "grillado", "mcp"] } } }
```

**Any other agent**: add this to your `AGENTS.md` or `CLAUDE.md`:

```markdown
When I ask to plan, scope or spec something, run `npx -y grillado skills get plan` and follow it.
When building from a Grillado plan in docs/plans, run `npx -y grillado skills get build`.
```

## More

- [Options and where plans are saved](docs/cli.md)
- [Commands and MCP tools for agents](docs/agents.md)
- [Security](docs/security.md): local only, what the agent may read, what it can't do
- [Contributing](CONTRIBUTING.md) and [third-party notices](THIRD_PARTY_NOTICES.md)
- License: [MIT](LICENSE)
