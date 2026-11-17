# Empty form discovery implementation plan

> **For agentic workers:** Use superpowers:executing-plans inline. One final whole-component review; no implementer or per-task reviewer agents.

**Goal:** Remove measured whole-document form expansion from proved empty-page discovery while retaining actual editing guards.

**Architecture:** A bounded raw negative proof admits only canonical, invocation-free selected pages. Permission and source-policy checks remain current; all positive/uncertain cases take the original path. Bounded source-owned empty-page hints; no retained models or admission transfer.

**Tech Stack:** Existing Rust/lopdf/PDFium and Windows GUI diagnostic helpers.

**Spec:** `docs/superpowers/specs/2026-11-17-empty-form-discovery-design.md`

## Constraints and review focus

Keep the full raw guard before native form traversal, parser policies/budgets,
immutable-source ownership, source-policy refusals, new-source isolation and
publication proofs. Fallback must cover damaged renderer/parser page mappings,
invocations resolving through inheritance/aliases, inline images, limits and
ambiguous direct objects. Preserve all historical evidence and unrelated files.
Native/frontend/build/runtime gates run serially with one Cargo job. Library
opt0 is correctness only; performance uses the normal optimized GUI.

## Task 1: negative proof and worker integration

- [x] Add behavioral native RED tests in `src-tauri/src/form_admission_tests.rs`: empty selected page beside unrelated unsafe form content returns zero runs without full admission, while the form-bearing page still refuses. Retain permission/mode/page/source-lifetime cases.
- [x] Run the focused opt0 library test and preserve the expected assertion failure before production edits.
- [x] Create `src-tauri/src/form_free_page.rs` with conservative canonical-tree validation and selected-content no-invocation proof using existing budgets; add direct malformed/budget/fallback tests.
- [x] Integrate only into `list_complete_form_text_runs` in `src-tauri/src/occurrence_form.rs`, with policy checks in `src-tauri/src/form_text.rs`. Reuse compatible16 request-local reads without loader changes. Retain positive-discovery cache expectations and assert that negative discovery never populates them.
- [x] Run GREEN, complete library correctness and affected ordinary optimized integrations; qualify exact source/test inputs and preserve failures.

## Task 2: measured warm-query correction

- [x] Observe the actual optimized/compiled warm regression (warm-observe-1 andcandidate-precache-1); retain all failed-quality evidence.
- [x] Add and observe a native RED for wider-navigation promotion: a third distinct empty page can amortize only through successful full validation; unsafe other content never gains full admission.
- [x] Add bounded positive empty-proof memoization (64indices/source), failed/panic/isolation/eviction tests, and a one-attempt promotion after two distinct proofs. Check current permissions before all hits.
- [x] Extend the existing explicit native workload with all-page discovery and verify repeated-query and wider-navigation costs independently.
- [x] Re-run full native gates and qualify current inputs before accepting a corrected build.

## Task 3: compiled acceptance and review

- [x] Build the ordinary optimized GUI/CLI with the existing normal candidate pipeline; run full frontend only if changed inputs require it, otherwise qualify exact prior frontend inputs.
- [x] Repeat untraced response diagnostics and idle reads on the same display and fixture. Compare driver stages and bridge calls separately; reject regressions or inconclusive claims.
- [x] Independently compare all saved pages' text/glyphs/geometry and full 72/144dpi pixels; verify loaded renderer, source/resources and owned-process cleanup.
- [x] Run one final fresh-context whole-component review. Apply any Important/Critical fixes inline through RED/GREEN without a second review; record limitations and deferred minors.
- [x] Verify and commit only scoped product/tests/docs; leave the global goal active and packages/launcher/main unchanged.
