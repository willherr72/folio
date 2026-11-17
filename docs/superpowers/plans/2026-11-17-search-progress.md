# Progressive Document Search Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans inline.

**Goal:** Remove repeated prior-page ownership/crop work from progressive Find.
**Architecture:** Collect/filter each page's results once; publish fresh visible
array snapshots after each page while preserving all current search semantics.
**Tech Stack:** React/TypeScript, Vitest, existing Windows/Tauri acceptance tools.
**Spec:** docs/superpowers/specs/2026-11-17-search-progress-design.md
**Base:**75cdd8daf9e34d964e6eaafcb2f99915e03f347c

## Global Constraints

- Existing isolated worktree and standing autonomous authorization.
- Preserve native edit/source/permission checks and current search behavior.
- Preserve prior packages, main/origin/main, selected launcher and dirty pycs.
- Fresh expanded input capture before any build; serial Cargo jobs.
- One fresh final review/one Important correction pass; no re-review.

## Review Focus

- Progressive snapshots must not mutate when later pages finish.
- Crops and duplicate source pages must retain exact result identities/order.
- Protected and shaped-overlay paths must keep permissions/lease ownership.
- Late query/tab completions must not publish into current search.
- Operation budgets prove bounded repeated-work removal, not general timing.

### Task1: Reproduce and correct repeated result classification

**Files:**tests/search-progress.test.tsx, src/editor/search.ts.
**Interface:**useDocumentSearch remains unchanged.

- [ ] Execute80pages/12matches with counted page-id/crop property reads. Require
 960results and at most20reads per final match. Observe failure before fix.
- [ ] Defer page2 and retain page1 result snapshot; final result grows without
 changing the earlier array. Include independent crop/order expectations.
- [ ] Filter new page-local matches, append only visible matches, publish a copy.
- [ ] Run all relevant search/crop/replacement/recovery tests, then fresh full
 frontend and production typecheck. Expected exact behavior and green suites.

### Task2: Qualify actual desktop and record finite improvement

**Files:**artifacts/search-progress-20261117, docs/development-build-status.md.
**Interface:**expanded source/native/frontend captures -> normal optimized GUI.

- [ ] Generate public80-page/960-hit PDF and exact expected search manifest.
- [ ] Capture expanded source/shared inputs and build a separate normal GUI.
- [ ] Execute actual Find, navigation, query/crop changes and cancellation, plus
 existing text/paragraph save/reopen smoke flows on the current binary.
- [ ] Reconcile exact results and native reuse scope; one final review and one
 Important correction pass. Preserve failures and all historical authorities.
- [ ] Commit scoped sources/tests/docs, postcommit-check pins; goal stays active.
