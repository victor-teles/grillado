// Plan 009: the request the Build tab gives the user to paste into their coding agent.
import { describe, expect, test } from "bun:test";
import path from "node:path";
import { cliLine } from "../src/cli/launch.ts";
import { runSkills } from "../src/cli/skills-command.ts";
import { awaitsAgent, buildRequest } from "../web/src/app/build/request.ts";

const ID = "2026-11-28-b2a2f1cc";

describe("the command prefix for shell commands", () => {
  test("npx for an installed package, the absolute node and cli.js for a checkout", () => {
    expect(cliLine("/home/u/.npm/_npx/1a2b/node_modules/grillado/dist/cli.js")).toBe("npx -y grillado");
    expect(cliLine("/src/my grillado/dist/cli.js", "/opt/node/bin/node")).toBe("/opt/node/bin/node '/src/my grillado/dist/cli.js'");
  });
});

describe("the request to start building", () => {
  test("names the plan and the instructions to load, and nothing else for the published package", () => {
    expect(buildRequest({ id: ID, cli: "npx -y grillado" })).toBe(`Build the Grillado plan ${ID}. First run \`npx -y grillado skills get build\` and follow it.`);
  });

  test("the command it names is one this version has", () => {
    const m = /`npx -y grillado (skills get \w+)`/.exec(buildRequest({ id: ID, cli: "npx -y grillado" }));
    let out = "";
    expect(runSkills(m![1].split(" ").slice(1), "9.9.9", (s) => void (out += s), path.resolve(import.meta.dir, "..", "skill-data"))).toBe(0);
    expect(out).toContain("grillado build next");
  });

  test("a checkout says which command stands in for the package's", () => {
    const cli = "/opt/node/bin/node /src/g/dist/cli.js";
    const r = buildRequest({ id: ID, cli });
    expect(r).toContain(`First run \`${cli} skills get build\``);
    expect(r).toContain(`Use \`${cli}\` wherever it says \`npx -y grillado\`.`);
  });

  test("a data dir that isn't the default goes on every command", () => {
    const r = buildRequest({ id: ID, cli: "npx -y grillado", dataDir: "/data/plans" });
    expect(r.endsWith("Add `--data-dir /data/plans` to every grillado command.")).toBe(true);
    expect(r).not.toContain("wherever it says");
  });
});

describe("when the request shows", () => {
  const step = (status: string) => ({ status });
  test("only while the agent has reported nothing", () => {
    expect(awaitsAgent({ steps: [step("todo"), step("todo")], asks: [] })).toBe(true);
    expect(awaitsAgent({ steps: [step("started"), step("todo")], asks: [] })).toBe(false);
    expect(awaitsAgent({ steps: [step("done"), step("todo")], asks: [] })).toBe(false);
    expect(awaitsAgent({ steps: [step("todo")], asks: [{}] })).toBe(false);
  });
  test("never on a plan with no steps", () => {
    expect(awaitsAgent({ steps: [], asks: [] })).toBe(false);
    expect(awaitsAgent(undefined)).toBe(false);
  });
});
