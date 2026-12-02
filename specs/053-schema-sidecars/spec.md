# S053 Schema-validated portable sidecars

## User story

When opening Details for a gallery item, users can read the original JSON
from recognized adjacent sidecars. Each available sidecar has a named,
collapsed section. Missing and invalid sidecars have no section.

## Requirements

- Bundle JSON Schema documents found in `apps/portable/sidecar-schemas/`.
  Discover new `<type>.schema.json` files without editing a registry.
- Recognize the full media filename followed by `_Nastia.json` or
  `_AI.json`, using the same filename rule for new schemas. Validate against
  the bundled Draft 2020-12 definitions. Keep validation offline.
- Render the raw JSON for each validated sidecar. Preserve the existing
  MakeIndex original filename and Advanced ExifTool display.
- Reject malformed or unrelated files. Inspect only adjacent regular files
  through the gallery's existing path and size checks.
- Qualify automatic enrollment, valid and invalid sidecars, the legacy
  response, and the Details disclosure behavior. Keep publication separate.
