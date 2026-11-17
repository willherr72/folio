# Faster native page enumeration

Continue the existing autonomous Folio goal by reducing the time to open an
immutable source after an edit, while preserving document geometry, annotation
ownership, permissions, and saved bytes.

## Evidence and choice

`artifacts/text-refresh-attribution-20261117/native-attribution.json` attributes
the current seven-edit workload. Whole-source page admission is a significant
part of publication. The current loop loads every native page to read geometry
and look for importable annotations, including documents with no annotations.
The vendored PDFium wrapper exposes `PdfPages::page_size()` specifically to read
dimensions without loading page content. A read-only native probe matched the
existing bounding-box/rotation dimensions on the dense fixture, a 36-page
rotation/crop/UserUnit matrix, and the counterrotated reader fixture.

Three approaches were considered. Reusing old page information would require
new authority across source versions and careful duplicate-page mapping. Skipping
annotation work based on native count queries still requires loading every page.
The selected approach uses a bounded raw proof of a canonical annotation-free
page tree, followed by native page-size queries. It introduces no persistent
models or cross-version metadata authority. This is an implementation choice
under the user's standing autonomous authorization.

## Required behavior

- An eligible immutable source obtains the same displayed raw dimensions and
  empty overlays through native page-size queries. Existing physical-unit scaling
  and security checks remain in their current locations.
- Eligibility requires a bounded, unambiguous page-tree mapping that agrees with
  the native count. Reuse the existing canonical tree proof rather than inventing
  a second interpretation of indirect types, parents, counts, or detached pages.
- Decline the optimization for annotation-bearing pages/tree nodes, AcroForm/XFA
  catalogs, unresolved or aliased tree references, malformed metadata, unsupported
  sizes, and proof-budget failures. Any uncertainty runs the existing full
  loading/import path; a failed optional probe must not become a permanent error.
- Keep current annotation import, portable overlay recognition, appearance and
  resource preservation, registration rollback, and native ownership unchanged.
- Use existing bounded request-local parsing where compatible; no new loader
  policy, dependency, retained document cache, or public API is needed.
- Raw proof alone grants no permission to edit, copy, save, traverse forms, or
  mutate a page. Rendering and all edit/publication checks remain in place.

## Limits and acceptance

This is an enumeration optimization, not a parity or release claim. The full
publication graph still needs independent verification. Existing protected,
annotated, rotated, scaled, and recovery cases must retain their behavior.
Validate actual opening and consecutive edits in a normal optimized GUI build,
including save/reopen and an annotation-bearing fallback case. Compare saved
outputs independently. Measure complete editing sessions as well as the focused
native phase; do not extrapolate diagnostic timings into GUI improvements.
Preserve accepted packages, selected launcher, main, originals, and unrelated
working-tree changes.
