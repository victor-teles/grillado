# Plan 010: Plans have names you can read, the agent reads the project's domain docs, and decisions that matter become decision records

> **Executor instructions**: Deliver the stated outcome within scope. Adapt routine
> implementation details to current code, preserve the listed contracts, and run the
> acceptance checks. Update this plan's row in `.factory/plans/README.md`.
>
> **Drift check**: `git diff --stat 3aaa7a1 -- src/cli/store.ts src/cli/found.ts src/cli/server.ts src/core web/src/app test e2e docs skill-data skills`
> and `git status --short`. Plan 009's changes are in the same tree, uncommitted.

## Status

- **Priority**: P1
- **Effort**: L
- **Risk**: MED (Grillado writes a second kind of file into the project)
- **Depends on**: 002 (reading the project), 008 (plan file appendix). Built in the same tree as 009.
- **Category**: direction (the first part of slice E, "Living docs", of plan 001)
- **Planned at**: commit `3aaa7a1` plus plan 009's uncommitted changes, 2026-11-28

## Why this matters

A plan is saved as `docs/plans/grillado-plan-2026-11-28-b2a2f1cc.md`. Nobody can tell from the
name what it plans, and a folder of them is unreadable. The owner asked (2026-11-28) for the
principle of the `grill-with-docs` skill (https://github.com/mattpocock/skills, MIT): read the
project's domain docs before asking, and write decisions down as decision records, next to the
plan files.

## Decisions (made by Victor, 2026-11-28)

| Decision | Choice |
|---|---|
| Plan file name | `NNNN-<slug of the title>.md`, numbered in the plans folder like `docs/adr`: `0007-interview-depth.md`. Plans written before keep their names. |
| When a decision record is written | Only when the user accepts it. The plan run proposes records; the plan view lists them; "Keep" writes the file. Nothing is written without a click. |
| CONTEXT.md | Read only for now. The agent reads it, uses its terms, and asks when the idea goes against a decision record. Proposing glossary terms is a later slice. |

From the skill, kept as rules:

- A record is proposed only when all three hold: hard to reverse, surprising without context,
  the result of a real trade-off. Most plans propose none.
- A record is short: a title and one to three sentences (context, what was decided, why).
- Records live in `docs/adr/`, numbered `0001-slug.md`; the folder is created with the first one.
- Missing domain docs are not mentioned and not created up front.

## Scope

**In scope**

1. **Plan file names.** `src/cli/store.ts`: a new plan's file is named when the plan is first
   written, from its title: next number in the plans folder (width of the folder's existing
   numbered files, else 4 digits) plus a slug (ASCII, lower case, hyphens, at most 60
   characters, a leading "Plan:" dropped, "plan" when nothing is left). Never overwrite an
   existing file. Once a plan has a file, its name never changes (a later title change keeps it).
   `src/cli/found.ts`: a file that is a known plan's own file is not offered for import (today
   this is told from the `grillado-plan-<id>` name; keep that for old files). The download
   uses the file's name. `plan list` / `plan get` / `list_plans` / `get_plan` give the file's path.
2. **Domain docs are read.** `src/core/prompts.ts` (`READ_FACTS`, `SYNTHESIS_METHOD_READ`): a
   reading agent starts with `CONTEXT.md` or `GLOSSARY.md` (and a `CONTEXT-MAP.md` /
   `GLOSSARY-MAP.md` next to it) and the records in `docs/adr/` when they exist, uses their
   words, and puts a conflict with a record to the user as a question that names the record.
3. **Decision records.** The plan reply gains optional `records` (title, text, the decision
   keys it rests on), parsed leniently. They are kept on the session as proposed. The plan
   view's Decisions tab lists them: Keep writes `docs/adr/NNNN-slug.md` in the session's
   project (an existing `docs/adr`, `docs/adrs`, `docs/decisions`, `doc/adr` or `adr` folder is
   used when there is one), Not needed dismisses. A written record shows its path. Sessions
   with no project get no records. `get_plan` / `plan get --json` list the written ones.
4. Docs: `README.md`, `docs/cli.md`, `docs/agents.md`, `docs/security.md`, the three skills,
   `CHANGELOG.md`, `THIRD_PARTY_NOTICES.md` (the adapted rules).

**Out of scope**

- Writing or proposing glossary terms; multi-context repositories beyond reading the map file.
- Codex and pi: they don't read the project, so they don't read the domain docs either. They
  can still propose records from the user's answers.
- Renaming plans written before this change, and renaming a plan when its title changes.
- Editing a record's text before keeping it (it can be edited in the file afterwards).

## Rules for the build

- The path of every file Grillado writes is computed by Grillado from the project folder and
  the folder's own numbering, never taken from the agent. The record's title only becomes a
  slug. A write never replaces a file (`wx`).
- A bad or missing `records` field never fails a plan.
- Prompt text adapted from the skill is credited in `THIRD_PARTY_NOTICES.md`, and every new
  prompt sentence is covered by `promptFragments()` so it can't reach the browser.
- Copy in `web/src/app/copy.ts`; curly apostrophes; no new tokens; keyboard, axe and 390 px
  checks for the new section.
- `docs/security.md` says what is written, where, and that a record needs a click.

## Test plan

- `test/store.test.ts`: names (number, slug, width, accents, empty title, no overwrite, a
  second write keeps the name, an old plan keeps its name).
- `test/found.test.ts`: a known plan's `NNNN-slug.md` is not offered for import; an unknown one is.
- A new `test/records.test.ts`: lenient parsing; writing (numbering, existing folder
  conventions, never outside the project, never over a file); dismiss; a rewritten plan keeps
  written records and replaces proposed ones.
- `test/server.test.ts`: plating names the file and proposes records; keep and dismiss over HTTP.
- `e2e/build.mjs` or a new suite with the fake agent (`FAKE_RECORDS`): the plan file's name; a
  proposed record kept from the keyboard and its file on disk; one dismissed; axe; 390 px.
- All of plan 009's commands still pass, with the full browser run.

## Done criteria

- [ ] A new plan is saved as `docs/plans/NNNN-<slug>.md`; an old plan keeps its file.
- [ ] A reading agent's prompt tells it to read the domain docs and records first.
- [ ] A proposed record is written to `docs/adr/NNNN-<slug>.md` only after Keep, and never
      replaces a file.
- [ ] `npm run typecheck`, `bun test test/`, `npm run build`, `node scripts/apostrophes.mjs`
      and every browser suite pass.
- [ ] Docs, skills, changelog and notices say what is true.

## STOP conditions

- Naming needs a change to how sessions are stored that breaks reading older sessions.
- A record can only be written by trusting a path or folder the agent names.

## Maintenance notes

- Next in slice E: proposing glossary terms, and letting Codex and pi see the domain docs
  through the project snapshot (`src/cli/project-context.ts`).
- The plans folder and `docs/adr` now share one numbering rule; keep it in one function.
