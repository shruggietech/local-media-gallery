// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, realpath, writeFile } from "node:fs/promises";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { requireIsolatedDesktop } from "../../scripts/desktop-isolation.mjs";
import { app, digest, hostTarget, output } from "./build.mjs";
import { extractPortable, image } from "./smoke.mjs";

const target = "macos-arm64";
const bundleName = "LocalMediaGallery.app";
const binaryName = bundleName + "/Contents/MacOS/LocalMediaGallery";
const bundleID = "tech.shruggie.local-media-gallery.portable";
const archiveRevision = process.env.LMG_FINDER_ARCHIVE_REVISION || process.env.GITHUB_SHA;
const checkOpenAnyway = process.env.LMG_FINDER_OPEN_ANYWAY === "1";
const token = /http:\/\/127\.0\.0\.1:\d+\/start\/[A-Z2-7]+/;
const redact = text => (text || "").trim().replace(/(\/start\/)[A-Z2-7]+/g, "$1[redacted]");

function probe(file, args, timeout = 6000) {
  const deadline = Number(process.env.LMG_PORTABLE_END) || Infinity;
  const result = spawnSync(file, args, {
    encoding: "utf8", maxBuffer: 1024 * 1024, stdio: ["ignore", "pipe", "pipe"], windowsHide: true,
    timeout: Math.max(1, Math.min(timeout, deadline - Date.now())),
  });
  return {
    code: result.status, timedOut: result.error?.code === "ETIMEDOUT",
    stdout: (result.stdout || "").trim(), stderr: redact(result.stderr),
    ...(result.error && { error: redact(result.error.message) }),
  };
}

function checked(file, args) {
  const result = probe(file, args);
  assert.equal(result.code, 0, result.stderr || result.error);
  return result.stdout;
}

function processes() {
  return checked("/bin/ps", ["-axww", "-o", "pid=,ppid=,command="]).split("\n").flatMap(line => {
    const [, pid, parent, command] = line.match(/^\s*(\d+)\s+(\d+)\s+(.+)$/) || [];
    return command ? [{ pid: Number(pid), parent: Number(parent), command }] : [];
  });
}

async function sampleGallery(address, directory, fixture, hash) {
  const origin = new URL(address).origin;
  const signal = AbortSignal.timeout(3500);
  const launch = await fetch(address, { redirect: "manual", signal });
  assert.equal(launch.status, 303);
  assert.equal(launch.headers.get("location"), "/");
  const headers = { cookie: launch.headers.get("set-cookie")?.split(";")[0] || "" };
  const page = await fetch(origin, { headers, signal });
  assert.equal(page.status, 200);
  const viewerHtml = (await page.text()).includes("Local Media Gallery");
  while (true) {
    const gallery = await fetch(origin + "/api/state", { headers, signal });
    assert.equal(gallery.status, 200);
    const state = await gallery.json();
    const asset = state.assets?.find(item => item.path === fixture);
    const besideBundle = state.root === directory;
    if (asset) {
      const media = await fetch(origin + "/media/" + [state.generation, asset.id, asset.revision].join("/"), { headers, signal });
      return { viewerHtml, besideBundle, fixtureServed: media.status === 200 &&
        digest(Buffer.from(await media.arrayBuffer())) === hash };
    }
    if (!besideBundle || state.scan.phase !== "discover") return { viewerHtml, besideBundle, fixtureServed: false };
    await delay(150, undefined, { signal });
  }
}

async function inspectLaunch(directory, verified, windowTool, open, previousHost) {
  const fixture = "Finder fixture.png";
  const bytes = image("#408d7d");
  await writeFile(path.join(directory, fixture), bytes);

  const existing = new Set(processes().map(process => process.pid));
  const finder = open ? await open() : probe("/usr/bin/osascript", [
    "-e", "on run argv",
    "-e", "set candidate to POSIX file (item 1 of argv) as alias",
    "-e", 'tell application id "com.apple.finder" to open candidate',
    "-e", "end run", path.join(directory, bundleName),
  ], 12000);

  let host, browser, windows, gallery;
  const until = Date.now() + (finder.code === 0 ? 15000 : 2500);
  do {
    const running = processes().filter(process => !existing.has(process.pid) || process.pid === previousHost);
    host = running.find(process => process.command === verified.executable || process.command.startsWith(verified.executable + " "));
    if (!host) {
      const translocated = running.find(process => process.command.includes("/AppTranslocation/") &&
        process.command.endsWith("/" + binaryName));
      if (translocated && digest(await readFile(translocated.command).catch(() => Buffer.alloc(0))) === verified.build.sha256) {
        host = translocated;
      }
    }
    browser = running.find(process => process.parent === host?.pid &&
      /\/Applications\/[^/]+\.app\/Contents\/MacOS\/[^/]+ --app=/.test(process.command) &&
      process.command.includes(" --user-data-dir=") && token.test(process.command));
    if (browser && windowTool) {
      const observed = probe(windowTool, [], 2000);
      if (observed.code === 0) windows = JSON.parse(observed.stdout).filter(window => window.pid === browser.pid);
    }
    if (windows?.length) break;
    if (browser && !windowTool) break;
    await delay(350);
  } while (Date.now() < until);

  if (browser) {
    const address = browser.command.match(token)[0];
    try {
      gallery = await sampleGallery(address, directory, fixture, digest(bytes));
    } catch (error) {
      gallery = { error: redact(error.message) };
    }
  }
  return { finder, host, browser, windows, gallery };
}

async function capture(file, window) {
  const args = ["-x", ...(window ? ["-l" + window.id, "-o"] : []), file];
  const screenshot = probe("/usr/sbin/screencapture", args);
  const contents = await readFile(file).catch(() => null);
  return {
    ...screenshot, file: contents?.subarray(1, 4).toString() === "PNG" ? path.basename(file) : null,
  };
}

async function captureGallery(file, window, windowTool) {
  const until = Date.now() + 8000;
  let screenshot;
  do {
    screenshot = await capture(file, window);
    if (screenshot.code === 0 && screenshot.file) {
      const text = probe(windowTool, [file]).stdout.replace(/\s+/g, " ");
      if (/Open folder/i.test(text) && /Search media/i.test(text)) {
        return { ...screenshot, renderedControls: ["Open folder", "Search media"] };
      }
    }
    await delay(350);
  } while (Date.now() < until);
  return screenshot;
}

async function readDesktop(evidence, name, windowTool) {
  const file = path.join(evidence, name + ".png");
  const screenshot = await capture(file);
  assert.equal(screenshot.code, 0, screenshot.stderr);
  const labels = JSON.parse(checked(windowTool, ["--boxes", file]));
  return { screenshot, labels, text: labels.map(label => label.text).join(" ").replace(/\s+/g, " ") };
}

const appLabel = /Local\s*Media\s*Gallery/i;
const damageWarning = /(?:Local\s*Media\s*Gallery.{0,20}(?:is damaged and can.t be opened|can.{0,2}t be opened because (?:Apple cannot check|the developer cannot be verified))|Apple could not verify.{0,30}Local\s*Media\s*Gallery)/i;
const securitySection = /Allow (?:apps downloaded|applications|apps) from/i;
const knownButton = (desktop, name) => desktop.labels.find(label => label.text.trim() === name);

function desktopInput(windowTool, action, point) {
  return probe(windowTool, [action, String(point.x), String(point.y)]);
}

async function probeOpenAnyway(directory, verified, windowTool, evidence, observedAlert, previousHost) {
  const receipt = { kind: "approval-unobserved" };
  if (!windowTool || !observedAlert) return receipt;

  let desktop = await readDesktop(evidence, "01-finder-blocked", windowTool);
  receipt.dismissal = [];
  for (const action of ["--click", "--click", "--escape"]) {
    const dismiss = knownButton(desktop, "Cancel") || knownButton(desktop, "Done");
    if (!damageWarning.test(desktop.text) || !dismiss) break;
    const input = action === "--escape" ? probe(windowTool, [action]) : desktopInput(windowTool, "--click", dismiss);
    receipt.dismissal.push({ action, ...input });
    if (input.code !== 0) break;
    await delay(700);
    desktop = await readDesktop(evidence, "01-after-dismissal", windowTool);
  }
  receipt.dismissed = !damageWarning.test(desktop.text);

  receipt.settings = probe("/usr/bin/open", ["x-apple.systempreferences:com.apple.settings.PrivacySecurity.extension"]);
  if (receipt.settings.code !== 0) return receipt;
  await delay(2000);

  let settings;
  let securityObserved = false;
  for (let attempt = 0; attempt < 8; attempt++) {
    settings = await readDesktop(evidence, "02-privacy-and-security", windowTool);
    const inPrivacyPane = /Privacy\s*&\s*Security/i.test(settings.text);
    securityObserved = inPrivacyPane && securitySection.test(settings.text);
    const button = knownButton(settings, "Open Anyway");
    if (securityObserved && receipt.dismissed && button && appLabel.test(settings.text)) {
      receipt.offer = settings.screenshot;
      const after = await inspectLaunch(directory, verified, windowTool, async () => {
        const choose = desktopInput(windowTool, "--click", button);
        if (choose.code !== 0) return choose;
        await delay(1400);
        const confirm = await readDesktop(evidence, "03-open-anyway-confirmation", windowTool);
        receipt.confirmation = confirm.screenshot;
        const open = knownButton(confirm, "Open");
        if (open && appLabel.test(confirm.text) && /open it|want to open|open this app/i.test(confirm.text)) {
          return desktopInput(windowTool, "--click", open);
        }
        if (/password|Touch ID/i.test(confirm.text)) receipt.kind = "approval-requires-authentication";
        return choose;
      }, previousHost);
      try {
        const window = after.windows?.[0];
        if (window) {
          receipt.gallery = after.gallery;
          receipt.window = await captureGallery(path.join(evidence, "04-approved-gallery.png"), window, windowTool);
          after.screenshot = receipt.window;
          if (disposition(after) === "gallery-window-observed") {
            receipt.kind = "approved-gallery-rendered";
          } else if (after.gallery?.viewerHtml && receipt.window.renderedControls) {
            receipt.kind = "approved-gallery-rendered-default-folder-different";
            receipt.translocated = after.host.command.includes("/AppTranslocation/");
          }
        }
        if (receipt.kind === "approval-unobserved") receipt.kind = "approval-offered-gallery-unconfirmed";
        receipt.approvalInput = after.finder;
        return receipt;
      } finally {
        stopOwned(after);
      }
    }
    receipt.scroll = desktopInput(windowTool, "--scroll", { x: 0.7, y: 0.62 });
    if (receipt.scroll.code !== 0) return receipt;
    await delay(500);
  }
  receipt.security = settings?.screenshot;
  receipt.dialogOverlay = damageWarning.test(settings?.text || "") ||
    /does not have permission to open/i.test(settings?.text || "");
  if (securityObserved && !receipt.dialogOverlay && !knownButton(settings, "Open Anyway")) receipt.kind = "approval-not-offered";
  return receipt;
}

function disposition(observation) {
  const { finder, host, browser, windows, gallery, screenshot, gatekeeperLog, gatekeeperAlert } = observation;
  if (gatekeeperAlert) return "gatekeeper-block-observed";
  if (browser && windows?.length && gallery?.viewerHtml && gallery?.besideBundle && gallery?.fixtureServed &&
      screenshot.renderedControls) {
    return "gallery-window-observed";
  }
  if (host) return "process-started-window-or-gallery-unconfirmed";
  if (/-1743|Not authorized to send Apple events/i.test(finder.stderr)) return "finder-automation-denied";
  if (/Apple could not verify|unidentified developer|cannot be checked for malicious software/i.test(finder.stderr) ||
      /(?:assessment (?:denied|rejected)|Gatekeeper.*(?:denied|rejected|blocked))/i.test(gatekeeperLog || "")) {
    return "gatekeeper-block-observed";
  }
  if (finder.timedOut) return "finder-event-timed-out";
  if (finder.code !== 0) return "finder-event-error";
  return "finder-accepted-launch-unobserved";
}

function stopOwned(observation) {
  const owned = [observation.browser, observation.host].filter(Boolean);
  for (const found of owned) {
    try {
      process.kill(found.pid, "SIGTERM");
    } catch (error) {
      if (error.code !== "ESRCH") throw error;
    }
  }
  return owned;
}

async function observeCopy(archive, directory, tag, windowTool, evidence, downloaded) {
  const folder = await realpath(downloaded?.directory || directory);
  const bundle = path.join(folder, bundleName);
  const verified = downloaded || await extractPortable(target, archive, folder, archiveRevision);
  assert.equal(verified.executable, path.join(folder, binaryName));
  assert.equal(verified.build.revision, archiveRevision);
  assert.equal(checked("/usr/bin/plutil", ["-extract", "CFBundleIdentifier", "raw", "-o", "-", path.join(bundle, "Contents", "Info.plist")]), bundleID);
  const initialAttributes = checked("/usr/bin/xattr", [bundle]).split("\n");
  assert.equal(initialAttributes.includes("com.apple.quarantine"),
    Boolean(downloaded?.receipt.quarantine.bundle), "extraction quarantine");
  const modeled = tag === "modeled-quarantine";
  let expectedAttribute = null;
  if (modeled) {
    expectedAttribute = "0083;" + Math.floor(Date.now() / 1000).toString(16) + ";LocalMediaGalleryCandidateTest;";
    checked("/usr/bin/xattr", ["-w", "com.apple.quarantine", expectedAttribute, bundle]);
    assert.equal(checked("/usr/bin/xattr", ["-p", "com.apple.quarantine", bundle]), expectedAttribute);
  }
  if (downloaded?.receipt.quarantine.bundle) {
    expectedAttribute = checked("/usr/bin/xattr", ["-p", "com.apple.quarantine", bundle]);
    assert.equal(expectedAttribute, downloaded.receipt.quarantine.bundle);
  }
  const signature = probe("/usr/bin/codesign", ["-dv", "--verbose=4", bundle]);
  const cdHash = signature.stderr.match(/^CDHash=([a-f0-9]+)$/m)?.[1];
  const observation = await inspectLaunch(folder, verified, windowTool);
  try {
    const screenshotPath = path.join(evidence, tag + ".png");
    const window = observation.windows?.[0];
    const screenshot = window ? await captureGallery(screenshotPath, window, windowTool) : await capture(screenshotPath);
    observation.screenshot = screenshot;
    if (expectedAttribute && screenshot.file && windowTool && !observation.windows?.length) {
      const text = probe(windowTool, [screenshotPath]).stdout.replace(/\s+/g, " ");
      const match = text.match(damageWarning);
      if (match) observation.gatekeeperAlert = redact(match[0]);
    }
    const gatekeeperLog = expectedAttribute ? probe("/usr/bin/log", ["show", "--last", "40s", "--style", "compact", "--info", "--predicate",
      '(process == "syspolicyd" OR process == "CoreServicesUIAgent") AND (eventMessage CONTAINS[c] "' +
        bundleName + '"' + (cdHash ? ' OR eventMessage CONTAINS[c] "' + cdHash + '"' : "") + ")",
    ]) : null;
    observation.gatekeeperLog = redact(gatekeeperLog?.stdout);
    const kind = disposition(observation);
    let approval;
    if (checkOpenAnyway && expectedAttribute && kind === "gatekeeper-block-observed") {
      try {
        approval = await probeOpenAnyway(folder, verified, windowTool, evidence, observation.gatekeeperAlert, observation.host?.pid);
      } catch (error) {
        approval = { kind: "approval-unobserved", error: redact(error.message) };
      }
      approval.quarantineAfter = probe("/usr/bin/xattr", ["-p", "com.apple.quarantine", bundle]);
    }
    const diagnostics = checkOpenAnyway && expectedAttribute ? {
      distribution: probe("/usr/bin/syspolicy_check", ["distribution", bundle]),
      signature: probe("/usr/bin/codesign", ["--verify", "--strict", "--verbose=4", bundle]),
    } : null;
    return {
      kind, archiveHash: verified.archiveHash, revision: verified.build.revision, executableSHA256: verified.build.sha256,
      extraction: downloaded ? "Finder / Archive Utility" : verified.archiveExtraction, quarantine: expectedAttribute, signature, screenshot,
      finder: { ...observation.finder, stdout: redact(observation.finder.stdout) },
      host: observation.host && {
        pid: observation.host.pid, translocated: observation.host.command.includes("/AppTranslocation/"),
      },
      browser: observation.browser && {
        pid: observation.browser.pid, executable: observation.browser.command.split(" --app=")[0],
        appMode: true, privateProfile: true,
      },
      windows: observation.windows, gallery: observation.gallery, gatekeeperAlert: observation.gatekeeperAlert,
      ...(approval && { approval }),
      ...(diagnostics && { diagnostics }),
      ...(gatekeeperLog && { gatekeeperLog: { ...gatekeeperLog, stdout: observation.gatekeeperLog } }),
    };
  } finally {
    const owned = stopOwned(observation);
    if (!expectedAttribute && owned.length) {
      const until = Date.now() + 3000;
      while (Date.now() < until && processes().some(process => owned.some(previous => previous.pid === process.pid))) {
        await delay(250);
      }
    }
  }
}

const [archive, evidence = path.join(output, "evidence-" + target, "finder")] = process.argv.slice(2);
requireIsolatedDesktop();
assert.equal(hostTarget, target);
assert.ok(archive && /^[0-9a-f]{40}$/.test(archiveRevision), "archive and exact GitHub source revision are required");
await mkdir(evidence, { recursive: true });
const work = await mkdtemp(path.join(output, "finder-"));
const windowTool = path.join(work, "visible-windows");
const compile = probe("/usr/bin/xcrun", ["swiftc", path.join(app, "macos-finder-windows.swift"), "-o", windowTool], 35000);
const gatekeeperBefore = probe("/usr/sbin/spctl", ["--status"]);
const consoleUser = probe("/usr/bin/stat", ["-f", "%Su", "/dev/console"]);
const finderProcess = probe("/usr/bin/pgrep", ["-x", "Finder"]);
const receipt = {
  method: "Finder AppleScript open on the exact extracted app bundle",
  quarantineModel: "com.apple.quarantine applied to a fresh extracted copy by the test",
  order: checkOpenAnyway ? "fresh downloaded copy or modeled quarantine fallback" :
    "untouched first so a trust alert cannot obscure the ordinary launch",
  probeRevision: process.env.GITHUB_SHA,
  os: probe("/usr/bin/sw_vers", []), gatekeeperBefore, consoleUser, finderProcess, windowObserver: compile, copies: {},
};
const filename = path.join(evidence, "finder.json");
let downloaded;
if (checkOpenAnyway) {
  try {
    const { browserDownloadAndExtract } = await import("./macos-browser-download.mjs");
    downloaded = await browserDownloadAndExtract(path.resolve(archive), path.join(work, "browser-download"), evidence);
    receipt.browserDownload = downloaded.receipt;
  } catch (error) {
    receipt.browserDownload = { kind: "download-unobserved", error: redact(error.message), ...(error.receipt && { evidence: error.receipt }) };
  }
}
const tags = checkOpenAnyway ? (downloaded ? ["browser-downloaded"] : ["modeled-quarantine"]) :
  ["untouched", "modeled-quarantine"];
for (const tag of tags) {
  const directory = path.join(work, tag + " extracted candidate");
  await mkdir(directory);
  try {
    receipt.copies[tag] = await observeCopy(path.resolve(archive), directory, tag, compile.code === 0 ? windowTool : null, evidence,
      tag === "browser-downloaded" ? downloaded : null);
  } catch (error) {
    receipt.copies[tag] = { kind: "verification-error", error: redact(error.message) };
  }
  if (tag === "browser-downloaded" && receipt.copies[tag].kind === "gallery-window-observed" &&
      (!downloaded.receipt.quarantine.archive || !downloaded.receipt.quarantine.bundle)) {
    tags.push("modeled-quarantine");
  }
  await writeFile(filename, JSON.stringify(receipt, null, 2) + "\n");
  console.log("Finder " + tag + " " + receipt.copies[tag].kind);
}
receipt.gatekeeperAfter = probe("/usr/sbin/spctl", ["--status"]);
await writeFile(filename, JSON.stringify(receipt, null, 2) + "\n");
if (checkOpenAnyway) {
  if (tags.some(tag => !["gallery-window-observed", "gatekeeper-block-observed"].includes(receipt.copies[tag].kind)) ||
      gatekeeperBefore.stdout !== "assessments enabled" || receipt.gatekeeperAfter.stdout !== gatekeeperBefore.stdout) {
    process.exitCode = 1;
  }
} else if (receipt.copies.untouched.kind !== "gallery-window-observed" ||
    !["gallery-window-observed", "gatekeeper-block-observed"].includes(receipt.copies["modeled-quarantine"].kind)) {
  process.exitCode = 1;
}
