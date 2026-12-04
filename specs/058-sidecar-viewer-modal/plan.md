# S058 implementation plan

## Summary

Keep candidate discovery in the portable Go app. Move sidecar reading from
inline Details accordions to one native dialog that uses Settings geometry.
Bundle a small JSON grammar, format from tokens, and preserve the original
source for clipboard and plain-text reading.

## Technical context

- Go portable server selects and validates bounded adjacent UTF-8 sidecars.
- React frontend uses native dialogs, brand controls, and semantic color tokens.
- Packaged regression runs on hosted Windows Edge and Ubuntu Chrome.

## Constitution check

The approved issue defines the scope. Data remains read-only, and clipboard
actions require a user gesture. Keep branded controls and current packaging.
CI and browser qualification run on GitHub. Push and PR publication are
authorized. Final squash merge stays with the owner.

## Implementation sequence

1. Return selected file identity and source from the existing Details lookup.
   Associate the ExifTool projection with its selected Meta file. Keep the
   original filename as a separate fact.
2. Add the Sidecar files section, shared-size dialog, fixed header, clipboard
   actions, scroll area, and focus and dismissal behavior.
3. Integrate bundled JSON highlighting, whitespace-only formatting, nested
   folding, small unwrapped text and plain original-source fallback.
4. Adapt backend fixtures and the existing packaged regression. Record user
   changes in the unreleased changelog. Publish one PR and resolve hosted CI
   and review findings within the authorized two-round cap.
