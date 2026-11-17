# Internal PDF Link Navigation Implementation Plan
> REQUIRED SUB-SKILL: superpowers:executing-plans. Inline execution in the existing isolated worktree; no implementer agents, one final fresh whole-component review.

**Goal:** Follow source PDF internal links from the reader with correct workspace ownership and reading history.
**Architecture:** Bounded native inspection resolves existing PDF destinations; source physical geometry feeds a pure workspace resolver and a mounted reader interaction layer. Existing navigation requests and Back/Forward perform the jump.
**Tech Stack:** Rust/lopdf/PDFium, TypeScript/React/Vitest, existing Windows/CDP acceptance helpers.
**Spec:** docs/superpowers/specs/2026-11-16-internal-link-navigation-design.md

## Global constraints
Preserve main/origin9dad9ed, local image component7c91b4e, old archives/selected050launcher and existing pycache changes. No new dependency/version/clipboard/deletion/external launch. Native/frontend/build/UI serial,1Cargo job,D:target/temp, frontend2workers/default5000ms. Keep failed evidence; native opt0 is correctness only. Source/test inputs immutable during guarded execution.

## Review focus
A named-destination cycle must not hide direct valid neighbors. A duplicated target must not navigate another source. Hidden/cropped quads must not steal selection/focus. A late result must not navigate a newly active tab. UserUnit/intrinsic/workspace rotations must be applied exactly once.

### Task1: Bounded native source-link inspection
Files: create src-tauri/src/reader_links.rs as a child of bookmarks.rs, later native engine bridge; native tests in reader_links.rs and tests/reader_links.rs.
Interfaces: reader_links::read(&lopdf::Document,page_index:usize)->EngineResult<RawPageLinks>; raw bounds/quads and resolved PdfValue page destination remain private. Shared public PageLinks/LinkTarget expose only physical source-display geometry and bounded target identity.
- [x] Observe actual existing normal GUI failure on an authored internal link before implementing.
- [x] Add focused tests for destination forms/names/indirection, bad neighbors/cycles/flags/quad/response limits, then implement extraction using existing Import and bounded errors.
- [x] Add engine worker list_page_links(source_id,page_index), canonical physical geometry, permission/printing behavior, native integration fixture save/reopen/protected tests; run focused correctness and affected native suites with guards.

### Task2: Pure workspace destination and hit resolution
Files: create src/editor/page-links.ts and tests; extend types.ts and adapter.ts/app.rs bridge.
Interfaces: PageLink {annotationIndex,regions,target}; labels are derived from the current workspace. Target carries source page index and physical point/rectangle; resolvePageLink(pages,owner:{id,sourceId,pageIndex},link,currentLocation) returns a validated NavigationRequest target or unavailable.
- [x] Failing tests for source identity/reorder/duplicates/self/deleted target, crop/rotation and finite geometry, then implement resolver and hit testing.
- [x] Native command/adapter bridge, mounted per-page read lifecycle; late adapter/page/tab results dropped and no global unbounded cache.

### Task3: Reader activation and navigation history
Files: create src/components/PageLinkLayer.tsx/test, modify PageView.tsx,DocumentViewport.tsx,App.tsx and targeted interaction tests.
Interfaces: onFollowPageLink(owner:{id,sourceId,pageIndex},link) callback validates the live workspace before reusing navigateReading/history. Mounted overlay supplies keyboard semantics; pointer activation respects real selection and active editing/modal/form ownership.
- [x] Failing tests for click/drag/modifier/key/focus/crop/editing/race behavior, implement pointer-transparent link regions and history routing.
- [x] Fresh frontend checks/typecheck; no new PDF dirty/edit history state or physical clipboard work.

### Task4: Full source qualification and docs
- [x] Current complete library correctness, affected ordinary optimized native integration, fresh full frontend, normal GUI/CLI candidate; guards before/after.
- [x] Actual Windows reader link/Back/Forward/page-edit/crop/rotation/tab/save-reopen checks; independent source/saved destination and unchanged graph/byte audits with corruption controls.
- [x] Sole final fresh component review, one Important/Critical TDD correction pass, no re-review. Disposition all findings, preserve minors; reconcile evidence and local commit without package/launcher/automatic push.

Final corrected acceptance: review I1 highlight selection and I2 cumulative
name-lookup budget were reproduced and fixed in one pass; M1 namespace failure
coupling is deferred. Fresh frontend checks passed 1,839 tests in 258 files.
Complete library correctness passed 1,788 tests (11 ignored); 11 ordinary
optimized integration targets passed 173 tests (one ignored). The native audit
checked 36 link records and four corruption controls. Normal GUI/CLI and corrected
Windows acceptance passed, including actual highlight creation, pointer selection,
keyboard activation and Undo. Four independently audited saved PDFs contain 14
pages and 38 links, with eight actual PDF corruption controls. No re-review.
Exact tested bytes are retained separately; standard Git line-ending normalization
is explicitly accounted, with repository attributes unchanged. Packages, selected
launcher and main are preserved. The broad goal continues.
