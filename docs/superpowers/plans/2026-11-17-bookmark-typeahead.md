# Bookmark title type-ahead implementation plan

> Execute inline with superpowers:executing-plans; one final fresh review.

**Goal:** Focus visible PDF bookmarks by typing their titles without moving pages.
**Architecture:** A pure bounded prefix matcher plus transient component ref state;
existing bookmark tree focus and activation remain the integration boundary.
**Tech Stack:** React/TypeScript, Vitest/testing-library, existing Rust/Tauri GUI.
**Spec:** docs/superpowers/specs/2026-11-17-bookmark-typeahead-design.md
**Base:** 2c8fc687e4650b16f9327216142c222c925b425c

## Global constraints

No clipboard/native input QA, no new dependency, no document/PDF/native mutation.
Only visible titles match. Full-input NFC/shared case-fold matching, 800 ms timeout,
128 raw-input-scalar cap. Preserve bare Shift, ignore IME keyCode229, reset on
independent internal focus moves. These supersede the initial matching/reset details.
Preserve packages/main/launcher/history/originals and two dirty Python bytecodes.
No physical-keyboard/IME/screen-reader or full-editor-parity claim.

## Review focus

- Typing or an external-action bookmark must not navigate, mutate or launch anything.
- Data/disabled/focus changes must not retain a stale prefix or wrong row ownership.
- Collapsed descendants and Unicode boundaries must not corrupt keyboard behavior.
- Space after a prefix must extend it; independent Space and Enter still activate.
- Modified/composing input must pass through, and native/build reuse claims stay exact.

### Task 1: matcher and component behavior

**Files:** src/editor/bookmark-typeahead.ts; src/editor/search-matching.ts scalar-fold
accessor (existing Find behavior unchanged); src/components/BookmarkSidebar.tsx;
tests/bookmark-typeahead.test.ts; tests/bookmark-typeahead-ui.test.tsx;
tests/bookmarks-app.test.tsx.
**Interfaces:** pure nextBookmarkMatch(titles, currentIndex, key, now, state) returns
bounded state and optional match index; tree stores state in a ref, applies focus
without calling onNavigate. Existing actions remain unchanged.

- [x] Write failing matcher/DOM regressions for all spec boundaries. Run focused
  tests and inspect RED before implementation. Expected: missing behavior fails.
- [x] Implement matcher and integrate transient state/reset handling. Run complete
  bookmark tests. Expected: all matching/navigation/ownership tests pass, no PDF edits.
- [x] Add/verify App-level unchanged-page/dirty/history and explicit activation.
  Run full frontend suite and typecheck/build. Expected: complete green.

### Task 2: compiled desktop, review and checkpoint

**Files:** artifacts/bookmark-typeahead-20261117 public fixtures/build/runtime/audit;
docs/bookmark-navigation.md and source qualification.
**Interfaces:** consumes exact tested frontend source; produces bound normal GUI,
actual CDP/DOM keyboard/focus evidence and unchanged native-input qualification.

- [x] Prospectively capture sources/native inputs/helpers/fixtures. Build ordinary
  optimized GUI, preserve current resources and packages. Expected: source guard green.
- [x] Actual Windows app opens public bookmarked PDF; verify prefixes, wrap,
  repeated letters, collapse, reset, read-only navigation semantics, Enter/Space,
  unchanged page/dirty before activation and save/reopen preservation where relevant.
  Expected: source-bound receipt; keyboard delivery identified as CDP, no native-input claim.
- [x] One fresh final review. Correct Important findings once with RED/GREEN, retain
  declined judgments and minors. Verify exact evidence and commit scoped files.
  Expected: finite reviewed improvement; overall goal remains active.
