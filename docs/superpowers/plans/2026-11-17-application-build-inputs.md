# Application Build Inputs Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans inline.

**Goal:** Bind actual repository-owned application build inputs prospectively.
**Architecture:** Extend the current strict source enumerator and JSON contract;
derive icon membership from the captured Tauri configuration.
**Tech Stack:** Python 3.11+, unittest, existing PowerShell build entrypoint.
**Spec:** docs/superpowers/specs/2026-11-17-application-build-inputs-design.md
**Base:** 5667563fb78c35c63f1bb8c0b0f841d70762e15e

## Global Constraints

- Existing isolated worktree, inline execution under standing authorization.
- Preserve all prior receipts/packages, main/origin/main, selected launcher, pycs.
- Preserve files/fingerprint format, exclusive writes and all current source paths.
- New capture is prospective; no new native/frontend/runtime result is implied.
- One fresh final component review, one inline Important fix pass, no re-review.

## Review Focus

- Valid capability/icon/configuration changes must invalidate a prior capture.
- Linked/missing/outside paths and unreadable directories must fail closed.
- New local Cargo dependencies and old source members must remain captured.
- Frontend entrypoints, typecheck sources and offline assets must be bound.
- Historical packages must retain their original source/evidence qualification.

### Task 1: Extend strict application capture

**Files:** scripts/build-fingerprint.py, scripts/test_build_fingerprint.py
**Interfaces:** `capture(root) -> dict[str,str]`, `strict_files(directory,root)`;
existing write/check CLI and portable files/fingerprint JSON contract.

- [ ] Add real isolated write/check tests: capability bytes/membership, icon bytes,
  newly referenced icon, outside/missing/linked icon and malformed config;
  renderer/OCR helpers, frontend entry/config/test/public changes; unreadable
  capability directory. Provide explicit valid fixture config before first write.
- [ ] Run `python -X utf8 -B scripts/test_build_fingerprint.py`; preserve expected RED.
- [ ] Implement strict capture of required application inputs, derived icon files
  and frontend configuration, preserving old member selection.
- [ ] Run full fingerprint, native-input and portable-verifier suites; expected
  all pass, including existing receipt/patch/enumeration failures.

### Task 2: Qualify and document the prospective transition

**Files:** docs/build-fingerprints.md; artifacts/application-build-inputs-20261117.
**Interfaces:** Task1 capture feeds transition/source snapshots; verifier contract
continues to consume arbitrary canonical files maps.

- [ ] Capture the real expanded repository. Independently enumerate expected
  capability/frontend/helper/icon members and reconcile against the new map.
  Expected: every old member retained; only guard-code bytes intentionally differ.
- [ ] Actual CLI check rejects the unmodified 0.57 source receipt and accepts the
  new receipt; old files/packages/launcher hashes remain identical.
- [ ] Document actual counts, scope and historical limitation; keep old reports.
- [ ] One fresh final review, one RED/GREEN correction pass for Important findings.
- [ ] Commit only scoped helper/test/docs/spec/plan; verify raw source and preserved
  refs/dirty pycs after commit; record completion and next product work.
