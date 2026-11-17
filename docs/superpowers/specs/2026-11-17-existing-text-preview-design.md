# Render existing-text edits before committing them

Single-run Edit text currently applies an immutable native edit directly. Its
font sample cannot show the resulting PDF placement or neighboring content.
Add an explicit Preview on page action for eligible original/substitute-font
edits, using the same native transaction and source/occurrence proofs as Apply.
Display the rendered candidate page in the dialog. A matching Apply adopts that
exact candidate source without running the edit a second time. Direct Apply
remains available before preview; preview is an optional way to check the edit.

The original document/history stays unchanged until Apply. Preview generation
must support complete-source root and reusable-form occurrences and preserve
the selected occurrence's crop, rotation, overlays and page mapping. Legacy
single-page adapters remain supported with the same existing commit checks.
Preview never falls back around a native refusal, permission or layout check.

A dedicated native transaction helper owns copied/frozen candidate metadata and
validates fresh source identity/mapping/dimensions before rendering. The dialog
owns at most one candidate. Draft/font changes, handoff, suspension, Cancel and
unmount discard it. Late native/render completions release fresh orphan sources
and never restore stale images. Source release must not close any live tab/Undo
source, including a malformed response borrowing another tab's ID. Applying a
preview transfers ownership synchronously before dialog cleanup. Hold a chosen
font through pending native/render work even if its dialog is abandoned.

Use explicit preview, rather than running native mutations on every keystroke:
this gives one deliberate native transaction, bounded retained data and no new
typing latency. Use the full edited page, rather than a browser font imitation,
so source paint and annotations are present. The existing input stays editable
while preview work runs, Cancel remains available, and matching Apply is disabled
until the in-flight preview has settled. Keep focus/caret in the input. Show
checking/stale/refusal feedback and preserve the typed draft on error. The image
must remain useful on narrow windows, with accessible description and a bounded
scrollable image area. Native and custom-font eligibility remains unchanged.

These are implementer choices under standing autonomous authorization. This
component changes no native source, CLI/MCP schema, package selection or main.
Verify with failing transaction/App/dialog tests, fresh full frontend/typecheck,
normal optimized GUI, actual Windows root/shared-form/substitute preview and
Cancel/refusal/Apply/Undo/Redo/save/reopen, plus independently authored saved
output text/font/glyph/paint comparisons. Exactly one final fresh review and one
inline Important correction pass; preserve all failures and prior authorities.
