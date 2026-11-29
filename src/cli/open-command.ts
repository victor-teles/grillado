// `grillado open [<plan-id>]` (plan 009): the way back into the web app. The link carries the
// per-run token, which the app only printed once, in the terminal that started it; a browser that
// lost its cookie, or an app a coding agent started in the background, has no other way in.
// Exit 0 with the link on stdout, 1 for a problem at run time, 2 for wrong usage.
import { UsageError } from "./args.ts";
import { canOpenBrowser, openBrowser } from "./open.ts";
import { type PlanCommandEnv, startApp } from "./plan-command.ts";
import { PLAN_ID, appUrl, loadPlan, sessionUrl } from "./plans.ts";
import { Store, defaultDataDir } from "./store.ts";

export const OPEN_HELP = `Usage: grillado open [<plan-id>] [--no-open] [--json] [--data-dir <path>]

Open Grillado's web app in the browser and print its link: the app already running for this data
dir, or one started in the background (it quits after 30 minutes with no browser open and nothing
running). With a plan id (see grillado plan list), open that plan.

--no-open   Print the link without opening a browser.
--data-dir  Session data (default ~/.grillado, or $GRILLADO_HOME).
`;

interface OpenArgs {
  id?: string;
  open: boolean;
  json: boolean;
  dataDir?: string;
}

function parse(argv: string[]): OpenArgs {
  const out: OpenArgs = { open: true, json: false };
  for (let i = 0; i < argv.length; i++) {
    const raw = argv[i];
    if (raw === "--no-open") out.open = false;
    else if (raw === "--json") out.json = true;
    else if (raw === "--data-dir" || raw.startsWith("--data-dir=")) {
      const v = raw.includes("=") ? raw.slice(raw.indexOf("=") + 1) : argv[++i];
      if (!v) throw new UsageError("--data-dir needs a value.");
      out.dataDir = v;
    } else if (raw.startsWith("-")) throw new UsageError(`Unknown option "${raw}" for open.\n\n${OPEN_HELP}`);
    else if (out.id !== undefined) throw new UsageError("open takes one plan id at most.");
    else if (!PLAN_ID.test(raw)) throw new UsageError(`"${raw}" isn't a plan id. A plan id looks like 2026-10-26-1a2b3c4d (see grillado plan list).`);
    else out.id = raw;
  }
  return out;
}

/** Runs `grillado open …`; returns the exit code. Throws UsageError for wrong usage. */
export async function runOpen(argv: string[], c: PlanCommandEnv): Promise<number> {
  if (argv.includes("--help") || argv.includes("-h")) {
    c.out(OPEN_HELP);
    return 0;
  }
  const args = parse(argv);
  const env = c.env ?? process.env;
  const store = new Store(args.dataDir ?? env.GRILLADO_HOME ?? defaultDataDir());
  try {
    if (args.id) loadPlan(store, args.id);
  } catch (err) {
    c.err(`grillado: ${err instanceof Error ? err.message.replace("Call list_plans", "Run grillado plan list") : String(err)}\n`);
    return 1;
  }
  let app: "running" | "started" = "running";
  let home = appUrl(store);
  if (!home) {
    home = await startApp(c, store, c.cwd ?? process.cwd());
    app = "started";
  }
  if (!home) {
    c.err(`grillado: Grillado's web app couldn't be started. Run \`${c.appLine(store.dir)}\`.\n`);
    return 1;
  }
  const url = (args.id ? sessionUrl(store, args.id) : null) ?? home;
  const opened = args.open && (c.open ? true : canOpenBrowser());
  if (opened) (c.open ?? openBrowser)(url);
  c.out(args.json ? `${JSON.stringify({ url, opened, app }, null, 2)}\n` : `${url}\n`);
  return 0;
}
