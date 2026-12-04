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

async function expectCursor(locator, expected, label) {
  await locator.hover();
  const actual = await locator.evaluate(element => {
    const { left, top, width, height } = element.getBoundingClientRect();
    const hit = document.elementFromPoint(left + width / 2, top + height / 2);
    return hit && element.contains(hit) ? getComputedStyle(hit).cursor : null;
  });
  assert.ok(expected.includes(actual), label + " cursor was " + actual);
}

async function verifySettings(page, reducedMotion) {
  const trigger = page.getByRole("button", { name: "Settings", exact: true });
  const settings = page.getByRole("dialog", { name: "Settings", exact: true });
  await expectCursor(trigger, ["pointer"], "Settings trigger");
  assert.ok(await trigger.evaluate(button => {
    const row = button.closest(".toolbar-primary");
    const padding = Number.parseFloat(getComputedStyle(row).paddingInlineEnd);
    return Math.abs(row.getBoundingClientRect().right - button.getBoundingClientRect().right - padding) <= 2;
  }), "Settings sits at the far right of the main toolbar row");

  if (!reducedMotion) {
    await page.evaluate(() => {
      document.addEventListener("animationstart", event => {
        if (!(event.target instanceof HTMLDialogElement) || event.animationName !== "settings-enter") return;
        const animation = event.target.getAnimations().find(animation => animation.animationName === event.animationName);
        const keyframes = animation?.effect?.getKeyframes();
        if (!keyframes || keyframes.length < 2) return;
        const [first, last] = [keyframes[0], keyframes.at(-1)];
        const translateY = frame => frame.transform === "none" ? 0 : new DOMMatrixReadOnly(frame.transform).m42;
        event.target.dataset.entrance = JSON.stringify({
          fade: Number(first.opacity) < Number(last.opacity),
          rises: translateY(first) > translateY(last),
          duration: animation.effect.getTiming().duration,
        });
      }, { capture: true });
    });
  }

  await trigger.press("Enter");
  await settings.waitFor();
  const close = settings.getByRole("button", { name: "Close Settings", exact: true });
  await close.and(page.locator(":focus")).waitFor();
  if (reducedMotion) {
    assert.equal(await settings.evaluate(dialog => getComputedStyle(dialog).animationName), "none",
      "Reduced motion opens Settings without an entrance animation");
  } else {
    const entrance = settings.and(page.locator("[data-entrance]"));
    await entrance.waitFor();
    const motion = JSON.parse(await entrance.getAttribute("data-entrance"));
    assert.ok(motion.fade && motion.rises && motion.duration > 0 && motion.duration <= 300,
      "Settings entrance fades in and moves upward briefly");
    await settings.evaluate(dialog => Promise.allSettled(dialog.getAnimations().map(animation => animation.finished)));
  }

  const viewport = page.viewportSize();
  const panel = await settings.boundingBox();
  assert.ok(panel && panel.x > 0 && panel.y > 0 && panel.x + panel.width < viewport.width &&
    panel.y + panel.height < viewport.height, "Settings keeps a margin on every side");
  assert.ok(Math.abs(panel.x + panel.width / 2 - viewport.width / 2) <= 2 &&
    Math.abs(panel.y + panel.height / 2 - viewport.height / 2) <= 2 &&
    panel.width >= viewport.width * 0.82 && panel.height >= viewport.height * 0.82,
  "Settings is centered and fills most of the viewport");
  const quit = settings.getByRole("button", { name: "Quit", exact: true });
  const closeBox = await close.boundingBox();
  const quitBox = await quit.boundingBox();
  assert.ok(closeBox && closeBox.y >= panel.y && closeBox.y - panel.y <= 24 &&
    closeBox.x + closeBox.width <= panel.x + panel.width + 1 &&
    panel.x + panel.width - closeBox.x - closeBox.width <= 24,
    "The Close Settings button is at the top right");
  assert.equal(await close.locator("svg").count(), 1, "Close Settings displays the close icon");
  assert.equal((await close.textContent()).trim(), "", "Close Settings has no visible text");
  assert.ok(quitBox && quitBox.y + quitBox.height > panel.y + panel.height - 24 &&
    quitBox.y + quitBox.height <= panel.y + panel.height + 1, "Quit is at the bottom inside Settings");
  assert.ok(await quit.evaluate(button => {
    const color = document.createElement("span");
    color.style.color = "var(--bb-action-destructive)";
    button.append(color);
    const matches = getComputedStyle(button).backgroundColor === getComputedStyle(color).color;
    color.remove();
    return matches;
  }), "Quit uses the governed destructive color");
  await close.press("Shift+Tab");
  await quit.and(page.locator(":focus")).waitFor();
  await quit.press("Tab");
  await close.and(page.locator(":focus")).waitFor();

  const checkbox = settings.getByRole("checkbox", { name: "Stretch to fill", exact: true });
  const noticeSummary = settings.locator("summary").filter({ hasText: /^License notices$/ });
  await expectCursor(checkbox, ["pointer"], "Preference checkbox");
  await expectCursor(checkbox.locator("xpath=.."), ["pointer"], "Preference label");
  await expectCursor(noticeSummary, ["pointer"], "License notices disclosure");
  await expectCursor(close, ["pointer"], "Close Settings");
  await expectCursor(quit, ["pointer"], "Quit");
  await noticeSummary.click();
  const notice = settings.getByRole("region", { name: "License notice text", exact: true });
  await notice.filter({ hasText: "END OF TERMS AND CONDITIONS" }).waitFor();
  const save = settings.getByRole("link", { name: "Save notices", exact: true });
  await expectCursor(save, ["pointer"], "Save notices");
  const noticeResponse = await page.request.get(new URL("/licenses.txt", page.url()).href);
  assert.ok(noticeResponse.ok(), "The packaged host serves notices");
  assert.equal(await notice.textContent(), await noticeResponse.text(), "Compact notices retain all original text");
  const compact = await notice.evaluate(pre => {
    const style = getComputedStyle(pre);
    return { size: Number.parseFloat(style.fontSize), font: style.fontFamily, selectable: style.userSelect !== "none" };
  });
  assert.match(compact.font, /^["']?Geist Mono["']?(?:,|$)/, "Notices use the bundled Geist Mono family");
  assert.ok(compact.selectable, "License notices stay selectable");
  if (reducedMotion) {
    const [download] = await Promise.all([page.waitForEvent("download"), save.click()]);
    assert.equal(download.suggestedFilename(), "LocalMediaGallery-Licenses.txt");
    assert.equal(await readFile(await download.path(), "utf8"), await noticeResponse.text(),
      "Saving compact notices preserves the original bytes");
    await notice.focus();
    await notice.press("ArrowDown");
    await page.waitForFunction(() => document.activeElement?.matches(".license-notice-text") &&
      document.activeElement.scrollTop > 0, undefined, { timeout: 3000 });
    const body = settings.locator(".settings-body");
    assert.ok(await body.evaluate(element => element.scrollHeight > element.clientHeight),
      "Settings body has room to scroll at enlarged text");
    await body.evaluate(element => { element.scrollTop = element.scrollHeight; });
    assert.ok(Math.abs((await close.boundingBox()).y - closeBox.y) <= 1 &&
      Math.abs((await quit.boundingBox()).y - quitBox.y) <= 1, "Header and Quit remain fixed while the body scrolls");
    await page.keyboard.press("Escape");
  } else {
    await close.click();
  }
  await settings.waitFor({ state: "hidden" });
  await trigger.and(page.locator(":focus")).waitFor();
  return compact.size;
}

async function verifyAdvancedJson(details, raw, compactSize) {
  await details.getByText("Original filename", { exact: true }).waitFor();
  await details.getByText(originalName, { exact: true }).waitFor();
  const advanced = details.locator(".viewer-advanced");
  const summary = advanced.locator("summary").filter({ hasText: /^Advanced$/ });
  await summary.waitFor();
  await expectCursor(summary, ["pointer"], "Metadata disclosure");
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
      selectable: style.userSelect !== "none",
      sidebarSize: Number.parseFloat(getComputedStyle(sidebar).fontSize),
      sidebarFits: sidebar.scrollWidth <= sidebar.clientWidth + 1,
      hasHorizontalScroll: pre.scrollWidth > pre.clientWidth,
      colors,
    };
  });
  assert.equal(presentation.whitespace, "pre", "Long JSON lines keep their original line breaks");
  assert.match(presentation.font, /^["']?Geist Mono["']?(?:,|$)/, "Advanced JSON uses the bundled Geist Mono family");
  assert.ok(presentation.size < presentation.sidebarSize, "Advanced JSON is smaller than surrounding metadata");
  assert.equal(presentation.size, compactSize, "JSON and License notices use the same compact size");
  assert.ok(presentation.selectable, "JSON stays selectable");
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

async function verifySchemaPanel(details, title, raw, compactSize, label = title) {
  const summary = details.locator("summary").filter({ hasText: new RegExp(`^${title}$`) });
  await summary.waitFor();
  const printed = details.getByRole("region", { name: label + " JSON", exact: true });
  assert.equal(await printed.isVisible(), false, title + " starts collapsed");
  await summary.click();
  await printed.locator('[data-json-token="key"]').first().waitFor();
  assert.equal(await printed.evaluate(pre => Number.parseFloat(getComputedStyle(pre).fontSize)), compactSize,
    title + " uses the same compact size as License notices");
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
    const page = await browser.newPage({ viewport: wideViewport, colorScheme: "light", reducedMotion: "no-preference" });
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
    await page.waitForFunction(() => document.documentElement.classList.contains("bb-light"));
    await card(redFixture).waitFor();
    report.fixture = "Settings in a wide light window";
    const desktopCompactSize = await verifySettings(page, false);
    assert.equal(desktopCompactSize, 11, "License notices use a compact 11px size at the default text scale");
    await expectCursor(card("Open folder"), ["pointer"], "Open folder");
    await expectCursor(card("Toggle folders"), ["pointer"], "Nested toolbar icon");
    await expectCursor(page.getByRole("combobox", { name: "Media filter", exact: true }), ["pointer"], "Media filter");
    await expectCursor(page.getByRole("searchbox", { name: "Search", exact: true }), ["auto", "text"], "Search input");
    await card("Open folder").click();
    const folderDialog = page.getByRole("dialog", { name: "Open folder", exact: true });
    await expectCursor(folderDialog.getByRole("button", { name: "Browse…", exact: true }), ["pointer"], "Browse folder");
    await expectCursor(folderDialog.getByRole("textbox", { name: "Folder path", exact: true }), ["auto", "text"], "Folder path");
    await page.keyboard.press("Escape");
    await folderDialog.waitFor({ state: "hidden" });
    await expectCursor(card(redFixture), ["pointer"], "Gallery item hit target");

    report.fixture = redFixture;
    await card(redFixture).click();
    assert.deepEqual(await pixel(viewer(redFixture).getByRole("img", { name: redFixture, exact: true })), [255, 0, 0, 255]);
    assert.equal(metadataRequests, 0, "Opening media without Details must not request a sidecar");
    const [valid] = await Promise.all([metadataResponse(), detailButton(redFixture, "Details").click()]);
    assert.equal(valid.status(), 200, redFixture);
    const { exifTool: raw, sidecars: legacySections } = await valid.json();
    assert.deepEqual(legacySections ?? [], [], "Legacy MakeIndex preserves Advanced without a schema-valid raw section");
    await expectCursor(detailButton(redFixture, "Previous"), ["not-allowed", "default"], "Disabled Previous");
    await expectCursor(detailButton(redFixture, "Close viewer"), ["pointer"], "Viewer close button");
    await verifyAdvancedJson(sidebar(redFixture), raw, desktopCompactSize);
    await detailButton(redFixture, "Close viewer").click();
    await page.setViewportSize(narrowViewport);
    await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
    await page.waitForFunction(() => !document.documentElement.classList.contains("bb-light"));
    await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
    report.fixture = "Settings in a narrow dark window at 200% text size";
    const enlargedCompactSize = await verifySettings(page, true);
    assert.equal(enlargedCompactSize, desktopCompactSize * 2, "Compact text respects 200% text sizing");
    report.checks.push("Settings stays centered and near full-window, with a right-aligned trigger, top-right X, bottom red Quit, bounded body scrolling, fade-up and reduced motion, and working keyboard focus/dismissal");
    report.checks.push("Active and disabled cursor affordances, nested icon and label hit targets, folder, filter, gallery, viewer and Settings controls, and editable text cursors");
    const folderSidebar = page.getByRole("navigation", { name: "Folders", exact: true });
    if (await folderSidebar.isVisible()) await card("Toggle folders").click();
    await folderSidebar.waitFor({ state: "hidden" });
    report.fixture = redFixture + " at " + narrowViewport.width + "px and 200% text size";
    await card(redFixture).click();
    const [narrow] = await Promise.all([metadataResponse(), detailButton(redFixture, "Details").click()]);
    assert.equal(narrow.status(), 200, redFixture);
    assert.equal((await narrow.json()).exifTool, raw, "Reopen returns the same exact ExifTool text");
    await verifyAdvancedJson(sidebar(redFixture), raw, enlargedCompactSize);
    report.checks.push("License notices and sidecar JSON use the same compact font in light and dark layouts, preserve selectable and downloadable source, stay keyboard-scrollable, and support 200% text size");
    report.checks.push("Details-only fetch, original filename, collapsed Advanced by default, forward and backward dialog Tab wrapping, preserved ExifTool text and highlighting with no soft wrapping");
    await page.evaluate(() => { document.documentElement.style.removeProperty("font-size"); });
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
      [pairFixture, { Meta: pairMetaFile, Nastia: pairFixture + "_Nastia.json", AI: pairAIFile }, "Original pair.webp", formalExifTool],
      [nastiaFixture, { Nastia: nastiaBasenameFile }],
      [invalidSchemaFixture, {}],
      [aiFixture, { AI: aiFullNameFile }],
      [metaBasenameDotFixture, { Meta: metaBasenameDotFile }, "Original basename dot.webp", formalExifTool],
      [metaFullNameDotFixture, { Meta: metaFullNameDotFile }, "Original full-name dot.webp", formalExifTool],
      [metaBasenameUnderscoreFixture, { Meta: metaBasenameUnderscoreFile }, "Original basename underscore.webp"],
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
        await verifySchemaPanel(details, "Advanced", metadata.exifTool, desktopCompactSize, "ExifTool");
      } else {
        assert.equal(metadata?.exifTool, undefined, name + " has no ExifTool projection");
      }
      for (const [title, filename] of Object.entries(expectedFiles)) {
        const { json } = entries.find(entry => entry.title === title);
        assert.equal(json, files.get(filename), title + " preserves the first valid sidecar in schema order");
        await verifySchemaPanel(details, title, json, desktopCompactSize);
      }
      assert.equal(await details.locator("details[open]").count(), sectionCount, name + " sections expand independently");
      previous = name;
    }
    report.checks.push("Nastia and AI keep their filename precedence and render literal JSON alongside schema-valid MakeIndex");
    report.checks.push("Formal MakeIndex recognizes all four filename variations, skips malformed, schema-invalid, and directory candidates, and projects the selected record into Original filename, Advanced ExifTool, and collapsed raw JSON. Legacy MakeIndex keeps its existing fields");
    await detailButton(previous, "Close viewer").click();
    await card("Settings").click();
    await page.getByRole("dialog", { name: "Settings", exact: true })
      .getByRole("button", { name: "Quit", exact: true }).click();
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
