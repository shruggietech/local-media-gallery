// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import path from "node:path";
import { performance } from "node:perf_hooks";
import { app, build, command, hostTarget, output } from "./build.mjs";
import { extractPortable, smoke } from "./smoke.mjs";
import { verifyPortableMedia } from "./verify-media.mjs";
import { verifyPortableSidecars } from "./verify-sidecars.mjs";
import { verifyWindowsStartup } from "./verify-windows-startup.mjs";
import { verifyWindowsExecutable } from "./verify-windows-executable.mjs";

const target = process.argv[2] || hostTarget;
const packageOnly = process.argv[3] === "--package-only";
assert.equal(target, hostTarget, "The runner must match the candidate target.");
assert.ok(!packageOnly || target === "windows-x64", "Package-only qualification is for Windows.");
await mkdir(output, { recursive: true });
const now = new Date().toISOString();
const started = performance.now();
const preparationStart = process.env.LMG_PORTABLE_PREPARATION_STARTED || now;
process.env.LMG_PORTABLE_END = String(Date.now() + 885000);
const hold = setTimeout(() => {
  console.error("Candidate qualification exhausted its finalization reserve.");
  process.exit(1);
}, 885000);

try {
  if (process.env.GITHUB_ACTIONS && target === "linux-x64") {
    process.stdout.write(command(process.execPath, ["scripts/check.mjs"]));
    process.stdout.write(command(process.execPath, ["--test", "tests/*.test.mjs"]));
    process.stdout.write(command(process.execPath, ["scripts/check-docs.mjs"]));
  }
  const [archive] = await build([target]);
  const checks = [];
  const hosted = process.env.GITHUB_ACTIONS === "true";
  if (packageOnly) {
    checks.push(async () => {
      const directory = await mkdtemp(path.join(output, "windows-extract-"));
      const { executable, build, archiveHash, archiveExtraction } = await extractPortable(target, archive, directory);
      const result = {
        target, result: "pass", archive: path.basename(archive), archiveHash, archiveExtraction,
        executable: build.executable, executableHash: build.sha256, version: build.version, revision: build.revision,
      };
      await writeFile(path.join(output, "evidence-" + target + "-package.json"), JSON.stringify(result, null, 2) + "\n");
      console.log(`Verified ${result.executable} using ${archiveExtraction} from ${result.archive}`);
      const startup = await verifyWindowsStartup(executable, directory, output);
      await writeFile(path.join(output, "evidence-" + target + "-startup.json"),
        JSON.stringify({ ...result, checks: startup }, null, 2) + "\n");
      console.log(startup.join("\n"));
    });
  } else {
    checks.push(() => smoke(target, archive));
  }
  if (hosted) {
    checks.push(() => verifyPortableMedia(target, archive));
    checks.push(() => verifyPortableSidecars(target, archive));
  }
  if (hosted && target === "windows-x64") {
    checks.push(() => verifyWindowsExecutable(archive));
  }
  if (hosted && target === "linux-x64") {
    checks.push(() => command("xvfb-run", ["-a", "-s", "-screen 0 1600x1000x24",
      process.execPath, path.join(app, "verify-linux-launch.mjs"), archive,
    ]));
    checks.push(() => command("xvfb-run", ["-a", "-s", "-screen 0 1600x1000x24",
      "dbus-run-session", "--", process.execPath, path.join(app, "verify-linux-metadata.mjs"), archive,
    ]));
  }
  const failures = [];
  for (const check of checks) {
    try {
      const result = await check();
      if (result) process.stdout.write(result);
    } catch (error) {
      console.error(error);
      failures.push(error);
    }
  }
  if (failures.length) throw new AggregateError(failures, "Portable qualification did not complete all checks");
} finally {
  clearTimeout(hold);
  const seconds = Number(((performance.now() - started) / 1000).toFixed(3));
  const finished = new Date().toISOString();
  await writeFile(path.join(output, "evidence-" + target + "-timing.json"), JSON.stringify({
    preparationStarted: preparationStart, qualificationStarted: now, finished,
    preparationSeconds: (Date.parse(now) - Date.parse(preparationStart)) / 1000,
    qualificationSeconds: seconds, combinedSeconds: (Date.parse(finished) - Date.parse(preparationStart)) / 1000,
    targetSeconds: 660, hardLimitSeconds: 900, reserveSeconds: 15, packageOnly,
  }, null, 2) + "\n").catch(() => {});
  if (seconds > 660) console.warn("Qualification exceeded its advisory target.");
  if (seconds > 900) throw new Error("Qualification exceeded its hard limit.");
}
