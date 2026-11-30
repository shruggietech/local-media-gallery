// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir, mkdtemp, readFile, readdir, realpath, stat, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { homedir } from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { requireIsolatedDesktop } from "../../scripts/desktop-isolation.mjs";
import { command, digest, hostTarget, targets } from "./build.mjs";

const chrome = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const archiveUtility = "/System/Library/CoreServices/Applications/Archive Utility.app";
const target = "macos-arm64";
const bundleName = "LocalMediaGallery.app";

async function readIfPresent(file) {
  return readFile(file).catch(error => {
    if (error.code === "ENOENT") return null;
    throw error;
  });
}

function quarantine(file) {
  const name = "com.apple.quarantine";
  if (!command("/usr/bin/xattr", [file], { timeout: 3000 }).split(/\r?\n/).includes(name)) return null;
  return command("/usr/bin/xattr", ["-p", name, file], { timeout: 3000 }).trim();
}

async function observeQuarantine(file) {
  const deadline = Math.min(Date.now() + 2000, Number(process.env.LMG_PORTABLE_END) || Infinity);
  do {
    const attribute = quarantine(file);
    if (attribute) return attribute;
    await delay(250);
  } while (Date.now() < deadline);
  return null;
}

async function waitFor(probe, what, seconds) {
  const deadline = Math.min(Date.now() + seconds * 1000, Number(process.env.LMG_PORTABLE_END) || Infinity);
  while (Date.now() < deadline) {
    const result = await probe();
    if (result) return result;
    await delay(250);
  }
  throw new Error("Timed out waiting for " + what);
}

async function extractionFailure(downloads, evidence, lastReadError) {
  const diagnostics = {};
  if (evidence) {
    try {
      const filename = "03-browser-archive-extraction.png";
      const file = path.join(evidence, filename);
      command("/usr/sbin/screencapture", ["-x", file], { timeout: 3000 });
      const screenshot = await readFile(file);
      assert.equal(screenshot.subarray(1, 4).toString(), "PNG");
      diagnostics.screenshot = filename;
    } catch (error) {
      diagnostics.screenshotError = error.message;
    }
  }
  diagnostics.downloadDirectoryEntries = await readdir(downloads).catch(() => []);
  if (lastReadError) {
    diagnostics.lastReadError = { code: lastReadError.code, message: lastReadError.message };
    if (lastReadError.path) {
      diagnostics.permissions = await Promise.all([path.dirname(lastReadError.path), lastReadError.path].map(async file => {
        const relative = path.relative(downloads, file) || ".";
        try {
          const attributes = await stat(file);
          return { path: relative, mode: (attributes.mode & 0o7777).toString(8), uid: attributes.uid, gid: attributes.gid };
        } catch (error) {
          return { path: relative, error: error.code };
        }
      }));
    }
  }
  try {
    diagnostics.archiveUtilityLog = command("/usr/bin/log", ["show", "--last", "45s", "--style", "compact", "--info", "--predicate",
      '(process == "Archive Utility" OR process == "ArchiveService" OR process == "CoreServicesUIAgent")'], { timeout: 4000 }).slice(-8000);
  } catch (error) {
    diagnostics.archiveUtilityLogError = error.message;
  }
  return diagnostics;
}

export async function browserDownloadAndExtract(archive, work, evidence) {
  requireIsolatedDesktop();
  assert.equal(hostTarget, target);
  await mkdir(work, { recursive: true });
  work = await realpath(work);
  assert.deepEqual(await readdir(work), [], "Browser download workspace must be empty");

  const name = path.basename(archive);
  assert.match(name, /^[A-Za-z0-9._-]+\.tar\.gz$/);
  const profile = path.join(work, "Chrome profile");
  const defaultProfile = path.join(profile, "Default");
  const receipt = {
    archive: name,
    transport: "Chrome system download from an HTTP loopback attachment",
    extraction: "open the downloaded tar.gz in place with macOS Archive Utility",
    quarantine: { archive: null, bundle: null, executable: null },
    requests: 0,
  };

  try {
    const bytes = await readFile(archive);
    receipt.expectedArchiveSHA256 = (await readFile(archive + ".sha256", "utf8")).trim().split(/\s+/)[0];
    assert.equal(digest(bytes), receipt.expectedArchiveSHA256, "Canonical archive hash");
    const metadata = command("/usr/bin/tar", ["-xOf", archive, "./BUILD.json"], { timeout: 6000 });
    const build = JSON.parse(metadata);
    assert.equal(build.target, target);
    assert.equal(build.executable, targets[target].binary);
    receipt.revision = build.revision;
    receipt.expectedExecutableSHA256 = build.sha256;

    const downloadRoot = path.join(homedir(), "Downloads");
    await Promise.all([mkdir(downloadRoot, { recursive: true }), mkdir(defaultProfile, { recursive: true })]);
    const downloads = await mkdtemp(path.join(downloadRoot, "LocalMediaGalleryCandidate-"));
    const downloaded = path.join(downloads, name);
    receipt.downloadDirectory = path.join("~/Downloads", path.basename(downloads));
    await writeFile(path.join(defaultProfile, "Preferences"), JSON.stringify({
      download: { default_directory: downloads, prompt_for_download: false },
    }));
    receipt.browser = command(chrome, ["--version"], { timeout: 6000 }).trim();
    const server = createServer((request, response) => {
      if (request.method !== "GET" || request.url !== "/candidate") {
        response.writeHead(404).end();
        return;
      }
      receipt.requests++;
      response.writeHead(200, {
        "Content-Type": "application/gzip",
        "Content-Disposition": "attachment; filename=\"" + name + "\"",
        "Content-Length": bytes.length,
        "Connection": "close",
      }).end(bytes);
    });
    let browser, browserError;
    try {
      const listening = once(server, "listening");
      server.listen(0, "127.0.0.1");
      await listening;
      browser = spawn(chrome, [
        "--user-data-dir=" + profile, "--no-first-run", "--no-default-browser-check",
        "http://127.0.0.1:" + server.address().port + "/candidate",
      ], { stdio: "ignore" });
      browser.on("error", error => { browserError = error; });
      await waitFor(async () => {
        if (browserError) throw browserError;
        if (browser.exitCode !== null || browser.signalCode !== null) {
          throw new Error("Chrome closed before download verification");
        }
        const received = await readIfPresent(downloaded);
        if (!received) return false;
        receipt.archiveSHA256 = digest(received);
        return receipt.archiveSHA256 === receipt.expectedArchiveSHA256;
      }, "the exact Chrome download", 25);
      receipt.quarantine.archive = await observeQuarantine(downloaded);
    } finally {
      if (browser && browser.exitCode === null && browser.signalCode === null) browser.kill();
      server.close();
      server.closeAllConnections();
    }

    let directory, lastReadError;
    try {
      command("/usr/bin/open", ["-a", archiveUtility, downloaded], { timeout: 12000 });
      directory = await waitFor(async () => {
        const entries = await readdir(downloads, { withFileTypes: true });
        const parents = [downloads, ...entries.filter(entry => entry.isDirectory() && !entry.name.endsWith(".app"))
          .map(entry => path.join(downloads, entry.name))];
        for (const parent of parents) {
          try {
            const extractedBuild = await readFile(path.join(parent, "BUILD.json"));
            const extractedBinary = await readFile(path.join(parent, build.executable));
            receipt.executableSHA256 = digest(extractedBinary);
            if (receipt.executableSHA256 !== build.sha256 || extractedBuild.toString("utf8") !== metadata) continue;
            return await realpath(parent);
          } catch (error) {
            if (!["ENOENT", "EACCES", "EPERM"].includes(error.code)) throw error;
            // Archive Utility can expose a directory before granting read access to its output.
            if (error.code !== "ENOENT" || !lastReadError) lastReadError = error;
          }
        }
      }, "the exact Archive Utility output", 25);
    } catch (error) {
      receipt.extractionFailure = await extractionFailure(downloads, evidence, lastReadError);
      throw error;
    }
    const executable = path.join(directory, build.executable);
    receipt.quarantine.bundle = await observeQuarantine(path.join(directory, bundleName));
    receipt.quarantine.executable = quarantine(executable);
    return { directory, executable, build, archiveHash: receipt.archiveSHA256, receipt };
  } catch (error) {
    error.receipt = receipt;
    throw error;
  }
}
