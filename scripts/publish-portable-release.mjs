// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { GitHubReleaseClient } from './github-release.mjs';
import { productVersion, validateProductVersion } from './product-version.mjs';
import { releaseHash, releaseDigest, canonical, validateRelease, parseReleaseRecord, artifactUrl } from './release-record.mjs';
import { resolvePublishedRelease } from './release-publication.mjs';
import { documentationIdentity } from './release-docs.mjs';
import { sourceIdentity } from './provenance.mjs';

const revision = process.env.GITHUB_SHA;
const repository = process.env.GITHUB_REPOSITORY;
const workflow = 'Verified product release';
const runId = Number(process.env.GITHUB_RUN_ID);
const runAttempt = Number(process.env.GITHUB_RUN_ATTEMPT);
const tag = 'v' + productVersion;
const input = path.resolve('.local/release-input');
const output = path.resolve('.local/portable-publication');
const targets = [
  { target: 'windows-x64', platform: 'windows', format: 'zip', executable: 'LocalMediaGallery.exe', reader: 'unzip' },
  { target: 'linux-x64', platform: 'linux', format: 'tar.gz', executable: 'LocalMediaGallery', reader: 'tar' },
];
const run = promisify(execFile);
const runCommand = (file, args) => run(file, args, { encoding: 'buffer', windowsHide: true, timeout: 30000, maxBuffer: 64 * 1024 * 1024 });
const jsonFile = async file => JSON.parse(await readFile(file, 'utf8'));
const description = process.env.RELEASE_HIGHLIGHTS?.trim();
const entry = (target, archive, filename) => target.reader === 'unzip'
  ? runCommand('unzip', ['-p', archive, filename])
  : runCommand('tar', ['-xOf', archive, './' + filename]);

function asset(name, bytes, details) {
  return { name, bytes: String(bytes.length), sha256: releaseHash(bytes), url: artifactUrl(repository, productVersion, name), ...details };
}

async function qualifiedPackage(target) {
  const directory = path.join(input, target.target);
  const filename = 'local-media-gallery-' + target.target + '-' + revision.slice(0, 12) + '.' + target.format;
  const archive = path.join(directory, filename);
  const inputNames = await readdir(directory);
  assert.deepEqual(inputNames.filter(name => /\.(zip|tar\.gz)$/.test(name)), [filename], 'Unexpected package set');
  const bytes = await readFile(archive);
  const hash = releaseHash(bytes);
  assert.equal(await readFile(archive + '.sha256', 'utf8'), hash + '  ' + filename + '\n', 'Worker archive checksum differs');
  const read = async name => (await entry(target, archive, name)).stdout;
  let metadata;
  if (target.platform === 'windows') {
    const { stdout } = await runCommand('unzip', ['-Z1', archive]);
    assert.equal(stdout.toString('utf8'), target.executable + '\n', 'Windows ZIP must contain only the executable at its root');
    const build = await jsonFile(path.join(directory, 'evidence-' + target.target + '-build.json'));
    const { archive: builtArchive, archiveHash, ...identity } = build;
    assert.equal(builtArchive, filename);
    assert.equal(archiveHash, hash);
    metadata = identity;
    const evidence = await jsonFile(path.join(directory, 'evidence-' + target.target + '-package.json'));
    assert.deepEqual(evidence, {
      target: target.target, result: 'pass', archive: filename, archiveHash: hash,
      archiveExtraction: 'windows-compressed-folders', executable: target.executable,
      executableHash: metadata.sha256, version: productVersion, revision,
    }, 'Windows extraction and compiled identity evidence differ');
  } else {
    metadata = JSON.parse((await read('BUILD.json')).toString('utf8'));
  }
  assert.deepEqual(metadata, {
    version: productVersion, revision, target: target.target, executable: target.executable,
    sha256: releaseHash(await read(target.executable)),
  }, 'Archive executable and trusted build identity differ');
  const timing = await jsonFile(path.join(directory, 'evidence-' + target.target + '-timing.json'));
  assert.ok(timing.qualificationSeconds > 0 && timing.qualificationSeconds < timing.hardLimitSeconds - timing.reserveSeconds);
  assert.equal(timing.hardLimitSeconds, 900);
  assert.equal(timing.reserveSeconds, 15);
  assert.equal(timing.packageOnly, target.platform === 'windows');
  assert.ok(Math.abs(timing.preparationSeconds + timing.qualificationSeconds - timing.combinedSeconds) < 0.5, 'Inconsistent qualification timing');
  if (target.platform === 'linux') {
    for (const name of ['smoke', 'linux-launch']) {
      const evidence = await jsonFile(path.join(directory, 'evidence-' + target.target, name + '.json'));
      assert.equal(evidence.target, target.target);
      assert.equal(evidence.revision, revision);
      assert.equal(evidence.archiveHash, hash);
      assert.equal(evidence.executableHash, metadata.sha256);
      if (name === 'linux-launch') assert.equal(evidence.result, 'pass');
    }
  }
  const releaseName = 'local-media-gallery-' + target.target + '-' + tag + '.' + target.format;
  const record = asset(releaseName, bytes, {
    role: 'package', platform: target.platform, architecture: 'x86_64', edition: 'portable', format: target.format,
  });
  return { record, bytes, metadata, timing };
}

function isNewer(version, previous) {
  const current = version.split('.').map(BigInt);
  const prior = previous.split('.').map(BigInt);
  const difference = current.findIndex((part, index) => part !== prior[index]);
  return difference >= 0 && current[difference] > prior[difference];
}

async function verifyJobEvidence(client) {
  const apiPath = client.prefix + '/actions/runs/' + runId;
  const [workflowRun, jobs] = await Promise.all([
    client.json('GET', apiPath),
    client.list(apiPath + '/attempts/' + runAttempt + '/jobs', 'jobs'),
  ]);
  assert.equal(workflowRun.name, workflow);
  assert.equal(workflowRun.path, '.github/workflows/release.yml');
  assert.equal(workflowRun.event, 'workflow_dispatch');
  assert.equal(workflowRun.head_branch, 'main');
  assert.equal(workflowRun.head_sha, revision);
  assert.equal(workflowRun.run_attempt, runAttempt);
  for (const repo of [workflowRun.repository, workflowRun.head_repository]) assert.equal(repo.full_name, repository);
  function passedJob(name) {
    const matches = jobs.filter(job => job.name === name || job.name.endsWith(' / ' + name));
    assert.equal(matches.length, 1, 'Missing or ambiguous qualification job ' + name);
    assert.equal(matches[0].conclusion, 'success', 'Required qualification did not pass: ' + name);
    assert.equal(matches[0].head_sha, revision);
    return { name, id: matches[0].id };
  }
  passedJob('website');
  return targets.map(target => passedJob('portable-' + target.target));
}

async function publish() {
  assert.equal(process.env.GITHUB_ACTIONS, 'true');
  assert.equal(process.env.GITHUB_EVENT_NAME, 'workflow_dispatch');
  assert.equal(process.env.GITHUB_REF, 'refs/heads/main', 'Public releases require trusted main');
  assert.match(revision, /^[0-9a-f]{40}$/);
  assert.ok(Number.isSafeInteger(runId) && runId > 0 && Number.isSafeInteger(runAttempt) && runAttempt > 0);
  assert.ok(description && !description.includes('<!--'), 'Supply release highlights.');
  assert.equal((await runCommand('git', ['rev-parse', 'HEAD'])).stdout.toString().trim(), revision);
  assert.equal((await runCommand('git', ['status', '--porcelain'])).stdout.length, 0, 'Unclean release source');
  assert.notEqual(productVersion, '0.0.0', 'Baseline is never published');

  const client = new GitHubReleaseClient({ repository });
  const publicClient = new GitHubReleaseClient({ repository, token: '' });
  const assertCurrentMain = async () => assert.equal((await client.json('GET', client.prefix + '/commits/main')).sha, revision, 'Main advanced during qualification.');
  await assertCurrentMain();
  const [latest, jobs, packages, source, site] = await Promise.all([
    client.latest(), verifyJobEvidence(client), Promise.all(targets.map(qualifiedPackage)), sourceIdentity(),
    jsonFile('site/versions.json'),
  ]);
  await mkdir(output, { recursive: true });
  if (latest?.tag_name === tag) {
    const published = await resolvePublishedRelease(client);
    assert.equal(published.formatVersion, 2);
    assert.deepEqual(published.source, { revision, sha256: source.sha256, files: source.files });
    await writeFile(path.join(output, 'release.json'), canonical(published) + '\n');
    console.log('Verified already published ' + tag);
    return;
  }

  const previousVersion = latest ? validateProductVersion(latest.tag_name.slice(1)) : null;
  if (latest) assert.equal(latest.tag_name, 'v' + previousVersion);
  assert.ok(!previousVersion || isNewer(productVersion, previousVersion), 'Version must advance the published release');
  const documentation = await documentationIdentity(process.cwd(), site, productVersion, revision, { previousVersion });
  const sums = Buffer.from(packages.map(pkg => pkg.record.sha256 + '  ' + pkg.record.name).sort().join('\n') + '\n');
  const files = [...packages, { record: asset('SHA256SUMS.txt', sums, { role: 'checksums', format: 'txt' }), bytes: sums }]
    .sort((a, b) => a.record.name.localeCompare(b.record.name, 'en'));
  const immutable = {
    formatVersion: 2, product: 'local-media-gallery', repository, version: productVersion, previousVersion,
    source: { revision, sha256: source.sha256, files: source.files },
    artifacts: files.map(file => file.record),
    documentation, qualification: { workflow, runId, runAttempt, jobs },
  };
  const candidateId = releaseDigest(immutable);
  const marker = '<!-- local-media-gallery candidate ' + candidateId + ' -->';
  const changelog = '[Full changelog](https://github.com/' + repository + '/blob/' + tag + '/CHANGELOG.md)';
  await writeFile(path.join(output, 'qualified.json'), JSON.stringify({
    candidateId, ...immutable, packageEvidence: packages.map(({ metadata, timing }) => ({ metadata, timing })),
  }, null, 2) + '\n');

  async function locate() {
    const matches = (await client.releases()).filter(release => release.tag_name === tag);
    assert.ok(matches.length <= 1, 'Ambiguous release tag');
    const release = matches[0];
    if (release) {
      assert.ok(release.body?.includes(marker), 'An existing release belongs to another candidate');
      assert.equal(release.target_commitish, revision);
      assert.equal(release.prerelease, false);
      const existingTag = await client.resolveTag(tag);
      if (existingTag) assert.equal(existingTag, revision);
    }
    return release;
  }

  let release = await locate();
  if (!release) {
    const existingTag = await client.resolveTag(tag);
    assert.ok(existingTag === null || existingTag === revision, 'Release tag is already bound to another source');
    await client.createDraft({
      tag_name: tag, target_commitish: revision, name: 'Local Media Gallery ' + productVersion,
      body: [description, marker, changelog].join('\n\n'), draft: true, prerelease: false, make_latest: 'false',
    });
    release = await client.observe(locate, 'Draft creation not visible');
  }

  async function listedAssets() {
    const assets = await client.assets(release.id);
    const names = assets.map(item => item.name);
    assert.equal(names.length, new Set(names).size, 'Duplicate release asset names');
    assert.ok(names.every(name => name === 'release.json' || files.some(file => file.record.name === name)), 'Unexpected remote asset');
    return assets;
  }

  async function verifyAsset(found, expected, publicReadback) {
    assert.equal(found.state, 'uploaded');
    assert.equal(String(found.size), expected.bytes);
    assert.equal(found.url, client.origin + client.prefix + '/releases/assets/' + found.id);
    if (publicReadback) assert.equal(found.browser_download_url, expected.url);
    const downloaded = await (publicReadback ? publicClient : client).download(
      publicReadback ? expected.url : found.url, { maxBytes: Number(expected.bytes) },
    );
    assert.deepEqual(downloaded, { bytes: expected.bytes, sha256: expected.sha256 });
    return { name: expected.name, id: found.id, url: expected.url, ...downloaded };
  }

  async function upload(file, { canonical = false } = {}) {
    const expected = file.record;
    const lookup = async () => (await listedAssets()).find(item => item.name === expected.name && item.state === 'uploaded');
    let existing = await lookup();
    if (!existing) {
      assert.ok(release.draft || canonical, 'Published package assets are immutable');
      assert.ok(!(await listedAssets()).some(item => item.name === expected.name), 'An incomplete remote upload needs recovery');
      await client.upload(release, expected.name, file.bytes);
      existing = await client.observe(lookup, 'Uploaded asset not visible: ' + expected.name);
    }
    await verifyAsset(existing, expected, !release.draft);
  }

  for (const file of files) await upload(file);
  await assertCurrentMain();
  if (release.draft) {
    await client.editRelease(release.id, { draft: false, make_latest: 'false' });
    release = await client.observe(async () => {
      const observed = await locate();
      return observed && !observed.draft && observed.published_at ? observed : undefined;
    }, 'Public release not visible');
  }

  assert.equal(await client.resolveTag(tag), revision, 'Public tag source mismatch');
  const assets = await listedAssets();
  const observed = [];
  for (const file of files) {
    const found = assets.find(item => item.name === file.record.name);
    assert.ok(found, 'Published archive missing');
    observed.push(await verifyAsset(found, file.record, true));
  }
  const record = validateRelease({
    ...immutable, candidateId, state: 'published',
    publication: {
      repository, id: release.id, tag, sourceRevision: revision, htmlUrl: release.html_url, publishedAt: release.published_at,
      assets: observed,
    },
  }, { requirePublished: true });
  const releaseJson = Buffer.from(canonical(record) + '\n');
  await upload({ record: asset('release.json', releaseJson, {}), bytes: releaseJson }, { canonical: true });
  const selected = await client.latest();
  const alreadySelected = selected?.id === release.id;
  if (alreadySelected) {
    assert.equal(selected.tag_name, tag);
  } else {
    assert.equal(selected?.id ?? null, latest?.id ?? null, 'Latest release changed during publication');
  }
  await assertCurrentMain();
  if (!alreadySelected) await client.editRelease(release.id, { make_latest: 'true' });
  const promoted = alreadySelected ? selected : await client.observe(async () => {
    const current = await client.latest();
    return current?.id === release.id ? current : undefined;
  }, 'Latest selection not observed');
  assert.equal(promoted.tag_name, tag);
  const publicRecord = await publicClient.download(artifactUrl(repository, productVersion, 'release.json'), {
    collect: true, maxBytes: releaseJson.length,
  });
  assert.deepEqual(parseReleaseRecord(publicRecord.data, { requirePublished: true }), record);
  await writeFile(path.join(output, 'release.json'), releaseJson);
  console.log('Verified public release ' + release.html_url);
}

await publish();
