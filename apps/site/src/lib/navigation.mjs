// SPDX-License-Identifier: Apache-2.0
/** @param {{topics: string[],schema?: string,contracts?: {topic: string}[],additionalSchemas?: {topic: string}[]}} snapshot */
export function snapshotTopics(snapshot) {
 const topics=[...snapshot.topics,...(snapshot.schema?['schema']:[]),...(snapshot.contracts??[]).map(x=>x.topic),...(snapshot.additionalSchemas??[]).map(x=>x.topic)];
 if(new Set(topics).size!==topics.length)throw new Error('Duplicate snapshot topic');
 return topics;
}
/** @param {string} version @param {string} topic */
export const topicRoute = (version, topic) => `/docs/${version}/${topic === 'index' ? '' : `${topic}/`}`;

/** @param {{latest: string, snapshots: {version: string, topics: string[]}[]}} manifest */
export function aliasRoutes(manifest) {
  const selected = manifest.snapshots.find((snapshot) => snapshot.version === manifest.latest);
  if (!selected) throw new Error('Unknown latest version');
  return [
    '/docs/',
    '/docs/latest/',
    ...snapshotTopics(selected).filter((topic) => topic !== 'index').map((topic) => `/docs/latest/${topic}/`),
  ];
}

/** @param {{latest: string, snapshots: {version: string, status: string, topics: string[]}[]}} manifest */
export function landingDocs(manifest) {
  const selected = manifest.snapshots.find((snapshot) => snapshot.version === manifest.latest);
  if (!selected) throw new Error('Unknown latest version');
  return {
    version: selected.version,
    status: selected.status,
    overview: switchTopic(manifest.snapshots, selected.version, 'overview').href,
    interfaces: switchTopic(manifest.snapshots, selected.version, 'interfaces-and-contracts').href,
  };
}

/** @param {{ version: string, topics: string[] }[]} versions @param {string} version @param {string} topic */
export function switchTopic(versions, version, topic) {
  const snapshot = versions.find((entry) => entry.version === version);
  if (!snapshot) throw new Error('Unknown version');
  const missing = !snapshotTopics(snapshot).includes(topic);
  return {
    href:
      topicRoute(version, missing ? 'index' : topic) +
      (missing ? `?missing=${encodeURIComponent(topic)}` : ''),
    missing,
  };
}

function searchWords(text) {
  const words = text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  // Match simple singular/plural pairs such as sidecar and sidecars.
  return words.map((word) => word.length > 3 && /(?<![sui])s$/.test(word) ? word.slice(0, -1) : word);
}

function searchExcerpt(text, terms) {
  const body = text.replace(/\s+/gu, ' ').trim();
  const lower = body.toLowerCase();
  const matches = terms.map((term) => lower.indexOf(term)).filter((index) => index >= 0);
  const start = matches.length ? Math.max(0, Math.min(...matches) - 40) : 0;
  const end = start + 158;
  return (start ? '…' : '') + body.slice(start, end).trim() + (end < body.length ? '…' : '');
}

/** @template {{ version: string, title: string, text: string, headings?: string[] }} T @param {T[]} entries @param {string} query @param {string} version */
export function searchEntries(entries, query, version) {
  const terms = [...new Set(searchWords(query))];
  if (!terms.length) return [];
  const matches = [];
  for (const entry of entries) {
    if (entry.version !== version) continue;
    const title = searchWords(entry.title).join(' ');
    const headings = searchWords((entry.headings ?? []).join(' ')).join(' ');
    const body = searchWords(entry.text).join(' ');
    if (!terms.every((term) => title.includes(term) || headings.includes(term) || body.includes(term))) continue;
    matches.push({
      entry,
      titleHits: terms.filter((term) => title.includes(term)).length,
      headingHits: terms.filter((term) => headings.includes(term)).length,
    });
  }
  return matches
    .sort((a, b) => b.titleHits - a.titleHits || b.headingHits - a.headingHits)
    .slice(0, 20)
    .map(({ entry }) => ({ ...entry, excerpt: searchExcerpt(entry.text, terms) }));
}
