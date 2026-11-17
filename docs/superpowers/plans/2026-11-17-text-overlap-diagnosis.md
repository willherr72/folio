# Text overlap diagnosis implementation plan

> Execute inline using superpowers:executing-plans; one final fresh review.

**Goal:** Report real text collisions accurately and retain a working paragraph
recovery route without weakening any text publication guard.
**Architecture:** Separate edited-run style/object-count admission from
unselected-run equality; retain the latter after concrete geometry refusals.
**Tech Stack:** Existing Rust/PDFium/lopdf, ordinary optimized integration tests,
normal optimized GUI/CLI, private original-producer and independent-reader checks.
**Spec:** docs/superpowers/specs/2026-11-17-text-overlap-diagnosis-design.md
**Base:** ea5f33f085549b3ddbdf138aa2b5ab498833a929

## Global constraints

Keep every existing refusal/publication guard and unchanged original source.
No auto-expansion of the selected content, silent font change or overlap admission.
Preserve old archives, launcher, main, workspaces, two dirty pycs and clipboard
quarantine. Private quiz inputs/outputs stay outside repository/public evidence.
No dependency/version change. Serial native builds; no relaxed test deadlines.

## Review focus

- A source neighbor whose extracted text changes when glyphs overlap.
- Crop/rotations and real changed style or object membership still refuse.
- Non-colliding edits cannot bypass unselected-text or raster equality checks.
- Paragraph recovery keeps the typed draft and source formatting.
- Private producer evidence is scoped; authored fixtures provide public repros.

### Task 1: correct native diagnostic order

**Files:** src-tauri/src/text_edit.rs, src-tauri/tests/text_edit.rs,
docs/existing-text-editing.md; this spec/plan and local diagnostic artifacts.
**Interfaces:** replace_transaction_text retains its result/error shape;
legacy root and complete-source occurrence paths share the unchanged guards.

- [ ] Add an authored duplicate-glyph overlap regression covering root and
  occurrence transactions and rotations, plus unchanged source and shortening.
  Run it first. Expected: old generic error fails the precise overlap assertion.
- [ ] Separate selected-style/count from neighbor equality, retain all checks
  and add paragraph recovery guidance. Run the complete affected integration
  targets. Expected: regression and existing refusal/positive controls pass.
- [ ] Document recovery without a package acceptance claim; commit the source
  change after green affected tests. Expected: only scoped files committed.

### Task 2: compiled producer and paragraph recovery acceptance

**Files:** artifacts/text-overlap-diagnosis-20261117 qualified source/build/runtime
receipts, authored saved-output audits, private original-quiz summary and review.
**Interfaces:** consumes Task1 source and fresh normal optimized GUI/CLI; yields
actual candidate behavior, not a reused 0.59 package result.

- [ ] Build a source-bound normal optimized candidate; run authored CLI error
  and successful-edit/re-edit controls and real desktop draft-to-paragraph flow.
  Expected: concrete overlap, retained draft, checked reflow, save/reopen.
- [ ] Recheck all three original quiz refusals privately and recover using
  paragraph editing; independently check exact text and unaffected page content.
  Expected: precise current-candidate failures and successful bounded recovery.
- [ ] Reconcile inputs/outputs, obtain one final fresh review, correct Important
  findings once using RED/GREEN, record limits and local completion. Expected:
  verified product progress, no archive/launcher/main change, broad goal active.
