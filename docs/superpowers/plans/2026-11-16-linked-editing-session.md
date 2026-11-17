# Linked Editing Session Verification Plan

> Required: use superpowers:executing-plans inline in the existing isolated worktree.

**Goal:** Verify existing-text/paragraph editing, page-copy ownership, reader links,
dirty tabs and recovery together on actual Windows.
**Architecture:** Owned public inputs and a fixed candidate feed an ordinary
Windows/CDP workflow. Independent pypdf/MuPDF checks derive expected content and
navigation from the originals and explicit edits. Actual durable recovery data is
restored without its original input paths.
**Tech Stack:** Existing Rust/Tauri GUI, Playwright, PowerShell, pypdf and MuPDF.
**Spec:** docs/superpowers/specs/2026-11-16-linked-editing-session-design.md

## Global constraints

Baseline eeb0aeb; preserve main, packages/launcher, evidence and two existing pycs.
No new private inputs, clipboard, external launches, dependency/version changes
or destructive cleanup. Native/frontend/build/UI serial; one Cargo job,
two frontend workers/default5000ms. Only owned attempt processes/files may move
or stop. No source changes during guarded execution. One final qualification
review, one Important/Critical correction pass, no re-review or implementer agents.

## Review focus

1. After source replacement, a duplicate self-link still targets that copy.
2. An inactive dirty tab retains content/links despite equal original bytes.
3. Preview Cancel and link navigation do not consume editing history.
4. Recovery evidence represents the final dirty sources, not an older checkpoint.
5. Pixel/graph controls cannot accept corruption due to masks derived from output.

## Task 1: Inputs and independent expectations

Files: new artifacts/linked-editing-session-20261116/{prepare.py,verify.py},
plus a plan-owned ledger. Public plain links are authored locally; the shared
widget input is copied from the existing authored occurrence fixture.

- [x] Verify baseline HEAD, exact candidate/source/native inputs and no active work.
- [x] Create fresh attempt input copies and SHA-256 identities; inspect intended
  text, frames, links, names, bookmarks and form topology independently.
- [x] Define text/paragraph replacements and per-save page order/rotation.
- [x] Prepare source-authored pixel/text references and actual mutation controls.

## Task 2: Actual editing, reading and restoration

Files: new artifacts/linked-editing-session-20261116/{session.mjs,restore.mjs,
run.ps1}. Reuse the existing owned-process/native-dialog helpers; no product hooks
or direct mutation IPC in acceptance.

- [x] Open each pair of inputs, make different page arrangements and keep the
  second tab dirty. Record a durable baseline for its content/source ownership.
- [x] On the selected duplicate, perform text edit, paragraph preview/Cancel and
  paragraph Apply. Follow direct/named/self links, Undo/Redo, and save each state.
- [x] Verify unchanged copy/other tab, field answers where present, and reading
  history/dirty status. Rotate the edited copy and validate a final dirty checkpoint.
- [x] Stop only the owned process; preserve/withhold only owned input copies.
  Restore both drafts from actual sealed data into a fresh profile, follow links,
  save/reopen and verify re-editing. Independently audit all outputs and controls.
- [x] If a product failure appears, record a ruling, reproduce/test/fix it, and
  run required affected checks plus a fresh candidate and actual workflow.

## Task 3: Final review and checkpoint

- [x] One fresh review of the new qualification/oracles and any actual product
  delta. Resolve Important/Critical findings in one TDD pass; retain Minor gaps.
- [x] Reconcile raw evidence/helper/source/candidate identities and limits.
  Document actual coverage, locally commit scoped changes, and keep the broad
  goal active. Do not promote a package/launcher or merge/push automatically.

Completion is bounded by docs/linked-editing-session.md and the recorded review
dispositions. No product fix was made; the opening stall remains unclassified.
The explicit four-file reopen/first-copy link suffix passed outside the frozen
review; paragraph Undo retains saved-output rather than separate UI-link coverage.
