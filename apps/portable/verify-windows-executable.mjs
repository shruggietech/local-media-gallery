// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { app, command, output, root } from "./build.mjs";
import { extractPortable, image } from "./smoke.mjs";
import { copyrightFromNotice } from "./windows-version-resource.mjs";

function nativePowerShell(script, args) {
  // GitHub Actions launches Node from PowerShell 7. Windows PowerShell
  // needs its own module paths for the native desktop harness.
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => name.toLowerCase() !== "psmodulepath"));
  return command("powershell.exe", [
    "-NoProfile", "-NonInteractive", "-Sta", "-ExecutionPolicy", "Bypass", "-File", path.join(app, script), ...args,
  ], { env });
}

export async function verifyWindowsExecutable(archive) {
  assert.equal(process.platform, "win32");
  assert.equal(process.env.RUNNER_ENVIRONMENT, "github-hosted");
  assert.equal(process.env.GITHUB_ACTIONS, "true");
  assert.equal(process.env.GALLERY_ISOLATED_DESKTOP, "1");

  const directory = await mkdtemp(path.join(output, "windows-metadata-"));
  const evidence = path.join(output, "evidence-windows-x64-metadata");
  const launchEvidence = path.join(evidence, "launch");
  await mkdir(launchEvidence, { recursive: true });
  const { executable, build, archiveHash, archiveExtraction } = await extractPortable("windows-x64", archive, directory);
  // extractPortable already compared --version output with the build receipt.
  const cli = `Local Media Gallery ${build.version} ${build.revision}`;
  await writeFile(path.join(evidence, "identity.json"), JSON.stringify({
    version: build.version, revision: build.revision, executableHash: build.sha256, archiveHash, archiveExtraction, cli,
  }, null, 2) + "\n");

  const copyright = copyrightFromNotice(await readFile(path.join(root, "NOTICE"), "utf8"));
  const failures = [];
  try {
    process.stdout.write(nativePowerShell("verify-windows-metadata.ps1", [
      "-Executable", executable, "-ExpectedVersion", build.version, "-ExpectedCopyright", copyright, "-EvidenceDirectory", evidence,
    ]));
  } catch (error) {
    failures.push(error);
  }
  try {
    await writeFile(path.join(directory, "red.png"), image("#ff0000"), { flag: "wx" });
    process.stdout.write(nativePowerShell("verify-windows-launch.ps1", [
      "-Executable", executable, "-EvidenceDirectory", launchEvidence, "-ImageLaunches", "1",
    ]));
  } catch (error) {
    failures.push(error);
  }
  if (failures.length) throw new AggregateError(failures, "Windows metadata or normal launch verification failed");
}
