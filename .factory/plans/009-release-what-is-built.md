# Plan 009: What is built reaches users, the browser hands the plan to the agent, and the release gate is green

> **Executor instructions**: Deliver the stated outcome within scope. Adapt routine
> implementation details to current code, preserve the listed contracts, and run
> the relevant acceptance checks. Fix task-caused failures and recheck affected
> behavior. Escalate only the material conditions below. Update the plan's status
> in `.factory/plans/README.md`.
>
> **Drift check**: Compare
> `git diff --stat af7db3d -- web/src/app/build web/src/app/App.tsx web/src/app/copy.ts src/cli README.md docs e2e .github package.json`
> and `git status --short` with the recorded current state. Reconcile routine drift;
> pause dependent work if drift invalidates scope, a protected contract, or an
> unresolved product or permission decision.

## Status

- **Priority**: P1
- **Effort**: L (four small product fixes, then the release gate)
- **Risk**: MED (the browser-suite baseline is red today; its fixes are not yet sized)
- **Depends on**: none (builds on 002 to 008, all DONE)
- **Category**: dx
- **Planned at**: commit `af7db3d`, 2026-11-28, branch `t3/factory-plan-product-ux`. The tree
  was dirty with another session's work in 12 files (`e2e/found.mjs`, `e2e/mcp.mjs`,
  `e2e/previews.mjs`, `e2e/run.mjs`, `src/cli/found.ts`, `src/cli/mcp.ts`, `test/found.test.ts`,
  `web/src/app/found/Found.tsx`, `web/src/app/preview/Preview.tsx`, `web/src/app/types.ts`,
  `web/src/styles/found.css`, `web/src/styles/grillado.css`). Those changes are not part of this
  plan. Keep them; do not revert or reformat them.

## Why this matters

The last published version is 0.1.7 (tag `v0.1.7`, 2026-10-31). Everything that sets Grillado
apart from the plan modes built into coding agents (code reading, option previews, the
`grillado plan` and `grillado build` commands, the build loop) sits in five commits on this
branch that no user can install. A product critique on 2026-11-28 (one real session on this
repository, plus market research) also found four small breaks on the path a new user walks,
and a release gate that checks 1 of 25 browser suites.

When this plan lands, the branch can be merged and tagged with confidence: a new user sees what
Grillado does before installing, can get from a finished plan to a building agent without
reading the docs, can get back into the app after closing the browser, and every browser suite
runs before a publish.

## Current state

Facts verified at `af7db3d`:

**The handoff from the browser to the coding agent is hidden.**
- `web/src/app/build/Build.tsx:214-221`: the Build tab header shows a title, "0 of 9 done ·
  Revision 1", and one line from `web/src/app/copy.ts:78`:
  `buildHint: "Your coding agent builds these in order and reports back here."`
  Nothing there tells the user what to say to the agent.
- The only handoff text is in the plan's overflow menu, "Use in your editor…"
  (`web/src/app/Plan.tsx:426`), which opens the MCP setup sheet. Its last line is
  `request: "Build the Grillado plan “{title}”."` (`web/src/app/mcp/UseInEditor.tsx:24`). That
  line only works after MCP or the skill is set up. The route that needs no setup, decided in
  plan 004, is the shell: `npx -y grillado skills get build` (`skill-data/build/SKILL.md`).

**Getting back into the app needs a terminal the user may not have.**
- The token arrives once in the URL and becomes a session cookie with no lifetime
  (`src/cli/server.ts:422`):
  `res.setHeader("Set-Cookie", \`${this.cookieName}=${this.token}; Path=/; HttpOnly; SameSite=Strict\`);`
- Without the cookie, every API call returns 401 with
  `"Open the link printed in your terminal."` (`src/cli/server.ts:385`), and the page shows
  "This window isn’t connected / Open the link printed in your terminal to use this Grillado
  window." (`web/src/app/App.tsx:141-152`).
- When a coding agent starts the app in the background (`startApp`,
  `src/cli/plan-command.ts:223`), no terminal ever printed a link.
- The running app's port and token are already on disk: `Store.readServerInfo()`
  (`src/cli/store.ts:101-109`) reads `server.json` (mode 0600) and checks the pid is alive.
  `sessionUrl(store, id)` (`src/cli/plans.ts:140-143`) builds a session link from it.
- Shell commands are routed in `src/cli/main.ts:32`:
  `if (argv[0] === "skills" || argv[0] === "plan" || argv[0] === "build") {`

**A project has two names.**
- Home names a linked git worktree after its repository (`resolveProject`,
  `src/cli/found.ts:63-73`, comment: `"grillado", not "t3-c5569690-…"`).
- The session header uses the folder name: `web/src/app/App.tsx:234` takes
  `session.readRoot.split(/[\\/]/).pop()`. Recent rows and known projects use
  `path.basename(...)` (`src/cli/server.ts:668`, `:925`, `:958`).
- Seen in the critique run: Home said "Reads grillado", the session said
  "Reads t3-c5569690-3dbc0de885c80d3c".

**The README shows nothing.** `README.md` is 1.9 KB of text with no image. `e2e/shots.mjs`
already takes screenshots of most screens with the fake agent, but writes to
`/workspace/grillado-shots/v1.2` and has no shots of previews, Compare, the Build tab or an ask.

**The release gate.**
- `.github/workflows/publish.yml:59-62` runs `node e2e/run.mjs` only. `package.json`'s `e2e`
  script chains 25 suites with `&&`.
- There is no workflow for pushes or pull requests.
- Unit tests and typecheck are green at planning time: `bun test test/` gave 705 pass, 0 fail
  (68 s); `npm run typecheck` exited 0.
- Seven browser suites were failing on the owner's Mac before any change (noted 2026-11-26 to
  2026-11-28, not rerun during planning):

  | Suite | Symptom |
  |---|---|
  | `e2e/comments.mjs` | ⌘B / ⌘I in the Markdown view (2 checks) |
  | `e2e/slash.mjs` | the wait for `.slm` times out (1) |
  | `e2e/accept-hold.mjs` | "t60: the deletion is mid-fade", dark and light (2); a timing check |
  | `e2e/thread-menu.mjs` | axe color-contrast on the phone action sheet's "Apply feedback" button (2) |
  | `e2e/refind.mjs` | crashes in `editOnDisk` with an undefined path |
  | `e2e/demo-findings.mjs` | "Show file location copies the whole path" (4) |
  | `e2e/issues.mjs` | crashes reading `plan.md` from `.grillado/sessions/<id>/`; plans are saved in the project folder since commit `feat: save new plans in the project folder (#48)` |

  `e2e/grounded.mjs` sometimes times out inside a full run and passes alone.

**Conventions that apply.**
- On-screen copy lives in `web/src/app/copy.ts` as templates with `{slots}`, filled by `fmt`.
  Never build a sentence by concatenation and never hard-code an agent's name in a sentence.
- On-screen copy uses curly apostrophes. `node scripts/apostrophes.mjs` lists violations.
- `npm run build` ends with `scripts/check-banned.mjs`, which fails the build if hidden prompt
  text or a banned term reaches the bundle.
- Shell commands for agents follow `src/cli/plan-command.ts`: result on stdout, hints and errors
  on stderr, exit 0 for a result, 1 for a problem at run time, 2 for wrong usage, `--json` and
  `--data-dir` on every command. Tests for them are in `test/agent-commands.test.ts`.
- Browser suites are plain Node scripts under `e2e/` that drive `dist/cli.js` with the fake agent
  (`test/fixtures/fake-agent.mjs`). `e2e/build.mjs` is the pattern for the Build tab.
  `e2e/wait.mjs` has the condition-wait helper; use it, not fixed sleeps.
- Commits use `feat:`, `fix:`, `ci:`, `docs:` prefixes (see `git log --oneline`).

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Install | `bun install` | exit 0 |
| Typecheck | `npm run typecheck` | exit 0, no output after the script line |
| Unit and integration tests | `bun test test/` | 705 or more pass, 0 fail |
| Build | `npm run build` | exit 0 (web, CLI, banned-content check) |
| Apostrophes | `node scripts/apostrophes.mjs` | no violations listed |
| One browser suite | `CHROME_PATH=<chrome> node e2e/build.mjs` | exit 0, no failed check |
| All browser suites | `CHROME_PATH=<chrome> npm run e2e` | exit 0 |
| Screenshots | `CHROME_PATH=<chrome> node e2e/shots.mjs <outDir>` | PNG files in `<outDir>` |

On macOS `<chrome>` is Playwright's Chromium, for example
`~/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`.
On GitHub's Ubuntu runner it is `/usr/bin/google-chrome`. Build before any browser suite: they
run `dist/cli.js`. If another session is working in the same worktree, build into a scratch
folder and point the suite at it instead of overwriting `dist/`.

## Implementation rules relevant to this plan

- **One primary action per surface, and it works from the keyboard.** The Build tab's new block
  must be reachable by Tab and its Copy button must work with Enter and Space.
- **Trust is visible; plain words.** The handoff text is something the user can read and
  understand before pasting it. No method names, no jargon.
- **Quiet by default.** Reuse existing classes and tokens (`.well`, `.btn`, `CopyButton`). No new
  color token, font weight or looping animation.
- **Works everywhere.** Every changed screen passes axe and has no horizontal scroll at 390 px,
  in dark and light. Add those checks to the suite that covers the screen.
- **Local and keyless stays true.** No new network call, no telemetry.
- **The token never leaves a channel the local user owns.** `grillado open` may print the
  tokened URL to its own stdout, as startup does. No unauthenticated HTTP response may contain
  the token, the data dir or a local path.
- **Only the user answers.** Nothing in this plan lets a command answer a question, confirm a
  plan or answer an ask.
- **Fix the right side of a failing check.** When a browser check fails because the product is
  wrong (a contrast failure, a broken shortcut), fix the product. When the check is stale (it
  looks for a file where plans used to be saved), fix the check. Never delete a check to get to
  green; a check that cannot be made reliable is moved to a named skip list with a one-line
  reason, and the hand-back lists it.

## Scope

**In scope:**
- `web/src/app/build/Build.tsx`, `web/src/app/copy.ts`, `web/src/app/App.tsx`,
  `web/src/app/types.ts`, `web/src/styles/grillado.css` (only rules for the new block)
- `src/cli/main.ts`, `src/cli/args.ts` (help text), `src/cli/launch.ts`, `src/cli/server.ts`
  (app state, the 401 text, project names), `src/cli/open-command.ts` (create)
- `test/agent-commands.test.ts`, `test/server.test.ts`, `test/found.test.ts`
- `e2e/*.mjs` (new checks; fixes to the seven failing suites), `package.json` (`e2e` script only)
- Product files a failing browser check proves wrong, limited to what that check needs
- `README.md`, `docs/cli.md`, `docs/agents.md`, `docs/security.md`, `docs/img/` (create),
  `CHANGELOG.md` (create)
- `.github/workflows/publish.yml`, `.github/workflows/ci.yml` (create)
- `.factory/plans/README.md` (status row)

**Out of scope:**
- The version number, tags, merging to `main`, pushing and publishing. `npm version` writes the
  version and the tag; that is the owner's step (see "Hand-back").
- Interview depth, plan length, question selection, the speed of the first round, proof that a
  build step is done, OS notifications, new agents. Each is a later plan (see the index).
- The word "plan.md" in on-screen copy. It appears in over 30 places as the generic name for the
  plan file although the file is `grillado-plan-<id>.md`. Renaming it touches many suites; it is
  deferred (see Maintenance notes).
- What plain `grillado` does when an app is already running on the same data dir.
- The 12 files with another session's uncommitted work, except where a step below names one.

## Git workflow

- Work on the current branch, `t3/factory-plan-product-ux`, unless the operator names another.
- Commit only if the operator authorizes it; one commit per step group, with the prefixes above.
- Do not push, tag, open a pull request or publish.

## Steps

### Step 1: The Build tab tells the user how to start the build

In `BuildTab` (`web/src/app/build/Build.tsx:182`), under the `sub` line (`:221`), show a "start" block
while the plan has at least one step, no step is `started` or `done`, and `b.asks` is empty:

- A short lead from `copy.ts`, for example "Paste this into your coding agent to start."
- A well with the request text and a Copy button. Reuse `CopyButton` and the well markup the way
  `web/src/app/mcp/UseInEditor.tsx` does, including its failed-copy fallback (the text is
  selected so the user can copy it by hand).
- The request text, built with `fmt` from one template:
  `Build the Grillado plan {id}. First run \`{cli} skills get build\` and follow it.`
  `{id}` is the session id. `{cli}` is how this build of Grillado is run: `npx -y grillado` for
  an installed package, or the absolute `node` and `cli.js` paths for a local checkout. Add an
  exported helper next to `mcpLaunch` in `src/cli/launch.ts` that returns that prefix from the
  existing `runner()`, and send it in the app state next to `mcp` (`src/cli/server.ts:672`,
  type in `web/src/app/types.ts:157`). When the data dir is not the default, append one
  sentence to the request: `Add --data-dir {dir} to every grillado command.`

Once the agent reports a step started or done, or asks, the block is gone: the tab then shows
progress. A plan with no steps keeps today's `buildNone` text and shows no block.

**Evidence**: extend `e2e/build.mjs`: on a plated plan with untouched steps the block is
visible, Copy puts exactly the request text on the clipboard, the text contains the session id
and `skills get build`; after `grillado build start <id>` the block is gone; axe passes and
there is no horizontal scroll at 390 px in dark and light.

### Step 2: `grillado open` gets the user back in

Create `src/cli/open-command.ts` and route `argv[0] === "open"` to it in `src/cli/main.ts:32`.

```
grillado open [<plan-id>] [--no-open] [--json] [--data-dir <path>]
```

- An app is running for the data dir (`store.readServerInfo()`): the link is
  `http://127.0.0.1:<port>/?t=<token>`, or `sessionUrl(store, id)` when a plan id is given.
  Print it on stdout and open the browser with `openBrowser` (`src/cli/open.ts`) unless
  `--no-open` or `canOpenBrowser()` is false. Exit 0.
- No app is running: start one with `startApp` (`src/cli/plan-command.ts:223`), as
  `plan start` does, then proceed as above. If it does not come up, print how to start it
  (`appLine`) on stderr and exit 1.
- An unknown plan id: exit 1 with the same wording `plan get` uses. Wrong usage: exit 2.
- `--json`: `{ "url": "...", "opened": true|false }`.

Then change the two texts that point at a terminal link:
- `web/src/app/App.tsx:147-150`: keep the heading; the body says to run `npx grillado open` in
  a terminal, shows the command in a well with a Copy button, and keeps `role="alert"`. Move
  the strings to `copy.ts`.
- `src/cli/server.ts:385`: `{ error: "Run `npx grillado open` to open Grillado." }`.

Add the command to `HELP` in `src/cli/args.ts`, to `docs/cli.md`, and one line to
`docs/security.md` (it prints the same tokened link the app prints at startup, read from
`server.json`, mode 0600).

**Evidence**: new tests in `test/agent-commands.test.ts`, modelled on its
`describe("an app started for the agent")` block: with an app running, `open --no-open --json`
returns its URL with the token and exits 0; with a plan id the path is `/s/<id>`; with no app,
one is started; an unknown id exits 1; an unknown flag exits 2. In a browser suite (extend
`e2e/run.mjs` or `e2e/mcp.mjs`): a fresh browser context without the cookie shows the new
text, and loading the URL that `open --no-open` printed shows Home.

### Step 3: A project has one name

Make the session header, Recent and the known-projects list use the same name Home uses: a
linked worktree is named after its repository.

- In `src/cli/server.ts`, add one cached lookup from a project root to its display name, filled
  from `resolveProject` (`src/cli/found.ts:63`), and use it at `:668`, `:925` (as the fallback)
  and `:958`.
- Send the name with the session view and use it in `web/src/app/App.tsx:234` in place of
  splitting `readRoot`.
- The lookup must not block a request on `git`: resolve when a session is created, opened or
  listed for the first time, fall back to the folder name until then.

**Evidence**: a server test modelled on `test/found.test.ts:232` ("a linked worktree is named
after its repository"): for a session whose project is a linked worktree, the session view and
the Recent row both carry the repository's name.

### Step 4: Every browser suite is green, and the gate runs all of them

1. Build, then run `npm run e2e` suite by suite and record which fail. Start from the table in
   "Current state"; rerun `e2e/grounded.mjs` alone before believing a failure there.
2. Fix each failure on the right side (see the rule above). Expected: `issues.mjs` and
   `refind.mjs` are stale since plans moved to the project folder; `thread-menu.mjs` is a real
   contrast failure in the product; `accept-hold.mjs` needs a condition wait instead of a
   60 ms timing sample; the ⌘B / ⌘I and `.slm` failures may be macOS-only key handling, so
   check them on Linux too before changing the product.
3. Add `.github/workflows/ci.yml`: on pull requests and pushes to `main`, with the same setup
   steps as `publish.yml` (checkout, Node 24, Bun, `bun install --frozen-lockfile`), run
   `npm run typecheck`, `npm test`, `npm run build`, then `npm run e2e` with
   `CHROME_PATH=/usr/bin/google-chrome`. Give the e2e step its own time limit, set from the
   measured duration of a full run with headroom. `permissions: contents: read` only.
4. In `publish.yml`, replace `node e2e/run.mjs` (line 62) with `npm run e2e` and raise that
   step's and the job's time limits to match. Publishing stays conditional on a tag push.

**Evidence**: `CHROME_PATH=<chrome> npm run e2e` exits 0 locally. The CI workflow cannot be
proven locally: check its YAML by reading it against `publish.yml`, and say in the hand-back
that its first real run is on the owner's next push.

### Step 5: The README shows the product

1. Add the missing shots to `e2e/shots.mjs` (or a small sibling script that reuses its helpers):
   a round with a question that has previews, Compare open, a plan with cited decisions, and
   the Build tab with an ask card marked "Agent is waiting". `e2e/previews.mjs` and
   `e2e/build.mjs` show how to get the fake agent into those states. Take them in dark at
   1440×900. A shot must not show a path from the machine it was taken on (Home's footer names
   the data dir: crop it or do not shoot Home).
2. Save four PNGs under `docs/img/`, each under 300 KB.
3. In `README.md`, keep the install guide and add, right under the opening paragraph: one image
   (the round with previews), then three short lines on what makes it different, each with its
   image or a link to it: every decision is yours and cited; you see options before you choose;
   your agent builds step by step and asks you, not itself, when the plan is silent. Give every
   image real alt text. Use relative paths; `docs/` is not in the npm tarball (`files` in
   `package.json`), so the hand-back must say to check how the images render on the npm page
   after the first release.
4. Check every command in `README.md`, `docs/cli.md` and `docs/agents.md` against
   `node dist/cli.js --help`, `plan --help`, `build --help` and `skills list`.
5. Create `CHANGELOG.md` with a "0.2.0" entry in plain words: reads your project (Claude Code and
   Grok), option previews with Compare and Show me another, `grillado plan` / `build` /
   `skills` / `open`, the Build tab and asks, project switching and the plans folder, diagrams
   drawn by pele. Note what does not work yet: Codex and pi do not read the project.

## Test plan

- `test/agent-commands.test.ts`: the five `open` cases in step 2.
- A server test: the worktree name in the session view and Recent (step 3).
- `e2e/build.mjs`: the start block (shown, copied text, gone after a start, axe, 390 px).
- One browser suite: the disconnected screen's new text and the way back through `open`.
- The seven suites in the table pass, or are on the skip list with a reason.
- Verification: `npm run typecheck`, `bun test test/`, `npm run build`,
  `node scripts/apostrophes.mjs`, `CHROME_PATH=<chrome> npm run e2e`, all exit 0.

## Done criteria

- [ ] On a freshly plated plan, the Build tab shows the request to paste, and its Copy button
      copies text that names the plan id and `skills get build`.
- [ ] `node dist/cli.js open --no-open` prints a link that opens Home in a browser with no cookie.
- [ ] The disconnected screen and the 401 reply no longer mention a link printed in a terminal:
      `grep -rn "printed in your terminal" src web/src` returns nothing.
- [ ] In a linked worktree, Home and the session header show the same project name.
- [ ] `CHROME_PATH=<chrome> npm run e2e` exits 0; any skipped check is listed with its reason.
- [ ] `.github/workflows/ci.yml` exists and `publish.yml` runs `npm run e2e`.
- [ ] `README.md` shows at least one image from `docs/img/`, and every command in it matches
      `--help`.
- [ ] `CHANGELOG.md` has a 0.2.0 entry.
- [ ] `npm run typecheck`, `bun test test/`, `npm run build` and `node scripts/apostrophes.mjs`
      pass.
- [ ] `package.json`'s version is unchanged and nothing was tagged, pushed or published.
- [ ] `.factory/plans/README.md` row 009 is updated.

## STOP conditions

Pause and report when:

- A failing browser check points at a product bug whose fix is larger than the check's own
  screen (for example a change to how plans are stored or how sessions are saved).
- Making the full browser run pass on Linux and macOS needs more than three checks on the skip
  list. That means the baseline needs its own plan.
- `grillado open` cannot be built without putting the token in an unauthenticated response or
  changing how the token or cookie works.
- The other session's uncommitted changes conflict with a step (the same lines in
  `e2e/run.mjs`, `e2e/mcp.mjs`, `web/src/app/types.ts` or `web/src/styles/grillado.css`). Ask
  the owner which side wins; do not overwrite.

Continue with the independent steps meanwhile: steps 1, 2, 3 and 5 do not depend on step 4.

## Hand-back (the owner's steps, not the executor's)

1. Review and commit, merge the branch to `main`.
2. Run the publish workflow by hand once (it verifies without publishing), then
   `npm version minor` and `git push origin main --follow-tags` (see `CONTRIBUTING.md`).
3. After publishing: `npx grillado@latest plan --help` and `npx skills add victor-teles/grillado`
   work (plan 004 was waiting on a release for both), and the README images render on the npm
   page.

## Open decision for the owner

- **Should the plan's top bar lead with building?** After plating, the one primary button is
  "Copy Markdown". This plan leaves it and puts the request in the Build tab. The stronger move
  is a primary "Start building" that opens the Build tab, with Copy Markdown in the menu.
  Recommended, but it changes the plan view's main action, so it is not done here.

## Maintenance notes

- The request text in step 1 and `skill-data/build/SKILL.md` must stay in step: if the build
  skill is renamed, the request breaks. `test/agent-commands.test.ts` already has a "the skill
  text matches the CLI" block; add the request there if it is cheap.
- A session cookie still dies with the browser. `grillado open` is the way back; a longer cookie
  would not help because the token changes on every start.
- Deferred: "plan.md" as the on-screen name of a file called `grillado-plan-<id>.md`
  (`web/src/app/editor/PlanEditor.tsx:285` and about 30 other places).
- Deferred: plain `grillado` starts a second app on the next free port when one is already
  running for the same data dir. Consider making it open the running one.
- A reviewer should look hardest at step 4: each fix to a failing check, and whether it fixed
  the product or loosened the check.
