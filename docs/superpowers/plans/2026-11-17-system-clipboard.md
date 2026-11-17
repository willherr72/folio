# Real Windows clipboard implementation plan

> Execute inline with superpowers:executing-plans; one final fresh review.

**Goal:** Verify real Windows paste through native input and faithful saved editing.
**Architecture:** An owned native helper preserves clipboard formats privately,
delivers guarded OS keys, and supplies passive provenance to the existing app QA.
Use the immutable accepted 0.58 package; change product code only for a reproduced
defect. Independent text/font/geometry/paint audits remain separate.
**Tech stack:** Python/Win32/DPAPI, Node/Playwright observation, Rust/Tauri product.
**Spec:** docs/superpowers/specs/2026-11-17-system-clipboard-design.md
**Base:** 048af6ef367282015cbac63118d48b41aad1adf5

**Current outcome:** partial, quarantined; see [status](../../system-clipboard-status.md).
Six preserved runs stopped before native input. Preservation and completed-write
crash recovery probes passed separately; the complete paste matrix and partial-write
recovery remain unqualified. Current mutation entry points are disabled. Historical
scripts are evidence, not safe resume commands. Resolve the interrupted-write
recovery design and deterministic boundary controls before reauthorizing any live
mutation; do not relax newer-content ownership checks to make recovery pass.

## Global constraints

Preserve all originals/old evidence/main/selected050/two dirty pycs. Real OS
clipboard and Windows keys; no synthetic paste fallback or native bridge mock.
No original clipboard data in public evidence. Recover private encrypted backup
after interrupted runs; unsupported formats or wrong ownership fail before
mutation. Only current-user-owned Folio controls receive input. One app/native
job at a time. All helpers/public fixture bytes pinned before use. No package
promotion, public release or global configuration/printer changes.

## Review focus

- User clipboard image/private formats must survive success, failure and interruption.
- Stale process/window, foreground races and modifier state must not target another app.
- Trusted paste must originate from real OS clipboard/input, not an injected payload.
- Current fitting/preview/font transitions must preserve the complete selected draft.
- Exact capacity, CRLF, saved semantics and unchanged paint cannot be waived by a weak oracle.

### Task1: owned clipboard/input helper

**Files:** artifacts/system-clipboard-20261117 Win32 helper, controls, provenance.
**Interfaces:** line-delimited request/response helper; begin/snapshot, set public
text+HTML, guarded key chord, restore/close; private DPAPI recovery outside artifacts.

- [ ] Write meaningful failing ownership/format/capacity/restore tests; implement
  native APIs with explicit handle types and bounded allocations. Observe RED/GREEN.
- [ ] Verify native bitmap clone and all-format restore before actual paste; no
  private data in outputs. Verify newer clipboard writes are preserved and stale
  target/modifier guards cannot issue input. Capture source/package/helper hashes.

### Task2: actual compiled Windows paste matrix

**Files:** current desktop driver/controller and four public source/font copies.

- [ ] Reverify058 outside package; prospectively bind fixtures/helpers. Replace
  only old synthetic paste delivery with helper-owned OS input and passive trusted
  event capture. Adapt explicit fixed-area test to current automatic-fit control.
- [ ] Run all original four cases plus single-line and over-capacity tests,
  Cancel/font/refusal/local and document history/Preview/Apply/save/reopen.
  Require native delivery, trusted paste, clipboard restoration, loaded engine
  and owned shutdown. Preserve every stopped/failed attempt.

### Task3: independent output audit, review and checkpoint

- [ ] Audit all saved text/lines/font programs/footer/paint and existing actual
  corruption controls; establish the exact scope of any full-page reference.
- [ ] Reconcile current source/package/helper/native-input/clipboard recovery and
  all raw results. Reuse existing unchanged-source test profiles honestly.
- [ ] One fresh final review, one Important RED/GREEN fix pass if required, no
  re-review; record every scope ruling/minor. Verify standalone finite evidence,
  commit scoped changes, preserve all prior checkpoints and leave goal active.
