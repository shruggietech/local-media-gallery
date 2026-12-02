// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { pathToFileURL } from "node:url";
import { requireIsolatedDesktop } from "../../scripts/desktop-isolation.mjs";
import { app, command, digest, output, root } from "./build.mjs";
import { extractPortable, terminal, withDeadline } from "./smoke.mjs";

const fileManager = "org.freedesktop.FileManager1";
const evidenceName = "evidence-linux-x64-metadata";

async function waitFor(probe, description) {
  const deadline = Date.now() + 12000;
  let lastError;
  while (Date.now() < deadline) {
    try {
      const result = probe();
      if (result) return result;
    } catch (error) {
      lastError = error;
    }
    await delay(125);
  }
  throw new Error(`${description} timed out`, { cause: lastError });
}

async function verifyLinuxMetadata(archive) {
  requireIsolatedDesktop();
  assert.equal(process.platform, "linux");
  assert.equal(process.env.RUNNER_ENVIRONMENT, "github-hosted");
  assert.ok(process.env.DISPLAY && process.env.DBUS_SESSION_BUS_ADDRESS,
    "Nautilus qualification needs an isolated X11 display and session bus");
  const osRelease = await readFile("/etc/os-release", "utf8");
  assert.match(osRelease, /^ID=ubuntu$/m);
  assert.match(osRelease, /^VERSION_ID="24\.04"$/m);

  await mkdir(output, { recursive: true });
  const scratch = await mkdtemp(path.join(output, "linux-metadata-"));
  const recipient = path.join(scratch, "Extracted candidate");
  const report = { target: "linux-x64", distribution: "Ubuntu 24.04", result: "failed",
    surface: "Nautilus Properties landing page for the extracted ELF", desktop: "isolated X11 under Xvfb" };
  const env = { ...process.env, LANG: "C.UTF-8", LC_ALL: "C.UTF-8", LANGUAGE: "C",
    GDK_BACKEND: "x11", GTK_A11Y: "atspi" };
  let nautilus, ended, processError = "";
  try {
    // Extraction also checks that the one archive member's --version matches the build receipt.
    const { executable, build, archiveHash, archiveExtraction } = await extractPortable("linux-x64", archive, recipient);
    assert.deepEqual((await readFile(executable)).subarray(0, 4), Buffer.from([0x7f, 0x45, 0x4c, 0x46]));
    Object.assign(report, { archive: build.archive, archiveHash, archiveExtraction, executable: build.executable,
      executableHash: build.sha256, revision: build.revision, cliVersion: build.version,
      fileManager: command("nautilus", ["--version"], { env }).trim() });

    nautilus = spawn("nautilus", ["--new-window", pathToFileURL(recipient).href], { env, stdio: ["ignore", "ignore", "pipe"] });
    ended = terminal(nautilus);
    void ended.catch(() => {});
    nautilus.stderr.on("data", chunk => { processError = (processError + chunk).slice(-8192); });
    const pid = String(nautilus.pid);
    await waitFor(() => command("gdbus", ["call", "--session", "--dest", "org.freedesktop.DBus",
      "--object-path", "/org/freedesktop/DBus", "--method", "org.freedesktop.DBus.GetConnectionUnixProcessID",
      fileManager], { timeout: 2000 }).trim() === `(uint32 ${pid},)`, "Test Nautilus owns the file-manager bus name");

    // This standard method invokes the native Properties dialog for the exact file URI.
    command("gdbus", ["call", "--session", "--dest", fileManager, "--object-path", "/org/freedesktop/FileManager1",
      "--method", fileManager + ".ShowItemProperties", JSON.stringify([pathToFileURL(executable).href]), ""], { timeout: 5000 });
    const window = await waitFor(() => command("xdotool", ["search", "--all", "--onlyvisible", "--pid", pid,
      "--name", "^Properties$"], { timeout: 2000 }).trim().split(/\s+/)[0], "Visible Nautilus Properties window");
    assert.equal(command("xdotool", ["getwindowpid", window]).trim(), pid);
    report.window = { id: window, pid: Number(pid), title: "Properties", observer: "AT-SPI" };

    const screenshot = evidenceName + ".png";
    const screenshotPath = path.join(output, screenshot);
    const capture = () => command("scrot", ["--silent", "--overwrite", "--window", window, screenshotPath]);
    capture();
    const observed = JSON.parse(command("/usr/bin/python3", [path.join(app, "verify-linux-properties.py"), pid,
      build.executable], { env, timeout: 18000 }));
    report.propertiesText = observed;
    const version = build.version.replaceAll(".", "\\.");
    report.desktopMetadata = {
      version: observed.filter(value => new RegExp(`^(?:v?${version}|(?:File |Product |Application )?Version\\b.*)$`, "i").test(value)),
      description: observed.filter(value => /^(?:(?:File|Product|Application) )?Description\b/i.test(value)),
      copyright: observed.filter(value => /^(?:Copyright\b|©)/i.test(value)),
      language: observed.filter(value => /^(?:(?:File|Product|Application) )?Language\b/i.test(value)),
    };
    capture();
    report.screenshot = { name: screenshot, sha256: digest(await readFile(screenshotPath)) };
    report.result = "pass";
  } catch (error) {
    report.error = [error.message, error.cause?.message].filter(Boolean).join(": ");
    throw error;
  } finally {
    if (nautilus && nautilus.exitCode === null && nautilus.signalCode === null) {
      nautilus.kill();
      await withDeadline(ended, 3000, "Stop Nautilus").catch(() => {});
    }
    if (processError && report.result === "failed") report.processError = processError;
    await writeFile(path.join(output, evidenceName + ".json"), JSON.stringify(report, null, 2) + "\n");
  }
  console.log(`Verified ${report.fileManager} Properties for ${report.executable}.`);
}

assert.equal(process.argv.length, 3, "Pass the built Linux portable archive");
await verifyLinuxMetadata(path.resolve(root, process.argv[2]));
