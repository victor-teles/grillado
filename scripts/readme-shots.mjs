// The README's screenshots (plan 009), taken from the built app with the fake agent so they can be
// retaken after a UI change: a round with previews, Compare, a plan with its cited decisions, and
// the Build tab while the coding agent waits on an answer. Build first: it runs dist/cli.js.
//   CHROME_PATH=… node scripts/readme-shots.mjs [outDir]        (default docs/img)
// Nothing from this computer is in a shot: the app runs in a temp home and Home is never shot.
import { execFileSync, spawn } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, realpathSync, statSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { chromium } from "playwright-core";

const ROOT = path.resolve(import.meta.dirname, "..");
const CLI = path.join(ROOT, "dist/cli.js");
const OUT = path.resolve(process.argv[2] ?? path.join(ROOT, "docs/img"));
const NODE = process.execPath;
const WORK = realpathSync(mkdtempSync(path.join(os.tmpdir(), "grillado-readme-")));
mkdirSync(OUT, { recursive: true });

const bin = mkdtempSync(path.join(WORK, "bin-"));
writeFileSync(path.join(bin, "claude"), `#!/bin/sh\nexec "${NODE}" "${path.join(ROOT, "test/fixtures/fake-agent.mjs")}" claude "$@"\n`);
chmodSync(path.join(bin, "claude"), 0o755);
const home = mkdtempSync(path.join(WORK, "home-"));
const env = { PATH: `${bin}:${path.dirname(NODE)}:/usr/bin:/bin`, HOME: home, GRILLADO_HOME: path.join(home, ".grillado"), FAKE_STATE_DIR: home, FAKE_PREVIEWS: "demo" };
const app = spawn(NODE, [CLI, "--no-open", "--no-scan"], { cwd: home, env, stdio: ["ignore", "pipe", "pipe"] });
process.on("exit", () => app.exitCode === null && app.kill("SIGKILL"));
const url = await new Promise((resolve, reject) => {
  let out = "";
  const t = setTimeout(() => reject(new Error(`no link printed:\n${out}`)), 15000);
  app.stdout.on("data", (d) => {
    out += d;
    const m = /http:\/\/127\.0\.0\.1:\d+\/\?t=[\w-]+/.exec(out);
    if (m) (clearTimeout(t), resolve(m[0]));
  });
});
const cli = (...args) => execFileSync(NODE, [CLI, ...args], { cwd: home, env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
// One device pixel per CSS pixel: headless Chrome paints the mocks' sandboxed frames at a quarter of their box at 2x.
const shots = [];
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, colorScheme: "dark", reducedMotion: "reduce" });
  await ctx.addInitScript(() => { try { localStorage.setItem("grillado-theme", "dark"); } catch {} });
  const pg = await ctx.newPage();
  const shot = async (name) => {
    await pg.mouse.move(0, 0);
    await pg.waitForTimeout(400);
    const file = path.join(OUT, `${name}.png`);
    await pg.screenshot({ path: file });
    shots.push(file);
  };

  await pg.goto(url);
  await pg.locator("textarea.tx").fill("A shared shopping list");
  await pg.keyboard.press("Enter");
  const tiles = pg.getByTestId("preview-tile");
  await tiles.first().waitFor({ timeout: 15000 });
  // The question with previews starts right under the header, with nothing cut off above it.
  await pg.locator("[data-testid=question][data-key=platform]").evaluate((q) => {
    q.style.scrollMarginTop = "88px";
    q.scrollIntoView({ block: "start" });
  });
  await pg.waitForTimeout(600); // the mocks' frames
  await shot("round");

  await pg.getByRole("button", { name: "Compare" }).click();
  await pg.waitForTimeout(600);
  await shot("compare");
  await pg.keyboard.press("Escape");

  await pg.getByRole("button", { name: "Send round" }).click();
  await pg.locator("[data-testid=question][data-key=storage]").waitFor({ timeout: 15000 });
  await pg.getByRole("button", { name: "Send round" }).click();
  await pg.getByRole("button", { name: /Yes, plate it/ }).click({ timeout: 15000 });
  await pg.getByTestId("plan").waitFor({ timeout: 15000 });
  const id = new URL(pg.url()).pathname.split("/").pop();
  await pg.getByRole("heading", { name: "Implementation decisions" }).scrollIntoViewIfNeeded();
  await shot("plan");

  cli("build", "start", id);
  cli("build", "done", id, "--verified", "bun test test/list.test.ts: 9 pass; added an item and saw it on a second phone");
  cli("build", "start", id);
  cli("build", "ask", id, "--key", "ask-offline", "--title", "Where should the list be kept while a phone is offline?", "--option", "file=A file on the phone", "--option", "db=A small database", "--suggest", "db", "--no-open");
  await pg.getByTestId("ask-card").waitFor({ timeout: 8000 });
  await pg.getByRole("tab", { name: /^Build/ }).click();
  await pg.getByTestId("build-step").first().waitFor();
  await shot("build");
} finally {
  await browser.close();
  app.kill("SIGINT");
}
for (const f of shots) console.log(`${path.relative(ROOT, f)}  ${Math.round(statSync(f).size / 1024)} KB`);
