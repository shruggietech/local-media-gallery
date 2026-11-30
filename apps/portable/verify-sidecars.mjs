// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";
import { app, digest, output } from "./build.mjs";
import { extractPortable, image, pixel, readyAddress, seek, terminal, withDeadline } from "./smoke.mjs";

function hashes(value) {
  return {
    MD5: createHash("md5").update(value).digest("hex").toUpperCase(),
    SHA256: digest(value).toUpperCase(),
  };
}

function makeIndexSidecar(name, media, metadata) {
  const content = hashes(media);
  const extension = path.extname(name);
  const id = "y" + content.MD5;
  const time = "2026-01-01T00:00:00.0000000+00:00";
  const unixTime = 1767225600000;
  return JSON.stringify({
    _id: id, Ids: { MD5: id, SHA256: "y" + content.SHA256 },
    Name: name, NameHashes: hashes(name), ContentHashes: content,
    Extension: extension.slice(1), BaseName: path.basename(name, extension), StorageName: id + extension,
    Encoding: null, Size: media.length, IsDirectory: false, IsLink: false,
    ParentId: null, ParentIds: null, ParentName: "Media", ParentNameHashes: hashes("Media"),
    UnixTimeAccessed: unixTime, UnixTimeCreated: unixTime, UnixTimeModified: unixTime,
    TimeAccessed: time, TimeCreated: time, TimeModified: time, Metadata: metadata,
  }, null, 2) + "\n";
}

const redFixture = "00-renamed.png";
const originalName = "Café original.png";
const noExifFixture = "01-no-exif.png";
const noExifName = "Original without ExifTool.png";
const missingFixture = "02-missing.png";
const malformedFixture = "03-malformed.mp4";
const unrelatedFixture = "04-unrelated.png";
const literalMarkup = "<strong>literal tags inside metadata</strong>";
const exifTool = [
  { Source: "ExifTool", Type: "JsonMetadata", Name: null, NameHashes: null,
    Data: { "File:MIMEType": "image/png", Nested: [{ Tag: literalMarkup, Pair: [18, null] }] },
    Extra: { Preserved: true } },
  { Source: "ExifTool", Type: "JsonMetadata", Name: null, NameHashes: null,
    Data: [{ "Image:Orientation": 1 }, { "XMP:Rating": 5 }] },
];
const other = { Source: "Exiftool", Type: "GenericMetadata", Name: null, NameHashes: null, Data: "Other source" };

function isMetadata(url) {
  return /^\/api\/gallery\/[^/]+\/metadata\/[^/]+\/[^/]+$/.test(new URL(url).pathname);
}

export async function verifyPortableSidecars(target, archive) {
  const work = await mkdtemp(path.join(output, "makeindex-"));
  const gallery = path.join(work, "Media");
  const profile = path.join(work, "Profile");
  const evidence = path.join(output, "evidence-" + target);
  await Promise.all([mkdir(gallery), mkdir(profile), mkdir(evidence, { recursive: true })]);
  const report = { target, result: "failed", checks: [] };
  let browser, child, ended;
  try {
    const { executable, build, archiveHash, archiveExtraction } = await extractPortable(target, archive, path.join(work, "Extracted candidate"));
    Object.assign(report, { revision: build.revision, archive: path.basename(archive), archiveHash, archiveExtraction, executableHash: build.sha256 });
    const red = image("#ff0000");
    const green = image("#00ff00");
    const files = new Map([
      [redFixture, red],
      [redFixture + "_meta.json", makeIndexSidecar(originalName, red, [exifTool[0], other, exifTool[1]])],
      [noExifFixture, green],
      [noExifFixture + "_meta.json", makeIndexSidecar(noExifName, green, [other])],
      [missingFixture, image("#ffff00")],
      [malformedFixture, await readFile(path.join(app, "fixtures", "silent.mp4"))],
      [malformedFixture + "_meta.json", '{"Name":'],
      [unrelatedFixture, image("#0000ff")],
      [unrelatedFixture + "_meta.json", JSON.stringify({ Name: "Unrelated original.png", Metadata: exifTool })],
    ]);
    await Promise.all(Array.from(files, ([name, data]) => writeFile(path.join(gallery, name), data)));

    child = spawn(executable, ["--no-open", gallery], {
      cwd: work, windowsHide: true, stdio: ["ignore", "pipe", "ignore"],
      env: { ...process.env, APPDATA: profile, LOCALAPPDATA: profile, XDG_CONFIG_HOME: profile, HOME: profile },
    });
    ended = terminal(child);
    void ended.catch(() => {});
    const address = new URL(await withDeadline(readyAddress(child), 10000, "Sidecar qualification host startup"));
    const executablePath = process.env.LMG_PORTABLE_TEST_BROWSER;
    const channel = target === "windows-x64" ? "msedge" : "chrome";
    browser = await chromium.launch({ headless: true, ...(executablePath ? { executablePath } : { channel }) });
    report.browser = { version: browser.version(), executable: executablePath ? path.basename(executablePath) : channel };
    const page = await browser.newPage({ viewport: { width: 1360, height: 850 } });
    page.setDefaultTimeout(10000);
    const external = new Set();
    await page.route("**/*", route => {
      const origin = new URL(route.request().url()).origin;
      if (origin === address.origin) return route.continue();
      external.add(origin);
      return route.abort();
    });
    const errors = [];
    let metadataRequests = 0;
    page.on("pageerror", error => errors.push(error.message));
    page.on("request", request => { if (isMetadata(request.url())) metadataRequests++; });
    const card = name => page.getByRole("button", { name, exact: true });
    const viewer = name => page.getByRole("dialog", { name, exact: true });
    const sidebar = name => viewer(name).locator("#viewer-details");
    const detailButton = (name, label) => viewer(name).getByRole("button", { name: label, exact: true });
    const metadataResponse = () => page.waitForResponse(response => isMetadata(response.url()));

    report.fixture = redFixture;
    await page.goto(address.href);
    await card(redFixture).click();
    assert.deepEqual(await pixel(viewer(redFixture).getByRole("img", { name: redFixture, exact: true })), [255, 0, 0, 255]);
    assert.equal(metadataRequests, 0, "Opening media without Details must not request a sidecar");
    const [valid] = await Promise.all([metadataResponse(), detailButton(redFixture, "Details").click()]);
    assert.equal(valid.status(), 200, redFixture);
    const activeSidebar = sidebar(redFixture);
    await activeSidebar.getByText("Original filename", { exact: true }).waitFor();
    await activeSidebar.getByText(originalName, { exact: true }).waitFor();
    const advanced = activeSidebar.locator("details");
    const summary = advanced.locator("summary").filter({ hasText: /^Advanced$/ });
    await summary.waitFor();
    const printed = advanced.locator("pre");
    assert.equal(await advanced.getAttribute("open"), null, "Advanced starts collapsed");
    assert.equal(await printed.isVisible(), false, "Collapsed metadata is hidden");
    await summary.click();
    await printed.waitFor();
    assert.deepEqual(JSON.parse(await printed.textContent()), exifTool, "All complete ExifTool entries, and only those entries");
    assert.equal(await printed.locator("strong").count(), 0, "Metadata markup stays plain text");
    report.checks.push("Details-only fetch, original name, default-collapsed Advanced, and complete nested ExifTool records as text");

    let previous = redFixture;
    for (const [name, expectedName] of [[noExifFixture, noExifName], [missingFixture], [malformedFixture], [unrelatedFixture]]) {
      report.fixture = name;
      const [response] = await Promise.all([metadataResponse(), detailButton(previous, "Next").click()]);
      assert.equal(response.status(), expectedName ? 200 : 204, name);
      const details = sidebar(name);
      await details.getByText("Path", { exact: true }).waitFor();
      if (expectedName) await details.getByText(expectedName, { exact: true }).waitFor();
      else await details.getByText("Original filename", { exact: true }).waitFor({ state: "hidden" });
      assert.equal(await details.getByText(originalName, { exact: true }).count(), 0, name + " has no stale original name");
      assert.equal(await details.locator("details").count(), 0, name + " has no Advanced panel");
      if (name === malformedFixture) {
        const playback = await seek(viewer(name).locator("video"));
        assert.equal(playback.width, 160);
        assert.ok(playback.position >= 1.4 && playback.position < playback.duration);
      }
      previous = name;
    }
    report.checks.push("Navigation clears old metadata. Valid no-ExifTool, absent, malformed, and unrelated sidecars preserve details and playback");
    await detailButton(previous, "Close viewer").click();
    await card("Settings").click();
    await page.getByRole("dialog", { name: "Settings", exact: true })
      .getByRole("button", { name: "Quit Local Media Gallery", exact: true }).click();
    assert.deepEqual(await withDeadline(ended, 10000, "Sidecar qualification host shutdown"), { code: 0, signal: null });
    for (const [name, data] of files) assert.equal(digest(await readFile(path.join(gallery, name))), digest(data), name + " bytes");
    assert.deepEqual([...external], [], "Sidecar verification stays loopback-only");
    assert.deepEqual(errors, [], "No client errors");
    report.checks.push("Original media and sidecar bytes remain unchanged");
    delete report.fixture;
    report.result = "pass";
    return JSON.stringify(report, null, 2) + "\n";
  } catch (error) {
    report.error = String(error).replace(/\/start\/[A-Z2-7]+/g, "/start/[session]");
    throw new Error(report.error);
  } finally {
    await browser?.close();
    if (child && child.exitCode === null && child.signalCode === null) {
      child.kill();
      await withDeadline(ended, 3000, "Stop sidecar verification host").catch(() => {});
    }
    await writeFile(path.join(evidence, "sidecars.json"), JSON.stringify(report, null, 2) + "\n");
  }
}
