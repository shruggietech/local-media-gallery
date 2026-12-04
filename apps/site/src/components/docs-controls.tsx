// SPDX-License-Identifier: Apache-2.0
'use client';
import { useEffect, useState, type RefObject } from 'react';
import { useSearchParams } from 'next/navigation';
import { Button, Field, TextInput, FormControls } from '@brand/web/react/server';
import { switchTopic, searchEntries } from '../lib/navigation.mjs';

type Snapshot = { version: string; topics: string[]; status: string };
type SearchEntry = { version: string; title: string; text: string; href: string; headings?: string[] };
type SearchIndex = { status: 'ready'; entries: SearchEntry[] } | { status: 'unavailable' };

function isSearchEntry(value: unknown, version: string): value is SearchEntry {
  if (!value || typeof value !== 'object') return false;
  const entry = value as Partial<SearchEntry>;
  return entry.version === version && typeof entry.title === 'string' &&
    typeof entry.text === 'string' && typeof entry.href === 'string' &&
    entry.href.startsWith(`/docs/${version}/`) &&
    (entry.headings === undefined ||
      (Array.isArray(entry.headings) && entry.headings.every((heading) => typeof heading === 'string')));
}

export function DocsControls({
  version,
  topic,
  snapshots,
}: {
  version: string;
  topic: string;
  snapshots: Snapshot[];
}) {
  const [selectedVersion, setSelectedVersion] = useState(version);
  return (
    <section className="docs-controls" aria-label="Documentation tools">
      <noscript>
        <p>
          Search and the version selector require JavaScript.{' '}
          <a href={'/docs/' + version + '/'}>Browse the chapter index</a>.
        </p>
        <ul>
          {snapshots.map((snapshot) => {
            const target = switchTopic(snapshots, snapshot.version, topic);
            return (
              <li key={snapshot.version}>
                <a href={target.href}>
                  {snapshot.version}{target.missing ? ' (index, topic unavailable)' : ''}
                </a>
              </li>
            );
          })}
        </ul>
      </noscript>
      <Field
        id="docs-version"
        label="Documentation version"
        control={
          <FormControls.Select
            value={selectedVersion}
            onChange={(event) => setSelectedVersion(event.target.value)}
          >
            {snapshots.map((snapshot) => (
              <option key={snapshot.version} value={snapshot.version}>
                {snapshot.version} ({snapshot.status})
              </option>
            ))}
          </FormControls.Select>
        }
      />
      <Button
        variant="secondary"
        disabled={selectedVersion === version}
        onClick={() => window.location.assign(switchTopic(snapshots, selectedVersion, topic).href)}
      >
        Open version
      </Button>
    </section>
  );
}

export function DocsSearch({
  version,
  dialogRef,
  requested,
}: {
  version: string;
  dialogRef: RefObject<HTMLDialogElement | null>;
  requested: boolean;
}) {
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState<SearchIndex | null>(null);
  useEffect(() => {
    if (!requested) return;
    const controller = new AbortController();
    fetch(`/search/${version}.json`, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error('Search index unavailable');
        return response.json();
      })
      .then((data: unknown) => {
        if (!Array.isArray(data) || !data.every((entry) => isSearchEntry(entry, version))) {
          throw new Error('Malformed search index');
        }
        if (!controller.signal.aborted) setIndex({ status: 'ready', entries: data });
      })
      .catch(() => {
        if (!controller.signal.aborted) setIndex({ status: 'unavailable' });
      });
    return () => controller.abort();
  }, [requested, version]);

  const results = index?.status === 'ready' ? searchEntries(index.entries, query, version) : [];
  let message = '';
  if (requested) {
    if (!index) message = 'Loading search index…';
    else if (index.status === 'unavailable') message = 'Search is unavailable.';
    else if (!query.trim()) message = 'Enter a search term.';
    else if (!results.length) message = `No matches in ${version}.`;
    else message = `${results.length} ${results.length === 1 ? 'result' : 'results'} in ${version}.`;
  }

  return (
    <dialog
      ref={dialogRef}
      className="bb-dialog docs-search-dialog"
      aria-labelledby="docs-search-title"
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || event.nativeEvent.isComposing) return;
        event.preventDefault();
        event.currentTarget.close();
      }}
    >
      <div className="docs-search-content">
        <div className="docs-search-heading">
          <h2 id="docs-search-title">Search documentation</h2>
          <Button variant="secondary" onClick={() => dialogRef.current?.close()}>Close search</Button>
        </div>
        <Field
          id="docs-search"
          label={`Search ${version}`}
          control={<TextInput type="search" value={query} onChange={(event) => setQuery(event.target.value)} />}
        />
        <p role="status" className="docs-search-status">{message}</p>
        {index?.status === 'unavailable' && <a href={`/docs/${version}/`}>Browse the documentation index</a>}
        {results.length > 0 && (
          <ul className="docs-search-results" role="list" aria-label="Search results">
            {results.map((entry) => (
              <li key={entry.href}>
                <a href={entry.href}>
                  {entry.title} ({entry.version})
                </a>
                {entry.excerpt && <p className="docs-search-context">{entry.excerpt}</p>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </dialog>
  );
}

export function MissingTopicNotice({ version }: { version: string }) {
  const missing = useSearchParams().get('missing');
  return missing ? (
    <p role="status" className="missing-topic-notice">
      The topic “{missing}” is unavailable in {version}. This is the selected version’s index.
    </p>
  ) : null;
}
