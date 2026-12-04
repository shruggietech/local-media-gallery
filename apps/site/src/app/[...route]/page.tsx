// SPDX-License-Identifier: Apache-2.0
import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { model } from '../../lib/model';
import { aliasRoutes, snapshotTopics, switchTopic, topicRoute } from '../../lib/navigation.mjs';
import { routeMetadata } from '../../lib/metadata';
import { DocsControls, MissingTopicNotice } from '../../components/docs-controls';
import { ReadingShell } from '../../components/reading-shell';
import { CodeTools } from '../../components/code-tools';
import { SchemaDisclosures } from '../../components/schema-disclosures';
import type { Item, Root } from 'fumadocs-core/page-tree';
const aliases = aliasRoutes(model.manifest);
const everydayTopics = new Set([
  'overview',
  'gallery-lifecycle',
  'browsing-and-playback',
  'metadata-and-sidecars',
  'configuration-and-state',
]);
const starterTopics = new Set(['index', 'installation-and-distribution']);

function groupTopics(version: string, topics: string[]) {
  const groups: { id: string; name: string; items: Item[] }[] = [
    { id: 'docs-start-here-title', name: 'Start here', items: [] },
    { id: 'everyday-use', name: 'Everyday use', items: [] },
    { id: 'technical-reference', name: 'Technical reference', items: [] },
  ];
  for (const topic of topics) {
    const url = topicRoute(version, topic);
    const entry = model.pages.find((page) => page.route === url)!;
    const group = groups[starterTopics.has(topic) ? 0 : everydayTopics.has(topic) ? 1 : 2];
    group.items.push({ type: 'page', name: topic === 'index' ? 'Documentation index' : entry.title, url });
  }
  return groups.filter(({ items }) => items.length);
}

const portablePlatforms = [
  {
    id: 'windows',
    name: 'Windows',
    archive: 'Windows x64 ZIP',
    instructions: <>Extract the ZIP in File Explorer and double-click <code>LocalMediaGallery.exe</code>.</>,
  },
  {
    id: 'linux',
    name: 'Linux',
    archive: 'Linux x64 tar.gz',
    instructions: <>Extract the tarball and run <code>./LocalMediaGallery</code> from a desktop session.</>,
  },
];

function StartHere({ version }: { version: string }) {
  const release = model.release?.version === version.slice(1) ? model.release : null;
  const installation = topicRoute(version, 'installation-and-distribution');
  const guide = model.pages.find(({ route }) => route === installation);
  const downloads = portablePlatforms.flatMap((platform) => {
    const archive = release?.artifacts.find((artifact) =>
      artifact.edition === 'portable' && artifact.delivery === 'archive' &&
      artifact.platform === platform.id && artifact.architecture === 'x86_64',
    );
    if (!archive) return [];
    const heading = guide?.headings?.find(({ id }) => id === platform.id);
    return [{ ...platform, url: archive.url, guideHref: heading ? `${installation}#${heading.id}` : installation }];
  });

  return (
    <section className="docs-start-here" aria-labelledby="docs-start-here-title">
      <h2 id="docs-start-here-title" tabIndex={-1}>Start here</h2>
      {downloads.length ? (
        <>
          <ul className="docs-first-run" role="list">
            {downloads.map(({ id, name, archive, url, instructions, guideHref }) => (
              <li key={id}>
                <a className="docs-download" href={url}>{archive}</a>
                <p>{instructions}</p>
                {guide && <a href={guideHref}>Extract and launch on {name}</a>}
              </li>
            ))}
          </ul>
          <p>The gallery opens in a dedicated window using an installed browser. Choose <strong>Open folder</strong> to browse your media.</p>
        </>
      ) : (
        <>
          <p>No release archives are available for this build.</p>
          {guide && <p><a href={installation}>Installation and distribution</a></p>}
        </>
      )}
    </section>
  );
}

function ChangelogNavigation({ page }: { page: (typeof model.pages)[number] }) {
  const releases = (page.headings ?? []).flatMap((heading) => {
    if (heading.level !== 2) return [];
    const match = /^\[?v?(\d+\.\d+\.\d+)\]?(?:\s|$)/.exec(heading.title);
    return match ? [{ ...heading, version: match[1] }] : [];
  });
  const latest = releases.find(({ version }) => version === model.release?.version) ?? releases[0];
  if (!latest) return null;

  return (
    <nav className="release-navigation" aria-label="Release history">
      <a href={`#${latest.id}`}>Jump to latest release ({latest.version})</a>
      <details>
        <summary>Browse versions</summary>
        <ol role="list">
          {releases.map(({ id, title }) => <li key={id}><a href={`#${id}`}>{title}</a></li>)}
        </ol>
      </details>
    </nav>
  );
}

function resolve(requested: string) {
  return aliases.includes(requested)
    ? requested === '/docs/' || requested === '/docs/latest/'
      ? '/docs/' + model.manifest.latest + '/'
      : requested.replace('/docs/latest/', '/docs/' + model.manifest.latest + '/')
    : requested;
}
export function generateStaticParams() {
  return [...model.pages.map((page) => page.route), ...aliases].map((route) => ({
    route: route.split('/').filter(Boolean),
  }));
}
export async function generateMetadata({ params }: { params: Promise<{ route: string[] }> }) {
  const route = resolve('/' + (await params).route.join('/') + '/');
  const page = model.pages.find((page) => page.route === route);
  return routeMetadata(
    page?.title ?? 'Documentation',
    route,
    page?.version ? page.title + '. Local Media Gallery ' + page.version + ' documentation.' : undefined,
  );
}
export default async function Reference({ params }: { params: Promise<{ route: string[] }> }) {
  const requested = '/' + (await params).route.join('/') + '/';
  const route = resolve(requested);
  const page = model.pages.find((entry) => entry.route === route);
  if (!page) notFound();
  const snapshot = model.manifest.snapshots.find((entry) => entry.version === page.version);
  const historical = snapshot?.status === 'released' && snapshot.version !== model.manifest.latest;
  const currentIndex = page.topic === 'index' && snapshot?.version === model.manifest.latest;
  const topics = snapshot ? snapshotTopics(snapshot) : [];
  const groups = snapshot ? groupTopics(snapshot.version, topics) : [];
  const indexTitle = currentIndex ? page.headings?.[0] : undefined;
  const schemaPage = page.topic === 'schema' || snapshot?.additionalSchemas?.some(({ topic }) => topic === page.topic);
  const body = (
    <>
      {snapshot && page.topic === 'index' ? (
        <Suspense fallback={null}>
          <MissingTopicNotice version={snapshot.version} />
        </Suspense>
      ) : null}
      {historical ? (
        <p className="alias-note">
          Archive documentation for {snapshot.version}.{' '}
          <a href={switchTopic(model.manifest.snapshots, model.manifest.latest, page.topic ?? 'index').href}>
            Read the current release guide
          </a>.
        </p>
      ) : null}
      {requested !== route ? (
        <p className="alias-note">
          Documentation entry for {model.manifest.latest}. <a href={route}>Open the explicit version URL</a>.
        </p>
      ) : null}
      {currentIndex && snapshot ? (
        <>
          <h1 id={indexTitle?.id} tabIndex={-1}>{page.title}</h1>
          <StartHere version={snapshot.version} />
          {groups.filter(({ id }) => id !== 'docs-start-here-title').map(({ id, name, items }) => (
            <section key={id} aria-labelledby={id}>
              <h2 id={id} tabIndex={-1}>{name}</h2>
              <ul>
                {items.map(({ name: title, url }) => <li key={url}><a href={url}>{title}</a></li>)}
              </ul>
            </section>
          ))}
        </>
      ) : null}
      {route === '/changelog/' && <ChangelogNavigation page={page} />}
      <a className="raw-link" href={page.raw}>
        Read raw source ↗
      </a>
      <div className="source-content" dangerouslySetInnerHTML={{ __html: page.html }} />
      {schemaPage && <SchemaDisclosures key={route} />}
    </>
  );
  if (!snapshot)
    return (
      <article className="reference-layout prose">
        {body}
        <CodeTools />
      </article>
    );
  const tree: Root = {
    name: 'Documentation',
    children: groups.flatMap(({ name, items }) => [{ type: 'separator' as const, name }, ...items]),
  };
  const sourceToc = (page.headings ?? [])
    .filter((h) => h.level === 2 || h.level === 3)
    .map((h) => ({ title: h.title, url: '#' + h.id, depth: h.level }));
  const toc = currentIndex
    ? [...groups.map(({ name, id }) => ({ title: name, url: '#' + id, depth: 2 })), ...sourceToc]
    : sourceToc;
  const controls = (
    <>
      <p className="version-label">
        {snapshot.version} ·{' '}
        {snapshot.status === 'specification' ? 'Specification baseline' : historical ? 'Historical release' : 'Current release'}
      </p>
      <DocsControls
        key={snapshot.version}
        version={snapshot.version}
        topic={page.topic!}
        snapshots={model.manifest.snapshots.map((entry) => ({
          version: entry.version,
          status: entry.status === 'released' && entry.version !== model.manifest.latest ? 'historical' : entry.status,
          topics: snapshotTopics(entry),
        }))}
      />
    </>
  );
  return (
    <ReadingShell
      tree={tree}
      toc={toc}
      controls={controls}
      indexHref={topicRoute(snapshot.version, 'index')}
      activeHref={route}
      version={snapshot.version}
    >
      {body}
    </ReadingShell>
  );
}
