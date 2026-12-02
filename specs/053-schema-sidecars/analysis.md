# S053 Consistency analysis

| Requirement | Task | Evidence |
| --- | --- | --- |
| Self-enrolling bundled schemas | T001, T004 | Compile discovered schemas and reject unbundled references |
| Adjacent validated JSON | T002, T004 | Endpoint tests for declared filenames, lookup precedence, fallback, and rejected inputs |
| Optional raw disclosures and legacy preservation | T003, T004 | Browser regression covers both schemas and MakeIndex together |
| Separate viewer issues | T005 | Four GitHub issues |

Full-name patterns distinguish media files that share a stem. Base-name
patterns can match files that share the same stem in one directory. The
bundled schemas declare which filename takes precedence, and the viewer
only displays an instance that passes validation. Schema validation never
fetches resources from the network.
