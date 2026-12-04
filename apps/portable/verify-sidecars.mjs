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

function makeIndexSidecar(name, media, metadata, overrides = {}) {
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
    TimeAccessed: time, TimeCreated: time, TimeModified: time, Metadata: metadata, ...overrides,
  }, null, 2) + "\n";
}

function formalMakeIndexSidecar(name, media, metadata, overrides = {}) {
  const parent = hashes("Media");
  const fallback = { DefaultString: "\uFFFD", MaxCharCount: 1 };
  return makeIndexSidecar(name, media, metadata, {
    ParentId: "x" + parent.MD5,
    ParentIds: { MD5: "x" + parent.MD5, SHA256: "x" + parent.SHA256 },
    Encoding: {
      BodyName: "utf-8", EncodingName: "Unicode (UTF-8)", HeaderName: "utf-8", WebName: "utf-8",
      CodePage: 65001, WindowsCodePage: 1200, Preamble: null,
      EncoderFallback: fallback, DecoderFallback: fallback, IsReadOnly: true, IsSingleByte: false,
      IsBrowserDisplay: true, IsBrowserSave: true, IsMailNewsDisplay: true, IsMailNewsSave: true,
    },
    ...overrides,
  });
}

const redFixture = "00-renamed.png";
const originalName = "Café original.png";
const noExifFixture = "01-no-exif.png";
const noExifName = "Original without ExifTool.png";
const missingFixture = "02-missing.png";
const malformedFixture = "03-malformed.mp4";
const unrelatedFixture = "04-unrelated.png";
const pairFixture = "05-schema-pair.webp";
const nastiaFixture = "06-nastia.only.webp";
const invalidSchemaFixture = "07-invalid-sidecars.webp";
const aiFixture = "08-ai-only.webp";
const metaBasenameDotFixture = "09-meta-base-dot.webp";
const metaFullNameDotFixture = "10-meta-full-dot.webp";
const metaBasenameUnderscoreFixture = "11-meta-base.underscore.webp";
const metaDirectoryFixture = "12-meta-directory.webp";
const pairAIFile = "05-schema-pair.AI.json";
const pairMetaFile = pairFixture + "_meta.json";
const metaBasenameDotFile = "09-meta-base-dot.meta.json";
const metaFullNameDotFile = metaFullNameDotFixture + ".meta.json";
const metaBasenameUnderscoreFile = "11-meta-base.underscore_meta.json";
const nastiaBasenameFile = "06-nastia.only_Nastia.json";
const aiFullNameFile = aiFixture + ".AI.json";
const literalMarkup = "<strong>literal tags inside metadata</strong>";
const longValue = "long sidecar value ".repeat(96);
const integerLexeme = "9007199254740993";
const exponentLexeme = "-1.20e+08";
const exifTool = [
  { Source: "ExifTool", Type: "JsonMetadata", Name: null, NameHashes: null,
    Data: { "File:MIMEType": "image/png", Nested: [{ Tag: literalMarkup, Pair: [18, null],
      LongValue: longValue, LargeInteger: Number(integerLexeme), Exponent: Number(exponentLexeme) }] },
    Extra: { Preserved: true } },
  { Source: "ExifTool", Type: "JsonMetadata", Name: null, NameHashes: null,
    Data: [{ "Image:Orientation": 1 }, { "XMP:Rating": 5 }] },
];
const other = { Source: "Exiftool", Type: "GenericMetadata", Name: null, NameHashes: null, Data: "Other source" };
const formalExifTool = [
  { Source: "ExifTool", Type: "JsonMetadata", Name: null, NameHashes: null,
    Data: { "File:MIMEType": "image/webp", Nested: { Tags: [literalMarkup, null] } } },
];

function nastiaSidecar(name) {
  return {
    BasicInfo: {
      Id: "00000000-0000-4000-8000-000000000001",
      IsLiked: false,
      FileName: name,
      Url: "https://example.invalid/fixture.webp",
      IsReference: false,
      Extension: "webp",
      IsReady: true,
      CreatedAt: "2026-01-01T00:00:00Z",
      CompanionId: "00000000-0000-4000-8000-000000000002",
    },
    DetailedInfo: {
      XAmzMeta: { sampler_name: "fixture", seed: 17, prompt: literalMarkup, steps: 3, cfg_scale: 1 },
      GenerationRequest: null,
      ImageOverview: null,
    },
  };
}

function aiSidecar(model) {
  return {
    schema_version: 1,
    metadata: {
      duration: 1,
      models: { [model]: { file_name: "fixture.onnx", version: "1", threshold: 0.5, frame_interval: 1, ai_model_id: 1 } },
    },
    timespans: { [model]: { [literalMarkup]: [{ start: 0, end: 1, confidence: 0.9 }] } },
  };
}

function isMetadata(url) {
  return /^\/api\/gallery\/[^/]+\/metadata\/[^/]+\/[^/]+$/.test(new URL(url).pathname);
}

const wideViewport = { width: 1360, height: 850 };
const narrowViewport = { width: 390, height: 540 };

async function verifySettingsPosition(page, viewport) {
  await page.setViewportSize(viewport);
  const trigger = page.getByRole("button", { name: "Settings", exact: true });
  const settings = page.getByRole("dialog", { name: "Settings", exact: true });
  await trigger.focus();
  const buttonBox = await trigger.boundingBox();
  assert.ok(buttonBox, "Settings trigger is in view");
  await trigger.press("Enter");
  await settings.waitFor();
  await settings.locator(":focus").waitFor();
  const panel = await settings.boundingBox();
  assert.ok(panel && panel.x >= 0 && panel.y >= 0 && panel.x + panel.width <= viewport.width &&
    panel.y + panel.height <= viewport.height, "Settings stays within the viewport");
  assert.ok(panel.x <= buttonBox.x + buttonBox.width + 16 && panel.x + panel.width >= buttonBox.x - 16,
    "Settings opens on the trigger's side");

  const close = settings.getByRole("button", { name: "Close dialog", exact: true });
  await close.scrollIntoViewIfNeeded();
  const closeBox = await close.boundingBox();
  assert.ok(closeBox && closeBox.x >= panel.x && closeBox.x + closeBox.width <= panel.x + panel.width &&
    closeBox.y >= panel.y && closeBox.y + closeBox.height <= panel.y + panel.height,
    "The bottom Close control can scroll into view");
  await page.keyboard.press("Escape");
  await settings.waitFor({ state: "hidden" });
  await trigger.and(page.locator(":focus")).waitFor();
}

async function verifyAdvancedJson(details, raw) {
  await details.getByText("Original filename", { exact: true }).waitFor();
  await details.getByText(originalName, { exact: true }).waitFor();
  const advanced = details.locator(".viewer-advanced");
  const summary = advanced.locator("summary").filter({ hasText: /^Advanced$/ });
  await summary.waitFor();
  const printed = advanced.locator("pre");
  assert.equal(await advanced.getAttribute("open"), null, "Advanced starts collapsed");
  assert.equal(await printed.isVisible(), false, "Collapsed metadata is hidden");
  const page = details.page();
  const focused = page.locator(":focus");
  const firstAction = page.getByRole("group", { name: "Viewer actions", exact: true })
    .getByRole("button", { name: "Add to favorites", exact: true });
  await details.press("Tab");
  await summary.and(focused).waitFor();
  await summary.press("Tab");
  await firstAction.and(focused).waitFor();
  await firstAction.press("Shift+Tab");
  await summary.and(focused).waitFor();
  await summary.click();
  await printed.waitFor();
  await printed.locator('[data-json-token="key"]').first().waitFor();
  const text = await printed.textContent();
  assert.equal(text, raw, "Highlighting preserves the API's exact JSON text and indentation");
  assert.deepEqual(JSON.parse(text), exifTool, "All complete ExifTool entries, and only those entries");
  assert.equal(await printed.locator("strong").count(), 0, "Metadata markup stays plain text");
  const numbers = await printed.locator('[data-json-token="number"]').allTextContents();
  assert.ok(numbers.includes(integerLexeme) && numbers.includes(exponentLexeme),
    "The original numbers are highlighted without rewriting them");

  const presentation = await printed.evaluate(pre => {
    const sidebar = pre.closest("#viewer-details");
    const style = getComputedStyle(pre);
    const colors = Object.fromEntries([...pre.querySelectorAll("[data-json-token]")].map(token =>
      [token.dataset.jsonToken, getComputedStyle(token).color]));
    return {
      whitespace: style.whiteSpace,
      font: style.fontFamily,
      size: Number.parseFloat(style.fontSize),
      sidebarSize: Number.parseFloat(getComputedStyle(sidebar).fontSize),
      sidebarFits: sidebar.scrollWidth <= sidebar.clientWidth + 1,
      hasHorizontalScroll: pre.scrollWidth > pre.clientWidth,
      colors,
    };
  });
  assert.equal(presentation.whitespace, "pre", "Long JSON lines keep their original line breaks");
  assert.match(presentation.font, /^["']?Geist Mono["']?(?:,|$)/, "Advanced JSON uses the bundled Geist Mono family");
  assert.ok(presentation.size < presentation.sidebarSize, "Advanced JSON is smaller than surrounding metadata");
  assert.ok(presentation.sidebarFits && presentation.hasHorizontalScroll, "Long lines overflow only the JSON block");
  assert.deepEqual(Object.keys(presentation.colors).sort(), ["boolean", "key", "null", "number", "punctuation", "string"]);
  assert.ok(new Set(Object.values(presentation.colors)).size >= 3, "JSON syntax tokens have distinct colors");

  await summary.focus();
  await summary.press("Tab");
  await printed.and(details.page().locator(":focus")).waitFor();
  await printed.press("ArrowRight");
  await details.page().waitForFunction(() => {
    const focused = document.activeElement;
    return focused?.matches(".viewer-advanced > pre") && focused.scrollLeft > 0;
  }, undefined, { timeout: 3000 });
  assert.equal(await printed.evaluate(pre => pre.closest("#viewer-details").scrollLeft), 0,
    "Keyboard scrolling moves the JSON without scrolling the sidebar");
}

async function verifySchemaPanel(details, title, raw, label = title) {
  const summary = details.locator("summary").filter({ hasText: new RegExp(`^${title}$`) });
  await summary.waitFor();
  const printed = details.getByRole("region", { name: label + " JSON", exact: true });
  assert.equal(await printed.isVisible(), false, title + " starts collapsed");
  await summary.click();
  await printed.locator('[data-json-token="key"]').first().waitFor();
  assert.equal(await printed.textContent(), raw, title + " renders the API's complete JSON text");
  assert.equal(await printed.locator("strong").count(), 0, title + " displays markup as text");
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
    const webp = await readFile(path.join(app, "fixtures", "still.webp"));
    const sidecar = makeIndexSidecar(originalName, red, [exifTool[0], other, exifTool[1]])
      .replace('"LargeInteger": ' + Number(integerLexeme), '"LargeInteger": ' + integerLexeme)
      .replace('"Exponent": ' + Number(exponentLexeme), '"Exponent": ' + exponentLexeme);
    const files = new Map([
      [redFixture, red],
      [redFixture + "_meta.json", sidecar],
      [noExifFixture, green],
      [noExifFixture + "_meta.json", makeIndexSidecar(noExifName, green, [other])],
      [missingFixture, image("#ffff00")],
      [malformedFixture, await readFile(path.join(app, "fixtures", "silent.mp4"))],
      [malformedFixture + "_meta.json", '{"Name":'],
      [unrelatedFixture, image("#0000ff")],
      [unrelatedFixture + "_meta.json", JSON.stringify({ Name: "Unrelated original.png", Metadata: exifTool })],
      [pairFixture, webp],
      [pairMetaFile, formalMakeIndexSidecar("Original pair.webp", webp, [other, ...formalExifTool])],
      ["05-schema-pair.meta.json", formalMakeIndexSidecar("Lower priority.webp", webp, [other])],
      [pairFixture + "_Nastia.json", JSON.stringify(nastiaSidecar(pairFixture), null, 2) + "\n"],
      ["05-schema-pair.Nastia.json", JSON.stringify(nastiaSidecar("alternate.webp"))],
      [pairAIFile, JSON.stringify(aiSidecar("pair"), null, 2) + "\n"],
      [pairFixture + "_AI.json", JSON.stringify(aiSidecar("alternate-pair"))],
      [nastiaFixture, webp],
      [nastiaBasenameFile, JSON.stringify(nastiaSidecar(nastiaFixture))],
      [invalidSchemaFixture, webp],
      [invalidSchemaFixture + "_Nastia.json", JSON.stringify({ BasicInfo: {}, DetailedInfo: {} })],
      [invalidSchemaFixture + "_AI.json", JSON.stringify({ ...aiSidecar("invalid"), timespans: [] })],
      [aiFixture, webp],
      ["08-ai-only.AI.json", "{"],
      [aiFullNameFile, JSON.stringify(aiSidecar("only-ai"))],
      [metaBasenameDotFixture, webp],
      [metaBasenameDotFixture + "_meta.json", "{"],
      [metaBasenameDotFile, formalMakeIndexSidecar("Original basename dot.webp", webp, formalExifTool)],
      [metaFullNameDotFixture, webp],
      [metaFullNameDotFixture + "_meta.json", formalMakeIndexSidecar("Directory candidate.webp", webp, [], { IsDirectory: true })],
      ["10-meta-full-dot.meta.json", formalMakeIndexSidecar("Invalid size candidate.webp", webp, [], { Size: -1 })],
      [metaFullNameDotFile, formalMakeIndexSidecar("Original full-name dot.webp", webp, formalExifTool)],
      [metaBasenameUnderscoreFixture, webp],
      [metaBasenameUnderscoreFile, formalMakeIndexSidecar("Original basename underscore.webp", webp, [other])],
      [metaDirectoryFixture, webp],
      [metaDirectoryFixture + "_meta.json", formalMakeIndexSidecar("Directory only.webp", webp, [], { IsDirectory: true })],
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
    const page = await browser.newPage({ viewport: wideViewport, colorScheme: "light" });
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

    await page.goto(address.href);
    for (const viewport of [wideViewport, narrowViewport]) {
      report.fixture = "Settings at " + viewport.width + "px";
      await verifySettingsPosition(page, viewport);
    }
    report.checks.push("Settings opens near its trigger, fits wide and narrow windows, and supports keyboard activation, dismissal, and focus return");
    await page.setViewportSize(wideViewport);
    await page.waitForFunction(() => document.documentElement.classList.contains("bb-light"));

    report.fixture = redFixture;
    await card(redFixture).click();
    assert.deepEqual(await pixel(viewer(redFixture).getByRole("img", { name: redFixture, exact: true })), [255, 0, 0, 255]);
    assert.equal(metadataRequests, 0, "Opening media without Details must not request a sidecar");
    const [valid] = await Promise.all([metadataResponse(), detailButton(redFixture, "Details").click()]);
    assert.equal(valid.status(), 200, redFixture);
    const { exifTool: raw, sidecars: legacySections } = await valid.json();
    assert.deepEqual(legacySections ?? [], [], "Legacy MakeIndex preserves Advanced without a schema-valid raw section");
    await verifyAdvancedJson(sidebar(redFixture), raw);
    await detailButton(redFixture, "Close viewer").click();
    await page.setViewportSize(narrowViewport);
    await page.emulateMedia({ colorScheme: "dark" });
    await page.waitForFunction(() => !document.documentElement.classList.contains("bb-light"));
    report.fixture = redFixture + " at " + narrowViewport.width + "px";
    await card(redFixture).click();
    const [narrow] = await Promise.all([metadataResponse(), detailButton(redFixture, "Details").click()]);
    assert.equal(narrow.status(), 200, redFixture);
    assert.equal((await narrow.json()).exifTool, raw, "Reopen returns the same exact ExifTool text");
    await verifyAdvancedJson(sidebar(redFixture), raw);
    report.checks.push("Details-only fetch and original filename. Advanced starts collapsed, participates in forward and backward dialog Tab wrapping, preserves exact ExifTool text, and highlights and scrolls without wrapping in wide light and narrow dark layouts");
    await page.setViewportSize(wideViewport);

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

    for (const [name, expectedFiles, expectedName, expectedExif] of [
      [pairFixture, { MakeIndex: pairMetaFile, Nastia: pairFixture + "_Nastia.json", AI: pairAIFile }, "Original pair.webp", formalExifTool],
      [nastiaFixture, { Nastia: nastiaBasenameFile }],
      [invalidSchemaFixture, {}],
      [aiFixture, { AI: aiFullNameFile }],
      [metaBasenameDotFixture, { MakeIndex: metaBasenameDotFile }, "Original basename dot.webp", formalExifTool],
      [metaFullNameDotFixture, { MakeIndex: metaFullNameDotFile }, "Original full-name dot.webp", formalExifTool],
      [metaBasenameUnderscoreFixture, { MakeIndex: metaBasenameUnderscoreFile }, "Original basename underscore.webp"],
      [metaDirectoryFixture, {}],
    ]) {
      const titles = Object.keys(expectedFiles);
      report.fixture = name;
      const [response] = await Promise.all([metadataResponse(), detailButton(previous, "Next").click()]);
      const details = sidebar(name);
      const summaries = details.locator("details > summary");
      assert.equal(response.status(), titles.length ? 200 : 204, name);
      await details.getByText("Path", { exact: true }).waitFor();
      const metadata = titles.length ? await response.json() : undefined;
      assert.equal(metadata?.originalFilename, expectedName, name + " projects the selected sidecar's original filename");
      if (expectedName) await details.getByText(expectedName, { exact: true }).waitFor();
      else await details.getByText("Original filename", { exact: true }).waitFor({ state: "hidden" });
      const entries = metadata?.sidecars ?? [];
      assert.deepEqual(entries.map(({ title }) => title).sort(), titles.toSorted(), name + " validated sidecar titles");
      for (const title of [...titles, ...(expectedExif ? ["Advanced"] : [])]) {
        await summaries.filter({ hasText: new RegExp(`^${title}$`) }).waitFor();
      }
      const sectionCount = titles.length + Number(Boolean(expectedExif));
      assert.equal(await summaries.count(), sectionCount, name + " shows only its own metadata sections");
      assert.equal(await details.locator("details[open]").count(), 0, name + " starts with every metadata section collapsed");
      if (expectedExif) {
        assert.deepEqual(JSON.parse(metadata.exifTool), expectedExif, name + " projects only ExifTool from the selected record");
        await verifySchemaPanel(details, "Advanced", metadata.exifTool, "ExifTool");
      } else {
        assert.equal(metadata?.exifTool, undefined, name + " has no ExifTool projection");
      }
      for (const [title, filename] of Object.entries(expectedFiles)) {
        const { json } = entries.find(entry => entry.title === title);
        assert.equal(json, files.get(filename), title + " preserves the first valid sidecar in schema order");
        await verifySchemaPanel(details, title, json);
      }
      assert.equal(await details.locator("details[open]").count(), sectionCount, name + " sections expand independently");
      previous = name;
    }
    report.checks.push("Nastia and AI keep their filename precedence and render literal JSON alongside schema-valid MakeIndex");
    report.checks.push("Formal MakeIndex recognizes all four filename variations, skips malformed, schema-invalid, and directory candidates, and projects the selected record into Original filename, Advanced ExifTool, and collapsed raw JSON. Legacy MakeIndex keeps its existing fields");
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
