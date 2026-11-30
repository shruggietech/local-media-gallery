// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { chmod, copyFile, mkdir, mkdtemp, readFile, realpath, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "playwright";
import { app, command, digest, output, root } from "./build.mjs";
import { extractPortable, image, pixel, seek, terminal, withDeadline } from "./smoke.mjs";

const installedChrome = "/usr/bin/google-chrome";

function redact(text) {
  return String(text).replace(/http:\/\/127\.0\.0\.1:\d+\/[^\s"'\])]+/g, "http://127.0.0.1/[session]");
}

async function until(probe, description, milliseconds = 10000) {
  const deadline = Date.now() + milliseconds;
  let lastError;
  while (Date.now() < deadline) {
    try {
      const result = await probe();
      if (result) return result;
    } catch (error) {
      lastError = error;
    }
    await delay(125);
  }
  throw new Error(description + " timed out" + (lastError ? ": " + redact(lastError.message) : ""));
}

async function ownedChrome(hostPid) {
  const children = command("ps", ["-o", "pid=", "--ppid", String(hostPid)]).trim().split(/\s+/);
  for (const pid of children) {
    const args = (await readFile("/proc/" + pid + "/cmdline", "utf8")).split("\0");
    const application = args.find(arg => arg.startsWith("--app="));
    if (!application) continue;
    const address = new URL(application.slice("--app=".length));
    const executable = await realpath("/proc/" + pid + "/exe");
    assert.equal(address.protocol, "http:");
    assert.equal(address.hostname, "127.0.0.1");
    assert.equal(path.basename(executable), "chrome");
    assert.ok(!args.some(arg => arg.startsWith("--headless")), "The installed browser must be headed");
    assert.ok(args.includes("--remote-debugging-port=0"), "The observer must use an ephemeral local endpoint");
    return { pid, address, executable };
  }
}

async function nativeWindow(browserPid) {
  const candidates = command("xdotool", ["search", "--onlyvisible", "--pid", browserPid]).trim().split(/\s+/);
  for (const id of candidates) {
    const title = command("xdotool", ["getwindowname", id]).trim();
    if (title.startsWith("Local Media Gallery")) {
      assert.equal(command("xdotool", ["getwindowpid", id]).trim(), browserPid);
      return { id, title };
    }
  }
}

export async function linuxLaunch(archive) {
  assert.equal(process.platform, "linux");
  assert.equal(process.env.GITHUB_ACTIONS, "true", "Linux desktop verification belongs on the hosted runner");
  assert.equal(process.env.GALLERY_ISOLATED_DESKTOP, "1", "Linux desktop verification needs an isolated display");
  assert.ok(process.env.DISPLAY, "A running X11 display is required");
  assert.notEqual(process.getuid(), 0, "The recipient read-only check needs an ordinary account");

  const evidence = path.join(output, "evidence-linux-x64");
  await mkdir(evidence, { recursive: true });
  const work = await mkdtemp(path.join(output, "linux-launch-"));
  const primary = path.join(work, "Extracted candidate");
  const secondary = path.join(work, "Read-only second gallery");
  const tools = path.join(work, "Observer PATH");
  const profile = path.join(work, "Profile");
  await Promise.all([primary, secondary, tools, profile].map(directory => mkdir(directory)));

  const report = { target: "linux-x64", result: "failed", launch: "extracted executable without arguments",
    desktop: "isolated X11 under Xvfb", checks: [], windows: [] };
  let host, ended, connection, observed, processError = "";
  const archiveName = path.basename(archive);
  try {
    const { executable, build, archiveHash, archiveExtraction } = await extractPortable("linux-x64", archive, primary);
    Object.assign(report, { archive: archiveName, archiveHash, archiveExtraction, executableHash: build.sha256, revision: build.revision,
      browser: command(installedChrome, ["--version"]).trim() });
    // Keep application launch and app-mode selection in the packaged host.
    // The test-only launcher adds a loopback DevTools endpoint to installed Chrome.
    await writeFile(path.join(tools, "google-chrome"), "#!/bin/sh\nexec /usr/bin/google-chrome --remote-debugging-port=0 \"$@\"\n", { mode: 0o700 });
    const home = path.join(primary, "Nested space", "Café");
    await mkdir(home, { recursive: true });
    const red = path.join(home, "red.png");
    const clip = path.join(home, "silent.mp4");
    const sidecar = red + ".json";
    const blue = path.join(secondary, "blue.png");
    const added = path.join(home, "added.png");
    const imageRoots = path.join(primary, "_images");
    const videoRoots = path.join(primary, "_videos");
    const scopedPhoto = path.join(imageRoots, "Nested", "scoped.png");
    const scopedClip = path.join(videoRoots, "scoped.mp4");
    await Promise.all([writeFile(red, image("#ff0000")), copyFile(path.join(app, "fixtures", "silent.mp4"), clip),
      writeFile(sidecar, '{"keep":"original"}\n'), writeFile(blue, image("#0000ff")),
      writeFile(path.join(primary, "_media"), "A regular file does not select a startup folder."),
      writeFile(path.join(work, "wrong-working-directory.png"), image("#00ff00"))]);
    const originals = new Map(await Promise.all([red, clip, sidecar, blue].map(async file => [file, digest(await readFile(file))])));
    await chmod(secondary, 0o555);
    await assert.rejects(writeFile(path.join(secondary, "write-probe"), "probe", { flag: "wx" }), /EACCES|EPERM|EROFS/);

    const activePort = path.join(profile, "local-media-gallery-portable", "browser", "DevToolsActivePort");
    const start = async (label, firstItem) => {
      await unlink(activePort).catch(error => { if (error.code !== "ENOENT") throw error; });
      host = spawn(executable, [], { cwd: work, stdio: ["ignore", "ignore", "pipe"],
        env: { ...process.env, XDG_CONFIG_HOME: profile, PATH: tools + path.delimiter + process.env.PATH } });
      ended = terminal(host);
      void ended.catch(() => {});
      host.stderr.on("data", chunk => { processError = (processError + chunk).slice(-8192); });
      observed = await until(() => ownedChrome(host.pid), "Installed Chrome app-mode process", 15000);
      const port = await until(async () => {
        const port = Number((await readFile(activePort, "utf8")).split("\n")[0]);
        if (Number.isInteger(port) && port > 0 && port <= 65535) return port;
      }, "Chrome DevTools rendezvous");
      connection = await chromium.connectOverCDP("http://127.0.0.1:" + port, { timeout: 10000 });
      const page = await until(() => connection.contexts().flatMap(context => context.pages())
        .find(page => page.url().startsWith(observed.address.origin + "/")), "Page in the real installed browser");
      page.setDefaultTimeout(10000);
      await page.getByRole("button", { name: firstItem, exact: true }).waitFor();
      assert.equal(await page.title(), "Local Media Gallery");
      const window = await until(() => nativeWindow(observed.pid), "Visible native gallery app window");
      const geometry = await page.evaluate(() => ({ outerWidth, outerHeight, innerWidth, innerHeight, devicePixelRatio }));
      assert.ok(geometry.outerWidth > 0 && geometry.outerHeight > 0 && geometry.innerWidth > 0 && geometry.innerHeight > 0);
      const capture = name => command("scrot", ["--silent", "--window", window.id, path.join(evidence, name)]);
      capture(label + "-window.png");
      const windowClass = command("xprop", ["-id", window.id, "WM_CLASS"]).match(/= "([^"]+)", "([^"]+)"/);
      // Chrome gives an app window the launch URL's host/path as its X11 instance name.
      assert.ok(windowClass?.[1].startsWith(observed.address.hostname + "_"), "X11 must identify a URL-app window");
      report.windows.push({ ...window, ...geometry, browserPid: Number(observed.pid), executable: observed.executable,
        appMode: true, x11Class: windowClass[2], x11AppInstance: "URL-specific", screenshot: label + "-window.png" });
      return { page, capture };
    };
    const waitReady = page => page.waitForFunction(async () => {
      const response = await fetch("/api/status");
      return response.ok && (await response.json()).scan.phase === "ready";
    });
    const openFolder = async (page, folder) => {
      await page.getByRole("button", { name: "Open folder", exact: true }).click();
      const picker = page.getByRole("dialog", { name: "Open folder", exact: true });
      await picker.getByRole("textbox", { name: "Folder path" }).fill(folder);
      await picker.getByRole("button", { name: "Open", exact: true }).click();
      await picker.waitFor({ state: "hidden" });
    };
    const quit = async page => {
      await page.getByRole("button", { name: "Settings", exact: true }).click();
      const button = page.getByRole("dialog", { name: "Settings" }).getByRole("button", { name: "Quit Local Media Gallery", exact: true });
      // Quit can close the native window while the click event is still returning.
      await button.click().catch(error => { if (!page.isClosed()) throw error; });
      assert.deepEqual(await withDeadline(ended, 10000, "Application Quit"), { code: 0, signal: null });
      await until(() => page.isClosed(), "Gallery window closes on Quit");
      if (connection.isConnected()) await connection.close();
      connection = null;
      await until(async () => readFile("/proc/" + observed.pid + "/cmdline", "utf8").then(args => !args.includes(observed.address.href))
        .catch(error => { if (error.code === "ENOENT") return true; throw error; }), "Installed Chrome releases the private profile");
    };

    const { page, capture } = await start("ordinary", "red.png");
    const card = name => page.getByRole("button", { name, exact: true });
    const dialog = name => page.getByRole("dialog", { name, exact: true });
    await waitReady(page);
    assert.equal(await card("wrong-working-directory.png").count(), 0);
    report.checks.push("automatic fallback scans the executable directory from a different working directory");
    await card("red.png").click();
    assert.deepEqual(await pixel(dialog("red.png").getByRole("img", { name: "red.png" })), [255, 0, 0, 255]);
    capture("image-window.png");
    await page.keyboard.press("Escape");
    await card("silent.mp4").click();
    const playback = await seek(dialog("silent.mp4").locator("video"));
    assert.equal(playback.width, 160);
    assert.equal(playback.duration, 4);
    assert.ok(playback.position >= 1.4 && playback.position < playback.duration);
    report.playback = playback;
    report.checks.push("ordinary app-mode window, image pixels, installed-browser MP4 playback and seek");
    await page.keyboard.press("Escape");
    await writeFile(added, image("#408d7d"));
    await card("Refresh").click();
    await card("added.png").waitFor();

    await card("Open folder").click();
    await dialog("Open folder").getByRole("button", { name: "Cancel", exact: true }).click();
    await dialog("Open folder").waitFor({ state: "hidden" });
    await card("added.png").waitFor();
    await openFolder(page, secondary);
    await card("blue.png").click();
    assert.deepEqual(await pixel(dialog("blue.png").getByRole("img", { name: "blue.png" })), [0, 0, 255, 255]);
    report.checks.push("refresh, cancel folder dialog, typed path to a read-only folder");
    await page.keyboard.press("Escape");
    await quit(page);

    await Promise.all([mkdir(path.dirname(scopedPhoto), { recursive: true }), mkdir(videoRoots)]);
    await Promise.all([
      writeFile(scopedPhoto, image("#408d7d")),
      copyFile(path.join(app, "fixtures", "silent.mp4"), scopedClip),
    ]);
    const reopened = await start("relaunch", "scoped.png");
    const reopenedCard = name => reopened.page.getByRole("button", { name, exact: true });
    await waitReady(reopened.page);
    await reopenedCard("scoped.mp4").waitFor();
    assert.equal(await reopenedCard("red.png").count(), 0, "Automatic launch must exclude the full-root cache");
    assert.equal(await reopenedCard("added.png").count(), 0, "Automatic launch must exclude unrelated media");
    await writeFile(path.join(imageRoots, "added-to-scope.png"), image("#408d7d"));
    await reopenedCard("Refresh").click();
    await reopenedCard("added-to-scope.png").waitFor();
    await waitReady(reopened.page);
    assert.equal(await reopenedCard("red.png").count(), 0, "Refresh must keep the automatic startup scope");
    await openFolder(reopened.page, primary);
    await reopenedCard("added.png").waitFor();
    await reopenedCard("scoped.png").waitFor();
    report.checks.push("automatic launch scans multiple recognized folders, scoped refresh, explicit full-root folder selection");
    await quit(reopened.page);
    for (const [file, hash] of originals) assert.equal(digest(await readFile(file)), hash, path.basename(file));
    report.checks.push("Quit closes the app window and host, ordinary relaunch, original-byte readback");
    report.result = "pass";
    return report;
  } catch (error) {
    report.error = redact(error.message);
    throw new Error(report.error);
  } finally {
    if (processError) report.processError = redact(processError);
    await writeFile(path.join(evidence, "linux-launch.json"), JSON.stringify(report, null, 2) + "\n");
    await connection?.close().catch(() => {});
    if (host && host.exitCode === null && host.signalCode === null) {
      host.kill();
      await withDeadline(ended, 3000, "Stop Linux test host").catch(() => {});
    }
    await chmod(secondary, 0o755).catch(() => {});
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await linuxLaunch(path.resolve(root, process.argv[2]));
}
