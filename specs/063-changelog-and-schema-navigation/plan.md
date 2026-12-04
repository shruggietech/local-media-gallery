# S063 implementation plan

**Spec** [Changelog and schema navigation](spec.md)

## Technical context

The static Next.js site already renders changelog headings with stable IDs,
and versioned schemas have stable pointer-derived IDs. The site checks
validate links, fragments, and exact raw files. Keep both navigation changes
in the existing reference renderer and browser qualification.

## Design

1. Derive the changelog jump and concise release outline from its generated
   heading list. Use native links and an expandable older-version list.
2. Render application and release-record schema groups with named native
   disclosures. Open the root and leave nested groups closed. Preserve
   versioned routes, pointer IDs, reference links and data.
3. Add a small schema-page enhancement to reveal a targeted disclosure and
   its ancestors on fragment navigation. Keep scope inside its schema tree.
4. Extend the existing Playwright campaign to verify keyboard interaction,
   stable fragment navigation and raw sources on desktop and mobile for both
   GitHub exports.

## Constitution check

This slice adds no runtime service, dependency, release policy, schema
contract, or native gallery behavior. The established workflow verifies
all affected checks on GitHub. The reviewed PR stays open for owner merge.
