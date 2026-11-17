# Faster native page enumeration implementation

Spec: `docs/superpowers/specs/2026-11-17-page-admission-design.md`.
Execute inline in the existing isolated worktree under standing authorization.
Previous goal turn completed the empty-form discovery component at `ff0e1da`.
Current diagnosis is bound in `artifacts/text-refresh-attribution-20261117`.

## Task 1: Pin eligibility and fallback before implementation

Files: `src-tauri/src/form_free_page.rs`, `src-tauri/src/form_graph.rs`, new
`src-tauri/src/page_admission.rs`, `src-tauri/src/engine.rs` module registration.

Interface: factor the existing raw canonical traversal to return ordered page
IDs, keeping the current selected-page wrapper's behavior. A new private helper
returns optional native `Vec<PageInfo>` for proven annotation-free sources;
`None` means the existing full path. Keep the optional probe bounded to the
existing 8 MiB/100,000-object/tree-node/depth-64 limits.

- [x] Write focused tests against real parsed PDFs and the actual renderer:
  unannotated canonical trees, rotations, inherited geometry, offset boxes,
  UserUnit, indirect type names, protected open context, and exact size equality.
- [x] Cover refusal/fallback for annotations and indirect/null/malformed Annots,
  catalog forms/XFA, incorrect counts/parents, aliases, cycles, detached nodes,
  mismatched native count, and input/work budgets. Pin existing form-free proof
  behavior while factoring the tree helper.
- [x] Run the new positive contract with the old full-path/default-decline
  behavior and retain the expected assertion failure before implementing it.

## Task 2: Implement and integrate the optional fast path

Files: `src-tauri/src/page_admission.rs`, `src-tauri/src/engine.rs`.

Consume the canonical tree proof and native `PdfPages::page_size()`. Return only
finite positive displayed dimensions with empty overlays. Treat probe/native
size uncertainty as fallback, preserving the prior full-path error handling.
The old annotation loop remains the fallback and owns all import side effects.
Do not mutate source bytes or transfer permission, font, image or annotation
authority from another source.

- [x] Implement the helper and route eligible page enumeration through it.
- [x] Verify the focused regression passes and annotated source behavior remains
  identical. Include failure and source disposal checks where state is involved.

## Task 3: Qualify actual editing and fidelity

- [x] Run the complete library correctness gate and affected ordinary optimized
  integration suites with exact source, renderer and native-input bindings.
  Include geometry/physical-unit, source editing, annotation, form, protection,
  recovery and complete-source save coverage.
- [x] Build the normal optimized GUI/CLI with source-bound frontend qualification.
  Compare complete native edit intervals against the retained ordinary optimized workload;
  also record complete normal GUI edit/display intervals under the same display.
- [x] Exercise consecutive edits, save/reopen, original nested-form editing and
  annotation-bearing fallback. Independently compare saved text, geometry and
  page RGB, and verify all owned processes exit. Do not count repeated fixture
  pages as distinct producer coverage.
- [x] Obtain one final whole-component review using the applicable review
  workflow. Resolve confirmed findings inline, verify changed scope, and commit
  only this component. Preserve main/packages/launcher and the unrelated pycs.

Broader replacement latency, producer coverage and resource-quality acceptance
remain open under the unchanged global goal.
