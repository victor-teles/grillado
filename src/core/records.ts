// Decision records (plan 010, the first part of plan 001's "Living docs"): the few decisions of a
// plan worth remembering after it is built. The plan run proposes them; the user keeps one, which
// writes it into the project's decision records folder, or says it isn't needed. Nothing here
// touches a file: the store does, and only for a record the user kept.
import { slugOf } from "./names.ts";
import type { Session } from "./session.ts";

export type RecordState = "proposed" | "written" | "dismissed";

export interface DecisionRecord {
  /** Stable within the session; the slug of its title. */
  key: string;
  title: string;
  /** One to three sentences: the context, what was decided, and why. */
  text: string;
  /** The keys of the decisions it rests on. */
  decisions: string[];
  state: RecordState;
  /** Where it was written, once kept. */
  file?: string;
}

export interface ProposedRecord {
  title: string;
  text: string;
  decisions?: string[];
}

export const MAX_RECORDS = 5;

/** The folders a project may already keep its decision records in, first match wins; else the first. */
export const RECORD_DIRS = ["docs/adr", "docs/adrs", "docs/decisions", "doc/adr", "adr"];

/**
 * A plan was written (or written again): its proposals replace the ones still waiting. A record the
 * user kept stays, and one they said isn't needed doesn't come back under the same title.
 */
export function setRecords(s: Session, proposed: ProposedRecord[]): void {
  const settled = (s.records ?? []).filter((r) => r.state !== "proposed");
  const taken = new Set(settled.map((r) => r.key));
  const known = new Set(Object.keys(s.decisions));
  const out = [...settled];
  for (const p of proposed) {
    if (out.filter((r) => r.state === "proposed").length >= MAX_RECORDS) break;
    // One line each way: the title becomes a heading and a file name.
    const title = p.title.replace(/\s+/g, " ").trim();
    const key = slugOf(title) || "decision";
    if (!title || taken.has(key)) continue;
    taken.add(key);
    out.push({ key, title, text: p.text.trim(), decisions: (p.decisions ?? []).filter((k) => known.has(k)), state: "proposed" });
  }
  if (out.length) s.records = out;
  else delete s.records;
}

export function recordOf(s: Session, key: string): DecisionRecord {
  const r = (s.records ?? []).find((x) => x.key === key);
  if (!r) throw new Error("That decision record isn’t in this plan.");
  return r;
}

/** The user doesn't want this one. A written record stays written: its file is theirs to delete. */
export function dismissRecord(s: Session, key: string): void {
  const r = recordOf(s, key);
  if (r.state === "written") throw new Error("That decision record is already saved. Delete its file if you don’t want it.");
  r.state = "dismissed";
}

/** The record as a file: a title and a short paragraph, then the plan it came from when there is one. */
export function recordMarkdown(r: Pick<DecisionRecord, "title" | "text">, plan?: { title: string; href: string }): string {
  const from = plan ? `\nFrom the plan [${plan.title.replace(/[[\]]/g, "")}](${plan.href}).\n` : "";
  return `# ${r.title}\n\n${r.text}\n${from}`;
}
