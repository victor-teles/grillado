// Plan 010: plans named after their title, and decision records proposed with a plan and written
// into the project only when the user keeps one.
import { afterEach, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { getPlan, listPlans } from "../src/cli/plans.ts";
import { Store, writeNumbered } from "../src/cli/store.ts";
import { nextNumberedName, slugOf } from "../src/core/names.ts";
import { INTERVIEW_METHOD_READ, SYNTHESIS_METHOD, SYNTHESIS_METHOD_READ, promptFragments } from "../src/core/prompts.ts";
import { dismissRecord, recordMarkdown, setRecords } from "../src/core/records.ts";
import { PlanReplySchema } from "../src/core/schema.ts";
import { createSession, setPlan } from "../src/core/session.ts";

const roots: string[] = [];
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});
function fixture(idea = "A plan") {
  const root = realpathSync(mkdtempSync(path.join(os.tmpdir(), "grillado-records-")));
  roots.push(root);
  const project = path.join(root, "project");
  mkdirSync(project);
  const store = new Store(path.join(root, "data"));
  const session = createSession({ idea, provider: "claude" });
  store.create(session, project);
  return { root, project, store, session };
}
/** What the server does when a plan is written. */
function plate(store: Store, s: ReturnType<typeof createSession>, title: string, markdown = "## Problem\nx\n") {
  store.namePlan(s, title);
  const file = store.writePlan(s.id, markdown);
  setPlan(s, { title, markdown, path: file, openDecisions: [] });
  store.save(s);
  return file;
}

describe("file names", () => {
  test("a slug is ASCII, lower case and hyphenated, without a leading Plan:, cut at a word", () => {
    expect(slugOf("Choose interview depth: Quick, Standard or Deep")).toBe("choose-interview-depth-quick-standard-or-deep");
    expect(slugOf("Plan: A shared shopping list")).toBe("a-shared-shopping-list");
    expect(slugOf("Página de reservas — São João")).toBe("pagina-de-reservas-sao-joao");
    expect(slugOf("  ../../etc/passwd  ")).toBe("etc-passwd");
    expect(slugOf("日本語")).toBe("");
    const long = slugOf("Let people save a cart and come back to it later from any of their devices without signing in again");
    expect(long.length).toBeLessThanOrEqual(60);
    expect(long.endsWith("-")).toBe(false);
    expect("let-people-save-a-cart-and-come-back-to-it-later-from-any-of-their-devices-without-signing-in-again".startsWith(long)).toBe(true);
  });

  test("the next number is one past the highest, in the folder's own width", () => {
    expect(nextNumberedName([], "interview-depth", "plan")).toBe("0001-interview-depth.md");
    expect(nextNumberedName(["0001-a.md", "0007-b.md", "notes.md", "grillado-plan-2026-11-28-b2a2f1cc.md"], "c", "plan")).toBe("0008-c.md");
    expect(nextNumberedName(["001-a.md", "009-b.md"], "c", "plan")).toBe("010-c.md");
    expect(nextNumberedName(["999-a.md"], "c", "plan")).toBe("1000-c.md");
    expect(nextNumberedName(["0003-a.md"], "", "plan")).toBe("0004-plan.md");
    // A year or a date at the start of a name is not a number of this kind.
    expect(nextNumberedName(["2026-11-28-notes.md", "12-short.md"], "c", "plan")).toBe("0001-c.md");
  });

  test("a numbered write never replaces a file", () => {
    const { root } = fixture();
    const dir = path.join(root, "out");
    const a = writeNumbered(dir, "same", "x", "one");
    const b = writeNumbered(dir, "same", "x", "two");
    expect([path.basename(a), path.basename(b)]).toEqual(["0001-same.md", "0002-same.md"]);
    expect(readFileSync(a, "utf8")).toBe("one");
  });
});

describe("a plan's file is named after its title", () => {
  test("the first write names it NNNN-<slug>.md in the plans folder; later writes and titles keep the name", () => {
    const { project, store, session } = fixture();
    expect(path.basename(session.planFile!)).toBe(`grillado-plan-${session.id}.md`);
    const file = plate(store, session, "Choose interview depth");
    expect(file).toBe(path.join(project, "docs", "plans", "0001-choose-interview-depth.md"));
    expect(readFileSync(file, "utf8")).toBe("## Problem\nx\n");
    expect(new Store(store.dir).planPath(session.id)).toBe(file);
    // Written again under another title (a reopened decision): the same file.
    expect(plate(store, session, "Something else entirely", "## Problem\ny\n")).toBe(file);
    expect(readdirSync(path.dirname(file))).toEqual(["0001-choose-interview-depth.md"]);
  });

  test("plans are numbered in the order they are written, after what the folder already holds", () => {
    const { project, store, session } = fixture();
    mkdirSync(path.join(project, "docs", "plans"), { recursive: true });
    writeFileSync(path.join(project, "docs", "plans", "0004-by-hand.md"), "mine");
    const second = createSession({ idea: "Another", provider: "claude" });
    store.create(second, project);
    expect(path.basename(plate(store, second, "Second idea"))).toBe("0005-second-idea.md");
    expect(path.basename(plate(store, session, "First idea"))).toBe("0006-first-idea.md");
    expect(readFileSync(path.join(project, "docs", "plans", "0004-by-hand.md"), "utf8")).toBe("mine");
  });

  test("a plan written before this change keeps its file", () => {
    const { store, session } = fixture();
    const old = session.planFile!;
    store.writePlan(session.id, "# Old\n");
    expect(plate(store, session, "A fine title")).toBe(old);
  });

  test("a plan kept in the data dir (no project) is left alone", () => {
    const root = mkdtempSync(path.join(os.tmpdir(), "grillado-records-"));
    roots.push(root);
    const store = new Store(root);
    const s = createSession({ idea: "No project", provider: "claude" });
    store.create(s);
    store.namePlan(s, "A title");
    expect(s.planFile).toBeUndefined();
    expect(store.planPath(s.id)).toBe(path.join(root, "sessions", s.id, "plan.md"));
  });

  test("plan list and plan get give the file", () => {
    const { store, session } = fixture();
    const file = plate(store, session, "Interview depth");
    expect(listPlans(store)[0].file).toBe(file);
    expect(getPlan(store, session.id).file).toBe(file);
  });
});

describe("decision records", () => {
  test("the plan reply takes records leniently: bad ones are dropped, none is fine", () => {
    const base = { type: "plan", title: "T", markdown: "## Problem\nx", decisions: [], openDecisions: [], steps: [] };
    expect(PlanReplySchema.parse(base).records).toEqual([]);
    const some = PlanReplySchema.parse({ ...base, records: [{ title: "", text: "x", decisions: [] }, "nope", { title: "Keep it local", text: "Because.", decisions: ["storage"] }, { title: "No text" }] });
    expect(some.records).toEqual([{ title: "Keep it local", text: "Because.", decisions: ["storage"] }]);
    expect(PlanReplySchema.parse({ ...base, records: Array.from({ length: 9 }, (_, i) => ({ title: `R${i}`, text: "x", decisions: [] })) }).records).toHaveLength(5);
  });

  test("a rewritten plan replaces waiting proposals, keeps kept ones, and a dismissed one stays gone", () => {
    const { session: s } = fixture();
    s.decisions = { storage: { key: "storage", round: 1, title: "Where?", answer: "Local", kind: "option", accepted_recommendation: true, dependsOn: [] } };
    setRecords(s, [{ title: "Keep it\n  local", text: "A.", decisions: ["storage", "made-up"] }, { title: "Web first", text: "B." }, { title: "Drop me", text: "C." }, { title: " \n ", text: "No title." }]);
    expect(s.records![0].title).toBe("Keep it local");
    expect(s.records!.map((r) => [r.key, r.state, r.decisions.join()])).toEqual([["keep-it-local", "proposed", "storage"], ["web-first", "proposed", ""], ["drop-me", "proposed", ""]]);
    s.records![0].state = "written";
    s.records![0].file = "/p/docs/adr/0001-keep-it-local.md";
    dismissRecord(s, "drop-me");
    setRecords(s, [{ title: "Keep it local", text: "Again." }, { title: "Drop me", text: "Again." }, { title: "A new one", text: "D." }]);
    expect(s.records!.map((r) => [r.key, r.state])).toEqual([["keep-it-local", "written"], ["drop-me", "dismissed"], ["a-new-one", "proposed"]]);
    expect(s.records![0].text).toBe("A.");
    expect(() => dismissRecord(s, "keep-it-local")).toThrow("already saved");
    expect(() => dismissRecord(s, "nope")).toThrow("isn’t in this plan");
    setRecords(createSession({ idea: "x", provider: "claude" }), []);
  });

  test("keeping one writes docs/adr/NNNN-<slug>.md with a link to its plan; keeping it twice writes once", () => {
    const { project, store, session } = fixture();
    plate(store, session, "Shared shopping list");
    setRecords(session, [{ title: "Keep the list on the device first", text: "It must work with no signal. A hosted database was left for later." }]);
    expect(existsSync(path.join(project, "docs", "adr"))).toBe(false);
    const file = store.writeRecord(session, "keep-the-list-on-the-device-first");
    expect(file).toBe(path.join(project, "docs", "adr", "0001-keep-the-list-on-the-device-first.md"));
    expect(readFileSync(file, "utf8")).toBe(
      "# Keep the list on the device first\n\nIt must work with no signal. A hosted database was left for later.\n\nFrom the plan [Shared shopping list](../plans/0001-shared-shopping-list.md).\n",
    );
    expect(session.records![0]).toMatchObject({ state: "written", file });
    expect(store.writeRecord(session, "keep-the-list-on-the-device-first")).toBe(file);
    expect(readdirSync(path.dirname(file))).toHaveLength(1);
  });

  test("it goes in the folder the project already uses, after its last number, and never over a file", () => {
    const { project, store, session } = fixture();
    mkdirSync(path.join(project, "docs", "decisions"), { recursive: true });
    writeFileSync(path.join(project, "docs", "decisions", "0012-event-sourced-orders.md"), "theirs");
    plate(store, session, "Carts");
    setRecords(session, [{ title: "Event sourced orders", text: "Same title as one that exists." }]);
    const file = store.writeRecord(session, "event-sourced-orders");
    expect(path.relative(project, file)).toBe(path.join("docs", "decisions", "0013-event-sourced-orders.md"));
    expect(readFileSync(path.join(project, "docs", "decisions", "0012-event-sourced-orders.md"), "utf8")).toBe("theirs");
    expect(existsSync(path.join(project, "docs", "adr"))).toBe(false);
  });

  test("a records folder that leads outside the project is refused, and nothing is written", () => {
    const { root, project, store, session } = fixture();
    const outside = path.join(root, "outside");
    mkdirSync(outside);
    mkdirSync(path.join(project, "docs"));
    symlinkSync(outside, path.join(project, "docs", "adr"));
    plate(store, session, "Carts");
    setRecords(session, [{ title: "Anything", text: "x" }]);
    expect(() => store.writeRecord(session, "anything")).toThrow("outside this project");
    expect(readdirSync(outside)).toEqual([]);
    expect(session.records![0].state).toBe("proposed");
  });

  test("a plan kept outside the project isn't linked from the record; a session with no project can't keep one", () => {
    const { root, project, store } = fixture();
    const s = createSession({ idea: "Elsewhere", provider: "claude" });
    store.create(s, project, path.join(root, "vault", "plans"));
    plate(store, s, "Elsewhere");
    setRecords(s, [{ title: "A choice", text: "Why." }]);
    expect(readFileSync(store.writeRecord(s, "a-choice"), "utf8")).toBe("# A choice\n\nWhy.\n");
    const loose = createSession({ idea: "Loose", provider: "claude" });
    store.create(loose);
    setRecords(loose, [{ title: "A choice", text: "Why." }]);
    expect(() => store.writeRecord(loose, "a-choice")).toThrow("isn’t in a project");
  });

  test("plan get lists the records that were kept", () => {
    const { store, session } = fixture();
    plate(store, session, "Carts");
    setRecords(session, [{ title: "Kept", text: "x" }, { title: "Waiting", text: "y" }]);
    const file = store.writeRecord(session, "kept");
    store.save(session);
    expect(getPlan(store, session.id).records).toEqual([{ title: "Kept", file }]);
  });

  test("the record's text is plain Markdown: a title, the paragraph, the plan link", () => {
    expect(recordMarkdown({ title: "T", text: "Body." })).toBe("# T\n\nBody.\n");
    expect(recordMarkdown({ title: "T", text: "Body." }, { title: "A [plan]", href: "../plans/0001-a.md" })).toBe("# T\n\nBody.\n\nFrom the plan [A plan](../plans/0001-a.md).\n");
  });
});

describe("the prompts", () => {
  test("a reading agent starts with the glossary and the decision records, and asks before going against one", () => {
    for (const phrase of ["CONTEXT.md or GLOSSARY.md", "docs/adr", "ask the user which holds"]) expect(INTERVIEW_METHOD_READ).toContain(phrase);
    expect(SYNTHESIS_METHOD_READ).toContain("don't propose a record for something an existing record already says");
  });
  test("the plan run is told when a decision deserves a record, and those sentences never reach the browser", () => {
    for (const phrase of ["hard to reverse", "real trade-off", "return an empty list when nothing qualifies"]) expect(SYNTHESIS_METHOD).toContain(phrase);
    expect(promptFragments().some((f) => f.includes("hard to reverse"))).toBe(true);
  });
});
