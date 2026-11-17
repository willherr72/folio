# Local dependency fingerprint correction

Spec: `docs/superpowers/specs/2026-11-17-dependency-fingerprint-design.md`.
Inline execution in the existing isolated branch; baseline `6c9ffd6`.

## Task 1: Reproduce the omission

Files: `scripts/test_build_fingerprint.py`.

- [x] Extend the CLI fixture with valid Cargo patch tables and local packages.
  Add tests for both omitted crates, future registry/path patches, non-Rust data,
  changed/new/deleted inputs, invalid/missing/escaping roots, receipt hash
  tampering and exclusive writes. Preserve existing CFF-parser regressions.
- [x] Run the tests against the old helper and retain the expected failures.

## Task 2: Capture declared local patches

Files: `scripts/build-fingerprint.py`; compatibility regression in
`scripts/tests/test_verify_portable.py`.

- [x] Parse the root Cargo manifest, resolve every local patch, and include its
  complete file tree plus the checker itself alongside existing inputs. Fail
  closed on invalid local paths. Preserve the manifest/CLI contract and verify
  its stored hash. Run focused tests and existing native-input/portable-verifier
  tests with bytecode disabled; no native rebuild is necessary.

## Task 3: Verify and commit

- [x] Capture/check the actual repository in a new evidence directory; prove the
  configured patch membership, explain rejection of old incomplete receipts and
  preserve original receipts/packages/launcher. Record the coverage transition
  prospectively, not as a retroactive build qualification.
- [x] Obtain the single final tooling review, resolve confirmed findings inline,
  and commit only scoped scripts/tests/docs. Keep the global Folio goal active.
