# Existing Text Native Preview Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans inline, with one final fresh reviewer.

**Goal:** Let users inspect and adopt the exact native single-run PDF edit.
**Architecture:** Shared native transaction helper owns and validates candidates;
the dialog owns preview lifecycle, while App adopts candidates in one existing
immutable workspace transaction. Direct Apply keeps existing behavior.
**Tech Stack:**React/TypeScript, Vitest, normal optimized Windows/Tauri desktop.
**Spec:**docs/superpowers/specs/2026-11-17-existing-text-preview-design.md
**Base:**4111caa (resolve complete SHA in ledger).

## Global Constraints

- Existing isolated worktree, standing autonomous authorization; inline execution.
- No changes to native source/guards, CLI/MCP schemas, selected packages or main.
- One current candidate; pending work cannot restore stale state or close borrowed sources.
- Exact candidate adoption; no second native edit when matching preview is applied.
- Candidate page retains crop/rotation/overlays and complete-source mapping.
- Preserve fonts through pending work; Cancel and draft changes remain available.
- Fresh expanded source/shared capture before serial normal GUI build.
- One final fresh review, one Important correction pass, no re-review.

## Review Focus

- A malformed native response must not adopt or close another tab/Undo source.
- Native and raster completions after draft change, suspension or close must release orphans without replacing current preview.
- Apply must use exactly the checked text/font/source and transfer ownership before cleanup.
- Duplicated root/shared-form pages, crop, rotation, annotations and protection must preserve original transaction semantics.
- Chosen fonts must remain owned through abandoned pending work, with focus and narrow-dialog behavior intact.

### Task1: Shared owned native transaction

**Files:**src/editor/existing-text-preview.ts, tests/existing-text-preview.test.ts.
**Interfaces:**prepareExistingTextEdit(adapter,document,page,run,text,fontId,isRetained)
returns owned document/replacement/previewPage, release(), adopt().

- [x] Write failing exact root/form occurrence and legacy invocation tests; new source validation, malformed mapping/protection/size and borrowed-ID cleanup tests.
- [x] Run focused tests; expect missing-helper RED, then behavioral RED as appropriate.
- [x] Implement native invocation, immediate copied/frozen metadata, validated preview plan, idempotent ownership transfer/release.
- [x] Run focused helper tests; expect all passing without native implementation changes.

### Task2: Dialog preview lifecycle and App adoption

**Files:**src/components/ExistingTextDialog.tsx, src/components/existing-text.css,
src/App.tsx, tests/existing-text-dialog.test.tsx, tests/text-edit-app.test.tsx,
tests/occurrence-text-app.test.tsx (or new focused App test).
**Interfaces:**optional onPreview(text,fontId) returning rendered owned candidate
with apply/release; existing onApply remains the direct path.

- [x] Write and observe failing optional Preview action, exact candidate adoption/no early history, draft/font invalidation and late completion, Cancel/suspend/unmount cleanup and error-retained draft tests.
- [x] Implement optional explicit full-page preview; hold font through request; copy/freeze candidate plan before render; preserve crop/rotation/overlays.
- [x] Apply matching candidate exactly once; otherwise direct Apply uses shared helper. Preserve established complete-source commit and orphan guards.
- [x] Run all affected old/new suites; expect pass; typecheck and fresh full frontend belong to build gate.

### Task3: Actual desktop and reviewed integration

**Files:**artifacts/existing-text-preview-20261117, current changelog/status docs.

- [x] Author public root/shared-form fixtures and independent references before runtime; capture current source/shared inputs; fresh full frontend and normal optimized GUI.
- [x] Actual Windows preview without history mutation, native refusal/Cancel, draft invalidation, original/substitute fonts, duplicate occurrence Apply/Undo/Redo/save/reopen and narrow dialog.
- [x] Independent saved glyph/text/font/paint/other-page comparisons, negative oracle controls and source/preservation checks.
- [x] One final fresh review, one Important RED/GREEN correction pass, scoped commit and postcommit evidence. Leave the broad goal active.
