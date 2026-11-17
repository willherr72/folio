# Release dialog readiness implementation plan

Required: execute inline using superpowers:executing-plans in the existing worktree.
Spec: docs/superpowers/specs/2026-11-17-release-dialog-readiness-design.md
Baseline: 73894c3. No native/frontend/product delta or redundant build/suites.

## Task 1: readiness correction and Windows regression

Files: scripts/set-release-dialog.ps1; new
scripts/tests/test_release_dialog_readiness.ps1; existing diagnosis artifacts;
scoped completion documentation and ledger.

- Write a deterministic in-process Win32 fixture for hidden, disabled-dialog,
  disabled filename/button and ready cases, with exact PID/title/class checks.
- Run the current driver and observe readiness failures (RED).
- Guard Find/write/accept by readiness; keep the read-back dialog handle through
  acceptance and revalidate identity. Run the fixture GREEN and script syntax.
- Repeat the prewarmed timing reproduction using a captured corrected helper
  and unchanged 30-second assertion. Verify both open callbacks settle, the
  error modal is absent, hashes hold and owned cleanup succeeds.
- Verify Save and Import-font selection. One final fresh reviewer, then one
  Important/Critical correction pass; no re-review.
- Reconcile limits and commit scoped files locally. No remote integration,
  promotion, deletion, clipboard, private input or dependency changes.

Review focus: readiness false positives; exact handle/PID/title/action ownership;
filename read-back; hidden-window refusal; submission versus completion claims;
Save/font regression; safe fixture cleanup.

Completed:42fixturechecks,2behavioralmutationcontrols,2correctedWindowsruns,
actualfontimportCancel and independent2PDF/6page/12raster audit. One final review
found no actionable defects. Historical edit5 remains unclassified; full limits
are recorded in docs/release-test-dialogs.md and the local completion receipt.
