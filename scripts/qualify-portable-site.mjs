// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { root } from './run.mjs';
import { buildSite } from './build-site.mjs';
import { checkSite } from './check-site.mjs';
import { testReleaseSite } from './test-release-site.mjs';
import { productVersion } from './product-version.mjs';
import { publicSiteInputs } from './site-publication.mjs';

const phase = process.argv[2];
assert.ok(['candidate', 'publication'].includes(phase), 'Choose candidate or publication');
const outputRoot = path.join(root, 'apps/site/out');
const currentVersion = 'v' + productVersion;
const started = Date.now();
const limit = setTimeout(() => {
  console.error('Site qualification exhausted its finalization reserve');
  process.exit(1);
}, 885000);

async function qualifyExport({ manifest, releaseRecord, includeVersionMatrix = true }) {
  const { source, pages, links, rawSources } = await checkSite({ manifest, releaseRecord, outputRoot });
  const browser = await testReleaseSite({
    outputRoot, manifest, record: releaseRecord ?? null, includeVersionMatrix, includeSiteUX: true,
  });
  const release = releaseRecord ? {
    version: releaseRecord.version,
    revision: releaseRecord.source.revision,
    id: releaseRecord.publication.id,
  } : null;
  const state = release ? 'published' : 'no-release';
  console.log(`Verified ${state} website${release ? ` using release v${release.version}` : ''}.`);
  return { state, release, source, pages, links, rawSources, browser };
}

try {
  const scenarios = [];
  if (phase === 'candidate') {
    const manifest = JSON.parse(await readFile(path.join(root, 'site/versions.json'), 'utf8'));
    assert.ok(manifest.snapshots.some(snapshot => snapshot.version === currentVersion), 'Missing current documentation snapshot');
    // Render the elected snapshot with all retained docs, without claiming any new public downloads.
    await buildSite({ manifest, outputRoot });
    scenarios.push(await qualifyExport({ manifest }));

    const published = await publicSiteInputs(root);
    assert.ok(published.releaseRecord, 'Published website verification needs a canonical public release');
    await buildSite({ ...published, outputRoot });
    // The no-release export already verifies the full retained documentation matrix.
    scenarios.push(await qualifyExport({ ...published, includeVersionMatrix: false }));
  } else {
    await buildSite({ outputRoot });
    const { manifest, releaseRecord } = JSON.parse(await readFile(path.join(root, '.local/site-publication.json'), 'utf8'));
    assert.equal(manifest.latest, currentVersion);
    assert.equal(releaseRecord.source.revision, process.env.GITHUB_SHA);
    scenarios.push(await qualifyExport({ manifest, releaseRecord }));
  }
  const { source, pages, links, rawSources, browser } = scenarios.at(-1);
  const terminalFinished = new Date();
  const seconds = (terminalFinished.getTime() - started) / 1000;
  assert.ok(seconds <= 900, 'Site qualification exceeded its hard limit');
  if (seconds > 660) console.warn('Site qualification exceeded its advisory target.');
  await writeFile(path.join(root, '.local/portable-site-evidence.json'), JSON.stringify({
    phase, version: productVersion, source, result: 'pass',
    terminalFinished: terminalFinished.toISOString(), qualificationSeconds: seconds,
    pages, links, rawSources, browser, scenarios,
  }, null, 2) + '\n');
} finally {
  clearTimeout(limit);
}
