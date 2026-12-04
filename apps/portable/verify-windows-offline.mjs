// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { GitHubReleaseClient } from "../../scripts/github-release.mjs";
import { digest } from "./build.mjs";
import { image } from "./smoke.mjs";
import { verifyWindowsOffline } from "./windows-offline.mjs";

const repository = "shruggietech/local-media-gallery";
const release = {
  tag: "v0.4.3",
  revision: "1b570b924e975bba7a040ea64b2b98994cdffc56",
  archive: "local-media-gallery-windows-x64-v0.4.3.zip",
  archiveBytes: 5103585,
  archiveSha256: "20a1de166af8c009dd2a735dd001cf8a8158bcf2d180ec3e76700706de6039fc",
  executable: "LocalMediaGallery.exe",
  executableSha256: "10d204f2276d5409498a55ce36a1f96927c11f5e19048d4d067ebe99bdfd7266",
};
const app = fileURLToPath(new URL(".", import.meta.url));
const run = promisify(execFile);
function powershell(script, args, { env = process.env, ...options }) {
  // The Actions shell is PowerShell 7. Let Windows PowerShell 5.1 load its own modules.
  const childEnv = Object.fromEntries(Object.entries(env).filter(([key]) => key.toLowerCase() !== "psmodulepath"));
  return run("powershell.exe", [
    "-NoProfile", "-NonInteractive", "-Sta", "-ExecutionPolicy", "Bypass", "-File", path.join(app, script), ...args,
  ], { windowsHide: true, encoding: "utf8", maxBuffer: 4 * 1024 * 1024, env: childEnv, ...options });
}

function hostedEvidenceDirectory() {
  assert.equal(process.platform, "win32");
  assert.equal(process.env.GITHUB_ACTIONS, "true");
  assert.equal(process.env.RUNNER_ENVIRONMENT, "github-hosted");
  assert.equal(process.env.GALLERY_ISOLATED_DESKTOP, "1");
  assert.ok(path.isAbsolute(process.env.RUNNER_TEMP ?? ""), "GitHub runner temp directory is required");
  assert.ok(path.isAbsolute(process.env.GITHUB_WORKSPACE ?? ""), "GitHub workspace is required");
  assert.equal(process.env.LMG_OFFLINE_EVIDENCE, ".local/windows-portable-offline");
  return path.join(process.env.GITHUB_WORKSPACE, process.env.LMG_OFFLINE_EVIDENCE);
}

async function prepareRelease(work) {
  const client = new GitHubReleaseClient({ repository, token: "" });
  const url = `https://github.com/${repository}/releases/download/${release.tag}/${release.archive}`;
  assert.equal(await client.resolveTag(release.tag), release.revision, "Published tag points to the expected commit");
  const data = await client.download(url, { collect: true, maxBytes: release.archiveBytes });
  assert.equal(data.bytes, String(release.archiveBytes));
  assert.equal(data.sha256, release.archiveSha256);
  const archive = path.join(work, release.archive);
  await writeFile(archive, data.data, { flag: "wx" });
  const { stdout: entries } = await run("tar.exe", ["-tf", archive], {
    windowsHide: true, encoding: "utf8", timeout: 15000,
  });
  assert.equal(entries.trim(), release.executable, "Public ZIP contains one root executable");

  const folder = path.join(work, "Extracted candidate");
  await mkdir(folder);
  const { stdout } = await powershell("extract-windows-zip.ps1", [], {
    env: { ...process.env, LMG_PORTABLE_ZIP: archive, LMG_PORTABLE_ZIP_DESTINATION: folder },
    timeout: 30000,
  });
  assert.equal(stdout.trim(), "windows-compressed-folders");
  assert.deepEqual(await readdir(folder), [release.executable]);
  const executable = path.join(folder, release.executable);
  assert.equal(digest(await readFile(executable)), release.executableSha256);
  const fixture = image("#ff0000");
  await writeFile(path.join(folder, "red.png"), fixture, { flag: "wx" });
  return { executable, fixtureSha256: digest(fixture), extraction: stdout.trim() };
}

async function verifyLaunches(executable, evidence, count) {
  await mkdir(evidence);
  await powershell("verify-windows-launch.ps1", [
    "-Executable", executable, "-EvidenceDirectory", evidence, "-ImageLaunches", String(count),
    "-QuitButtonLabel", "Quit Local Media Gallery",
  ], { timeout: 240000 });
  const receipt = JSON.parse(await readFile(path.join(evidence, "native-launch.json"), "utf8"));
  assert.equal(receipt.result, "pass");
  assert.equal(receipt.executableSha256, release.executableSha256);
  const launches = receipt.steps.filter(step => step.ordinaryLaunch === true);
  assert.equal(launches.length, count);
  for (const [index, launch] of launches.entries()) {
    assert.equal(launch.launch, index + 1);
    assert.equal(launch.freshProfile, true);
    assert.ok(path.isAbsolute(launch.browserExecutable ?? ""));
    const frame = receipt.steps.find(step => step.file === "native-red-" + (index + 1) + ".png");
    assert.ok(frame?.viewerOpened && frame.expectedColor === "R" && !frame.mediaError &&
      frame.maxConnectedSamples >= 6, "Each viewer must show the red fixture pixels");
    assert.equal(digest(await readFile(path.join(evidence, frame.file))), frame.sha256);
  }
  return launches;
}

const evidence = hostedEvidenceDirectory();
await mkdir(evidence, { recursive: true });
const report = {
  result: "failed", phase: "public archive", release, harnessRevision: process.env.GITHUB_SHA,
  runId: process.env.GITHUB_RUN_ID, attempt: process.env.GITHUB_RUN_ATTEMPT,
};
try {
  const work = await mkdtemp(path.join(process.env.RUNNER_TEMP, "gallery-portable-offline-"));
  const { executable, fixtureSha256, extraction } = await prepareRelease(work);
  Object.assign(report, { fixtureSha256, extraction, phase: "online control" });
  const online = await verifyLaunches(executable, path.join(evidence, "online"), 1);
  report.online = { launches: 1, receipt: "online/native-launch.json" };
  const browser = online[0].browserExecutable;
  report.phase = "offline launches and networking restoration";
  const offline = await verifyWindowsOffline(evidence, [executable, browser], () =>
    verifyLaunches(executable, path.join(evidence, "offline"), 2));
  assert.ok(offline.every(launch => launch.browserExecutable.toLowerCase() === browser.toLowerCase()),
    "Both offline launches use the browser identified by the online control");
  report.offline = { launches: 2, receipt: "offline/native-launch.json" };
  report.phase = "complete";
  report.result = "pass";
} catch (error) {
  report.error = String(error.message).replace(/\/start\/[A-Z2-7]+/g, "/start/[session]");
  throw new Error(report.phase + ": " + report.error);
} finally {
  await writeFile(path.join(evidence, "campaign.json"), JSON.stringify(report, null, 2) + "\n");
}
console.log(JSON.stringify(report, null, 2));
