// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import { chmod, copyFile, mkdir, mkdtemp, readFile, readdir, stat, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { Resvg } from "@resvg/resvg-js";
import { productVersion } from "../../scripts/product-version.mjs";
import { readLinuxExecutable } from "./linux-archive.mjs";
import { app, command, digest, hostTarget, output, root, targets } from "./build.mjs";

export const terminal = child => new Promise((resolve, reject) => {
  child.once("error", reject);
  child.once("close", (code, signal) => resolve({ code, signal }));
});

export async function withDeadline(promise, milliseconds, description) {
  let timeout;
  try {
    return await Promise.race([promise, new Promise((_, reject) => {
      timeout = setTimeout(() => reject(new Error(description + " timed out")), milliseconds);
    })]);
  } finally {
    clearTimeout(timeout);
  }
}

export async function readyAddress(child) {
  let text = "";
  for await (const data of child.stdout.iterator({ destroyOnReturn: false })) {
    text += data;
    const found = text.match(/http:\/\/127\.0\.0\.1:\d+\/start\/[A-Z2-7]+(?=\r?\n)/);
    if (found) return found[0];
  }
  throw new Error("The portable host did not report its loopback address.");
}

export function image(hex, width = 160, height = 96) {
  return new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="${width}" height="${height}" fill="${hex}"/></svg>`).render().asPng();
}

async function readOnly(directory) {
  if (process.platform === "win32") {
    const identity = command("whoami.exe", ["/user", "/fo", "csv", "/nh"]);
    const sid = identity.match(/S-1-(?:\d+-)*\d+/)?.[0];
    assert.ok(sid, "Windows test user SID");
    command("icacls.exe", [directory, "/deny", "*" + sid + ":(OI)(CI)(WD,AD,WEA,WA,DE,DC)"]);
    return () => command("icacls.exe", [directory, "/remove:d", "*" + sid]);
  }
  await chmod(directory, 0o555);
  return () => chmod(directory, 0o755);
}

export async function pixel(locator) {
  return locator.evaluate(async img => {
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    const brush = canvas.getContext("2d");
    brush.drawImage(img, 0, 0, 1, 1);
    return Array.from(brush.getImageData(0, 0, 1, 1).data);
  });
}

export async function seek(locator) {
  return locator.evaluate(async video => {
    const listen = name => new Promise((resolve, reject) => {
      const limit = setTimeout(() => reject(new Error("Video " + name + " timed out")), 10000);
      video.addEventListener(name, () => { clearTimeout(limit); resolve(); }, { once: true });
      video.addEventListener("error", () => { clearTimeout(limit); reject(new Error(video.error?.message)); }, { once: true });
    });
    if (video.readyState < 1) await listen("loadedmetadata");
    video.pause();
    const moved = listen("seeked");
    video.currentTime = 1.4;
    await moved;
    await video.play();
    if (video.readyState < 2) await listen("loadeddata");
    const frame = new Promise(resolve => video.requestVideoFrameCallback(() => resolve()));
    await Promise.race([frame, new Promise((_, reject) => setTimeout(() => reject(new Error("No decoded video frame")), 5000))]);
    video.pause();
    return { width: video.videoWidth, duration: video.duration, position: video.currentTime };
  });
}

async function fitsStage(viewer) {
  const loaded = viewer.locator(".viewer-media--sized");
  await loaded.waitFor();
  const { stage, media, settled, viewport, name, details } = await loaded.evaluate(async element => {
    const stageElement = element.closest(".viewer-stage");
    const dialog = element.closest(".viewer");
    const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));
    // Viewport changes and metadata can reflow the media and Details together.
    // Compare stage and media from the same frame after the geometry settles.
    const measure = () => ({
      stage: stageElement?.getBoundingClientRect().toJSON(),
      media: element.getBoundingClientRect().toJSON(),
    });
    await document.fonts.ready;
    let geometry = measure();
    let settled = false;
    for (let frame = 0; frame < 12; frame++) {
      await nextFrame();
      const next = measure();
      settled = JSON.stringify(geometry) === JSON.stringify(next);
      geometry = next;
      if (settled) break;
    }
    return {
      ...geometry, settled,
      viewport: { width: innerWidth, height: innerHeight },
      name: dialog?.querySelector("#viewer-title")?.textContent,
      details: dialog?.querySelector(".viewer-info")?.hidden === false,
    };
  });
  const layout = JSON.stringify({ name, viewport, details, stage, media });
  assert.ok(settled && stage?.width > 0 && stage?.height > 0 && media.width > 0 && media.height > 0,
    "The viewer has a settled visible stage and media. " + layout);
  assert.ok(media.x >= stage.x - 1 && media.x + media.width <= stage.x + stage.width + 1,
    "Media fits the stage width. " + layout);
  assert.ok(media.y >= stage.y - 1 && media.y + media.height <= stage.y + stage.height + 1,
    "Media fits the stage height. " + layout);
  return media;
}

export async function checkViewerControls(viewer, { position, video = false, truncated = false }) {
  const header = viewer.locator("header.viewer-bar");
  const title = header.locator("#viewer-title");
  const actions = header.getByRole("group", { name: "Viewer actions", exact: true });
  const navigation = viewer.getByRole("group", { name: "Media navigation", exact: true });
  const seeking = viewer.getByRole("group", { name: "Video seeking", exact: true });
  const media = await fitsStage(viewer);
  const [dialog, top, filename, stage, favorite, details, close, previous, count, next] = await Promise.all([
    viewer.boundingBox(), header.boundingBox(), title.boundingBox(), viewer.locator(".viewer-stage").boundingBox(),
    actions.getByRole("button", { name: /^(Add to|Remove from) favorites$/ }).boundingBox(),
    actions.getByRole("button", { name: "Details", exact: true }).boundingBox(),
    actions.getByRole("button", { name: "Close viewer", exact: true }).boundingBox(),
    navigation.getByRole("button", { name: "Previous", exact: true }).boundingBox(),
    navigation.getByText(position, { exact: true }).boundingBox(),
    navigation.getByRole("button", { name: "Next", exact: true }).boundingBox(),
  ]);
  assert.ok(dialog && top && filename && stage && favorite && details && close && previous && count && next,
    "Header actions and gallery navigation are visible");
  const right = box => box.x + box.width;
  const bottom = box => box.y + box.height;
  const center = box => box.x + box.width / 2;
  const topInset = await header.evaluate(element => Number.parseFloat(getComputedStyle(element).paddingRight));
  assert.ok(right(filename) <= favorite.x + 1 && right(favorite) <= details.x + 1 && right(details) <= close.x + 1,
    "Favorite, Details, and Close sit beside the filename in order");
  assert.ok(Math.abs(right(top) - right(close) - topInset) <= 2, "Close aligns with the right edge of the header");
  for (const action of [favorite, details, close]) {
    assert.ok(action.y >= top.y && bottom(action) <= bottom(top) + 1, "Header actions fit on the same row");
  }
  if (truncated) {
    assert.equal(await title.evaluate(element => {
      const style = getComputedStyle(element);
      return element.scrollWidth > element.clientWidth && style.textOverflow === "ellipsis" && style.whiteSpace === "nowrap";
    }), true, "Long filenames truncate in the narrow header without displacing its actions");
  }
  assert.ok(right(previous) <= count.x + 1 && right(count) <= next.x + 1, "Gallery navigation reads Previous, position, Next");
  assert.ok(Math.abs((previous.x + right(next)) / 2 - center(media)) <= 2 && Math.abs(center(count) - center(media)) <= 2,
    "Gallery navigation is centered on the rendered media");
  for (const control of [previous, count, next]) {
    assert.ok(control.y >= bottom(stage) - 1 && bottom(control) <= bottom(dialog) + 1,
      "Gallery navigation fits along the bottom of the media area");
  }
  if (!video) {
    assert.equal(await seeking.count(), 0, "Images have no video seek controls");
    return;
  }
  assert.equal(await viewer.locator("video").evaluate(element => element.controls), true, "Native video controls are enabled");
  const [back, forward] = await Promise.all([
    seeking.getByRole("button", { name: "Back 10 seconds", exact: true }).boundingBox(),
    seeking.getByRole("button", { name: "Forward 10 seconds", exact: true }).boundingBox(),
  ]);
  assert.ok(back && forward && right(back) <= forward.x + 1, "Video seeks form a separate left-to-right row");
  assert.ok(Math.abs((back.x + right(forward)) / 2 - center(media)) <= 2, "Video seeks are centered on the video");
  for (const control of [back, forward]) {
    assert.ok(control.y >= bottom(media) - 1 && bottom(control) <= previous.y + 1,
      "Video seeks appear under playback and above separate gallery navigation");
  }
}

async function wheel(target, delta) {
  const page = target.page();
  await target.hover();
  await page.mouse.wheel(0, delta);
  // Allow scrolling and the resulting rendered layout to settle.
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
}

async function mediaWidth(viewer) {
  return viewer.locator(".viewer-media--sized").evaluate(element => element.getBoundingClientRect().width);
}

async function zoomBothWays(viewer) {
  const stage = viewer.locator(".viewer-stage");
  const initial = await mediaWidth(viewer);
  await wheel(stage, -120);
  const enlarged = await mediaWidth(viewer);
  assert.ok(enlarged > initial + 1, "Wheel up enlarges the media");
  await wheel(stage, 120);
  assert.ok((await mediaWidth(viewer)) < enlarged - 1, "Wheel down reduces the media");
}

export async function checkSeekControls(viewer, duration) {
  const page = viewer.page();
  const video = viewer.locator("video");
  const seeking = viewer.getByRole("group", { name: "Video seeking", exact: true });
  const back = seeking.getByRole("button", { name: "Back 10 seconds", exact: true });
  const forward = seeking.getByRole("button", { name: "Forward 10 seconds", exact: true });
  const waitForPosition = seconds => page.waitForFunction(target => {
    const element = document.querySelector(".viewer-media");
    return element instanceof HTMLVideoElement && element.readyState >= 1 &&
      !element.seeking && Math.abs(element.currentTime - target) < 0.15;
  }, seconds);
  const seekFrom = async start => {
    await video.evaluate((element, time) => {
      element.pause();
      element.currentTime = time;
    }, start);
    await waitForPosition(start);
  };
  const seekAndCheck = async (activate, position) => {
    await activate();
    await waitForPosition(position);
    assert.equal(await video.evaluate(element => element.paused), true, "Seeking preserves pause");
  };
  await seekFrom(2);
  assert.equal(await video.evaluate(element => element.duration), duration, "Seek fixture duration");
  await seekAndCheck(() => forward.click(), 12);
  await seekAndCheck(() => back.press("Enter"), 2);
  await seekAndCheck(() => back.click(), 0);
  await seekFrom(duration - 4);
  await seekAndCheck(() => forward.click(), duration);
  await video.evaluate(async element => {
    element.currentTime = 1;
    await element.play();
  });
  await forward.click();
  await page.waitForFunction(() => {
    const element = document.querySelector(".viewer-media");
    return element instanceof HTMLVideoElement && !element.paused && !element.seeking && element.currentTime >= 10.85;
  });
  await video.evaluate(element => element.pause());
}

async function checkRepeat(viewer, duration, repeats) {
  const page = viewer.page();
  const video = viewer.locator("video");
  await page.waitForFunction(shouldRepeat => {
    const element = document.querySelector("video.viewer-media");
    return element && element.readyState >= 1 && (!shouldRepeat || element.loop);
  }, repeats);
  const media = await video.evaluate(element => ({ duration: element.duration, loop: element.loop }));
  assert.deepEqual(media, { duration, loop: repeats }, "Native repeat observes the duration and preference");
  const nearEnd = duration - 1.5;
  await video.evaluate((element, start) => {
    element.pause();
    element.currentTime = start;
  }, nearEnd);
  await page.waitForFunction(start => {
    const element = document.querySelector("video.viewer-media");
    return element && !element.seeking && Math.abs(element.currentTime - start) < 0.15;
  }, nearEnd);
  await video.evaluate(element => element.play());
  await page.waitForFunction(shouldRepeat => {
    const element = document.querySelector("video.viewer-media");
    return element && (shouldRepeat
      ? !element.paused && !element.ended && element.currentTime < 2
      : element.ended && Math.abs(element.currentTime - element.duration) < 0.15);
  }, repeats, { timeout: 8000 }).catch(async cause => {
    const state = await video.evaluate(element => ({
      currentTime: element.currentTime,
      duration: element.duration,
      loop: element.loop,
      paused: element.paused,
      ended: element.ended,
      seeking: element.seeking,
      readyState: element.readyState,
      error: element.error?.message,
    }));
    throw new Error(`Expected ${duration}s video to ${repeats ? "restart" : "finish"}: ${JSON.stringify(state)}`, { cause });
  });
  await video.evaluate(element => element.pause());
}

export async function extractPortable(target, archive, primary) {
  assert.equal(target, hostTarget, "Archive verification must run on its target");
  await mkdir(primary, { recursive: true });
  const archiveBytes = await readFile(archive);
  const archiveHash = digest(archiveBytes);
  assert.equal((await readFile(archive + ".sha256", "utf8")).split(" ")[0], archiveHash);
  const expectedEntry = targets[target].binary;
  const build = JSON.parse(await readFile(path.join(path.dirname(archive), "evidence-" + target + "-build.json"), "utf8"));
  assert.equal(build.archive, path.basename(archive));
  assert.equal(build.archiveHash, archiveHash);
  assert.equal(build.target, target);
  assert.equal(build.executable, expectedEntry);
  assert.equal(build.version, productVersion);
  if (process.env.GITHUB_SHA) assert.equal(build.revision, process.env.GITHUB_SHA);

  let archiveExtraction = "tar";
  if (target === "windows-x64") {
    assert.equal(command("tar", ["-tf", archive]).replace(/\r?\n$/, ""), expectedEntry,
      "The Windows ZIP must contain only the executable at its root");
    const extract = await readFile(path.join(app, "extract-windows-zip.ps1"), "utf8");
    archiveExtraction = command("powershell.exe", ["-NoProfile", "-NonInteractive", "-Sta", "-Command", extract], {
      env: { ...process.env, LMG_PORTABLE_ZIP: archive, LMG_PORTABLE_ZIP_DESTINATION: primary },
      timeout: 30000,
    }).trim();
  } else {
    assert.equal(digest(readLinuxExecutable(archiveBytes, expectedEntry)), build.sha256);
    command("tar", ["-xpf", archive, "-C", primary]);
  }
  assert.deepEqual(await readdir(primary), [expectedEntry], "Extraction must produce only the executable");
  const executable = path.join(primary, expectedEntry);
  if (target === "linux-x64") {
    const info = await stat(executable);
    assert.ok(info.isFile() && (info.mode & 0o7777) === 0o755, "Linux extraction must preserve executable mode");
  }
  assert.equal(digest(await readFile(executable)), build.sha256);
  assert.equal(command(executable, ["--version"]).trim(), `Local Media Gallery ${build.version} ${build.revision}`);
  return { executable, build, archiveHash, archiveExtraction };
}

export async function smoke(target, archive) {
  const scratch = await mkdtemp(path.join(output, "smoke-"));
  const primary = path.join(scratch, "Extracted candidate");
  const secondary = path.join(scratch, "Read only second gallery");
  const profile = path.join(scratch, "Profile");
  const screenshots = path.join(output, "evidence-" + target);
  await mkdir(screenshots, { recursive: true });
  await Promise.all([secondary, profile].map(dir => mkdir(dir)));
  const { executable, build, archiveHash, archiveExtraction } = await extractPortable(target, archive, primary);

  const nested = path.join(primary, "Nested space", "Café");
  const ordinaryVideos = path.join(nested, "_loops-archive");
  const loopFolder = path.join(primary, "_loops");
  await Promise.all([ordinaryVideos, loopFolder].map(dir => mkdir(dir, { recursive: true })));
  const red = path.join(nested, "red.png");
  const sidecar = red + ".json";
  const clip = path.join(ordinaryVideos, "silent.mp4");
  const threshold = path.join(ordinaryVideos, "threshold.mp4");
  const loopClip = path.join(loopFolder, "seek.mp4");
  const animation = path.join(primary, "animated.gif");
  const oversized = path.join(primary, "oversized.png");
  const removed = path.join(primary, "remove.png");
  const added = path.join(primary, "added.png");
  const blue = path.join(secondary, "red.png");
  const asset = { red: image("#ff0000"), blue: image("#0000ff"), other: image("#408d7d") };
  const sidecarText = '{"keep":"original"}\n';
  await Promise.all([
    writeFile(red, asset.red), writeFile(blue, asset.blue), writeFile(removed, asset.other),
    writeFile(sidecar, sidecarText), copyFile(path.join(app, "fixtures", "silent.mp4"), clip),
    // Generated locally from FFmpeg color (32x32) and testsrc (two frames).
    copyFile(path.join(app, "fixtures", "threshold.mp4"), threshold),
    copyFile(path.join(app, "fixtures", "seek.mp4"), loopClip),
    copyFile(path.join(app, "fixtures", "animated.gif"), animation),
    writeFile(oversized, image("#408d7d", 1800, 1200)),
  ]);
  const originals = new Map(await Promise.all(
    [red, blue, sidecar, clip, threshold, loopClip, animation, oversized].map(async file => [file, digest(await readFile(file))]),
  ));
  const restore = await readOnly(secondary);
  let child, ended, browser, page, context;
  let processError = "";
  const observations = [];
  const external = [];
  let url;
  const start = async () => {
    child = spawn(executable, ["--no-open", primary], {
      cwd: scratch, windowsHide: true, stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env, APPDATA: profile, LOCALAPPDATA: profile, XDG_CONFIG_HOME: profile, HOME: profile },
    });
    ended = terminal(child);
    child.stderr.on("data", chunk => { processError += chunk; });
    const address = await withDeadline(readyAddress(child), 10000, "Portable host startup");
    url = new URL(address);
    await page.goto(address);
  };
  const state = async () => {
    const response = await context.request.get(url.origin + "/api/state");
    assert.equal(response.status(), 200);
    return response.json();
  };
  const card = name => page.getByRole("button", { name, exact: true });
  const modal = name => page.getByRole("dialog", { name });
  const waitFor = async (selector, options = {}) => selector.waitFor({ timeout: 10000, ...options });
  const stretch = () => modal("Settings").getByRole("checkbox", { name: "Stretch to fill", exact: true });
  const repeat = () => modal("Settings").getByRole("checkbox", { name: "Repeat videos under 60 seconds", exact: true });
  const openFolder = async folder => {
    await card("Open folder").click();
    const dialog = modal("Open folder");
    await dialog.getByRole("textbox", { name: "Folder path" }).fill(folder);
    await dialog.getByRole("button", { name: "Open", exact: true }).click();
    await waitFor(dialog, { state: "hidden" });
  };
  const stop = async () => {
    await card("Settings").click();
    await modal("Settings").getByRole("button", { name: "Quit", exact: true }).click();
    const result = await withDeadline(ended, 10000, "Portable host shutdown");
    assert.deepEqual(result, { code: 0, signal: null });
  };
  const steps = [];
  try {
    await assert.rejects(writeFile(path.join(secondary, "write-probe"), "probe", { flag: "wx" }), /EACCES|EPERM|EROFS/);
    browser = await chromium.launch({ headless: true, executablePath: process.env.LMG_PORTABLE_TEST_BROWSER });
    context = await browser.newContext({ viewport: { width: 1360, height: 850 }, reducedMotion: "reduce" });
    await context.route("**/*", route => {
      if (new URL(route.request().url()).origin === url.origin) return route.continue();
      external.push(new URL(route.request().url()).origin);
      return route.abort();
    });
    page = await context.newPage();
    page.on("pageerror", e => observations.push(e.message));
    await start();

    await waitFor(card("red.png"));
    assert.equal(await page.locator(".toolbar img[src*='/brand/logo-']").count(), 0);
    const folders = page.getByRole("navigation", { name: "Folders" });
    const nestedFolder = folders.getByRole("button", { name: /^Nested space/ });
    await waitFor(nestedFolder);
    const disclosure = folders.getByRole("button", { name: "Expand Nested space" });
    await disclosure.click();
    assert.equal(await folders.getByRole("button", { name: "Collapse Nested space" }).getAttribute("aria-expanded"), "true");
    await nestedFolder.click();
    await waitFor(card("remove.png"), { state: "hidden" });
    await page.getByRole("navigation", { name: "Folders" }).getByRole("button", { name: /All Media/ }).click();
    await waitFor(card("remove.png"));
    const view = page.getByRole("combobox", { name: "View", exact: true });
    assert.equal(await view.inputValue(), "tiled", "A fresh gallery opens in Tiled");
    await view.selectOption("list");
    await waitFor(page.locator(".list-row").first());
    await view.selectOption("tiled");
    await waitFor(page.locator(".tile").first());
    await view.selectOption("grid");
    await waitFor(page.locator(".tile").first());
    const search = page.getByRole("searchbox", { name: "Search" });
    const folderAction = card("Open folder");
    await folderAction.focus();
    await page.keyboard.press("/");
    assert.equal(await folderAction.evaluate(element => element === document.activeElement), true);
    await page.keyboard.press("Control+/");
    assert.equal(await search.evaluate(element => element === document.activeElement), true);
    await search.fill("impossible-name");
    await waitFor(page.getByRole("heading", { name: "Nothing matches" }));
    await search.fill("red.png");
    await waitFor(card("red.png"));
    await card("red.png").focus();
    await page.keyboard.press("Enter");
    const open = modal("red.png");
    await waitFor(open);
    assert.deepEqual(await pixel(open.getByRole("img", { name: "red.png" })), [255, 0, 0, 255]);
    assert.ok((await fitsStage(open)).width > 160, "Stretch to fill enlarges a small image by default");
    assert.equal(await open.getByRole("button", { name: "Forward 10 seconds", exact: true }).count(), 0);
    await checkViewerControls(open, { position: "1 / 1" });
    await page.screenshot({ path: path.join(screenshots, "viewer.png") });
    const viewerClose = open.getByRole("button", { name: "Close viewer" });
    assert.equal(await viewerClose.evaluate(element => element === document.activeElement), true);
    await page.keyboard.press("Tab");
    assert.equal(await open.getByRole("button", { name: "Previous", exact: true }).evaluate(element => element === document.activeElement), true);
    await page.keyboard.press("Shift+Tab");
    assert.equal(await viewerClose.evaluate(element => element === document.activeElement), true);
    await zoomBothWays(open);
    await page.setViewportSize({ width: 640, height: 540 });
    const details = open.getByRole("button", { name: "Details", exact: true });
    await details.click();
    const info = open.getByRole("complementary", { name: "Media details" });
    await waitFor(info);
    await checkViewerControls(open, { position: "1 / 1" });
    await fitsStage(open);
    const detailsWidth = await mediaWidth(open);
    await wheel(info, -120);
    assert.equal(await mediaWidth(open), detailsWidth, "Wheel input over Details does not zoom");
    await details.click();
    await page.setViewportSize({ width: 1360, height: 850 });
    await open.getByRole("button", { name: "Add to favorites" }).click();
    await waitFor(open.getByRole("button", { name: "Remove from favorites" }));
    await page.keyboard.press("Escape");
    await waitFor(open, { state: "hidden" });
    assert.equal(await card("red.png").evaluate(node => node === document.activeElement), true);
    await search.fill("animated.gif");
    await card("animated.gif").click();
    const animated = modal("animated.gif");
    await pixel(animated.getByRole("img", { name: "animated.gif" }));
    await zoomBothWays(animated);
    await page.keyboard.press("Escape");
    await search.fill("");

    const filter = page.getByRole("combobox", { name: "Media filter" });
    await filter.selectOption("video");
    await card("seek.mp4").click();
    const loop = modal("seek.mp4");
    await checkRepeat(loop, 24, true);
    const loopBaseline = await mediaWidth(loop);
    await zoomBothWays(loop);
    await wheel(loop.locator(".viewer-stage"), -120);
    assert.ok(await mediaWidth(loop) > loopBaseline + 1);
    await loop.getByRole("button", { name: "Next", exact: true }).click();
    const video = modal("silent.mp4");
    const playback = await seek(video.locator("video"));
    assert.equal(playback.width, 160);
    assert.equal(playback.duration, 4);
    assert.ok(playback.position >= 1.4 && playback.position < 4);
    const ordinaryWidth = await mediaWidth(video);
    await wheel(video.locator(".viewer-stage"), -120);
    assert.equal(await mediaWidth(video), ordinaryWidth, "Ordinary video retains its size");
    await checkRepeat(video, 4, true);
    await video.getByRole("button", { name: "Next", exact: true }).click();
    const minute = modal("threshold.mp4");
    await checkSeekControls(minute, 60);
    await checkRepeat(minute, 60, false);
    await minute.getByRole("button", { name: "Previous", exact: true }).click();
    await checkRepeat(video, 4, true);
    await video.getByRole("button", { name: "Previous", exact: true }).click();
    assert.equal(await mediaWidth(loop), loopBaseline, "Item changes reset zoom");
    await page.keyboard.press("Escape");
    await filter.selectOption("all");
    await page.screenshot({ path: path.join(screenshots, "gallery.png") });
    steps.push("explicit recursive open, folder tree, search, grid, tiled, list, toolbar without logo, fixture pixels, focus, favorite, MP4 seek");
    steps.push("viewer header and centered gallery navigation at standard and compact widths, still and animated image zoom, in-video ten-second seek, loop video zoom and reset");

    await card("Settings").click();
    const settings = modal("Settings");
    assert.equal(await stretch().isChecked(), true);
    await stretch().uncheck();
    assert.equal(await repeat().isChecked(), true);
    await repeat().uncheck();
    await settings.getByText("License notices", { exact: true }).click();
    const notice = settings.getByRole("region", { name: "License notice text" });
    await waitFor(notice.filter({ hasText: "END OF TERMS AND CONDITIONS" }));
    const saveNotice = settings.getByRole("link", { name: "Save notices", exact: true });
    assert.equal(await saveNotice.getAttribute("href"), "/licenses.txt");
    assert.equal(await saveNotice.getAttribute("download"), "LocalMediaGallery-Licenses.txt");
    const noticeResponse = await context.request.get(new URL("/licenses.txt", url).href);
    assert.ok(noticeResponse.ok());
    assert.match(noticeResponse.headers()["content-type"], /^text\/plain\b/);
    const noticeText = await notice.textContent();
    assert.equal(noticeText, await noticeResponse.text());
    assert.ok(noticeText.includes((await readFile(path.join(root, "LICENSE"), "utf8")).trim()));
    assert.match(noticeText, /Permission is hereby granted/);
    const [noticeDownload] = await Promise.all([page.waitForEvent("download"), saveNotice.click()]);
    assert.equal(noticeDownload.suggestedFilename(), "LocalMediaGallery-Licenses.txt");
    assert.equal(await readFile(await noticeDownload.path(), "utf8"), noticeText);
    await page.keyboard.press("Escape");
    await waitFor(settings, { state: "hidden" });
    steps.push("embedded license notices are readable and downloadable offline from Settings");

    await card("silent.mp4").click();
    await checkRepeat(video, 4, false);
    await page.keyboard.press("Escape");

    await card("red.png").click();
    await pixel(open.getByRole("img", { name: "red.png" }));
    const native = await fitsStage(open);
    assert.equal(native.width, 160);
    assert.equal(native.height, 96);
    await page.keyboard.press("Escape");
    await card("oversized.png").click();
    const large = modal("oversized.png");
    await pixel(large.getByRole("img", { name: "oversized.png" }));
    assert.ok((await fitsStage(large)).width < 1800, "An oversized image scales down with Stretch to fill off");
    await page.keyboard.press("Escape");

    const before = await state();
    const former = before.assets.find(item => item.path.endsWith("/red.png"));
    const formerPath = "/media/" + [before.generation, former.id, former.revision].join("/");
    assert.equal((await context.request.get(url.origin + formerPath)).status(), 200);
    const privateDir = profile;
    const appState = path.join(privateDir, "local-media-gallery-portable");
    const [galleryState] = await readdir(appState);
    const database = new DatabaseSync(path.join(appState, galleryState, "gallery.sqlite"));
    await writeFile(added, asset.other);
    await unlink(removed);
    try {
      database.exec("CREATE TRIGGER smoke_fail BEFORE INSERT ON assets BEGIN SELECT RAISE(ABORT,'Interrupted snapshot'); END");
      await card("Refresh").click();
      await waitFor(page.getByRole("status").filter({ hasText: "Scan incomplete" }));
      await waitFor(card("remove.png"));
      assert.equal(await card("added.png").count(), 0);
    } finally {
      database.exec("DROP TRIGGER IF EXISTS smoke_fail");
      database.close();
    }
    await card("Refresh").click();
    await waitFor(card("added.png"));
    await waitFor(card("remove.png"), { state: "hidden" });
    steps.push("transactional rollback on failed refresh and recovery on a later refresh");

    await openFolder(secondary);
    await waitFor(card("red.png"));
    assert.equal((await context.request.get(url.origin + formerPath)).status(), 404);
    assert.equal((await context.request.put(url.origin + "/api/gallery/" + before.generation + "/config", { data: { theme: "light" } })).status(), 409);
    assert.equal((await fetch(url.origin + "/api/state")).status, 401);
    await card("red.png").click();
    assert.deepEqual(await pixel(modal("red.png").getByRole("img", { name: "red.png" })), [0, 0, 255, 255]);
    await page.keyboard.press("Escape");
    await stop();
    steps.push("typed folder switch, stale media and settings rejected, launch session required, read-only media, explicit quit");

    await start();
    await waitFor(card("red.png"));
    assert.equal(await view.inputValue(), "grid", "A saved Grid preference survives reopening");
    await card("Settings").click();
    assert.equal(await stretch().isChecked(), false, "An unchecked preference survives reopening");
    assert.equal(await repeat().isChecked(), false, "The disabled repeat preference survives reopening");
    await stretch().check();
    await repeat().check();
    await page.keyboard.press("Escape");
    await filter.selectOption("favorites");
    await waitFor(card("red.png"));
    await waitFor(card("added.png"), { state: "hidden" });
    await stop();
    steps.push("favorite persists after reopening the archive executable");
    await start();
    await waitFor(card("red.png"));
    await card("Settings").click();
    assert.equal(await stretch().isChecked(), true, "A checked preference survives reopening");
    assert.equal(await repeat().isChecked(), true, "The enabled repeat preference survives reopening");
    await page.keyboard.press("Escape");
    await openFolder(loopFolder);
    await card("seek.mp4").click();
    await zoomBothWays(loop);
    await page.keyboard.press("Escape");
    await stop();
    steps.push("native-size image opt-out, persisted view and sizing preferences, zoom with the loop directory as gallery root");
    steps.push("default repeat for short videos, exact 60-second cutoff, repeat opt-out and persistence");
    for (const [file, hash] of originals) assert.equal(digest(await readFile(file)), hash, path.basename(file));
    assert.deepEqual(external, [], "Chromium product requests stay local");
    assert.deepEqual(observations, [], "Browser script errors");
    const result = { target, revision: build.revision, archive: path.basename(archive), archiveHash, executableHash: build.sha256,
      checks: steps, archiveExtraction, browser: browser.version(),
      browserExecutable: process.env.LMG_PORTABLE_TEST_BROWSER ? path.basename(process.env.LMG_PORTABLE_TEST_BROWSER) : "Playwright Chromium",
      nonLoopbackRequests: external.length, originalsPreserved: true };
    await writeFile(path.join(screenshots, "smoke.json"), JSON.stringify(result, null, 2) + "\n");
    console.log(JSON.stringify(result, null, 2));
  } catch (error) {
    await page?.screenshot({ path: path.join(screenshots, "failure.png") }).catch(() => {});
    await writeFile(path.join(screenshots, "failure.json"), JSON.stringify({ error: String(error), processError, observations, steps }, null, 2) + "\n");
    throw error;
  } finally {
    await browser?.close();
    if (child && child.exitCode === null && child.signalCode === null) {
      child.kill();
      await withDeadline(ended, 3000, "Stop smoke-test host").catch(() => {});
    }
    await restore();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await smoke(process.argv[2], path.resolve(root, process.argv[3]));
}
