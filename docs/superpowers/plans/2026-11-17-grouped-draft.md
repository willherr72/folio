# Grouped Text Draft Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans inline.

**Goal:** Preserve source-bound replacements through grouped selection and back.
**Architecture:** Keep the single-run editor mounted but suspended; map its immutable
draft to exact native group text, retaining a current checked draft for retries.
**Tech Stack:**React/TypeScript, Vitest, normal Windows/Tauri desktop acceptance.
**Spec:**docs/superpowers/specs/2026-11-17-grouped-draft-design.md
**Base:**cdc73a21f55812e1d0c7db14782b5e7f4148ab93

## Global Constraints

- Standing autonomous authorization; existing isolated worktree, inline execution.
- Preserve native group/font/permission/layout/publication guards and source files.
- Exactly one visible modal; Back restores the original text/caret without Apply.
- Preserve original-font group limits; selected substitute intent cannot disappear.
- Fresh expanded source/shared guards before build, serial Cargo work.
- Preserve old packages/main/launcher/private originals/two dirty pycs.
- One final review and one Important correction pass; no re-review or publication.

## Review Focus

- Repeated identical pieces must map by selected anchor identity, not substring.
- Native response/cached runs cannot mutate retained drafts or change membership.
- Back/cancel/unmount during delayed checks must not restore stale source state.
- Suspended editor must not trap focus, submit, or prematurely release fonts.
- Original-font choice and grouped Apply/Undo must retain the established limits.

### Task1: Reproduce draft loss and add checked mapping

**Files:**src/editor/group-draft.ts, tests/group-draft.test.ts,
tests/text-edit-app.test.tsx, tests/existing-text-dialog.test.tsx.
**Interfaces:**owned group preview; exact anchor draft -> replacement/range.

- [x] App/dialog regressions reproduce typed replacement loss and absent Back.
- [x] Mapping tests cover repeated text, sourceText versus reader separators,
  ownership mismatch, missing/duplicate members and unaltered Unicode/whitespace.
- [x] Implement bounded exact mapping and immutable preview ownership.

### Task2: Integrate suspended original editor and retry-safe group draft

**Files:**src/App.tsx, src/components/Modal.tsx, src/components/ExistingTextDialog.tsx,
src/components/TextGroupDialog.tsx, related dialog/App tests.

- [x] Snapshot text/caret for group handoff; keep original component mounted
  with an inactive hidden portal/input DOM, with Back restoring selection.
  Only the active modal traps focus/inerts background. Cancel/Apply close both.
- [x] Native checked indices must match selected indices. Preserve same-group
  replacement/caret on recheck and after inspection failure; new group starts anew.
- [x] Preserve chosen substitute intent using existing paragraph/original-font
  routes; test disabled group handoff and exact draft preservation.
- [x] Relevant old/new suites, fresh full frontend and production typecheck pass.

### Task3: Actual desktop, independent output and final integration

**Files:**artifacts/grouped-draft-20261117, live development status/changelog.

- [x] Generate public exact-operator two-piece PDF and independently defined
  arranged/edited references. Capture source/shared inputs; normal optimized GUI.
- [x] Actual typed handoff, Back/caret, failed check, same-group recheck, font
  guidance, duplicate-page Apply, Undo/Redo, save/reopen/re-edit pass.
- [x] Independent saved text/font/other-page/paint checks and source hash guards.
- [x] One final review; one Important RED/GREEN correction pass; scoped commit,
  postcommit source/preservation checks, finite completion and active broad goal.
