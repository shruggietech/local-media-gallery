# S053 Schema-validated portable sidecars

## User story

When opening Details for a gallery item, users can read the original JSON
from recognized adjacent sidecars. Each available sidecar has a named,
collapsed section. Missing and invalid sidecars have no section.

## Requirements

- Bundle JSON Schema documents found in `apps/portable/sidecar-schemas/`.
  Discover new `<type>.schema.json` files without editing a registry.
- Read ordered filenames from each schema's optional `x-sidecar.patterns`.
  Expand `<Name>` to the complete media filename and `<BaseName>` to the
  filename with its last extension removed. For `photo.webp`, try
  `photo.AI.json` then `photo.webp_AI.json` for AI, and
  `photo.webp_Nastia.json` then `photo.Nastia.json` for Nastia.
- Use the first valid file for each schema. For a schema without naming
  annotations, keep the full media filename plus the schema-derived suffix.
  Validate against the bundled Draft 2020-12 definitions and keep validation
  offline.
- Render the raw JSON for each validated sidecar. Preserve the existing
  MakeIndex original filename and Advanced ExifTool display.
- Reject malformed or unrelated files. Inspect only adjacent regular files
  through the gallery's existing path and size checks.
- Qualify automatic enrollment, valid and invalid sidecars, the legacy
  response, and the Details disclosure behavior. Keep publication separate.
