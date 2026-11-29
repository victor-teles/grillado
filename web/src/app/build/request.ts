// What the user pastes into their coding agent to start building a plan (plan 009). It works with
// no setup: the agent only needs a shell to run `<cli> skills get build`.
import { COPY, fmt } from "../copy.ts";

export interface BuildRequestInput {
  /** The plan's id. */
  id: string;
  /** How a shell runs this build of Grillado: "npx -y grillado", or a checkout's node and cli.js. */
  cli: string;
  /** The data dir, only when it isn't the default one. */
  dataDir?: string;
}

/** The published package's command, which the build instructions name. */
const PACKAGE_CLI = "npx -y grillado";

export function buildRequest({ id, cli, dataDir }: BuildRequestInput): string {
  const parts = [fmt(COPY.buildRequest, { id, cli })];
  // The instructions say `npx -y grillado …`: a checkout or a custom data dir needs saying.
  if (cli !== PACKAGE_CLI) parts.push(fmt(COPY.buildRequestCli, { cli, package: PACKAGE_CLI }));
  if (dataDir) parts.push(fmt(COPY.buildRequestDir, { dir: dataDir }));
  return parts.join(" ");
}

/** The request shows until the coding agent has reported anything: a step started or done, or a question. */
export function awaitsAgent(build: { steps: { status: string }[]; asks: unknown[] } | undefined): boolean {
  if (!build?.steps.length) return false;
  return build.asks.length === 0 && build.steps.every((s) => s.status === "todo");
}
