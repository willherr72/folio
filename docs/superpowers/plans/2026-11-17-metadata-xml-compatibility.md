# Custom XML metadata compatibility implementation plan

Required: superpowers:executing-plans inline, existing isolated worktree.
Spec: docs/superpowers/specs/2026-11-17-metadata-xml-compatibility-design.md
Baseline: 011118504025b3fb03c9816b97f984bd03c1f41f.

## Task 1: source-preserving XML validation

Files: src-tauri/src/document_metadata_xml.rs and its test file;
src-tauri/src/document_metadata_tests.rs; src-tauri/tests/document_metadata.rs.

- Add failing custom-root preservation, wide-encoding, claim-filtering,
  strict property-editing, malformed/budget/cancellation and graph-copy tests.
- Add plain/tagged compressed metadata Save/reopen regression and public native
  output capture. Observe targeted RED before changing implementation.
- Separate generic XML parse from XMP-root admission; use the latter only for
  normalized property editing. Keep filtering/revalidation and all limits.
- Run targeted GREEN, complete library correctness and affected ordinary optimized
  integration gates with one Cargo job and immutable captured inputs.

## Task 2: actual output and editing acceptance

Files: new artifacts/metadata-xml-compatibility-20261117 helpers/receipts;
scoped user documentation.

- Independently audit native saved outputs, metadata bytes/claims, graph/text,
  nonempty tag structure and full-page pixels with actual corruption controls.
- Qualify unchanged frontend source or run affected tests if necessary; normal
  production-assets optimized GUI/CLI build, fresh source/native input binding.
- Actual Windows legacy shared-form duplicate, existing text and paragraph edits,
  history, Save/reopen; tagged Save and property inspection/removal semantics.
  Preserve public originals and verify all saved outputs independently.
- One fresh final component review; resolve Important/Critical findings in one
  TDD pass without re-review. Reconcile exact evidence and limitations, locally
  commit scoped changes; preserve main, old packages/launcher/evidence and pycs.

Review focus: unknown-root byte preservation, property-editing strictness,
namespace spoofing/claim filtering, invalid-root refusal, resource/cancellation
limits, local/import alias ownership, both Save routes, actual saved outputs.

Completed with the recorded route distinction: complete-source graph retention
keeps opaque original metadata, while recomposition validates/filters it. Current
library and optimized gates, fresh GUI/CLI, actual editing/Save workflows,
source-derived output audits and one final review passed. Review requested no
product correction. See docs/metadata-preservation.md for exact counts, provenance
qualifications and open broader-quality limits. No remote/package promotion.
