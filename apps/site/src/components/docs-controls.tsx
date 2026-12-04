// SPDX-License-Identifier: Apache-2.0
'use client';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Button, Field, TextInput, FormControls } from '@brand/web/react/server';
import { switchTopic, searchEntries } from '../lib/navigation.mjs';

type Snapshot = { version: string; topics: string[]; status: string };
type Entry = { version: string; title: string; text: string; href: string };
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
  const [query, setQuery] = useState('');
  const [entries, setEntries] = useState<Entry[]>([]);
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/search/${version}.json`, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error('Search index unavailable');
        return response.json();
      })
      .then(setEntries)
      .catch((reason) => {
        if (reason.name !== 'AbortError') setError('Search is unavailable. Use chapter navigation below.');
      });
    return () => controller.abort();
  }, [version]);
  const results = searchEntries(entries, query, version);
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
        type="button"
        variant="secondary"
        disabled={selectedVersion === version}
        onClick={() => window.location.assign(switchTopic(snapshots, selectedVersion, topic).href)}
      >
        Open version
      </Button>
      <Field
        id="docs-search"
        label={`Search ${version}`}
        control={<TextInput type="search" value={query} onChange={(event) => setQuery(event.target.value)} />}
      />
      {error ? <p role="status">{error}</p> : null}
      {query.trim() ? (
        <div aria-live="polite">
          <p>
            {results.length} results in {version}
          </p>
          <ul>
            {results.map((entry) => (
              <li key={entry.href}>
                <a href={entry.href}>
                  {entry.title} ({entry.version})
                </a>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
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
