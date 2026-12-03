// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { copyFile, mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "playwright";
import { app, output } from "./build.mjs";
import { checkSeekControls, checkViewerControls, extractPortable, readyAddress, seek, terminal, withDeadline } from "./smoke.mjs";

// Synthetic sources: 4s testsrc2 at 160x96 and 12 fps encoded with libvpx and
// libvpx-vp9, plus lossless still/animated WebP and an animated GIF. The WebP
// exceeds the large-preview threshold using seeded noise outside its red/blue
// center. The APNG's green fallback IDAT differs from its red first frame.
const videos = [["codec-vp8.webm", "vp8"], ["codec-vp9.webm", "vp9"]];
const animated = ["animated-large.webp", "animated-colors.gif", "animated-poster.png"];
const still = "still.webp";
const wide = "animated-wide.png";
const fixtures = [...videos.map(([name]) => name), ...animated, still, wide];

async function renderedColors(page, points) {
  const left = Math.min(...points.map(([x]) => x));
  const top = Math.min(...points.map(([, y]) => y));
  const width = Math.max(...points.map(([x]) => x)) - left + 1;
  const height = Math.max(...points.map(([, y]) => y)) - top + 1;
  const image = await page.screenshot({ clip: {
    x: left, y: top, width, height,
  }, scale: "css", animations: "allow" });
  // Canvas drawImage on an animated <img> can read its default frame, even
  // during playback. Sample one screenshot for the actual displayed frames.
  const pixels = await page.evaluate(async ({ png, points }) => {
    const bytes = Uint8Array.from(atob(png), value => value.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
    const brush = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d", { willReadFrequently: true });
    brush.drawImage(bitmap, 0, 0);
    bitmap.close();
    return points.map(([x, y]) => [...brush.getImageData(x, y, 1, 1).data]);
  }, { png: image.toString("base64"), points: points.map(([x, y]) => [x - left, y - top]) });
  return pixels.map(colorName);
}

function colorName(rgb) {
  const [red, green, blue] = rgb;
  if (red > 150 && red > green * 2 && red > blue * 2) return "red";
  if (blue > 150 && blue > green * 2 && blue > red * 2) return "blue";
  if (green > 150 && green > red * 2 && green > blue * 2) return "green";
  return "unexpected pixel (" + rgb.join(",") + ")";
}

async function renderedColor(locator) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  assert.ok(box && box.width > 0 && box.height > 0, "Fixture has a rendered image");
  const [color] = await renderedColors(locator.page(), [[Math.floor(box.x + box.width / 2), Math.floor(box.y + box.height / 2)]]);
  return color;
}

function imageState(locator) {
  return locator.evaluateAll(([image]) => {
    if (!image) return { present: false };
    const kind = url => {
      if (!url) return "none";
      if (url.startsWith("blob:")) return "frozen";
      if (url.startsWith(location.origin + "/media/")) return "live";
      return "other";
    };
    const response = performance.getEntriesByName(image.currentSrc, "resource").at(-1);
    return {
      present: true,
      currentSource: kind(image.currentSrc),
      assignedSource: kind(image.src),
      sourceMatches: image.currentSrc === image.src,
      complete: image.complete,
      dimensions: [image.naturalWidth, image.naturalHeight],
      opacity: Number(getComputedStyle(image).opacity),
      responseStatus: response?.responseStatus || undefined,
    };
  });
}

async function waitForImage(locator, source) {
  const deadline = Date.now() + 10000;
  do {
    const state = await imageState(locator);
    // A thumbnail can switch from its poster to the original. A visible img
    // alone may still represent the replaced request.
    if (state.currentSource === source && state.sourceMatches && state.complete && state.opacity === 1 &&
        state.dimensions.every(dimension => dimension > 0)) return state;
    await delay(50);
  } while (Date.now() < deadline);
  assert.fail("The expected " + source + " image source did not finish loading");
}

async function checkImagePixels(locator, label, expected) {
  const moving = expected.length > 1;
  const seen = new Set();
  const deadline = Date.now() + (moving ? 6000 : expected[0] === "red" ? 1300 : 0);
  do {
    const color = await renderedColor(locator);
    if (expected.includes(color)) seen.add(color);
    else if (!moving || seen.size > 0) assert.fail(label + " rendered " + color);
    if (moving && seen.size === expected.length) break;
    await delay(85);
  } while (Date.now() < deadline);
  assert.deepEqual([...seen].sort(), [...expected].sort(), label + " rendered frames");
}

async function zoomTrace(viewer, deltaY, { count = 1, reverse = false } = {}) {
  const stage = viewer.locator(".viewer-stage");
  await stage.locator(".viewer-media--sized").waitFor();
  await stage.hover();
  const trace = await stage.evaluateHandle((element, { count, reverse }) => {
    const media = element.querySelector(".viewer-media");
    const width = () => media.getBoundingClientRect().width;
    const emit = deltaY => element.dispatchEvent(new WheelEvent("wheel", { deltaY, bubbles: true, cancelable: true }));
    const result = new Promise(resolve => {
      const missing = setTimeout(() => resolve(null), 3000);
      element.addEventListener("wheel", event => {
        clearTimeout(missing);
        const before = width();
        const widths = [before];
        const deadline = performance.now() + 1500;
        let quietFrames = 0;
        let changed = false;
        let reversedAt;
        const sample = () => {
          const current = width();
          changed ||= Math.abs(current - before) > 1;
          quietFrames = current === widths.at(-1) ? quietFrames + 1 : 0;
          widths.push(current);
          if (reverse && reversedAt === undefined && changed) {
            reversedAt = current;
            emit(-event.deltaY);
            quietFrames = 0;
          }
          if ((changed && quietFrames >= 4) || performance.now() >= deadline) {
            resolve({ widths, reversedAt, scale: Number(getComputedStyle(media).getPropertyValue("--viewer-scale")) });
          } else {
            requestAnimationFrame(sample);
          }
        };
        for (let step = 1; step < count; step++) emit(event.deltaY);
        requestAnimationFrame(sample);
      }, { once: true, capture: true });
    });
    return { result };
  }, { count, reverse });
  try {
    await viewer.page().mouse.wheel(0, deltaY);
    const result = await trace.evaluate(({ result }) => result);
    assert.ok(result, "The wheel event reached the viewer stage");
    return result;
  } finally {
    await trace.dispose();
  }
}

function checkEasedZoom({ widths }, direction) {
  const before = widths[0];
  const after = widths.at(-1);
  assert.ok(direction * (after - before) > 4, "Wheel moved the rendered media in the expected direction");
  const min = Math.min(before, after);
  const max = Math.max(before, after);
  assert.ok(widths.some(width => width > min + 1 && width < max - 1), "Zoom rendered an intermediate width");
}

function panPoint(stage) {
  return stage.evaluate(element => {
    const stageBox = element.getBoundingClientRect();
    const mediaBox = element.querySelector("img.viewer-media").getBoundingClientRect();
    const left = Math.max(stageBox.left, mediaBox.left, 0);
    const right = Math.min(stageBox.left + element.clientWidth, mediaBox.right, innerWidth);
    const top = Math.max(stageBox.top, mediaBox.top, 0);
    const bottom = Math.min(stageBox.top + element.clientHeight, mediaBox.bottom, innerHeight);
    return { x: Math.floor((left + right) / 2), y: Math.floor((top + bottom) / 2) };
  });
}

async function checkPanning(viewer) {
  const stage = viewer.locator(".viewer-stage");
  const media = stage.locator("img.viewer-media");
  const { mouse } = viewer.page();
  const scroll = () => stage.evaluate(element => [element.scrollLeft, element.scrollTop]);
  const bounds = await stage.evaluate(element => [element.scrollWidth - element.clientWidth, element.scrollHeight - element.clientHeight]);
  const cursor = () => media.evaluate(element => getComputedStyle(element).cursor);
  assert.ok(bounds.every(limit => limit > 40), "The zoomed fixture overflows its stage in both axes");
  await stage.evaluate(element => element.scrollTo(element.scrollWidth - element.clientWidth - 8, element.scrollHeight - element.clientHeight - 8));
  const { x, y } = await panPoint(stage);
  await mouse.move(x, y);
  assert.equal(await cursor(), "grab", "A zoomed overflowing image displays the grab cursor");
  const cancelledAt = await media.evaluateHandle(element => {
    const state = { id: undefined };
    element.addEventListener("gotpointercapture", event => { state.id = event.pointerId; }, { once: true });
    return state;
  });
  try {
    await mouse.down();
    assert.equal(await cursor(), "grabbing", "The held primary button displays the grabbing cursor");
    await mouse.move(x - 32, y - 32);
    assert.deepEqual(await scroll(), bounds, "Panning clamps at both far edges");
    await mouse.move(x - 8, y - 8);
    const reversed = await scroll();
    assert.ok(reversed.every((offset, index) => Math.abs(bounds[index] - offset - 24) <= 1),
      "Reversing from a clamped edge pans immediately");
    const id = await cancelledAt.evaluate(state => state.id);
    assert.ok(Number.isInteger(id), "The image captured the active pointer");
    await media.evaluate((element, pointerId) => element.dispatchEvent(new PointerEvent("pointercancel", {
      pointerId, pointerType: "mouse", isPrimary: true, bubbles: true,
    })), id);
    await mouse.move(x + 16, y + 16);
    assert.deepEqual(await scroll(), reversed, "Pointer cancellation ends panning before release");
  } finally {
    await mouse.up();
    await cancelledAt.dispose();
  }
  assert.equal(await cursor(), "grab", "Cancellation restores the grab cursor");

  const before = await scroll();
  await mouse.down();
  await mouse.move(x - 8, y - 8);
  await mouse.up();
  const released = await scroll();
  assert.ok(released[0] > before[0], "A second drag pans normally after cancellation");
  await mouse.move(x, y);
  assert.deepEqual(await scroll(), released, "Pointer release ends panning");
  assert.equal(await cursor(), "grab", "Release restores the grab cursor");
  await stage.press("ArrowLeft");
  await viewer.page().waitForFunction(x => document.querySelector(".viewer-stage").scrollLeft < x, released[0], { timeout: 3000 });
  await viewer.waitFor();
}

async function directBrowserDecode(browser, bytes) {
  const diagnostic = await browser.newPage();
  try {
    return await diagnostic.evaluate(async source => {
      const element = document.createElement("video");
      document.body.append(element);
      return await new Promise(resolve => {
        const finish = () => {
          clearTimeout(timeout);
          resolve({ width: element.videoWidth, height: element.videoHeight, time: element.currentTime, error: element.error?.message });
        };
        const timeout = setTimeout(finish, 5000);
        element.addEventListener("timeupdate", () => { if (element.currentTime > 0.1) finish(); });
        element.addEventListener("error", finish, { once: true });
        element.muted = true;
        element.src = source;
        void element.play().catch(finish);
      });
    }, "data:video/webm;base64," + bytes.toString("base64"));
  } finally {
    await diagnostic.close();
  }
}

async function checkVideo(browser, context, viewer, filename, codec) {
  const video = viewer.locator("video");
  try {
    await video.waitFor();
    const source = await video.evaluate(element => element.src);
    const range = await context.request.get(source, { headers: { Range: "bytes=0-31" } });
    assert.equal(range.status(), 206, filename + " range status");
    assert.match(range.headers()["content-type"], /^video\/webm\b/, filename + " MIME");
    assert.match(range.headers()["content-range"], /^bytes 0-31\/\d+$/, filename + " content range");
    assert.equal((await range.body()).length, 32, filename + " range bytes");
    const playback = await seek(video);
    assert.equal(playback.width, 160, filename + " decoded width");
    assert.equal(playback.duration, 4, filename + " duration");
    assert.ok(playback.position >= 1.35 && playback.position < 4, filename + " seek");
    const advancing = await video.evaluate(async element => {
      const start = element.currentTime;
      const frame = new Promise((resolve, reject) => {
        let handle;
        const timeout = setTimeout(() => {
          element.cancelVideoFrameCallback(handle);
          reject(new Error("Video frames did not advance"));
        }, 5000);
        const observe = (_tick, info) => {
          if (info.mediaTime > start + 0.12) {
            clearTimeout(timeout);
            resolve(info.mediaTime);
          } else {
            handle = element.requestVideoFrameCallback(observe);
          }
        };
        handle = element.requestVideoFrameCallback(observe);
      });
      await element.play();
      const end = await frame;
      element.pause();
      return { start, end, controls: element.controls, repeat: element.loop };
    });
    assert.ok(advancing.end > advancing.start && advancing.controls && advancing.repeat, filename + " playback");
    assert.equal(await viewer.getByRole("button", { name: "Forward 10 seconds", exact: true }).isEnabled(), true);
    return { filename, codec, rangeStatus: range.status(), ...playback, ...advancing };
  } catch (error) {
    const packaged = await viewer.evaluate(dialog => {
      const element = dialog.querySelector("video");
      if (!element) return { status: dialog.querySelector(".viewer-stage")?.textContent };
      return { width: element.videoWidth, readyState: element.readyState, currentTime: element.currentTime, error: element.error?.message };
    }).catch(() => ({ status: "Viewer unavailable" }));
    const direct = await directBrowserDecode(browser, await readFile(path.join(app, "fixtures", filename)));
    throw new Error(filename + " " + codec + " packaged " + JSON.stringify(packaged) + ", direct browser " + JSON.stringify(direct), { cause: error });
  }
}

export async function verifyPortableMedia(target, archive) {
  const scratch = await mkdtemp(path.join(output, "media-formats-"));
  const primary = path.join(scratch, "Extracted candidate");
  const gallery = path.join(scratch, "Media");
  const profile = path.join(scratch, "Profile");
  const evidence = path.join(output, "evidence-" + target);
  await Promise.all([mkdir(gallery), mkdir(profile), mkdir(evidence, { recursive: true })]);
  const report = { target, result: "failed", checks: [], videos: [] };
  let browser, child, ended, page, address;
  let phase = "setup";
  try {
    const { executable, build, archiveHash, archiveExtraction } = await extractPortable(target, archive, primary);
    Object.assign(report, { revision: build.revision, archive: path.basename(archive), archiveHash, archiveExtraction, executableHash: build.sha256 });
    await Promise.all(fixtures.map(name => copyFile(path.join(app, "fixtures", name), path.join(gallery, name))));
    assert.ok((await readFile(path.join(gallery, animated[0]))).length > 192 * 1024);

    const executablePath = process.env.LMG_PORTABLE_TEST_BROWSER;
    const channel = target === "windows-x64" ? "msedge" : "chrome";
    browser = await chromium.launch({ headless: true, ...(executablePath ? { executablePath } : { channel }) });
    report.browser = { version: browser.version(), executable: executablePath ? path.basename(executablePath) : channel };
    const context = await browser.newContext({ viewport: { width: 1360, height: 850 }, reducedMotion: "reduce" });
    const external = [];
    await context.route("**/*", route => {
      if (new URL(route.request().url()).origin === address?.origin) return route.continue();
      external.push(new URL(route.request().url()).origin);
      return route.abort();
    });
    page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    const card = name => page.getByRole("button", { name, exact: true });
    const preview = name => card(name).locator("xpath=..").locator(".preview");
    const thumbnail = name => preview(name).locator("img");
    const galleryScroll = page.getByTestId("gallery-scroll");
    const viewer = name => page.getByRole("dialog", { name, exact: true });
    const closeViewer = name => viewer(name).getByRole("button", { name: "Close viewer", exact: true }).click();
    const settings = page.getByRole("dialog", { name: "Settings", exact: true });
    const preference = settings.getByRole("checkbox", { name: "Display animated images", exact: true });
    const hoverPreference = settings.getByRole("checkbox", { name: "Animate thumbnails on hover only", exact: true });
    const openSettings = () => card("Settings").click();
    const closeSettings = async () => {
      await page.keyboard.press("Escape");
      await settings.waitFor({ state: "hidden" });
    };
    const setPreference = async (option, enabled) => {
      await openSettings();
      const [saved] = await Promise.all([
        page.waitForResponse(response => response.url().endsWith("/config") && response.request().method() === "PUT"),
        option.setChecked(enabled),
      ]);
      assert.equal(saved.ok(), true, "The preference was saved");
      await closeSettings();
    };
    const setAnimation = enabled => setPreference(preference, enabled);
    const start = async (visibleFixture = still) => {
      child = spawn(executable, ["--no-open", gallery], {
        cwd: scratch, windowsHide: true, stdio: ["ignore", "pipe", "ignore"],
        env: { ...process.env, APPDATA: profile, LOCALAPPDATA: profile, XDG_CONFIG_HOME: profile, HOME: profile },
      });
      ended = terminal(child);
      void ended.catch(() => {});
      address = new URL(await withDeadline(readyAddress(child), 10000, "Media qualification host startup"));
      await page.goto(address.href);
      await card(visibleFixture).waitFor();
    };
    const stop = async () => {
      await openSettings();
      await settings.getByRole("button", { name: "Quit Local Media Gallery", exact: true }).click();
      assert.deepEqual(await withDeadline(ended, 10000, "Media qualification host shutdown"), { code: 0, signal: null });
    };
    const checkImage = async (name, surface, source, { colors, dimensions, scroll = true } = {}) => {
      const locator = surface === "thumbnail" ? thumbnail(name) : viewer(name).getByRole("img", { name, exact: true });
      const label = name + " " + surface;
      try {
        // Scroll the card itself. A thumbnail gains a live source only after
        // enough of it is visible. Boundary checks control that scroll directly.
        if (scroll) await (surface === "thumbnail" ? card(name) : locator).scrollIntoViewIfNeeded({ timeout: 10000 });
        const state = await waitForImage(locator, source);
        if (colors) await checkImagePixels(locator, label, colors);
        if (dimensions) assert.deepEqual(state.dimensions, dimensions, label + " dimensions");
      } catch (error) {
        report.imageFailure = {
          fixture: name, surface, expectedSource: source,
          observed: await imageState(locator).catch(() => ({ observationUnavailable: true })),
        };
        throw new Error(label + " failed: " + String(error));
      }
    };
    const checkBothSurfaces = async (name, colors, { thumbnailSource = "live", viewerColors = colors } = {}) => {
      await checkImage(name, "thumbnail", thumbnailSource, { colors });
      await card(name).click();
      await checkImage(name, "viewer", "live", { colors: viewerColors });
      await closeViewer(name);
    };
    const checkWithThumbnailAnimationOff = name => checkBothSurfaces(name, ["red"], {
      thumbnailSource: "frozen", viewerColors: ["red", "blue"],
    });

    await start();
    phase = "video discovery and playback";
    const snapshot = await (await context.request.get(address.origin + "/api/state")).json();
    const kinds = Object.fromEntries(snapshot.assets.map(asset => [asset.path, asset.kind]));
    assert.deepEqual(kinds, Object.fromEntries(fixtures.map(name => [name, name.endsWith(".webm") ? 1 : 0])));
    const filter = page.getByRole("combobox", { name: "Media filter", exact: true });
    await filter.selectOption("video");
    for (const [name, codec] of videos) {
      await card(name).click();
      report.videos.push(await checkVideo(browser, context, viewer(name), name, codec));
      await closeViewer(name);
    }
    await filter.selectOption("all");
    report.checks.push("VP8 and VP9 WebM discovery, MIME and byte ranges, decoded frames, playback and seeking");

    phase = "default animation";
    await openSettings();
    assert.equal(await preference.isChecked(), true, "Animation is enabled by default");
    assert.equal(await hoverPreference.isChecked(), false, "Hover-only animation is opt-in");
    await closeSettings();
    await checkBothSurfaces(still, ["green"]);
    for (const name of animated) await checkBothSurfaces(name, ["red", "blue"]);
    report.checks.push("Still WebP pixels and rendered frame changes in large WebP, GIF and APNG");

    phase = "thumbnail animation disabled";
    await setAnimation(false);
    await checkBothSurfaces(still, ["green"]);
    for (const name of animated) await checkWithThumbnailAnimationOff(name);
    report.checks.push("Opt-out freezes thumbnails, while the viewer animates and still WebP remains unchanged");

    phase = "thumbnail and viewer dimensions";
    await checkImage(wide, "thumbnail", "frozen", { dimensions: [512, 1] });
    await card(wide).click();
    await checkImage(wide, "viewer", "live", { dimensions: [8192, 16] });
    await closeViewer(wide);
    report.checks.push("Viewer loads the 8192-pixel original and the frozen gallery thumbnail remains bounded");

    phase = "animation opt-out after restart";
    await stop();
    await start();
    await openSettings();
    assert.equal(await preference.isChecked(), false, "The opt-out persists after host restart");
    await closeSettings();
    await checkWithThumbnailAnimationOff(animated[0]);
    await card(videos[0][0]).click();
    report.videos.push(await checkVideo(browser, context, viewer(videos[0][0]), ...videos[0]));
    await closeViewer(videos[0][0]);
    phase = "animation re-enabled after restart";
    await setAnimation(true);
    await checkBothSurfaces(animated[0], ["red", "blue"]);
    report.checks.push("Stored thumbnail opt-out survives restart and preserves viewer image animation and WebM playback");

    phase = "simultaneous gallery animation";
    const denseFixtures = Array.from({ length: 7 }, (_, index) => {
      const source = animated[index % 2];
      return { name: `motion-preview-${index}${path.extname(source)}`, source };
    });
    // Still images below the animated rows give the real gallery viewport room
    // to scroll past the first row while those thumbnails remain mounted.
    const filler = Array.from({ length: 36 }, (_, index) => ({ name: `motion-spacer-${index}.webp`, source: still }));
    await Promise.all([...denseFixtures, ...filler].map(({ name, source }) => copyFile(path.join(gallery, source), path.join(gallery, name))));
    await page.setViewportSize({ width: 1520, height: 1050 });
    const view = page.getByRole("combobox", { name: "View", exact: true });
    await view.selectOption("grid");
    const search = page.getByRole("searchbox", { name: "Search", exact: true });
    await search.fill("motion-");
    await card("Refresh").click();

    const geometry = (name, pointer) => preview(name).evaluate((element, pointer) => {
      const scroll = element.closest(".gallery-scroll");
      const root = scroll.getBoundingClientRect();
      const rect = element.getBoundingClientRect();
      const width = Math.max(0, Math.min(rect.right, root.right) - Math.max(rect.left, root.left));
      const height = Math.max(0, Math.min(rect.bottom, root.bottom) - Math.max(rect.top, root.top));
      return {
        ratio: width * height / (rect.width * rect.height),
        start: rect.top - root.top + scroll.scrollTop,
        height: rect.height,
        center: [Math.floor(rect.left + rect.width / 2), Math.floor(rect.top + rect.height / 2)],
        hoverPoint: [Math.floor(rect.left + rect.width / 2), Math.floor(rect.top + rect.height / 4)],
        underPointer: pointer && element.closest(".tile,.list-row").contains(document.elementFromPoint(...pointer)),
      };
    }, pointer);
    const scrollTo = position => galleryScroll.evaluate((element, top) => { element.scrollTop = top; }, position);
    const checkGallerySource = (name, source) => checkImage(name, "thumbnail", source, { scroll: false });

    await scrollTo(0);
    await Promise.all(denseFixtures.map(({ name }) => checkGallerySource(name, "live")));
    const positions = await Promise.all(denseFixtures.map(({ name }) => geometry(name)));
    assert.ok(positions.every(({ ratio }) => ratio === 1), "All seven mixed-size fixtures are fully visible together");
    const seen = positions.map(() => new Set());
    const deadline = Date.now() + 6000;
    do {
      const colors = await renderedColors(page, positions.map(({ center }) => center));
      colors.forEach((color, index) => seen[index].add(color));
      if (seen.every(colors => colors.has("red") && colors.has("blue"))) break;
      await delay(85);
    } while (Date.now() < deadline);
    denseFixtures.forEach(({ name }, index) => assert.deepEqual([...seen[index]].sort(), ["blue", "red"], name + " rendered frames"));
    report.checks.push("Seven simultaneous visible small and large thumbnails render changing pixels in the same screenshots");

    phase = "gallery visibility boundary";
    const checkVisibilityBoundary = async (name, { hover = false } = {}) => {
      await scrollTo(0);
      const { start, height, hoverPoint } = await geometry(name);
      // Scroll positions are integers. These are the adjacent positions on
      // either side of the 50% cutoff, even when the tile height is fractional.
      const half = Math.floor(start + height / 2);
      if (hover) {
        await page.mouse.move(...hoverPoint);
        await checkGallerySource(name, "live");
      }
      await scrollTo(half);
      assert.ok((await geometry(name)).ratio >= 0.5, "Thumbnail is at least half visible");
      await checkGallerySource(name, "live");
      await scrollTo(half + 1);
      const clipped = await geometry(name, hoverPoint);
      assert.ok(clipped.ratio < 0.5 && clipped.ratio >= 0.49, "Thumbnail is just below half visible");
      if (hover) assert.equal(clipped.underPointer, true, "The pointer remains within the partly visible card");
      await checkGallerySource(name, "frozen");
      await scrollTo(half);
      await checkGallerySource(name, "live");
      if (!hover) {
        await scrollTo(Math.ceil(start + height) + 4);
        assert.equal((await geometry(name)).ratio, 0, "Scrolled thumbnail remains mounted outside the viewport");
        await checkGallerySource(name, "frozen");
        await scrollTo(0);
        await checkGallerySource(name, "live");
      }
    };
    const [{ name: largePreview }, { name: smallPreview }] = denseFixtures;
    await checkVisibilityBoundary(largePreview);
    await checkVisibilityBoundary(smallPreview);
    report.checks.push("Small and large animations freeze below half visible, including mounted offscreen previews, and resume when scrolled back");

    phase = "hover animation and viewport";
    await setPreference(hoverPreference, true);
    await page.mouse.move(0, 0);
    await scrollTo(0);
    await Promise.all(denseFixtures.map(({ name }) => checkGallerySource(name, "frozen")));
    await card(largePreview).hover();
    await checkImage(largePreview, "thumbnail", "live", { colors: ["red", "blue"] });
    await checkGallerySource(smallPreview, "frozen");
    await page.mouse.move(0, 0);
    await checkImage(largePreview, "thumbnail", "frozen", { colors: ["red"] });
    await checkVisibilityBoundary(largePreview, { hover: true });
    report.checks.push("Hover-only animation follows the pointer and the half-visible rule independently");

    phase = "hover preference after restart";
    await stop();
    await start(largePreview);
    await openSettings();
    assert.equal(await preference.isChecked(), true, "The gallery animation setting remains enabled");
    assert.equal(await hoverPreference.isChecked(), true, "Hover-only animation persists after host restart");
    await closeSettings();
    await search.fill("motion-preview-0");
    for (const mode of ["tiled", "list"]) {
      await view.selectOption(mode);
      await page.mouse.move(0, 0);
      await checkGallerySource(largePreview, "frozen");
      await card(largePreview).hover();
      await checkGallerySource(largePreview, "live");
      await page.mouse.move(0, 0);
      await checkGallerySource(largePreview, "frozen");
    }
    await card(largePreview).press("Enter");
    await checkImage(largePreview, "viewer", "live", { colors: ["red", "blue"] });
    await closeViewer(largePreview);
    report.checks.push("Hover preference survives restart, applies in Grid, Tiled and List, and leaves full-size playback independent");

    phase = "viewer controls and playback layout";
    const prefix = "viewer-controls-" + "long-filename-".repeat(5);
    const imageName = prefix + "image.webp";
    const videoName = prefix + "video.mp4";
    const standard = { width: 1360, height: 850 };
    await Promise.all([
      copyFile(path.join(app, "fixtures", still), path.join(gallery, imageName)),
      copyFile(path.join(app, "fixtures", "threshold.mp4"), path.join(gallery, videoName)),
    ]);
    await page.setViewportSize(standard);
    await search.fill("viewer-controls-");
    await card("Refresh").click();
    const imageCard = card(imageName);
    await imageCard.press("Enter");
    const imageViewer = viewer(imageName);
    const videoViewer = viewer(videoName);
    const button = (dialog, name) => dialog.getByRole("button", { name, exact: true });
    const details = dialog => dialog.getByRole("complementary", { name: "Media details", exact: true });
    await checkViewerControls(imageViewer, { position: "1 / 2" });
    await button(imageViewer, "Close viewer").and(page.locator(":focus")).waitFor();
    await button(imageViewer, "Details").press("Enter");
    await details(imageViewer).waitFor();
    await checkViewerControls(imageViewer, { position: "1 / 2" });
    await page.setViewportSize({ width: 390, height: 540 });
    await checkViewerControls(imageViewer, { position: "1 / 2", truncated: true });
    await button(imageViewer, "Add to favorites").press("Enter");
    await button(imageViewer, "Remove from favorites").waitFor();
    await button(imageViewer, "Next").click();
    await details(videoViewer).waitFor();
    await checkViewerControls(videoViewer, { position: "2 / 2", video: true, truncated: true });
    await checkSeekControls(videoViewer, 60);
    await videoViewer.locator("video").press("ArrowLeft");
    await videoViewer.waitFor();
    await page.setViewportSize(standard);
    await checkViewerControls(videoViewer, { position: "2 / 2", video: true });
    await button(videoViewer, "Previous").press("ArrowLeft");
    await button(imageViewer, "Remove from favorites").waitFor();
    await page.keyboard.press("Escape");
    await imageViewer.waitFor({ state: "hidden" });
    await imageCard.and(page.locator(":focus")).waitFor();
    report.checks.push("Viewer actions remain in the top-right filename header and gallery navigation stays centered below image and video with Details open at standard and compact widths");
    report.checks.push("Native video controls and centered keyboard- and pointer-operated ten-second seeks stay separate from gallery navigation; favorite, Details, Escape and focus return work");

    phase = "viewer wheel zoom and image panning";
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await imageCard.press("Enter");
    const zoomIn = await zoomTrace(imageViewer, -120);
    checkEasedZoom(zoomIn, 1);
    checkEasedZoom(await zoomTrace(imageViewer, 120), -1);
    const reversal = await zoomTrace(imageViewer, -120, { reverse: true });
    assert.ok(reversal.reversedAt > reversal.widths[0] + 1 && reversal.reversedAt < zoomIn.widths.at(-1) - 1,
      "Direction reverses before the forward zoom finishes");
    assert.ok(Math.abs(reversal.widths.at(-1) - reversal.widths[0]) <= 1, "Reversing wheel direction returns to the original width");

    await page.emulateMedia({ reducedMotion: "reduce" });
    const reduced = await zoomTrace(imageViewer, -120);
    assert.ok(reduced.widths.at(-1) > reduced.widths[0] + 4, "Reduced motion still changes the zoom level");
    assert.deepEqual([...new Set(reduced.widths)], [reduced.widths[0], reduced.widths.at(-1)],
      "Reduced motion applies zoom without intermediate widths");
    const minimum = await zoomTrace(imageViewer, 120, { count: 12 });
    assert.ok(Math.abs(minimum.scale - 1.2 ** -3) < 0.001, "Zoom retains its minimum scale");
    await page.setViewportSize({ width: 390, height: 540 });
    await button(imageViewer, "Details").press("Enter");
    await details(imageViewer).waitFor();
    const maximum = await zoomTrace(imageViewer, -120, { count: 12 });
    assert.ok(Math.abs(maximum.scale - 1.2 ** 6) < 0.001, "Zoom retains its maximum scale");
    await checkPanning(imageViewer);
    const stage = imageViewer.locator(".viewer-stage");
    await button(imageViewer, "Next").click();
    await button(videoViewer, "Previous").click();
    const reset = await stage.evaluate(element => {
      const img = element.querySelector("img.viewer-media");
      const style = getComputedStyle(img);
      return [Number(style.getPropertyValue("--viewer-scale")), element.scrollLeft, element.scrollTop, style.cursor];
    });
    assert.deepEqual(reset.slice(0, 3), [1, 0, 0], "Navigating between assets resets scale and pan offsets");
    assert.ok(!["grab", "grabbing"].includes(reset[3]), "An image that fits has the usual cursor");
    await closeViewer(imageName);

    const stretch = settings.getByRole("checkbox", { name: "Stretch to fill", exact: true });
    await setPreference(stretch, false);
    await imageCard.press("Enter");
    const fitted = await zoomTrace(imageViewer, -120);
    assert.ok(fitted.scale > 1, "The native-size fixture was zoomed in");
    assert.equal(await stage.evaluate(element => {
      const image = element.querySelector("img.viewer-media");
      return element.scrollWidth === element.clientWidth && element.scrollHeight === element.clientHeight &&
        !["grab", "grabbing"].includes(getComputedStyle(image).cursor);
    }), true, "A zoomed image still fitting the stage has the usual cursor");
    await closeViewer(imageName);
    await setPreference(stretch, true);

    const movingImage = animated[1];
    await search.fill(movingImage);
    await card(movingImage).press("Enter");
    const movingViewer = viewer(movingImage);
    await zoomTrace(movingViewer, -120, { count: 12 });
    await checkPanning(movingViewer);
    const animationPoint = await panPoint(movingViewer.locator(".viewer-stage"));
    const colors = new Set();
    const framesDeadline = Date.now() + 6000;
    do {
      const [color] = await renderedColors(page, [[animationPoint.x, animationPoint.y]]);
      colors.add(color);
      if (colors.has("red") && colors.has("blue")) break;
      await delay(85);
    } while (Date.now() < framesDeadline);
    assert.ok(colors.has("red") && colors.has("blue"), "The GIF continues to animate while zoomed and panned");
    await closeViewer(movingImage);
    report.checks.push("Wheel zoom renders intermediate widths in both directions, reverses during motion, obeys its scale bounds and snaps under reduced motion");
    report.checks.push("Still and animated images pan within bounds, reverse immediately at edges, stop on pointer release or cancellation, keep keyboard scrolling and reset on navigation");

    phase = "loop video during wheel zoom";
    const loopName = "viewer-zoom-loop.mp4";
    await mkdir(path.join(gallery, "_loops"), { recursive: true });
    await copyFile(path.join(app, "fixtures", "seek.mp4"), path.join(gallery, "_loops", loopName));
    await page.setViewportSize(standard);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await search.fill(loopName);
    await card("Refresh").click();
    await card(loopName).press("Enter");
    const loopViewer = viewer(loopName);
    const loopVideo = loopViewer.locator("video");
    const playbackStart = await loopVideo.evaluate(async video => {
      video.currentTime = 1;
      await video.play();
      return video.currentTime;
    });
    checkEasedZoom(await zoomTrace(loopViewer, -120), 1);
    checkEasedZoom(await zoomTrace(loopViewer, 120), -1);
    const playback = await loopVideo.evaluate(video => ({ time: video.currentTime, paused: video.paused, controls: video.controls }));
    assert.ok(playback.time > playbackStart + 0.05 && !playback.paused && playback.controls,
      "Loop video keeps playing with browser controls through eased zoom");
    await closeViewer(loopName);
    await page.emulateMedia({ reducedMotion: "reduce" });
    report.checks.push("Loop videos ease wheel zoom in both directions without interrupting native playback");

    phase = "shutdown and browser errors";
    await stop();
    assert.deepEqual(external, [], "Media verification stays loopback-only");
    assert.deepEqual(errors, [], "No client errors");
    report.result = "pass";
    return JSON.stringify(report, null, 2) + "\n";
  } catch (error) {
    report.failurePhase = phase;
    report.error = (phase + ": " + String(error)).replace(/\/start\/[A-Z2-7]+/g, "/start/[session]");
    throw new Error(report.error);
  } finally {
    await browser?.close();
    if (child && child.exitCode === null && child.signalCode === null) {
      child.kill();
      await withDeadline(ended, 3000, "Stop media verification host").catch(() => {});
    }
    await writeFile(path.join(evidence, "media-formats.json"), JSON.stringify(report, null, 2) + "\n");
  }
}
