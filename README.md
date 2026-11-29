<p align="center">
  <img src=".github/assets/banner.png" alt="Grillado: plan software with your coding agent. Run npx grillado. Beside it, a saved plan whose lines cite the answers behind them." width="100%">
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/grillado"><img src="https://img.shields.io/npm/v/grillado?label=npm&color=e8833a" alt="npm version"></a>
  <img src="https://img.shields.io/node/v/grillado?color=e8833a" alt="Node.js 22 or later">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-e8833a" alt="MIT license"></a>
</p>

# Grillado

Plan software with your coding agent. Describe an idea, answer a few rounds of questions in your browser, and get a plan in which every decision is yours, with the answer behind it cited next to each line. Then your agent builds from it, step by step.

```sh
npx grillado
```

![A round of questions in Grillado. One question shows three UI mocks to compare, with the suggested one selected.](docs/img/round.png)

## Quick start

You need Node.js 22 or later and one coding agent CLI, signed in: Claude Code, Codex, Grok or pi. Grillado uses the CLI’s own sign-in, so you need no API key.

1. Run `npx grillado` in your project folder. A browser tab opens.
2. Describe the idea and answer the rounds. Number keys pick an option, Enter sends the round.
3. Read the plan and comment on it. It is saved as `docs/plans/0007-saved-carts.md`, ready to commit.

Inside a git repository, Claude Code and Grok first read the project, including its glossary (`CONTEXT.md`) and decision records (`docs/adr`), so they don’t ask what the code already answers.

## What you get

- **Options you can see.** When options differ in look, use or structure, each comes with a UI mock, a code sketch or a diagram. **Compare** shows them side by side.
- **Decisions that stay yours.** The plan cites your answer next to each line it shaped. The few decisions worth keeping become decision records in `docs/adr`, written only when you click **Keep**.
- **A build you can follow.** Your agent reports what it verified on each step, and asks you in Grillado when the plan doesn’t cover a decision.

![A written plan with its decisions listed under the text they shaped.](docs/img/plan.png)

![The Build tab: one step done with what was verified, one in progress, and a question from the coding agent marked “Agent is waiting”.](docs/img/build.png)

## Use it from your coding agent

Install the skill once. Then ask your agent to “plan … with Grillado”, or just “help me plan …”:

```sh
npx skills add victor-teles/grillado
```

The agent starts Grillado, you answer in the browser, and it builds from your plan. To use MCP instead of the skill:

```sh
claude mcp add --scope user grillado -- npx -y grillado mcp   # Claude Code
codex mcp add grillado -- npx -y grillado mcp                 # Codex
```

For Cursor, add `{ "mcpServers": { "grillado": { "type": "stdio", "command": "npx", "args": ["-y", "grillado", "mcp"] } } }` to `~/.cursor/mcp.json`. For any other agent, add this to `AGENTS.md` or `CLAUDE.md`:

```markdown
When I ask to plan, scope or spec something, run `npx -y grillado skills get plan` and follow it.
When building from a Grillado plan in docs/plans, run `npx -y grillado skills get build`.
```

## Security

- **Local only.** The app listens on `127.0.0.1` and needs the token from the link it prints. Lost the tab? Run `npx grillado open`.
- **The agent only reads.** Claude Code and Grok read your project with read-only tools: no edits, no commands. Environment files, keys and `.git` are denied. Codex and pi don’t read it yet.
- **Two kinds of file, nothing else.** Grillado writes the plan and, when you click **Keep**, a decision record. It picks the folder and the file name, and never replaces a file.

## Documentation

- [Running Grillado](docs/cli.md): options, previews, building, where plans are saved.
- [Commands and MCP tools for agents](docs/agents.md).
- [Security](docs/security.md): what each agent may read, and every file Grillado writes.
- [Contributing](CONTRIBUTING.md), [changelog](CHANGELOG.md) and [third-party notices](THIRD_PARTY_NOTICES.md).

## License

[MIT](LICENSE). The rules for reading domain docs and proposing decision records are adapted from Matt Pocock’s [skills](https://github.com/mattpocock/skills) (MIT).
