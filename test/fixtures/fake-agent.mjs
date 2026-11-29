#!/usr/bin/env node
// A stand-in for the claude / codex / grok / pi CLIs. It speaks each CLI's output format and plays
// a small deterministic interview, so tests and the e2e run exercise the real adapters end to end.
// Env: FAKE_MODE (ok | auth | rate | garbage | garbage-once | dependent-once | plan-early-once |
// leak-once | slow | broken-version | long), FAKE_GROK_FORMAT (legacy: grok 1.0.67's one-line envelope), FAKE_COMMENT (leak-once | bad-edit-once | swap), FAKE_COMMENT_DELAY_MS,
// FAKE_EDIT2_FILE (when it exists, its text is the second edit's "after"), FAKE_DELAY_MS, FAKE_STATE_DIR (counters), FAKE_LOG (jsonl of invocations),
// FAKE_CTL (JSON env overrides, read per run), FAKE_REPLY_TEXT (a comment reply to use), FAKE_STREAM_CUT (hold/fail right after this text), FAKE_STREAM (hold | fail | retry-once: Claude's stream-json, #97), FAKE_STREAM_MS (pause per chunk, default 25), FAKE_GATE (stream only once this file exists),
// FAKE_PLAN_OMIT (decision keys the plan leaves out, comma-separated), FAKE_ADDPLAN (none | fail-once | fail | bad-once), FAKE_ADDPLAN_DELAY_MS,
// Read access (plan 002): a round or plan prompt that asks for findings/touches gets evidence, findings and touches back, some of them
// paths Grillado must drop (outside the project, sensitive, missing); FAKE_READ_FINDING overrides the good finding's fact.
// FAKE_READ_TRAIL (plan 003): Claude's stream-json prints these tool calls first, comma-separated Tool:target (Read:package.json,
// Grep:autosave, Glob:**/*), FAKE_READ_TRAIL_MS apart; Read targets are made absolute like Claude's.
// Option previews: FAKE_PREVIEWS (ui | code | diagram | demo: the "platform" question's options carry previews, demo's each a different mock; big-once: the first reply's
// are over the limit; partial: one option's never fits; evil: ui previews with a script and requests to FAKE_PREVIEW_EVIL_URL),
// FAKE_ANOTHER (fail | dup: "Show me another" never works), FAKE_ANOTHER_DELAY_MS.
// FAKE_PLAN_OPEN (open lines the plan writer lists by itself, "|"-separated), FAKE_PLAN_SCOPE (the plan's Out of scope lines, "|"-separated).
// FAKE_STEPS (none | none-once | bare-once): the plan's build steps (plan-to-build loop).
// FAKE_RECORDS (two | bad): the plan proposes decision records (plan 010); bad: one usable record among broken ones.
// FAKE_IMPORT (fail | fail-once), FAKE_IMPORT_DELAY_MS, FAKE_SPLIT (fail | many), FAKE_SPLIT_DELAY_MS, FAKE_SPLIT_LOG (a file that gets one line per split run), FAKE_GROUP (empty | missing | dup | invent).
import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const [name, ...args] = process.argv.slice(2);
// FAKE_CTL: a JSON file of env overrides read at every run, so one e2e server can switch modes.
if (process.env.FAKE_CTL && existsSync(process.env.FAKE_CTL)) Object.assign(process.env, JSON.parse(readFileSync(process.env.FAKE_CTL, "utf8") || "{}"));
const mode = process.env.FAKE_MODE ?? "ok";
const stateDir = process.env.FAKE_STATE_DIR ?? "/tmp";

if (args[0] === "--version") {
  if (mode === "broken-version") {
    console.error("segfault-ish");
    process.exit(3);
  }
  // The real Grok CLI 1.0.70 prints "grok 1.0.70 (f50904eaee6c)": the bracket holds a commit hash, not a name.
  console.log(name === "grok" && process.env.FAKE_GROK_FORMAT !== "legacy" ? `${name} 9.9.9-fake (f50904eaee6c)` : `${name} 9.9.9-fake`);
  process.exit(0);
}
if (args[0] === "--help") {
  console.log(name === "grok" && mode !== "wrong-grok" ? "Usage: grok [OPTIONS]\n  --output-format <F>" : `Usage: ${name}`);
  process.exit(0);
}

const flag = (f) => {
  const i = args.indexOf(f);
  return i === -1 ? undefined : args[i + 1];
};
const readStdin = () => {
  try {
    return readFileSync(0, "utf8");
  } catch {
    return "";
  }
};

let system = "";
let prompt = "";
if (name === "claude") {
  system = readFileSync(flag("--system-prompt-file"), "utf8");
  prompt = readStdin();
} else if (name === "codex") {
  prompt = readStdin();
  system = prompt;
} else if (name === "grok") {
  system = flag("--system-prompt-override") ?? "";
  prompt = readFileSync(flag("--prompt-file"), "utf8");
} else if (name === "pi") {
  system = flag("--system-prompt") ?? "";
  prompt = readStdin();
}

if (process.env.FAKE_LOG) {
  appendFileSync(process.env.FAKE_LOG, `${JSON.stringify({ name, pid: process.pid, args, cwd: process.cwd(), promptBytes: prompt.length })}\n`);
}

const once = (key) => {
  const file = path.join(stateDir, `fake-once-${key}`);
  if (existsSync(file)) return false;
  writeFileSync(file, "1");
  return true;
};

function fail(kind) {
  const msg = kind === "auth" ? authMessage() : "429 Too Many Requests: rate limit reached";
  if (name === "claude") {
    console.log(JSON.stringify({ type: "result", is_error: true, result: msg, api_error_status: kind === "rate" ? 429 : null }));
    process.exit(1);
  }
  if (name === "grok") {
    console.log(JSON.stringify({ type: "error", message: msg }));
    console.error(`Error: ${msg}`);
    process.exit(1);
  }
  if (name === "pi") {
    const m = { role: "assistant", content: [], stopReason: "error", errorMessage: msg };
    console.log(JSON.stringify({ type: "message_end", message: m }));
    process.exit(0); // pi exits 0 on model errors
  }
  console.error(`ERROR: ${msg}`);
  process.exit(1);
}
function authMessage() {
  return {
    claude: "Not logged in · Please run /login",
    codex: "unexpected status 401 Unauthorized: Missing bearer or basic authentication in header",
    grok: "Not signed in. To authenticate without a browser, run:\n  grok login --device-code",
    pi: "401 invalid api key",
  }[name];
}

if (mode === "auth") fail("auth");
if (mode === "rate") fail("rate");
if (mode === "slow") await new Promise((r) => setTimeout(r, 60_000));
// FAKE_DELAY_MS: answer every turn after a pause (screenshots of the waiting states).
if (process.env.FAKE_DELAY_MS) await new Promise((r) => setTimeout(r, Number(process.env.FAKE_DELAY_MS)));

const state = JSON.parse(prompt.match(/<state>([\s\S]*?)<\/state>/)?.[1] ?? "{}");
const isPlan = /"type":"plan"/.test(system);
const isComment = /"type":"reply"/.test(system);
const isEdit = /"type":"edits"/.test(system);
const isDiagram = /"type":"diagram"/.test(system);
const isAddPlan = /"type":"addplan"/.test(system);
const isImport = /"type":"decisions"/.test(system);
const isGroup = /"type":"groups"/.test(system);
const isSplit = /"type":"slices"/.test(system) || isGroup;
const isAnother = /"type":"option"/.test(system);
/** "Show me another" sends the question as a second <state> tag. */
const asked = isAnother ? JSON.parse([...prompt.matchAll(/<state>([\s\S]*?)<\/state>/g)][1]?.[1] ?? "{}") : null;

// ---- option previews
const NONE = { kind: "none", lang: "", source: "" };
const evilUrl = process.env.FAKE_PREVIEW_EVIL_URL ?? "http://127.0.0.1:9/";
function uiPreview(label, evil) {
  const bad = evil
    ? `<script>fetch("${evilUrl}script");document.title="ran";try{parent.document.title="escaped"}catch{};new Image().src="${evilUrl}js-img"</script><img src="${evilUrl}img" alt=""><link rel="stylesheet" href="${evilUrl}css"><meta http-equiv="refresh" content="0;url=${evilUrl}refresh"><form action="${evilUrl}form"><input name="q" value="x"><button id="send">Send</button></form><p style="background:url(${evilUrl}bg)">bg</p>`
    : "";
  return {
    kind: "ui",
    lang: "",
    source: `<style>body{margin:0;padding:16px;font:14px/1.4 system-ui,sans-serif;background:#fff;color:#111}h1{font-size:16px;margin:0 0 12px}li{padding:6px 0;border-bottom:1px solid #ddd}ul{list-style:none;margin:0;padding:0}button{margin-top:12px;padding:6px 12px}@media (prefers-color-scheme:dark){body{background:#161616;color:#eee}li{border-color:#333}}</style><h1 data-preview="${label}">${label}: shopping list</h1><ul><li>Milk</li><li>Bread</li><li>Coffee</li></ul><button type="button">Add item</button>${bad}`,
  };
}
const codePreview = (label, id) => ({ kind: "code", lang: "ts", source: `// ${label}\nconst list = createList({ target: "${id}" });\nlist.add("Milk");\nawait list.save(); // returns once it is stored` });
const diagramPreview = (label) => ({ kind: "diagram", lang: "", source: `flowchart LR\n  accTitle: ${label} flow\n  accDescr: How a new item is saved with ${label}.\n  A["New item"] --> B["${label}"]\n  B --> C["Saved"]` });
// FAKE_PREVIEWS=demo: three mocks that differ the way real options do, for the README's screenshots (scripts/readme-shots.mjs).
const DEMO_CSS = `<style>body{margin:0;padding:16px;font:14px/1.4 system-ui,sans-serif;background:#fff;color:#111}h1{font-size:15px;margin:0 0 10px}.row{display:flex;gap:8px;align-items:center;padding:7px 0;border-bottom:1px solid #ddd}.box{width:14px;height:14px;border:1.5px solid #888;border-radius:4px}.done{color:#888;text-decoration:line-through}.cols{display:grid;grid-template-columns:110px 1fr;gap:16px}.side div{padding:5px 8px;border-radius:6px}.side .on{background:#eee}.phone{width:190px;margin:0 auto;padding:14px 12px;border:2px solid #999;border-radius:22px}.fab{width:36px;height:36px;margin:10px 0 0 auto;border-radius:50%;background:#111;color:#fff;display:grid;place-items:center;font-size:20px}pre{margin:0;font:12px/1.7 ui-monospace,monospace}.dim{color:#888}@media (prefers-color-scheme:dark){body{background:#161616;color:#eee}.row{border-color:#333}.side .on{background:#2a2a2a}.fab{background:#eee;color:#111}}</style>`;
const DEMO_ROWS = `<div class="row"><span class="box"></span>Milk</div><div class="row"><span class="box"></span>Bread</div><div class="row done"><span class="box"></span>Coffee</div>`;
const DEMO_UI = {
  web: `<div class="cols"><div class="side"><div class="on">Groceries</div><div>Hardware</div><div>Pharmacy</div></div><div><h1>Groceries</h1>${DEMO_ROWS}</div></div>`,
  mobile: `<div class="phone"><h1>Groceries</h1>${DEMO_ROWS}<div class="fab">+</div></div>`,
  cli: `<pre><span class="dim">$</span> list add milk bread\nAdded 2 items to Groceries\n<span class="dim">$</span> list\n[ ] Milk\n[ ] Bread\n[x] Coffee\n<span class="dim">$</span> list done bread</pre>`,
};
const demoPreview = (label, id) => (DEMO_UI[id] ? { kind: "ui", lang: "", source: `${DEMO_CSS}${DEMO_UI[id]}` } : uiPreview(label, false));
function previewFor(kind, label, id) {
  if (kind === "demo") return demoPreview(label, id);
  if (kind === "code") return codePreview(label, id);
  if (kind === "diagram") return diagramPreview(label);
  return uiPreview(label, kind === "evil");
}
/** FAKE_PREVIEWS: put previews on the options of the "platform" question. */
function addPreviews(q) {
  const want = process.env.FAKE_PREVIEWS;
  for (const o of q.options) o.preview = NONE;
  if (!want || q.key !== "platform") return q;
  const kind = want === "big-once" || want === "partial" ? "ui" : want;
  for (const o of q.options) o.preview = previewFor(kind, o.label, o.id);
  if ((want === "big-once" && once("big-preview")) || want === "partial") q.options[1].preview = { kind: "ui", lang: "", source: `<p>${"x".repeat(40_000)}</p>` };
  return q;
}
function anotherReply() {
  const m = process.env.FAKE_ANOTHER;
  if (m === "fail") return "No JSON this time.";
  const n = (asked.options?.length ?? 0) + 1;
  const label = m === "dup" ? asked.options[0].label : `Option ${n}`;
  const kind = /<script/.test(asked.options?.[0]?.preview ?? "") ? "evil" : asked.previewKind;
  return { type: "option", label, description: `A ${n}th way to do it.`, preview: previewFor(kind, label, `opt${n}`) };
}
/** The grounded prompts (plan 002) ask for findings in rounds and touches in the plan. */
const grounded = /"findings":\[/.test(system) || /"touches":\[/.test(system);
const GOOD_EVIDENCE = { path: "package.json", note: "Scripts and dependencies" };
const BAD_EVIDENCE = [{ path: "../outside.txt", note: "Outside the project" }, { path: ".env", note: "A secret" }, { path: "src/missing.ts", note: "Not there" }];

const BASE = [
  { key: "scope", label: "Scope", title: "Ship a narrow first version?", deps: [], options: [["mvp", "Yes, one core flow"], ["full", "No, the full vision"]] },
  { key: "platform", label: "Platform", title: "Start on the web?", deps: [], options: [["web", "Web app"], ["mobile", "Mobile app"], ["cli", "Command line"]] },
  { key: "storage", label: "Storage", title: "Keep data local first?", deps: ["platform"], options: [["local", "Local storage"], ["cloud", "Hosted database"]] },
];
// FAKE_MODE=long: six rounds. Round 3 opens six questions at once, so the heat drops; rounds 1–4
// all accepted as suggested (the passivity nudge is gone, #34). It needs --max-rounds 6.
const yn = [["yes", "Yes"], ["no", "No"]];
const LONG = [
  { key: "audience", label: "Audience", title: "Build it for yourself first?", deps: [], options: yn },
  { key: "budget", label: "Budget", title: "Keep it free to run?", deps: [], options: yn },
  { key: "core", label: "Core flow", title: "Start with the capture flow?", deps: ["audience"], options: yn },
  ...["Search", "Tags", "Export", "Sharing", "Reminders", "Themes"].map((label) => ({
    key: label.toLowerCase(), label, title: `Include ${label.toLowerCase()} in v1?`, deps: ["core"], options: yn, hint: false,
  })),
  { key: "sync", label: "Sync", title: "Sync across devices?", deps: ["search"], options: yn },
  { key: "backup", label: "Backups", title: "Back up nightly?", deps: ["sync"], options: yn },
  { key: "launch", label: "Launch", title: "Launch to friends first?", deps: ["backup"], options: yn },
];
const TEMPLATES = mode === "long" ? LONG : BASE;

function question(t) {
  return {
    key: t.key,
    label: t.label,
    title: t.title,
    body: `Context for ${t.key}.`,
    options: t.options.map(([id, label]) => ({ id, label, description: "" })),
    recommendedOptionId: t.options[0][0],
    dependsOn: t.deps,
  };
}

function roundReply() {
  const settled = new Set((state.decisions ?? []).map((d) => d.key));
  if (mode === "garbage") return "I think you should consider many things. No JSON here.";
  if (mode === "garbage-once" && once("garbage")) return "Sure! Here's my thinking, sorry, no JSON.";
  if (mode === "truncated-once" && once("truncated")) return '{"type":"ask_round","questions":[{"key":"sc';
  if (mode === "wrong-shape-once" && once("wrong")) return { type: "ask_round", questions: "lots" };
  if (mode === "dependent-once" && once("dep")) {
    return { type: "ask_round", summary: "bad", questions: [question(TEMPLATES[1]), question(TEMPLATES[2])] };
  }
  if (mode === "plan-early-once" && once("plan")) {
    return { type: "plan", title: "Too early", markdown: "# nope", decisions: [], openDecisions: [] };
  }
  if (state.pendingQuestions?.length) {
    // A topic made from a line of the plan (open-…, scope-…) carries the whole line: the question gets a short label of its own.
    const short = (item) => (/^(open|scope)-/.test(item.key) ? (item.wasOutOfScope ? "Brought in" : "Open line") : item.label);
    const questions = state.pendingQuestions.slice(0, 6).map((item) => question(
      TEMPLATES.find((template) => template.key === item.key) ?? { key: item.key, label: short(item), title: `Decide ${item.label}`.slice(0, 150).replace(/[.;]$/, "") + "?", deps: [], options: yn },
    ));
    return { type: "ask_round", summary: "Finish the open decisions", questions, upcoming: [] };
  }
  const ready = TEMPLATES.filter((t) => !settled.has(t.key) && t.deps.every((d) => settled.has(d)));
  if (ready.length) {
    const q = ready.map(question).map(addPreviews);
    if (mode === "leak-once" && once("leak")) q[0].body = "This follows the grilling method.";
    const asked = new Set(ready.map((t) => t.key));
    const upcoming = TEMPLATES.filter((t) => !settled.has(t.key) && !asked.has(t.key) && t.hint !== false && t.deps.some((d) => asked.has(d))).map((t) => ({
      key: t.key,
      label: t.label,
      dependsOn: t.deps,
    }));
    if (grounded) {
      q.forEach((x) => (x.evidence = []));
      // Grok names absolute paths: Grillado makes one inside the project relative. The other cards have none.
      q[0].evidence = [GOOD_EVIDENCE, { path: path.join(process.cwd(), "README.md"), note: "What the project says it is" }, ...BAD_EVIDENCE];
      const findings = [
        { label: "Stack", fact: process.env.FAKE_READ_FINDING ?? "The project is a Node package.", paths: ["package.json", "nope.json"] },
        { label: "Secrets", fact: "An API key is set.", paths: [".env"] },
      ];
      return { type: "ask_round", summary: `Round ${state.nextRound}`, questions: q, upcoming, findings };
    }
    return { type: "ask_round", summary: `Round ${state.nextRound}`, questions: q, upcoming };
  }
  if (state.keepGoing && !settled.has("extras")) {
    return { type: "ask_round", summary: "More", questions: [question({ key: "extras", title: "Add sharing later?", deps: ["scope"], options: [["later", "Later"], ["now", "Now"]] })] };
  }
  return { type: "frontier_empty", summary: "Everything is settled.", questions: [] };
}

// FAKE_MODE=long writes plan prose a reader would recognize (item 2 handoff nice-to-have): each
// decision lands in a section as a sentence, so passages and cites look real.
const PROSE = {
  audience: ["Who it's for", { Yes: "it's built for the person writing it first, so every rough edge gets felt the same day", No: "it's built for a small group from day one, so onboarding has to work on the first try" }],
  budget: ["Who it's for", { Yes: "it stays free to run: no servers to pay for, and everything works on a laptop", No: "a small monthly bill is fine if it buys hosted search and backups" }],
  core: ["Scope", { Yes: "the capture flow comes first. Opening the app and saving a thought takes under two seconds", No: "the review flow comes first, and capture borrows the system share sheet" }],
  sync: ["Data", { Yes: "notes sync across devices through a single folder the user already backs up", No: "notes stay on one device until there is a reason to sync" }],
  backup: ["Data", { Yes: "a nightly copy goes to a dated folder, and the last seven are kept", No: "backups are left to the user's own tools" }],
  launch: ["Launch", { Yes: "it goes to five friends first, with a short note asking what they gave up on", No: "it launches publicly with a short changelog" }],
};
const FEATURE = { Yes: "is in v1", No: "waits until after v1" };
function prose(d) {
  const p = PROSE[d.key];
  const cap = (t) => t[0].toUpperCase() + t.slice(1);
  if (p) return [p[0], `${cap(p[1][d.answer] ?? `${d.key}: ${d.answer}`)} [R${d.round}:${d.key}].`];
  return ["Scope", `${cap(d.key)} ${FEATURE[d.answer] ?? `: ${d.answer}`} [R${d.round}:${d.key}].`];
}
function longMarkdown(ds) {
  const sections = new Map();
  for (const d of ds) {
    const [h, line] = prose(d);
    sections.set(h, [...(sections.get(h) ?? []), line]);
  }
  const body = [...sections].map(([h, lines]) => `## ${h}\n${lines.join(" ")}`).join("\n\n");
  return `## Problem\n${state.idea}. Ideas show up while walking or in the middle of something else, and most of them are gone by the time a laptop is open.\n\n${body}`;
}

/** The plan's build steps, one per decision. FAKE_STEPS: none (never any), none-once (the first reply has none), bare-once (the first reply's have no done check). */
function planSteps(ds) {
  const m = process.env.FAKE_STEPS;
  if (m === "none" || (m === "none-once" && once("no-steps"))) return [];
  const bare = m === "bare-once" && once("bare-steps");
  const steps = ds.map((d) => ({ title: `Build ${d.key}: ${d.answer}`, done: bare ? "" : `The ${d.key} choice works end to end and its test passes.` }));
  return steps.length ? steps : [{ title: "Build the first version", done: bare ? "" : "It runs end to end." }];
}

/** FAKE_RECORDS: the decision records the plan proposes. Absent: the reply has no "records" at all, like an older agent. */
function planRecords(ds) {
  const m = process.env.FAKE_RECORDS;
  if (!m) return {};
  const first = ds[0]?.key ?? "scope";
  const good = { title: "Keep the list on the device first", text: "The list has to work with no signal in a shop, so it is stored on the device and synced later. A hosted database was the alternative and was left for a later version.", decisions: [first] };
  if (m === "bad") return { records: [{ title: "", text: "No title" }, "not a record", good, { title: "No text" }] };
  return { records: [good, { title: "Web app before a phone app", text: "One web app reaches every phone on day one. A native app was weighed and put off until sharing is proven.", decisions: ds.slice(1, 2).map((d) => d.key) }] };
}

function planReply() {
  // FAKE_PLAN_OMIT: the text leaves these decisions out, so they read "Not in the plan text yet" (#104).
  const omit = new Set((process.env.FAKE_PLAN_OMIT ?? "").split(",").filter(Boolean));
  const ds = (state.decisions ?? []).filter((d) => !omit.has(d.key));
  // FAKE_PLAN_SCOPE: lines of an Out of scope section, "|"-separated; one the user brought in (nowInScope) moves out of it.
  const inScope = new Set(state.nowInScope ?? []);
  const outScope = (process.env.FAKE_PLAN_SCOPE ?? "").split("|").filter((line) => line && !inScope.has(line));
  // FAKE_PLAN_OPEN: open lines the writer lists by itself, "|"-separated, until a question made from one is answered.
  const ownOpen = ds.some((d) => /^open-/.test(d.key)) ? [] : (process.env.FAKE_PLAN_OPEN ?? "").split("|").filter(Boolean);
  const extra = `${inScope.size ? `\n\n## Now in scope\n${[...inScope].map((line) => `- ${line}`).join("\n")}` : ""}${outScope.length ? `\n\n## Out of scope\n${outScope.map((line) => `- ${line}`).join("\n")}` : ""}`;
  return {
    type: "plan",
    title: `Plan: ${state.idea}`,
    markdown: (mode === "long" ? longMarkdown(ds) : `## Problem\n${state.idea}\n\n## Implementation decisions\n${ds.map((d) => `- ${d.answer} [R${d.round}:${d.key}]`).join("\n")}`) + extra,
    decisions: ds.map((d) => ({ round: d.round, questionId: d.key, statement: `Decided: ${d.answer}.` })),
    openDecisions: [...(state.openDecisions ?? []), ...ownOpen],
    steps: planSteps(ds),
    ...planRecords(ds),
    ...(grounded ? { touches: [{ path: "package.json", why: "Add the new script" }, { path: "src/nope.ts", why: "Not there" }, { path: ".env", why: "A secret" }] } : {}),
  };
}

// Comment threads: a reply that names the passage, and "Apply feedback" as two edits (the quoted
// passage, and the first decision in the list). FAKE_COMMENT=leak-once | bad-edit-once exercise the
// banned filter and the edit check (one retry each).
function commentReply() {
  const plan = prompt.match(/<plan>([\s\S]*?)<\/plan>/)?.[1] ?? "";
  const quote = String(state.quote ?? "");
  const words = quote.replace(/\[R\d+:[^\]]*\]/g, "").trim();
  if (isComment) {
    if (process.env.FAKE_COMMENT === "leak-once" && once("comment-leak")) return { type: "reply", text: "Per the grilling method, yes." };
    const asked = (state.messages ?? []).filter((m) => m.by === "user");
    const where = state.section ?? "this section";
    if (process.env.FAKE_REPLY_TEXT) return { type: "reply", text: process.env.FAKE_REPLY_TEXT };
    if (asked.length <= 1) return { type: "reply", text: `Good catch. I can say that under ${where} and spell out "${words.slice(0, 40)}".` };
    // A follow-up gets an answer to what it asks, not the first reply again.
    if (/\bwho\b/i.test(String(asked.at(-1)?.text ?? ""))) return { type: "reply", text: `Anyone in the household. Everyone who shares the list can add, tick off or remove items, and I'll say so under ${where}.` };
    return { type: "reply", text: `Sure, that works too. I'll fold it into ${where} when you apply feedback.` };
  }
  if (process.env.FAKE_COMMENT === "bad-edit-once" && once("bad-edit")) return { type: "edits", summary: "x", edits: [{ before: "text that is not in the plan", after: "y" }] };
  // A comment on a decision block: answers change through the decision itself, so no edits.
  const inFence = [...plan.matchAll(/^```[\s\S]*?^```/gm)].some((m) => m[0].includes(quote));
  if (inFence || !plan.includes(quote)) return { type: "edits", summary: "Nothing to change in the text", edits: [] };
  // FAKE_COMMENT=swap: the first edit rewrites the quote, so it has a deletion as well as an insertion.
  const edits = [{ before: quote, after: process.env.FAKE_COMMENT === "swap" ? `One list the whole household shares` : `${quote}, shared by everyone at home` }];
  const item = /^- (Yes, one core flow)/m.exec(plan);
  const f2 = process.env.FAKE_EDIT2_FILE;
  const after2 = f2 && existsSync(f2) ? readFileSync(f2, "utf8").trim() : "Yes, one core flow, shipped first";
  if (item && !quote.includes(item[1])) edits.push({ before: item[1], after: after2 });
  return { type: "edits", summary: "Spelled it out", edits };
}

// "Add diagrams": one diagram per section. A section with one line of text is skipped; one whose
// title says "states" (or when only state diagrams are allowed) gets a state diagram.
// FAKE_DIAGRAM=bad-once (first reply fails the check, the retry passes) | unparseable (passes the
// check, Mermaid can't draw it) | fail (the agent errors on the second section).
// FAKE_DIAGRAM_DELAY_MS: each section takes this long.
function diagramReply() {
  const sec = state.section ?? "";
  const text = String(state.text ?? "").replace(/^```[\s\S]*?^```/gm, "");
  const lines = text.split("\n").slice(1).filter((l) => /^[-*] /.test(l)).map((l) => l.replace(/^[-*]\s+|\[R\d+:[^\]]*\]/g, "").trim()).filter(Boolean);
  if (process.env.FAKE_DIAGRAM === "fail" && once("diagram-n") === false) fail("rate");
  if (lines.length < 2) return { type: "diagram", skip: true, mermaid: "" };
  const words = lines.slice(0, 4).map((l) => l.split(/\s+/).slice(0, 3).join(" ").replace(/["\[\]{}()]/g, ""));
  if (process.env.FAKE_DIAGRAM === "bad-once" && once("diagram-bad")) return { type: "diagram", skip: false, mermaid: `flowchart TD\n  A[${words[0]}] --> B[${words[1]}]` };
  const states = /state/i.test(sec) || !(state.kinds ?? ["flowchart"]).includes("flowchart");
  const head = states ? "stateDiagram-v2\n  direction LR" : "flowchart TD";
  const acc = `  accTitle: ${sec} ${states ? "states" : "flow"}\n  accDescr: How ${sec.toLowerCase()} moves from ${words[0]} to ${words[words.length - 1]}.`;
  const body = states
    ? ["  [*] --> S0", ...words.map((w, i) => `  state "${w}" as S${i}`), ...words.slice(1).map((_, i) => `  S${i} --> S${i + 1}: next`), `  S${words.length - 1} --> [*]`]
    : [...words.map((w, i) => `  N${i}["${w}"]`), ...words.slice(1).map((_, i) => `  N${i} -->${i === 0 ? "|then|" : ""} N${i + 1}`)];
  if (process.env.FAKE_DIAGRAM === "unparseable") body.push("  N0 --> --> N1");
  return { type: "diagram", skip: false, mermaid: [head, acc, ...body].join("\n") };
}

// "Add to plan" (#104): the decision goes after the last list item outside code and decision blocks.
function addPlanReply() {
  const plan = prompt.match(/<plan>([\s\S]*?)<\/plan>/)?.[1] ?? "";
  const mode = process.env.FAKE_ADDPLAN ?? "";
  if (mode === "fail" || (mode === "fail-once" && once("addplan-fail"))) fail("rate");
  if (mode === "none") return { type: "addplan", place: false, before: "", after: "" };
  const prose = plan.replace(/^```[\s\S]*?^```/gm, (m) => " ".repeat(m.length));
  const items = [...prose.matchAll(/^- (.+)$/gm)];
  const last = items.at(-1)?.[1];
  if (!last) return { type: "addplan", place: false, before: "", after: "" };
  // One sentence after the item's own cite, ending in the decision's (frame d-ap-plan).
  const said = `${String(state.answer ?? "").replace(/[.\s]*$/, "")}.`;
  if (mode === "bad-once" && once("addplan-bad")) return { type: "addplan", place: true, before: last, after: `${last} ${said}` };
  return { type: "addplan", place: true, before: last, after: `${last} ${said} ${state.cite}` };
}

// v1.3 item 1 §4: a free-text interview's replies, one decision each. FAKE_IMPORT=fail | fail-once
// (usage limit), FAKE_IMPORT_DELAY_MS (each run takes this long, so Waiting and Stop can be seen).
function importReply() {
  const m = process.env.FAKE_IMPORT ?? "";
  if (m === "fail" || (m === "fail-once" && once("import-fail"))) fail("rate");
  const answers = state.answers ?? [];
  return {
    type: "decisions",
    decisions: answers.map((a) => {
      const q = String(a.question).split(/(?<=[.!])\s+/).filter((x) => x.includes("?")).pop() ?? String(a.question);
      return { label: q.replace(/\?.*$/, "").split(/\s+/).slice(-2).join(" ").replace(/^\w/, (c) => c.toUpperCase()).slice(0, 60), title: q.trim().slice(0, 200), answer: String(a.reply).trim().slice(0, 1000) };
    }),
  };
}

// v1.3 item 2: the plan split into slices, two decisions each. FAKE_SPLIT=fail (usage limit), FAKE_SPLIT=many (120 slices, past GitHub's 100), FAKE_SPLIT_DELAY_MS.
function splitReply() {
  const m = process.env.FAKE_SPLIT ?? "";
  if (m === "fail") fail("rate");
  const st = JSON.parse(/<state>([\s\S]*?)<\/state>/.exec(prompt)?.[1] ?? "{}");
  const ds = st.decisions ?? [];
  if (m === "many") return { type: "slices", slices: Array.from({ length: 120 }, (_, i) => ({ key: `slice-${i + 1}`, title: `Slice ${i + 1}`, body: `Do part ${i + 1}.`, covers: [], sections: [] })) };
  const slices = [];
  for (let i = 0; i < ds.length; i += 2) {
    const two = ds.slice(i, i + 2);
    slices.push({ key: "", title: `Build ${two.map((d) => String(d.answer).split(/\s+/).slice(0, 3).join(" ")).join(" and ")}`.slice(0, 120), body: two.map((d) => `- ${d.question}: ${d.answer}`).join("\n"), covers: two.map((d) => d.key), sections: ["Solution"] });
  }
  return { type: "slices", slices };
}

// Review r5: a decision-less plan's to-dos, grouped two by two. FAKE_GROUP=empty (no slices), missing (drops
// the last to-do), dup (one to-do in two slices), invent (an id that isn't there); FAKE_SPLIT=fail fails it too.
function groupReply() {
  if ((process.env.FAKE_SPLIT ?? "") === "fail") fail("rate");
  const todos = JSON.parse(/<todos>([\s\S]*?)<\/todos>/.exec(prompt)?.[1] ?? "[]");
  const m = process.env.FAKE_GROUP ?? "";
  if (m === "empty") return { type: "groups", slices: [] };
  const ids = todos.map((t) => t.id);
  if (m === "missing") ids.pop();
  const slices = [];
  for (let i = 0; i < ids.length; i += 2) {
    const two = ids.slice(i, i + 2);
    const words = two.map((id) => todos.find((t) => t.id === id).text.split(/\s+/).slice(0, 3).join(" "));
    slices.push({ key: `group-${i / 2 + 1}`, title: `Ship ${words.join(" and ")}`.slice(0, 120), body: "Done when each to-do in it works end to end.", todos: two });
  }
  if (m === "dup" && slices.length > 1) slices[1].todos.push(slices[0].todos[0]);
  if (m === "invent" && slices.length) slices[0].todos.push("t99");
  return { type: "groups", slices };
}

if (isSplit && process.env.FAKE_SPLIT_LOG) appendFileSync(process.env.FAKE_SPLIT_LOG, `${name}\n`);
if (isSplit && process.env.FAKE_SPLIT_DELAY_MS) await new Promise((r) => setTimeout(r, Number(process.env.FAKE_SPLIT_DELAY_MS)));
if (isImport && process.env.FAKE_IMPORT_DELAY_MS) await new Promise((r) => setTimeout(r, Number(process.env.FAKE_IMPORT_DELAY_MS)));
// FAKE_COMMENT_DELAY_MS: comment replies and Apply runs take this long (the e2e sees "{agent} is writing suggestions").
if ((isComment || isEdit) && process.env.FAKE_COMMENT_DELAY_MS) await new Promise((r) => setTimeout(r, Number(process.env.FAKE_COMMENT_DELAY_MS)));
if (isDiagram && process.env.FAKE_DIAGRAM_DELAY_MS) await new Promise((r) => setTimeout(r, Number(process.env.FAKE_DIAGRAM_DELAY_MS)));
if (isAnother && process.env.FAKE_ANOTHER_DELAY_MS) await new Promise((r) => setTimeout(r, Number(process.env.FAKE_ANOTHER_DELAY_MS)));
if (isAddPlan && process.env.FAKE_ADDPLAN_DELAY_MS) await new Promise((r) => setTimeout(r, Number(process.env.FAKE_ADDPLAN_DELAY_MS)));
const reply = isAnother ? anotherReply() : isGroup ? groupReply() : isSplit ? splitReply() : isImport ? importReply() : isAddPlan ? addPlanReply() : isDiagram ? diagramReply() : isComment || isEdit ? commentReply() : isPlan ? planReply() : roundReply();
const text = typeof reply === "string" ? reply : JSON.stringify(reply);

if (name === "claude" && flag("--output-format") === "stream-json") {
  await claudeStream(reply, text);
} else if (name === "claude") {
  const out = { type: "result", is_error: false, result: text };
  if (typeof reply !== "string") out.structured_output = reply;
  console.log(JSON.stringify(out));
} else if (name === "codex") {
  writeFileSync(flag("-o"), text);
  console.log('{"type":"thread.started"}');
} else if (name === "grok") {
  // Grok CLI 1.0.70: one pretty-printed envelope with structuredOutput. FAKE_GROK_FORMAT=legacy: the 1.0.67
  // shape, one line with structured_output.
  const legacy = process.env.FAKE_GROK_FORMAT === "legacy";
  const out = { text, stopReason: "end_turn", sessionId: "s" };
  if (typeof reply !== "string") out[legacy ? "structured_output" : "structuredOutput"] = reply;
  console.log(legacy ? JSON.stringify(out) : JSON.stringify(out, null, 2));
} else if (name === "pi") {
  // pi has no schema flag: wrap in a fence to exercise extraction.
  const m = { role: "assistant", content: [{ type: "text", text: `Here you go:\n\`\`\`json\n${text}\n\`\`\`` }], stopReason: "stop" };
  console.log(JSON.stringify({ type: "session" }));
  console.log(JSON.stringify({ type: "message_end", message: m }));
}

// Claude Code's `--output-format stream-json --include-partial-messages` (#97): a text block first
// (not the reply), then the structured reply as a StructuredOutput tool call whose input arrives in
// `input_json_delta` chunks, then the result line. FAKE_STREAM=hold stops halfway and waits (Stop
// ends it), fail errors halfway, retry-once makes a first StructuredOutput call that Claude Code
// rejects and calls again (the streamed text starts over).
async function claudeStream(reply, text) {
  // Comment replies stream slowly enough to watch (#97); rounds and plans (plan 003: reading runs stream too) don't wait.
  const pause = () => new Promise((r) => setTimeout(r, Number(process.env.FAKE_STREAM_MS ?? (isComment || isEdit ? 25 : 0))));
  const line = (o) => process.stdout.write(`${JSON.stringify(o)}\n`);
  const ev = (event) => line({ type: "stream_event", event, session_id: "fake", uuid: "u" });
  const mode = process.env.FAKE_STREAM ?? "";
  // FAKE_GATE: hold everything until this file exists, so a test can look at "before the first delta" for as long as it needs.
  if (process.env.FAKE_GATE) for (const end = Date.now() + 60_000; !existsSync(process.env.FAKE_GATE) && Date.now() < end; ) await new Promise((r) => setTimeout(r, 50));
  line({ type: "system", subtype: "init", session_id: "fake", tools: ["StructuredOutput"] });
  for (const [i, item] of (process.env.FAKE_READ_TRAIL ?? "").split(",").filter(Boolean).entries()) {
    const [tool, ...rest] = item.split(":");
    const target = rest.join(":");
    const input = tool === "Read" ? { file_path: path.isAbsolute(target) ? target : path.join(process.cwd(), target) } : { pattern: target };
    line({ type: "assistant", message: { role: "assistant", content: [{ type: "tool_use", id: `read${i}`, name: tool, input }] } });
    await new Promise((r) => setTimeout(r, Number(process.env.FAKE_READ_TRAIL_MS ?? 50)));
  }
  ev({ type: "message_start", message: { id: "m1", role: "assistant", content: [] } });
  ev({ type: "content_block_start", index: 0, content_block: { type: "text", text: "" } });
  ev({ type: "content_block_delta", index: 0, delta: { type: "text_delta", text: "Here is my reply." } });
  ev({ type: "content_block_stop", index: 0 });
  const call = async (json, index, { stopAt } = {}) => {
    ev({ type: "content_block_start", index, content_block: { type: "tool_use", id: `t${index}`, name: "StructuredOutput", input: {} } });
    const size = 7;
    for (let i = 0; i < json.length; i += size) {
      if (stopAt !== undefined && i >= stopAt) return false;
      ev({ type: "content_block_delta", index, delta: { type: "input_json_delta", partial_json: json.slice(i, i + size) } });
      await pause();
    }
    ev({ type: "content_block_stop", index });
    return true;
  };
  if (typeof reply === "string") {
    ev({ type: "content_block_start", index: 1, content_block: { type: "text", text: "" } });
    ev({ type: "content_block_delta", index: 1, delta: { type: "text_delta", text: reply } });
    ev({ type: "content_block_stop", index: 1 });
    line({ type: "result", subtype: "success", is_error: false, result: reply });
    return;
  }
  if (mode === "retry-once" && once("stream-retry")) {
    await call(JSON.stringify({ type: reply.type, text: "A first try that Claude Code rejects" }).replace(/"type":"[a-z]+"/, '"type":"wrong"'), 1);
    line({ type: "user", message: { role: "user", content: [{ type: "tool_result", tool_use_id: "t1", is_error: true, content: "Output does not match the schema" }] } });
    ev({ type: "message_start", message: { id: "m2", role: "assistant", content: [] } });
  }
  const half = Math.floor(text.length * 0.55);
  if (process.env.FAKE_STREAM_CUT && (mode === "hold" || mode === "fail")) {
    const at = text.indexOf(process.env.FAKE_STREAM_CUT) + process.env.FAKE_STREAM_CUT.length;
    ev({ type: "content_block_start", index: 2, content_block: { type: "tool_use", id: "t2", name: "StructuredOutput", input: {} } });
    for (let i = 0; i < at; i += 7) { ev({ type: "content_block_delta", index: 2, delta: { type: "input_json_delta", partial_json: text.slice(i, Math.min(i + 7, at)) } }); await pause(); }
    if (mode === "hold") { await new Promise((r) => setTimeout(r, 120_000)); return; }
    line({ type: "result", subtype: "error_during_execution", is_error: true, result: "API Error: 529 Overloaded", api_error_status: 529 }); process.exit(1);
  }
  if (mode === "hold") {
    await call(text, 2, { stopAt: half });
    await new Promise((r) => setTimeout(r, 120_000));
    return;
  }
  if (mode === "fail") {
    await call(text, 2, { stopAt: half });
    line({ type: "result", subtype: "error_during_execution", is_error: true, result: "API Error: 529 Overloaded", api_error_status: 529 });
    process.exit(1);
  }
  await call(text, 2);
  ev({ type: "message_stop" });
  line({ type: "assistant", message: { role: "assistant", content: [{ type: "tool_use", id: "t2", name: "StructuredOutput", input: reply }] } });
  line({ type: "result", subtype: "success", is_error: false, result: "", structured_output: reply });
}
