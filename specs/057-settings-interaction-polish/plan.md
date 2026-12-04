# S057 implementation plan

## Summary

Move Settings into a centered modal and update the placement of its
controls. Set one compact text size for notices and sidecar JSON, then
check the final clickable targets for consistent cursor feedback.

## Technical context

The portable Next.js UI runs in the supported installed browser
and uses governed brand controls. Go serves licenses and sidecar text and
coordinates shutdown. This slice works in the portable client
components and styles, preserving service, data, and launcher
contracts.

## Constitution check

The slice covers the three approved issues with existing controls and
qualification infrastructure. Use the delivered brand tokens and
components for destructiveness, focus, spacing, and motion. Import
governed changes through the brand updater if upstream changes become
necessary. Retain the existing portable browser, package, and
publication boundaries. Finish through authorized PR creation and
hosted evidence, with merge reserved for the owner.

## Implementation order

1. Establish the final Settings trigger position and modal header,
   scrolling body, and footer. Use an app-owned native dialog following FolderDialog's
   existing modal pattern. Keep the AppFrame and governed controls,
   and reuse the original shutdown handler and settings state.
2. Apply one app-owned compact relative text size to License notices
   and sidecar JSON. Keep existing contents, formatting, scrollable
   regions, and focus behavior. Validate the changed selectors at
   the released and enlarged text sizes.
3. Audit final controls across the portable surfaces. Add narrow
   cursor rules to app-owned clickable elements and preserve
   specialized cursor states and existing activation behavior.
4. Update the packaged Settings, sidecar, media, and native launch
   probes that rely on the old arrangement or Quit label. Exercise
   wide and narrow layouts, motion modes, keyboard, enlarged text,
   hover targets, downloads, and actual quit. Record the change in
   the unreleased changelog.

## Source scope

- Settings and toolbar behavior in
  `apps/portable/web/components/App.tsx` and
  `apps/portable/web/components/Toolbar.tsx`, with composition in
  `apps/portable/web/components/SettingsDialog.tsx`.
- Portable styling in `apps/portable/web/app/globals.css`, informed
  by the delivered `brand/kit/web/components.css` and
  `brand/kit/enforcement/IMPLEMENTATION.md`.
- Existing qualification in `apps/portable/verify-sidecars.mjs`,
  `apps/portable/smoke.mjs`, `apps/portable/verify-media.mjs`,
  `apps/portable/verify-linux-launch.mjs`, and
  `apps/portable/verify-windows-launch.ps1`.

## Qualification and handoff

Run GitHub Qualification on the exact PR head for packaged Windows
Edge, Ubuntu Chrome, repository checks, and site checks. Retain the
existing portable verification coverage. Record hosted evidence and
review outcomes in the PR, resolve every finding within two review
rounds, and request the owner's final review and merge.
