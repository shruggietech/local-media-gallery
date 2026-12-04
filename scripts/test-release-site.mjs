// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {serve} from './static-server.mjs';
import {snapshotTopics,topicRoute} from '../apps/site/src/lib/navigation.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
function versionControls(scope) {
  return {
    picker: scope.getByRole('combobox', { name: 'Documentation version', exact: true }),
    open: scope.getByRole('button', { name: 'Open version', exact: true }),
  };
}

export async function openDocumentationSearch(page, version) {
  const trigger = page.getByRole('button', { name: 'Search', exact: true });
  await trigger.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Search documentation', exact: true });
  await dialog.waitFor();
  return {
    trigger,
    dialog,
    input: dialog.getByRole('searchbox', { name: 'Search ' + version, exact: true }),
  };
}

async function waitForVersionDocument(page, previousTimeOrigin, expectedPath) {
  // A History API event can arrive before the full replacement document loads.
  await page.waitForFunction(({ previousTimeOrigin, expectedPath }) =>
    performance.timeOrigin !== previousTimeOrigin && location.pathname === expectedPath &&
    document.readyState === 'complete', { previousTimeOrigin, expectedPath });
}

export async function selectDocumentationVersion(page, version, expectedPath) {
  const { picker, open } = versionControls(page);
  if (await picker.inputValue() === version) {
    assert.ok(await open.isDisabled(), 'The current version cannot be opened again');
    assert.equal(new URL(page.url()).pathname, expectedPath);
    return;
  }
  const previousTimeOrigin = await page.evaluate(() => performance.timeOrigin);
  await picker.selectOption(version);
  await open.click();
  await waitForVersionDocument(page, previousTimeOrigin, expectedPath);
}
async function assertFirstScreen(locator, page, label) {
  const box = await locator.boundingBox();
  const view = page.viewportSize();
  assert.ok(box && box.x >= 0 && box.y >= 0 && box.x + box.width <= view.width &&
    box.y + box.height <= view.height, label + ' is in the first viewport');
}

async function verifyLanding(page, origin, manifest, record) {
  const actions = page.locator('.landing-actions');
  const documentation = actions.getByRole('link', { name: 'Read the documentation', exact: true });
  const download = actions.getByRole('link', { name: 'Download latest release', exact: true });
  const primary = actions.locator('.primary-link');
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }, { width: 320, height: 720 }]) {
    await page.setViewportSize(viewport);
    await page.goto(origin + '/');
    for (const theme of ['light', 'dark']) {
      await page.getByLabel('Reading theme').selectOption(theme);
      await page.waitForFunction(
        token => document.documentElement.classList.contains(token),
        theme === 'light' ? 'bb-light' : 'dark',
      );
      await page.evaluate(() => document.fonts.ready);
      assert.equal(await actions.locator('a').first().and(record ? download : documentation).count(), 1,
        'The intended primary action comes first');
      assert.equal(await primary.count(), 1, 'The hero has one primary link');
      assert.equal(await primary.getAttribute('href'), record ? '#availability' : '/docs/');
      assert.equal(await documentation.getAttribute('href'), '/docs/');
      await assertFirstScreen(primary, page, viewport.width + 'px ' + theme + ' primary action');
      await assertFirstScreen(documentation, page, viewport.width + 'px ' + theme + ' documentation action');
    }
  }
  assert.match(await page.getByRole('heading', { level: 1 }).innerText(), /local\s+photos\s+and\s+videos/i);
  const links = [
    ['Open a folder', 'gallery-lifecycle', '#open-a-folder'],
    ['Find media', 'browsing-and-playback', '#find-media'],
    ['Open an item', 'browsing-and-playback', '#open-an-item'],
  ];
  const destinations = [];
  for (const [label, topic, fragment] of links) {
    const link = page.locator('.workflow').getByRole('link', { name: label, exact: true });
    const destination = new URL(await link.getAttribute('href'), origin);
    assert.equal(destination.origin, origin);
    assert.equal(destination.pathname, topicRoute(manifest.latest, topic));
    if (record) assert.equal(destination.hash, fragment);
    destinations.push(destination);
  }
  if (record) {
    assert.equal(await download.count(), 1);
    assert.ok(await page.getByRole('link', { name: 'Windows x64 ZIP', exact: true }).isVisible());
    assert.ok(await page.getByRole('link', { name: 'Linux x64 tar.gz', exact: true }).isVisible());
    assert.equal(await page.getByRole('link', { name: 'Release notes', exact: true }).getAttribute('href'),
      record.publication.htmlUrl);
    assert.equal(await page.getByRole('link', { name: 'SHA-256 checksum file', exact: true }).getAttribute('href'),
      record.artifacts.find(asset => asset.role === 'checksums')?.url);
  } else {
    assert.equal(await download.count(), 0);
    assert.match(await page.locator('.availability-note').textContent(), /no packages have been published/i);
  }
  for (const destination of destinations) {
    await page.goto(destination.href);
    if (destination.hash) assert.equal(await page.locator(destination.hash).count(), 1, 'Task heading exists');
  }
}

async function verifyCompactNavigation(page, origin, manifest, record) {
  const installation = topicRoute(manifest.latest, 'installation-and-distribution');
  const index = topicRoute(manifest.latest, 'index');
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    for (const route of ['/', index, installation]) {
      await page.goto(origin + route);
      for (const textSize of ['100%', '200%']) {
        if (textSize === '200%') await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
        assert.ok(await page.evaluate(() =>
          document.documentElement.scrollWidth <= innerWidth &&
          document.querySelector('.bb-app-frame__scroll').scrollWidth <= innerWidth + 1,
        ), 'Page reflows at ' + width + 'px and ' + textSize + ' text on ' + route);
      }
    }

    await page.goto(origin + '/');
    await page.keyboard.press('Tab');
    assert.equal(await page.locator(':focus').textContent(), 'Skip to content');
    await page.keyboard.press('Enter');
    assert.equal(await page.locator(':focus').getAttribute('id'), 'bb-main');
    const header = page.locator('.site-header');
    const order = [
      header.getByRole('link', { name: 'Local Media Gallery home', exact: true }),
      header.getByRole('combobox', { name: 'Reading theme', exact: true }),
      ...['Documentation', 'Changelog', 'Support'].map(name => header.getByRole('link', { name, exact: true })),
    ];
    const [, themeBox, docsBox] = await Promise.all(order.map(link => link.boundingBox()));
    assert.ok(themeBox && docsBox && themeBox.y < docsBox.y, 'Theme appears before the compact navigation row');
    await order[0].focus();
    for (const control of order.slice(1)) {
      await page.keyboard.press('Tab');
      assert.ok(await control.evaluate(element => document.activeElement === element), 'Forward tab order matches the header');
      assert.notEqual(await control.evaluate(element => getComputedStyle(element).outlineStyle), 'none');
    }
    for (const control of order.slice(0, -1).reverse()) {
      await page.keyboard.press('Shift+Tab');
      assert.ok(await control.evaluate(element => document.activeElement === element), 'Reverse tab order matches the header');
    }
  }

  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto(origin + installation);
  const opener = page.getByRole('button', { name: 'Open Sidebar', exact: true });
  await opener.click();
  const drawer = page.getByRole('dialog', { name: 'Documentation navigation', exact: true });
  await drawer.waitFor();
  await versionControls(drawer).picker.focus();
  await page.keyboard.press('Escape');
  await drawer.waitFor({ state: 'hidden' });
  await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Open Sidebar');

  if (record) {
    const group = page.getByRole('group', { name: 'Scrollable table', exact: true }).filter({
      has: page.getByRole('columnheader', { name: 'Archive', exact: true }),
    });
    await group.scrollIntoViewIfNeeded();
    assert.ok(await group.locator('table').isVisible(), 'Native table remains present');
    assert.ok(await page.getByText('Scroll horizontally if needed.', { exact: true }).first().isVisible());
    await group.focus();
    await page.keyboard.press('ArrowRight');
    await page.waitForFunction(() => document.activeElement?.classList.contains('table-scroll') &&
      document.activeElement.scrollLeft > 0);
  }
}

async function openVersionWithKeyboard(page, current, key, version, destination, compact = false) {
  const drawer = page.getByRole('dialog', { name: 'Documentation navigation', exact: true });
  const menu = page.getByRole('button', { name: 'Open Sidebar', exact: true });
  const scope = compact ? drawer : page;
  const { picker, open } = versionControls(scope);
  const search = await openDocumentationSearch(page, current);
  const glossary = search.dialog.getByRole('link', { name: 'Glossary (' + current + ')', exact: true });
  await search.input.fill('glossary');
  await glossary.waitFor();
  await closeDocumentationSearch(page, search);
  if (compact) {
    await menu.press('Enter');
    await drawer.waitFor();
  }
  const before = await page.evaluate(() => ({ href: location.href, timeOrigin: performance.timeOrigin }));
  assert.equal(await picker.inputValue(), current);
  assert.ok(await open.isDisabled(), 'Open version is disabled before a version is selected');
  await picker.focus();
  await page.keyboard.press(key);
  assert.equal(await picker.inputValue(), version);
  assert.ok(await open.isEnabled(), 'A pending version can be opened');
  await page.keyboard.press('Tab');
  assert.ok(await open.evaluate(element => element === document.activeElement),
    'Tab moves from the picker to Open version');
  assert.deepEqual(await page.evaluate(() => ({ href: location.href, timeOrigin: performance.timeOrigin })), before,
    'Changing the version leaves the current document and URL in place');
  if (compact) {
    await page.keyboard.press('Escape');
    await drawer.waitFor({ state: 'hidden' });
  }
  const reopened = await openDocumentationSearch(page, current);
  assert.equal(await reopened.input.inputValue(), 'glossary', 'The current version search keeps its query');
  await glossary.waitFor({ state: 'visible' });
  await closeDocumentationSearch(page, reopened);
  if (compact) {
    await menu.press('Enter');
    await drawer.waitFor();
  }
  assert.equal(await picker.inputValue(), version, 'The pending version is still selected');
  await open.press('Enter');
  await waitForVersionDocument(page, before.timeOrigin, destination);
}

async function verifyDeliberateVersionNavigation(page, origin, manifest) {
  const topic = 'installation-and-distribution';
  const latestIndex = manifest.snapshots.findIndex(snapshot => snapshot.version === manifest.latest);
  const historical = manifest.snapshots[latestIndex > 1 ? latestIndex - 1 : latestIndex + 1];
  const sameTopic = topicRoute(historical.version, topic);
  const currentTopic = topicRoute(manifest.latest, topic);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(origin + currentTopic);
  await openVersionWithKeyboard(page, manifest.latest, latestIndex > 1 ? 'ArrowUp' : 'ArrowDown', historical.version, sameTopic);
  assert.equal(await versionControls(page).picker.inputValue(), historical.version);
  const currentGuide = page.getByRole('link', { name: 'Read the current release guide', exact: true });
  assert.equal(await currentGuide.getAttribute('href'), currentTopic, 'Archive return stays on the same topic');
  await currentGuide.click();
  await page.waitForURL(origin + currentTopic);

  const source = manifest.snapshots[0];
  const target = manifest.snapshots.at(-1);
  const missingTopic = snapshotTopics(source).find(slug => !snapshotTopics(target).includes(slug));
  assert.ok(missingTopic, 'The retained versions provide a missing topic case');
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto(origin + topicRoute(source.version, missingTopic));
  await openVersionWithKeyboard(page, source.version, 'End', target.version, topicRoute(target.version, 'index'), true);
  assert.equal(new URL(page.url()).searchParams.get('missing'), missingTopic);
  const notice = page.getByRole('status').filter({ hasText: missingTopic });
  await notice.waitFor();
  assert.ok((await notice.innerText()).includes(target.version), 'The fallback identifies the selected version');
}

async function verifyFirstRunDocumentation(page, origin, manifest, record) {
  const index = topicRoute(manifest.latest, 'index');
  const installation = topicRoute(manifest.latest, 'installation-and-distribution');
  const platforms = [
    { slug: 'windows', heading: 'Windows', archive: 'Windows x64 ZIP' },
    { slug: 'linux', heading: 'Linux', archive: 'Linux x64 tar.gz' },
  ];
  for (const [viewport, launch] of [
    [{ width: 1440, height: 900 }, platforms[0]],
    [{ width: 390, height: 844 }, platforms[1]],
  ]) {
    await page.setViewportSize(viewport);
    if (launch.slug === 'windows') {
      await page.goto(origin + '/');
      await page.locator('.landing-actions').getByRole('link', { name: 'Read the documentation', exact: true }).click();
      await page.waitForURL(origin + '/docs/');
    } else {
      await page.goto(origin + index);
    }
    const start = page.getByRole('region', { name: 'Start here', exact: true });
    assert.ok(await start.isVisible(), 'First-run guidance is visible at the documentation entry');
    for (const [name, topic] of [['Everyday use', 'gallery-lifecycle'], ['Technical reference', 'architecture']]) {
      const region = page.getByRole('region', { name, exact: true });
      assert.ok(await region.locator(`a[href="${topicRoute(manifest.latest, topic)}"]`).isVisible(),
        'The documentation entry shows ' + name + ' links');
    }
    if (record) {
      for (const { slug, heading, archive } of platforms) {
        const asset = record.artifacts.find(row => row.role === 'package' && row.platform === slug &&
          row.architecture === 'x86_64');
        assert.ok(asset, 'The canonical release has a package for ' + heading);
        assert.equal(await start.getByRole('link', { name: archive, exact: true }).getAttribute('href'), asset.url);
        assert.equal(await start.getByRole('link', { name: 'Extract and launch on ' + heading, exact: true })
          .getAttribute('href'), installation + '#' + slug);
      }
      for (const text of ['LocalMediaGallery.exe', './LocalMediaGallery', 'Open folder']) {
        assert.ok(await start.getByText(text, { exact: true }).isVisible(), 'First-run guidance includes ' + text);
      }
      await start.getByRole('link', { name: 'Extract and launch on ' + launch.heading, exact: true }).click();
      await page.waitForURL(origin + installation + '#' + launch.slug);
      assert.ok(await page.getByRole('heading', { name: launch.heading, exact: true }).isVisible());
      const entry = await page.locator('.source-content').innerText();
      if (manifest.latest === 'v0.4.6') assert.match(entry, /Find the archive for your system on the/);
      assert.doesNotMatch(entry, /once this version is published/i);
    } else {
      assert.match(await start.innerText(), /no release archives are available for this build/i);
      assert.equal(await start.locator('a[href*="/releases/download/"]').count(), 0);
      const guide = start.locator(`a[href="${installation}"], a[href^="${installation}#"]`).first();
      const destination = new URL(await guide.getAttribute('href'), origin);
      await guide.click();
      await page.waitForURL(destination.href);
    }

    const desktop = viewport.width === 1440;
    const sidebar = desktop ? page.locator('#nd-sidebar') :
      page.getByRole('dialog', { name: 'Documentation navigation', exact: true });
    if (!desktop) await page.getByRole('button', { name: 'Open Sidebar', exact: true }).click();
    await sidebar.waitFor();
    for (const group of ['Start here', 'Everyday use', 'Technical reference']) {
      await sidebar.getByText(group, { exact: true }).waitFor({ state: 'visible' });
    }
    const activeTopic = sidebar.locator('a.docs-topic-link[aria-current="page"]');
    assert.equal(await activeTopic.getAttribute('href'), installation, 'The chapter link marks the displayed page');
    if (!desktop) {
      await page.keyboard.press('Escape');
      await sidebar.waitFor({ state: 'hidden' });
    }
    const docsBar = desktop ? sidebar : page.locator('#nd-subnav');
    const docsLink = docsBar.getByRole('link', { name: 'Documentation', exact: true });
    assert.equal(await docsLink.getAttribute('href'), index, 'The inner documentation link targets the active index');
    await docsLink.click();
    await page.waitForURL(origin + index);
  }
}

async function closeDocumentationSearch(page, search) {
  await page.keyboard.press('Escape');
  await search.dialog.waitFor({ state: 'hidden' });
  await search.trigger.and(page.locator(':focus')).waitFor();
}

async function verifyDocumentationSearch(page, origin, manifest) {
  const version = manifest.latest;
  const indexPath = origin + '/search/' + version + '.json';
  const topic = slug => topicRoute(version, slug);
  for (const viewport of [{ width: 1440, height: 900 }, { width: 320, height: 720 }]) {
    await page.setViewportSize(viewport);
    let releaseIndex;
    const indexMayRespond = new Promise(resolve => { releaseIndex = resolve; });
    const delayIndex = async route => {
      await indexMayRespond;
      await route.continue();
    };
    await page.route(indexPath, delayIndex);
    try {
      await page.goto(origin + topic('index'));
      const drawer = page.getByRole('dialog', { name: 'Documentation navigation', exact: true });
      await drawer.waitFor({ state: 'hidden' });
      const trigger = page.getByRole('button', { name: 'Search', exact: true });
      await trigger.waitFor();
      await assertFirstScreen(trigger, page, 'Search at ' + viewport.width + 'px');

      const search = await openDocumentationSearch(page, version);
      const { dialog, input } = search;
      const status = dialog.getByRole('status');
      const results = dialog.getByRole('list', { name: 'Search results', exact: true });
      const links = results.getByRole('link');
      await dialog.getByText('Search ' + version, { exact: true }).waitFor();
      await input.and(page.locator(':focus')).waitFor();
      await input.fill('sidecar');
      await status.filter({ hasText: 'Loading search index' }).waitFor();
      assert.equal(await links.count(), 0, 'No result is shown while the index is loading');
      releaseIndex();
      await status.filter({ hasText: /\d+ results? in / }).waitFor();
      const metadata = topic('metadata-and-sidecars');
      assert.equal(await links.first().getAttribute('href'), metadata,
        'The sidecar title outranks incidental body mentions');
      const context = await results.locator('li').first().locator('.docs-search-context').textContent();
      assert.match(context, /sidecars?/i);
      assert.ok(context.length <= 160, 'Search result context is a short excerpt');

      for (const [query, slugs] of [
        ['download', ['installation-and-distribution']],
        ['schema', ['schema', 'release-record-schema']],
        ['platform matrix', ['platform-matrix']],
      ]) {
        await input.fill(query);
        for (const slug of slugs) {
          await links.and(results.locator('a[href="' + topic(slug) + '"]')).waitFor();
        }
        const versions = await links.evaluateAll(matches =>
          matches.map(match => new URL(match.href).pathname.split('/')[2]));
        assert.ok(versions.every(match => match === version), 'Every search result stays in the displayed version');
      }

      await input.fill('zzznomatchingdocumentation');
      await status.filter({ hasText: 'No matches in ' + version }).waitFor();
      assert.equal(await links.count(), 0);
      await input.clear();
      await status.filter({ hasText: 'Enter a search term.' }).waitFor();
      assert.equal(await links.count(), 0);
      await closeDocumentationSearch(page, search);

      const reopened = await openDocumentationSearch(page, version);
      await reopened.input.fill('sidecar');
      await links.first().waitFor();
      await page.keyboard.press('Tab');
      assert.ok(await links.first().evaluate(element => element === document.activeElement),
        'Tab moves from the search field to the top result');
      await page.keyboard.press('Enter');
      await page.waitForURL(origin + metadata);
    } finally {
      releaseIndex();
      await page.unroute(indexPath, delayIndex);
    }

    const failIndex = route => route.fulfill({ status: 503 });
    await page.route(indexPath, failIndex);
    try {
      await page.goto(origin + topic('index'));
      const search = await openDocumentationSearch(page, version);
      await search.input.fill('schema');
      await search.dialog.getByRole('status').filter({ hasText: 'Search is unavailable.' }).waitFor();
      assert.equal(await search.dialog.getByRole('list', { name: 'Search results', exact: true }).count(), 0);
      await closeDocumentationSearch(page, search);
    } finally {
      await page.unroute(indexPath, failIndex);
    }
  }
}

async function verifyChangelogNavigation(page, origin, record) {
  await page.goto(origin + '/changelog/');
  const releaseHeadings = await page.locator('.source-content h2[id]').evaluateAll(headings =>
    headings.flatMap(heading => {
      const version = heading.textContent.trim().match(/^\[?v?(\d+\.\d+\.\d+)\]?(?:\s|$)/u)?.[1];
      return version ? [{ version, id: heading.id }] : [];
    }));
  const latest = releaseHeadings.find(heading => heading.version === record?.version) ?? releaseHeadings[0];
  const older = releaseHeadings.find(heading => heading.version !== latest?.version);
  assert.ok(latest && older, 'The changelog has current and older release sections');

  const history = page.getByRole('navigation', { name: 'Release history', exact: true });
  const jump = history.getByRole('link', { name: /^Jump to latest release/ });
  const latestHash = '#' + latest.id;
  assert.equal(await jump.getAttribute('href'), latestHash, 'The jump uses an existing released heading');
  await jump.press('Enter');
  await page.waitForURL(url => url.hash === latestHash);
  await page.locator(`[id="${latest.id}"]:focus`).waitFor();

  const outline = history.locator('details');
  await outline.locator('summary').filter({ hasText: 'Browse versions' }).press('Enter');
  const versionLinks = outline.getByRole('link');
  for (const heading of releaseHeadings) {
    const link = versionLinks.and(outline.locator('a[href="#' + heading.id + '"]'));
    assert.ok((await link.innerText()).includes(heading.version), 'The outline names each version');
  }
  const olderHash = '#' + older.id;
  await versionLinks.and(outline.locator('a[href="' + olderHash + '"]')).press('Enter');
  await page.waitForURL(url => url.hash === olderHash);
  await page.locator(`[id="${older.id}"]:focus`).waitFor();
}

const schemaFragment = pointer => '#schema-' + Buffer.from(pointer).toString('hex');

export async function followSchemaReference(page) {
  const reference = page.locator('.source-content a[href^="#schema-"]').first();
  const closedAncestors = await reference.evaluate(link => {
    const ids = [];
    for (let parent = link.parentElement; parent; parent = parent.parentElement) {
      if (parent instanceof HTMLDetailsElement && !parent.open) ids.unshift(parent.id);
    }
    return ids;
  });
  for (const id of closedAncestors) await page.locator('#' + id + ' > summary').press('Enter');
  const href = await reference.getAttribute('href');
  await reference.press('Enter');
  await page.waitForURL(url => url.hash === href);
  return page.locator(href);
}

async function verifySchemaNavigation(page, origin, version) {
  const schemas = [
    { topic: 'schema', file: 'local-media-gallery.schema.json', pointer: '/properties/version/const' },
    { topic: 'release-record-schema', file: 'release-record.schema.json', pointer: '/properties/artifacts/type' },
  ];
  for (const { topic, file, pointer } of schemas) {
    const route = topicRoute(version, topic);
    await page.goto(origin + route);
    const rootGroup = page.locator('details[data-schema-disclosures]');
    await rootGroup.and(page.locator('[open]')).waitFor();
    const nestedGroups = rootGroup.locator('details');
    assert.ok(await nestedGroups.count() > 0, 'The schema has nested disclosures');
    assert.equal(await nestedGroups.and(page.locator('[open]')).count(), 0,
      'Only the root is expanded on initial entry');

    const properties = rootGroup.locator('details' + schemaFragment('/properties'));
    const propertiesSummary = properties.locator(':scope > summary');
    assert.match(await propertiesSummary.innerText(), /properties/u, 'Name the properties group');
    await propertiesSummary.press('Enter');
    await properties.and(page.locator('[open]')).waitFor();
    const versionSummary = properties.locator(schemaFragment('/properties/version') + ' > summary');
    assert.match(await versionSummary.innerText(), /^version\b/u, 'Name the nested version group');
    await propertiesSummary.press('Enter');
    await properties.and(page.locator(':not([open])')).waitFor();

    const rawPath = '/raw/' + version + '/' + file;
    const rawLink = page.getByRole('link', { name: /^Read raw source/ });
    assert.equal(await rawLink.getAttribute('href'), rawPath);
    const [rawResponse] = await Promise.all([
      page.waitForResponse(origin + rawPath),
      rawLink.press('Enter'),
    ]);
    await page.waitForURL(origin + rawPath);
    assert.ok(rawResponse.ok());
    assert.equal((await rawResponse.json())['x-release-version'], version.slice(1));

    const deepHash = schemaFragment(pointer);
    await page.goto(origin + route + deepHash);
    const target = page.locator(deepHash);
    await target.and(page.locator(':focus')).waitFor();
    assert.ok(await target.isVisible(), 'Opening a deep link reveals the scalar and its ancestors');

    if (topic === 'schema') {
      const definition = await followSchemaReference(page);
      await definition.and(page.locator('details[open]')).waitFor();
      await definition.locator(':scope > summary').and(page.locator(':focus')).waitFor();
    }
  }
}

async function verifyLongReferenceNavigation(page, origin, manifest, record) {
  for (const viewport of [{ width: 1440, height: 900 }, { width: 320, height: 720 }]) {
    await page.setViewportSize(viewport);
    await verifyChangelogNavigation(page, origin, record);
    await verifySchemaNavigation(page, origin, manifest.latest);
  }
}

async function verifyLandingWithoutJavaScript(browser, origin, record) {
  const page = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  try {
    await page.goto(origin + '/');
    if (record) {
      await page.getByRole('link', { name: 'Download latest release', exact: true }).press('Enter');
      await page.waitForURL(url => url.hash === '#availability');
      for (const asset of record.artifacts.filter(row => row.role === 'package')) {
        assert.ok(await page.locator('a').filter({ visible: true }).evaluateAll(
          (links, url) => links.some(link => link.href === url), asset.url,
        ), 'The direct package link works without JavaScript');
      }
    } else {
      assert.equal(await page.locator('a[href*="/releases/download/"]').count(), 0);
      await page.locator('.landing-actions').getByRole('link', { name: 'Read the documentation', exact: true }).click();
      await page.waitForURL(url => url.pathname === '/docs/');
      assert.ok(await page.locator('h1').isVisible(), 'The no-release documentation link works without JavaScript');
    }
  } finally {
    await page.close();
  }
}

export async function testReleaseSite({
  outputRoot, manifest, record = null, includeVersionMatrix = true, includeSiteUX = false,
}) {
  process.env.PLAYWRIGHT_BROWSERS_PATH ??= path.join(root, '.local/browsers');
  const { chromium } = await import('playwright');
  const server = await serve(outputRoot);
  const browser = await chromium.launch({
    headless: true, channel: 'chromium', executablePath: process.env.GALLERY_SITE_BROWSER,
  });
  const errors = [];
  const checks = [];
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });
    page.on('pageerror', error => errors.push(error.message));
    if (includeVersionMatrix) {
      for (const snapshot of manifest.snapshots) {
        await page.goto(server.url + topicRoute(snapshot.version, 'index'));
        assert.ok(await page.locator('h1').isVisible());
        const response = await page.request.get(server.url + '/search/' + snapshot.version + '.json');
        assert.ok(response.ok());
        const entries = await response.json();
        assert.ok(entries.length && entries.every(entry => entry.version === snapshot.version));
        const search = await openDocumentationSearch(page, snapshot.version);
        await search.input.fill('glossary');
        await search.dialog.getByRole('link', { name: 'Glossary (' + snapshot.version + ')', exact: true }).waitFor();
        await closeDocumentationSearch(page, search);

        const representative = (snapshot.additionalSchemas ?? [])[0]?.topic ??
          (snapshot.schema ? 'schema' : snapshot.topics[0]);
        for (const other of manifest.snapshots) {
          await page.goto(server.url + topicRoute(snapshot.version, representative));
          const present = snapshotTopics(other).includes(representative);
          await selectDocumentationVersion(page, other.version, topicRoute(other.version, present ? representative : 'index'));
          if (!present) await page.getByRole('status').filter({ hasText: representative }).waitFor();
        }
      }
      checks.push('rendered versions', 'version-scoped browser search', 'schema topic preservation', 'explicit missing topic');
    }
    await page.goto(server.url + '/docs/latest/');
    assert.ok((await page.locator('body').innerText()).includes(manifest.latest));
    await page.goto(server.url + '/');
    const links = await page.locator('a[href*="/releases/download/"]').evaluateAll(nodes => nodes.map(node => node.href));
    const expected = record?.artifacts.filter(asset =>
      asset.role === 'package' || (record.formatVersion === 2 && asset.role === 'checksums'),
    ) ?? [];
    assert.deepEqual(links.sort(), expected.map(asset => asset.url).sort(), 'Latest downloads match canonical release assets');
    checks.push('latest alias', 'actual download identity');
    if (includeSiteUX) {
      await verifyLanding(page, server.url, manifest, record);
      await verifyCompactNavigation(page, server.url, manifest, record);
      await verifyDeliberateVersionNavigation(page, server.url, manifest);
      await verifyFirstRunDocumentation(page, server.url, manifest, record);
      await verifyDocumentationSearch(page, server.url, manifest);
      await verifyLongReferenceNavigation(page, server.url, manifest, record);
      await verifyLandingWithoutJavaScript(browser, server.url, record);
      checks.push('responsive hero and task links in both themes', 'mobile reflow, skip link, tab order and drawer focus return',
        'deliberate desktop and mobile version switching, same-topic return and explicit fallback',
        'first-run documentation from the landing page and direct entry', 'grouped chapters, active topic and version index link',
        'desktop and mobile search discovery, ranking, excerpts, keyboard and search states',
        'desktop and mobile changelog jumps, version outline, schema disclosures and links',
        'package availability without JavaScript');
      if (record) checks.push('native table semantics and keyboard scrolling');
    }
    assert.deepEqual(errors, []);
    return {
      result: 'pass',
      versions: includeVersionMatrix ? manifest.snapshots.map(snapshot => snapshot.version) : [manifest.latest],
      checks,
    };
  } finally {
    await browser.close();
    await server.close();
  }
}
