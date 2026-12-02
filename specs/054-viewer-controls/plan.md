# S054 Implementation plan

## Summary

Move viewer actions to the header and align gallery navigation and the
video seek buttons with the media column. Reuse existing browser
video controls, application buttons, and media behavior.

## Technical context

The portable application embeds the viewer web UI. React components
own the dialog, media, actions, and keyboard behavior. The CSS grid
already assigns media and Details to separate areas. Add the controls
to the media area so alignment follows its existing width as Details
opens or stacks below the media. Reuse the existing portable browser
harness for Windows Edge and Ubuntu Chrome.

## Constitution check

The plan implements the two approved issues with existing viewer
markup, project control styles, and browser media controls. The
application contract and distribution stay unchanged. Qualification
uses the existing GitHub jobs, with browser evidence from the extracted
archives. The user owns merge after reviews and checks. Keep versioned
documentation snapshots intact and record the change in the changelog.

## Design decisions

1. Keep the filename as the dialog's accessible title. Let the title
   truncate in the header, with a fixed group for existing Favorite,
   Details, and Close buttons.
2. Place the stage and navigation in the same column. Center the
   gallery navigation within that column, independent of Details width.
   Preserve the stage's zoom and overflow behavior.
3. Retain native video chrome for standard playback controls. Put the
   existing seek buttons in a centered group next to video playback
   and visually separate from item navigation.
4. Preserve navigation labels, IDs, media behavior, and focus return.
   Account for native disclosure summaries when calculating this
   viewer's tab cycle.

## Source and qualification

- `apps/portable/web/components/Viewer.tsx` and
  `apps/portable/web/app/globals.css` define the viewer layout.
- The shared dialog focus helper may need native summary handling to
  preserve keyboard containment.
- Extend the existing packaged browser harness. Check image and video
  navigation, Details open and closed, long filenames, broad and narrow
  widths, native playback and seek actions, and keyboard containment
  and focus return.
- Run the established Windows, Ubuntu, and site qualification on GitHub.
  Link the exact commit's results in the PR.
