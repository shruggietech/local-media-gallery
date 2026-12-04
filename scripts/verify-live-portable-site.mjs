// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { verifyLiveInventory } from './deployment.mjs';
import { productVersion } from './product-version.mjs';

const directory = process.argv[2];
assert.ok(directory, 'Usage: verify-live-portable-site.mjs EVIDENCE_DIRECTORY');
const revision = process.env.GITHUB_SHA;
assert.match(revision ?? '', /^[a-f0-9]{40}$/, 'Expected the GitHub deployment revision');
const readJson = async file => JSON.parse(await readFile(file, 'utf8'));
const [artifact, qualification, policy] = await Promise.all([
  readJson(path.join(directory, 'site-artifact.json')),
  readJson(path.join(directory, 'portable-site-evidence.json')),
  readJson(new URL('../site/deployment.json', import.meta.url)),
]);
assert.equal(artifact.result, 'pass');
assert.equal(qualification.result, 'pass');
assert.equal(qualification.phase, 'publication');
assert.equal(qualification.version, productVersion);
assert.deepEqual(qualification.source, artifact.source);
const [published] = qualification.scenarios;
assert.equal(published.state, 'published');
assert.equal(published.release.version, productVersion);
assert.equal(published.release.revision, revision);

const version = 'v' + productVersion;
const required = [
  'deployment.json', 'index.html', 'docs/index.html', 'docs/latest/index.html', `docs/${version}/index.html`,
  `search/${version}.json`, 'changelog/index.html',
];
const files = required.map(relative => {
  const matches = artifact.files.filter(file => file.path === relative);
  assert.equal(matches.length, 1, `Missing or duplicate qualified file: ${relative}`);
  return matches[0];
});

const deadline = Date.now() + 240000;
for (;;) {
  try {
    const readback = Date.now().toString();
    await verifyLiveInventory(files, policy.origin, {
      concurrency: 1,
      deadline,
      fetcher: (url, options) => {
        url.searchParams.set('readback', readback);
        return fetch(url, { ...options, cache: 'no-store' });
      },
    });
    break;
  } catch (error) {
    if (Date.now() + 10000 >= deadline) throw error;
    console.log(`Waiting for public Pages bytes: ${error.message}`);
    await delay(10000);
  }
}
console.log(`Verified live Pages for ${version} at ${revision}`);
for (const file of files) {
  const route = '/' + file.path.replace(/(^|\/)index\.html$/, '$1');
  console.log(`Verified ${policy.origin}${route} (${file.bytes} bytes, SHA-256 ${file.sha256})`);
}
