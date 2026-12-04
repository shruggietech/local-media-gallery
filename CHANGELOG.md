# Changelog

All notable changes are documented here using [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.4.7]

### Changed

- Add release jumps to the changelog and make schema groups easier to scan
  while preserving links to individual definitions.
- Make documentation search easy to open on mobile, prioritize relevant
  matches, and show excerpts from guides and versioned references.
- Add a first-run guide and grouped documentation navigation. Apply version
  changes explicitly and preserve the current topic when available.

- Put the current Windows and Linux downloads first on the website and link
  the homepage walkthrough to the relevant guides.
- Align mobile site navigation with keyboard order and show a scrolling
  hint for wide documentation tables.
- Refresh npm, Rust and Python dependencies.

### Fixed

- Include the PrismJS license in the portable viewer’s embedded notices.
- Update vulnerable npm and retained Rust dependency resolutions.

### Verification

- 2026-12-04: Verify served Pages files against the qualified export after deployment.

## [0.4.6]

### Changed

- Open recognized sidecars by filename in a dedicated Details modal. Read
  formatted, highlighted and foldable JSON, or copy the full native path
  and the original file text. Compatible older MakeIndex files also open
  in the modal and retain their Advanced ExifTool view.

- Settings opens in a near-full-window modal from the right side of the
  toolbar. The header has a close icon and the footer has a red Quit button.
- License notices and viewer JSON use the same compact monospace text size.
- Enabled click targets use a consistent hand cursor across the gallery.

### Fixed

- Keep videos inside the compact viewer while their metadata loads.

## [0.4.5]

### Added

- Viewer Details shows raw JSON in separate collapsible sections for valid
  Nastia and AI sidecars. The build discovers supported sidecar schemas
  from the embedded schema directory.
- Viewer Details validates MakeIndex sidecars against the bundled schema
  and shows their complete JSON in a collapsed Meta section. It checks
  four filename variants while preserving the original filename and
  ExifTool fields for recognized older sidecars.

### Changed

- Viewer actions sit beside the filename. Media navigation stays centered under
  the asset when Details is open, and the 10-second seek buttons sit below the
  video, separate from gallery navigation.
- Drag a zoomed still or animated image to pan when it extends past the viewer.
  Wheel zoom eases in both directions for images and loops, and updates
  immediately when reduced motion is enabled.

## [0.4.4]

### Added

- Windows File Explorer shows the portable executable’s description, product
  name, copyright, and release version in **Properties → Details**.

### Fixed

- Opening an animated image plays it even when thumbnail animation is off.

### Changed

- Animated thumbnails play automatically while at least half visible. Below
  that point they return to their first frame. Settings offers an optional
  **Animate thumbnails on hover only** preference.
- Settings opens on the toolbar side and fits narrow windows.
- Advanced ExifTool JSON uses smaller monospace text and syntax highlighting.
  Long lines scroll horizontally within the JSON block.

### Verification

- Add a hosted Windows check for normal portable launch and visible viewer
  pixels with external networking blocked.
- Check the packaged executable’s version in Windows File Explorer and inspect
  the available file properties on Ubuntu.

## [0.4.3]

### Added

- Viewer Details shows the original filename from an adjacent MakeIndex
  sidecar and the complete ExifTool records under **Advanced**.
- **Display animated images** is enabled by default. Turn it off in Settings
  to show each animated image's first frame in the gallery and viewer.
  Large gallery previews animate only in view, up to four at a time.

### Verification

- Qualified VP8 and VP9 WebM playback and still and animated WebP rendering
  in the extracted gallery on hosted Ubuntu and Windows.
- The packaged animation check waits for the intended image before sampling
  rendered frames and identifies the fixture and surface on failure.

## [0.4.2]

### Changed

- The Linux tarball extracts to one executable, `LocalMediaGallery`. Read or
  save the embedded license notices from Settings.
- Automatic launch scans the recognized media subfolders beside the
  executable when present. If none are present, it scans the whole directory.
  Open a folder explicitly to scan that folder and all its subfolders.
- The viewer groups controls in a bottom bar and adds ten-second video seeks.
- Videos shorter than 60 seconds repeat automatically. Turn off **Repeat
  videos under 60 seconds** in Settings to play them once.
- Viewer images fill the available space by default. Turn off **Stretch to
  fill** in Settings to keep small images at native size. Use the mouse wheel
  to zoom images and clips in `_loops`.
- New galleries open in **Tiled** view. Saved view choices are preserved.

### Release preparation

- 2026-11-30: Record Linux build identity and archive digests in qualification
  evidence. Verify the executable and tarball contents before publication.

## [0.4.1]

### Fixed

- Extract the Windows ZIP to a single file, `LocalMediaGallery.exe`.
  Read or save the license notices from Settings in the gallery.

## [0.4.0]

Publication availability and its timestamp are established by the matching verified GitHub Release.

### Highlights

- Ship one portable Windows x64 ZIP and one Linux x64 tar.gz. The extracted
  executable opens the gallery in a dedicated window of a supported installed
  browser.
- Browse local images and videos recursively with search, folder navigation,
  grid, tiled and list views, favorites, and refresh. Keep gallery state in
  a private per-device profile.
- Group controls by task, remove the toolbar logo, and retain keyboard
  navigation in the gallery and media viewer.

### Breaking changes

- The portable gallery replaces the Full and Lite installers. It uses a new
  private profile for preferences and favorites. Existing media folders can
  be opened directly.
- macOS support ends with this release. No macOS package is produced.

### Changed

- Align the executable identity, download manifests, website, and versioned
  documentation and schema at v0.4.0. Prior release pages and downloads remain
  accessible by version.

## [0.3.0]

Publication availability and its timestamp are established by the matching verified GitHub Release; this entry alone does not announce published downloads.

### Highlights

- Organize application navigation and save destinations while preserving media playback and admitted preparation work.
- Recover verified legacy Windows machine installations at affected custom paths with payload-bound native maintenance patches.
- Recover temporary CI download failures within finite acquisition bounds and prepare matching v0.3.0 software, documentation and schemas.

### Added

- Organize the application into Gallery, View, Prepare & share, Settings and Help drawer pages, with a compact folder bar, selectable full paths, contextual save destinations, persistent viewer Information and accessible Back/dismissal behavior. See the [navigation contract](https://github.com/shruggietech/local-media-gallery/blob/main/docs/v0.3.0/browsing-and-playback.md#application-navigation).
- Keep preparation progress, cancellation and thumbnail destination drafts available across navigation; provide released documentation and embedded application, brand and font notices.

### Fixed

- Retry complete idempotent acquisitions for elected temporary HTTP and nested transport failures, with bounded attempts, elapsed time, Retry-After, cancellation, size checks and credential-free diagnostics. Preserve digest failures and one-shot publication mutations.
- Add exact published v0.2.2 MSI readiness and ordinary upgrade qualification while retaining the existing v0.2.0/v0.2.1 and advanced legacy cases.
- Recover verified published v0.1.0/v0.2.0 machine MSI installations whose extended component lookup prevents removal at affected custom locations. Add payload-bound native maintenance patches, preserved ownership checks, supervised replacement/restoration and affected-path regression evidence. See the [recovery contract](https://github.com/shruggietech/local-media-gallery/blob/main/docs/v0.3.0/installation-and-distribution.md#legacy-machine-msi-maintenance-recovery).

- Request explicit PulseAudio recording latency and retain complete-window or bounded failure evidence when the final PCM bytes arrive separately.
- Bind macOS package interruption to a newly observed coordinator, process creation identity, expected generation and confirmed stopped state; retain refusal and recovery diagnostics.
- Bound Windows observer requests, command termination and output drain by the campaign deadline. Persist phase and native-request checkpoints before blocking work, and retain controller logs through cleanup and artifact upload.
- Release live child, pipe, IPC and termination-helper references after a bounded failure so a failed controller can exit and publish diagnostics without claiming the child stopped.
- Read legacy Windows listener ownership directly from the IPv4/IPv6 TCP owner tables, preserving PID checks and readiness deadlines while avoiding CIM provider startup.
- Select current Windows campaign artifacts by creation time before provider ID, preserving the shared qualification clock.
- Initialize the hash-verified MSI observer helper with a bounded startup request before functional wizard actions, and balance all three ordinary predecessor upgrades onto the lifecycle worker. Preserve historical evidence readers and every upgrade assertion.

### Maintenance

- On 2026-11-08, add rendered application navigation coverage to website qualification and source-candidate native drawer/accessibility and ordinary package smoke coverage. Preserve explicit historical recipient routes and the existing qualification clocks, elections and finalization reserve.

- On 2026-11-08, retain the existing 660-second advisory target, 900-second hard limit and 15-second finalization reserve while strengthening observer diagnostics. Existing published releases remain unchanged.

- On 2026-11-09, use targeted native MSP servicing after controlled path-length tests and failed same-directory alias repair. Build with the existing pinned WiX tools, compare every native table and stream, preserve immutable published MSI bytes, and retain original failure and terminal recovery evidence. Native installer tests remain isolated from the active workstation.

- On 2026-11-09, keep cold MSI helper initialization inside the existing absolute qualification clock with a separate 60-second startup allowance. Keep ordinary functional requests at 20 seconds and the 660-second target, 900-second hard limit and 15-second reserve unchanged. Elect lifecycle ownership for new ordinary-upgrade groups; historical packets retain experience ownership.

- On 2026-11-09, transport completed Windows update snapshots as SHA-256-addressed blobs plus a source-bound manifest. Preserve every original path, directory and byte, restore independent regular files before existing validators, retain historical raw readers and failure diagnostics, and keep the same absolute qualification deadline. This removes repeated MSI transfers without dropping native evidence.

## [0.2.2]

Publication availability and its timestamp are established by the matching verified GitHub Release; this entry alone does not announce published downloads.

### Highlights

- Fix the ordinary Windows Full upgrade from a published v0.2.0 machine installation, including administrator authorization and cancellation.
- Qualify ordinary upgrades from both published v0.2.0 and v0.2.1, preserving installation choices and independent data.
- Align software, documentation and schemas at v0.2.2 while preserving published release history.

### Fixed

- Request native administrator authorization before ordinary full-UI replacement of a legacy machine installation. Keep the authenticated MSI pinned through the authorized installer, propagate cancellation and restart outcomes, and prevent the original unelevated session from starting a second transaction.

- Keep a retried Windows qualification gate waiting for current-cohort worker archives instead of downloading retained packets from an earlier attempt. Download the exact selected artifact IDs while preserving original diagnostics and existing source, clock, receipt, byte and deadline checks.

- Elect aggregate CI inputs by artifact creation time and exact provider IDs, preserving all canonical and Windows worker evidence. Retries cannot merge an older failed receipt over the current observation.

### Decisions

- 2026-11-06: Bind Windows gate transfers to the current readiness window and immutable provider artifact IDs. Retained earlier attempts remain diagnostic history and cannot authorize publication. The demonstrated qualification repair requires a reviewed merge and fresh push-main qualification before v0.2.1 publication.

- 2026-11-06: Add an isolated published Windows MSI upgrade diagnostic that opens the actual ordinary wizard and retains attributed failure dialogs/logs. Existing quiet and advanced-recovery observations do not substitute for ordinary predecessor replacement.

- 2026-11-06: Reproduce the published v0.2.0-to-v0.2.1 common Programs error 267 with a genuine limited-token MSI client. Add that launch context, inherited choices, cancellation and retained private/gallery/foreign bytes to source-bound package qualification; an elevated wizard alone cannot satisfy the regression.

- 2026-11-06: Allow the isolated native observer ten seconds for cooperative COM shutdown, while requiring its actual zero exit and retaining failure for forced termination. The independent 900-second qualification deadline remains authoritative.

- 2026-11-06: Collect authorized MSI actor identity in the isolated non-UI launcher and bind it to the observed wizard PID/source. Keep privileged token inspection separate from UI Automation; retain the same native evidence requirements.

- 2026-11-06: Run the isolated UI Automation client in an explicit MTA and attest the actual apartment in its startup handshake. Preserve request/deadline limits and add phase diagnostics instead of accepting an unobserved installer result.

- 2026-11-06: Reuse the bounded published-pair diagnostic with an optional blocked-network variant to reproduce collector startup in the offline context before full candidate qualification. Restore original firewall policy and preserve original observations.

- 2026-11-06: Use the existing newest-qualification-artifact contract to elect every upstream aggregate input before download. Bind the election to the current run/head, retain its original receipt and never fall back from a newer failed observation to an older pass.

## [0.2.1]

Publication availability and its timestamp are established by the matching verified GitHub Release; this entry alone does not announce published downloads.

### Highlights

- Install Windows Full through one self-contained offline MSI with a native license, scope, location and integration wizard, progress and cancellation.
- Use consistent application-owned Windows storage and recover invalid or obsolete private preferences/history to usable defaults. Media, sidecars and portable gallery documents keep their independent preservation contracts.
- Retain selected maintenance choices and exact recovery inputs, with complete source-bound qualification and publication evidence.

### Changed

- Replace the pending Windows Full setup EXE with one self-contained unsigned MSI. Its native wizard provides license acceptance, user/all-users scope, an editable location, independent Start menu/PATH choices, progress and cancellation. The complete offline WebView2 installer remains bundled; maintenance retains selected integrations and exact recovery inputs. Published v0.1.0/v0.2.0 artifacts are unchanged.
- Target v0.2.1 software, documentation and schema contracts while retaining every published v0.2.0 byte and canonical release selection.
- Windows Full/Lite share application-named roaming preferences and local history/cache/browser roots. User and machine updater state now use the matching local-media-gallery/updates directory. Existing paths are adopted directly without migration, backup or repeated legacy cleanup.
- Private settings compatibility follows format and known values across release labels. Invalid or obsolete private settings/history reset automatically under writer locks to usable defaults. This intentionally discards invalid private convenience state. Portable gallery settings, media and sidecars retain their independent byte-preserving contracts. Real access, permission and contention failures identify the file/action.

### Maintenance

- Isolate Rust fixtures, maintainer app runs, caches and updater campaigns in disposable tooling-owned storage, with no production-profile fallback. Ordinary binaries omit tooling redirection.
- Reclaim validated abandoned Windows stages and disposable coordination after ownership ends, clean terminal native worker scratch, and retain sealed recovery/rollback inputs. Forward preflight follows the incoming writer; rollback still checks its selected writer.
- Qualification decision (2026-11-05): use optimized binaries for large Windows MSI checks and one owned process for fresh registration/runtime snapshots, preserving assertions, actual installer coverage and timing limits.
- Qualification decision (2026-11-05): run Windows experience and lifecycle groups against the same built MSI on isolated workers, with one shared deadline covering execution, transport and complete final readback. Preserve all elected cases and the existing timing limits.
- Release preparation decision (2026-11-05): pin the fixed pattern-processing dependency for maintainer tooling and bind supporting Windows evidence to the accepted gate's exact identities and digests. Preserve canonical archive bounds and the existing expanded archive bound, with a scoped limit for the larger worker packet. Historical evidence and accepted release assets are retained without rebuild.

### Fixed

- Native verification skips HTTP-client-restricted loopback ports with bounded OS allocation and listener cleanup, preserving process ownership and readiness deadlines.

## [0.2.0] - 2026-11-03

Publication availability and its timestamp are established by the matching verified GitHub Release; this entry alone does not announce published downloads.

### Highlights

- Guided gallery preparation previews and applies portable presentation, thumbnails and verified published Lite recipient launchers, with progress, cancellation and exact reuse.
- Each covered platform has one direct Lite executable and one offline system Full installer, with embedded maintenance identity and notices. Full bundles redistributable runtimes and video-thumbnail support.
- Release recovery and documentation gates retain exact accepted exports and read back large native evidence and corresponding-source assets.

### Migration and compatibility

- Full installs at system scope. Remove a legacy Windows per-user installation through its normal application-removal entry before installing the new system edition. Media and user settings remain retained.
- Lite is delivered directly for the covered Windows x86_64, Ubuntu 24.04 x86_64 and macOS 15 Apple Silicon rows. Historical v0.1.0 archive bytes and their versioned maintenance instructions remain unchanged.

### Release preparation decisions (2026-11-02)

- Finalize the v0.2.0 release descriptions and current documentation review while preserving historical snapshots and canonical published selection. Qualification, publication and final public readback remain separate observations; accepted product bytes are reused without rebuilding.
- Replace the new-version product archive contract with direct native Lite files and one offline system Full installer per covered platform. Preserve historical release identities. Embed native installation/update components and dependency provenance, retain normal platform ownership/privilege handling, and qualify actual downloaded files on isolated hosts. Build the Full thumbnail helper from pinned corresponding source and distinguish runtime source assets from product choices.

### Changed

- New Full delivery installs at system scope and bundles redistributable runtimes and video-thumbnail support. New Lite delivery is one native executable with embedded notices and maintenance identity. Historical v0.1.0 archives remain unchanged; legacy Windows per-user installations use normal removal before adopting the new system edition.

### Added

- Single-file Lite executables and offline system Full installers for the covered Windows, Linux and macOS rows, with embedded notices, runtime dependencies and bundled video-thumbnail support.

- Guided gallery preparation independently previews and applies portable presentation, thumbnails and verified published Lite recipient packages, with complete bundle retention, gallery-root launch copies, progress, cancellation, partial results and exact reuse.
- Version 0.2.0 software, documentation and schema contracts retain every shipped v0.1.0 snapshot. Prepared presentation remains readable by published v0.1.0 recipients.

### Fixed

- Stream large native qualification archives to exclusive partial files and verify original API digests before acceptance. Select the latest retained attempt after terminal qualification while preserving failed diagnostics. Read back corresponding-source payloads using their exact declared byte bound.

- Recover interrupted offline Linux installation by configuring authenticated unpacked dependencies instead of requesting every runtime archive again. Keep normal explicit replacement behavior.
- Keep Windows acceptance input independent of unused UI Automation and align native driver script readiness with its client deadline, retaining exact ownership and timeout restoration.

- Retain exact configured Linux package identities before first installation so interrupted recovery can finish attributable system triggers while refusing unrelated unpacked or partially configured packages.

- Preserve every Windows and Linux dependency notice in one indexed document with original paths, text and hashes, reducing repeated installation and update file operations. Retain independent source-bound readback of the complete notice inventory.
- Remove only known empty directories left by direct candidate switching so macOS rollback followed by uninstall can remove the owned app without deleting foreign content.

- Reused prepared presentation revalidates the actual settings document and reports external edits or deletion as a conflict. Prepared-gallery evidence archives preserve raw executable modes across CI transport.

- Canceling an idle thumbnail preview releases its held gallery root so Close folder can be followed by relocation.

- Windows package startup waits for the expected portable presentation inside its existing deadline, retaining attributed root, settings identity and last UI observation on failure.

- Release staging verifies temporary draft assets through authenticated API identities and exact content hashes, then requires final public URLs after publication. Bounded read-after-write observation reconciles delayed or lost acknowledgements without blindly replaying mutations.
- Retain the exact candidate and publication static exports, inventories and matching gated records for independent readback, including candidate evidence when later publication fails.

- Documentation acceptance distinguishes same-document history events from completed replacement documents, including current-version reloads, preventing overlapping navigation in release gates.

### Process decisions

- 2026-11-01: Separate authenticated draft identity from final published URLs, retry only explicitly pending observations after one mutation within the existing qualification deadline, and preserve ownership, source, payload, canonical promotion and final URL checks. Retain both exact gated exports in always-uploaded workflow evidence; keep shipped product/versioned contracts and accepted native bytes unchanged.

- 2026-11-02: Keep Windows recipient networking denied while allowing only verified CI runner control-plane traffic and configured DNS. Retain firewall restoration intent before mutation and restore policy independently after forced test termination, before artifact upload. Keep offline prerequisite, functional and ownership checks. Serialize qualification per scope so a running package campaign retains its diagnostics without blocking independent corrected platform checks; release validation still joins one exact-source run.

- 2026-11-02: Elect bounded 4 GiB streamed native evidence transfers and 5 GiB evidence expansion after measuring the actual Windows archive. Keep smaller build-input and normal API bounds. Separate thirty-minute preparation from unchanged qualification deadlines; allow fifty minutes for the complete publication workflow.

- 2026-11-03: Publish v0.2.0 from the reviewed main source and its retained qualification artifacts, preserving accepted native package and corresponding-source bytes. Retain the exact candidate/publication exports and verify canonical downloads and deployed documentation independently.

- 2026-11-03: Check current documentation publication authority and version without requiring the historical v0.1.0 introduction sentence, so post-publication site acceptance covers v0.2.0 wording while retaining its canonical authority check.

- 2026-11-03: Bind guided recipient acceptance to canonical release metadata, direct or retained archive delivery, and exact acquired hashes instead of a historical launcher filename. Wait for enabled rendered native controls within the existing action budget before clicking them.

## [0.1.0]

First public product version. Actual publication and its timestamp are established by the matching verified GitHub Release; this entry alone does not announce package availability.

### Highlights

- Native local image/video browsing, metadata/sidecars, persistent and portable presentation, explicit Refresh, adaptive loading and optional thumbnail jobs.
- Full/Lite packages for the elected Windows x86_64, Ubuntu 24.04 x86_64 and macOS 15 Apple Silicon rows, with exact inventories, dependency notices, source identity and retained native qualification.
- Complete versioned product documentation and schemas, canonical verified release/download metadata and publication-gated latest documentation.
- Richer previews/autoplay/additional criteria and media editing are deferred for 0.1.0. Guided preparation that fetches recipient launchers follows the first verified release. Existing browsing and optional jobs remain available.

### Release preparation decisions

- 2026-10-31: Align the initial product, owned package/workspace locks and complete documentation/schema snapshot at 0.1.0. Preserve every 0.0.0 baseline byte, strict stored-version writer behavior, permanent no-signing policy and elected host/runtime evidence limits. Derive native matrix, preparation schemas, frontend defaults and qualification receipts from the elected version.
- 2026-10-31: Privately qualify the actual authored release snapshot before owner merge, separately from native assembly and controlled publication fixtures. Retain exact export/gate evidence, keep public selection on observed canonical releases, and capture documentation from a real earlier authored-source commit without requiring a self-referential revision. Product publication follows owner merge and trusted-main acceptance with unchanged native bytes.

- 2026-10-31: Retain bounded hidden supervisor startup diagnostics when a native update worker exits before its own receipt; keep exact job/exit/terminal matching and refuse stale administrative-extraction receipts. This diagnostic refinement follows observed hosted machine-update failure and does not weaken native acceptance.

## Pre-publication development history

The dated entries below retain their original development/candidate context before the initial public release. Later dated decisions supersede earlier implementation choices.

Native qualification and platform package candidates updated on 2026-10-31; product packages remain unpublished.

### Added

- Verified releases (2026-10-31): assemble retained ordinary Full/Lite packages, stage and independently read back GitHub Release assets, retain complete versioned documentation and require both candidate and observed-publication documentation gates before canonical/current selection. Add main-only manual execution, source-bound CI artifact validation, recoverable publication and exact static deployment with stale-selection refusal. Product version0.0.0 remains unpublished.
- Release decisions (2026-10-31): preserve accepted native bytes and permanent no-signing/no-notarization policy; derive publication from one observed canonical record. Keep capture origin, qualified native source and current renderer identity separate. Test future versions privately through the real renderer/browser and a controlled HTTP service.

- Recipient updates (2026-10-31): add explicit verified candidate replacement, durable process-interruption recovery and compatible rollback across elected Full/Lite packages. Preserve recipient media/settings/history, foreign content and shared runtimes; refuse incompatible state and changed ownership before destructive replacement.
- Update decisions (2026-10-31): use one small native transaction coordinator with MSI/dpkg retaining package ownership, receipt-aware macOS switching, private retained inputs and actual installed-state verification. Prepare distinct controlled ordinary package generations without inventing a public release or format migration. Expose finite read-only state compatibility and durable phase observations, preserving isolated hosted qualification and bounded review delivery.

- Dependency closure (2026-10-29): adopt formal BrandBuilder 3.1.1 with patched Pillow 13 and its separately published, exact canonical proof inventory. Preserve recovered verifier bytes, every pixel comparison and full manifest checks. Apply the exact upstream GLib iterator correction to the compatible GTK3 family with offline source provenance and an optimized Linux regression. Include maintained third-party path dependencies in recipient license inventories while keeping owned workspace crates separate.
- Qualification decisions (2026-10-29): require child-only nonce/PID proof for current native driver readiness, preserve unchanged historical measurement baselines through OS listener-PID verification, preserve bounded startup/measurement diagnostics and existing deadlines, and observe Linux application output through a finite, process-attributed PulseAudio monitor capture. Preserve trusted input, frame/clock progression, tone/silent PCM assertions and isolated hosted desktops. Keep advisory recognition distinct from corrected implementation and owner-merged manifest state.

- Linux packaging (2026-10-29): add ordinary release Full Debian and portable Lite tar.gz candidates, exact package/notice/mode identities, governed desktop icons, pre-ELF prerequisite guidance and real package-manager ownership/repeat/removal checks retaining galleries and recipient state. Reject empty display variables for GUI startup while preserving headless finite commands.
- Linux packaging decisions (2026-10-29): keep Ubuntu 24.04 x86_64 and system dpkg/APT transactions, derive shared-library dependencies from actual ELF and declare dynamic media plugins. Essential POSIX guards bind candidate bytes before unpack/removal, including half-installed transaction state and failed-upgrade/unwind protocols. Qualify ordinary candidates through an external isolated AT-SPI/X11/PulseAudio campaign; preserve existing instrumented core gates, source identities and 660/900/15-second accounting. Record unsigned/unpublished and prepared-host dependency evidence without claiming clean-machine provisioning.

- Dependency maintenance (2026-10-28): consolidate Ajv 8.20.0, Cheerio 1.2.0, Node 24 API declarations and TypeScript 6.0.3; remove deprecated compiler configuration without changing brand path resolution. Group compatible Dependabot updates and retain explicit toolchain/brand adapter compatibility bounds. Carry completed macOS package verification receipts forward after the owner merge.
- Fresh dependency scan (2026-10-28): update Next.js 16.4.3, Playwright 1.64.1, UUID 1.29.0, native WebDriver plugin 1.5.1, SHA-2 0.11.1, Base64 0.23.1 and rusqlite 0.41.0. Preserve exact workspace lockfile declarations. Reuse scope/runner-image Cargo cache hints across lockfile changes while retaining actual locked builds and native qualification.

- macOS release-profile Full DMG and portable Lite ZIP candidates, with a native scope-aware installer, exact signed bundle inventories and selective removal retaining galleries and user state. Candidates use ad-hoc signatures and remain unnotarized/unpublished.
- Packaging decisions (2026-10-28): preserve the elected macOS 15 Apple Silicon baseline, default user Applications/local command scope and explicitly elevated system scope. Verify ordinary candidates on an isolated hosted desktop using an external native observer. Known translocated Lite placement requires a selected gallery; external-volume galleries remain supported.

- Windows release-profile Full/Lite candidate packaging, scope-specific MSI installation with actual ownership checks, trusted prerequisite entrypoints, native installed/extracted journeys and selective removal that retains galleries and user state. Candidates remain unsigned and unpublished.
- Packaging decisions (2026-10-27): use standard Windows Installer transactions with explicit file/integration ownership, default user scope and a separately elevated machine entrypoint. Pin build/vendor inputs, keep shared Evergreen independent, and qualify ordinary recipient binaries on isolated hosted Windows. Correct native harness shutdown/profile/port diagnostics without weakening existing assertions.

- Native system-WebView qualification with an independent orientation/SDR/tone corpus, actual playback/seek/range/audio observations, native accessibility clients and isolated NVDA semantic speech evidence. Current-item changes gain a concise announcement, short/zoomed viewers retain reachable scrolling, coarse-input disclosures/cards retain minimum targets, and interrupted/read failures remain distinct from unavailable codecs.
- Initialize focused video sources after the viewer is connected and shown, with CORS/preload configured before source assignment. Native qualification distinguishes Mac WebM snapshot/buffer observations from media-element output and waits for every essential native accessible control.
- Qualification decisions (2026-10-27): reuse the embedded three-platform driver, distinguish native input/provider/speech evidence, preserve ordinary artifact hook exclusion and run all focus-changing tests on isolated CI desktops. Local qualification is explicitly headless; existing native gates remain mandatory remotely. Manual isolated diagnostics can reuse identified prior test artifacts, keeping their compiled source separate from the current harness and excluding those mixed-source results from final acceptance. Repository readiness prepares its pinned image-test dependency in the shared isolated Python environment before the qualification clock starts.

- Compiled Full/Lite identity, a six-row native platform/dependency policy and source-bound exploratory archives for Windows, Ubuntu and macOS. Define exact native roots, independent windows, wait-by-default and bounded acknowledged detach, typed process/discovery results and explicit unavailable preparation/installation providers.

- Session-scoped automatic loading with sustained pressure reduction, gradual recovery and portable Conservative/Standard overrides. Add repeatable native baseline/final operation, process-memory and separated footprint evidence without claiming unmeasured scale.

- Attributed JSON sidecar/index inspection with lossless numeric tokens, ordered duplicate members, bounded native reads, lazy nested information and portable summary-field choices. Sidecar-only Refresh preserves healthy playback.

- Incremental requested discovery, visible progress and gallery/viewer cancellation, retained incomplete observations, explicit folder recovery, globally ordered snapshots and stable page anchors.
- Discovery decisions (2026-10-24): one native worker and one newest pending request, handle-derived root/resource identity, direct-file traversal with explicit mounted-storage qualification boundaries, and normal-build exclusion of deterministic discovery barriers/failpoints.
- Runtime snapshot consumers now require sequence/discovery and item stale attribution. These unreleased baseline contract additions preserve product/schema/documentation version 0.0.0.

- Sparse portable gallery settings, machine-local remembered folder choices and recents, one precedence resolver, visible save destinations, field provenance, inheritance removal and temporary reset.
- Bundled SQLite history schema 1 with lossless native paths, 90-day activity expiry, 20 recent folders, row-only forgetting and conservative unsupported-store fallback.
- Dated state decisions (2026-10-24): preserve the flat user format, identify portable product/kind/format explicitly, coordinate bounded writes through held roots, and exclude only the current slice tasks and verification delivery records from source hashing so evidence finalization does not invalidate qualified code. All feature requirements, code, tests and contracts remain hashed.

- Redesigned the website with Next.js/Fumadocs, a composed gallery landing page, system/light/dark themes, pinned active contents, build-time Shiki highlighting with exact-source copy controls, described static Mermaid diagrams, and governed favicon/social metadata.
- Added responsive visual, accessibility and cold laboratory performance qualification for the website.

- Official GitHub Pages deployment at localmedia.gallery with verified ownership, DNS-only routing, HTTPS, exact qualified artifacts, live byte acceptance and recoverable provider reconciliation.
- Independent branded static website with complete versioned documentation, local search, retained source references, readable changelog and generic JSON Schema pages.
- Pinned hosted repository, Windows product and website qualification workflows, plus a separately elected automated Windows desktop path and exact source/artifact evidence.

- Public source repository, comprehensive GitHub labels/topics, private vulnerability reporting and an empty linked delivery Project with table/board views. Repository configuration is recorded in `.github/bootstrap.json`.

- Persistent global font-size presets: Default (100%, unchanged), Small (90%) and Smaller (80%), applied across application text without scaling media or control minimums. Existing user settings default to the current size.

- Bounded gallery pages, shared media-load admission, variable-height masonry with 12px gaps, compact collapsible controls, a scrolling-only position indicator and a focused viewer that suspends gallery media work.
- Immediate per-user view preferences in validated `settings.json`, including persistent information disclosure, atomic writes, conflict detection and non-destructive invalid-settings recovery.
- Working local Rust/Tauri gallery with bundled static Next.js UI, native folder selection and launch paths, current direct-file discovery, type filters, deterministic sorting, aspect-aware images, controlled video playback, item facts and keyboard navigation.
- Version-aligned readonly snapshot schema, session-scoped streaming with byte ranges and stale-resource cancellation, source-preservation/access tests, and Windows native acceptance using twelve synthetic media candidates.
- Hidden local build, fixture, brand-proof and qualification tooling with separate prerequisite/qualification accounting and a feature-gated native automation driver excluded from normal builds.
- Local Git foundation on main, authentic Spec Kit 1.0.8 Codex integration, constitution 1.0.0, versioned Markdown documentation and an internal discovery agenda.
- Dependency-free Node maintainer commands with text/link/version/integration checks and brand importer regression tests.
- Verified import of the supplied Local Media Gallery brand 1.0.0 / BrandBuilder 3.1.0 candidate, with recorded hashes and publication status, offline verification and a manual official-release updater.
- Complete v0.0.0 technical specification: twelve contract chapters, an index with thirteen open-decision groups, a glossary, refreshed brand guidance and a behavioral acceptance matrix.
- Documentation checks for the approved chapter set, requirement families, decision references, Markdown structure and local links/fragments.
- Internal Spec Kit specification for the first working gallery, proposed behavior defaults and small-fixture functional acceptance coverage.

- 2026-10-27: Explicit local/portable PNG thumbnail previews and cancellable image/video jobs, selected hash-bound FFmpeg, full-source cache validation, no-clobber owned publication, original-media fallback and explicit owned cleanup. Add bounded process diagnostics with described explicit export, typed failure/recovery categories and byte-preserved invalid/future state. Native proof now exercises actual preparation as well as launch contracts.

### Changed

- Progress publication and profile reads no longer hold discovery control authority. A separate state commit gate preserves write-before-retirement ordering while Cancel, snapshots and new requests remain responsive; Close waits asynchronously only for an admitted write.

- Reduced fine-pointer desktop buttons, inputs and selects to compact 32px controls with quieter action borders after owner feedback; coarse or mixed pointer capability retains at least 44px targets. Long folder labels truncate within the 48px toolbar; a full-width 12px media canvas and quieter ghost actions leave more room for content.
- Directory discovery now runs only when opening a gallery or selecting Refresh. Removed automatic watchers, periodic reconciliation and collection-snapshot polling. Future automatic refresh remains an advanced feature that defaults off.
- Focused information starts collapsed, expands by resizing the asset canvas and retains playback and disclosure state. Sorting/filtering apply before pagination, and viewer navigation crosses page boundaries.
- Reconciled official documentation, preference schema, native acceptance and source-provenance finalization with the current browsing and persistence contracts.
- Tailored imported contribution, security, release and issue guidance to this project, removing inherited application, platform, schema and website claims.

### Decisions

- 2026-10-21: Keep application and documentation-site architecture open for owner brainstorming. Node is maintenance tooling only. Do not create a remote repository or publish during local setup. Adopt constitution 1.0.0 from the owner directives without selecting product technologies.
- 2026-10-21: Record the owner's Windows/Linux/macOS platform requirement, on-demand and portable launch models, install-free sharing, optional thumbnail and cross-platform gallery preparation, limited initial editing, typical scale of thousands, installed settings in AppData and native self-installation with collision detection. Select Next.js for documentation; keep the application host and framework open. Record remembered-location SQLite state and its decay policy as a proposed direction without adopting an unapproved expiry constant.
- 2026-10-21: Select the Rust/Tauri direction with a static Next.js interface. Distinguish a full installation with an honest dependency footprint from lightweight, on-demand Lite binaries for browsing and sharing. Allow platform installers, including Windows MSI, superseding the earlier MSI restriction. Remove the proposed obligation for every Lite copy to carry a complete clean-machine runtime bundle. Application implementation remains pending.
- 2026-10-21: Author the approved v0.0.0 specification before product implementation. Define an independent Next.js landing page and release-versioned documentation with retained version selection, rebuild/check requirements and aligned application-schema versioning. Keep unresolved product decisions explicit and retain the local-only publication boundary.
- 2026-10-21: Specify the first working gallery locally before implementation. The owner selected Windows-first native validation while retaining Windows/Linux/macOS product targets, and rejected the proposed 1,000-image test. Propose a small representative fixture without a bulk-media or synthetic stress prerequisite; performance at thousands remains unverified.
- 2026-10-22: Execute the owner-authorized local gallery slice autonomously. Adopt a capability-relative readonly Rust core, an ephemeral IPv4-loopback media transport, bundled static Next.js/Tauri presentation, session-only controls, direct-file discovery without linked descendants, and Draft 2020-12 owned snapshot schema at version 0.0.0. Add Close folder to release Windows root handles before relocation. Pin native/JavaScript build dependencies, exact offline BrandBuilder recovery and compatible proof tools; keep governed brand bytes unchanged. Defer Linux/macOS runtime qualification, persistent state, sidecars, thumbnails, installers/Lite packages and both website surfaces. Create no remote, push, tag or publication.

- 2026-10-22: Execute the responsive gallery slice locally under owner-authorized autopilot. Replace automatic discovery with explicit open/Refresh and remove the unused filesystem-notification dependency. Keep page sizes 24/48/96 (default 48), shared gallery media admission at four, shortest-column packing with 12px gaps, compact controls and no gallery media behind the focused viewer. Persist global view preferences immediately in native per-user format-1 settings; keep information collapsed on first use and preserve the active asset during disclosure changes. Preserve malformed/future settings and compatible unknown fields; reject stale writes. Update qualification fixtures and current-slice evidence exclusions while retaining historical evidence. Windows maintainer children use an ignored workspace temporary directory for reproducible local fixture permissions. These process changes do not introduce a bulk-media gate, change the Windows-first native verification scope or authorize publication.

- 2026-10-22: Refine the responsive gallery interface after the owner observed oversized native controls. Apply a product-scoped 32px fine-pointer minimum with existing 4px/8px spacing,8px radius and 16px readable type/icons; retain at least 44px for coarse/mixed pointer capability. This explicitly overrides the pinned 44px control invariant for precise desktop input because the delivered adapter exposes no compact-density prop. Keep governed kit bytes and enforcement unchanged, record local density and disclosure-ARIA capability gaps, and update native geometry acceptance. Keep AppFrame as the sole scroll/inset/focus owner while using a full-width 12px product media canvas instead of reading gutters. No upstream submission or publication is authorized.
- 2026-10-22: Add optional-on-read `fontScale` to the current settings format with a default of 100, preserving prior preference files. Scale inherited body text while retaining the root rem baseline, existing media geometry and governed brand bytes. Extend small-fixture native qualification for text ratios, geometry, persistence and default restoration; move current evidence exclusions to this slice. Keep all work local.
- 2026-10-22: Authorize first public source publication to `shruggietech/local-media-gallery`. Review tracked history and ignore rules, publish the existing development history, establish GitHub tracking and retain product-package/site releases as separate work.
- 2026-10-23: Use a separate Next.js static website, build-time Markdown-it/code highlighting, docs-only Mermaid and a validated retained-version manifest. Keep historical reference bytes snapshot-owned and require explicit dated material corrections. Hosted Windows build evidence remains distinct from interactive native acceptance. Qualification now records failed/timed-out steps and enforces child deadlines before its finalization reserve. Native keyboard automation confirms process-scoped foreground activation before sending input.
- 2026-10-23: Publish the existing checked static website through a pinned OIDC Pages job gated by repository, Windows product and website qualification. Reuse the owned Cloudflare registration/zone, retain organization verification TXT and preserve unrelated DNS, registrar settings and DNSSEC. Serialize production deployment, reject retired revisions and restrict the authorized pre-merge bootstrap to its exact environment ref. Keep rollback snapshots private and verify live bytes against qualified source identity; product-release promotion remains separate.
- 2026-10-23: Distinguish permanent website unbinding from a documented certificate-provisioning retry of the same organization-verified hostname. The retry preserves domain ownership TXT, DNS and the deployed site with verified restoration; permanent retirement and rollback retain DNS withdrawal.
- 2026-10-23: Adopt the owner-selected Next.js/Fumadocs/Shiki website stack with the existing inert Markdown adapter and static Pages export. Render described themed Mermaid SVG during preparation rather than shipping its runtime. Retain governed AppFrame scrolling, use native modal compact navigation, and scope framework CSS to the required layouts. Verify browser readiness before SVG preparation and retain hosted visual, accessibility and cold laboratory performance evidence.
- 2026-10-23: Correct the Windows native qualification helper to recognize completed folder pickers whose HWND remains alive while hidden; retain exact selected-directory and subsequent media-refresh assertions.

- 2026-10-25: Keep metadata observation revisions separate from media identity, observe direct JSON during requested discovery and demand-read only focused expanded information. Use an ordered bounded lexical tree and quoted source/number text rather than map-based JSON conversion. Define explicit filename/index precedence, duplicate/encoding/resource policies and source-role/typed field selectors through the existing settings resolver, with lossless native-component identifiers for non-Unicode index filenames. Add owned metadata schemas, native/WebView regressions and normal-build test-hook exclusion; retain version 0.0.0 and existing package/platform qualification boundaries.

- 2026-10-25: Measure the preserved qualified native baseline before loading-policy changes. Retain the four-preparation ceiling, add finite tiers, bounded latency/frame/failure evidence and held-work pressure, and persist only deliberate loadingMode through the existing resolver. Keep calibration above page/viewer lifetimes, retire stale/hidden work, preserve healthy playback and repair exceptional queue cleanup accounting. Share media-response permits per engine and expose only a native-test counter action. Elect one shared native measurement harness and hidden persistent process observer, with explicit process-cold versus OS-cache uncertainty, endpoint memory and unpublished package footprints. Qualification includes final measurement and excludes only current-slice tasks, verification and measurement receipt files from source hashing; normative tuning remains in hashed contracts/research/code. no bulk-media gate, new dependency or product release is introduced.

- 2026-10-25: Resolve the initial Full/Lite platform, capability and launch contracts without treating proof archives as final installers. Keep shared browsing and all four settings destinations, distinct compiled bundle identifiers with existing shared host-local state, explicit native root precedence, and operation-owned session attribution. Elect Windows x64, Ubuntu 24.04 x64 and macOS 15 arm64 native CLI/archive proofs, retaining all other architecture/GUI/media/installation limits. Separate acknowledgement, UI lifetime and discovery outcomes; bound detach receipts and preserve unknown child lifetime after timeout. Hash normative platform/source contracts and exclude only current delivery receipts.

- 2026-10-25: Native platform CI exposed filesystem-specific test assumptions, PNG compression-only drift in isolated brand comparison images and inherited descriptor retention of state locks. Preserve exact native-path codec coverage and real grant/metadata assertions on each filesystem. Require exact comparison mode/dimensions/pixels before retaining pinned PNG bytes while running the unchanged verifier and manifest checks. Explicitly release user, portable and history coordination locks on every operation return so fork/dup descriptors cannot extend completed lock ownership; retain immediate contention behavior and all existing state tests.

### Changed

- Packaging readiness (2026-10-30): fetch the complete locked Cargo source graph before offline metadata/notices and expensive builds, fail on unavailable source directories, and retain actual fresh/partial source-store evidence. Preserve target-filtered notice scope and all native/integrity checks.
- Delivery policy (2026-10-30): remove project signing commands and signature-resource gates. Use complete inventory/hash/mode/ownership authority, preserve ordinary native compiler metadata, report actual quarantine assessments, and make no signing/notarization credential a release prerequisite. Historical receipts remain unchanged.
- Maintenance inputs (2026-10-30): update parser to8.72.1 and Lucide to1.62.0 with exact manifest/lock declarations; enforce declaration consistency and key Cargo cache snapshots by source identity while retaining compiler validation and unconditional qualification.

Documentation correction 2026-12-04, v0.4.6: Remove outdated pre-publication wording from the published installation guide. Previous digest be2d9f079b9606c89a4b9e54b6ca64707863911ccafc30173e5517b7a3ec3caf; corrected digest 0e7169fa721a18456bc6babaedf77550fb146d3c4446922293f989b8f5ed7fed.
