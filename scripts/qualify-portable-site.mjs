// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { root } from './run.mjs';
import { buildSite } from './build-site.mjs';
import { checkSite } from './check-site.mjs';
import { testReleaseSite } from './test-release-site.mjs';
import { productVersion } from './product-version.mjs';

const phase = process.argv[2];
assert.ok(['candidate', 'publication'].includes(phase), 'Choose candidate or publication');
const outputRoot = path.join(root, 'apps/site/out');
const currentVersion = 'v' + productVersion;
const started = Date.now();
const limit = setTimeout(() => {
  console.error('Site qualification exhausted its finalization reserve');
  process.exit(1);
}, 885000);

try {
  let manifest, releaseRecord;
  if (phase === 'candidate') {
    manifest = JSON.parse(await readFile(path.join(root, 'site/versions.json'), 'utf8'));
    assert.ok(manifest.snapshots.some(snapshot => snapshot.version === currentVersion), 'Missing current documentation snapshot');
    // Render the elected snapshot with all retained docs, without claiming any new public downloads.
    await buildSite({ manifest, outputRoot });
  } else {
    await buildSite({ outputRoot });
    ({ manifest, releaseRecord } = JSON.parse(await readFile(path.join(root, '.local/site-publication.json'), 'utf8')));
    assert.equal(manifest.latest, currentVersion);
    assert.equal(releaseRecord.source.revision, process.env.GITHUB_SHA);
  }
  const evidence = await checkSite({ manifest, releaseRecord, outputRoot });
  const browser = await testReleaseSite({ outputRoot, manifest, record: releaseRecord ?? null });
  const seconds = (Date.now() - started) / 1000;
  assert.ok(seconds <= 900, 'Site qualification exceeded its hard limit');
  if (seconds > 660) console.warn('Site qualification exceeded its advisory target.');
  await writeFile(path.join(root, '.local/portable-site-evidence.json'), JSON.stringify({
    phase, version: productVersion, source: evidence.source, result: 'pass',
    terminalFinished: new Date().toISOString(), qualificationSeconds: seconds,
    pages: evidence.pages, links: evidence.links, rawSources: evidence.rawSources, browser,
  }, null, 2) + '\n');
} finally {
  clearTimeout(limit);
}
