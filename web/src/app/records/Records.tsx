// Decision records in the plan view (plan 010): the few decisions the plan run thinks are worth a
// record in the project. Nothing is written until the user keeps one; a kept one shows where it went.
import { useState } from "react";
import { CopyButton } from "../CopyButton";
import { COPY, fmt } from "../copy";
import { ICheck } from "../icons";
import type { DecisionRecord, SessionView } from "../types";

type Act = (action: string, body?: unknown) => Promise<void>;

/** Records still waiting for the user, for the Decisions tab's label. */
export const proposedRecords = (s: SessionView) => (s.records ?? []).filter((r) => r.state === "proposed");

/** A written record's path as the user knows it: inside the project when it is there. */
export function shownPath(file: string, project: string | undefined): string {
  const norm = (p: string) => p.replace(/\\/g, "/").replace(/\/+$/, "");
  const root = project ? norm(project) : "";
  const f = norm(file);
  return root && f.startsWith(`${root}/`) ? f.slice(root.length + 1) : f;
}

function RecordCard({ record, labels, project, act }: { record: DecisionRecord; labels: string[]; project?: string; act: Act }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = async (op: "keep" | "dismiss") => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await act("records", { op, key: record.key });
    } catch (err) {
      setError((err as Error).message || COPY.recordFailed);
    } finally {
      setBusy(false);
    }
  };
  const path = record.file ? shownPath(record.file, project) : "";
  return (
    <li className="rec" data-state={record.state} data-testid="record" data-key={record.key}>
      <h3 className="rec-t">{record.title}</h3>
      <p className="rec-x">{record.text}</p>
      {labels.length ? <p className="rec-m">{fmt(COPY.recordFrom, { decisions: labels.join(", ") })}</p> : null}
      {record.state === "written" ? (
        <p className="rec-saved">
          <ICheck s={14} />
          <span>
            {COPY.recordSaved} <code>{path}</code>
          </span>
          <CopyButton kind="inline" text={record.file ?? path} label={fmt(COPY.recordCopy, { path })} />
        </p>
      ) : (
        <div className="rec-acts">
          <button type="button" className="btn soft sm" disabled={busy} onClick={() => void run("keep")} data-testid="record-keep">
            {COPY.recordKeep}
          </button>
          <button type="button" className="btn quiet sm" disabled={busy} onClick={() => void run("dismiss")} data-testid="record-dismiss">
            {COPY.recordDismiss}
          </button>
        </div>
      )}
      {error ? (
        <p className="err" role="alert">
          {error}
        </p>
      ) : null}
    </li>
  );
}

/** The section at the top of the Decisions tab. A record the user said isn't needed is gone from it. */
export function RecordsSection({ session, act, label }: { session: SessionView; act: Act; label: (key: string) => string }) {
  const shown = (session.records ?? []).filter((r) => r.state !== "dismissed");
  if (!shown.length) return null;
  const waiting = shown.filter((r) => r.state === "proposed").length;
  return (
    <section className="dgrp-open recs" aria-labelledby="records-h" data-testid="records">
      <h2 id="records-h">
        {COPY.recordsTitle}
        {waiting ? <span className="ct"> {waiting}</span> : null}
      </h2>
      <p className="sub">{COPY.recordsLead}</p>
      <ul className="rec-list">
        {shown.map((r) => (
          <RecordCard key={r.key} record={r} labels={r.decisions.filter((k) => session.decisions[k]).map((k) => session.decisions[k].title || label(k))} project={session.project} act={act} />
        ))}
      </ul>
    </section>
  );
}
