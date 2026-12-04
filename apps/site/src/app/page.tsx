// SPDX-License-Identifier: Apache-2.0
import { model } from '../lib/model';
import { landingDocs, switchTopic } from '../lib/navigation.mjs';

const portableDownloadLabels: Partial<Record<string, string>> = {
  windows: 'Windows x64 ZIP',
  linux: 'Linux x64 tar.gz',
};

function Landscape({ scene }: { scene: number }) {
  return (
    <svg viewBox="0 0 320 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="320" height="240" fill="var(--secondary)" />
      <circle
        cx={scene % 2 ? 250 : 80}
        cy={scene % 2 ? 60 : 84}
        r={scene === 2 ? 58 : 32}
        fill="var(--chart-4)"
      />
      <path
        d={scene % 2 ? 'M-30 240 110 60 200 180 280 100 380 240Z' : 'M-30 240 70 130 160 190 260 80 380 240Z'}
        fill="var(--chart-3)"
      />
      <path d="M-30 250 70 180Q150 120 220 195T380 195V260Z" fill="var(--chart-1)" />
      <path
        d={scene === 3 ? 'M0 240V180Q120 220 320 170V240Z' : 'M0 240V225Q140 160 320 225V240Z'}
        fill="var(--brand-accent-deep)"
      />
    </svg>
  );
}

function taskLink(version: string, topic: string, ...headingIds: string[]) {
  const { href } = switchTopic(model.manifest.snapshots, version, topic);
  const page = model.pages.find(({ route }) => route === href);
  const heading = headingIds.find((id) => page?.headings?.some((entry) => entry.id === id));
  return heading ? `${href}#${heading}` : href;
}

export default function Home() {
  const docs = landingDocs(model.manifest);
  const release = model.release;
  const portable = release?.artifacts.every((asset) => asset.edition === 'portable');
  const downloads = (release?.artifacts ?? []).map((artifact) => ({
    ...artifact,
    label:
      (portable ? portableDownloadLabels[artifact.platform] : undefined) ??
      `Download ${artifact.edition} for ${artifact.platform} (${artifact.architecture}) - ${artifact.delivery}`,
  }));
  return (
    <div className="landing">
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-copy">
          <p className="eyebrow">
            <span className="status-dot" />
            {release ? 'Version ' + release.version : 'IN DEVELOPMENT'}
            <span className="eyebrow-rule" />
          </p>
          <h1 id="hero-title">
            Browse local <em>photos and videos</em>
          </h1>
          <p className="lead">A lightweight, interactive gallery for browsing local images and videos.</p>
          <div className="landing-actions">
            {release && (
              <a className="primary-link" href="#availability">
                Download latest release
              </a>
            )}
            <a className={release ? 'secondary-link' : 'primary-link'} href="/docs/">
              Read the documentation
            </a>
          </div>
          <section className="editions" aria-labelledby="availability">
            <h2 id="availability" tabIndex={-1}>
              {release ? 'Choose your download' : 'Download availability'}
            </h2>
            {portable && (
              <p>Extract the archive and open the launcher. The gallery uses an installed browser in its own app window.</p>
            )}
            <div className="edition-list">
              {release ? (
                <>
                  <ul className="platform-downloads" role="list">
                    {downloads.map(({ url, label, delivery }) => (
                      <li key={url}>
                        <a href={url} data-delivery={delivery}>{label}</a>
                      </li>
                    ))}
                  </ul>
                  <p className="release-links">
                    {release.checksums && <a href={release.checksums}>SHA-256 checksum file</a>}
                    {release.releaseUrl && <a href={release.releaseUrl}>Release notes</a>}
                    <a href="https://github.com/shruggietech/local-media-gallery/releases">Earlier releases on GitHub</a>
                  </p>
                  <details className="release-hashes">
                    <summary>Archive SHA-256 hashes</summary>
                    <dl>
                      {downloads.map(({ url, label, sha256 }) => (
                        <div key={url}>
                          <dt>{label}</dt>
                          <dd><code>{sha256}</code></dd>
                        </div>
                      ))}
                    </dl>
                  </details>
                </>
              ) : (
                <p className="availability-note">
                  No packages have been published.{' '}
                  {docs.status === 'specification'
                    ? `The documentation describes the ${docs.version} specification baseline.`
                    : `Read the ${docs.version} documentation to learn more.`}
                </p>
              )}
            </div>
          </section>
        </div>
        <figure className="gallery-preview">
          <div className="preview-toolbar" aria-hidden="true">
            <span>
              <i />
              <i />
              <i />
            </span>
            <span>weekend / selects</span>
            <span>6 items</span>
          </div>
          <div className="contact-sheet" aria-hidden="true">
            {['ridge.jpg', 'afterlight.jpg', 'dunes.jpg', 'shore.mp4', 'summit.jpg', 'stillwater.jpg'].map(
              (name, i) => (
                <div className={'preview-tile tile-' + i} key={name}>
                  <Landscape scene={i} />
                  <span className="tile-label">
                    {name}
                    {i === 3 ? <span>▶ 00:18</span> : null}
                  </span>
                </div>
              ),
            )}
          </div>
          <figcaption>Illustrative gallery preview</figcaption>
        </figure>
      </section>
      <section className="workflow" aria-labelledby="workflow-title">
        <h2 id="workflow-title">Get started</h2>
        <ol role="list">
          {[
            {
              title: 'Open a folder',
              text: 'Choose a directory of local images and videos. The originals stay where you keep them.',
              href: taskLink(docs.version, 'gallery-lifecycle', 'open-a-folder', 'opening-and-discovery'),
            },
            {
              title: 'Find media',
              text: 'Use search and filters to find items in your collection.',
              href: taskLink(docs.version, 'browsing-and-playback', 'find-media', 'collection-presentation'),
            },
            {
              title: 'Open an item',
              text: 'View a photo or play a video, then return to the gallery.',
              href: taskLink(docs.version, 'browsing-and-playback', 'open-an-item', 'item-information'),
            },
          ].map((step) => (
            <li key={step.title}>
              <h3>
                <a href={step.href}>{step.title}</a>
              </h3>
              <p>{step.text}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
