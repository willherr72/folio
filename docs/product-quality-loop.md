**Folio 0.74 dev.15 sustained Windows editing** (2026-11-19). The extracted
portable completed 105 edits, 100 Undo operations, 100 Redo operations, and
save/reopen on the sealed 300-page fixture. All 600 independent RGB comparisons
and the saved glyph audit passed. The saved PDF matched the dev.3 output byte
for byte. Peak Windows process-tree commit reached 976.0 MiB against the
1,024 MiB target. The earlier dev.3 run recorded 829.1 MiB. In the dev.15 run,
the WebView GPU process already used more private memory before the document
opened. The first runs used different display scales: 100% for dev.3 and
150% for dev.15. Back-to-back repeats at the same 150% scale and 1280 × 820
viewport reached 968.4 MiB on dev.3 and 969.2 MiB on dev.15. Both passed the
memory target, and all four saved PDFs were byte-for-byte identical.
[First-run report](../artifacts/portable-074-dev15-memory-20261119/completion.json)
· [Matched repeat report](../artifacts/portable-074-dev15-memory-pair-20261119/completion.json).

**Folio 0.70 Windows printing** (2026-11-18). The extracted portable passed 14
desktop steps and six Microsoft Print to PDF jobs. Two print previews matched
the saved reference pixel for pixel. All 12 printed pages matched after applying
the virtual driver's JPEG encoding and allowing at most one verified white
trailing row or column. The audit checked reverse odd-page order, paper
orientation, fit and actual-size placement, clipping confirmation and cancel,
and unsaved text, a form answer, and a highlight. The source PDF was preserved.
This result covers the local virtual printer and authored fixture.
[Verification report](../artifacts/packaged-printing-070-20261118/completion.json).

Reviewed Folio 0.56 development integration - 2026-11-16: compact reading and commit-ready Copy passed 23 actual extracted editing/automation/forms/OCR/page/composition stages plus eight alias calls. Original full105-edit/100Undo/100Redo/save/reopen workload passed all300glyph pages/600RGB comparisons/eightcorruptioncontrols. Lifetime job commitment1010.6796875MiB<unchanged1024MiB, original8GiBoperationalcap, finaljobempty; finite host commitment, not leak/resident/physical8GB acceptance. Freshfrontend1805/252; native3073/32 retains opt0library reuse and pre-version optimized integration/bin/doc qualifications. Solefreshreview approves developmentmerge, one width-QA validation minor deferred. Targeted Git attributes preserve all288pinned members on Windows checkout. [Completion and dispositions](../artifacts/portable-056-20261116/completion.json). Selected0.50/olderpackages/workspace preserved; broad goal active.

Reviewed compact reading source milestone — 2026-11-16: exact string-only inactive reading and commit-ready Copy passed fresh 1,805/252 frontend verification and the normal optimized GUI/full 105-edit/100-Undo/100-Redo/save/reopen workload. All 300 saved pages, 600 independent rasters and eight corruption controls passed; output PDF bytes equal the prior audited output. The exact original light observer recorded 996.5390625 MiB lifetime job commitment, below the unchanged 1,024 MiB target. This finite workload now passes; broader resource/producer/physical-input/printing/accessibility/parity gates remain open. Native component results 1,759/11 library opt0 correctness plus 82/0 affected optimized integration are exactly qualified after a single frontend Copy layout-effect correction. First runtime failure and runner-abort evidence are preserved; no workload weakening. Fresh review accepted the scoped implementation and evidence, deferring one inherited rich-provider cache edge case. [Completion and dispositions](../artifacts/compact-reading-data-20261115/completion.json). Broad goal active; separate GUI, preserved packages/selected launcher.

Earlier reviewed source allocation improvement — 2026-11-15: inactive uncropped reading text now defers selection-geometry allocation until needed. The regression first observed 54 unnecessary coordinate reads and now observes zero; cropped coincident visibility and selection/copy stay intact. Fresh frontend passed 1,795 tests/249 files. A normal optimized separate GUI completed the unchanged 105-edit/100-Undo/100-Redo workload with all 300 saved pages and 600 independent raster checks passing. Saved PDF bytes match the baseline exactly. Its original-observer peak was **1,025.34765625 MiB**, an observed 19.08984375 MiB reduction from the original 0.55 run, but **still 1.34765625 MiB above the unchanged 1,024 MiB target**. Source improvement is verified; full resource acceptance remains open. [Completion](../artifacts/editing-memory-attribution-20261115/completion.json) retains profile/reuse meanings, finite comparison limits and the deferred diagnostic exit-check minor. No portable or launcher promotion; the broad goal continues.

Earlier resource finding — 2026-11-15: unchanged packaged **Folio 0.55** completed 105 text edits, 100 Undo, 100 Redo, save/reopen, and exact independent glyph and 72/144-dpi checks on all 300 saved pages. Validated Windows job accounting retained a **1,044.4375 MiB** tree commitment peak, exceeding the fixed 1,024 MiB lifetime target by 20.4375 MiB. The older after-edit samples passed, but do not qualify this peak. Observation and fidelity passed; **memory quality remains failed/open**. The workload and target remain intact. No allocation root cause or product correction is established. The fresh review found no blocking observation issue; one accounting-validator hardening minor is deferred. [Observation and limits](../artifacts/packaged-memory-highwater-20261115/completion.json). The explicit 8 GiB job cap, pre-association setup, resident peaks, leak freedom, physical 8 GB hardware, broader compatibility/input/printing/accessibility and parity remain bounded or unqualified. The broad goal continues.

Completed development integration — 2026-11-15: **Folio 0.55.0-dev.1** packages the reviewed source-font and paragraph improvements with complete OCR, automation, examples and licenses. Normal GUI/default CLI, 1,754 package files, 26 renderer resources, 12 offline OCR assets and 567 dependency records passed verified ZIP/outside extraction. Fresh frontend passed 1,793 tests/249 files; all 20 declared extracted runtime stages and eight mixed-alias calls passed. Native 3,071/32 is composed pre-version library opt0 correctness (1,759/11), fresh full optimized integration/bin coverage (1,312/21), and corrected documentation (0/0), not fresh 0.55 native tests. The review's Important auditor-preservation finding was corrected with six exact recorded modules and 15 passing component controls. The live 0.54 checkpoint link was fixed. Finite historical integrity, relocation and archive-only checks passed. [Completion](../artifacts/portable-055-20261115/completion.json) and [review dispositions](../artifacts/portable-055-20261115/review/dispositions.json) retain failures, profiles, scope and limits. Historical resource/long-history workloads were not freshly rerun. Physical input/clipboard/IME, printing, accessibility, broad compatibility, continuous memory/leaks, 8 GB hardware and commercial parity remain open. The broad goal continues; selected 0.50 and older packages are preserved.

Current completed milestone — 2026-11-15: source-bound accent clusters. Original-font single/group/shared text and styled paragraphs now preserve exact decomposed Unicode over one proved glyph. Corrected mixed intrinsic-alias rejection and desktop fixture validation. Fresh checks: 1,759 library tests passed (11 ignored; Folio opt0 correctness), 341 tests across 35 ordinary optimized integration targets passed (3 ignored), and 1,793 frontend tests across 249 files passed. The normal optimized GUI/CLI build, four MCP sessions and four Windows workflows passed, with 100 independently audited saved PDFs and eight actual corruption controls. Source `1df5fdb303f78978325620a1d66c4c7ffde3216628468de5f74c0dc84dd8ad82`. [Completion](../artifacts/source-accent-clusters-20261115/completion.json). General shaping/imported-font combining, legacy scalar paragraph support, physical keyboard/IME, printing, broad producer/performance/resource acceptance and commercial parity remain open. Existing portable packages/selected launcher unchanged.

Completed source milestone — 2026-11-15: **direct paragraph Preview now fits
edited text automatically** by default, preserving fonts and source baseline,
with explicit fixed-area opt-out. Fitted geometry belongs to the content edit
across caret-only formatting, Undo/Redo and saved re-editing. Provisional browser
input invalidates stale geometry without losing entered text.

The sole fresh review found two Important interleavings; both were reproduced
and corrected in one pass. Current verification passed 1,793 frontend tests/249
files, production typecheck and normal optimized build. Six actual Windows
workflows and 12 saved PDFs passed source-authored full-page 144-dpi, text/order,
font/program/width and glyph-code checks; three real corruptions were rejected.
Three actual native fit replies were delayed without altering response bytes to
check composition, noncancelable replacement and future-typing history. Native
checks are qualified reuse by exact backend/shared equality, retaining the CFF
component's recorded profiles rather than fresh native execution.

[Completion and limits](../artifacts/paragraph-preview-fit-20261115/completion.json)
and [review](../artifacts/paragraph-preview-fit-20261115/review/review.md) retain
failed harness attempts, correction evidence and scope. This source includes the
reviewed [CFF ligature milestone](../artifacts/cff-source-ligatures-20261115/completion.json).
Prior packages and the selected launcher remain unchanged. Physical input/IME,
clipboard, printing, wider compatibility and sustained resources remain open;
the broad Adobe/Foxit usefulness and quality goal continues.

Completed source compatibility component — 2026-11-15: exact redundant
WinAnsi/MacRoman glyph assignments now retain named-base eligibility, including
accented names and unused nominal bullet mappings. Actual glyph names are checked
against the existing pinned tables; source font, Unicode, width, placement and
appearance proofs remain. No font substitution or source-encoding rewrite is
introduced. Dictionary source-byte behavior matches its equivalent named base.

The complete library passed 1,749 tests with 11 recorded skips under the Folio
opt0 correctness profile. Ten ordinary optimized integration targets passed all
73 tests; fresh frontend passed 1,747 tests/246 files. Forty-five native saved
pairs matched exact source-authored text/font/encoding/pixel references; seven
actual corruptions were rejected. The compiled CLI passed 38 calls across seven
positive and five refused-font cases.

A normal optimized Windows candidate passed seven real desktop workflows and
14 independently audited saved PDFs, covering direct and shared text, typed
paragraph transfer, fitting, Preview/Apply, Undo/Redo, save/reopen and restoration.
Its bundled renderer load was verified and its owned process stopped. The sole
fresh final review approved with no findings. [Completion](../artifacts/accented-equivalent-encoding-20261115/completion.json),
[review](../artifacts/accented-equivalent-encoding-20261115/review/review.md), and
[desktop candidate](../artifacts/accented-encoding-desktop-20261115/build-1/candidate/Folio.exe)
record the exact scope. Existing portable packages and the selected launcher are
unchanged. Broad producer/reader coverage, physical input, printing, accessibility,
continuous memory and commercial parity remain open; the broad goal continues.

Verified finite diagnostic — 2026-11-15: repeated original-font CID edits
passed 70 saved-file edits and 70 edits in one persistent MCP session, with 20
exact whole-pixel restorations in each chain. The saved-file resource counts
stayed fixed after the first selected-resource adaptation. The MCP run completed
565 requests, explicitly discarded used previews and closed old document IDs,
retaining two live documents and no previews after each edit. The automation
guide now includes that cleanup sequence so repeat clients avoid the intended
eight-preview limit.

The strengthened edge-by-edge auditor rechecked 142 saved steps and rejected
five actual metric/content/geometry corruptions; two positive clones passed.
A separate 70-edit last-piece run retains its narrower scope. Two tested editing
histories produced different private font identities; no collision or product
failure was demonstrated. One fresh final review found no Important defects.
[Qualification](../artifacts/cid-edit-lifetimes-20261115/qualification.json) and
[review](../artifacts/cid-edit-lifetimes-20261115/review/review.md) record scope,
failed harness attempts and exact evidence. Supervisor samples between requests
do not qualify worker peaks, GUI memory or leak freedom. This diagnostic changed
no production behavior or package; completed 0.54 and the selected launcher remain
unchanged. The broad editing compatibility and quality goal continues.

Completed separate development portable — 2026-11-15: **Folio 0.54.0-dev.1**
integrates the two reviewed CID/reader source fixes. Normal optimized builds,
verified ZIP/outside extraction and all 1,742 package files passed. Fresh frontend
passed 1,747 tests/246 files. The actual extracted matrix passed 13 CLI calls,
17 MCP requests and four Windows workflows, including older saved-CID re-edit,
shared-text preservation, detached reader-copy data, tagged paragraph/font edits
and offline OCR. Independent checks covered actual outputs and a nonempty tag
graph; all GUI renderer modules came from the extracted package, and owned
processes stopped. The final fresh integration review found no findings.

[Completion](../artifacts/portable-054-20261115/completion.json) and
[review/dispositions](../artifacts/portable-054-20261115/review/disposition.json)
retain native composite/profile/32-ignore meanings and representative runtime
limits. No fresh 0.54 native or full historical 0.53 matrix run, physical clipboard,
printing/accessibility or continuous memory qualification is claimed. Archive
build-time documentation is preserved; live status records terminal acceptance.
Selected launcher and older packages remain unchanged. The broad quality goal
continues beyond this local development integration.

Verified source component — 2026-11-15: **copied page boundaries** no longer
merge adjacent words from selected mounted PDF pages. Exact per-page whitespace
and scalar selection remain; duplicate occurrences count as separate pages,
empty/hidden-only fragments add no separator, and permission/viewport ownership
is preserved. Focused RED9failed/9passed became GREEN18passed; the full frontend
passed1,747tests/246files. The normal optimized Windows candidate passed eight
exact detached-copy assertions and one restricted-source assertion, using only
new authored public PDFs and actual DOM selection. Originals are unchanged and
the owned app stopped; no system clipboard operation was performed.

The sole final review found no findings. Native/shared inputs exactly match the
completed CID qualification and retain its composite/profile/32-ignore meanings;
there is no fresh reader-copy native suite or physical/virtualized-page guarantee.
[Completion](../artifacts/reader-copy-pages-20261115/completion.json),
[review](../artifacts/reader-copy-pages-20261115/review/review.md), and
[dispositions](../artifacts/reader-copy-pages-20261115/review/disposition.json)
record exact scope. No package/version/launcher promotion. Next reconcile the
reviewed CID and reader source fixes for a separate development integration;
the broad quality goal remains active. Earlier records below retain their scope.

Verified source component — 2026-11-15: **CID original-font deletion and re-edit**
now preserve dependent/shared text through a selected private font resource.
The current optimized Windows/CLI candidate passed edit, Undo/Redo, Save, reopen,
restore and retained-invalid-draft checks. Three desktop outputs and 15 native
saved pairs have independent font/text/paint/pixel checks. A final review found
no blocking product defect; its selected-spacing audit gap was reproduced with
an actual balanced TJ corruption, then corrected for the newly admitted root
witness. A stale module comment remains a deferred minor.

Fresh frontend passed 1,735 tests/245 files. The native qualification combines
complete 1,747/11 library correctness with 1,296/21 optimized integration results
across 150 targets after rerunning the sole corrected 38-case test target. The
raw full run retains its old-refusal failure; this is explicitly a same-production
composite rather than a fresh monolithic all-green run. [Completion](../artifacts/cid-dependent-cursor-20261115/completion.json),
[review and limits](../artifacts/cid-dependent-cursor-20261115/review/review.md),
and [dispositions](../artifacts/cid-dependent-cursor-20261115/review/disposition.json)
record exact scope, skipped cases and one evidence correction. No portable,
version, selected launcher or clipboard changes. Next: page boundaries in reader
copy; the broad quality goal remains active. Earlier package records below retain
their original scope.

Completed separate development portable — 2026-11-15: **Folio 0.53.0-dev.1**
includes the reviewed workspace Find/Replace and atomic CLI/MCP replacement.
The actual extracted binaries passed retained editing/forms/OCR/page-composition
coverage and the new replacement workflows. Independent saved-output checks cover
13 replacement PDFs/28 pages; Cancel, exact Undo/Redo and native reply cancellation
were checked on the compiled desktop app. The history workload passed 105 edits,
100 Undo/100 Redo and 300 saved-page checks under the original sampled memory limits.

Fresh frontend evidence is 1,735 tests/245 files. Native package evidence retains
193/1 current ordinary optimized integration and 1,745/11 prior library correctness
as distinct scopes; the latter predates the two-file Save correction. The reviewed
8,534-member seal passed 58 final rejection controls plus relocated and archive-only
verification. One post-review archive-representation correction passed 61 focused
and seven standalone tests, preserving original review pins and failed attempts.
[Completion and limits](../artifacts/portable-053-20261115/completion.json) and
[final controls](../artifacts/portable-053-20261115/final-controls-1/result.json)
bind the exact package. Selected 0.50, separate 0.51/0.52 and the launcher are
unchanged. Physical clipboard/IME, broader compatibility/performance and commercial
parity remain open; the broad goal remains active. Earlier entries below retain
their historical scope and build-time status.

Verified development component — 2026-11-14: document Find now supports
**Match case** and **Whole words**, shared Unicode folding, per-tab options and
wrapped keyboard navigation. A final review identified an inherited partial-result
tab-return jump. Two delayed protected-search regressions reproduced the wrong
scroll and passed after one fix; the complete frontend passed 1,704 tests/240
files. The corrected normal optimized Windows candidate passed 38 observations
and 24 real native search replies, including a held second-page response with
unchanged saved/partial/final scroll. The App regressions also assert that no
reading-history records are added. Original PDFs are unchanged and
the owned app stopped. [Completion](../artifacts/document-search-options-20261114/completion.json),
[review](../artifacts/document-search-options-20261114/review/review.md),
[checkpoint](../artifacts/document-search-options-20261114/checkpoint.json).
Native results retain their narrower recorded profiles and qualified reuse after
the frontend-only fix. This Find component is separate from the completed 0.52
portable and selected 0.50; physical input and broader compatibility/performance
remain open. [Find policy](document-find.md).

Documentation reconciliation — 2026-11-14: the separate 0.52 package completed
reviewed extracted acceptance, 50 final negative controls and standalone
relocation/archive-only checks. Earlier entries below are historical stage
records. [Current build status](development-build-status.md) distinguishes the
selected 0.50, preserved 0.51, completed 0.52 and later source Find candidate.
The earlier clipboard observation is historical; physical-input acceptance is
still open, with no new clipboard probe or operation.

Verified development component — 2026-11-13: **Find and Replace in the current
paragraph** now supports literal text, Match case, Whole words, wrapped
Next/Previous navigation, and Replace/Replace all with one local Undo. It
preserves surrounding styles and the original source-bound Preview/Apply route.
Ctrl+F/Ctrl+H open the local panel from text; F3/Shift+F3 navigate while open.
First Escape closes Find from paragraph controls; the next retains normal
paragraph cancellation. Nested font dialogs retain their own Escape ownership.

The single final review found two Important defects: rejected word/grapheme
candidates hid later valid matches, and Escape from sibling controls could
discard the paragraph draft. Both were reproduced and fixed in one TDD pass.
Fresh corrected checks pass: 1,630 frontend tests / 234 files, 148 focused tests,
normal optimized GUI with 26 exact resources, and a compiled Windows workflow
covering both findings, mixed fonts/colors, local/document Undo/Redo, Cancel,
760px controls and Preview/Apply/save/reopen. Independent text/style/line-baseline,
footer-glyph and outside-fixed-mask pixel checks pass, with three actual
corruptions rejected. The owned app was stopped. The maximum-size 4,096-match
model case takes about 9ms in the retained single-host Node observation; this
does not qualify general GUI latency or sustained resources.

[Completion, scope decisions and costs](../artifacts/paragraph-find-20261113/component-completion.json),
[final review](../artifacts/paragraph-find-20261113/review/review.md),
[corrected source/evidence checkpoint](../artifacts/paragraph-find-20261113/post-review/checkpoint.json).
This scope is the current styled paragraph, not whole-document replacement or
universal language/producer/IME/accessibility certification. Native/shared inputs
remain unchanged; no fresh native suite, CLI or portable is claimed. Selected
0.50 remains unchanged, and the earlier real system Ctrl+V gate remains open.
Next reconcile accepted frontend improvements for a separate development
integration, then continue broader existing-text and sustained-resource quality.

In-progress development component — 2026-11-13: multiline paste in existing-text
editing now offers **Paste as paragraph**, preserving surrounding draft text,
hard/blank lines, the captured caret, chosen font, and Undo. Single-line Apply
is blocked while a paste is staged; Discard restores the original input selection.
The final review's two Important findings were corrected in one TDD pass:
font coverage uses the pasted replacement, and atomic styled transfer accepts
valid final-size replacements without an oversized intermediate state.

Fresh post-fix checks pass: 1,601 frontend tests across 232 files, 119 focused
tests, a normal optimized GUI with all 26 unchanged resources, three authored
saved/reopened PDF witnesses, and a 4096-byte transfer/refusal witness. Independent
MuPDF/pypdf checks verify complete text, blank-line geometry, embedded font bytes,
footer glyphs and unchanged pixels outside the fixed paragraph area; three actual
corruption controls are rejected. The isolated owned app was stopped.

**Acceptance remains incomplete:** system clipboard access returned error 5.
Compiled WebView2 tests used constructed paste events and CDP keys; they do not
prove real Ctrl+V or IME behavior. No clipboard contents were changed. The new
paste code is not in the selected 0.50 portable. Native/shared inputs remain
identical; no fresh native, CLI, portable, printing, security or sustained-resource
qualification is claimed. The historical build2 source-summary discrepancy is
deferred with an additive correction; the current build4 metadata is correct.
[Post-fix qualification and open gate](../artifacts/paragraph-paste-20261113/post-review/qualification.json),
[final review](../artifacts/paragraph-paste-20261113/review/review.md),
[rulings and evidence](../.superpowers/sdd/2026-11-13-paragraph-paste/progress.md).

Selected development portable — 2026-11-13: **Folio 0.50.0-dev.1** now
includes the accepted desktop build-boundary improvement, CLI/MCP page
organization, and editable multi-document composition. Protected-source launch
credentials, close/Apply/re-edit workflows and native Windows output paths were
checked on the actual extracted GUI/CLI binaries. The local launcher resolves to
0.50 under PowerShell 5 and 7; selected 0.49's executable/checkpoint remain intact.
No normal user app session was opened for this promotion.

Fresh qualification includes 1,554 frontend tests across 230 files, the normal optimized
GUI/default CLI build with 26 renderer resources, all 28 retained acceptance stages
and 8 additional checks. The full 105-edit/100-Undo/100-Redo and 300 independent saved-page
checks pass under unchanged 512 MiB native / 1 GiB tree sample limits. Native 1,596 passed / 11 ignored
library correctness plus 120 ordinary optimized integration results are qualified
prior current-component evidence through exact source and six version tokens;
this is not a fresh 0.50 or all-project native run or a peak/leak guarantee.

The one final packaging review identified two Important evidence defects:
missing page-MCP export/witness bytes, and a missing join to accepted native-log
pins. Both were reproduced and fixed in one pass; 67 helper tests pass. The 7,018
indexed-file reviewed seal passes 33 corruption/omission checks, relocated-directory
and archive-only verification. The initial incomplete candidate and failed tests
are preserved. Build-time distribution documents retain their explicitly labeled
status snapshot; this live record supplies the final selection state.

[Reviewed checkpoint](../artifacts/portable-050-20261113/sealed/checkpoint.json),
[review and fixes](../artifacts/portable-050-20261113/review/dispositions.json),
[final controls](../artifacts/portable-050-20261113/final-controls-1/result.json),
[local selection](../artifacts/portable-050-20261113/promotion-1/result.json).
The broad goal stays active. Continue existing-text/paragraph usability and
sustained-editing resource work. Broader producer/platform coverage, printing,
signatures/accessibility, and the historical 0.46 OCR reopen timeout remain open;
this development integration grants no public-release/commercial-parity approval.

Verified development component — 2026-11-13: CLI/MCP now composes multiple PDFs
into an editable private document or exclusive new export. Source identities
preserve repeated-field sharing while independent files retain separate answers.
Per-source launch credentials survive preview Apply and later edits after the
original document closes; passwords stay out of tool arguments and result data.

The single final review's two Important findings were reproduced and corrected
in one TDD pass: owned plaintext parsing buffers now clear on every exit, and
capture rejects observed source growth/truncation below the aggregate limit.
Fresh corrected checks: 1,596 library passed / 11 ignored (Folio opt0, release
dependencies), 120 tests across eleven ordinary optimized integration targets,
normal optimized default CLI/custom-protocol GUI with 26 exact resources, 15
independent saved-PDF witnesses, and 16 actual corruption controls. Exact-binary
protected composition/chained editing, a valid 512KiB MCP frame, native Windows
paths, and actual GUI fill/text-edit/save/reopen pass. Original failures and all
review evidence are preserved; no second review was requested.

[Completion and rulings](../artifacts/multi-document-automation-20261113/component-completion.json),
[final review](../artifacts/multi-document-automation-20261113/review/review.md).
One Minor guide contradiction is deferred to distribution-document reconciliation.
This is authored Windows qualification, not every producer/platform, a fresh full
frontend/all-integration run, process-wide secrecy, atomic filesystem capture,
portable promotion or commercial parity. Native mixed-form-language/unsupported
semantics/encryption refusals remain. Selected 0.49 and the broad goal stay active.
Next reconcile distribution guidance and qualify the accumulated development
components in a separate portable batch, then continue editor usability work.

Verified development component — 2026-11-13: CLI/MCP page organization now
selects, reorders, duplicates and rotates pages through the desktop native export
engine. Private organized document IDs support continued text/form editing;
exports create exclusive new PDFs. Exact-copy requests retain original bytes,
while changed plans enforce native permissions and preserve supported PDF graphs.

Complete library correctness: 1,576 passed / 11 ignored (Folio opt0 with release
dependencies). Nine ordinary optimized integration targets: 99 passed. Normal
optimized GUI/default CLI and 26 resources are bound to 12 independently checked
saved PDFs and nine corruption controls. Actual Windows GUI edit/save/reopen and
exact-candidate protected CLI/native-path MCP workflows pass. The original GUI
harness failure is preserved; its corrected sequence reused the same binary.

One final review found no blocking defect. Deferred evidence: independent link
hitbox/destination coordinates and valid near-maximum-frame request IDs. This is
local Windows qualification, not a fresh full frontend/all-integration run or a
portable release. Selected0.49 remains unchanged; the broad goal stays active.
[Completion](../artifacts/page-organization-automation-20261113/component-completion.json),
[review and limits](../artifacts/page-organization-automation-20261113/review/review.md).
Next design multi-input automation composition, including per-source passwords
and cross-document field naming, before a separate portable qualification.

Verified development component — 2026-11-13: desktop frontend assets now belong
to the small GUI binary instead of the PDF engine library. The exact same
generated-CSS change took 730.157 seconds before and 27.928 seconds afterward,
with Cargo confirming exact engine-library reuse (hash, size and timestamp).
The changed CSS rendered in the real app. Restoring the original assets took
30.394 seconds; all original generated bytes are restored.

Normal optimized GUI/default CLI builds, actual Windows text/paragraph/offline
OCR workflows, seven independently checked saved PDFs and default CLI inspection
of the GUI output pass. The single scoped review found no actionable defects;
all 202 review pins matched. [Completion](../artifacts/desktop-build-boundary-20261113/component-completion.json),
[review](../artifacts/desktop-build-boundary-20261113/review/review.md).
Only two startup files changed. No new whole frontend/native suite is claimed.
These are one-host warm-cache build measurements, not general application-speed,
memory, other-platform or release/parity certification. Selected 0.49 remains
unchanged. Next use the improved iteration loop for user-facing work, beginning
with design of CLI/MCP page organization through the shared native export engine.

OCR reopen investigation — 2026-11-13: the historical 0.46 thirty-second
timeout remains unresolved. One retained optimized native engine completed 26
opens; five fresh GUI profiles completed 31 native open calls, including three
byte-identical original workflow replays on 0.46. None reproduced the timeout.
The original failed evidence is preserved. Passive native timing, public response
identity and owned-window capture are ready for a recurrence. These bounded
single-host observations justify no product fix or universal reliability claim.
[Evidence and limitations](../artifacts/ocr-reopen-phase-20261112/summary.json).
Next measure and address the observed frontend/native build dependency coupling.

Qualified local development package — 2026-11-12: **0.49.0-dev.1 is selected**.
It delivers the precise numeric keyboard correction: Tab, Shift+Tab and
programmatic focus replace the full exact draft, while pointer clicks preserve
native caret placement. Fresh 1,554 frontend tests / 230 files, normal optimized
GUI/default CLI, ZIP/outside-checkout extraction and all 28 runtime stages pass.
Existing Unicode/CFF, forms, OCR and navigation audits pass, along with numeric
keyboard, pointer, precision and minimum validation on the extracted app.

The full 105-edit / 100-Undo / 100-Redo workflow and independent glyph/RGB checks
of all 300 saved pages pass. After 105 edits, the recorded sample is 274,968,576
native / 984,072,192 tree bytes, meeting unchanged 512 MiB / 1 GiB targets at the
recorded natural scaling. These are selected single-host samples, not peaks,
leak freedom or speed proof. Native 2,784/32 remains qualified prior evidence
under its original profiles.

The one final review found a mandatory nested-evidence gap. Five failing
regressions reproduced it; 42 helper tests pass after correction, with original
reviewed inputs and exact correction provenance retained. The 8,260-file seal,
33 negative controls, relocation/archive-only checks and atomic local selection
with PowerShell 5/7 resolution pass. Earlier 0.48 is preserved; the normal app
was not automatically opened. [Completion](../artifacts/portable-049-20261112/component-completion.json),
[review](../artifacts/portable-049-20261112/review/review.md),
[checkpoint](../artifacts/portable-049-20261112/sealed/checkpoint.json).
No public release, commit, merge or parity certification. The broad goal stays
active: next investigate the earlier OCR reopen timeout with phase evidence and
assess build turnaround through controlled measurement. Packaged docs remain
snapshots from the build.

Historical verified component — 2026-11-12: precise numeric fields restore full-value selection after keyboard focus expands the exact draft. Actual Windows Tab, Shift+Tab and bare programmatic focus replace rather than append digits; pointer clicks preserve native caret placement, focus/blur retains precision, and native minimum validation still disables invalid previews. The one review finding has RED/GREEN coverage;1,554frontend tests/230files, a normal optimized GUI and13actual Windows observations pass. [Component evidence](../artifacts/numeric-focus-20261112/component-completion.json) records the reporting-label reconciliation and scope. This component was subsequently integrated and qualified in portable049above.

Historical qualified local development package — 2026-11-12: **0.48.0-dev.1 is preserved**.
It delivers cancellation and native file-picker ownership, reduces retained decoded
page images from 96 MiB to 32 MiB and removes only modal backdrop blur. Full render
resolution, mounted/shared leases, two rendering slots, 60 entries, dimming, focus
and all 100 history states remain intact. Cold revisits can render again.

Fresh acceptance: **1,548 frontend tests / 230 files**, normal optimized GUI/CLI,
and **27 actual extracted-package stages**. The 105-edit/100-Undo/100-Redo,
save/reopen and independent 300-page RGB/glyph audit pass. The selected after105
sample is 270,020,608 native / 965,029,888 tree bytes at natural DPR 1.5, below the
unchanged 512 MiB / 1 GiB targets. This is not peak/leak/low-memory or speed proof.
Native 2,784/32 is qualified prior reuse with original profiles; the accepted
cancellation component's four optimized tests are separate evidence.

One combined review found no demonstrated defects. The **8,193-member checkpoint**,
**29 negative controls**, relocation and archive-only checks pass. Atomic local
selection and PowerShell 5/7 ResolveOnly pass; earlier packages/failures remain.
[Completion and decisions](../artifacts/portable-048-20261112/component-completion.json),
[review](../artifacts/portable-048-20261112/review/review.md),
[checkpoint](../artifacts/portable-048-20261112/sealed/checkpoint.json).
The earlier OCR reopen timeout remains unresolved. Broader producer/display,
printing, signatures, accessibility and Adobe/Foxit parity work remains active.
No public release, commit, merge or push. Packaged docs are build-time snapshots;
the current repository status is recorded here after qualification.

---

Historical component record — 2026-11-12: **cached-page render scheduling** is implemented and verified in a normal optimized GUI candidate. The shared cache starts at most two adapter renders, cancels queued work after its last viewer leaves, keeps shared/mounted images valid, preserves the60entry/96MiBidle LRU policy and isolates adapter namespaces. Native PNGs/SVG geometry and exports are unchanged. This limit does not cover standalone/composed preview APIs.

Qualified combined local development package — 2026-11-12: **0.45.0-dev.1** is selected locally. It delivers the reviewed cached-page render queue through desktop, CLI and MCP: at most two cache requests in progress, with abandoned queued work cancelled. The preserved 0.44 package remains intact.

Fresh acceptance passes **1,528 frontend tests / 228 files**, normal optimized GUI/CLI builds and all **19 extracted-package stages**. The original **2,747 native passes / 32 skips** remain qualified reuse with their original Folio-opt0 library correctness and optimized integration/bin profiles. Separate native/version/shared equality and reviewed-parent authority checks precede the exact five-file/six-token metadata transition.

Actual extracted navigation stays within two outstanding renders and passes eight exact native/screen comparisons and three measurement/pixel corruption controls at natural DPR 1. The new package also passes 52 CLI calls, four MCP sessions, 28 independently audited Unicode saves, seven core text/paragraph/OCR saves, 82 saved form states, and all 300 saved pages after 105 edits / 100 Undo / 100 Redo. Eight history controls and owned-process/profile cleanup pass. The selected after105 sample is 240,766,976 native / 861,224,960 process-tree bytes, below the original 512 MiB / 1 GiB targets; these are discrete observations, not peak/leak or comparative-speed certification.

The single final scoped review found no concrete findings or deferred minors. The **6,950-file checkpoint** passes **15 negative controls**, relocated verification and archive-only verification. Native Windows path-alias behavior has observed RED/GREEN regression evidence. PowerShell 5/7 selects the verified 0.45 executable without starting the normal app. No commit, merge, push or public release occurred.

[Executable](../artifacts/Folio-v0.45.0-dev.1/Folio.exe), [ZIP](../artifacts/Folio-v0.45.0-dev.1-windows-x64.zip), [checkpoint](../artifacts/portable-045-20261112/sealed/checkpoint.json), [review](../artifacts/portable-045-20261112/review/review.md), [completion and rulings](../artifacts/portable-045-20261112/historical-completion.md). Checkpoint SHA-256 `61e574e6060752ce18c52f2d514919ad10624d46e91a40f4714b6d6aa2d7c3bd`; completion `f8a2e12255766fcc5483ad54fa7ad191d623c34dc654dfbd1255d520c7082dc4`. Packaged documents retain their integration-time snapshots; these repository status notes were updated after qualification.

The concurrency guarantee covers the shared page-image cache. Other preview APIs, broader display/producer/font compatibility, sustained/peak and low-memory behavior, private-source resource workloads, physical printing, signatures, accessibility/clipboard and Adobe/Foxit parity remain open. Evidence verification retains third-party audit results rather than rerunning those auditors; independent MCP temporary-preview PNG fidelity is not certified. The broad goal remains active.

---

Integration-start record — 2026-11-12: **0.45.0-dev.1** combines the reviewed cached-page render queue with the existing desktop/CLI/MCP package. The accepted **0.44** launcher remains selected until fresh frontend, normal build, extracted navigation/editing/OCR/forms/history acceptance, final review and standalone evidence checks pass. Native results remain explicitly qualified reuse with original profiles. This is an integration record, not package acceptance.


The observed hook baseline started80requests before any completed; corrected regression starts2anddispatchesonlyretainedpage79afterabandonment. Final fresh frontend1528/228/default5000ms/twoworkers passes after fixing the preserved close-source timing regression. Actual Windows/public300page/48trustedwheel navigation records213requests/peak7forreleased044and206/peak2forcandidate; all8native/screenRGBAcomparisons are exact,3measurement/pixel corruptions reject, and5text/paragraph PDFs pass independent/structure/history/reopen checks. No synthetic delays/forcedGC/DPR emulation; actualDPR1. Request totals are not a latency or percentage-speedup claim.

One final scoped review found no actionable defects. [Completion and rulings](../artifacts/page-render-scheduling-20261111/historical-completion.md), [checkpoint](../artifacts/page-render-scheduling-20261111/checkpoint.json), [review](../artifacts/page-render-scheduling-20261111/review/review.md). CP56cf6483dee272ea0faa775363d4457603d87f51f73dc8fac70ce6bedeb5d0b7; completioneea0ba23361ec51e3e58b0dfaa1a1dc9d63f57a73cf61f195177995b2bed42cc. Native2747/32is qualified unchanged-native/shared reuse with original profiles; not fresh execution. The234file local component index references the preserved044authority; it does not claim archive-only reproduction or a new portable/CLI. **At this component’s completion, 044 remained selected; package integration followed in 0.45 above.**

Broader sustained/peak memory, permanent-backend-stall recovery, fractional/alltransform/focus coverage, other rendering APIs/producers/hosts and commercial parity remain open. Earlier canvas display failures remain blocked; no display tolerance or memory budget was loosened. The broad goal remains active.

---

Qualified combined local development package — 2026-11-11: **0.44.0-dev.1** is selected locally. It delivers the reviewed Greek/Cyrillic existing-text component through desktop, CLI and MCP. Fresh 1,517 frontend tests / 226 files, normal optimized GUI/CLI builds and all 17 extracted acceptance stages pass. The 2,747 native passes / 32 skips are exact version-only qualified reuse: 1,556 Folio-opt0 library correctness and 1,191 optimized integration/bin passes across 139 targets.

Actual extracted acceptance covers 52 CLI calls, four MCP sessions, 28 independently audited Unicode saved PDFs, three complete-page Undo comparisons, seven core text/paragraph/OCR saved PDFs, 82 saved form states, and all 300 saved pages after 105 edits / 100 Undo / 100 Redo. Eight history negative controls and owned cleanup pass. The selected after105 sample is 298,684,416 native / 787,931,136 process-tree bytes, below the original 512 MiB / 1 GiB targets; these are discrete samples, not peaks/leak/low-memory or general speed certification.

One final scoped review approved the frozen integration. The 6,899-file checkpoint passes 13 negative controls, relocation and archive-only verification. The initial omission test targeted an unused duplicate preview instead of its required bound copy; the failed attempt is preserved, the corrected full control suite passes, and the original checkpoint/application bytes were unchanged. PowerShell 5/7 resolves the new target without launching the app; 0.43 remains preserved.

[Executable](../artifacts/Folio-v0.44.0-dev.1/Folio.exe), [ZIP](../artifacts/Folio-v0.44.0-dev.1-windows-x64.zip), [checkpoint](../artifacts/portable-044-20261111/sealed/checkpoint.json), [review](../artifacts/portable-044-20261111/review/review.md), [completion and rulings](../artifacts/portable-044-20261111/historical-completion.md). CP a426ddefb2e5ed235f94f4cc7cca8819ea9941e24b89a2f55c82f4db9407e8e8; completion 8289ceeefd2e6c797d60cf5727f722502774881700b51cce8593d0ae181744e6. These repository notes were updated after qualification; packaged documents remain their integration-time snapshots.

Broader producer/complex-script compatibility, sustained/peak resource behavior, private-source resource workloads, physical printing, signatures, installed clipboard/IME/accessibility and commercial parity remain open. MCP temporary preview PNG fidelity and reproducible external auditor execution from the evidence archive alone are not certified. The broader goal remains active.

---

Reviewed local component — 2026-11-11: **source-painted/scrolled List filling** is complete in the [development candidate](../artifacts/list-selection-proof-20261111/build-2/candidate/Folio.exe). It can fill, clear, save and re-edit proved selection backgrounds, including linked widgets, while keeping source frames. Ambiguous mixed paths, paint over text and unproved oversized row backgrounds refuse atomically. A lone visible row without observed band authority remains outside optional repair; legacy-supported paths stay unchanged. The qualified **0.41 portable and launcher remain unchanged**; combined package integration is separate.

The single fresh source review found three consequential defects. All were reproduced on the normal CLI, covered by six observed failing regressions and corrected in one inline pass, with no re-review. Corrected evidence: **2,729 fresh native passes / 32 explicit skips** (1,556 library correctness tests with Folio at opt-level 0 and 1,173 optimized integration passes over 136 targets, plus docs), fresh normal GUI/CLI/frontend builds, exactly 25 resources and qualified reuse of 1,517 unchanged frontend tests / 226 files. The 36 CLI saves and 12 desktop saves/reopens pass independent checks on **60 widget appearances** at 72/144 dpi; four MCP discards and seven atomic refusals (custom artwork, precision boundaries and four review triggers) pass. Owned process/port and two QA profiles are cleaned.

[Completion, scope decisions and costs](../artifacts/list-selection-proof-20261111/historical-completion.md), [original review and final disposition](../artifacts/list-selection-proof-20261111/review/dispositions.json), [checkpoint](../artifacts/list-selection-proof-20261111/checkpoint.json). The accepted component binds **7,601 pins / 2,199 current input files**; six corrupted-byte controls reject and the relocated archive verifies with outside file reads denied. CP SHA-256 `9fdfe515847638056fa02e8cbdbb6d938ce9733d3704549868ef762842a42488`, completion `e0b13b9268aa6309d183837a4c56b43ad3a6bda3c3e0e8c080ff76dc3a204ff7`. The first self-changing-log seal and all earlier application failures remain preserved. Broader producer/transform, peak-resource/latency, printing/signature/accessibility and commercial-parity work remains open; the broad goal stays active.

Qualified combined local development package — 2026-11-11: **0.41.0-dev.1** now delivers the reviewed bordered-dropdown/plain-List filling support and shared retained-source backing through the combined desktop and CLI/MCP package. The local launcher selects verified0.41;0.39and failed0.40remain preserved.

Fresh acceptance passes **1,517frontend tests /226files**, normal optimized GUI/CLI builds, all**37CLI/MCPworkflows**, desktop text/paragraph/OCR, selection, combined removal/missing-original recovery and**144independently bound baseline saved outputs**. Native evidence is explicitly qualified reuse of the exact reviewed520f/version040implementation through five metadata-token substitutions:**1,168optimized integration/bin +1,526Folio-opt0 library passes /32ignores**, not a fresh041native run.

The extracted package passes**189Preview/Cancelcycles**, original-quiz and separate300-page**105edit/100Undo/100Redo**histories, independent glyph/page/RGB checks on all300savedpages, eight corrupted-evidence controls and three draft-to-paragraph handoffs. The original first-after105sample passes at**283,955,200native /981,282,816process-tree bytes**, below512MiB/1GiB. These are single-host discrete observations, not peak/leak/low-memory or general speed certification. New form acceptance adds**82actualsaves /164RGBchecks /five typed refusals**, including desktop Undo/Redo and exact owned cleanup.

One final scoped review found no consequential defects or deferred minors. The initial test-runner absolute-path failure and its3-case RED/GREEN correction remain preserved; it occurred before runtime and did not replace a resource sample. Historical corruption/independence controls, all**12,473checkpoint pins**, local promotion and both PowerShell resolve-only hosts pass. No app was automatically opened; no commit, merge, push or public release occurred.

[Executable](../artifacts/Folio-v0.41.0-dev.1/Folio.exe), [ZIP](../artifacts/Folio-v0.41.0-dev.1-windows-x64.zip), [checkpoint](../artifacts/portable-041-20261111/checkpoint.json), [review](../artifacts/portable-041-20261111/review/review.md), [completion and rulings](../artifacts/portable-041-20261111/historical-completion.md). These repository status notes were updated after sealing; packaged documentation remains its integration-time snapshot. Source-painted/scrolled Lists, broad producer/font/complex-script compatibility, direct spill/write/flush faults, full512MiBcapture/worst-case costs, printing, installed IME/clipboard/accessibility, signatures, power-loss/fullUndo recovery, other hosts and commercial parity remain open. The broad quality goal stays active.

Integration-start record — 2026-11-11: **0.41.0-dev.1** integrates the reviewed compound-dropdown/plain-List support and shared retained-source backing. Accepted **0.39 remains the launcher**; failed 0.40 and the insufficient standalone idle-reader experiment retain their original results.

The [reviewed storage component](../artifacts/shared-source-blocks-20261111/historical-completion.md) binds 2,694 native passes /32 ignores under explicit optimized-integration and Folio-opt0 library correctness profiles, 101 distinct retained versions with exact cold reload/reopen, and a normal optimized GUI105edit/100Undo/100Redo/all300savedpage glyph/RGB check. Its first matching-natural-display after105sample passes the original targets at232,988,672native /961,728,512tree bytes. This is selected evidence, not peak/leak/low-memory or general speed certification. The shared-prefix spill-error direct test and full512MiBcapture remain coverage gaps.

The new package must run fresh frontend/build/extracted CLI/MCP, desktop, recovery, selection/output, full resource/history and82form-save checks. Native evidence may be reused only under the exact five-file040to041metadata transition and unchanged implementation/renderer/shared input maps; no fresh041native run is claimed. Printing, accessibility, signatures, complex scripts, wider producer/device compatibility and Adobe/Foxit parity remain active work.

Qualified combined local development package — 2026-11-10: **0.39.0-dev.1** now combines the reviewed 64 MiB decoded-source cache and the OCR readiness correction. OCR review fields remain disabled until the initial preview is ready, preventing silently ignored corrections; Cancel stays available. All 100 Undo/Redo states and original source bytes remain preserved.

Fresh evidence passes **1,517 frontend tests /226 files**, optimized desktop and CLI builds, all **37 CLI/MCP workflows**, desktop text/paragraph/OCR, combined removal and missing-original recovery, and **144 independently bound saved outputs**. Native correctness is explicitly qualified reuse of the actual caf/version-37 suite: **1,159 optimized integration/bin +1,521 Folio-opt0 library passes, with 32 skips**. Exact native/shared input equality and only permitted metadata transformations connect that suite to the new package; it is not a fresh 0.39 native run.

The first serialized **189 Preview/Cancel cycles** passed the original latency and sampled-memory gates. Both the original quiz and a separate generated **300-page document** passed **105 edits /100 Undo /100 Redo**; all 300 saved pages passed source-bound independent glyph/style/font/pixel checks. The original after-105 sample targets passed at **399,040,512 native bytes /989,151,232 whole-process-tree bytes**, below **512 MiB /1 GiB**. Three extracted quiz/form/font handoff cases and strict owned-process/profile cleanup passed. These selected samples do not establish peaks, leak freedom, low-memory hardware behavior or universal speed.

The fresh scoped review found no demonstrated P0–P3 defects. Three cosmetic console/provenance labels are retained with explicit dispositions; authoritative comparisons, checkpoint and launcher identities are correct. Historical corruption/independence and both PowerShell resolve-only gates passed. The checkpoint verifies **6,422 historical pins** after local promotion; no app was automatically started and no public release, commit, merge or push occurred. Accepted 0.36 and failed 0.37/0.38 remain preserved.

[Qualified executable](../artifacts/Folio-v0.39.0-dev.1/Folio.exe), [portable ZIP](../artifacts/Folio-v0.39.0-dev.1-windows-x64.zip), [checkpoint](../artifacts/portable-039-20261110/checkpoint.json), [review](../artifacts/portable-039-20261110/review/review.md), [all review rulings and costs](../artifacts/portable-039-20261110/review/dispositions.md). These repository status notes were updated after sealing; the reviewed ZIP remains byte-for-byte unchanged. Broader producer compatibility, everyday editing latency, low-memory behavior, printing, accessibility, signatures and commercial parity remain active work. Recovery demonstrates current-state restoration, not durable full Undo history or power-loss guarantees.

Next combined candidate in qualification — 2026-11-10: **0.37.0-dev.1** integrates reviewed request-local PDF parse reuse. Accepted **0.36 and its launcher remain unchanged** until separate package qualification succeeds. Fresh 0.37 frontend evidence passes **1,516 tests /226 files**; extracted build/runtime/resource acceptance is still pending at this entry's date.

The implementation authority is the [sealed cache milestone](../artifacts/request-parse-reuse-20261109/checkpoint.json), with **2,679 native passes /32 explicit skips** under separate optimized integration and Folio-opt0 library profiles, 1,208 independently checked native saved pages, and a normal profiling-disabled GUI history with105edits/100Undo/100Redo and300independently checked saved pages. Its selected native speed gate and original512MiB native/1GiB tree after105sample targets passed. Tree headroom was only13.61MiB; there is no continuous-peak, general-leak or universal/default-GUI speed claim. The [review disposition](../artifacts/request-parse-reuse-20261109/review-disposition.json) records the deferred raw-encrypted-metadata admission case and the narrower exclusion of decrypted/key-bearing state.

Package qualification must preserve these source/input authorities and explicitly reuse native evidence only for the exact five-file version transition. Fresh extracted acceptance includes the usual quiz resource history **and a separate generated300-page history**, with unchanged selected targets, all saved-page audits and strict owned-process/profile cleanup. Printing, broad producers, accessibility, signatures, low-memory hardware and Adobe/Foxit parity remain open; the broad goal stays active.

Qualified local draft-handoff candidate — 2026-11-09: Edit paragraph now carries the replacement and selected font from Edit text into the correct source piece, retaining surrounding styles and one local Undo/Redo item. Uniform PDF formatting uses the native styled editor too. A changed handoff into an older uniform-only adapter is refused while the original input/font remains available; unchanged legacy entry continues.

Fresh frontend evidence passes **1,516 tests /226 files** and TypeScript/Vite. Fresh native core evidence passes **1,159 optimized integration/binary tests** and **1,496 opt-level=0 library correctness tests**, with **32 skips**. After two reviewed UI-only compatibility corrections, explicit qualification proves identical Rust/dependency/renderer/native-fixture bytes; this is qualified native reuse for the final candidate fingerprint, not a relabeled whole-product native rerun.

Three compiled Windows workflows pass typed handoff, local and workspace Undo/Redo, Preview/Apply and save/reopen: the original uploaded quiz, a generated shared form, and an explicit Courier New font change. Independent saved-file checks retain 1,202 unrelated quiz glyphs, 69 unrelated glyphs in each public form case, and exact RGB outside fixed source-authorized areas at 72/144 dpi. The chosen font's used embedded program is verified by full name and hash; it remains limited to the selected piece. All four observed process identities, including a preserved failed helper attempt, and their private WebView profiles are absent. Original sources and unsuccessful helper/audit attempts remain preserved; private quiz content stays outside the portable and review.

Candidate executable SHA256 `b90dbfa822636445e0ecf2e9c5002e20931657bbe993ed336982494068950d06`, source fingerprint `0106cae20efd08520d52ee98f1465f3b45bec47e3d5893e4fa421adedc027a05`. [Completion and limits](../artifacts/text-paragraph-draft-20261109/completion.json), [review](../artifacts/text-paragraph-draft-20261109/review/review.md), [corrections](../artifacts/text-paragraph-draft-20261109/review/dispositions.md). This is a local GUI candidate; accepted combined 0.35 remains the launcher target. Next integrate this improvement into the combined portable, then investigate measured larger-document native editing costs. The broad goal remains active; no commercial parity, new resource-quality, printing, accessibility or signature certification is claimed.

Accepted combined local development portable — 2026-11-09: **Folio 0.35.0-dev.1** integrates continuous Edit mode, lazy selection geometry and the unobstructed instruction row. Accepted 0.34 and all prior packages remain preserved. The local launcher now resolves reviewed, sealed 0.35 under PowerShell 7 and Windows PowerShell 5; promotion did not start the app.

Fresh evidence passes **1,489 frontend tests /224 files**, optimized desktop/CLI builds, complete ZIP/extracted membership (**1,628 files**), 12 offline OCR assets and 567 dependency-license records. Extracted acceptance passes all 37 automation steps, desktop text/paragraph/OCR, combined removal and missing-original recovery, 144 explicitly bound independent outputs, 189 Preview/Cancel cycles and the quiz's 105 edits with 100 Undo/100 Redo. The 144 includes preview and smoke outputs; it is not 144 independently edited PDFs. Seven desktop roots, including preserved failed attempts, and four resource roots have completed identity/profile absence checks. Native 2,650-pass/32-skip evidence is explicitly qualified reuse with its original opt-level=0 library correctness and optimized integration profiles; no fresh native suite is claimed.

Two helper failures were corrected without changing the product or binaries: paragraph baseline capture waited only for the page image, and the OCR case used an older generic Save-dialog helper. Corrected paragraph-2 and OCR-2 pass with exact fidelity checks; original failures remain failures. One final review found no demonstrated P0–P3 defects. Five historical-independence/corruption controls pass. All **3,895 checkpoint pins** verify, and later launcher/documentation changes remain independent of that historical record.

A separate coordinator-verified check on the original uploaded quiz confirms direct insertion with the original embedded fonts, exact Undo/Redo/save/reopen, 1,234 unrelated glyph records unchanged and exact pixels outside the authorized trailing text area at 72/144 dpi. It also confirms that growth in an earlier text piece correctly refuses overlap with the separately positioned following piece. The packaged paragraph-history case covers reflow. The original upload remains byte-identical; the private source/results were outside the packaging review and are not included in the portable.

[Portable ZIP](../artifacts/Folio-v0.35.0-dev.1-windows-x64.zip), [completion](../artifacts/portable-035-20261109/completion.json), [checkpoint](../artifacts/portable-035-20261109/checkpoint.json), [review](../artifacts/portable-035-20261109/review/review.md). Archive SHA256: `86f960f2a7601d6842697960951fb1e98d6112379a0e08aeaec292d8897532ef`.

**Next:** make the direct-text-to-paragraph transition preserve the typed replacement; current callback inspection shows that it carries no draft. Then investigate measured larger-document native editing costs. The broad goal remains active; printing, low-memory hardware, accessibility, signatures and broad producer/script coverage remain open.

Large-document UI acceptance — 2026-11-09: the current optimized selection/instruction-row candidate passes **105 edits, all 100 Undo and 100 Redo states**, source-exact current accessible reading text, restored Select geometry/copy, Highlight activation and save/reopen on the generated 300-page PDF. An independent reader confirms all 300 saved pages' exact raw glyph data, boxes, rotation and full RGB at 72/144 dpi against the sealed previously audited output. Eight corrupted-evidence controls pass; all seven observed process identities and private profiles are absent.

The defined edit-105 sample meets both existing quality targets: native private bytes below 512 MiB and whole-tree private bytes below 1 GiB. These are single-host discrete samples, not peak bounds, before/after attribution or low-memory/leak acceptance. Native editing latency on this larger case remains a useful next investigation. No product source changed during this acceptance.

[Completion and limits](../artifacts/large-lazy-selection-20261109/completion.json), [audit](../artifacts/large-lazy-selection-20261109/audit.json), [checkpoint](../artifacts/large-lazy-selection-20261109/checkpoint.json). Next qualify combined local development portable 0.35 for the visible improvements, preserving accepted 0.34 and its launcher until verified. The broader goal remains active.

Qualified instruction-row correction — 2026-11-09: tool instructions now occupy a wrapping row above the PDF viewport, and placement actions size to their text. This fixes a reproduced case where the banner intercepted clicks on existing PDF text. Only two CSS rules changed over the qualified lazy-selection candidate.

Fresh 1,489 frontend tests, TypeScript/Vite and optimized GUI build pass. Compiled native acceptance passes all 12 layout checks at 1280px and 900px client widths, actual text-click/Cancel, image Cancel/Place/Undo, crop restoration and save/reopen without injected CSS. Independent checks confirm exact glyph data and full-page RGB at 72/144 dpi on both saved pages. Six audit corruption controls and five process-identity controls pass; all six observed process roots and private WebView profiles are absent. Native evidence remains explicitly qualified reuse, with 1,290 exact native product inputs and unchanged shared fixtures.

[Candidate and scope](../artifacts/tool-instruction-strip-20261109/completion.json), [checkpoint](../artifacts/tool-instruction-strip-20261109/checkpoint.json), [native audit](../artifacts/tool-instruction-strip-20261109/native-audit.json). Accepted combined 0.34 and its launcher remain unchanged. Next run the generated 300-page history/resource acceptance; broad parity remains open and the goal stays active.

Qualified local frontend candidate — 2026-11-09: continuous single/group text edits now stay in Edit, and inactive tools expose compact reading text while Select/Highlight restore measured glyph geometry. Accepted combined **0.34 and its launcher remain unchanged**.

Fresh evidence passes **1,489 frontend tests /224 files**, TypeScript/Vite and optimized GUI build. A matched generated two-page pair completes 105 edits, 100 Undo and 100 Redo per build, source-exact accessibility/copy, save/reopen and independent full-page RGB/glyph comparison. The scripted cycle median is **830→296 ms** in this one pair; observed whole-app memory after 105 edits is **1,027→702 MiB**. These are scoped single-host observations, not a general speed/leak or peak-memory guarantee. Compiled crop AX/copy checks pass five displayed orientations and a genuine first pointer Highlight gesture without injected styles. All 58 observed process identities and private profiles are absent. Native tests remain explicitly qualified reuse under their original profiles.

One final code review found no demonstrated defect in the three-file delta. Failed/interrupted attempts and corrected test oracles are preserved. Native diagnostics also found an existing instruction banner intercepting pointer input over text; **fix that next while preserving its action buttons**, then continue larger-document and practical editing qualification before the next combined portable. Broad commercial parity remains open.

[Candidate qualification](../artifacts/webview-retention-20261109/completion.json), [scoped checkpoint](../artifacts/webview-retention-20261109/checkpoint.json), [observations](../artifacts/webview-retention-20261109/comparison.html), [review](../artifacts/webview-retention-20261109/review/review.md) and [next work](../artifacts/webview-retention-20261109/next-work.md).

Accepted combined development portable — 2026-11-09: **Folio 0.34.0-dev.1** packages retained-source storage, retryable cold-source OCR errors and all prior desktop/CLI/MCP workflows. The accepted 0.33 files and source-qualified GUI remain preserved. This is a local development package.

Fresh verification passes **1,483 frontend tests / 223 files**, optimized desktop/CLI builds, complete ZIP/extracted membership (1,620 files), **37 automation steps**, **144 explicitly audited outputs**, desktop text/paragraph/OCR and missing-original recovery. Selected resource checks cover 189 preview/Cancel cycles and 105 applied history edits with 100 Undo/100 Redo steps. The isolated varied-preview repeat replaces its overlapped observation. Native evidence is exact version-only reuse of the sealed 2,650-test implementation, with original opt-level=0 library correctness and optimized integration profiles retained; no native result was relabeled.

One final review found a historical-checkpoint verifier coupled to live source. A reproduced helper-only fix and five independence/corruption controls pass; the package and runtime evidence remain unchanged. All **3,885 checkpoint pins** verify. The checkout launcher now resolves accepted 0.34 under PowerShell 7 and Windows PowerShell 5, after 12 launcher controls and deliberate checkpoint-bound promotion. No app was automatically opened by promotion.

[Portable ZIP](../artifacts/Folio-v0.34.0-dev.1-windows-x64.zip), [GUI](../artifacts/Folio-v0.34.0-dev.1/Folio.exe), [checkpoint](../artifacts/portable-034-20261109/checkpoint.json), [completion](../artifacts/portable-034-20261109/completion.json), [review and correction](../artifacts/portable-034-20261109/review-disposition.json). Archive SHA-256: `fca9816dcd7c89ca82a2ecb28ddb3cd806e211747666b9d1023a86d0afb69403`.

**Next:** investigate WebView retention and perceived paragraph responsiveness using owned diagnostics before changing caches. Prior source-storage observations retain their original binary identity; small scripted latency and post-close WebView variation remain open. Broad producers, physical printing, low-memory hardware, signatures/accessibility and commercial parity remain separate work. The overall quality goal stays active.

Accepted retained-source implementation — 2026-11-09: long-session source backing now uses independent compressed blocks, bounded raw/encoded caches and encrypted anonymous spill, while retaining all 100 Undo actions and exact source bytes. The one Important review finding (cold-source I/O incorrectly cached as absent OCR proof) is fixed with a failing/repair regression. Corrected native evidence passes **2,650 tests, zero failures, 32 skips**: 1,496 library correctness tests with Folio opt-level=0 plus 1,154 optimized integration tests across all 133 targets; profiles and original receipts remain explicit.

Fresh corrected desktop histories, independent saved-page audits and missing-original recovery passed. Accepted baseline/candidate sessions each cover 214 edits, 400 Undo and 200 Redo steps, 302 audited saved pages and 44 negative controls. The small resource pair was repeated under the current matching WebView/display; the internally matched large pair retains its earlier date. All 42 resource checkpoints match within their case. The small scripted edit median was slower, and post-close WebView memory varied; this milestone does not establish a general latency or whole-process memory improvement. The original display-mismatch failure, width-controlled diagnosis and overlapping-audit baseline remain preserved.

[Checkpoint](../artifacts/retained-source-storage-20261103/checkpoint.json), [corrected acceptance](../artifacts/retained-source-storage-20261103/final-acceptance-summary.json), [resource observations](../artifacts/retained-source-storage-20261103/final-comparison-v2.html) and [review disposition](../artifacts/retained-source-storage-20261103/review/correction-disposition.md). The prior sustained native workloads retain their original pre-OCR-correction binary identity; no old test was relabeled. Direct sealing/write/flush fault injection, broad producers, physical printing, low-memory hardware and commercial parity remain open. The accepted 0.33 portable is preserved. **Next:** qualify a combined 0.34 local development package under the [new plan](superpowers/plans/2026-11-09-portable-034.md). The broad quality goal remains active.

Final review correction in verification — 2026-11-03: one Important issue was reproduced and corrected: temporary cold-source I/O failure must not be cached as absent OCR ordering proof. The focused failure/repair regression now passes, and the full library passes **1,496 tests / 11 skips**. The corrected full native gate now passes **2,650 tests, zero failures, 32 skips**, covering all 133 integration targets plus library/binary/doc harnesses. Source and shared fixtures match. The corrected optimized desktop build passed. Its first large-history run stopped at Undo 17 with a raster mismatch after a host display change; failed evidence is preserved. A separate raster diagnostic is running, and fresh display-guarded baseline/candidate measurements are prepared. Corrected desktop acceptance remains open. Earlier accepted observations below retain their original source/binary identities; no new portable or parity claim. [Review](../artifacts/retained-source-storage-20261103/review/review.md) and [correction record](../artifacts/retained-source-storage-20261103/integration-progress.md).

Retained-source integration and native acceptance — 2026-11-03: the source store is now connected to all engine constructors and source-byte consumers. Annotation ownership uses stable private identity; cold reopening, recovery, form/image/text edits and complete-source saving use fallible byte leases. Storage failures remain retryable, and failed retained-annotation transfer discards the unpublished candidate instead of publishing an unbound success. Metadata-only reads stay cold.

The bound ordinary native regression passes **2,649 tests, zero failures, 31 existing skips**, covering all 133 integration targets plus library/binary/doc harnesses. The subsequent test-only diagnostic delta has a fresh normally optimized library build and **1,495 passing tests / 11 skips** (including its new explicit workload). All three explicit sustained workloads pass: two-page, 300-page, and incompressible input; 100 edits and 101 exact cold reloads/file reopens per case. Every retained saved PDF passes the independent every-page audit, with prior evidence reused only for identical source and output bytes. The incompressible case uses 86 encrypted spill sources; all source-owned cache/backing counters return to zero after close.

[Integration evidence](../artifacts/retained-source-storage-20261103/integration-summary.json), [sustained native evidence](../artifacts/retained-source-storage-20261103/sustained-native-summary.json), and [execution record](../artifacts/retained-source-storage-20261103/integration-progress.md). The fresh optimized GUI build and both matched 0.33/candidate histories passed: 214 edits, 400 Undo and 200 Redo per build, all 302 saved pages independently audited, and 42 matched memory checkpoints. Missing-original recovery under five-document cache pressure passed all four independent saved-output audits. The one final implementation review remains pending. [Acceptance record](../artifacts/retained-source-storage-20261103/acceptance-summary.json) and [matched memory/timing observations](../artifacts/retained-source-storage-20261103/comparison.html) retain the measured tradeoff: lower native retained-history memory on the 300-page fixture, with a slightly higher whole scripted edit-cycle median. One sequential run does not establish general performance attribution. These are cache-ownership observations, not a process-memory cap or commercial-parity claim. The accepted 0.33 portable and original inputs remain preserved; the broad goal is active.

Retained-source storage foundation — 2026-11-03: independent immutable source handles now have bounded encoded backing, optional block compression, encrypted anonymous spill files, fallible raw-byte leases and separate source identity. Thirteen focused checks cover exact reconstruction, aggregate cache budgets, retained leases, equal-byte identity separation, corrupted/truncated data, forged block bindings, spill failure and retry. The Folio correctness gate passes **1,488 library tests / 10 skips, 5 private-storage tests and 23 recovery tests**, with complete product/shared-fixture input checks. Library/profile setting is Folio opt-level=0 with release dependencies; this is not optimized performance acceptance.

The module is **not yet connected to the engine's document owners**. Actual history memory savings, source-authority migration, native eviction coordination and desktop acceptance remain unverified. 0.33 stays the accepted portable. A design builder check found no consequential unanswered questions; final implementation review remains after integration.

Ruling: preserve the existing default miniz codec. The initially selected zlib-rs feature would have changed existing PDF compression through Cargo feature unification, so that compilation was deliberately canceled before acceptance. Corrected native-backend measurements and focused checks pass. An experimental binary-name collision affected the earlier zlib-rs probe only; original source/results and the lost-binary limitation are retained. The corrected probe binary is copied into the evidence folder. No accepted Folio package changed.

[Design](superpowers/specs/2026-11-03-retained-source-storage-design.md), [plan](superpowers/plans/2026-11-03-retained-source-storage.md), [foundation record](../artifacts/retained-source-storage-20261103/foundation-summary.json). **Next:** integrate explicit source leases and stable private identity into engine constructors, annotation ownership, native reopening and recovery; then perform sustained native/desktop acceptance. Goal remains active.

Accepted development portable — 2026-11-03: **Folio 0.33.0-dev.1** integrates the bounded native-reader cache and preceding text/form preparation improvements into the combined desktop and CLI/MCP package. The optimized ZIP is verified and tested after extraction outside the checkout: 1,616 files, 567 dependency-license records and 12 offline OCR assets. Accepted 0.32 and original inputs remain preserved.

Extracted acceptance passes all 37 CLI/MCP steps; desktop text, paragraph, OCR, combined removal and missing-original recovery; 144 required independently audited saved outputs; 189 Preview/Cancel cycles; and 105 applied edits with 100 Undo and 100 Redo actions. The combined-removal audit passes 72 raster comparisons, 18 vector checks, 1,296 JPEG coefficient blocks and 45 corruption controls. All nine final acceptance process roots and their checked profile processes are absent.

Fresh shared-fixture coverage passes 1,475 library tests (10 skips, Folio opt-level=0 with release dependencies) and 1,154 normally optimized integration tests (21 skips), covering all 133 integration targets with 446 input files unchanged. Prior fully optimized native evidence remains separately qualified; its missing historical shared-fixture capture is not retroactively claimed. The 1,483 frontend tests are reused under exact source/test/configuration/dependency qualification. TypeScript/Vite and optimized packaging builds are fresh.

The scoped review's fixture-provenance and wording findings are corrected and coordinator-verified. Two copied-harness failures are preserved: a hardcoded older artifact root and an encoding mistake in its correction. The successful helper resolves its own location and retains the original Unicode labels. Earlier accepted evidence hashes are unchanged. This is a local development checkpoint, not a remote release or commercial-parity claim.

[Portable ZIP](../artifacts/Folio-v0.33.0-dev.1-windows-x64.zip), [summary](../artifacts/portable-033-20261103/final-summary.json), [checkpoint](../artifacts/portable-033-20261103/checkpoint.json). **Next:** reduce retained-source bytes and investigate remaining WebView memory while preserving 100-action history, annotation ownership, source policy and recovery. Four idle native readers is not a byte or peak-memory bound; broad producers, low-memory hardware, physical printing, accessibility and signatures remain open. Goal remains active.

Accepted desktop checkpoint — bounded native residency, 2026-11-03: the fresh optimized GUI passes **214 edits, 400 Undo actions, 200 Redo actions, both save/reopen sequences, and independent checks of all 302 saved pages**. Forty corrupted-history controls are rejected. Missing-original recovery of a mixed-format highlighted paragraph passes after rendering five unrelated PDFs; all four saved outputs preserve the tested form-field, link and bookmark topology, and recovered/no-op replay pixels match at scales 1, 2 and 4. All sixteen observed process identities are absent.

The complete optimized native suite remains bound to the same product fingerprint: 2,629 passed, zero failures, 31 skips. TypeScript/Vite and optimized GUI build passed. This accepts the local desktop cache milestone, not a new portable package. The accepted 0.32 portable and original inputs remain preserved.

Two evidence-checker failures are retained: inherited helper hashes were looked up in the wrong manifest, and Windows reused an old WebView PID for SearchProtocolHost whose StartTime was unavailable through Get-Process. Corrected manifest traversal and a separate read-only CIM creation-time check passed; no unrelated process was stopped. The latter has five fail-closed controls.

Desktop memory observations are diagnostic: the prior run used DPR 1 / 1028×749, while this run used DPR 1.5 / 1280×820, so **no before/after desktop memory attribution is accepted**. Four idle native readers does not bound immutable history bytes or WebView memory. Copied-checkpoint recovery is not power-loss testing. Low-memory hardware, broad producers, physical printing, signatures/accessibility and commercial parity remain open.

[Accepted local GUI](../artifacts/lazy-native-desktop-20261103/build-1/candidate/Folio.exe), [summary](../artifacts/lazy-native-desktop-20261103/final-summary.json), [sealed checkpoint](../artifacts/lazy-native-desktop-20261103/checkpoint.json), [desktop observations](../artifacts/lazy-native-desktop-20261103/memory-observations.html). **Next:** qualify a combined development portable, then continue retained-buffer and WebView memory work without shortening the 100-action history window. Goal remains active.

Native residency acceptance — 2026-11-03: the complete normally optimized native suite passes **2,629 tests, zero failures, 31 explicit skips**, with all 133 integration targets and source/test fingerprints verified. These totals include the library and eleven focused cache/recovery tests; they are not additive. Compilation took 51m25s; the original process completed successfully without restart. The separately verified 202-version cache workload and all byte-identical independent output evidence remain bound in [native acceptance](../artifacts/lazy-native-documents-20261103/native-acceptance.json).

Desktop validation subsequently passed; see the accepted checkpoint above. The prior GUI and 0.32 portable remain preserved. No combined portable update or commercial-parity claim is made.

Native cache workload checkpoint — 2026-11-03: all eleven worker regressions pass, including form/comment replacement, shifted popup indices, protected recovery and independent asset ownership. The expanded library passes 1,475 tests / 10 skips with Folio opt-level=0 and release dependencies. Two normally optimized workloads complete 200 edits, force all 202 retained versions through eviction/reload, and reopen every saved file. All 202 saved PDFs are byte-identical to the sealed independent all-page and exact-paint audit outputs (30,502 page instances); 44 corrupted lifecycle records are rejected.

On the generated 300-page PDF after 100 edits, sampled native private memory changed from 2,560.6 to 531.6 MiB while retaining the same 349.0 MiB of immutable PDF buffers. The two-page case changed from 27.5 to 13.2 MiB. These are single-host native observations, not peak-memory, desktop, byte-budget or commercial-parity acceptance. The four-handle idle bound and preservation assertions pass for every forced reload. Full optimized native suite is running; fresh desktop Undo/Redo/recovery remains next. Accepted GUI and portable are preserved. [Native workload summary](../artifacts/lazy-native-documents-20261103/cache-checkpoint-summary.json), [checkpoint](../artifacts/lazy-native-documents-20261103/cache-checkpoint.json), [memory observations](../artifacts/lazy-native-documents-20261103/cache-memory-observations.html). Goal remains active.

Implementation checkpoint — bounded native residency, 2026-11-03: the worker now retains at most four idle native PDF handles and reopens older sources from their immutable buffers. Imported annotation/popup removals replay before a handle becomes visible; source IDs, policy, assets, metadata and the 100-action history window remain. Metadata-only page-count/unit reads do not reload old documents.

The worker-level owner-release regression failed before implementation and now passes. Six focused checks cover actual native-reader release, reload pixels/text, imported popup replay, failed-replay retry, permissions/printing, recency and imported font/image ownership. The full native library gate passed **1,470 tests / 10 skips**, including those six, using command-local Folio opt-level=0 with release dependencies. Product/test fingerprints match. One independent review found no production defect. Its frozen permission-test oracle compared randomized sealed context; authenticated policy/provenance comparison corrected it and the rerun passed. Failed attempts remain preserved.

This is implementation progress, **not a shipping or memory-improvement acceptance**. Next add replacement/recovery eviction regressions, then run normal optimized full-native and 101-version memory/fidelity gates, then build and accept a fresh desktop candidate. The accepted GUI/portable is unchanged. [Summary](../artifacts/lazy-native-documents-20261103/implementation-summary.json), [review disposition](../artifacts/lazy-native-documents-20261103/review-disposition.json), [remaining acceptance](../artifacts/lazy-native-documents-20261103/remaining-acceptance.md), [checkpoint](../artifacts/lazy-native-documents-20261103/implementation-checkpoint.json). The broad quality goal remains active.

Completed native residency diagnostic — 2026-11-03: two optimized processes each made 100 edits, retained 101 distinct encoded buffers, closed all native sources, then reopened and verified every version. Independent checks pass all 202 saved PDFs / 30,502 page instances; all 202 first pages also match independently constructed complete expected paint. Native reopening covers 505 sampled pages. Thirty lifecycle corruption controls and three review-correction tests pass.

Closing the 300-page sources reduced observed private memory from 2,569.9 MiB to 460.6 MiB while retaining 349.0 MiB of encoded buffers. This releases native documents and per-source metadata together; it is not a measurement of a shipped handle cache or PDFium alone. A review found an added-word paint exemption; reproducing failures and a supplemental exact-paint audit close that gap. No production, accepted binary, portable or original input changed.

[Findings](../artifacts/native-document-residency-20261103/findings.md), [summary](../artifacts/native-document-residency-20261103/final-summary.json), [checkpoint](../artifacts/native-document-residency-20261103/checkpoint.json). **Next:** implement bounded lazy native-document residency while preserving 100-action history, imported annotations and source policy. [Implementation requirements](../artifacts/native-document-residency-20261103/next-implementation.md). Broad quality goal remains active.

Completed retained-history diagnostic — 2026-11-03: two generated PDFs (2/300 pages) each completed 105 edits, 100 Undo steps to the oldest retained state, and two edits discarding the 100-state Redo branch. Both saves/reopens and all 302 independent final-page checks passed. The unchanged accepted optimized GUI produced 42 process-tree samples; all 14 observed process identities are absent. Twenty-eight corrupted-record controls and six review-correction tests pass.

On the 300-page document, observed native private memory was 49.0 MiB after opening, 2550.1 MiB after 100 edits, 128.9 MiB ten seconds after discarding Redo, and 46.1 MiB thirty seconds after closing. These are discrete single-host observations, not peak, leak, source-ownership or memory-quality certification. Current sessions match display scale; the older differently scaled session is excluded from memory comparisons. A review found stale-sample and runtime-pin audit gaps; reproducing failures and corrected evidence are retained.

[Findings](../artifacts/retained-history-20261103/findings.md), [chart](../artifacts/retained-history-20261103/memory-observations.html), [summary](../artifacts/retained-history-20261103/final-summary.json), [checkpoint](../artifacts/retained-history-20261103/checkpoint.json). **Next:** isolate native PDF document residency from retained immutable buffers, then evaluate bounded lazy reopening while preserving 100-action history, imported annotations and source protection. No product or portable change in this diagnostic. Broad quality goal remains active.

Completed desktop checkpoint — text-page parse reuse, 2026-11-03: the fresh optimized GUI passes fourteen text addition/removal cycles across two-page and 300-page documents, four Undo/Redo actions, both save/reopen sequences and cleanup of all fourteen observed process identities. Independent audits pass all 302 saved pages against originals and current native references; both saves are byte-identical to those references. TypeScript/Vite and the optimized native build pass, with product fingerprint `78d21947bca992bc7622e51a2bfc304ecb489f3f19e984942f629bcfd0730001`. Prior native results are qualified under unchanged source; no new full frontend or full native integration-suite rerun is claimed.

A controlled invisible-text displacement exposed a gap in the copied audit. After a reproducing failure, direct original-relative glyph checks now cover all 300 unchanged pages; three control tests pass. The live check also refuses an unchanged bitmap after the first edit. Ten corrupt IPC trace controls pass. Twenty-six process-memory samples remain diagnostic, not retained-history memory acceptance. Generated fixtures and page-one live states followed by all-page saved-file checks do not establish general producer compatibility, printing, full graph preservation or commercial parity.

[Updated local GUI](../artifacts/text-page-parse-desktop-20261103/build-1/candidate/Folio.exe), [findings](../artifacts/text-page-parse-desktop-20261103/findings.md), [summary](../artifacts/text-page-parse-desktop-20261103/final-summary.json), and [checkpoint](../artifacts/text-page-parse-desktop-20261103/checkpoint.json). No combined portable update. **Next:** quantify retained-history bytes and close/reopen behavior on this accepted large-document candidate before choosing a byte budget or further cache changes. The broader quality goal remains active.

Completed native milestone — request-local text-page parsing reuse, 2026-11-03: source preparation shares one bounded parsed document through resource inspection/repair and form preservation, then releases it before final group checking. The actual-worker regression reproduced two strict source parses and now passes at one. Eight focused checks overlap 1,464 passing library tests (10 skips), using command-local Folio opt-level=0 for correctness. Normally optimized integration passed 147 tests across nine targets (3 skips), including shared-field refusal and nonzero-page field preservation. Product build settings were not changed.

Four normal optimized public-engine processes ran in fixed before/after/after/before order: 56 edits, 1,208 independently audited final pages, 1,200 direct unchanged-page glyph checks, 29 corruption controls. All eight saved PDFs are byte-identical to verified reference outputs. On the generated 300-page PDF, per-run median repeated discovery was 478.35–626.11 ms before and 239.52–244.24 ms after. Small-document results do not establish a speedup; fixed-order one-host observations are not randomized attribution or GUI latency.

Source review found no demonstrated defect. New worker-level above-threshold fixtures and a nonzero-page parse-count assertion remain coverage gaps; generic cache-limit tests and existing nonzero-page preservation integration passed. The first optimized unit compilation was intentionally cancelled; its receipt and the genuine regression-red result are preserved. The review timing typo is corrected separately. [Findings](../artifacts/text-page-parse-reuse-20261103/findings.md), [summary](../artifacts/text-page-parse-reuse-20261103/final-summary.json), [comparison](../artifacts/text-page-parse-reuse-20261103/comparison.html), [checkpoint](../artifacts/text-page-parse-reuse-20261103/checkpoint.json). **Next:** build and accept the updated GUI through repeated edits, Undo/Redo, save/reopen and independent file checks. The previous accepted GUI and portable remain untouched; memory-quality and commercial parity remain open.

Completed — remaining text-discovery diagnostic, 2026-11-03: 21 edits and exact first/repeated discovery checks passed across three sequences. Independent audits passed 602 output pages, including direct original-relative glyph checks on 599 unchanged pages; 20 corruption attempts were rejected. All 20 temporary product changes were restored and all 1,472 baseline inputs verified. The accepted GUI and portable remain unchanged.

Repeated discovery on the 300-page fixture measured 621.76 ms with collection and 618.30 ms with collection disabled. Parsing dominates several measured stages. These sequential worker measurements do not establish GUI latency or randomized speedup. Three review defects (fixture keys, control identity, restoration race) are corrected with reproductions and passing controls; both failed attempts remain preserved. [Findings](../artifacts/text-discovery-profile-20261103/findings.md), [summary](../artifacts/text-discovery-profile-20261103/final-summary.json), [comparison](../artifacts/text-discovery-profile-20261103/comparison.html). **Next:** evaluate bounded request-local source parsing reuse between resource checks and temporary form projection, preserving parser policies and all validation. Memory-quality and commercial parity remain open.

Latest desktop checkpoint — form admission reuse, 2026-11-03: the optimized GUI passes fourteen text addition/removal cycles across two-page and 300-page documents, four Undo/Redo actions, and both save/reopen sequences. Independent audits passed all 302 saved pages against original inputs and exact native references. The new GUI has product fingerprint `30d628a61d47b9b0e2b04f42476f652aaac6b6dce97c64100e060a01b74bb1fa`; TypeScript/Vite and optimized native build passed. Native milestone evidence is reused under unchanged product identity.

An initial cleanup observation caught two WebView children still exiting. The failure is retained; all fourteen observed process identities are absent at final verification. The checker now waits at most ten seconds on verified native handles, with three controlled exit/timeout/different-identity cases passing. Ten corrupt trace controls and twenty-six diagnostic memory samples are retained. No memory-quality, broad producer, printing, or commercial-parity claim is made.

[Updated local GUI](../artifacts/form-admission-desktop-20261103/build-1/candidate/Folio.exe), [findings](../artifacts/form-admission-desktop-20261103/findings.md), [summary](../artifacts/form-admission-desktop-20261103/final-summary.json), and [checkpoint](../artifacts/form-admission-desktop-20261103/checkpoint.json). This is a local GUI candidate; original PDFs and the accepted portable release remain unchanged. **Next:** profile the remaining ordinary-text discovery/page-projection cost before selecting another optimization. The broad quality goal remains active.

Latest native optimization — form admission reuse, 2026-11-03: immutable open documents now retain separate positive-only admission markers for the two annotation modes. Current permissions are checked before reuse; the original validators execute unchanged on a miss, and all seven constructors start empty. No graph, error, or source buffer is stored by this cache.

Verification passed: 11 focused checks, 1,461 library tests / 10 skips, 76 affected integration tests / 2 skips, and 14 edits in the persistent-engine workload. Focused checks overlap the library. Independent audits passed all 302 final pages for original-relative text/glyph/geometry/pixels and exact verified-reference comparison. Twenty-six record/output corruption controls pass. The timing report's mislabeled units were corrected after a reproducing failure; all 22 converted metrics now agree with raw data.

One source review found no production defect. Its minor supported text-bearing Form discovery coverage gap remains recorded; the dense workload proves no-refusal equality but is not that fixture. This accepts the native milestone, not general PDF compatibility or a release. Sequential first/repeated measurements are recorded in the [findings](../artifacts/form-admission-reuse-20261103/findings.md) and [comparison](../artifacts/form-admission-reuse-20261103/comparison.html); they do not establish randomized pre-change speedup or desktop latency.

Desktop integration subsequently completed; see the latest desktop checkpoint above. Native-specific limits and the deferred supported-Form fixture coverage gap remain recorded.

Latest native edit attribution — 2026-11-03: the optimized direct-worker diagnostic completed three matched sequences and 21 edits, with exact source ownership checks. Independent audits pass for all 602 final pages against the original fixtures and checkpoint-bound desktop saves. Fifteen corrupted-evidence controls, three clock tests and three accounting/route tests pass. All seventeen temporary source changes were restored; production fingerprint remains `61981dd0290957c927e8aab1e48ce353a42212a21d565d615da6907e00e46933`.

The first measured optimization target is repeated whole-document form admission during discovery. On the 300-page fixture, two admission calls have a median combined inclusive time of 1,551.8 ms, including 1,320.1 ms of form-graph validation. Replacement also spends 668.9 ms opening all pages/importing annotations and 630.8 ms in form-graph validation; exact published text/glyph/pixel checks take 49.5 ms. These nested medians are not additive and are not direct GUI latency estimates. The sequential collection-disabled control is recorded separately; no zero-overhead, memory-quality, speedup, or parity claim is made.

The review's wrong form-discovery route, timing-boundary omission and reference-binding defects are corrected and exercised by the completed audit. The cancelled first build and disk-full second build remain preserved. A dedicated optimized binary succeeded after copying the release cache to `D:/Folio-build-cache/t3-8962a327`, with `D:/Folio-build-cache/t3-8962a327-temp` for temporary files. Prefer that drive for subsequent native work. Inactive diagnostic artifacts were compressed reversibly with unchanged hashes; originals and evidence were retained. [Findings](../artifacts/native-edit-profile-20261103/findings.md), [analysis](../artifacts/native-edit-profile-20261103/analysis.json), [comparison](../artifacts/native-edit-profile-20261103/comparison.html), [review disposition](../artifacts/native-edit-profile-20261103/review-disposition.json), and [checkpoint](../artifacts/native-edit-profile-20261103/checkpoint.json).

**Next:** test bounded positive admission reuse within the same immutable source and admission mode, keeping permission, per-page and publication checks intact. Prove mode separation and new-source invalidation before accepting a speedup. All-page reopening remains a separate optimization candidate. The broad product-quality goal remains incomplete.

Latest large-edit attribution — 2026-11-03: four controlled desktop runs on the unchanged optimized candidate separate preparation, Apply and rendering. Seven alternating edits per run, Undo/Redo, saved files and close/idle observations passed. Independent audits cover 603 saved pages; source and edited first-page native PNG/text/geometry agree across the 300-page, one-page and two-page documents. The two-page control matches the 300-page view's two mounted canvases. Fifteen corrupted traces are rejected and all 36 observed process identities across attempts are absent.

The comparison locates substantial time inside native discovery/replacement requests. Observed replacement elapsed time through response headers had a median of about 1,485 ms for the 300-page source versus 131 ms for the two-page source; the corresponding UI Apply intervals were about 1,522 and 239 ms. These are sequential diagnostic runs on one host, not isolated page-count causality or pure native CPU time. The scalar-only fetch observer preserves the original promise and never reads/clones response bodies, request headers, or enables Network tracking. Native queue time remains included, and overlapping requests are not summed. Source identity/close acknowledgements do not expose private engine candidates or every allocation.

One final review found no consequential defect and a minor missing image-transform comparison. The corrected auditor revalidated all four runs, 603 pages and all 15 controls; the future runtime comparison is also corrected and syntax-checked. Four observer tests, three exact-timestamp identity tests and one geometry regression pass. Earlier read-only observer/startup failures and timestamp-format audit failures remain preserved. No product code, safety limit, or accepted binary changed. [Findings](../artifacts/large-edit-attribution-20261103/findings.md), [diagnostic comparison](../artifacts/large-edit-attribution-20261103/comparison.html), [final analysis](../artifacts/large-edit-attribution-20261103/analysis-final.json), and [checkpoint](../artifacts/large-edit-attribution-20261103/checkpoint.json).

**Next:** profile worker subphases and discovery stages on the 300-page and two-page fixtures, then optimize the demonstrated dominant stage with a reproducing regression. Whole-source parsing, page materialization and publication verification are candidates, not established causes. Avoid premature reductions to Undo history or changes to cache policy. Larger-workload resource budgets and the broad Adobe/Foxit quality goal remain open.

Latest large-document checkpoint — 2026-11-03: a 100.9 MB generated scan exposed a real mismatch: opening admitted the file, but Rotate failed because composition still used a generic 64 MiB encoded-input limit. Composition now uses the existing 512 MiB source admission limit as an aggregate input allowance, retaining the unchanged decoded-byte, object-allocation, graph, depth and cancellation controls. This does not make every 512 MiB PDF editable. The regression first reproduced the refusal, then passed while also proving cumulative object-budget refusal leaves the graph and allowances intact.

The corrected local optimized GUI passes the isolated scan Rotate/Undo/Redo/save/reopen reproduction and a five-document session: 140 desktop observations, 21 text addition/removal cycles, history checks, both saves/reopens, closing all tabs, and 30 memory samples. Independent MuPDF/source audits passed all 300 dense-document pages and 40 scan pages, including existing glyph geometry/style, unchanged pixels outside a fixed source-derived addition region, and scan image/rotation preservation. Eleven corrupted-record controls are rejected; eight audit-helper tests pass. All 45 observed test-process identities across the attempts are absent. The original fixtures and accepted 0.32 portable archive remain byte-identical.

Verification: 1,451 native library passes / 10 skips, 37 affected integration passes / 1 skip, fresh TypeScript/Vite and optimized GUI build. The completed library log is reused under exact unchanged-source qualification after two integration linker failures; the later integration run passed once disk space returned. No full integration-suite or new full frontend-test rerun is claimed for this two-file native change. One final review found no product defect and three audit gaps; parent corrections now enforce original-state restoration, observed-child absence, and copied PDFium identity. Failed runs, source snapshots and correction controls remain preserved.

[Updated local GUI](../artifacts/large-document-session-20261103/composition-fix/build-1/candidate/Folio.exe), [final summary](../artifacts/large-document-session-20261103/final-summary.json), [review disposition](../artifacts/large-document-session-20261103/review-disposition.json), and [checkpoint](../artifacts/large-document-session-20261103/checkpoint.json). This is a local GUI candidate, not a new combined portable release. The [resource observations](../artifacts/large-document-session-20261103/resource-observations.html) show the complete workload; samples are discrete and non-atomic, and the operational 6 GiB stop is not a quality budget. First-display scan raster identity against an independent reader, larger-workload memory budgets, low-memory hosts, printing, accessibility and commercial parity remain open.

**Next:** attribute large-document edit latency and retained-history memory before choosing byte limits or changing caching. Add independent first-display scan checks when extending the workload. Keep the overarching quality goal active.

Latest portable checkpoint — 2026-11-03: **Folio 0.32.0-dev.1** combines the verified original-page export, precise paragraph input, abandoned-Redo cleanup and 100-action history improvements in optimized desktop and CLI/MCP executables. The ZIP was verified and extracted outside the checkout: 1,603 files, 567 dependency-license records and 12 offline OCR assets. Original documents and accepted 0.31 remain byte-identical. This is a local development checkpoint; no remote release or editor replacement was performed.

Fresh verification: **1,483 frontend tests / 223 files**, TypeScript/Vite and both optimized native builds. The earlier **2,604 native passes / 28 skips** are explicitly reused only under exact qualification of 1,281 native/dependency inputs and 426 unchanged native test/fixture entries, allowing the five exact version-file substitutions. The first frontend attempt had four five-second timeouts under default parallelism; the affected 40 tests and then the complete suite passed with two workers, unchanged product/test code and unchanged timeouts. Default-parallel stability is not claimed.

The extracted package passed all 37 CLI/MCP steps, desktop text/paragraph editing, offline OCR, combined-content removal and missing-original recovery. Explicit membership checks bind 144 required outputs, including previews and smoke artifacts, to audit-time hashes and reports; this is not a claim of 144 independent editable-PDF saves. Both network-observation-free 63-cycle Word preview/Cancel runs pass all six unchanged resource limits with exact original text/PNG restoration. A separate matched 63-cycle source-ownership run confirms each temporary PDF and the original close exactly once, and is excluded from memory acceptance. The packaged quiz run completes 105 edits, 100 Undo and 100 Redo steps plus an independent final saved-PDF audit. The five ordinary desktop roots/profiles and all 28 observed resource process identities are absent.

One final fresh-context review found no demonstrated defects or blockers. Its coverage opportunities and declined judgments are recorded in the [review disposition](../artifacts/portable-032-20261103/review-disposition.json). Frozen source, baseline and evidence membership are explicitly included in the disposition. A review-preparation import typo was corrected before freezing; the failed attempt is retained. The accepted application sources remain unchanged apart from version metadata. [Integration evidence](../artifacts/portable-032-20261103/integration-result.json), [resource reconciliation](../artifacts/portable-032-20261103/resources/reconciliation.json), [output membership](../artifacts/portable-032-20261103/output-evidence-receipt.json), and [checkpoint](../artifacts/portable-032-20261103/checkpoint.json) retain exact hashes and scope.

Limits remain material: these are finite local workflows on this host. Memory samples are discrete and non-atomic; disabling CDP Network observation is not a claim that the application emitted no traffic. Native intermediate history identities are unobserved in the memory run. The 100-action limit does not bound bytes, and preview/Cancel budgets do not apply to retained-history sessions. General producer compatibility, larger/mixed-document resource behavior, low-memory hosts, physical printing, accessibility, installed IMEs, certificates and Adobe/Foxit parity remain open.

**Next:** use this optimized package to broaden ordinary-document sessions to large and mixed-format PDFs, then prioritize demonstrated byte-retention or usability failures. Keep the overarching quality goal active.


Latest resource acceptance checkpoint — 2026-11-03: corrected desktop measurement now passes the original six preview/Cancel limits for both identical and varying text on the locally generated Word PDF. Each memory run completes 63 actual UI cycles (3 warmups + 20 budget-measured + 40 additional stress cycles), with exact full-page source text and native-PNG restoration after every Cancel. Network tracking, allocator tracing, device emulation and forced GC are disabled. A separate matched 63-cycle ownership pass confirms all 63 unique temporary PDFs and the original source close exactly once; its memory is excluded from acceptance.

The preceding [attribution diagnostic](../artifacts/memory-attribution-20261103/report.md) demonstrated observer-induced browser buffer retention. It did not explain every retained allocation. The attempted physical-grid main renderer remains rejected; the accepted product implementation is unchanged. The corrected resource gate uses the existing rendering path and unchanged limits, not a subtraction of estimated observer overhead.

The same current development executable also completes 105 quiz paragraph edits, the full 100 Undo and 100 Redo actions, disabled history endpoints, exact repeated-state text/PNG checks, and an independently audited final saved PDF. The long Apply session records resources separately; preview/Cancel budgets are not applied to retained history. Native intermediate history identities are deliberately unobserved in this memory run. The prior verified ownership/model tests remain separate evidence, and two-state visible equivalence does not prove every native intermediate identity.

One focused review caught a corrupted exact UI label in the prepared history harness. It was corrected before execution; the corrected 105-edit run and independent saved-PDF audit pass. The review's remaining scope limits are preserved. Thirty negative-control executions cover the three preview/Cancel audits (8 each) and history audit (6). No product source changed or fresh native/frontend test suite was required; the previous accepted source and regression evidence remain unchanged. Original documents and accepted 0.31 portable are preserved.

[Checkpoint](../artifacts/memory-gate-20261103/checkpoint.json), [resource reconciliation](../artifacts/memory-gate-20261103/reconciliation.json), [history audit](../artifacts/memory-gate-20261103/history-1/audit.json), and [review disposition](../artifacts/memory-gate-20261103/review/disposition.json) bind this milestone. These are finite local debug workflows on one Word source and one private quiz at native window scale, with discrete memory samples rather than continuous peaks. General byte bounds, low-memory hosts, broad producer compatibility, physical printing, optimized-package performance and Adobe/Foxit parity remain open.

**Next:** integrate the verified history/selection improvements into the next optimized portable development checkpoint, retain the corrected observer-free memory measurement, and broaden ordinary-document sessions to larger and mixed-format PDFs. Keep the overarching quality goal active.


Latest product checkpoint - 2026-11-03 bounded document history and paragraph selection synchronization: each tab now keeps the nearest 100 document actions. Both overlay-drag completion paths follow that policy, and the Undo tooltip states the limit. No-op edits retain Redo; saved baselines remain independent of eviction. Existing ownership cleanup releases evicted native versions after retained/history/recovery owners finish.

A real desktop chain exposed a paragraph-selection race: unrelated callback-only React renders could repaint a pending browser selection and discard authorized noncancelable input. Two deterministic regressions failed before the correction and now pass. The corrected build completed 105 rapid-input paragraph edits, 100 Undo and 100 Redo actions, exact repeated-state text/raster checks, native identity checks at candidates 5 and 105, early closure of five evicted sources, independent original-source audit of the final save, and owned-process cleanup. Intermediate desktop native IDs are not individually certified; model tests check every identity.

Final verification: **1,483 frontend tests / 223 files**, 52 focused paragraph tests, fresh TypeScript/Vite/native development build, and unchanged-input reuse of 2,604 native passes / 28 skips. One fresh review covered history; the later input correction has deterministic and runtime evidence but no second review. Failed attempts remain preserved. [Checkpoint](../artifacts/document-history-window-20261103/checkpoint.json), [summary](../artifacts/document-history-window-20261103/final-summary.json), and [review dispositions](../artifacts/document-history-window-20261103/review-disposition.json).

This bounds action count, not bytes or process memory. Private single-document acceptance is not broad compatibility or commercial parity; accepted 0.31 portable and originals remain unchanged. **Next:** byte-aware resource analysis and broader everyday-document sessions using this verified history baseline.

Latest product correction - 2026-11-03 abandoned Redo source cleanup: replacing a Redo branch now releases PDF versions with no current/history/recovery owner. The unmodified desktop retained22abandoned versions across23Apply/Undo/Redo/Undo cycles until tab close. The corrected build closes all22before tab close while preserving every exercised Undo/Redo state; all24opened/candidate sources acknowledge exactlyoneclose overall. Source ownership is checked across tabs and adapters, after pending image acquisitions drain. Queued recovery writes retain their sources until they settle.

One integrated review found a recovery-publication race introduced by asynchronous bookkeeping. A real-state regression reproduced omitted later edits; both completion orders now save the later rotation and exclude the closed tab. Final verification: **1,474 frontend tests /222files**, fresh TypeScript/Vite/native desktop build,23actual desktop cycles, independent original-source saved-PDF audit, and absence of all4owned test processes/profiles. The earlier2,604nativepasses/28skips are reused only for unchanged native/dependency/test inputs. [Checkpoint](../artifacts/redo-source-retention-20261103/checkpoint.json), [summary](../artifacts/redo-source-retention-20261103/final-summary.json), and [review dispositions](../artifacts/redo-source-retention-20261103/review-disposition.json) retain the failed attempts and exact limits.

This is reachable-source ownership repair, not a total-memory/plateau certificate or a cap on usable history. One private quiz and viewport do not certify broad PDF graph preservation or commercial parity. Original files and accepted0.31portable remain unchanged; this is a local debug development candidate.

**Next:** design bounded retained history and validate longer ordinary edit sessions with explicit recovery ownership. PriorPreview/Cancelstress should not be repeated without a new hypothesis.

Latest saved-edit scaling checkpoint - 2026-11-03:100successive saved/reopened edits plus one setup completed606CLI calls on the current development binary. All101outputs passed independent source-style/text/outside-region audits. After review, every alternating state was also compared to its fixed initial state: all100comparisons are exact for full-page MuPDF text, glyph geometry/style and rendered pixels, closing cumulative per-step tolerance drift.

Saved files stayed83,110-83,184bytes, with20live objects and3fonts. Cross-reference slots grew54to1,341; six instrumented CLI calls per edit had first25/last25medians3.506/3.501seconds. This is a finite single-document debug-CLI observation; it excludes Python audit time and does not measure persistent desktop memory. Sampling recorded332exceptions and cannot count unseen transient descendants. No speculative PDF renumbering was introduced.

One integrated review found cumulative audit drift and lost timeout receipts. Both are addressed: fixed-state negative controls and100output comparisons, plus corrected failure accounting with observed RED/GREEN,30passing helper tests and real success/failure smoke. The successful100-edit run retains its original helper snapshot; it is not represented as a rerun under the later logging correction. No product code changed. [Summary](../artifacts/saved-edit-scaling-20261103/run-1/summary.json), [checkpoint](../artifacts/saved-edit-scaling-20261103/checkpoint.json), and [review dispositions](../artifacts/saved-edit-scaling-20261103/review-disposition.json) retain limits.

Persistent history-branch ownership is now recorded above; general memory-quality and usable-history budgets remain open.

Latest development checkpoint - 2026-11-03 readable paragraph numbers: idle fields now show compact values while focus reveals exact numeric precision. Both paragraph dialogs retain their existing model ownership; focus/blur do not create edits. Actual styled desktop checks cover90field observations, precise coordinate entry, six saved/reopened quiz workflows, exact Undo/Redo and preview/post-Apply identity. All six independent saved-PDF audits passed.

Fresh verification: **1,462 frontend tests /220files**,73focused tests, four native-coordinate controls, TypeScript/Vite and native desktop build. The earlier2,604nativepasses/28skips are reused only for unchanged native/dependency/test inputs. One integrated review's Important test-build issue was corrected. Subsequent synchronous-focus and physical-keyboard checks were verified separately; programmatic select-before-focus invalidates the earlier selection and remains an explicit automation limitation. All four owned desktop processes/profiles are absent. Original quiz and accepted0.31portable remain unchanged.

Evidence: [checkpoint](../artifacts/paragraph-number-display-20261103/checkpoint.json), [summary](../artifacts/paragraph-number-display-20261103/final-summary.json), [review dispositions and limits](../artifacts/paragraph-number-display-20261103/review-disposition.json). Uniform desktop behavior, mid-string/partial/exponent entry, tiny/boundary native-browser cases, broad PDF graph/changed-region raster proof and commercial parity remain outside this milestone. Inherited styled numeric spelling can canonicalize even while numeric precision is preserved.

Longer saved-edit scaling is now recorded above; future portable integration remains separate.

Latest desktop acceptance checkpoint - 2026-11-03 original quiz: a fresh current-source debug desktop now passes six actual keyboard/native-dialog workflows: two saved edits each for a uniform question, final-question growth, and mixed highlighted instructions. Draft Cancel, Apply, exact Undo/Redo, Save/reopen, subsequent edits and unchanged saved preview/Cancel all pass at1280x900. Every ready edited preview raster matches the post-Apply raster; unchanged reopened previews match the saved view. Independent audits verify all six outputs with source-derived expected character styles, complete normalized text in two readers and exact outside-region glyphs/pixels.

One fresh integrated review found a source-to-edited style ownership gap and a startup cleanup identity gap. Both were corrected in one pass, followed by a fresh six-workflow run. Seven style controls pass, including rejected lost-highlight/source-style reassignment; a real startup timeout fixture reproduces the prior missing receipts, then passes guarded cleanup. A wrong-start-time control preserves the live process until the correct identity cleans it. All six recorded owned process identities/profiles and the test fixture are absent. Failed attempts remain retained. No Folio product code changed.

Evidence: [desktop checkpoint](../artifacts/quiz-desktop-session-20261103/checkpoint.json), [corrected summary](../artifacts/quiz-desktop-session-20261103/final-summary.json), [review dispositions](../artifacts/quiz-desktop-session-20261103/review-disposition.json). Current source/test identity still permits reuse of the earlier2604nativepasses/28skips; fresh TypeScript/Vite and native desktop build passed. Original quiz and accepted0.31package remain unchanged. This is one private producer/viewport, not a new portable, broad graph/tag guarantee, exact-whitespace/full-changed-raster proof, persistent-memory benchmark or parity claim.

Numeric-control presentation is now recorded above; longer saved-edit scaling remains open.

Previous private editing checkpoint — 2026-11-03 original quiz: the current development CLI completes word insertion, paragraph growth into available space, highlighted instruction editing, Save/reopen/re-edit and unchanged re-edits without supplying an external font. **21 saved PDFs / 126 CLI calls** pass two-reader normalized page text, independently source-bound per-character font/size/color/background ownership, fixed-region containment and exact outside glyph/pixel checks. Three no-op outputs are whole-page pixel-identical. No product code changed during this milestone.

One integrated review found two Important verification defects, corrected in one pass: inspector/output style agreement could conceal a changed original style, and checkpoint creation could retain stale reused-test claims. The frozen helper demonstrably accepted a synthetic shared-color error; the corrected helper rejects it. **19 helper tests pass**, and all 21 existing saved outputs were re-audited with the corrected source-style proof. Checkpoint creation/check now bind and revalidate the earlier native evidence plus complete product/test manifests, including enumeration for added inputs. The **2,604 native passes / 28 explicit skips are reused unchanged-input evidence**, not a fresh full-suite invocation.

Twelve alternating saved edits retain 20 live objects and three font objects; file sizes range83,130–83,177bytes. Xref slots increase67→210 because surviving IDs are preserved while fresh content is allocated. This is a finite CLI observation, with65sampling misses and no persistent desktop-memory proof. Full changed-region readability/occlusion, exact whitespace, broad graph/tag preservation and commercial parity remain unproven by this oracle. [Checkpoint](../artifacts/quiz-growth-session-20261103/checkpoint.json), [review disposition](../artifacts/quiz-growth-session-20261103/review-disposition.json) and [resource measurements](../artifacts/quiz-growth-session-20261103/resource-observation.json) retain exact scope and failed attempts. Original attachment and accepted0.31package remain unchanged; no new portable was produced.

Desktop acceptance is now recorded above; sparse-object-ID scaling remains open.

Previous development checkpoint — original-page read exports: text/image exports and private previews now retain the selected original document page, avoiding unnecessary form rebuilding for admitted static XFA pages and orphan widgets. Current drawings, deletion, crop, rotation and physical units remain represented. Editable Save and form-editing eligibility retain their existing guards. The one review found script-consumer and legacy-recovery compatibility regressions; both were reproduced and corrected, with a further exact annotation-slot paint-order regression.

Final evidence: **2,604 native tests passed, zero failed, 28 explicit skips**, unchanged source/test fingerprints, and a fresh local CLI build. All six IRS/NIST/private-quiz text and image operations passed across **52 pages**. Every exported image exactly equals direct original-source Folio rendering. Seven strict MuPDF/PDFium raster differences remain explicit; per-page text-vocabulary checks do not certify exact reading order. This is static-page compatibility, not dynamic XFA editing, renderer-quality certification, a new portable release, or new desktop interaction acceptance. [Checkpoint](../artifacts/original-page-exports-20261102/checkpoint.json) and [review dispositions](../artifacts/original-page-exports-20261102/review-disposition.json) bind evidence and remaining gaps. Accepted 0.31 remains unchanged.

The original-quiz CLI milestone is now recorded above; broader quality work remains active.

Latest tested portable integration — 2026-11-02, **Folio 0.31.0-dev.1**: the combined content-removal editor is now in an optimized desktop/CLI/MCP package beside the preserved 0.30 fallback. Fresh full native evidence is **2,591 passed, zero failed, 27 explicit opt-in skips**; qualified unchanged frontend evidence remains **1,450 tests / 219 files**, with a fresh TypeScript/Vite build. The strict verifier passed21tests and verified1,583packaged files and567dependency license records before and after extraction outside the checkout.

All37extracted CLI/MCP checks and actual desktop text,paragraph,offlineOCR,combined-removal and missing-original recovery workflows passed. Independent removal evidence remains72raster comparisons,18vector checks,1,296JPEGcoefficient blocks and45rejected corruptions. A single integrated review found an evidence-admission gap, corrected with an observed failing regression, seven passing admission tests, and fresh affected output audits. The final gate explicitly binds132saved PDFs,10preview candidates and2smoke exports to recorded audit/output hashes; missing or changed outputs cannot be admitted by a later directory scan. Retained failures document delayed WebView-child shutdown and a continuation-script argument error; the unchanged strict cleanup check and corrected reconciliation passed. Exact scope, limits and package identities are recorded in `artifacts/portable-031-20261102/checkpoint.json` and `review-disposition.json`.

**0.31 baseline findings:** the initial unmodified-input probes reproduced NIST and IRS text/image export refusals; the development checkpoint above resolves those read-export cases. XFA editing and unsupported editable Save remain guarded. Initial evidence is retained in `artifacts/producer-corpus-discovery-20261102/compatibility-findings-1.json`. Broader producers, resource behavior, accessibility, certificates and commercial parity remain open.

Previous isolated desktop checkpoint — 2026-11-02 combined content removal: development builds now expose **Remove content…** for admitted text, graphics and images, with paired before/after previews, source-derived removal/influence shading, every-affected-page review, explicit expansion/metadata acknowledgement, one-step Apply/Undo/Redo, Save/reopen and recovery. A native ownership defect found in the single integrated review was reproduced and corrected; the combined API now requires the session's prepared working copy. Legacy Remove text behavior remains unchanged.

Corrected evidence: **343 scoped native passes, one explicit skip; 1,450 full frontend passes on unchanged frontend source; fresh native/frontend build; clean Windows edit and recovery runs**. Independent saved-output checks pass 72 two-reader/viewport raster comparisons, 1,296 coefficient blocks, 18 vector assertions and 45 negative controls. Evidence: `artifacts/content-removal-workflow-20261102/checkpoint.json`. Leading-text float drift remains a strict refusal, and arbitrary masks, transparency, profiles and broad producer compatibility remain unsupported or unproven. This is an isolated debug candidate, not a replacement portable release; accepted 0.30 is unchanged. **Next:** broader integration/release qualification and a new portable checkpoint, then measured compatibility and resource improvements. The commercial-quality goal remains active.

Earlier investigation — 2026-11-02 JPEG area redaction: native-pixel normalization was rejected after an owned corpus showed cross-reader changes up to 102 channel values outside any intended edit. A coefficient-domain prototype on eight JPEG variants preserves 42,240 unselected coefficients exactly and replaces 3,840 selected coefficients, with exact outside-bound rendering in PDFium and PyMuPDF. The proof also passes on official libjpeg-turbo 3.2.1 source. A review-found opacity requirement is reproduced and resolved in the design: clear coefficients first, then apply correctly ordered opaque fill; cover-only redaction remains invalid. Evidence: `artifacts/area-jpeg-probe-20261102/checkpoint.json`. Product source and 0.30 package are unchanged; JPEG admission, bounded production codec integration, generalized geometry and public area preview/apply remain unfinished in `docs/superpowers/plans/2026-11-02-jpeg-area-redaction.md`. Goal remains active.

Earlier private checkpoint — 2026-11-02 image predictors: strict TIFF2 and PNG10–15 reconstruction now extends area-image removal to 8-bit Gray/RGB predictor streams. Decoding preserves exact samples outside selected cells and retains existing zlib integrity and allocation limits. Seven independent predictor inputs survive three successive saved edits. Focused native evidence: 158 passed, zero failures, one explicit skip. Independent output evidence: 23 PDFs, 74,520,000 exact RGB channel comparisons and seven rejected corruption controls. Final scoped review found no demonstrated defects; standalone baseline provenance was strengthened and rerun. Evidence: `artifacts/area-image-predictors-20261102/checkpoint.json`. JPEG, masks/transparency, public preview/apply and broader Windows/performance acceptance remain open; accepted 0.30 package unchanged. Goal remains active.

## Objective and operating agreement

On 2026-10-22 the user requested autonomous, repeated development toward usefulness
and quality comparable to Adobe Acrobat or Foxit. Continue implementation,
verification and review without routine permission checkpoints. Preserve local
documents and existing work. No parity claim is justified by a feature count.

Maintain this record between cycles. Each cycle selects a user-visible gap,
defines an acceptance workflow, implements it, tests native output where relevant,
reviews material risks, and updates this record. Leave the overarching goal active
while material gaps remain. Build runnable checkpoints; do not restart a user's
open editor or overwrite source PDFs to test them.

## Current integration status, 2026-11-01

**Image sample redaction — verified private publication:** the area route now decodes admitted 8-bit DeviceGray/DeviceRGB raw or Flate image data, replaces selected source samples per occurrence and publishes fresh image streams. Shared unmarked occurrences retain their original samples. Final publication installs only resources used by final image operations, so an unused original image cannot survive from a preparation cache. Source glyph selection, text removal and drawing removal work with these admitted images; existing text-only image admission remains unchanged.

The final serial gate passes **154 redaction-related tests, zero failures and one explicit private-file skip**. The native saved/re-edit workflow and independent audit verify exact selected/unselected samples, retained text positions, unchanged pages and **6,480,000 full expected RGB channels**. Five corrupted PDFs are rejected, including covers and orphan original images. Geometry has **25 focused tests and 240 exact-rational cases** with no required cell missed; conservative boundary extras remain explicitly disclosed rather than claimed minimal. Aggregate image bytes, occurrence count, geometry comparisons and repeated-image sample work are bounded.

One scoped review found a Predictor-1 parameter mismatch; an observed failing regression preceded a bounded identity-normalization correction. A separate repeated-image workload regression also failed before its correction. All failed evidence and coverage limits remain in `artifacts/area-image-redaction-20261102`. The accepted 0.30 archive remains unchanged. **Next:** expand image compatibility for predictors, JPEG and transparency/masks, then add the combined host preview/apply workflow and Windows acceptance. This remains private backend work, with no new public area-redaction action, general sanitization or parity claim.

**Source-owned area selection — verified private native integration:** area marks now derive their complete admitted text selections inside the backend and feed the combined text/drawing publisher. Callers cannot omit text by supplying incomplete ranges. Overlapping marks deduplicate glyphs, disjoint selections preserve unselected spaces, drawing-only marks remain usable, and immutable source ownership is checked before returning an unregistered result.

The native gate passed **141 redaction-related tests, zero failures, with one explicit private-file probe skipped**. Consecutive spaces initially failed because PDFium collapses them during extraction. A bounded temporary measurement copy now exposes each space for the twelve verified standard Latin fonts; every source glyph still binds uniquely, and nonspace boxes must match the original native measurements exactly. Embedded/custom-font pages needing this workaround refuse. Existing text-only behavior remains unchanged.

Three saved outputs pass independent source-operand, retained-glyph, drawing, stream-inventory and full-raster checks across **9,720,000 RGB channels**. Six deliberate corruption controls were rejected, including a visually unchanged output retaining the original text in an orphan stream. Initial and correction reviews found no demonstrated blocking source defect; failed native evidence, the measurement diagnosis and remaining coverage gaps are preserved in `artifacts/area-native-selection-20261101`.

This remains private backend integration, with no new desktop/CLI/MCP area-redaction action or replacement package. The accepted 0.30 archive is unchanged. **Next:** image sample sanitization and occurrence isolation, then combined preview/apply and Windows acceptance. Arbitrary-PDF sanitization and commercial parity remain unclaimed; the full goal is active.

**Combined selected-text and drawing publication — verified private native integration:** the new strict adapter deletes complete selected drawing operand ranges after source-bound text rewriting, publishes a fresh graph and checks exact retained glyph replay. Replanning after text rewriting avoids stale indices from split text arrays and quote operators. Unmarked pages are validated and preserved. Unsupported clipping, graphics states and broader graph content refuse without mutating the source. The existing text-only workflow is unchanged.

The actual native library compiled and **132 redaction-related tests passed, zero failed, with one explicit private-file probe skipped**. Two saved native outputs pass independent decoded-operand, graph-stream, complete-text, exact source-glyph-position and full expected-raster checks across **6,480,000 RGB channels**. Four corruption controls reject covers retaining content, hidden drawing operands, outside text edits and moved outside glyphs. One scoped review found no actionable product defect; the coordinator corrected two audit assumptions concerning legitimate cross-reference streams and aggregate-versus-per-glyph rounding, without adding a position tolerance or widening pixel masks. Evidence and failed runs remain under `artifacts/area-content-publication-20261101`.

This is still private backend work: caller-supplied ranges are source-bound but are not yet proven to cover every glyph intersecting a geometric mark. No new desktop/CLI/MCP area-redaction action is exposed, and no image or arbitrary-PDF sanitization claim is made. The accepted0.30 package remains intact. **Next:** complete native mark-to-glyph binding, image sample sanitization and occurrence isolation, then the combined preview/apply workflow and Windows acceptance. The full product goal remains active.

**Area-redaction drawing foundation — verified private planner:** [Design](superpowers/specs/2026-11-01-area-redaction-design.md) defines structural removal and fresh-graph publication while preserving editable retained content. This first slice adds a bounded pure Rust planner for whole-path selection, transformed curves/strokes, graphics-state restoration and explicit affected extents beyond a mark. Unsupported clipping, hairlines, malformed paths and unsafe numeric states refuse atomically. It is not called by the current UI or text-removal engine and does not yet parse or remove PDF content.

The final focused gate passes **20 actual-module tests, 264 exact-rational affine cases and five rejected broken-code controls**. A fresh scoped review found a real half-subnormal rounding defect; two failing reproductions preceded the coordinator correction, and signed/neighbor/extreme cases pass on the corrected source. Original review and failed evidence are preserved in `artifacts/area-redaction-paths-20261101`. This is exact-source planner verification, not a native application build or saved-PDF sanitization claim. Existing source differs from accepted 0.30 only by a private module declaration, plus the new planner/tests; the 0.30 archive is unchanged. **Next:** connect strict PDF command admission to combined text/path operand removal, independently audit saved output, then implement image sanitization and the combined area-redaction workflow. Current **Remove text** remains text-only; full area redaction and the broad quality goal remain open.

**Verified portable development checkpoint — 0.30.0-dev.1:** [Checkpoint](../artifacts/portable-030-20261101/checkpoint.json) packages the composition-safe dialog/search shortcuts and browser-produced tagged-table editing correction with the previously accepted capabilities. Both optimized binaries built successfully. The archive and its extraction outside the checkout verified 1,522 files, 566 dependency-license records and all 12 offline OCR assets. The 0.29 archive remains unchanged.

Fresh full verification passed **1,439 frontend tests across 217 files** and **2,354 native tests across all 133 targets, with zero failures and 27 explicit skips**. This is one complete serial native run, not composite target reuse. Source, test inputs, binaries, archive and acceptance helpers remain bound to their recorded hashes.

The extracted package passed all 37 CLI/MCP steps, desktop text/paragraph editing, offline OCR with two independently checked outputs, eight structured save/reopen/recovery steps and flattened-highlight ordering. Structured acceptance includes four exact desktop/saved raster comparisons, 31 independent page comparisons, 15 preserved original page programs and five effective corruption controls. The recovery test deliberately leaves its original input locations unavailable. One scoped review finding in the acceptance scripts was corrected: those three relocated inputs now retain strict manifest, byte and exclusive-location checks without requiring their former paths. Six helper regressions and the actual packaged recovery workflow passed; the original review and failing helper evidence remain preserved.

Browser PDFs completed ten CLI text/paragraph workflows with two saves each, plus two native desktop table edits. All 22 outputs passed the independent text, font, neighboring-pixel/glyph, unchanged-page and structure checks; all 12 tagged outputs passed the marked-content ownership checks. The two body single-run growth attempts still refuse neighboring-text overlap, while paragraph reflow succeeds. The 840×640 keyboard/composition workflow passed five steps and five saved-output audits, including Undo, Unicode metadata, search and re-editing. Metadata-only editing preserved all 5,289,600 compared RGB channels. Owned test applications and WebView profiles are closed.

This is a reviewed Windows development checkpoint, not release or commercial-parity certification. The 27 skipped native paths remain unclaimed. Synthetic composition events do not prove installed-IME behavior; the finite browser corpus does not establish arbitrary producer or accessibility compatibility. Prior performance, resource and printing results remain historical rather than fresh 0.30 acceptance. True area redaction, certificate workflows, advanced forms and broader compatibility/accessibility remain open.

Runnable package: `artifacts/Folio-v0.30.0-dev.1/Folio.exe`; archive: `artifacts/Folio-v0.30.0-dev.1-windows-x64.zip`. **Next:** design the complete area-redaction workflow against the existing text-removal engine, including independent proof that selected content is removed while editable content outside the marked areas is preserved. Current **Remove text** remains explicitly distinct from secure area redaction. Keep the full product-quality goal active.

**Browser-produced tagged table editing — verified development candidate:** [Checkpoint](../artifacts/browser-producer-20261101/checkpoint.json) binds original tagged/untagged Edge156 PDFs and a narrow compatibility correction. Table-cell text was refused because the ownership validator rejected all ancestor attributes. Literal TH/TD Table-owner spans, header identifiers and header scope can now remain unchanged during editing. Unknown/layout/alternate-text semantics, malformed values, cyclic references and ambiguous ownership remain guarded; cumulative validation work is bounded. No originals were repaired or normalized.

The new candidate completes ten text/paragraph workflows with two saved edits each. The two body single-run growth attempts still correctly refuse neighboring-text overlap; paragraph reflow succeeds. All20CLI saves pass independent complete-text, original-font/style, fixed-region outside-pixel/glyph, link/drawing, unchanged-page and structure-graph/pagebinding checks. A native840×640 desktop workflow additionally passed draft Cancel, Apply/Save/Reopen and a second edit/Save/Reopen on the tagged table cell; both saved outputs pass the same independent audit. All12tagged outputs preserve marked-content declarations and untouched text-show ownership. Seven structural-corruption controls and one content-MCID corruption class are detected; an unchanged clone remains equal. The owned desktop root and WebView profile are closed.

A failing tag regression preceded the fix. The final serial selected native gate passed **1,254 tests with12existing skips** across the complete library, Word text-context, styled paragraph ordering and publication targets. The first accidentally concurrent run's seven failures are retained; the rerun used the established serial setting on unchanged product/tests, without relaxed assertions. This is not a fresh all-target native gate or proof of arbitrary concurrent-test isolation. The frontend production build and desktop/CLI debug build passed; prior1,439frontend tests are qualified reuse on unchanged frontend code.

Fresh scoped review found no concrete product defect and one P2 audit omission: page StructParents was missing from tag comparison. That check and changed/removed-key controls were added, transitive audit helpers pinned, and acceptance rerun. Supplemental marked-content and desktop checks were coordinator-owned. The836-pin checkpoint preserves inputs, outputs, failed runs, review and limits. Inside-region rendering is not compared against an independently authored expected raster; finite owned-corpus success is not arbitrary browser/PDF-UA/parity certification.

Candidate: `artifacts/browser-producer-20261101/build-1/candidate/Folio.exe`. Portable0.29 remains unchanged. Optimized0.29 timing is a separate pre-fix cold-CLI baseline, not a GUI/debug performance comparison. **Next:** integrate the composition shortcut and tagged-table corrections into the next optimized portable checkpoint, run the complete serial native gate, and verify packaged editing/recovery/automation workflows before updating the distributed build.


**Native desktop keyboard integration — development candidate:** [Checkpoint](../artifacts/desktop-keyboard-20261101/checkpoint.json) binds a fresh frontend/native debug build containing the composition shortcut correction. At 840×640, the actual WebView/native engine passed existing-text Cancel/Apply, keyboard action traversal, Undo/Redo, Unicode document-title editing, five saves, actual reopen/re-edit and two-page search. Synthetic composing Escape/Enter and Ctrl+Z/Ctrl+Y retain the tested draft/search/history state; entry focus uses locators, so this is not full-app keyboard-only or installed-IME certification.

Five saved PDFs passed independent fixed-expectation MuPDF/pypdf checks: original font program, size/color/baseline, neighboring text/pixels and the untouched second page remain faithful. Metadata-only editing preserves all 5,289,600 compared RGB channels. Five outside-mask raster controls and one wrong-title PDF control were rejected. A fresh review found no demonstrated defects; its search/history coverage gaps were strengthened in one coordinator pass and the whole desktop/audit workflow rerun. All five final PDFs match the reviewed run byte-for-byte; all three owned app/profile sessions are closed.

The initial run's five-second Apply assertion failure is retained. Final debug Apply took 6.452/6.200 seconds under an explicit 120-second completion wait; no performance acceptance claim. Prior 1,439 frontend passes are reused on unchanged product code, and native/dependency identity matches accepted0.29; this is not a fresh all-native run. The candidate is `artifacts/desktop-keyboard-20261101/build-1/candidate/Folio.exe`; portable0.29 remains unchanged. Broader producer/font/resource-graph, physical printing, accessibility and optimized-latency acceptance remain open.

**Composition-safe shortcuts — frontend development checkpoint:** [Evidence](../artifacts/composition-shortcuts-20261101/checkpoint.json) records two shared-handler corrections: input-method Escape no longer closes dialogs/search, composition Enter no longer navigates search, and composition Tab bypasses the dialog's custom wrapping. Both modern composition flags and legacy key code 229 follow the existing App/popover behavior. Ordinary shortcuts retain their behavior.

Six regressions reproduced the defects before correction; 55 focused tests and the TypeScript/Vite build passed. The first broad run retained two five-second paragraph-test timeouts (1,437 passes); both complete files then passed 21/21, and a full two-worker rerun passed **1,439 tests across 217 files**, with no skips or timeout increases. Resource contention is an inference, not a proven diagnosis. An owned headless Edge harness passed five actual-component workflows at 840×640: keyboard editing, traversal/Apply visibility, Apply, draft Cancel/focus restoration and search navigation, with synthetic composition checks. One fresh review found no demonstrated defects.

The 774-file product comparison differs only in Modal/SearchBar. The accepted 0.29 ZIP remains unchanged and does **not** include this source correction. Native OS IME lifecycle, forward composition-Tab, full desktop shortcut integration, other viewports and screen readers remain coverage opportunities. This is frontend/component evidence, not a new native/save/printing or commercial-parity certification.

**Verified portable checkpoint — 0.29.0-dev.1:** [Checkpoint](../artifacts/portable-029-20261101/checkpoint.json) binds the optimized desktop/CLI/MCP archive and its verified extraction outside the checkout: 1,514 files, 566 dependency-license records and 12 offline OCR assets. It packages the accepted document-properties, XMP-preservation and compound-form-answer work, and adds explicit source Info/XMP presence indicators. Pending removal or clearExisting drafts do not change those source labels; bounded indirect null resolves as absence while malformed non-null roots remain disclosed.

Fresh frontend verification passed 1,433 tests across 216 files. Fresh broad native verification retained its four invalid-fixture failures, then reran both complete corrected targets: effective coverage is **2,351 passes / 27 explicit skips across 133 targets**, not one all-green invocation. The only fixture repairs add required appearance bounds and valid XMP to positive cases, with explicit refusal regressions. Cargo.toml's later CRLF-to-LF build normalization is byte-exact and parsed-configuration-identical. Both the failed LF build preflight and failed desktop build-receipt preflight remain preserved; successful attempts use separate records.

The extracted package passed all 37 CLI/MCP steps, desktop existing-text/paragraph/offline-OCR workflows, eight structured save/reopen/recovery steps, and flattened-highlight ordering. Document properties passed nine edit/removal/re-add/source-presence steps plus three recovery steps, including an 840×640 dialog-bounds/Cancel check. Nine independent metadata outputs preserved all **19,440,000 compared RGB channels**; six deliberate corruptions were rejected. Seven owned GUI/WebView sessions and the extracted CLI are closed. A fresh scoped review found no demonstrated defects; all **1,403 checkpoint pins** were rehashed. Resolver boundaries, broader narrow-window/keyboard interaction and consolidated fixture manifests remain coverage opportunities. The previous 0.28 archive and original inputs are unchanged. Packaged documentation remains frozen; this live roadmap update has a separate receipt.

No new general performance, physical-printing, accessibility, producer-universality, whole-file-sanitization or commercial-parity claim is made. Older finite resource/printing evidence below remains historical; the overall goal stays active.

**Previous portable checkpoint — 0.28.0-dev.1:** [Checkpoint](../artifacts/portable-028-20261101/checkpoint.json) binds the combined optimized desktop/CLI/MCP package, its ZIP and checksum, and an independently verified extraction outside the checkout. All 1,502 distribution files, 565 dependency license records and 12 offline OCR assets were verified. The package includes the accepted Windows browser-cache policy, retaining the existing SVG renderer and native PDF engine. The 0.27 package and all original inputs remain unchanged.

Fresh verification passed 1,407 frontend tests, all 37 CLI/MCP steps, and desktop existing-text/paragraph/offline-OCR workflows. The eight-step structured save/reopen/recovery workflow passed four raw-render comparisons, 31 independent-reader comparisons, 15 original page-program checks and five corruption controls. Flattened-highlight ordering matched with zero differing channels. All eight owned app roots/profiles were closed.

The extracted package passed both 63-cycle preview/Cancel workloads and the three-document, 48-step large-page navigation workload plus six zoom transitions. All 126 preview candidates closed; native PNGs and fitting fields matched their baselines. Seven of eight same-phase preview screenshots matched directly. The remaining constant first-preview screenshot exactly matches the already documented later baseline frame; its six-pixel/six-channel/max-one baseline variation remains explicit, with no new tolerance. Navigation retained 27 exact native states across 57 observations, all eight cross-run display frames and both repeated-state frames. All declared resource/latency budgets passed. These are finite, sampled, one-host workloads, not continuous peaks or universal leak/performance proof.

Prior native 2,290 passes/27 skips and the 36-workflow producer/21-workflow font matrices are qualified reuse on unchanged engine/dependency/renderer inputs, not fresh runs. The original failed full-native invocation and corrected-target evidence remain intact. All 4,067 prior package evidence files were rehashed without drift. The three producer outputs with proven-unused Helvetica resource removal remain strict fidelity differences.

One final scoped review found two acceptance-guard defects: unverified prepared helper/input manifests and non-failing display comparisons. Both were corrected with regressions; nine focused guard methods passed. Final reconciliation separately reproduced and corrected a self-referential active-log receipt, with two additional regression methods. The original invalid receipt remains preserved; the accepted reconciliation verifies all 6,218 hashes without drift. Packaged documentation remains the frozen build input; this checkout roadmap update does not alter the tested ZIP.

**Packaged Windows printing verified on 0.28:** [Printing checkpoint](../artifacts/packaged-printing-20261101/checkpoint.json) binds 12 desktop steps, five explicitly selected Microsoft Print to PDF jobs and ten audited pages. Unsaved existing text, a form answer and a new highlight survive printing; all/current/range selection, fit/actual sizing, portrait/landscape, crop/rotation/UserUnit and oversized clipping pass. All 129,858,114 decoded color channels match the complete reference after the independently applied, fixed driver JPEG transform. Pixels outside fixed edit regions remain unchanged. Cancellation checks establish the returned UI state and preserved draft, not independent spool-event history. Eleven owned test roots are stopped; the accepted executable/ZIP and product sources are unchanged.

The final review found no Critical/Important defects. Two Minor harness improvements remain: pin the packaged PDFium DLL inside the audit's own pre/post manifest, and enforce unique visible native OK/Cancel controls. Current renderer hashes match the accepted package, and all 655 audit input pins match. The reference uses the same PDFium build through a separate C API path, with independent PDF/image readers; common renderer defects remain outside this proof. Printing is rasterized/lossy JPEG and does not establish vector/searchable output or physical-printer quality.

**Compound form-field filling verified in a development candidate:** [Checkpoint](../artifacts/compound-form-answer-20261101/checkpoint.json) records the fix for the original PyMuPDF field refused during printing acceptance. Folio now proves and retains its border/background, isolates only the answer text, and keeps the original clip and following graphics/text state. Unknown or interleaved artwork and ambiguous clip branches remain guarded. The original fixture is unchanged; this is not the earlier rewritten printing fixture.

Fresh verification passed 108 tests across seven affected native suites, with no failures or skips. Nine fill/clear/refill/save/reopen states plus an initially empty field with background passed native and independent MuPDF/pypdf checks, including unchanged pixels outside the fixed inner clip, retained frame/color operations, fonts/defaults and stable repeated-state object counts. Four deliberate pixel corruptions were caught. A fresh frontend/native build passed, and the desktop passed Apply, Undo/Redo, clear/refill, unsaved printing, Save and actual reopen. All 6,562,500 decoded print channels matched the reference after the fixed driver JPEG transform. Two owned test roots were closed; original inputs and the accepted0.28 package remain intact.

The one final scoped review found no demonstrated defects. This is a local debug development candidate at `artifacts/compound-form-answer-20261101/build-1/candidate/Folio.exe`, not a new portable release or all-target native run. Dedicated compound following-state raster and near-budget tests remain coverage opportunities; arbitrary custom appearances, exact independent replacement-glyph placement, other drivers and physical printers are not established. The initial desktop Open-selector failure is preserved and corrected in the final passing run.

**Ordinary metadata preservation verified in a development candidate:** [Checkpoint](../artifacts/xmp-preservation-20261101/checkpoint.json) binds composed Save preservation of titles, authors, rights, multilingual descriptions and custom Info/XMP properties. Both plain page import and structured composition retain the first output source's document metadata while removing recognized conformance claims. Filtered metadata receives private objects, preserving page/object aliases. Strict bounded XML/Unicode handling refuses malformed or unsupported packets before publication. Original-byte no-op Save remains unchanged; deliberate redaction keeps its metadata stripping policy.

Fresh affected native verification passed211distinct tests (217executions), with3explicit opt-in corpus tests ignored. Coverage includes8wide-encoding/route combinations, real page/catalog aliases, both source orders, cancellation, unchanged destination on failure and malformed-metadata redaction. The frontend/native debug build passed. Desktop acceptance passed all8plain/structured open/reorder/Save/reopen steps and closed its owned process. Native and desktop independent audits each compared4,320,000pixelchannels with zero differences and verified ordinary/custom Info/XMP;5deliberate corruptions were rejected. One final review found no demonstrated actionable defect; all67review inputs and169checkpoint pins verified.

The local candidate is `artifacts/xmp-preservation-20261101/build-1/candidate/Folio.exe`; the accepted0.28portable and previous compound candidate remain unchanged. This is not a new portable release, full all-target native run, fresh CLI/MCP acceptance, universal conformance sanitization or measured peak-memory proof. Independent audits use synthetic UTF8fixtures and check tag-root presence, not complete accessibility-graph equivalence. Other valid stream representations may refuse under the strict decoder. [Final documentation reconciliation](../artifacts/xmp-preservation-20261101/documentation-reconciliation.json) records the documentation-only changes after the immutable checkpoint.

**Verified development milestone — document properties, 2026-11-01:** [Checkpoint](../artifacts/document-properties-20261101/checkpoint.json) binds the corrected local debug candidate, source/renderer, review corrections and 299 evidence pins. Save options now opens document properties for Title, Author, Subject and Keywords, with document-level Undo/Redo, Cancel, recovery and forwarding through ordinary/flattened Save, extraction, splitting and changed-security copies. Explicit removal covers document Info/catalog XMP; re-adding values keeps the cleared base. Untouched custom properties and translations are retained, while page/object aliases and other document content remain outside removal's scope.

Final verification passed 84 affected native tests with zero ignored. The 1,427-test frontend run is retained on unchanged frontend product/reviewed test files; the corrected build freshly passed TypeScript/Vite/native compilation and source fingerprints. The corrected executable repeated eight Windows editing/Save/reopen steps and three copied-recovery steps. Independent pypdf/XML/MuPDF audits cover nine owned outputs, unchanged page programs/text, 19,440,000 exact RGB channels and six rejected corruption controls. Both owned test processes closed, and the 0.28 optimized ZIP remains unchanged.

The one final review found two Important issues, both reproduced and corrected in one pass: distinct RDF blank subjects no longer merge with the document subject, and inner metadata traversal checks cancellation without flooding Save progress messages. The final regression bounds reports independently of 100/100,000 reachable values. Ambiguous and unsupported fragment-identified RDF subjects refuse before mutation. One Minor follow-up remains: display explicit Info/XMP presence indicators. [Review corrections](../artifacts/document-properties-20261101/review-corrections.json) preserve the original review, exact changes and dispositions.

This is a debug development checkpoint, not a new optimized portable release, fresh all-target native/CLI/MCP acceptance, whole-file sanitization, full accessibility-graph equivalence, broad producer compatibility or peak-memory/physical-printing certification. Historical failures and both candidate generations remain intact.

**Next quality cycle:** broader real-document edit/save/reopen compatibility and keyboard/narrow-window acceptance. Extend resolver-boundary coverage and centralized fixture provenance as those workflows grow. General performance, accessibility and physical-printer acceptance remain open. PageRaster experiments remain unused. No Adobe/Foxit parity claim; the overall goal stays active.

**Previous verified portable checkpoint — 0.27.0-dev.1:** The accepted post0.26 editor is now available as a combined optimized desktop/CLI/MCP package at `artifacts/Folio-v0.27.0-dev.1`, with its adjacent Windows ZIP and checksum. [Final package evidence](../artifacts/portable-027-20261031/checkpoint.json) binds the exact six-literal version transition, preserved baseline, terminal optimized builds, 1,490 verified files/565 license records, outside-checkout extraction and fresh packaged acceptance. All37 automation steps,36 producer workflows/72 saved outputs,21 font workflows/39 outputs plus8 mixed-resource re-edits, desktop text/paragraph/offline OCR and eight-step structured save/recovery passed their stated gates. Three producer outputs retain the exact proven-unused Helvetica resource difference (69/72 strict passes); these remain explicit fidelity limitations. Structured output passed4 raw comparisons,31 independent comparisons,15 original programs and5 controls; flattened-highlight ordering has0 differing channels. Owned test roots/profiles were closed. The final scoped review found no actionable defects.

Historical native2,290 passes/27 skips and frontend1,392 passes are reused through exact version equivalence, not described as newly executed suites. The original failed full-native run and corrected-target evidence remain preserved. A receipt-only self-reference defect was reproduced and corrected without changing17 actual input/helper hashes or rerunning the completed GUI workflows;18 artifact tests and21 archive-verifier tests passed. Packaged documentation remains the frozen build input; this checkout-only roadmap update does not modify the tested archive.

**Larger-page and multi-document cache acceptance, 2026-11-01:** [Checkpoint](../artifacts/cache-workloads-20261101/checkpoint.json) compares the unchanged optimized cachecandidate against accepted0.27 using3synthetic8page image-heavyPDFs,2400x3200native rasters,48interleavednavigation steps and6zoom transitions each. Both passed6predeclared navigation/resourcebudgets, restored exact27native rasterstates across57observations, and closedall3native sources. All8selectedclippeddisplayframes andbothwithin-runA-8repeats match exactly. Onepixelcontrol rejected. Independent corrected audits bindownedrootancestry, expectedbinary/build/source/PDFium, input/helper identities andconsumedscreenshot hashes. Onefinalreview found3oracle defects, corrected with RED→GREEN regressions; originalreports/failures remain. No productchange or rebuild occurred.

Preliminarybaseline-1 failed because its harness readpageID fromSVG ratherthanenclosingcontainer andsentthirdCtrl+Wbeforepriornativecleanupfinished; correctedbaseline-2 usesrealpageidentity/enabledClose/nativeacknowledgments. This finiteonehostcomparison is notcontinuouspeak/leak/generalrendering proof. Priorpreview7of8samephasequalification, failedcanvasalternatives and64MiBgrowthfailure remainunchanged. Current0.27portablearchive ispreserved. Next: prepare nextportablecheckpoint, inspectingallrequiredgates andusinghistoricalchecks onlywhere sourceequivalence provesapplicability.

**Browser-cache candidate, 2026-11-01:** [Scoped checkpoint](../artifacts/raster-sampling-20261101/checkpoint.json) preserves the existing SVG renderer and configures a32MiB discardable-cache budget, explicitly retaining pinned wry browser defaults. Fresh optimizedGUI build and source/renderer fingerprint checks passed. Two owned63-cycle preview/Cancel sessions passed all6unchanged resource budgets; all126nativePNG/fitting records matched baseline and every temporary candidate closed. Runtime32/defaultflags were observed in the ownedbrowser with CDP-only launcher arguments. Independent audits bind executable, source/build receipts, process birth, helper hashes and stock presentation. One finalreview found2oracle defects, corrected with failing-then-passing regressions; evidence-count wording was corrected too.

Display qualification remains explicit:7of8same-phase frames exact. The remaining constant preview differs6pixels/6channels by1; it exactlymatches a later baseline preview with identical nativePNG/fitting/geometry, while the baseline's first/later previews show that same variation. No tolerance was introduced. Earlier32MiB experimental open-frame differences and64MiB growth failure remain preserved. Canvas sampling alternatives still fail alpha/crop/zoom cases and stay unused. This is a resource-policy candidate, not a new portable release, universalmemory bound, or commercialparity claim. Next: largerpages/images and multi-document navigation before packaging. Existing0.27 archive is unchanged.

**Sustained-preview diagnosis, 2026-11-01:** Five completed 63-cycle sessions on the exact optimized 0.27 package reproduced the unchanged process-tree growth failure while candidate closure, Cancel restoration, native-memory and latency checks passed. [Diagnostic evidence](../artifacts/preview-memory-20261031/checkpoint.json) preserves all five failures and the separate corrected harness failure. Identical/different preview content, disabled modal blur and removed auxiliary bitmap decoding each reproduced growth. Detailed allocation evidence identifies a growing GPU transfer-cache component, with page-sized texture correspondence retained as an inference. No product change or memory fix is claimed. Final review found no blocking defect; fixture capture before open but after launch is a deferred minor protocol discrepancy.

**Persistent-raster experiment, 2026-11-01:** [Reviewed evidence](../artifacts/raster-lifetime-20261101/checkpoint.json) records252 edit/cancel cycles across four sessions. Reusable canvas presentation passed all six resource budgets with both constant and varying text, reducing first20 tree growth from212,672,512bytes in stock to50,745,344/63,209,472bytes. Two retained SVG slots still failed at139,296,768bytes. All252 candidate closures/restorations passed. Strict displayed-pixel comparisons remain failed for the prototypes, with maximum channel difference1; source-only raw canvas pixels matched native PNGs exactly. Final review accepted the diagnostic evidence with no blocking findings. No product change or shipped memory fix is claimed.

**Reusable raster foundation, 2026-11-01:** [Checkpoint](../artifacts/page-raster-20261101/checkpoint.json) records a standalone bounded serial decoder and React canvas/SVG component; PageView still uses the existing renderer. The final review caught a transient16-times surface-cap violation during tall-to-wide resize. A failing reproduction and corrected15-test target, fresh TypeScript/Vite build and64-case actual-component Chromium run verify the correction within their scope. The full frontend run passed1406 tests before that isolated correction; this is full-run-plus-corrected-target evidence, not one final all-green1407-test invocation. Three opaque raw exports, including native source and edited frames, match exactly. Display filtering fails50/64 exact comparisons (max channel delta209); strong downscaling visibly thins small text. A diagnostic mip rule improves exact pairs to32/64 but still fails fractional/cropped cases. No integration, shipped memory fix or new portable is claimed.

**Next quality cycle:** Resolve downscale filtering and fractional crop/alignment before enabling PageRaster. The two-level mip probe matches one failing frame but does not generalize; investigate level selection and screen placement without a permissive tolerance. If the display backing becomes explicitly resampled, distinguish its pixels from the unchanged native PNG in the contract and tests. Then integrate editor readiness, validate loading races/real interactions on Windows and rerun unchanged sustained-memory budgets. Color profiles, aggregate page bounds and platform coverage remain open. Preserve all failed evidence and0.27; no forced garbage collection or commercial-parity claim. Broader producer/XMP/catalog/language/page-group compatibility, printing and accessibility remain open.

**Current accepted development milestone — structured overlay publication:** The corrected GUI/CLI candidate passes combined Windows editing, Undo/Redo, copied-page isolation, save/reopen and recovery with original locations unavailable. [Final evidence](../artifacts/structured-overlay-publication-20261031/corrected-acceptance-checkpoint-v2.json) binds2,290native passes/27explicit skips via unchanged full-run plus corrected-target evidence,1,392reused frontend test passes with182unchanged inputs, a fresh build, four exact desktop/saved comparisons,31independent page comparisons and five effective corruption controls. Final review R1 is closed: flattened-highlight preview/Save mismatch is now0channels versus34,968before. CLI5page/MCP2page checks and owned-process cleanup pass. This is a verified development candidate, not a new portable release or commercial-parity claim.

**Resource evidence correction:** The first recovery snapshot followed a reused Windows parent PID into unrelated Chrome processes. Its8GB aggregate is rejected and retained. Creation-time-bound ancestry plus live identity revalidation passed four sampler checks; a fresh same-binary eight-step desktop/recovery repeat and independent saved-file audit passed. The corrected eight samples span343–502MiB, with403MiB after recovery. These are discrete samples, not peak, leak or sustained-session acceptance.

**Previous delivery step — now completed by portable0.27 above:** Integrate accepted post0.26 work into a combined desktop+CLI/MCP package and verify its extracted binaries. Prior candidate evidence below remains historical and is not relabeled as a package run.

**Corrected full-suite expectation:** The completed frozen native run had one obsolete assertion requiring all added text on a tagged complete source to be refused. Its corrected entire target passed10 tests, retaining projection refusals and destination sentinels while proving added-text content, geometry, ordinary Info, bookmarks and tag ownership. Independent readers passed10 exact comparisons and two corruption controls. The original failed run and both correction-attempt failures remain intact. [Reconciled evidence](../artifacts/structured-overlay-publication-20261031/native-reconciled-1/result.json) is explicitly a full run plus one corrected-target rerun, not one all-green invocation. Existing composition policy drops source XMP/conformance declarations; selective preservation of ordinary XMP remains a quality gap and complete metadata preservation is not claimed.

**Latest drawing compatibility checkpoint:** [evidence](../artifacts/structured-overlay-publication-20261031/public-compatibility-checkpoint.json) records **1,258 native passes** across the full library and eight affected integrations, 14 explicit ignores, and **1,392 frontend passes**. Exact source-bound preview/print/image preparation now preserves untouched imported appearances; a reproduced one-channel cropped-page drift is fixed without a tolerance. Cropped mixed-language/custom-font save/reopen, source asset independence, PNG, legacy recovery refusal, and unsupported-graph display are covered. Final captured outputs passed23 exact saved/preview comparisons and46 MuPDF unchanged/rewrite comparisons, with10 detected controls. The first separate GUI/CLI candidate subsequently completed combined Windows/recovery and automation checks, with point-in-time process measurements. Its final review found the flattened-highlight defect above. Those earlier checks do not accept the corrected candidate or establish full-native, release, resource-quality or parity status.

**Latest overlay integration — public Save and faithful reopen:** [checkpoint](../artifacts/structured-overlay-publication-20261031/public-integration-checkpoint.json) records **128 distinct targeted native passes**, zero failures and four optional authored-document skips. Proved drawing ownership now supports editable/flattened structured Save, copied-page replacement/deletion, forms, bookmarks, recovery, PNG export, password preservation and cancellation. Independent checks passed14 exact saved/preview comparisons and28 exact MuPDF unchanged-page comparisons, with8 effective corruption controls. Fixed a physical-unit round-trip bug that regenerated untouched drawings and shifted an image edge. Exact source-derived echo proofs preserve original appearances without tolerances or new recovery authority. Sixteen native flattened physical-frame cases also compare print preparation. These are targeted synthetic/native checks, not a fresh Windows/package or full regression gate. Remaining compatibility coverage, desktop Undo/Redo/recovery, resource measurements and one final milestone review remain open; portable0.26 is unchanged.

**Previous overlay prerequisite — cumulative publication work:** [checkpoint](../artifacts/structured-overlay-publication-20261031/batch-traversal-checkpoint.json) records **44 distinct targeted passes**, zero failures/skips. Fixed six nested calls that bypassed the enclosing work allowance; exact-boundary tests pass for editable and flattened output, along with the affected overlay regression. Retained resource admission and payload lifetimes are documented separately from process memory. Public integration evidence is recorded above.

**Previous overlay prerequisite — page compositing and stable repeated saves:** [checkpoint](../artifacts/structured-overlay-publication-20261031/publication-cleanup-checkpoint.json) records **370 distinct targeted tests**, five explicit skips, **88 exact independent page comparisons** and46 detected controls. Seven save/reopen/edit rounds retain41 reachable objects and stabilize at11518bytes after two rounds. Fixed repeated single-source page-tree wrapping; final cleanup preserves live resources and removes unreachable objects. RGB flatten compositing is proved for the synthetic corpus; other blending spaces/knockout remain guarded. Aggregate resource checks, public Save and Windows acceptance remain unfinished; the portable package is unchanged.

**Previous overlay prerequisite — faithful editable stacking:** [checkpoint](../artifacts/structured-overlay-publication-20261031/editable-layering-checkpoint.json) records **69 distinct targeted tests**, zero failures/skips, **160 exact independent page comparisons** and32 detected controls. Fixed an overlap mismatch that could place new drawings above native annotations when preview placed them below. Final ordering follows the complete draft after replacement/deletion, preserves unchanged pages and authored reading order, and passes copied-page save/reopen/re-edit checks across16 cases. Page-group/compositing admission, resource cleanup and public Save/Windows integration remain unfinished; the portable package is unchanged.

**Previous overlay prerequisite — mixed flattened saves:** [checkpoint](../artifacts/structured-overlay-publication-20261031/flatten-batch-checkpoint.json) records **401 distinct targeted native passes**, five explicit skips, **64 exact independent page comparisons** and64 detected controls. The private transaction now flattens changed and unchanged drawings on copied tagged or untagged pages, preserves existing owners/language, gives unowned content the correct reading order, and removes only its owned annotations/popups. Highlights, comments and original native notes survive appropriately. Sixteen physical-frame cases include cancellation and save/reopen. Final layering/group handling, pruning/resource acceptance and public Save/Windows integration remain unfinished; the portable package is unchanged.

**Previous overlay prerequisite — flattened drawing ownership:** [checkpoint](../artifacts/structured-overlay-publication-20261031/flatten-owner-checkpoint.json) records **360 distinct targeted native passes**, five explicit skips, **16 exact independent page comparisons** and24 detected controls. Flattened drawings now retain the same structure element, reading position and language through a unique marked-content wrapper. Actual text/ink/image placement, typed annotation removal and save/reopen pass eight physical frames; highlights/comments stay annotations. This is a private component chain: production batch integration, final layering/pruning, page-group admission and public Save/Windows acceptance remain unfinished. The portable package is unchanged.

**Previous overlay prerequisite — isolated flattened content:** [checkpoint](../artifacts/structured-overlay-publication-20261031/flatten-content-checkpoint.json) records **1141 distinct native library passes**, ten explicit skips, **80 exact independent comparisons against the established flatten path** and80 detected controls. The private content writer preserves original streams/resources and isolates pending paths and clips; a shared Type3 parser correction passed the library suite. Reading-order/language conversion, final removal/layering and public Save/Windows acceptance remain unfinished. Annotation-versus-content reader rounding is recorded separately. The portable package is unchanged.

**Previous overlay prerequisite — mixed-source annotation language and ownership:** [checkpoint](../artifacts/structured-overlay-publication-20261031/mixed-source-owners-checkpoint.json) records **440 distinct targeted native passes**, five explicit skips, **80 exact independent image comparisons** and 55 detected controls. The private save transaction preserves original language defaults for newly added annotations across merged and copied pages, while retaining existing tags and marked content. Saving, reopening, and editing one French copy keeps the other copy and its semantic owners intact. Source language aliases have shared traversal/cancellation and allocation limits. Flattened publication and public Save/Windows acceptance remain next; the portable package is unchanged.

**Previous overlay prerequisite — editable tagged reopening:** [checkpoint](../artifacts/structured-overlay-publication-20261031/tagged-overlay-import-checkpoint.json) records **457 distinct targeted native passes**, five explicit skips, **32 exact surrounding-page comparisons** and 48 detected corruption controls. Tagged text, ink, images and highlights reopen as editable when ownership and appearance are proved. Two private edit/save/reopen cycles across eight physical frames retain the tag graph and original source bytes. Malformed ownership and stale descriptions remain native and visible. Production new-owner/source-language wiring, flattening and public Save/Windows acceptance remain next; the desktop package is unchanged.

**Previous overlay prerequisite — new annotation tags and language:** [checkpoint](../artifacts/structured-overlay-publication-20261031/annotation-additions-checkpoint.json) records **343 distinct targeted native passes / 24 exact independent page comparisons**, five explicit skips and 32 detected semantic corruptions. Newly attached annotations gain exact tag ownership and their source language; original reading order, marked text and authored descriptions remain intact. All five renderer variants are checked across eight physical frames. This is an internal prerequisite: tagged portable reimport, production source-language wiring, flattening and public Save/Windows acceptance remain next. The desktop package is unchanged.

**Previous overlay prerequisite — mixed save transaction:** [checkpoint](../artifacts/structured-overlay-publication-20261031/overlay-batch-checkpoint.json) records **336 distinct targeted native passes / 48 exact independent page comparisons**, five explicit skips and 24 detected corruption controls. The internal save transaction keeps unchanged drawings, replaces edited drawings in place, deletes owned annotations/popups and adds new drawings on independently copied pages. Only changed/new drawing data is copied and rendered. Exact no-op preservation and deletion-before-replacement ordering are covered. Tagged portable import, new tag/language ownership, flattening and public Save/Windows acceptance remain next; the desktop package is unchanged.

**Previous overlay prerequisite — source/popup ownership bridge:** [checkpoint](../artifacts/structured-overlay-publication-20261031/annotation-groups-checkpoint.json) records **318 distinct native passes / 32 exact independent page comparisons**, five explicit skips and eight detected retained-highlight controls. Real imported drafts now feed exact source and popup identities through composition and page duplication in the internal workflow. Deleting one copied highlight/popup leaves the retained copy unchanged. Direct dictionaries, aliases, stale links, cancellation and allocation bounds are covered. The next step is one complete keep/replace/delete/add transaction, followed by tag/language, flattening and public Save acceptance. The desktop package is unchanged.

**Previous overlay prerequisite — identity-preserving replacement:** [checkpoint](../artifacts/structured-overlay-publication-20261031/annotation-replacement-checkpoint.json) records **307 distinct native passes / 16 exact independent page comparisons**, five explicit skips and eight detected unchanged-drawing controls. Private text/ink/image/highlight replacement keeps original object IDs, author metadata, popup links and valid tag ownership. Eight rotation/unit cases reopen as editable; independent checks preserve 32 annotation identities. Shared roots, unknown consumers and stale tag descriptions remain guarded. Source-popup integration, tagged portable import, new tag/language ownership, flattening and public Save/desktop acceptance remain next. The desktop package is unchanged.

**Previous overlay prerequisite — tagged annotation deletion:** [checkpoint](../artifacts/structured-overlay-publication-20261031/tagged-removal-checkpoint.json) records **299 distinct native passes / 68 exact independent page comparisons**, five explicit skips and 35 detected corruptions. Supported note/popup deletion now updates tags and ParentTree ownership while preserving the remaining reading order, language and marked text. Tests include copied pages, mixed text-and-note tags, empty form ownership and full subtree removal. Unproved shared-tag/description/extension contexts remain guarded. Typed replacement and public Save integration are next; the desktop package is unchanged.

**Previous overlay prerequisite — occurrence-bound deletion:** [checkpoint](../artifacts/structured-overlay-publication-20261031/annotation-removal-checkpoint.json) records **291 distinct native passes / 32 exact independent image comparisons**, five explicit skips and eight detected retained-note controls. The private adapter removes a selected note and popup from one copied/shared page while preserving other occurrences and resources. Stale ownership, omitted popups, unknown reference consumers and live scripts are guarded. Tagged deletion, replacement, language, flattening and public Save integration remain pending; no desktop/package update or redaction/parity claim.

**Previous overlay prerequisite — annotation correspondence:** [checkpoint](../artifacts/structured-overlay-publication-20261031/annotation-correspondence-checkpoint.json) records **336 distinct targeted native passes / 36 exact independent image comparisons**, nine explicit skips and two detected visual corruptions. Annotation and popup identities survive source relocation and page duplication. Direct annotations gain stable IDs without cloning payloads; shared arrays and equal-but-independent slots keep their intended identities. A tagged-form regression proves tracking leaves the composed document graph unchanged. Next is actual replacement/deletion with typed consumer, popup, tag and language handling, followed by flattening and public Save integration. Public structured-overlay Save remains guarded; the desktop package is unchanged.

**Previous overlay prerequisite — graph attachment and edit intentions:** [checkpoint](../artifacts/structured-overlay-publication-20261031/attachment-intent-checkpoint.json) records **357 distinct targeted native passes / 20 exact independent image comparisons**, nine explicit skips and one detected visual corruption. Generated annotations retain independent ownership on repeated/cropped pages while sharing font/image resources. Version promotion cannot activate dormant annotation language. Source-bound draft planning distinguishes unchanged, replaced, deleted and added overlays without copying assets. Task3 still needs exact annotation correspondence through composition and duplication, typed mutation/tag/language handling and flatten isolation. Public structured-overlay Save remains guarded; no desktop/package update or parity claim.

**Previous overlay prerequisite — import precision and bounded metadata:** [checkpoint](../artifacts/structured-overlay-publication-20261031/import-precision-checkpoint.json) records **207 targeted native passes / 26 exact independent image comparisons**, with six detected corruptions. Highlights that would lose geometry, color or opacity stay native; exactly representable highlights remain editable. Imported metadata now has bounded source parsing, cumulative reservations and streaming JSON preflight before allocation. Portable text/font/image recovery and 32 rotation/scale/transparency/offpage cases pass. Task2 prerequisites are complete; next is graph attachment/update/deletion, then public Save and Windows acceptance. The desktop package is unchanged, and public structured-overlay Save remains guarded.

**Verified checkpoint — combined editable forms:** supported tagged PDFs can now be combined, selected and duplicated while preserving editable forms, independent source answers, shared answers on duplicated widgets, original fonts/defaults, hidden fields, calculation order, supported stored actions and tag ownership. Text, checkbox, radio, dropdown and list save/reopen/refill cases are covered. The single final review found two inheritance holes; both were reproduced and corrected locally.

Corrected verification: **396 distinct native tests passed**, zero failures, ten ignored; fresh TypeScript/Vite and GUI/CLI builds passed. Windows acceptance covered combine/fill/Duplicate/Delete/Undo/Redo/Save/reopen/refill. Independent readers checked **26 saved PDFs / 180 full-page pixel comparisons**,230 tag relationships,28 stored actions and16 calculation targets;13 corruptions were rejected and3 unchanged rewrites passed. [Final evidence](../artifacts/structured-form-composition-20261030/checkpoint-evidence-final.json) and [review dispositions](../artifacts/structured-form-composition-20261030/review-final/coordinator-disposition.md) record exact scope and limitations. Local candidate: `artifacts/structured-form-composition-20261030/build-2/candidate`. This is a development checkpoint; portable0.26 is unchanged.

Next: preserve added/imported text, images, ink, highlights and comments in graph-preserving combined Save. Conflicting form-source languages, inherited indexed export tables, ambiguous/unrepresentable button choices, signed/XFA forms and opaque scripts remain guarded. Broader producer coverage, native-only bookmark editing, canvas links, all-target testing, printing and packaging remain on the roadmap. No action-execution, accessibility, release or Adobe/Foxit parity claim; the goal remains active.

Overlay work is in progress. The internal generated-only renderer now reuses existing text/image/ink/highlight/comment appearances with explicit per-page bindings, shared font/image references, and resource admission before installation copies. Its completed renderer task passed **11 focused tests + 57 existing integration tests**, with **40 exact independent MuPDF comparisons** (20 current-path and 20 against pre-change PDFs) and a detected annotation-removal negative control. [Renderer/resource evidence](../artifacts/structured-overlay-publication-20261031/renderer-resources-checkpoint.json) and [continuation](../artifacts/structured-overlay-publication-20261031/continuation.json) record scope. Imported annotation ownership, graph attachment, tag/language integration and Windows acceptance remain unfinished; public structured-overlay Save is still guarded. Transient decoder/shaper limits remain separate from retained graph limits; no process-memory measurement or new portable package is claimed.

Imported annotation capture is now verified as a prerequisite: records bind original PDF bytes, annotation/popup slots, initial content and workspace IDs; a validated restore primitive rejects stale, missing, altered or ambiguous records. A shared-popup defect was reproduced and fixed before removal; unreadable aliases and ambiguous popup ownership stay native. **11 focused +97 existing integration tests passed** on the corrected source, including annotation/comment fidelity, font/image recovery, legacy drafts and text-area persistence. [Capture evidence](../artifacts/structured-overlay-publication-20261031/lineage-capture-corrected-checkpoint.json) preserves exact gates and prior evidence. Recovery serialization, generated-source transfer, highlight appearance proof, public structured Save and Windows acceptance are still unfinished; this is not a new portable build.

Recovery now persists versioned annotation ownership and restores original workspace IDs while keeping changed/deleted/copied drafts and original source bytes intact. Legacy drafts retain their data without invented provenance. Added pre-copy/typed-allocation budgets, bounded checkpoint encoding and cache replacement for obsolete runtime handles. **153 distinct native tests passed** (162 passing executions, zero failures/ignored), including protected-source and asset-cleanup regressions. [Recovery evidence](../artifacts/structured-overlay-publication-20261031/recovery-lineage-checkpoint.json) records exact source/test inputs and the corrected obsolete-format/zero-filter test issues. New checkpoints use annotation import revision4; older builds cannot read them. This proof covers freshly opened PDFs and explicit unbound candidates. Identity transfer through native edits, authored highlight appearance admission, public graph-preserving overlay Save and desktop acceptance remain in progress.



Retained-page native text edits now preserve verified imported annotation IDs through recovery instead of assigning fresh highlight IDs. The bounded transfer checks original page/annotation identities, direct slots, popup relationships, appearance/resource context and physical geometry; malformed page trees and unresolved alias cycles cannot establish ownership. **176 native tests passed** (28 focused +148 existing integration), zero failures, four ignored cases (three requiring separate producer inputs and one diagnostic). [Transfer evidence](../artifacts/structured-overlay-publication-20261031/native-transfer-checkpoint.json) records exact fingerprints and limits. Legacy origins and unproved copies retain drafts without invented ownership. Copied-page relocation, other native edit routes, authored highlight appearance admission and public structured overlay Save remain unfinished; no new desktop or portable build.

Page replacement and native form-property edits now retain imported highlight ownership through recovery, including shared-field deletion that shifts direct annotations and popups on multiple pages. **149 distinct native tests passed** (40 focused +109 across twelve integration suites), zero failures/ignored. [Page/form transfer evidence](../artifacts/structured-overlay-publication-20261031/form-transfer-checkpoint.json) binds the source, renderer, fixtures and failed-test corrections. Remaining native paths and authored-highlight appearance admission are still in progress; public structured overlay Save remains guarded. No new desktop or portable build.

Form-answer changes and native-comment edits/deletions now preserve verified imported annotation IDs while keeping current session drafts. Consecutive fill/comment/delete and recovery tests pass, including legacy drafts that remain explicitly unbound. **176 distinct native tests passed** (47 focused +129 across twelve integration suites), zero failures/ignored. [Session transfer evidence](../artifacts/structured-overlay-publication-20261031/session-transfer-checkpoint.json) records exact fingerprints and the four reproduced ownership failures. OCR, owner unlock, copied-page handling, explicit image-workflow coverage and authored-highlight appearance admission remain next. Public structured overlay Save and desktop acceptance remain unfinished; no new package.

OCR and owner-password unlock now preserve imported annotation identities, and image-edit recovery is verified through the existing transaction path. Fixed an unlock bug that released embedded images when the old source closed; unlocked replacements now retain their own references to embedded and recovery-only images. Failure and abandoned-reply cases release those references correctly. **144 distinct native tests passed** (53 focused +91 across nine integration suites), zero failures/ignored. [OCR/unlock/image evidence](../artifacts/structured-overlay-publication-20261031/remaining-transfer-checkpoint.json) records the three reproduced failures and exact inputs. Copied-page ownership, highlight appearance admission and structured overlay Save remain in progress. No new portable build.

Copied-page editing now preserves proved imported highlight identities independently on each copy and through recovery. Fixed a native-copy bug that left popup notes pointing to detached annotation objects; existing, missing and null popup links now retain their intended relationships. **177 targeted native tests passed** (65 focused +112 integration), with one existing diagnostic ignored. Independent readers verified **18 copied-page cases**, exact unchanged-page pixels, source/annotation bindings and 18 rejected wrong-owner controls. [Copied-page evidence](../artifacts/structured-overlay-publication-20261031/copy-transfer-checkpoint.json) binds the final source and outputs. Custom highlight appearance admission, remaining import bounds and structured overlay Save are next. Tagged or unproved copied metadata remains guarded; no new desktop/package acceptance.


Custom highlight artwork now stays native when Folio cannot prove its editable replacement matches. Newly saved highlights carry explicit drawings, fixing a reproduced difference between native and independent-reader edges; saved highlights remain editable after page rotation. **151 native tests passed**, with zero failures/skips, and **22 independent full-page comparisons** matched, including an actual added-highlight Save beside custom artwork. [Appearance checkpoint](../artifacts/structured-overlay-publication-20261031/highlight-appearance-checkpoint.json) records budgets, cancellation, malformed-input controls and exact source fingerprints. This is a backend prerequisite: missing-appearance precision, final import bounds, large-document performance, graph-preserving overlay Save and Windows acceptance remain unfinished. Portable0.26 is unchanged.

### Previous tagged-page duplication checkpoint

Duplicating supported tagged PDF pages now saves independent page, annotation and tag ownership. Self-links follow the copy; other local links and source bookmarks keep the first occurrence. Each copied table's Header references resolve to its own header IDs, including indirect attributes, streams, arrays and ClassMap aliases. Supported page-local comment replies no longer depend on annotation order. Original authored logical order remains intact, with copied subtrees appended in duplication order.

Corrected verification: **228 passing native executions / 225 distinct passed tests**, with eight remaining unexecuted ignored cases. TypeScript/Vite and GUI/CLI debug builds passed. Windows acceptance covered Duplicate/Undo/Redo/Save/reopen, bookmark navigation, independent copy rotation and combined-source duplication. Independent pypdf/PyMuPDF audits checked **12 saved outputs** (four authored native, five table-attribute variants and three desktop outputs), including exact 1x/2x pixels and raw text/images. Six deliberate corruptions were rejected, with two unchanged-rewrite controls accepted. The single final review's two findings were reproduced and corrected locally. A pypdf alias-cache failure in the new audit was diagnosed and corrected in the audit only; original failed evidence and unchanged PDF bytes remain recorded.

[Checkpoint evidence](../artifacts/duplicate-tagged-pages-20261030/checkpoint-evidence.json) and [review dispositions](../artifacts/duplicate-tagged-pages-20261030/review-final/coordinator-disposition.md) bind the corrected source, native checks, candidate, inputs and outputs. Local candidate: `artifacts/duplicate-tagged-pages-20261030/build-2/candidate`. Both pre-review and corrected evidence are preserved; the existing portable package is unchanged.

Next: combined forms and added/imported overlays in graph-preserving Save. External reply ownership, partial semantic descriptions/attributes, unsupported catalog/language contexts and unbound empty structure elements remain guarded. Empty tags with explicit or inherited page ownership are supported. Native-only bookmark editing, canvas hyperlink activation, broader producer/resource acceptance, all-target regression, printing and packaging remain separate work. This checkpoint is not accessibility, release or Adobe/Foxit parity certification; the broad goal remains active.

### Previous deleted-page navigation checkpoint

Deleting supported unique PDF pages now preserves surviving native bookmarks and links. Local destinations to deleted pages are removed; a deleted GoTo takes its dependent follow-up branch with it, while surviving sibling actions, remote destinations and shared action identities remain intact. Native bookmark objects retain raw titles/styles/private metadata, and targeted parents with surviving children become folders. Name and String destination namespaces stay separate. The current selected bookmark projection is recognized without authorizing unrelated native-only edits.

Verification: 208 passing native executions represent 206 distinct passed tests; seven distinct tests remain ignored. Fresh TypeScript/Vite and GUI/CLI debug builds passed. Windows acceptance covered deletion, Undo/Redo, Save/reopen and keyboard bookmark navigation. Independent pypdf/PyMuPDF audits verified four native and two desktop outputs with exact 1x/2x pixels, raw text/images, tag ownership, destinations, raw outline metadata and shared actions. Six deliberate corruptions were rejected. The one final scoped review found no concrete defects.

[Checkpoint evidence](../artifacts/deleted-page-navigation-20261030/checkpoint-evidence.json) and [review dispositions](../artifacts/deleted-page-navigation-20261030/review-final/coordinator-disposition.md) bind the tested source, local debug candidate, inputs and outputs. Candidate: `artifacts/deleted-page-navigation-20261030/build-1/candidate`. The initial custom-role oracle mismatch and obsolete refusal expectations remain recorded; corrected evidence is explicitly reconciled. The existing portable package is unchanged.

Next: repeated tagged-page ownership for Duplicate pages, followed by combined forms/overlays. Opaque dependencies, partial alternate text/structure attributes, removed structure IDs, unsupported catalog/language contexts and proprietary navigation remain guarded. This is not full all-target regression, accessibility, printing, portable-release or commercial-parity certification. The broad goal remains active.

### Previous selected/reordered-page checkpoint

Graph-preserving Save now supports unique selected, reordered and interleaved pages from admitted tagged sources. It retains page contents and resources, materializes inherited geometry, preserves authored logical order, and rebuilds exact surviving tag ownership. Current whole-source bookmarks follow selections and reorders without reverting to historical titles. Any surviving reference to a removed page/tag is refused; repeated occurrences, unsupported partial structure attributes and combined forms/overlays still need separate adapters.

The affected native gates, three authored Word/Pictures outputs, fresh frontend and GUI/CLI debug builds, and Windows organizer workflows passed. Desktop acceptance covered page deletion, Undo/Redo, combined reordering, Save/reopen and keyboard bookmark targets at the new page positions. Independent pypdf/PyMuPDF audits verified five saved outputs with exact 1x/2x pixels, raw text/images, local destinations and Word content/tag ownership. Three damaged outputs (missing tags, wrong rotation, wrong link) were rejected by the audit. The one final static review found no actionable defects.

[Checkpoint evidence](../artifacts/selected-structured-pages-20261030/checkpoint-evidence.json) and [review dispositions](../artifacts/selected-structured-pages-20261030/review-final/coordinator-disposition.md) bind the tested source, candidate, inputs and outputs. The local debug candidate is under `artifacts/selected-structured-pages-20261030/build-1/candidate`; the existing portable package is unchanged. This is not a full all-target, portable, accessibility, printing or commercial-parity certification.

Next: typed preservation of links and native bookmarks when their destination pages are removed, followed by repeated tagged-page ownership and combined forms/overlays. Existing source-language/catalog guards, native-only bookmark editing, canvas hyperlink activation and sustained resource work remain visible gaps. The broad goal remains active.

### Previous structured navigation checkpoint

Structured bookmark/navigation preservation is now connected to combined tagged-PDF Save for complete source blocks in original page order. Original outline objects, raw titles/styles, structure-element destinations and shared actions survive unchanged Save. Legacy Name and modern String destination namespaces remain separate; conflicting keys are qualified without redirecting source-local links or changing remote operands. Current generated sources supply default bookmarks while original protection policy still controls permissions. New recovery provenance distinguishes complete sources from legacy page projections.

The final native gate passed 170 affected tests (6 ignored), followed by fresh frontend and GUI/CLI debug builds. The earlier wider 918-pass/11-ignored gate is historical, before the last corrections. Final Windows baseline and paragraph/image/page editing workflows passed Save/reopen/re-edit and keyboard bookmark navigation. Independent checks verified exact baseline pixels and 82 indirect-object relationships, fixed-area paragraph changes, the image/rotation golden, 36 Word structure elements, raw outline metadata/shared action identity and four local targets across the two namespaces. Language audits cover 285 baseline and 187 edited text shows. Four intentionally damaged navigation outputs are rejected.

The single final review found two P2 replacement boundaries; both were reproduced and corrected: compatible replacement now keeps original titles subject to source-language checks, and a final retained-graph scan runs after all output mutations. A 99,999-object result is accepted; 100,001 is refused without overwriting the destination. [Checkpoint](../artifacts/structured-navigation-20261030/checkpoint-evidence.json) and [review dispositions](../artifacts/structured-navigation-20261030/review-final/coordinator-disposition.md) bind the evidence. The local debug candidate is under artifacts/structured-navigation-20261030/review-corrections-checkpoint/candidate; the 0.26 portable package is unchanged.

Next: extend graph-preserving Save to selected/reordered tagged pages and combined forms/overlays. Differing source-default bookmark titles and arbitrary native-only bookmark edits remain guarded. Saved page links are preserved and independently resolved; clicking links on the Folio canvas remains a viewer task. Legacy recovery provenance, single-source empty-root clear, wider producers/resources, accessibility, printing and a full all-target/package gate retain their stated limits. No release or commercial-parity claim; the broad goal remains active.

### Previous source-language checkpoint

Source-language preservation is now connected to the graph-native complete-source
Save route. The leading document retains its language and document-information
context; other sources retain unmarked page-text language through added scopes
and compatible native comments through explicit structure ownership. Original
content streams and appearance bytes stay intact. Unsupported text contexts are
refused rather than assigned a guessed language. Review found an additional
PDF2 version-promotion edge; the corrected route refuses activating a pre2.0
annotation language extension before publishing anything.

The source-language checkpoint passed 802 scoped native tests (11 ignored),
three explicit authored corpus probes, TypeScript/Vite, and fresh debug GUI/CLI
builds. On the corrected desktop candidate, Word plus Pictures combined, saved
and reopened; paragraph insertion, image movement, page rotation, another Save,
reopen and paragraph re-edit all passed. Independent readers confirm exact
unchanged pixels at 1x/2x, requested text edits with unchanged surrounding glyphs,
the original 36 Word structure elements/tagged link, native comment ownership,
and exact image/rotation pixels against a separately built reference. Separate
semantic checks preserve effective language across 285 baseline text shows and
all edited outputs; four intentional language mutants are rejected.
[Source-language checkpoint](../artifacts/source-language-integration-20261030/checkpoint-evidence.json)
binds source, renderer, executable, runtime helpers, source PDFs, reports and
review corrections. The earlier oracle's incorrect uniform-English assumption
and all failed runs are retained. All owned test processes are closed.

That checkpoint’s bookmark/navigation follow-up is verified above for admitted complete-source cases. Remaining work includes
form/overlay and partial/repeated/reordered-page adapters. The graph route
still has explicit admission limits, and Lang-only plain combinations retain
existing routes. Wider language encodings, full all-target regression, printing,
accessibility and packaged release acceptance remain separate. This is a local
debug checkpoint, not a new portable release or Adobe/Foxit parity claim. The
broad goal remains active; original inputs and all prior packages are preserved.

### Earlier foundation checkpoints (historical states)

Multiple tagged PDFs now assemble internally with distinct role/class names,
binary element IDs, table-header references and ParentTree owner keys. Explicit
namespace identities, class revisions, opaque attributes and encoded streams are
preserved. Independent checks cover six-page combination and eight-page re-merge:
72/108 structure elements, six/nine owners, 131/193 paired graph objects and exact
original pixels at 1x/2x, with matching text/glyph/image/link/comment data. The final
gate passed 735 library tests (nine ignored), 15 Save tests and four explicitly run
corpus probes. [Evidence](../artifacts/structured-source-assembly-20261030/multiple-checkpoint-evidence.json)
records failures, corrected fixtures, bindings and limits. Desktop Save wiring,
edit lineage, typed adapters, final review and desktop acceptance remain pending.
No new executable or release has been produced; the overarching goal remains open.


The new internal source-graph builder can combine the original two-page Word PDF
and two-page Pictures PDF while retaining Word's 36 structure elements, its tagged
hyperlink, native comments, shared image resources and physical page geometry.
Independent MuPDF comparisons show exact pixels at 1x/2x and identical text/glyph,
image, annotation and link properties on all four pages; pypdf confirms 75 paired
indirect graph objects. The source-bound gate passed 727 library tests (seven
ignored) and 15 existing Save tests; the two authored probes passed explicitly.
[Checkpoint evidence](../artifacts/structured-source-assembly-20261030/checkpoint-evidence.json)
records hashes and limits. This is an internal builder checkpoint, not desktop
Save enablement: multi-structure namespace reconciliation, edit lineage, typed
adapters, final review and desktop acceptance remain pending. The prior executable
and portable package are unchanged; the broad goal remains active.


Composition resource controls now share bounded parser allowances across source
imports, check cancellation during parsing/decoding and graph relocation, and make
both existing final Save serializers check cancellation between bounded write
chunks. Atomic publication remains unchanged. The final source-bound native gate
passed 709 library tests (five ignored), nine complete-source Save tests and six
controlled Save tests. A scoped review found no concrete defect; coverage limits
remain explicit. This is not full combined structured-document Save acceptance.
[Evidence](../artifacts/composition-resource-controls-20261030/final-evidence.json)
and [review dispositions](../artifacts/composition-resource-controls-20261030/review-dispositions.md)
record exact source, failures, corrections and limits. Catalog/tag reconciliation
and edit-lineage/form/link integration are next; the prior executable is unchanged.


The structured-document composition foundation now relocates parsed PDF object graphs
with source-specific identities, preserving aliases, indirect cycles and encoded
stream bytes. Nine focused tests and 699 native library tests passed (five ignored),
with stable source/renderer fingerprints. A scoped review found no concrete defect;
three coverage gaps were closed with stronger tests. This internal module is not yet
connected to Save. The tagged Word plus Pictures combined workflow still needs
catalog/tag reconciliation, logical editing lineage, occurrence handling and
form/annotation adapters before its refusal can be removed. Parser admission will
reuse the existing opt-in bounded loader; these graph counters are not an RSS bound.
[Evidence](../artifacts/combined-editing-save-20261030/graph-foundation/final-evidence.json)
and [continuation](../artifacts/combined-editing-save-20261030/continuation.json)
record the current scope. The previous desktop candidate and portable package remain
unchanged; the broader Adobe/Foxit quality goal remains active.


Portable0.26.0-dev.1 is a verified development integration. Only version literals in
five manifests changed; dependency contents and all other tested product sources
are unchanged. Old0.24/0.25 archives are preserved. The full ordinary native suite
passed1,755tests with17ignored across129completed targets against
source83f13645e847960cd00673615b3e79310bda0068f117ffe5d1d2a85e2350677a.
Four explicit originalWord/producer tests and1,367frontend tests passed;
the frontend build, offline assets, Python and launcher checks passed too.
Independent audits cover38fresh saved PDFs. One strict font-resource check
remains failed: an edited ReportLab page omits an unused Helvetica entry.
The exact source/output-bound disposition verifies that it never draws text,
retains all other independent checks, and rejects eight negative controls.
This narrowly permits development integration; it is not a strict audit pass.
The optimized desktop and CLI builds, archive, and outside-checkout extraction
are verified. Packaged acceptance completed37CLI/MCP steps,36producer workflows
with72audited outputs (69strict passes and3exact unused-font dispositions),
21font workflows with39audited outputs plus8mixed-resource outputs, and6desktop
workflows covering text, paragraphs, offline OCR, original producer fonts, grouped
Latin text and private quiz removal. Recovery restored a dirty rotated paragraph
from a copied durable checkpoint without its original input path;4saved outputs
and5negative controls passed. All8test-owned apps and their WebView children exited.
The final scoped review found no blocking defects and verified166snapshot hashes.

[Checkpoint](../artifacts/portable-026-20261030/checkpoint.json) binds the exact
archive, executables, source and evidence. [Continuation](../artifacts/portable-026-20261030/continuation.json)
keeps the overall goal active. Sustained Word Preview/Cancel memory growth remains
an open quality issue: its budget failure is reproduced on the verified0.26 package.
The [current diagnosis](../artifacts/preview-memory-026-20261030/checkpoint.json)
records23faithful replacements, exact native requests/preview PNGs, restored
source and acknowledged candidate cleanup. Measured tree growth is155,750,400bytes
against the unchanged134,217,728limit; native-process growth is1,638,400bytes.
Real-input and visible-paint calibration now passes, with four negative controls.
The [paired diagnostic audit](../artifacts/preview-memory-026-20261030/paired-resource-audit.json)
verifies23cycles each with and without browser observation, identical helpers and
94accepted screen captures. Actual editor clicks, owned focus, exact selection and
keyboard readback prevent the earlier invalid UIA controls from being counted.
Measured growth: observed 55,853,056bytes, minimal 95,825,920bytes.
The [reversed-order audit](../artifacts/preview-memory-026-20261030/counterbalanced-resource-audit.json)
adds another46verified cycles. All four matched controls stay within the unchanged
diagnostic limits; observed growth is lower in both orders. These data do not
support blaming the browser observer for the earlier failure, identify allocation
ownership, or repair the original acceptance failure. Helper pacing still differs
from that workflow. Do not repeat identical stress controls without a new hypothesis.
A [103-cycle duration experiment](../artifacts/preview-memory-long-session-20261030/analysis.json)
now extends the original reconnect-per-cycle workload with unchanged helper bytes,
input, sampling cadence and budgets. All 103 requests, PNGs, source restorations
and candidate closes pass independent audit. First-20 growth still fails at
168.18 MiB. From measured cycle 20 to 100, renderer private commit adds 235.75 MiB;
GPU adds 13.82 MiB, while native commit decreases. Closing and ten seconds of idle
reclaim 328.55 MiB of total commit. This does not establish a plateau or allocation
ownership. The [reconnect comparison](../artifacts/preview-observer-reconnect-20261030/comparison.json)
now confirms retained Playwright utility contexts in a read-only control: 103
reconnects leave 104 distinct worlds, with unchanged text/image href, no dirty tab,
and no IPC requests during the connected observation windows. Renderer growth
after warmup is 70.68 MiB without edits. This is not a percentage attribution of
the earlier editing growth. A second 103-cycle real-edit run uses one persistent
connection and one utility world, retaining the original exact request, native
PNG, source restoration, and candidate-close assertions. All 103 cycles pass the
evidence audit; unchanged resource limits pass, with first-20 growth 126.73 MiB
against 128 MiB and Preview/Cancel p95 260.52/83.32 ms. From cycle 20 to 100,
renderer growth is still 50.55 MiB (versus 235.75 in the reconnect editing run).
Worker durations are padded within about 0.4% aggregate elapsed time of the prior
run; sub-millisecond clock shortfalls are recorded. This corrects a benchmark
confound, not Folio product code. Earlier continuous-observer failures remain
open; one narrow diagnostic pass is not sustained-session acceptance.
The [open-document idle experiment](../artifacts/preview-open-idle-20261030/analysis.json)
adds another 103 audited real edits on the same package. At measured cycles 20,
50 and 100, the source remains selected and unchanged through 10/30-second pauses;
the same page and utility contexts persist, and editing resumes after the first
two pauses. Total private commit falls 185.36, 140.04 and 197.56 MiB after 30 seconds,
mainly in the GPU process. Renderer commit falls 39.09 MiB in the first pause but
stays essentially unchanged in the later two; closing and idle later reclaim
43.42 MiB more renderer commit. This demonstrates natural reclamation without
closing the PDF for the covered burst workload, not a universal plateau or leak
absence. Original diagnostic limits pass: first-20 growth 113.76 MiB, Preview/Cancel
p95 265.02/84.70 ms. All owned apps/workers/profiles are stopped. No product changes,
forced collection, heap tracing, context destruction, or relaxed budgets.
Further resource acceptance still needs broader documents, longer sessions and
actual constrained hardware. Next concrete user-facing investigation: keyboard
entry and initial focus in the on-page paragraph editor on the current candidate.
Mixed/highlighted Word layout acceptance now covers two freshly authored original
exports (tagged and untagged) on the unchanged 0.26 package. Highlighted insertion,
340x110 pt narrowing, 340x12 pt refusal with retained styled draft, canvas keyboard
resize/focus, Preview/Cancel, exact Undo/Redo, save/reopen and unchanged replay pass.
Eight saved artifacts pass independent text, non-whitespace character styles,
font programs/resources, highlight ownership/padding, surrounding glyph/pixels,
links/bookmarks and tag-graph checks. Narrowing grows three lines to four; highlight
paint splits into two lines. Saved no-op replay is exact at 1x/2x/4x on both pages.
The first source baseline is retained; inferred uniform leading moves the original
second baseline by 0.06 pt. Do not describe that as exact original-baseline replay.
The [checkpoint](../artifacts/mixed-word-layout-20261030/checkpoint.json) retains
the first failed audit's equivalent fill-rule assumption and independent correction
evidence. A scoped review found no demonstrated defects; its two mask/source-shape
hardening notes were corrected locally and all eight outputs and 72 negative
comparisons pass. No product change or fresh build was needed. Next: combined
desktop workflows, keyboard access, dirty-tab isolation and recovery with these
real-producer edited paragraphs, preserving ownership and saved fidelity.
No product correction or resource-resolution claim follows. This is not final
release or commercial-parity approval; power-loss durability, arbitrary PDFs and
physical printing remain unproved. The original quiz and all derivatives remain
local and outside the distribution. Old0.24/0.25 archives are unchanged.

The [mixed Word session checkpoint](../artifacts/mixed-word-session-20261030/checkpoint.json)
now verifies independent dirty-tab histories and same-data recovery after owned
process termination, with temporary original paths absent. Saving one restored
tab leaves its sibling dirty. A conservative reading correction fixes reordered
text when reopening these saved rotated Word pages; it does not alter PDF content.
Full native validation passed 1,756 tests with 18 intentional skips across 129
targets, with unchanged product/test fingerprints. The earlier focused 15-test run
separately includes the actual authored Word pair. A source-bound debug desktop/CLI
candidate passed fresh editing, recovery, save/reopen and exact unchanged
Preview/Cancel checks for both PDFs. Independent comparisons verify full recovered
text/glyphs and normalized pixels at 1x/2x/4x, fonts, links, bookmarks, nonempty tags,
and both durable payload owners; ten negative controls are rejected.
The scoped review found no demonstrated product defect. Its receipt finding and
later observer errors were corrected locally: missing image URLs can no longer be
mistaken for PNGs, and saved rotated rectangle expectations use the source frame.
Seven raster, five rotation and eight receipt checks pass. The original failed
product run and subsequent helper failures are preserved. All nine test-owned
apps and their WebView profiles are stopped. [Final evidence](../artifacts/mixed-word-session-20261030/final-evidence.json)
binds the results. This verifies controlled termination and current-document
recovery, not OS power loss or restoration of prior undo histories. The original
preview-memory failure remains open. The verified portable 0.26 package is
unchanged and does not contain this correction.

Previous reader-order candidate: [Folio.exe](../artifacts/mixed-word-session-20261030/build-1/candidate/Folio.exe).

Keyboard paragraph entry now has a verified correction. The previous candidate
focused Zoom out when transitioning from Edit text, and BODY on direct paragraph
entry. The shared workspace now owns focus immediately while loading, then moves
it once to the paragraph text or selection fieldset if the user has not moved
elsewhere. Styled and uniform dialogs supply their loading state; later controls,
font-picker restoration and preview updates retain focus ownership.
Four expected failing regressions now pass, along with 18 focused checks and all
1,377 frontend tests. TypeScript/Vite and the fresh desktop build pass. The three
changed product files are frontend-only; native sources and renderer exactly
match the prior 1,756-pass native gate. One independent review found no demonstrated
regressions. Four real Tab/Enter workflows cover both entry routes at 1280x900 and
900x600, immediate typing without harness focus assignment, visible textbox,
font-picker Escape, Fit/Preview, Cancel or Apply/Undo/Redo/Undo. Exact native
requests and preview PNGs match the established reference, and originals remain
unchanged. The first run's cleanup geometry assertion is retained as a harness
failure; the fresh corrected run and all owned-process cleanup pass.
[Final evidence](../artifacts/paragraph-entry-focus-20261030/final-evidence.json)
records hashes and limits, including broader screen-reader and StrictMode coverage.

Previous paragraph-focus development candidate:
[Folio.exe](../artifacts/paragraph-entry-focus-20261030/build-1/candidate/Folio.exe).

Existing-image action selection and organizer history now have verified keyboard
corrections. Changing Position/Crop previously remounted a control that stole
focus from Image action; a stable session owner now preserves menu focus while
retaining initial image focus. Exhausting organizer Undo/Redo previously disabled
the focused button, leaving BODY and making Escape ineffective. The last history
action now returns focus to the selected page; an available history button keeps
focus for repeated activation.

Five product files changed, all frontend-only. Two image regressions and three
organizer regressions failed before correction. Final frontend gate: 1,385 passed
across 208 files; TypeScript/Vite and the fresh debug build passed. Native sources
and renderer still exactly match the prior 1,756-pass gate. One independent review
found no demonstrated image-focus defects; the later two-handler organizer fix is
outside that report's scope and has separate snapshots and regression evidence.

Native Tab/Enter/arrow workflows passed at 1280x900 and 900x600: initial image
focus, consecutive Crop/Remove/Position menu navigation, one-point movement and
crop, exact native requests and preview PNG bindings, Cancel or Apply/Undo/Redo/Undo;
organizer range selection, duplicate/local Undo/Redo/Cancel, rotation/Apply and
document Undo/Redo/Undo. The original PDF and restored page raster are unchanged;
all owned apps and WebView processes are absent. The synthetic source is rotated
90 degrees, and its crop expectation is independently bound to measured geometry.

Preserved failures distinguish a default-parallelism test timeout (unchanged test
passed alone and in bounded full runs), an incorrect unrotated crop test assumption,
the real organizer focus defect, and an older test expecting focus on a disabled
Undo button. That older fixture now checks an available Undo button, while new
tests cover exhausted history. No failed run was counted as acceptance.
[Final evidence](../artifacts/image-keyboard-entry-20261030/final-evidence.json)
records exact hashes, the review scope, and remaining coverage limits.

Previous image/history-click development candidate:
[Folio.exe](../artifacts/image-keyboard-entry-20261030/build-2/candidate/Folio.exe).
The remaining organizer history shortcut paths now have a verified correction.
Native Ctrl+Z on Apply/Undo and Ctrl+Y on Redo reproduced BODY focus and ineffective
Escape. History travel now remembers its focused initiating control and recovers
the selected page after commit only when that control becomes unavailable and
focus has not moved elsewhere. Available buttons and native input undo retain
ownership; the prior click-only special cases are removed.

One scoped review found no demonstrated defects. Four new failing regressions
passed after correction, as did 38 focused tests, the 1,391-test full frontend
suite and TypeScript/Vite. A subsequent separate regression passed for exhausted
history returning to page 10,000 while retaining bounded mounted tiles; final
TypeScript passed after that test. The one-file product delta preserves the exact
native/renderer hashes from the prior full native gate. The bound desktop build
passed 14 keyboard cases at 1280x900/900x600, including both redo shortcuts, repeated
Undo, Escape, and actual native page-number input undo. Sources are unchanged and
all owned processes are absent. Direct interleaved focus-transfer and disconnected
control branches remain explicit coverage notes.
[Evidence](../artifacts/organizer-shortcut-focus-20261030/final-evidence.json).

Current corrected development candidate:
[Folio.exe](../artifacts/organizer-shortcut-focus-20261030/build-1/candidate/Folio.exe).
The existing 0.26 portable archive is preserved. Combined paragraph/image/page
save/reopen acceptance exposed a higher-priority backend gap at its baseline:
appending the authored image PDF to the tagged Word PDF succeeds, but Save refuses
the four-page document before any edits. The one-source preservation route does
not apply, and the imported composition route deliberately rejects the Word
structure catalog to prevent loss. Neither fixture has optional-content or
output-intent settings, so this reproduction isolates tagged structure.
[Refusal audit](../artifacts/combined-editing-save-20261030/baseline-refusal-audit.json)
binds the exact request/candidate/helpers, unchanged originals and copied inputs,
absence of output publication and all owned-process cleanup. This baseline is
failed acceptance, not a passing combined workflow.

Next priority: design and implement faithful document-structure composition, then
resume the combined paragraph/image/page edits and save/reopen checks. Preserve
marked content, structure ownership, links, forms, rendering settings and budgets;
do not remove the guard, strip tags, flatten output or replace this fixture with an
untagged PDF merely to pass. Source call-chain diagnosis and primary references
are recorded in `combined-editing-save-20261030/diagnosis.md`. Screen-reader,
broader producer, physical hardware and long-session acceptance remain open.
Keep the resource findings above; no identical stress rerun without a new hypothesis.

### Latest verified portable development checkpoint

Run [Folio0.26](../artifacts/Folio-v0.26.0-dev.1/Folio.exe) or use the
[portable archive](../artifacts/Folio-v0.26.0-dev.1-windows-x64.zip).
GUI SHA256:73ce780c939f57b81ab9f84e385ebeaf92516bf97624a0d8827ba477825e1364.
Archive SHA256:51253632944d6ec25bfa501831389def9c3274d8a4afb6c75c8f4ac860c4349c.
The CLI and local MCP server are included in the same verified package.

### Earlier verified quiz desktop checkpoint

The [quiz desktop checkpoint](../artifacts/quiz-removal-desktop-20261030/checkpoint.json)
now provides a rebuilt runnable candidate with the graphics-state correction.
The original quiz passes Preview/Cancel/Apply on a selected duplicate, exact
Undo/Redo and reopening raster checks, and a second removal after reopening.
Six saved stages pass24 independent reader/page comparisons and4bad controls;
original bytes remain unchanged. No changes occur outside source-derived glyph
masks, and retained geometry stays within0.002pt. Review found no demonstrated
defects; inside-mask artwork, arbitrary fonts and printing remain unproved.

Candidate: artifacts/quiz-removal-desktop-20261030/build-1/candidate/Folio.exe.
This is a debug development build, now followed by the verified0.26 portable
checkpoint above. Preserve the old unaccepted0.25 package. The previously failed
sustained Word paragraph memory-growth budget remains open; quiz acceptance
does not close that release-quality gap or establish commercial parity.

### Earlier native opaque graphics-state checkpoint

The native removal engine now preserves bounded opaque saved graphics states,
including those used by the original quiz. Its three fonts, 1,266 glyphs and an
in-memory removal pass the local diagnostic; original bytes are unchanged.
Desktop and independent rendered acceptance of the quiz remain separate.

The [opaque graphics checkpoint](../artifacts/opaque-graphics-removal-20261030/checkpoint.json)
records105focused checks,690library passes/five skips, binary compile checking,
and4independent saved-output comparisons/4bad controls. Final review found no
demonstrated production defects; three coverage gaps remain documented. Exact
painting settings and operation order are retained; unsupported transparency
still refuses. No new executable or release is claimed.

Next priority: rebuild and verify the quiz in the desktop workflow, then stabilize
portable packaging from a fixed source snapshot before adding another feature.

### Previous runnable embedded-font checkpoint

Existing-text removal now supports verified embedded simple TrueType and
horizontal Identity-H/CIDFontType2 Latin fonts. Accented text and multibyte source
codes keep their original typography and following positions. Shared fonts and
program streams are reused across aliases/pages and distinct resource mappings.

The [embedded-font checkpoint](../artifacts/embedded-text-removal-20261030/checkpoint.json)
records99focused native checks,684library passes/four existing skips, a corrected
debug build and the unchanged1367-test frontend gate. Actual desktop acceptance
covers both font formats, selected duplicates, Cancel, Undo/Redo, save/reopen and
accented-text re-edit. Independent readers passed48desktop comparisons/four bad
controls, plus8native-corpus comparisons/16controls including spacing and scaling.
Both resource-sharing review findings were reproduced and corrected.

Next: broader producer-document acceptance, remaining graphics/annotation
compatibility and clearer refusal guidance, then optimized portable integration.
Unsupported page/content/font types remain explicit limits; this is text removal,
not certified secure area redaction. No release or commercial-parity claim.

### Earlier visible text-removal checkpoint

The desktop now exposes a scoped **Remove text…** workflow: mark existing text,
compare the current edited page with the candidate, acknowledge disclosed
omissions, Apply once, Undo/Redo and save a copy. It captures the exact tab/history
and retains original sources. Cancel, expired working-copy refresh, malformed
bookmark data and failed glyph verification are guarded.

The [workflow checkpoint](../artifacts/text-removal-workflow-20261030/checkpoint.json)
records 28 focused tests, 1367 frontend passes across 205 files, a fresh debug
desktop build, and actual Preview/Cancel/Apply/Undo/Redo/save/reopen acceptance.
Two independent readers passed 26 comparisons and rejected two wrong-duplicate
controls. Both review findings were reproduced and corrected. The owned test app
was stopped; the user's app and source PDFs were preserved.

This remains text-only removal for a strict supported subset. Embedded fonts,
annotations/forms and other unsupported contents may be refused. Next: improve
common-document compatibility and refusal guidance while retaining fidelity
proofs, then optimized portable integration and broader acceptance. No secure
area-redaction, arbitrary-PDF, release or commercial-parity claim.

### Earlier edited-document composition checkpoint

Text-removal preparation now composes the current edited document through Save:
ordered/duplicate pages, overlays, crops/rotation, forms and bookmark state. Native
sessions own this immutable working copy and recheck original inputs before preview
or Apply. Captured font/image resources and allocation-based cleanup are covered.
Potential metadata/navigation loss from page-import composition is recorded before
it happens and carried to the preview for disclosure. Unsupported content is kept
in the working copy; strict removal may still refuse it.

The [composition checkpoint](../artifacts/redaction-composition-20261030/checkpoint.json)
records85focused checks,670library passes/four existing skips,1339frontend tests,
native binary checking and TypeScript/Vite build. Independent readers verified
ordering,duplicate-only removal,retained form answer/bookmark and unchanged pixels
outside source-defined masks; three bad-output controls were rejected. Final review
found no actionable defects. Native bounds are retained-byte limits, not peak RSS.

Next: exact tab/history binding, visible marking and preview, one-step Apply/Undo,
explicit omission disclosure and atomic save-copy. Keep every original source alive
through history. Transformed/custom-resource independent fixtures and real desktop
window/IPC acceptance remain open. No new executable/package or parity claim.

### Earlier trusted desktop host checkpoint

The native text-removal engine is now connected to six desktop commands through
trusted window-owned sessions and a typed optional adapter. A closing window
invalidates queued work immediately; pending previews are released, while applied
results survive dialog release for history and are reclaimed on document/window
closure. Native owner credentials stay in the host. No visible tool is exposed
until current-document composition and UI/save-copy acceptance are complete.

The [host checkpoint](../artifacts/redaction-host-20261030/checkpoint.json) records
72focused native checks (9host),657library passes/four existing skips,
1338frontend passes,TypeScript/Vite build and native binary checking. Independent
review found no demonstrated defect. Initial UI/native timing failures remain in
the evidence; unchanged assertions passed after reducing test concurrency.
Real IPC loss/window lifecycle and exhaustive interleavings remain unverified.

Next: compose the actual edited snapshot, preserve page occurrence identity and
overlays, then visible marking, preview, Apply/history and atomic save-copy.
Unsupported content must be refused explicitly, never silently omitted. This is
text-only removal, not certified secure area redaction. No executable/package
changed, and no commercial parity or whole-process memory claim is made.

### Earlier aggregate loader checkpoint

Text-removal inspection now loads through an opt-in aggregate resource budget:
64MiB input/decoded data,128MiB copied object payload,1million parser attempts,
200,000 xref/index tokens and64indirect-resolution levels. Charges occur before
allocation/growth and remain sticky across ignored errors. The bounded path
handles compressed object streams, incremental sections and checked predictors;
ordinary reading retains its recovery behavior. Failed decoder recovery and the
nonstandard Brotli large-window extension are refused for structural rewriting.
The [loader checkpoint](../artifacts/redaction-loader-budget-20261029/checkpoint.json)
binds648library passes (four existing ignored),63focused Rayon passes and128vendor
passes (one upstream fixture absent). Review's swallowed-limit defect was
reproduced and fixed. All240source mappings/11,424glyphs,48saved outputs and the
three-page preview remain equal to earlier independently audited results.
Vendored parser sources are now included in ordinary build fingerprints.

These are logical allocation/work limits, not an exact process-memory or native
PDFium safety guarantee. Next is the trusted host session/ownership adapter and
composition/overlay contract, followed by visible marking, preview, Apply and
save-copy acceptance. Public redaction and commercial parity remain unclaimed;
no executable or portable package changed.

### Earlier native preview checkpoint

The private native engine now supports multi-page text-removal previews with
session ownership, paginated measured bounds, one-shot Apply, Discard, expiry,
and cleanup on source/session closure or abandoned replies. Overlapping marks
select each glyph once; all pages are removed in one source-bound transaction.
Pending candidate allocations are bounded and cannot become sources of other
pending previews. Adopted results survive original-source and session closure.
The [preview checkpoint](../artifacts/redaction-preview-20261029/checkpoint.json)
binds 49 focused passes, 634 library passes (four existing ignored), a three-page
independent PDFium/MuPDF/pypdf audit with zero outside pixels, three rejected
negative checks, and unchanged replay of 240 mappings/11,424 glyphs and48saved
outputs. Final scoped review found no actionable correctness defects.

This is native integration, not an exposed redaction feature. Next: aggregate
initial-parser memory hardening, trusted host session ownership, composition and
overlay rules, then visible marking/preview/Apply/save-copy acceptance. Bounds
select whole text glyphs, not every kind of content inside an area. Protected
publication and broader fonts/content remain open. No executable or portable
package was rebuilt. Existing accepted editing capabilities and packages remain.

### Earlier source-selection checkpoint

The private engine now creates source-owned text marks from actual PDFium glyph
bounds and applies them only after source identity and current edit/copy rights
are rechecked. Unique Unicode/origin mapping preserves original byte offsets;
ambiguous glyphs, stale/closed sources, invalid marks and protected policies refuse.
Interior spaces can join selected letters; unrelated source text is not bridged.
The [selection checkpoint](../artifacts/redaction-selection-20261029/checkpoint.json)
binds 38 focused passes, 623 library passes (four existing ignored), 240 mapped
sources with 11,424 glyphs, four rejected mapping mutations and 48 independently
verified mark saves. All earlier 482 fixture files remain byte-identical, and the
48 mark outputs equal prior accepted range outputs. Final review found no
correctness defects.

This remains a private runtime transaction. Next: native multipage/multiblock
coverage alongside explicit page projection, bounded preview ownership and visible
marking. Tight boxes select whole text glyphs; they are not all-content area or
pixel masks. Aggregate hostile-parser limits, protected publication and broader
fonts/content remain gaps before general public exposure. No executable or package
was rebuilt in this milestone.



The private text-removal kernel now has verified selected-TJ compatibility in
addition to partial ASCII ranges. The [positioned-text checkpoint](../artifacts/redaction-positioned-20261029/checkpoint.json)
binds 144 new saved outputs across twelve faces, two encodings and six layouts,
plus the earlier 96 cases, all independently checked in PDFium/MuPDF/pypdf. The
240 cases preserve 7,104 native nonspace glyphs and 8,016 MuPDF glyphs including
spaces, with exact outside pixels. Both readers independently reject four damaged
PDFs; two encoded hidden-payload graph controls also reject. The scoped review
found no actionable defects. All 29 focused tests and 614 library tests passed
(four existing ignored). Production implementation is unchanged; only test and
verification coverage expanded. The [earlier range checkpoint](../artifacts/redaction-ranges-20261029/checkpoint.json)
retains the implementation and its corrected orphan-stream audit evidence.

Next is source-bound physical glyph selection for marking text on the page.
Baseline/advance points and ordinary reading-order boxes are insufficient as
redaction authority. Selected-space/punctuation masks, broader layouts/content,
engine rights/ownership and desktop/CLI/MCP integration remain open. This is
internal groundwork; no executable or portable package was rebuilt.

The private structural text-removal kernel is now verified as redaction groundwork,
not an exposed redaction feature. It removes complete text blocks from an admitted
standard-font PDF subset and constructs a fresh minimal PDF graph, excluding old
streams, metadata and unused resources. The [checkpoint](../artifacts/redaction-core-20261029/checkpoint.json)
binds 18 focused passes, 603 library passes (four existing ignored), four independently
audited outputs, 98 preserved glyphs, exact outside pixels and five rejected negative
controls. Final regenerated PDFs match the audited bytes. Both review findings were
reproduced and corrected: numeric-token allocation ambiguity and permissive recovery
of damaged compressed streams. Ordinary PDF reader behavior is unchanged. Partial
glyphs/area geometry, images, nested/tagged content, permissions, desktop/CLI/MCP
integration and broader rendering acceptance remain required. No package was rebuilt.


The optimized Windows development package `artifacts/Folio-v0.24.0-dev.1`
combines the prior desktop/CLI/MCP workflows with the verified standard-font Latin
and embedded-font repertoire improvements. The [accepted checkpoint](../artifacts/portable-024-20261028/checkpoint-final.json)
binds package/archive hashes, the final scoped review, its reporting correction,
and all verification limits. The previous [0.23 checkpoint](../artifacts/portable-023-20261028/checkpoint-final.json)
and package remain unchanged.

Fresh 0.24 evidence: both optimized binaries built, 1,296 frontend tests across
195 files, 21 packaging tests and four launcher checks passed. The extracted
outside-checkout package passed 36 CLI/MCP automation steps, 21 font workflows
with **39 independently audited saved PDFs**, eight separate historical/current
font-resource saves, and six owned Windows workflows (saved text, paragraph/font,
offline OCR, embedded producer, grouped WinAnsi/MacRoman, and the original quiz).
The quiz passed two saved insertions in each of CLI and desktop, with only
sanitized evidence shared. Original PDFs, all 1,403 current package files and all
1,397 predecessor files/archive passed integrity checks; repeated assembly refused
the existing output. Owned desktop processes were stopped by exact identity.

The full native evidence is explicitly **pre-version functional-source evidence**:
1,613 default passes (14 ignored), plus two original Word tests. Exact byte-level
comparison proves that only the five root version manifests changed; engine,
renderer, dependencies and test inputs are unchanged. This is not a claim of a
fresh full native run on 0.24 metadata. The initial incomplete npm log was rejected;
the complete structured rerun supplies frontend proof. Two desktop harness issues
(load wait and audit-provenance path) were corrected without changing product code
or saved outputs. The final reviewer caught a 42-versus-39 output-count overstatement;
the original report is preserved and the corrected roll-up governs this checkpoint.
The package's bundled quality-ledger snapshot predates final acceptance; this
checkout's checkpoint and current ledger carry the completed acceptance record.

Clipped paragraph fitting is now accepted as a local source milestone. The
[checkpoint](../artifacts/clipped-paragraph-fit-20261028/checkpoint-final.json)
binds a fresh debug GUI/CLI candidate, 291 affected native regression passes
(six opt-in tests skipped), ten focused context tests, six focused integrations,
and twenty independent saved-output comparisons. Eighteen comparisons follow
actual source sequences; two legacy migrations use an explicitly repaired
rendering reference because the historical output had extractable but invisible
ink. Original broken input and all failed investigations remain preserved.

All 36 original-producer CLI workflows now complete two saved edits, including
both previously refused Word table paragraphs. Of 72 outputs, 69 pass every
strict independent check; three retain the exact previously documented unused
font-resource removal. The isolated Windows tagged Word table workflow passed
single-text and fitted paragraph Cancel, Apply, exact Undo/Redo, saved re-edit,
and search. All four desktop outputs pass independent text/raster/font/link
checks and preserve nonempty 43-object tagged graphs. The final review found no
demonstrated product defects; its paragraph Cancel coverage gap was corrected
and executed. Numerical edge cases, rendered reflection/axis swaps and uniform
legacy migration remain coverage gaps. This candidate does not replace 0.24's
optimized package; no full native or frontend test rerun is claimed for this
source milestone. The frontend production build passed; UI code is unchanged.

Stable first-line paragraph baselines are now accepted as a local source milestone.
The [checkpoint](../artifacts/paragraph-baseline-anchor-20261028/checkpoint-final-2.json)
binds the tested source to a fresh debug desktop/CLI candidate. Typing, formatting,
resizing and fitting preserve the baseline; explicit movement translates it, and
Reset position retains fitted headroom. Version 7 saved hints restore the logical
first baseline only after existing source and raster proofs. Requests without an
anchor retain the legacy layout policy.

Final corrected-source evidence: 580 library tests and 48 affected integration
tests passed (five ignored), along with all 1,301 frontend tests and production
UI/native builds. The broader pre-correction run separately passed 580 library
and 177 integration tests across 26 targets; it is not represented as final-source
coverage. One final reviewer found an early line-limit refusal in Fit; a narrow
300-word draft now widens successfully while 257 hard lines still fail. The
coordinator also reproduced and fixed Reset position shifting fitted text. Both
defects have failing and passing runtime evidence.

The current candidate passed desktop Fit/Move/Reset position/Preview/Cancel,
exact Undo/Redo, save/reopen/re-edit and search, plus two consecutive MCP edits.
Independent MuPDF/pypdf audits pass for 16 saved outputs: 12 native rotation/unit
cases, two current desktop saves and two MCP saves. They verify exact baselines,
expected movement, text, fonts and surrounding pixels, with a shifted-PDF negative
control. Mixed/highlighted, legacy and clip cases also have native tests, but this
independent matrix is synthetic single-font work; it does not establish new
nonempty tag/link preservation or broad producer acceptance. Both owned Windows
test processes were stopped by exact identity. Previous packages and inputs remain
intact; the optimized 0.24 package has not been replaced.

The combined paragraph canvas/recovery audit is now accepted on that same
candidate. Its [checkpoint](../artifacts/combined-paragraph-recovery-20261028/checkpoint-final.json)
binds highlighted mixed-style replacement, keyboard area enlargement, Preview
Cancel, exact Undo/Redo, copied encrypted-checkpoint restoration without the input
path, saved reopen and native re-edit. All four saved PDFs pass independent checks
for every paragraph glyph baseline, intended highlight paint, neighboring pixels,
complete bookmark semantics, links and shared-widget topology. Recovery/replay
rasters match at 1x/2x/4x. One final review exposed three false-acceptance gaps in
the audit; five corrupted workflows reproduced them, and the corrected audit
rejects all five while retaining the genuine passes. No product code changed.
This is single-line keyboard enlargement and durable-checkpoint recovery, not
layout-sensitive narrowing, power-loss durability or recovery of Undo history.

A separate [current producer refresh](../artifacts/current-producer-20261028/checkpoint.json)
completed all 36 body/table/callout text and paragraph workflows across six
unchanged Word, MuPDF and ReportLab originals, producing 72 saved PDFs. Of these,
69 pass every strict check; three retain the exact known unused ReportLab font
resource removal. All 36 paragraph outputs show zero first-baseline displacement;
a deliberately shifted PDF is rejected. The three main harnesses are byte-identical
to previously accepted versions. The supplemental baseline audit is coordinator
evidence outside the combined-recovery review scope. Neither refresh is a new
build, full unit-suite run, release or parity certification.

The [sustained editing and narrowed Word checkpoint](../artifacts/editing-resource-20261028/checkpoint-functional.json)
verifies a real Word paragraph changing from two lines to three at explicitly
tighter line spacing. The corrected Windows run checks the intended too-small-area
refusal, exact source text/raster preservation, retained draft, Apply, Undo/Redo,
save/reopen and editable dimensions. Independent readers verify all 171 unselected
non-space glyphs and the 43-object tagged graph remain unchanged. No product code
changed; this is not unchanged-leading or full accessibility certification.

Six resource runs observed 178 Preview/Cancel cycles with source restoration and
successful native close acknowledgements. The two latest 23-cycle Word runs execute
archived, hash-verified collector, wrapper, launch and dialog helpers; all samples
bind the runtime manifest. Both pass the original investigation budgets. Disconnecting
all owned browser automation versus leaving it connected produces similar final
idle private memory, about 318MiB and 317MiB, with most recovery in the GPU process.
This supports ordinary idle recovery but does not establish a sustained-memory bound.
The initial Word growth-threshold failure remains recorded. The four historical
resource runs lack transitive helper provenance and are not retroactively repaired.

One final review found two evidence gaps. Actual negative controls reproduce the
old refusal oracle accepting altered text/raster or an unrelated error, and the old
memory wrapper accepting an altered collector. Corrected controls reject these;
fresh Windows and independent saved-file checks pass. The opening-timeout failed
run remains preserved. Full resource acceptance, optimized-release performance,
minimum-memory hardware and physical printing remain open. No rebuild or new
portable release is claimed for this checkpoint.

The [accepted text-discovery cache checkpoint](../artifacts/existing-text-inspection-cache-20261029/checkpoint-final.json)
uses successful provider results independently, with32entries/2MiB estimated
retention and exact immutable-source/page/adapter/reader identity. Refusals retry;
native edit authorization is unchanged. Final review found a window where one
provider could mutate its result while the other was pending. Both completion
orders reproduced it; copying at each provider's fulfillment corrected it. The
single correction pass passed1,316frontend tests, production UI and native GUI/CLI
builds, then fresh Windows acceptance bound to build3.

Final Word3/Mixed3 runs each completed23Preview/Cancel cycles with exact source
text/raster restoration and acknowledged preview cleanup. Discovery calls fell
119to73for Word and119to27for mixed/highlighted text; all original timing and sampled
memory budgets passed. Narrow2 verified refusal preservation, changed-source hit
targets, Apply/Undo/Redo and save/reopen; independent readers verified171unselected
glyphs and43structure objects. This is a debug checkpoint, not a portable release
or a general latency/leak-free/printing claim. Refusal-bearing providers remain
uncached, and the native suite was not rerun for this four-file frontend delta.
The original native opening timeout and its unproven cause remain recorded.

The 0.25.0-dev.1 integration remains unaccepted. Its preserved optimized package
exposed sustained paragraph-workspace memory growth that the slower debug run did
not reproduce. The original resource budgets remain in force. Source raster reuse
now eliminates duplicate original-page renders; optimized Word and mixed editing
still exceed the process-tree growth limit despite passing exact Cancel restoration
and preview cleanup. Narrowed save/reopen and its independent PDF audit pass.
The [source raster checkpoint](../artifacts/paragraph-source-raster-reuse-20261029/checkpoint-1.json)
retains this failed resource evidence rather than treating fewer requests as a fix.

The next correction preserves one document viewport through paragraph editing,
Cancel, Apply and history. Its failing-then-passing DOM-identity regression and
34 focused tests are followed by 1,326 passing frontend tests and a passing
production build. The first test-only TypeScript failure is retained. The
[viewport continuation](../artifacts/paragraph-viewport-lifetime-20261029/continuation.json)
tracks the optimized candidate build and the still-unproved runtime memory result.
Neither correction replaces the accepted 0.24 package or establishes parity.

The optimized viewport candidate subsequently passed the functional Word/mixed
cycles and narrowed save/reopen audit but still failed resource-growth limits.
A passive WeakRef observation proved viewport/SVG identity while revealing image
replacement during loading. The follow-up keeps the image element mounted with
no URL during loading/errors, preserving the blank state. Its failing-then-passing
regression, 39 focused tests, all 1,327 frontend tests and production build pass.
The fresh optimized build subsequently completed with source checks passing.
The [runtime reconciliation](../artifacts/paragraph-viewport-lifetime-20261029/runtime-reconciliation-2.json)
records 23 Word and 23 mixed-format functional cycles, 47 stable viewport/SVG/image
identity observations, and a passing narrowed save/reopen audit covering 171
unselected glyphs and 43 tagged structure objects. The original process-tree
growth budget still fails. Native/dependency/renderer inputs remain unchanged,
as recorded in the second input-reuse proof; no fresh CLI build is claimed.

Architecture diagnosis now separates page bitmap paint from the other page
layers. Bitmap suppression alone still fails the growth budget; whole-page
suppression reduces it, but alters visual output and therefore cannot establish
acceptance. An unchanged Word repeat reproduces the failure. Targeted text-layer,
handle-layer and fully visible paced controls also fail the growth limit. The
[architecture reconciliation](../artifacts/paragraph-viewport-lifetime-20261029/architecture-reconciliation.json)
separates these complete results from one interrupted preview and one failed
test-script copy. The [current checkpoint](../artifacts/paragraph-viewport-lifetime-20261029/checkpoint-3.json)
binds the completed evidence and the subsequent synthetic rendering investigation.
No further product fix is inferred from stable element identity or hidden paint
alone. Original budgets, failed runs, the unaccepted 0.25 package and accepted
0.24 package remain intact; portable integration and final review are open.

The [synthetic reproduction checkpoint](../artifacts/page-raster-reproduction-20261029/checkpoint.json)
now records five completed 23-cycle runs: SVG, HTML image, reusable canvas,
SVG with a transient dialog, and SVG with opaque RGBA PNG encoding. The SVG/HTML
reductions do not reproduce the full application failure; canvas uses more
memory in this workload, and both alternatives differ in display resampling.
Dialog and RGBA controls retain exactly equal SVG screenshots without reproducing
the full failure. These findings do not justify replacing the renderer or PNG
encoding. Product source is unchanged.

The [actual-workflow diagnostic checkpoint](../artifacts/editing-phase-memory-20261029/checkpoint.json)
records nine completed runs, 184 paragraph Preview/Cancel cycles, 23 dialog-only
cycles and 652 identity-bound phase samples. Source text/raster restoration and
acknowledged candidate closure succeed. Dialog-only opening remains within the
growth budget; the full paragraph workflow does not. Removing both backdrop
blurs narrowly meets the instrumented limit but fails the original workload,
so no blur change is adopted. Layer inspection records 23 distinct transient
page-spanning overlap layers; this proves compositing churn, not retained
allocation ownership. Panel isolation, viewport promotion and page promotion
also fail the original growth limit. No product changes were made during these
controls. All owned applications and sampling helpers stopped; source, corpus
and captured helper hashes verify. The first passing instrumented blur control
also hit an outer-wrapper result-path error after inner verification/shutdown;
that failure and its corrected later wrappers are explicitly preserved.

The [long-workload audit](../artifacts/editing-long-run-20261029/audit.json)
records 203 completed Word Preview/Cancel cycles with distinct candidates,
acknowledged native closure and exact source text/raster restoration. The original
20-cycle growth calculation still fails. No sampled total exceeds the unchanged
1 GiB ceiling. GPU private commit periodically decreases, while later renderer
samples continue growing; these counters do not identify leaked allocations.

The Windows UI Automation controls are **invalid as replacement-edit resource
evidence**. Subsequent [Word calibration](../artifacts/editing-resource-calibration-20261029/word-1/calibration.json)
and [mixed calibration](../artifacts/editing-resource-calibration-20261029/mixed-1/calibration.json)
show that ValuePattern briefly changes displayed text, but the native preview
receives the original attributed text. The helper's immediate readback and enabled
Apply checks therefore accepted a different operation. This is a harness-oracle
defect, not a successful edit or product memory correction.

The prior [diagnostic checkpoint](../artifacts/editing-observer-isolation-20261029/checkpoint.json)
and its four UIA runs (252 cycles) remain preserved with an
[explicit correction](../artifacts/editing-observer-isolation-20261029/calibration-correction.json).
Their counters and observed memory release at helper exit remain real observations,
but their passing growth calculations cannot qualify the intended replacement
workload. The separate 203-cycle browser workflow does verify actual replacement,
pixel restoration and candidate closure; its original memory failure remains open.

The [corrected diagnostic checkpoint](../artifacts/editing-observer-lifetime-20261029/checkpoint.json)
now records 23 actual Word and 23 actual mixed/highlighted replacements using a
short-lived browser observer per cycle. Every cycle matches the original native
request exactly, changes the preview PNG, restores source text/PNG identity and
acknowledges candidate closure. The audit rejects both unchanged-text UIA
calibrations as negative controls. Word still fails tree growth at 246,054,912
bytes; mixed records 127,668,224 bytes, narrowly within the unchanged limit. All
other original timing/native/maximum-sample checks pass for these two runs.

A separate 23-cycle Word control shares byte-identical PNG URLs within a bounded
diagnostic pool. It reuses the preview 22 times and releases every pool reference,
but still fails growth at 293,871,616 bytes. No raster-sharing product change is
adopted. All 69 real replacement cycles have exact request/closure proofs; the
three owned applications and two calibration applications stopped. Source/helper
hashes and original PDFs verify unchanged. No fresh build or unit suite is claimed.

The [natural image-loading checkpoint](../artifacts/natural-preview-loading-20261029/checkpoint.json)
records 149 actual replacement cycles (23 Word, 23 mixed, 103 Word) without extra
preview fetches or bitmap decodes. Exact native requests, native-response/displayed
PNG identity, source restoration, and acknowledged candidate closure pass.
Word's original 20-cycle tree growth remains over the unchanged 134,217,728-byte
budget: 167,608,320 and 142,499,840 bytes. Mixed records 90,759,168 bytes. All other
original measured limits pass. The long Word run reaches 860,848,128 sampled
private bytes and retains 531,144,704 after closing the document and waiting 30s;
these samples do not prove a plateau, allocation ownership, or leak absence.
All owned roots stopped. No product change or memory-resolution claim follows.

An authored Word highlighted paragraph exposes two separate restrictions:
italic ink extends beyond its yellow rectangle,
and a separate space-only style fragment fails the clipping proof even after a
diagnostic rectangle is enlarged. Original source hashes and refused previews are
preserved in `artifacts/word-highlighted-reflow-20261029`.

The [space-fragment correction checkpoint](../artifacts/word-highlighted-reflow-20261029/checkpoint.json)
records the focused failing regression, corrected source/geometry proof, 635 passing
native checks (including two explicit original Word tests), fresh debug CLI, and
scoped review with no actionable findings. The correction admits only exact decoded
ASCII spaces with empty native extraction/glyphs and zero-area bounds at a finite,
admitted origin. Unverified, visible or clipped content retains the ordinary checks.
Save/reopen/re-edit passes. Independent readers and rendering verify the diagnostic
Word control's two-line highlight, all 280 unselected glyphs, 43 structure objects,
outside pixels, links and unchanged second page; saved/re-edit pixels are identical.
The first independent checker incorrectly used character origins as ink edges;
its preserved correction uses embedded font outlines.

The [Word character-cell highlight checkpoint](../artifacts/word-highlight-cell-20261029/checkpoint.json)
now records successful longer-text wrapping of the unchanged original Word PDF,
two save/reopen/re-edit cycles, and a center-alignment/spacing change with replay.
A separate whole-source advance proof admits bounded italic overhang; the legacy
enclosing-ink route and generic artwork/clip checks remain intact. Version 8 hints
carry the explicit geometry policy, and altered hints are checked against a
metadata-free control. Layout reserves both full ink and each style's paint box.
The affected native gates reconcile to 651 passing checks, with seven existing
opt-in checks ignored; preserved failed runs document test/setup corrections and
the reviewed legacy-tolerance routing defect. Independent MuPDF/pypdf checks on
five saved outputs preserve 280 unselected glyphs, 43 structure objects, links,
outside pixels and the second page. Saved/re-edit renderings match exactly.
The [fresh desktop checkpoint](../artifacts/word-highlight-desktop-20261029/checkpoint.json)
now verifies both native corrections through the actual Windows UI. The unchanged
original Word paragraph accepts longer highlighted text, keyboard resizing,
refusal/Cancel, exact settled-text/raster Undo/Redo, save/reopen and re-edit. At
900x600 the controls and complete paragraph area are visible using Locate paragraph;
center alignment and spacing persist through save/reopen and no-op re-edit.
Four saved PDFs pass independent text, per-character font/color/size, embedded-font,
highlight-cell, surrounding-glyph, tag-graph, link and outside-pixel checks. Re-edit
renderings match. Four deliberately altered-copy controls demonstrate audit
refusals for wrong source/output identity and lost character formatting.
The same stricter audit also passes the prior five CLI outputs; historical reports
remain intact. Review corrections and withdrawn intermediate harness claims are
recorded with the terminal desktop-8 evidence. All owned test roots are stopped.
This is a debug correctness candidate; user portable packages are unchanged.
Word resource acceptance and optimized portable integration remain open. Independent
requested centering geometry, physical printing and broader producer coverage are
not established. Native checks are scoped affected suites, not a new complete
project gate or Adobe/Foxit parity certification.

The [heap/controller diagnosis](../artifacts/preview-heap-counters-20261029/checkpoint.json)
separates another observer artifact from the remaining resource problem. Reconnecting
Playwright on an empty welcome screen retains global listeners without any PDF or
editing. Further resource work now uses one persistent controller with detached,
short-lived raw CDP network sessions. Both observed workloads still verify exact
replacement requests, natural PNG loads, restored source and closed native candidates.
The corrected controller's 23-cycle Word run still fails the original growth budget;
most of its remaining private-commit increase is in the GPU process. Heap/DOM counters
do not identify individual graphics allocations or prove a leak. Forty-six actual
edit cycles and 24 no-edit connections are preserved; all exact owned roots stopped.
The no-edit launcher's timestamp-finalization failure was recovered using the raw UTC
identity and remains a failed launcher exit. These are frozen optimized-control
diagnostics with current-identical frontend sources, not a new current-native build,
product correction, portable acceptance or reason to relax any budget. Earlier CSS,
cache-reuse and detached-image approaches must not be repeated without new evidence.

The [direct paragraph entry checkpoint](../artifacts/direct-paragraph-entry-20261029/checkpoint.json)
adds an explicit **Edit paragraphs** tool that opens the page workspace without the
single-text dialog. **Edit text** retains individual replacements. Both routes use
the same native preparation and fidelity checks, with toolbar focus restored after
Apply/Cancel. Review exposed a cross-page selection-wrapper regression; two failing
reproductions preceded the immutable-pages-generation correction.

The current optimized GUI/CLI candidate passes 1,335 frontend tests across 201 files,
the production build, and Windows highlighted Word editing, refusal/Cancel, keyboard
resize, settled Undo/Redo, save/reopen and 900x600 controls. Four saved PDFs pass the
strict independent audit, preserving 280 surrounding glyphs, 43 structure objects,
font programs, per-character styling, links and outside pixels. This milestone changes
only App.tsx product code; it does not claim a fresh complete native test suite.

The same-build persistent-controller comparison verifies 23 actual edit/Cancel cycles
per entry route, exact requests and PNGs, restored sources and all candidate closes.
Direct entry grows total private commit by 134,590,464 bytes, exceeding the unchanged
134,217,728-byte budget; the legacy route grows by 84,762,624 bytes and passes this run.
Both pass timing, native growth and sampled peak limits. These single ordered runs
establish neither a causal memory benefit nor leak absence; the direct tool is a
usability improvement, and sustained resource acceptance remains open. All three
owned test roots and both acceptance listeners are absent. Prior packages are intact;
this is a local optimized candidate, not a portable-release or parity certification.

The [preview URL lifetime checkpoint](../artifacts/preview-url-lifetime-20261029/checkpoint.json)
adds a 103-cycle actual direct-entry workload on the same optimized candidate and
persistent controller. Passive API logging proves every generated preview PNG URL
was revoked exactly once; independent network evidence proves all 103 native
candidates closed and exact source text/raster returned after each Cancel. The
sampled run passes the unchanged first-20 growth, responsiveness and peak budgets;
it does not erase the preceding direct-entry growth failure or establish a product
fix. Total sampled private commit peaks at 618,835,968 bytes and falls after close;
no forced collection, tracing or resource mutation was used. The exact owned root
and listener are absent. Initial helper-copy setup failed before launch and remains
recorded. Static cleanup plus this runtime evidence refutes missed preview-URL
revocation for the exercised cycles; browser/GPU allocation ownership, repeatability
and continuous peaks remain unproven. Do not repeat disposal/CSS/cache workarounds
without a new demonstrated mechanism. Next close the independent numerical alignment
and line-spacing audit gap for saved real-producer paragraphs.

The [independent Word paragraph geometry checkpoint](../artifacts/paragraph-geometry-audit-20261029/checkpoint.json)
closes the previously recorded numerical alignment/spacing gap for the authored
11.04 pt, two-line Word fixture. Independent MuPDF positions and embedded TrueType
outlines/advances verify 20 saved PDFs: four existing desktop outputs and sixteen
fresh CLI left/center/right/justify, 1.2/1.4-spacing save/re-edit outputs. Every one
of 840 visible glyph baselines matches the original anchor plus requested spacing.
Alignment excludes trailing spaces and highlight padding; justification fills the
first line with uniform word expansion and keeps the final line naturally spaced.
Eight CLI saved/re-edit raster pairs match exactly. Font programs, selected styles,
280 surrounding glyphs, links and second-page pixels are also checked; this does
not replace full highlight/tag/page-one outside-pixel auditing of new CLI outputs.

One scoped review found no defect invalidating the frozen results. Its hardening
gaps were corrected locally: exact unique case coverage, explicit source/workflow/
request bindings, and additional right/justification negative controls. All ten
geometry controls reject, including seven actual PDF-coordinate mutations; five
injected malformed manifests/requests fail their intended binding checks. Original
reports and frozen evidence remain preserved. No product or binary changes, new
unit suite, general mixed-size/transform layout claim, resource-gate closure or
portable release is implied. The editing guide now documents direct paragraph entry.

Remaining near-term work:

1. Broaden layout-sensitive paragraph cases beyond the now-verified mixed/highlighted
   Word narrowing milestone. Preserve the first baseline, source ownership, clipping
   and undo/redo together. Arbitrary mixed sizes, complex transforms and producer
   typography remain outside that bounded case.
2. Recheck integrated desktop editing, keyboard access, dirty tabs and recovery
   across combined workflows. Preserve exact source ownership and undo/redo.
3. Continue sustained resource diagnosis and verify the accepted discovery reuse
   in the optimized package. Retain optimized-release,
   actual low-memory hardware and physical printing as separate gates.
4. Extend CLI/MCP through the shared engine for established desktop workflows,
   with immutable selections and the same output-preservation checks.

Secure redaction, certificate signatures, broad script/font support, physical
printing and low-memory hardware acceptance remain substantial separate gaps.
This development checkpoint does not establish Adobe/Foxit parity. Historical
entries below retain their original evidence and limitations; their old "next"
items are superseded by this current status and subsequent dated checkpoints.

The measured 0.156pt fixed-top baseline shift is corrected for anchored paragraph
requests in the source milestone above. Legacy absent-anchor requests intentionally
keep their previous behavior. Printing, low-memory hardware and broad script/font
compatibility remain outside this milestone's acceptance evidence.

### Verified source milestone: bordered callout editing, 2026-10-28

Existing text and modern styled paragraphs can grow inside proved hollow
rectangular borders while preserving border ink and surrounding content. Dashed,
hairline and transformed stroke cases use conservative occupied regions;
unproved shapes retain their previous collision safeguards. Unchanged opaque
marked context, including Word headers, is compared without granting new editing
authority to that context.

The one final review found reordered extracted text in the legacy uniform
paragraph route. Its previous whole-object refusal was restored and a failing
then passing regression verifies this boundary. The modern styled editor also
handles uniform formatting and retains the new capability. General legacy
uniform source-order publication remains a separate gap.

The [accepted source checkpoint](../artifacts/callout-editing-20261028/checkpoint-final.json)
binds 1,622 full native passes, zero failures and 15 ignored tests across 127
targets; the added local-producer ignored test passed when explicitly enabled in
the corrected focused gate. All 1,296 frontend tests passed, and the current
TypeScript/Vite and native custom-protocol GUI/CLI builds passed. Sources, tests
and candidate hashes are verified. The cancelled first native run and prior
failed audit results remain preserved.

Across six unchanged producer originals, 34/36 workflows completed two saved
edits, including all twelve callout workflows and the formerly refused tagged
Word body paragraph. Of 68 CLI outputs, 65 passed every independent check; three
first text saves retain the exact known removal of an unused ReportLab Helvetica
resource. Their strict checks remain failed. The two Word table paragraph
auto-fit refusals are the next task.

The owned Windows workflow passed Cancel, keyboard selection, Preview/Apply,
exact Undo/Redo, save/reopen and second edits for both text and paragraphs.
All four saved PDFs passed independent full-text/order, font, link, surrounding
glyph and raster checks. Each retained its nonempty 43-object tagged structure
and alias topology. The owned test process was stopped by exact identity.

Candidate: `artifacts/callout-editing-20261028/build-1/candidate/Folio.exe`.
This is a local debug source milestone; the accepted 0.24 optimized package is
unchanged. Six authored two-page originals and one desktop source do not establish
arbitrary-producer, performance, hardware, printing or Adobe/Foxit parity.

### Verified source milestone: standard-font Latin compatibility, 2026-10-28

The first full native run finished with 1,571 passes, 14 failures and 14 ignored.
Its failures exposed lost proof for whitespace-only fragments, Courier accumulation
precision, and a raw-snapshot test setup. After correction, all 14 failures pass
within a 648-pass/5-ignored regression. Two original Word controls also pass.
The 45 remaining affected consumer targets subsequently passed 398 tests, with
zero failures and three ignored; both input fingerprint checks passed. The failed
full run remains preserved and is not relabeled as a full-suite pass.

Final debug candidate3 passes 24 original-font producer saves across CLI and both
MCP transports, 12 single/paragraph desktop saves, four grouped desktop saves,
three explicit substitutions and two mixed-encoding paragraph saves. Together
with 115 native outputs, independent readers audit 160 saved PDFs. Checks cover
complete text, source resources, exact imported
font bytes where requested, neighboring glyphs and RGB pixels, unchanged second
pages, and corruption negative controls. Desktop checks include Cancel, exact
Undo/Redo, reopen, re-edit and search. All six producer originals and the accepted
0.23 package remain unchanged; owned desktop processes were stopped by identity.

The one final scoped review found a P2 grouping integration gap: two old checks
still reject proved non-ASCII nominal-font members. Both WinAnsi and MacRoman
failures were reproduced in candidate2's Windows UI. After the source freeze ended,
two native regressions also failed at the expected check. The correction uses the
checked encoder for source operands and recognizes the bound nominal proof for
aggregate Latin admission. Its final regression passed 588 tests, with zero
failures and four ignored, including both new groups, the library, existing groups
and occurrence-group checks. These gates overlap; their counts are not summed.
The coordinator closed the P2 with native/Windows red-green evidence and independent
saved-file audits. The original review is preserved; no second review is implied.

Group regeneration may rename a font resource alias; the corrected independent
audit follows every actual Tf reference and compares the complete font dictionary.
One final desktop rerun hit a five-second opening timeout; the retained failure
was followed by a bounded 30-second readiness run with opens of 1.3–2.3 seconds.
No product change or pixel assertion relaxation was needed for either harness fix.

The [completed checkpoint](../artifacts/standard-font-latin-20261028/checkpoint-final.json)
binds candidate3, current source fingerprint, 44 reports and 160 saved outputs.
Executable: `artifacts/standard-font-latin-20261028/candidate-final-3/Folio.exe`.
This is a debug source milestone, not an updated portable package, a full corrected
default-suite rerun, physical hardware certification, or Adobe/Foxit parity.
The embedded-font milestone below is also complete. See the persistent
[continuation](../artifacts/standard-font-latin-20261028/continuation.json),
[review](../artifacts/standard-font-latin-20261028/review-final/review.md) and
[coordinator closure](../artifacts/standard-font-latin-20261028/review-final/coordinator-response.md).

### Verified source milestone: embedded-font repertoire, 2026-10-28

The untouched MuPDF embedded-font producer now supports its three text runs,
including original-font paragraph growth and saved re-editing. Partial ToUnicode
maps retain structural, overlap and budget validation; only proved mappings grant
text authority. Omitted CIDToGIDMap uses the specified Identity default for editing.
Complete form proof remains strict, and partial maps require exact source operands.

The stricter parser exposed Folio's historical all-BMP Unicode range. New font
resources now split ranges at byte boundaries and exclude surrogate code units.
Exact historical Folio resources retain editing through complete resource
verification and source-operator preservation. Old annotations retain exact
appearance/resource checks when recovering their known historical font mapping.

Candidate3 passed original-font text/paragraph workflows through CLI and both MCP
protocols, three explicit-font controls, and the owned Windows workflow covering
Preview/Cancel/Apply, exact Undo/Redo, save/reopen/re-edit and search. Independent
readers verified saved text, font bytes, unselected glyphs/pixels and untouched
pages. Corrupted font program, CMap and descriptor controls were rejected.
All six producer originals remain unchanged. Word's 5/10 inventory consists of
five supported nonempty runs and five refused empty objects; inspection alone
does not certify editing compatibility.

An additional unchanged ReportLab embedded-font input passed two current-candidate
paragraph saves and independent text/font/pixel audits. Its single-run saves
failed the stricter complete-original-resource audit: PDFium regeneration removes
an unused Helvetica resource selected only in an empty text block. The accepted
0.23 executable does the same; both saved cycles have identical complete text,
glyphs, font resources and all-page pixels in the predecessor comparison. This is
a retained resource-preservation limitation, not a newly demonstrated rendering
regression. The failed original-resource audit is not relabeled as passing; see
`artifacts/embedded-cmap-repertoire-20261028/reportlab-predecessor-comparison-1.json`.

The coordinator also checked the original private quiz on candidate3: two
successive word insertions and saved re-editing pass through the CLI, with two
independent readers, exact original font resources/programs/CMaps, original
font size/color and unchanged pixels outside the padded paragraph union. The
source file is unchanged. The subsequent owned Windows quiz workflow also passed
Cancel, Fit/Preview/Apply, exact Undo/Redo, both saves, reopening and search, with
independent audits of both desktop outputs and no page errors. The test instance
was stopped by exact identity. Sanitized `private-quiz-summary.json` and
`private-quiz-desktop-summary.json` record evidence without sharing the private
files. These checks do not establish full PDF graph preservation.

The final scoped review found a P2 false ambiguity between equivalent historical
and current font resources. The correction compares verified mappings and retains
the stricter source requirements from every equivalent resource. Different
encodings still refuse. The corrected focused gate passed 594 tests, with four
ignored and zero failures. Both resource orders and both width policies pass
saved re-editing; candidate3 also passes eight CLI saves on the exact reproduced
inputs. Independent readers check exact lines, font resources and surrounding
glyphs/pixels. The original review and coordinator response remain separate.

The full default native gate completed with **1,613 passes, 14 ignored and zero
failures**. Both explicit original Word controls then passed. All ten captured
Word PDFs passed independent complete-text, font-program, outside-edit pixel,
second-page and catalog/page/structure checks; each tagged output traversed ten
preserved structure objects. Both gates and the candidate retain the same product
and test fingerprints. These totals are separate from the overlapping focused
gate and are not summed with it.

The [completed checkpoint](../artifacts/embedded-cmap-repertoire-20261028/checkpoint-final.json)
binds candidate3, 64 evidence reports, 146 public PDF references (including source
inputs, not 146 edited outputs), and sanitized evidence for four private quiz
saves. Both earlier full-native attempts were interrupted during compilation
before corrective edits; neither is relabeled as passing. Prior failures and
ignored reasons remain recorded. The accepted portable0.23 package is unchanged.
The [continuation](../artifacts/embedded-cmap-repertoire-20261028/continuation.json)
and [execution ledger](../.superpowers/sdd/2026-10-28-embedded-cmap-repertoire/progress.md)
record exact state. No release, general compatibility or Adobe/Foxit parity claim.

## Direction confirmed after PDFCraft comparison, 2026-10-26

The user tried PDFCraft and reported that existing-PDF text editing did not work in
that workflow, while Folio's did. Continue Folio as the product. This is a concrete
user report, not proof that PDFCraft cannot edit any existing PDF. Keep faithful
existing-text and paragraph editing central; selectively learn from PDFCraft's
font handling, regression cases and automation rather than change foundations.

The user particularly values CLI/MCP automation. The first CLI milestone is now
implemented and verified: `folio-cli info`, `text`, and `render` use the shared
native engine and the same desktop text/image exporters. See docs/automation.md.
The local stdio MCP implementation now exposes inspection/text export/page rendering
through the same CLI executable. Explicit launch inputs become immutable snapshots;
tools address IDs and use generated paths under the configured export parent.
Each operation runs a short-lived native CLI worker. Saved-file automation does
not attach to unsaved desktop tabs or provide a persistent editing session.
Existing-text inspection, validated replacement preview and exact new-copy saving
are now implemented. Native preservation proofs remain mandatory.

### Integrated paragraph editing audit, 2026-10-27

The unchanged 0.22.0-dev.1 desktop passed 40 corrected cycles across 1280x900
and 900x600 CSS viewports: Preview/Cancel and Apply/Undo/Redo/Undo, followed by
clean-state Quiz/Welcome tab switches. Cancel/Undo restored the sampled Quiz text
and image payload exactly. Apply produced a valid different image digest; Redo
reproduced that same digest. Each operation records document/page identity.
Tab traversal reached Fit, Cancel, Preview and Apply within the viewport; the
narrow Locate screenshot shows the paragraph, editor and action footer together.

The sole review found a test-oracle defect: a missing image href could satisfy
the old changed-image check. Four failing controls reproduced the problem; all
four pass after capturing the same valid digest that satisfies the poll. Both
corrected runtime batches also reject an actual missing-href control. Runs 1/2
remain preserved with qualified changed-raster evidence; acceptance uses runs 3/4.
This correction changed the audit, not product code.

Both corrected batches released all 67 tracked image URLs after closing tabs.
Sampled process-tree private memory maxima were approximately 1,122/1,018 MiB;
later idle readings were 447/517 MiB. These are sparse sequential observations,
not proof of leak absence or low-memory hardware performance. The batches share
one owned process, use no forced GC, and ran alongside native compilation.
Original/copied inputs and all 1,378 package files remain unchanged; the owned
test root was stopped after verifying its identity.

[Audit checkpoint](../artifacts/editing-session-audit-20261027/checkpoint.json)
binds the evidence and full limits. The [review disposition](../artifacts/editing-session-audit-review-20261027/response.md)
records the correction and preserves the frozen review. Coverage still excludes
dirty/active-preview tab switches, complete keyboard-only entry, broad producer
and all-page fidelity, physical printing and commercial parity. The first full
ordinary native run stopped at a shared-field positioning fixture that assumed
every widget had a Parent. Full-source Save preserves an authored merged
field/widget. The fixture now constructs its shared parent explicitly; the
isolated failure and all eight corrected positioning tests are retained in the
[diagnosis](../artifacts/native-regression-20261027/corrections/diagnosis.json).
Product code and the accepted package fingerprint remain unchanged. A full rerun
with failure continuation and test/fixture hashes is pending under
artifacts/native-regression-20261027-rerun-1; it is not an additional passing gate.
The unsaved-tab audit subsequently ran against the unchanged package while that
gate continued: both viewports and 46 ownership observations passed, and two
saved PDFs passed independent reader/style/outside-area pixel checks. Its sole
review found a minor durable-text evidence gap. Corrected run-5 passes 58 observations,
including complete saved text/hash verification, exact intended A/B paragraphs and
A Undo/Redo after cancelled Close while B stays unchanged. Independent saved-A checks,
package preservation and owned shutdown pass again. The full native retry has at
least nine unresolved failures across links, OCR/form filling and page replacement;
this is not an accepted full regression gate. See the
[current checkpoint](../artifacts/dirty-tab-audit-20261027/checkpoint-native-unresolved.json).
The isolated packaged form probe now reproduces three valid inherited-resource
refusals using visually identical local-resource controls. The next product correction
will preserve the widget's original page resource bindings during answer transplantation;
see [implementation plan](superpowers/plans/2026-10-27-form-appearance-context.md).
Independent synthetic CLI link checks also pass four consecutive-edit saves with
correct destinations in MuPDF/pypdf and outside-edit pixel preservation. These bounded
checks do not close the outstanding full-native failures.
The overarching goal stays active.

### Inherited form appearance correction, 2026-10-27

The corrected local checkpoint is complete:
[checkpoint and exact evidence](../artifacts/form-appearance-context-20261027/checkpoint-corrected.json).
The sole review found a shared-widget refusal when unrelated page resources differ.
That finding was independently reproduced and corrected with a bounded local
dependency proof. Unmarked replacement still retains original font/graphics state;
the proof includes those instructions. Consumed inherited conflicts and implicit
color contexts remain guarded. No failing assertion or fixture was weakened.

Final acceptance: **640 native passes, zero failures, four ignored** in one run
(531 library and 109 tests across nine affected integration suites), fresh debug
desktop/CLI builds, 33 independently checked CLI saves and six desktop saves.
The desktop includes shared two-page fields, native dialogs, Undo/Redo and repeated
save/reopen/refill. Both shared placements keep the same widget identity, values,
fonts and artwork. The accepted portable0.22 binaries/archive remain unchanged.
[Review disposition](../artifacts/form-appearance-context-review-20261027/response.md)
records the correction, failed evidence and limits; there was no second reviewer.

The corrected full ordinary native regression completed with **1,504 passes,
zero failures and 14 ignored opt-in tests** across 121 target summaries. Product
and test fingerprints both matched. Its [terminal summary](../artifacts/native-regression-20261027-rerun-2/summary.json)
binds this result to source fingerprint `b5ae473e74f74a6f8eb6863350b0eda835269876a79ca2c100f475302915939d`.
This closes the earlier ordinary-native failures on that baseline; ignored corpus
tests, desktop acceptance and commercial parity remain distinct scopes.

The completed local milestone is [nested text and paragraph CLI/MCP automation](superpowers/plans/2026-10-27-nested-text-automation.md).
Dedicated discovery, source-bound nested selectors and native single-run preview
dispatch are applied after three new Rust regressions failed on the missing command.
The affected library/CLI/MCP gate passed 593 tests (four ignored), with unchanged
source/test fingerprints. Four fresh CLI/MCP acceptance checks passed, including
consecutive edits, exact candidate saving and independent reader/raster checks.
Existing-native precursor checks independently verified ten saved
PDFs, including added text, close/distant inner paragraph membership, promotion to
page text and subsequent editing. [Precursor evidence](../artifacts/nested-text-automation-20261027/native-preconditions.json)
is not acceptance of the new routes. The design discloses native outer occurrence
scope while binding edits to complete inspected paragraph membership. Nested
paragraph automation also passed its 598-test affected gate (four ignored), both
MCP protocols, and six independent CLI saves with promotion-aware re-editing.
The final affected gate completed with **627 passes, zero failures and four
ignored tests** across eleven targets. Fresh desktop/CLI binaries passed text and
paragraph workflows, 76 corpus CLI calls, two modern MCP chains, eighteen saved
corpus checks, and two native desktop edit/Undo/Redo/save/reopen workflows. The
sole final review found no demonstrated defect. See the
[checkpoint](../artifacts/nested-text-automation-20261027/checkpoint.json) and
[review disposition](../artifacts/nested-text-automation-20261027/review/response.md).

This is a local debug candidate; accepted portable0.22 is unchanged. Twelve
affine corpus outputs have MuPDF edit/raster proof but lack a pypdf edit witness;
pypdf omits that text in both source and output. Generated TJ-space discovery and
some inherited-resource paragraph projections still refuse natively. No proof was
relaxed. At that checkpoint, explicit nested no-op Save/Apply identity and live
version-4/5 interruption remained acceptance gaps, alongside broader producers,
printing and performance. The following milestone closes the tested no-op gap.

### Form paragraph preservation and unchanged-save identity, 2026-10-28

The [preservation plan](superpowers/plans/2026-10-28-form-paragraph-preservation.md)
is complete as a local milestone. Locked PDFium v7 normalizes eligible horizontal
Form comparisons into one coordinate system, retaining complete glyph and pixel
proofs. The final review found relative-scale underflow; its failing reproduction
now passes with strictly positive relative-scale guards. All eight dependency
probes pass, including 52 separator cases. Unsupported transforms remain guarded.

Unchanged CLI/MCP text and paragraph edits still run native validation, then save
the exact original bytes, preserving encryption and stable selectors. Private,
bounded snapshots bind that identity to the inspected input. Explicit layout or
style changes continue through normal publication. Fifteen fresh CLI/MCP checks
cover page/nested text and paragraphs, protected sources, equivalent runs and
consecutive edits. This closes the prior tested no-op identity gap; live version-4/5
interruption remains separate.

The full pre-review v6 native baseline passed 1,525 tests (14 ignored). After the
review correction, the library and nineteen affected integration targets passed
746 tests (six ignored). These are distinct scopes. Fresh desktop/CLI builds
passed three desktop edit/Preview/Apply/Undo/Redo/save/reopen workflows. Independent
checks retain exact unselected glyphs/pixels and other-page content. Six local
original-quiz saves also pass: three exact unchanged copies and three added-word
edits, including highlighted instructions. Originals and the accepted portable
package remain unchanged. Frontend inputs are unchanged; prior build evidence is
reused rather than claimed as a new frontend test run.

The [checkpoint](../artifacts/form-paragraph-preservation-20261028/checkpoint-final.json)
records exact inputs and evidence. The local executable is
`artifacts/form-paragraph-preservation-20261028/candidate-final-2/Folio.exe`.
This is a debug checkpoint, not a release or commercial-parity claim. MuPDF
remains the independent saved-edit witness; pypdf's inherited-source omission,
Unix forced-exit cleanup, printing, performance and broader producer coverage
remain explicit limits.

The next gap identified at that checkpoint was explicit font substitution when an embedded subset lacks newly typed
characters. An original synthetic Word case rejects adding `this` because its
subset lacks `h`; its single-run context cannot currently substitute. The existing
desktop styled-paragraph route now passes a diagnostic explicit-Arial edit and
save on that file, with independent unselected-content and second-page checks.
That route is now exposed through explicit, bounded CLI/MCP font inputs in the
following milestone; single-run context substitution remains separate.
[Original diagnostic evidence](../artifacts/automation-font-gap-20261028/recon.md).

### Explicit paragraph fonts in CLI/MCP, 2026-10-28

The [font automation plan](superpowers/plans/2026-10-28-automation-paragraph-fonts.md)
is complete as a local milestone. `folio-cli fonts --font PATH` returns a compact
content-derived catalog without loading PDFium. Paragraph previews accept explicit
source-style `fontOverrides` and repeated `--font` inputs. MCP captures authorized
fonts at launch and exposes `folio_list_fonts`; workers receive private copies of
only selected fonts. File mutation/deletion cannot change session font identity.
Limits are 16 paths, 16 MiB per font, and 64 MiB aggregate including duplicates.
There is no installed-font scan or silent fallback. Saved PDFs embed the selected
program and can be edited again without external font inputs. Permission, glyph,
layout, context and collision checks remain mandatory. Explicit font changes cannot
take the unchanged-byte shortcut.

The corrected affected gate passed **645 tests, zero failures, six ignored** across
the library and ten integration targets. Earlier compiler/dispatcher failures and
the corrected internal-font-name test oracle remain retained. Fresh debug CLI/GUI
binaries passed 12 independent saved-output checks on tagged and untagged original
synthetic Word PDFs through CLI and modern/legacy MCP. Checks cover complete expected
words, exact unselected glyphs/pixels, second pages and wrong-region controls. Six
tagged saves also preserve ten traversed structure objects each. Fifteen unchanged
CLI/MCP cases retain exact bytes, including protected ciphertext and equivalent runs.

The single final review found no concrete defects. Its tagged-tree evidence caveat
is addressed by the additional nonempty tagged-source runs; the original untagged
report is not reclassified. Other coverage limits and all declined judgments remain
in the [disposition](../artifacts/automation-paragraph-fonts-20261028/review/response.md).
No fresh frontend/desktop interaction run or full-project native rerun is claimed;
frontend inputs are unchanged and existing assets are hashed. Printing, performance,
broader producers/font formats and Unix forced-exit cleanup remain separate.

The [local checkpoint](../artifacts/automation-paragraph-fonts-20261028/checkpoint-final.json)
binds the build, native tests, reviewed sources and output evidence. Its executable is
`artifacts/automation-paragraph-fonts-20261028/candidate-final-1/Folio.exe`; the CLI is
beside it. Original PDFs and accepted portable0.22 binaries/archive are unchanged.
This is not a packaged release or Adobe/Foxit parity claim. Next: faithful single-run
font substitution in preserved Word clipping/tag contexts, retaining positioned
text and unselected neighbors; that work is recorded in the following milestone.
The overall goal remains active.

### Source-preserving single-run font changes, 2026-10-28

The [single-run plan](superpowers/plans/2026-10-28-single-run-font-context.md) now
supports explicit font changes while retaining source text positioning, clipping,
marked-content ownership and neighboring text. The desktop route and CLI/MCP
single-run previews share native validation. Automation accepts an explicit `fontId`
from the bounded authorized catalog; saved PDFs retain embedded fonts for later edits.
An explicit font choice cannot take the unchanged-text byte shortcut.

The earlier native gate passed 710 tests with six ignored, followed by eight expanded
native controls. The final library and eight automation targets passed 636 tests with
four ignored. Fresh debug GUI/CLI binaries passed 24 independently audited Word saves
across CLI and both MCP protocols, including nonempty tagged trees. Native desktop
Preview/Cancel/Apply, Undo/Redo, Save/reopen/re-edit and search passed, with four saved
outputs independently audited. Twelve no-op checks preserved exact ordinary or
protected bytes. These are affected checks, not a final full-project test run; frontend
assets were unchanged and verified rather than rebuilt and retested.

The final [review](../artifacts/single-run-font-context-20261028/review/review.md)
found no demonstrated defects. Its [coverage limits](../artifacts/single-run-font-context-20261028/review/response.md)
remain open, including dependent source-font growth after save, combined word-spacing
advance oracles, repeated dependent corrections and corruption inside raster masks.
Next priority: reproduce and improve saved dependent-text editing without shifting
following text, starting with independent advance and cursor-preservation controls.

The verified local candidate is
`artifacts/single-run-font-context-20261028/candidate-final-1/Folio.exe`, with its CLI
beside it. The [checkpoint](../artifacts/single-run-font-context-20261028/checkpoint-final.json)
binds source, tests, binaries, saved evidence and review disposition. Original PDFs
and the accepted portable package remain unchanged. This is a local milestone;
release readiness and Adobe/Foxit parity remain unproven and the goal stays active.

### Saved original-font text re-editing, 2026-10-28

The [saved-text plan](superpowers/plans/2026-10-28-dependent-text-reedit.md) is
complete as a local milestone. Supported text can grow or shrink after saving
and reopening while retaining its embedded font, original spacing and the
position of following text. Repeated edits adjust the existing cursor correction
instead of accumulating instructions. No external font import is required when
the saved font already covers the replacement. Fit, glyph, clipping, permissions
and surrounding-content checks remain mandatory.

The pre-correction full native baseline passed 1,566 tests with 14 ignored. The
final corrected library and ten affected targets passed 671 tests with six ignored;
two original Word-file tests then passed explicitly. These are separate scopes.
Fresh debug GUI/CLI builds passed desktop Cancel/Apply/Undo/Redo/save/reopen/search
and six consecutive edits each through CLI and both MCP protocols. Independent
reader/pixel/structure audits verified 12 native and 22 workflow outputs; 12
unchanged-file checks retained exact ordinary or protected bytes. The original
unused-spacing CLI regression also passed against the final executable and matched
the prior accepted output's glyphs and pixels.

The sole [final review](../artifacts/dependent-text-reedit-20261028/review/review.md)
approved the scope with no actionable defects. Its
[coverage limits](../artifacts/dependent-text-reedit-20261028/review/disposition.json)
remain open, including stronger original-plan binding negatives, selected embedded
glyph reference metrics, broader producers and the existing large double-quote
spacing context limit. The [checkpoint](../artifacts/dependent-text-reedit-20261028/checkpoint-final.json)
binds final inputs, binaries and saved evidence. Frontend assets were unchanged;
no fresh frontend suite or final full-project native rerun is claimed.

Local candidate: `artifacts/dependent-text-reedit-20261028/candidate-final-1/Folio.exe`,
with its CLI beside it. Original PDFs and portable0.22.0-dev.1 remain unchanged.
Next: consolidate these verified editing and automation improvements into a fresh
portable development package. Printing, broad performance, general compatibility
and Adobe/Foxit parity remain unproven; the overall goal stays active.

The completed form correction is a local debug checkpoint, not a
release, general compatibility certification or commercial-parity claim. The
overall goal remains active. The following paragraphs retain the earlier evidence.

The ordinary native retry finished with 1,480 passes, nine failures and 14 ignored
tests. Product and test-input fingerprint checks both passed. Its immutable
[terminal summary](../artifacts/native-regression-20261027-rerun-1/terminal-summary.json)
records the complete failure list. The nine failures split into link test assumptions,
an inconsistent positive OCR fixture, and a reproduced inherited-resource filling bug.

Two new public regressions first failed with unbound retained appearance resources.
The correction binds missing resource categories from each original widget placement,
preserves local category precedence and implicit color contexts, and charges direct
copies against the existing aggregate budget. Distinct linked widgets keep their own
contexts. A subsequent RED/GREEN alias regression prevents irrelevant inherited
fonts/images from rejecting proved plain retained paint. Resource-consuming aliases
with conflicting bindings remain conservative refusals.

The initial affected gate passed 51 tests: 17 faithful fills, 11 links, nine OCR and
14 page replacements, covering all nine baseline failures. Link tests now resolve
named destinations, require byte-identical unchanged Save and retain malformed-action
refusals on actual composition. The OCR fixture now paints its declared answer and
checks its appearance through OCR plus linked filled values after save/reopen.
No product ambiguity guard was relaxed to satisfy it.

Nested/default-color/repeated-save coverage passes. The broader gate exposed an
empty embedded-font field styling regression: localizing unused page resources
forced a wrapper that blocked later style inspection. Proved empty programs now
avoid those unused categories while the actual transplant retains answer ownership.
Three context unit fixtures were then corrected to contain real font consumers.
The reconciled result is 528 unit passes/4 ignored plus 106 integration passes;
only that cfg(test) fixture changed between the two contributing runs. The full
ordinary integration suite has not been rerun after these product changes.

TypeScript/Vite and fresh debug custom-protocol desktop/CLI builds passed. CLI
acceptance covers ten cases and 27 saved outputs; desktop acceptance covers two
window widths and four saves through Undo/Redo, reopen and refill. MuPDF/pypdf
agree on answers; actual text-show font bindings, outside-widget pixels and separate
artwork crops are checked. Missing-artwork and wrong-painted-font controls reject.
Native tests cover linked/nested/default-color and repeated-save cases. The owned
desktop process was stopped after exact identity verification.

The [initial runtime checkpoint](../artifacts/form-appearance-context-20261027/checkpoint-review-pending.json)
records candidate1 and the then-pending review. Its richer reused-appearance concern
became the review's P2 finding; the corrected checkpoint above supersedes that
pending status while preserving the original evidence.
Accepted portable executables/archive remain byte-identical. No release, performance,
physical printing, broad producer or commercial-parity approval is claimed.

### Combined desktop and automation checkpoint, 2026-10-27

The local **0.22.0-dev.1** portable package now contains both Folio.exe and
folio-cli.exe, sharing the same patched renderer. The archive, source manifest,
both executable hashes, OCR provenance and all 1,378 packaged files were verified
before and after extraction outside the checkout. All 1,174 recorded older-package
files remain unchanged; a repeated build refuses to overwrite the new package.

Verification: 21 packaging tests, 1,296 frontend tests, and a matching native gate
of 618 passed/four ignored. Both release builds and the final source-fingerprint
check passed. The sole review's ZIP-directory and report-location findings have
failing reproductions and passing corrections. An initial build failed on Tauri's
CRLF-to-LF manifest rewrite; an early preflight and LF checkout policy address it
without relaxing the fingerprint guard. All failed evidence is retained.

Extracted CLI/MCP acceptance checked 53 saved PDFs across text, paragraph and form
workflows, using official SDK legacy/modern sessions and independent PDF readers.
The user's quiz also passed two consecutive CLI paragraph edits and a desktop
insertion of "this", including Preview/Apply, Undo/Redo, Save/reopen and Find.
The desktop save equals the first CLI save byte-for-byte. Both readers confirmed
paragraph text and original font/size/color; pixels outside the paragraph's padded
area stayed identical. Original PDFs were unchanged. Only the separately owned
desktop test process was started and stopped.

Runnable: [Folio desktop](../artifacts/Folio-v0.22.0-dev.1/Folio.exe) and
[Folio CLI](../artifacts/Folio-v0.22.0-dev.1/folio-cli.exe).
[Checkpoint and exact evidence](../artifacts/combined-portable-20261027/checkpoint.json)
include archive/binary/source hashes and the review disposition. The packaged
documentation is a frozen build-time snapshot; this acceptance record is newer.

Limits: corpus-specific output checks, normalized extracted whitespace and padded
pixel regions; no exhaustive PDF graph proof, whole-app GUI, printing, accessibility,
low-memory performance or commercial-parity certification. The package is a local
development checkpoint, not a published release. Broader text compatibility,
integrated usability/resource testing, true redaction and digital signing remain
open. The integrated everyday-editing audit is recorded above; broader interaction
and resource coverage remains necessary before any commercial-parity claim.

### Existing form automation checkpoint, 2026-10-27

CLI `inspect-forms` / `preview-form` and MCP `folio_inspect_forms` /
`folio_preview_form` now inspect and fill common existing fields through the native
answer-preservation route. Stable field IDs bind selections to source bytes and
page. The same immutable preview can be saved, applied, reinspected and edited
again. Shared widgets and radio siblings update as one logical field. Native
fill permissions remain independent of content-edit permissions; no native form
preservation policy was relaxed.

The retained matching native gate reports 618 passed, four ignored, zero failures.
The portable CLI build passed. Corrected packaged-run-3 verifies 28 saved outputs
across seven consecutive edits on normal and rotated/UserUnit-2 generated forms,
through official SDK legacy/modern sessions outside the checkout. PyMuPDF/pypdf
checks cover answers, AP text and source style, requested list-row paint, exact
button-state pixels, shared-field ownership and retained settings/resources,
other answers, bookmark/note projections and exact pixels outside affected widgets
padded two points. Source hashes and EOF cleanup remain unchanged/correct.

The sole review found two oracle weaknesses, reproduced and corrected. Ten actual
corruptions now fail for the intended assertions, including wrong button paint,
broken Kids membership, changed MaxLen and changed font resources. Product/native
test source remained identical to the reviewed gate; final fingerprints match.
See the [checkpoint](../artifacts/form-automation-20261027/checkpoint.json) and
[review disposition](../artifacts/form-automation-review-20261027/response.md).
Runnable: `artifacts/form-automation-20261027/portable-cli-1/folio-cli.exe`.
SHA256 `5da888efaa1922e03724bffd055d25c735350d3fa4faaea60caee873dd5610bf`.

Limits remain: generated common-field corpus, normalized AP whitespace, partial
unrelated-graph projections, no new packaged protected-reader or GUI/printing gate,
no form authoring/formatting or MCP password entry. The input frame cap is now
512 KiB, keeping the 32-frame queue (16 MiB maximum queued payload, excluding
overhead); the form DTO remains capped at 256 KiB. This is not a process-memory cap.

Next: consolidate desktop and CLI into one fresh local development package with
the same renderer, accurate guide, checksums and extracted-package smoke checks.
The existing portable build copies the docs but omits the CLI executable; preserve
the older versioned package and all prior checkpoints. Broader compatibility,
accessibility/performance, true redaction and digital signing remain open work.
No commercial-parity or release claim; the overall goal remains active.

### Paragraph reflow automation checkpoint, 2026-10-27

CLI `preview-paragraph` and MCP `folio_preview_paragraph` now edit attributed
paragraphs with their original source styles, optional bounds/alignment/spacing and
explicit native fitting. Source-bound paragraph/seed IDs are revalidated. The same
full-source candidate can be previewed, applied, reinspected, edited again and saved
without modifying the original PDF. Existing v1 text-preview bundles remain valid;
strict v2 paragraph bundles reuse the same integrity/publication/lifetime checks.

Native gate: 579 passed, four ignored, zero failures. Matching-source portable build
passed. Final packaged-run-3 passed 14 checks across ten two-edit workflows, with
20 saved outputs independently checked using PyMuPDF/pypdf. Tests cover four public
Word inputs and a mixed highlighted PDF in official SDK legacy/modern sessions.
Checks bind visible character fonts/sizes/colors to each requested run, probe correct
highlight placement, require equal whitespace-normalized paragraph text, and retain
bookmarks/notes, source hashes and exact pixels outside the padded edit union and
on other pages. These are corpus results, not arbitrary-PDF fidelity guarantees.

The independent review found a test-oracle weakness, reproduced with corrupted
saved PDFs and corrected. Four final negative controls reject wrong/missing
highlighting, wrong font attribution and stale text. Product source did not change
after review; the accepted native gate/build still matches. Boundary/grapheme
coverage gaps and probe limitations remain explicit in the review disposition.

Runnable: `artifacts/paragraph-automation-20261027/portable-cli-1/folio-cli.exe`.
SHA256 `b346b2b3d8d791e42cfa0ade3c09932e67cc5466e9c2d0c111e146c32886fbfc`.
[Checkpoint](../artifacts/paragraph-automation-20261027/checkpoint.json) and
[review disposition](../artifacts/paragraph-automation-review-20261027/response.md).
Next: existing form-field inspection/filling through CLI/MCP, reusing native answer
preservation and the immutable preview/apply/save workflow. Nested-form paragraph
editing, font substitution and MCP passwords remain later automation work. No
host GUI/printing/release or commercial-parity claim; overall goal remains active.

### Paragraph inspection automation checkpoint, 2026-10-27

`inspect-paragraph` and `folio_inspect_paragraph` now expose the native paragraph
suggested around a stable text selection. They preserve attributed runs, original
styles, physical geometry and verified highlight cues. Paragraph/style identity is
bound to source bytes and page, stable across disposable workers and file renames.
Copy/edit permissions remain required; single-run replacement retains its own
eligibility check. This milestone deliberately supplies inspection first; paragraph
reflow preview/publication is the next step, using these source-bound selections.

Final native/automation gate:573 passed,4 ignored (517 library,10 CLI,25 MCP,
5 paragraph inspection,8 text inspection,8 text automation). One review finding
about final response size was reproduced then fixed: the256KiB cap now includes
CLI/MCP wrappers, duplicate representations, escaping, request IDs and newline.
No unresolved demonstrated finding or deferred minor remains.

Portable acceptance passed12 checks across four public Word PDFs, standalone CLI
and official SDK2.4.0 legacy/modern, outside checkout with packaged renderer lookup.
CLI/MCP paragraph data matched exactly; originals stayed byte-identical, no public
exports were created, and private files disappeared on normal EOF. No desktop
binary/UI changes, release or Adobe/Foxit parity claim.

Runnable: `artifacts/paragraph-inspection-20261027/portable-cli-1/folio-cli.exe`.
SHA256 `a4e90a621e2b12af1d6e59cabca165395235c94bea881f5a4abbdfecc0775409`.
[Checkpoint](../artifacts/paragraph-inspection-20261027/checkpoint.json) and
[review disposition](../artifacts/paragraph-inspection-review-20261027/response.md)
record hashes and remaining coverage gaps. The overall goal remains active.

### Consecutive MCP editing checkpoint, 2026-10-27

`folio_apply_preview` now returns a private immutable document ID for further
edits in the same session. It works before or after Save and copies the exact
validated candidate; it creates no public output. `folio_close_document` releases
unused session snapshots without touching originals, saved copies or previews.
IDs are never reused. All live documents share64/512MiB limits; capacity refusal
preserves the preview, and explicit Close permits retry. Apply and Save remain
separate so simple exports do not depend on free document slots.

Final gate:564 passed,4 ignored (514 library,10 CLI,24 MCP,8 automation,8 inspection).
New evidence covers selecting the second identical text run, stable IDs after early
closure, independence from modified public PDFs, count exhaustion/recovery, and
deterministic worker cancellation/preview pinning/cleanup. The review corroborated
a coordinator-found metadata defect: Close/Discard now accurately advertise removal
of session state. Its failing regression is green; no unresolved finding/minor.

Portable official SDK2.4.0 legacy/modern acceptance passed12 checks, including8
two-edit workflows on three public Word PDFs and a generated Word copy with a real
bookmark/note. Independent readers confirmed final text, exact surrounding and
other-page pixels, bookmark targets and note properties. All source hashes stayed
unchanged; normal shutdown removed private sources/previews while keeping exports.

Runnable: `artifacts/automation-chaining-20261027/portable-cli-1/folio-cli.exe`.
SHA256 `a74eda51ef6406e036463942d2038b9ed065909e8bc1c31bf2d7267829986d8f`.
[Checkpoint](../artifacts/automation-chaining-20261027/checkpoint.json) and
[review disposition](../artifacts/automation-chaining-review-20261027/response.md)
retain exact tests, hashes, decisions and limits. Desktop executable unchanged.

Next: expose the desktop's native paragraph inspection and reflow through automation,
so edits that need more than one fixed text run can use existing fidelity proofs.
Design stable paragraph/style identity across workers and use the existing uniform
and mixed-format models; do not replace styled text with flattened plain text.
Actual renderer-instruction cancellation, real512MiB boundary performance, hard
crash cleanup, third-party MCP host UI and commercial parity remain unclaimed.

### Validated text automation checkpoint, 2026-10-27

CLI `preview-text` resolves an inspected selection against current source bytes,
uses native complete-source replacement and produces before/after PNGs plus an
encrypted-as-required candidate. `save-text-preview` validates the entire bundle
and publishes its exact candidate bytes exclusively. Source PDFs are unchanged.
MCP adds `folio_preview_text`, `folio_save_preview` and `folio_discard_preview`;
server-owned IDs retain at most eight previews/512 MiB for 15 minutes. Document
listing recovers retained IDs. Existing output files are never overwritten.

Final native gate:591 passed,6 ignored (509 library,10 CLI,20 MCP,7 new automation,
23 native text,8 inspection,10 Word context,4 occurrence text). The independent
review's Windows test-oracle finding was reproduced and corrected; no additional
product defect was demonstrated. Fresh package passed nine CLI/official-SDK checks
against three public Word inputs outside the checkout, including insert/save/reopen,
legacy/modern transport, discard and normal shutdown cleanup. PyMuPDF/pypdf confirmed
saved text and unchanged surrounding/other-page pixels. A separate generated Word
copy with a nonempty bookmark and note also passed independent graph checks.

Runnable CLI/MCP: `artifacts/text-automation-20261027/portable-cli-1/folio-cli.exe`.
SHA256 `270fa289fa7a2720108ba5e6a9cfcc839cc6250b223eff5e9b6bc9f843d515d2`.
[Checkpoint](../artifacts/text-automation-20261027/checkpoint.json) and
[review disposition](../artifacts/text-automation-review-20261027/response.md)
retain exact evidence, failed tests and remaining limits. Desktop binary unchanged.

This automates one supported top-level text run. Paragraph reflow, nested forms,
font substitution and password entry through MCP remain unavailable. Saved copies
must be relaunched as inputs before another edit; automatic source registration
is the next usability gap. First close direct preview/save cancellation, active-save
expiry and duplicate-selection end-to-end coverage before adding session chaining.
Hard-crash cleanup and third-party host UI behavior remain unverified; no release
or Adobe/Foxit parity claim.

### Stable text inspection checkpoint, 2026-10-27

`folio-cli inspect-text PDF --page N` and MCP `folio_inspect_text` return exact
top-level text runs, native editability reasons, physical geometry and stable
opaque selections. IDs bind loaded source bytes, page and complete native run
data; process restarts and path renames do not change them. Both copy and edit
permissions are enforced. Results page at 100 runs, with a 16 KiB completed-run
limit and 2 MiB response limit. No source or persistent export is written.

Final library/CLI/MCP/inspection gate:541 passed,4 ignored. The preceding broader
gate passed605 with7 ignored, including65 native text/publication tests; only the
inspection serializer changed afterward. The independent review corroborated a
self-identified missing selectionId budget check. Its failing boundary regression
now passes, including JSON quote expansion. All9 packaged checks passed against
three public Word PDFs and official SDK2.4.0 modern/legacy clients from an external
cwd containing a bad renderer decoy. Inputs remained byte-identical.

Runnable CLI/MCP: `artifacts/text-inspection-20261027/portable-cli-1/folio-cli.exe`.
SHA256 `ff731ed7678b9743987e929285452c61b7f7fd856aa035fe7a49396fa47e92e5`.
[Checkpoint](../artifacts/text-inspection-20261027/checkpoint.json) records exact
sources, tests, limits and acceptance. This lists top-level text only; it does not
yet automate replacement preview or PDF saving. Next: consume these selections
through native immutable replacement proofs, then publish validated new copies.

PdfEngine already exposes open/render, source text runs, paragraph inspection and
preview, replacement, export and close. Preserve its single worker and native
candidate/publication checks. CLI text uses edited-page export, including OCR,
imported overlays and optional form answers, not the raw interoperability extractor.
The first CLI has a source guard and one-shot lifecycle; the MCP server isolates
each operation in one owned process, with cancellation/EOF cleanup and a deadline.
Future persistent editing sessions still need resource/ownership acceptance.
No alternative editing engine.

### MCP foundation checkpoint, 2026-10-26

`folio-cli mcp --input PDF --out-dir DIRECTORY` supports current discovery/per-request
metadata and legacy initialization. Tools are folio_list_documents, folio_info,
folio_export_text and folio_render_page. See docs/automation.md for client setup,
snapshot/output semantics and bounds. Password input and editing are not exposed.

Final artifacts/mcp-foundation-20261026/native-gate-4: 549 passed/4 ignored across
library, CLI, MCP, page image export and text export; native/fingerprint exit0.
Portable-cli-4 passed and packaged-run-4 passed 11 outside-checkout checks,
including all three advertised legacy versions, modern discovery, two inputs,
independent MuPDF text equality on a saved Word re-edit, direct-CLI pixel equality,
source hashes and earlier-export preservation. Official MCP client SDK2.4.0 also
passed legacy and pinned-modern connect/discovery/list/info/text and temporary-file
cleanup (sdk-run-3). Its disposable discovery probe exposed a retained snapshot;
Windows snapshots now use kernel delete-on-close handles, with direct abrupt-probe
regression coverage. SDK validation also caught required modern cache-policy fields,
now explicit. The four scoped review findings were reproduced and corrected:
stalled-output shutdown, modern/legacy init separation, handshake ping, and native
drive-relative renderer paths. See artifacts/mcp-foundation-review-20261026/response.md.
This is protocol/SDK acceptance, not third-party host UI or commercial parity.

Runnable checkpoint: artifacts/mcp-foundation-20261026/portable-cli-4/folio-cli.exe.
Next: expose validated existing-text inspection and preview/save automation.
Define source/page/run identity across worker restarts and immutable candidate
ownership before allowing changes. Preserve native glyph/placement/surrounding-text
checks, input snapshots, no-clobber output and copy/edit permissions. The desktop
editor's existing-text advantage remains central; automation must use those proofs.

Reuse candidates from PDFCraft v0.14.0: source-subset glyph lookup, explicit full
font registration, fallback grouping, paragraph grouping tests and shared command
metadata. Compare each against our own failing producer fixtures before adopting.
Its engine uses a different object model; do not assume crates are drop-in.
Retain attribution and per-component licenses for any actual code import. No
PDFCraft code was copied during the comparison. Relevant source references:
https://github.com/storytold/pdfcraft/blob/v0.14.0/crates/edit/src/text.rs
https://github.com/storytold/pdfcraft/blob/v0.14.0/crates/edit/src/text_regions.rs
https://github.com/storytold/pdfcraft/blob/v0.14.0/docs/architecture.md
https://github.com/storytold/pdfcraft/blob/v0.14.0/NOTICE

## Reference capabilities

Reference documentation inspected on 2026-10-22:

- [Adobe text editing](https://helpx.adobe.com/acrobat/using/edit-text-pdfs1.html):
  edit existing text with paragraph reflow inside independent text boxes.
- [Adobe text box adjustment](https://helpx.adobe.com/acrobat/desktop/edit-documents/edit-text-in-pdfs/adjust-text-boxes.html):
  move/resize/rotate boxes; resizing reflows at the same font size.
- [Foxit PDF Editor](https://www.foxit.com/PDF-editor/): editing, page organization,
  OCR, forms, signing and document protection form a broad workflow benchmark.

These are capability references, not measured performance comparisons or claims
that Folio matches either application. Cloud collaboration and commercial account
services are not prerequisites for this local application's everyday usefulness.

## Baseline and prioritized gaps

Current automation checkpoint, 2026-10-26: **CLI foundation verified**. Dedicated
Windows console executable supports JSON inspection, UTF-8 text export and PNG
rendering. Source PDFs remain unchanged; text destinations are exclusive and PNG
exports use uniquely owned child folders. Password stdin is bounded, native copy
permissions are enforced, and native non-Unicode output paths have lossless JSON.
The default desktop binary remains `folio`; no desktop UI behavior changed.

Final affected gate: **529 passed, 4 ignored** (library502/4, CLI10, image8, text9).
The sole review P2 (PathBuf serialization panic after publication) was reproduced,
corrected and verified using actual Windows surrogate-name text/PNG exports.
Corrected portable build and seven outside-checkout acceptance checks passed:
renderer resolution, info/version, re-edited Word text equality against MuPDF,
physical PNG dimensions, no-clobber and bare-executable help. Prior evidence remains.

CLI: artifacts/cli-foundation-20261026/portable-cli-2/folio-cli.exe
SHA256e9e2b7946195f83e32db835072f9ef8bea50a1ad5b80bb2583698d408d51acfa.
Product/renderer fingerprint6ca998a0b65f34b6f864589324db90dd0234ab9d1cf0b1cd138e25649eb048c4.
Evidence: native-gate-3, portable-cli-2 and packaged-run-2 under that artifact root;
review/response under artifacts/cli-foundation-review-20261026.
This is a debug portable checkpoint, not a public release or MCP support claim.
Cross-platform runtime, clean-machine installation and broader resource-lifetime
coverage remain explicit limits. No PDFCraft code or new dependency was imported.


Current Windows-tested checkpoint, 2026-10-26, **Word text-context milestone verified**:
original tagged and untagged Word PDFs support single-text insertion and styled
paragraph growth without normalizing or preprocessing the source. Edits retain
rectangular clipping, the transparency group, original structure ownership and
untouched content. Paragraph hints bind the actual clip and marked scope; repeated
saved edits replace owned clipping wrappers instead of accumulating them. Uniform
clipped paragraphs are supported; marked paragraphs use the styled route.

The final corrected native gate passed **574 tests, 7 ignored** across nine targets.
The two opt-in original Word tests then ran explicitly and passed. Independent
audits of six native paragraph outputs and six actual Windows UI outputs confirmed
expected text, unchanged font programs, no pixel changes outside the edited area,
and an unchanged second page. The six desktop outputs also retain catalog/page
identity, Group and original structure relationships. Actual Windows default-area
Fit/Preview/Apply/Save passed both Word files; those two additional outputs passed
text/font/pixel audits. Screenshots were inspected. No WebView errors were recorded.

The review's cross-Q replay finding is corrected: a scope cannot be dropped when
its path or pending clip escapes, or when it consumes an incoming path or clip.
Both cases failed before their corrections and passed afterward. The final gate,
frontend/native build and desktop acceptance share product/renderer fingerprint
7dbae672598b5b82d3486b5962ee97882fb39d1b09da2d62e94939f682381191.
Evidence: artifacts/word-text-context-20261026/native-gate-3, paragraph-original-2,
desktop-build-2 and desktop-run-2; review response under
artifacts/word-text-context-review-20261026. Prior evidence remains intact.

The six-producer corpus previously accepted **12/24 attempts**, up from 8/24 before
this milestone; all ten successes from the intermediate single-text checkpoint
retained identical text and pixels. That wider probe was not repeated after the
narrow replay correction; the corrected affected suites and Word inputs were.
This is bounded compatibility acceptance, not release, PDF/UA or commercial parity.
Review coverage gaps remain explicit in the review report.

Executable: artifacts/word-text-context-20261026/desktop-build-2/Folio.exe, SHA-256
926f3751c29f03e45aab88f74b3d9ac9ea871531e50962a8a82f83c2f64a20e6.
Fresh owned test instance: PID78240, CDP9372; prior apps are preserved.
Next: broaden actual producer compatibility for standard-font accented Latin,
custom encodings and explicit substitution when embedded subsets lack characters;
scope the shared CLI/MCP surface described above. Preserve font and source-ownership
checks. The outstanding twelve corpus refusals remain recorded individually.

Previous native-tested checkpoint, 2026-10-26: embedded font identity and sparse
widths now follow the actual resource/renderer relationship. Implicit WinAnsi
zero-width placeholders no longer invalidate the verified editing repertoire;
those unproven codes remain unavailable. Explicit maps, contradictory nonzero
widths and form repertoire proof remain strict. Proof lookup uses program hash
and PDFium's actual name: stripped simple-font subset names and exact CID
descendant names. Conflicting mappings under one identity still refuse, and
single, positioned, substituted and paragraph consumers share the same matching.
The native gate passed 556 tests/3 ignored across 10 targets; four follow-up tests
passed, including two additional collision/substitution cases and nonzero TJ
spacing. Independent MuPDF audits checked 32 saved outputs for expected text and
unchanged surrounding pixels. Six original producer hashes are intact; the same
eight of 24 attempted edits pass, with identical text/pixels to prior successful
outputs. Word font-proof failures are cleared; clipping now blocks inspection,
and an absent subset h correctly requires explicit substitution. A fresh
TypeScript/Vite/native build passed. Frontend sources match the prior1296-test
checkpoint; no frontend suite or Windows UI acceptance was rerun this cycle.
One independent source review found no actionable defects; its two identified
coverage gaps received passing follow-up tests. See
[checkpoint and executable](../artifacts/producer-font-identity-20261026/checkpoint.json).
Next priority: make actual Word text edits work through retained rectangular
clipping and page transparency groups, with original graph, neighbors and second
page preserved. Tagged marked-content and absent subset glyphs require their own
proofs/substitution. Do not merely remove the current guards or ship normalized
diagnostic copies. Commercial parity remains unproven and the goal stays active.

Previous verified local checkpoint, 2026-10-26: complete-source saves retain the
original PDF graph. An actual Word corpus exposed lost language, metadata,
viewer preferences and accessibility tags despite identical rendered pages.
Authorized whole-source, original-order saves now retain exact original bytes
when unchanged; crop, rotation and changed bookmarks modify the original graph.
Requested overlays or previously imported annotation ownership use the existing
composer; structured catalogs outside the supported route are refused instead
of silently losing their relationships. Deleted annotations cannot reappear.
The fresh native gate passed583tests/4ignored across11targets. Six original Word,
ReportLab and PyMuPDF inputs saved byte-identically with independent text/pixel
checks. Four Windows workflow records passed: two unchanged Word saves/reopens,
tagged crop/rotate/bookmark save/reopen, and unsupported annotation-save refusal
with no output and retained draft. Independent MuPDF/pypdf checks verify structure,
metadata, geometry, text and expected144dpi pixels. TypeScript/Vite/native builds
passed; frontend sources remain those of the prior1296-test gate (not rerun).
One scoped review found an explicit malformed-outline discard regression, also
reproduced by the existing suite; it was fixed and the corrected gate passed.
Named-link tests were corrected to resolve valid original name-tree destinations
instead of requiring the old importer's direct-array representation.
[Verified executable and limits](../artifacts/complete-source-save-20261026/checkpoint.json).
Word text editing still has separate embedded-font identity/sparse-width, clipping,
page Group and marked-content restrictions. The next compatibility cycle should
address those evidenced blockers without weakening glyph/placement proofs. The
producer investigation is retained at
`artifacts/producer-text-20261026/investigation.md`. Tagged page combination and
annotation replay still need an actual structure-preservation design. No PDF/UA,
signature-validation or commercial-parity claim. The autonomous goal remains active.

Previous verified local checkpoint, 2026-10-26: equivalent font encoding dictionaries
no longer block otherwise supported text edits. The bounded read-only classifier
admits explicit WinAnsi/MacRoman bases with empty or exact redundant ASCII glyph
assignments; embedded simple-font proof still requires WinAnsi and matching maps/
metrics. Actual remapping and ambiguous input remain refused. The fresh native gate
passed591tests/3ignored across10targets. All24saved-output cases passed MuPDF/pypdf
text, neighbor geometry and MuPDF pixel checks. Two fresh Windows workflows passed
Cancel, single edit, Undo/Redo, styled paragraph expansion, Preview/Apply and saved
reopen/reinspection, with independent checks of both saved PDFs. TypeScript/Vite
and native debug builds passed; frontend product sources are unchanged from the
prior1296-test gate (the frontend suite was not rerun). One fresh scoped review found
no demonstrated P0–P3 defects; its coverage gaps remain explicit.
[Verified build and limits](../artifacts/equivalent-encoding-20261026/checkpoint.json).
This is a synthetic representation-compatibility matrix, not broad producer or
commercial parity evidence. Next: select a further existing-text compatibility
failure from actual producer-generated documents, then integrated everyday and
resource/performance audits. The autonomous goal remains active.

Previous verified local checkpoint, 2026-10-26: existing field border/background
editing is complete for the proved source formats. The new preview controls cover
fractional widths, styles, Original/Transparent/RGB palettes and selected-widget
isolation. Six Windows workflows, later answer edits, Undo/Redo, save/reopen,
small-window keyboard controls and copied-profile recovery passed. The scoped
native gate passed601tests/3ignored; the full frontend passed1296tests/195files.
One final review found caption loss during reflow and dashed-circle pattern drift;
both were reproduced and corrected. Independent readers verify saved answers,
frame geometry, dash ink positions and unchanged non-frame pixels.
[Verified build and limits](../artifacts/form-frame-20261026/checkpoint.json).
Next priority: broaden real-producer existing-text/paragraph and form compatibility,
then run an integrated everyday-workflow audit and resource/performance checks.
Do not infer parity from these milestones. Earlier baseline/progress notes below
are historical; their pending faithful-fill/frame work is superseded by this checkpoint.

Verified local checkpoint, 2026-10-26: fractional form borders survive native filling
and save/reopen. Broader testing exposed missing serialization in the pinned PDFium
Rust bindings; the local correction passed the complete native suite (1199 passed,
11 ignored, 107 targets), an explicit 24-thread choice run, a fresh debug build and
Windows workflows for five field types. Source/runtime fingerprints stayed fixed
through the complete run, which ended at 15:20:39Z. Evidence and exact build identity:
`artifacts/form-border-precision-20261026/checkpoint.json`. The next visible feature
is field border/background editing that preserves existing text and artwork.
Its design investigation exposed a prerequisite: ordinary text/combo/list filling
can erase custom non-answer appearance drawing. Three synthetic native and Windows
Apply/save reproductions confirm the loss; no-edit controls retain the artwork.
Fix faithful answer publication before exposing frame controls. Diagnosis, saved
evidence, and next investigation steps are in
`artifacts/form-frame-design-20261026/investigation.md`. A four-case original-graph
publication prototype preserves artwork and native values through reopen, including
linked widgets. Production correction follows
`docs/superpowers/plans/2026-10-26-faithful-form-filling.md`; the defect is not fixed yet.
The original/native field correspondence stage passes12focused tests. Bounded
answer transplantation now preserves source captions/artwork while isolating native
fonts, graphics state and clipping. Native pixels verify font-name collisions,
transparency, unmarked choice backgrounds, four quarter turns, nonzero/indirect
bounds, and physical UserUnit1.7 scaling. Shared imports enforce64MiB aggregate
retention and invalidate a transaction after any failure. Component regression:
402library passed/3ignored plus12existing form-filling passes. Exact evidence:
`artifacts/form-fill-fidelity-20261026/answer-transplant-checkpoint.json`.
Worker publication and repeated-fill resource pruning are still pending; the six
new public artwork/no-op regressions remain intentionally red. This checkpoint
has not replaced the verified executable or received final review.
Resolved follow-up, 2026-10-25: existing-text replacement in a PyMuPDF form whose
widgets have valid local appearance fonts but whose AcroForm lacks `/DR` was refused
with “Page replacement: widget default resources are missing.” Reproduction input
and original desktop failure are retained at artifacts/text-export-20261024/desktop.
The original bytes now pass edit/fill/save/reopen and independent pixel/value
checks at artifacts/widget-font-context-20261025/desktop. Independent local font
contexts are retained; ambiguous changes to later-fill font bindings remain refused.

| Workflow | Current evidence | Next acceptance target |
| --- | --- | --- |
| Open/read/search/print | Bounded sidebar thumbnails with keyboard navigation; tabs, text selection, search, raster printing, recovery, nested bookmarks, page jump, per-tab reading history and verified rotated Latin copy/search | Robust large-file and low-memory checks, clearer failures |
| Edit existing text | Verified single runs, groups, form occurrences with positioned arrays and preserved font/line/spacing state; source-aligned, baseline-preserving uniform/mixed paragraph reflow with measured tight leading including verified nested forms, source-bound highlights, per-style formatting, saved replay, measured fitting, main-page paragraph workspace with mouse/keyboard move/resize, visual selection/comparison, positioning, rotations, alignment and spacing | Broader producer/multi-font/highlight corpus, broader nested-form/producer and script compatibility, dense-page performance and typography polish |
| Add text/ink/review | Fonts, shaped text, bounded areas, comments/highlights/signature drawings; native note text/position/color/delete with metadata preservation and source-level page dragging/keyboard controls | Rich threads, accessibility and ergonomic controls |
| Organize documents | Bounded multi-page grid selection, grouped drag/autoscroll with retained origin, resize anchoring, batch rotate/move/duplicate/delete, local draft Undo/Redo, selected draft extraction and one-step Apply; append, extract ranges, editable batch splitting by count/boundaries/top-level bookmarks, blank/image pages; reversible crop and selected-occurrence page content replacement with preview, undo, save/reopen and recovery | Broader replacement producer/protection corpus, file-size/custom split rules, crop compatibility matrix |
| Forms | Fill text, checkbox, radio and choice fields with native appearances, shared identity, undo/recovery; on-page draft entry; bounded inspection; create common fields and labeled radio groups; move/resize widgets; source-font text-field reflow and saved-appearance scaling; original-font size/color/alignment with saved-answer preservation; existing names/tooltips/read-only/required settings with linked identity and standard action targets; choice options/defaults/current answers with original-font validation and linked-widget preview; whole-field removal with linked scope, Undo/Redo and independent save/reopen checks | Individual-widget/radio-option removal, broader reflow/font/border support, lazy loading for large forms, custom fonts, broader producer/accessibility corpus, direct-over-glyph entry, signed/XFA workflows and calculations |
| Protected documents | Password retry/owner unlock, native rights, restricted search, protected edits/recovery/export; explicit edited-copy AES-256 passwords/permissions and owner-authorized replacement/removal verified in desktop and independent readers | Broader encrypted/permission/producer corpus, certificates and signing |
| Scans/OCR | Local English/French/Spanish review/correction and searchable PDF output; mixed native text, rotations, undo, protected export and recovery verified | Broader language/layout corpus, measured resource use and recognition accuracy |
| Images | PNG/JPEG insertion and controls; existing-image replacement, physical move/resize/rotation, reversible crop and removal with shared-resource isolation; on-page mouse/keyboard handles, compact precision controls, preview, one-step Undo and saved re-editing; verified alpha/EXIF output | Broader resource/producer admission, inline images and performance/printing/recovery coverage; further small-window refinement |
| Security/redaction | Scoped text-only removal plus development combined text/graphic/image removal, paired source-bound disclosure, all-page review, Undo/Redo and verified Save/recovery; admitted raw/Flate predictors and coefficient-preserving JPEG sanitation | Portable integration; broader masks, transparency, profiles and producer/resource coverage; no arbitrary-PDF secure-redaction certification |
| Conversion | PDF export, PNG/JPEG-to-PDF, reviewed Windows edited-page PNG/JPEG export and bounded UTF-8 text export with page selection and cancellation | Broader reading-order and producer corpus, image-export visibility/filesystem coverage, then complex Office conversion |
| Automation | Verified combined desktop/CLI/MCP package 0.30.0-dev.1 passed 37 extracted-package automation steps, including original-font, paragraph, nested-object and form workflows; 0.31 qualification is running separately | MCP password workflow, broader producer and live interruption coverage; keep automation and desktop on the same engine |
| Release quality | Verified optimized 0.30 development package: 1,439 frontend and 2,354 full serial native passes, with 27 explicit skips; extracted automation, editing/OCR, structured recovery, browser-produced PDFs and keyboard workflows have scoped evidence. The 0.28 cache policy passed finite repeated-preview and multi-document resource workloads; older failures and display qualifications remain recorded | Finish independent 0.31 package qualification; broaden producer, keyboard/accessibility, resource and real low-memory hardware coverage. Prior 0.28 printing/resource results are historical, not fresh 0.31 proof; no release/parity certification |

### Acceptance checklist for the overall objective

This checklist describes outstanding evidence, not a claim that an unlisted
workflow is unnecessary or that a feature count establishes Adobe/Foxit parity.
The dated checkpoints above prove bounded cases; each broader requirement needs
evidence at its own scope. Update this checklist from measured workflows rather
than marking it complete when implementation alone exists.

- [ ] **Existing-document editing:** run representative unchanged producer files
  through single text, grouped text, mixed paragraphs, nested objects and image
  edits; add and delete content, save, reopen and edit again. Verify text, fonts,
  glyph positions, untouched pixels and original source integrity independently.
  Include the actual quiz and documents beyond the small current producer corpus.
  Record unsupported cases and test that refusals keep the user's draft intact.
- [ ] **Document fidelity:** combine edits with existing forms, notes, links,
  bookmarks, metadata, tags, encryption, page crops and rotations. Independently
  verify the saved relationships and later behavior, not just a matching raster.
  Keep source-resource removal and legacy extraction-order limitations explicit.
- [ ] **Everyday end-to-end use:** exercise reading/search, organization, form
  filling/authoring, OCR, review, image editing and exports together across dirty
  tabs. Test Cancel, Undo/Redo, reopen and crash recovery, including interrupted
  saves and destination conflicts, with no cross-document ownership or data loss.
- [ ] **Remaining major capabilities:** implement and independently validate true
  redaction and certificate-based signing/verification before claiming them.
  Drawn signature images and opaque drawing remain separate existing features.
  Broader scripts, font programs, form calculations/XFA and complex conversion
  remain open scope decisions and compatibility gaps, not completed capabilities.
- [ ] **Desktop usability and accessibility:** complete keyboard-only workflows,
  focus restoration, screen-reader checks, small windows and display scaling on
  the integrated build. Inspect completed states and error recovery, not only
  successful API responses or screenshots captured while loading.
- [ ] **Performance and resource behavior:** measure large/dense/scanned PDFs,
  many pages/fields, repeated edits and long sessions. Record latency, retained
  memory and cancellation behavior. Verify actual low-memory hardware and physical
  printing separately; tests on this development machine do not prove either.
- [ ] **Automation and delivery:** prove corresponding desktop/CLI/MCP edits have
  the intended shared behavior; verify authorization, stale selections, interrupted
  clients and artifact cleanup. Validate a fresh portable package outside the
  checkout with independent readers and retained originals. Keep exact source,
  binary and evidence identities, and leave known failures visible.

Immediate order (updated 2026-11-03): the combined 0.33 desktop/CLI/MCP
package is now the latest verified development checkpoint. Native-residency
retained-history and missing-original desktop recovery also passed independently.
[Desktop evidence](../artifacts/lazy-native-desktop-20261103/checkpoint.json),
[0.33 package checkpoint](../artifacts/portable-033-20261103/checkpoint.json), and
[integration plan](superpowers/plans/2026-11-03-portable-033.md) record the distinct
milestones. The 0.32 package remains preserved.

A scoped review identified absent historical native-run shared-fixture pins.
Fresh library correctness and every normally optimized integration target now bind
shared fixtures before and after execution. Prior observed native passes remain
separate evidence; older frontend captures cannot retroactively prove native-run
fixture identity. Frontend suite reuse remains explicitly qualified.

Next prioritize measured failures in broader real-producer
editing, sustained resource use, accessibility and physical printing. Finite cache
workloads do not establish universal memory behavior or low-memory hardware
acceptance. A retained-byte budget remains separate open work. Future native gates
must bind shared fixture membership and bytes as well as local test sources.
Use [native-test-inputs.py](../scripts/native-test-inputs.py) `write` before and
`check` after execution alongside `build-fingerprint.py`; retain the actual
terminal test result. Seven regression checks cover the shared-fixture gap and
fail-closed directory handling. The current frozen native run is unchanged.
Preserve the earlier failures, the strict display qualification and source-resource
differences. Use new producer and combined-workflow failures to choose subsequent
engineering work; repeated passes on the quiz alone cannot close these gaps.

Existing open GitHub backlog (read-only audit): #16 text areas, #14 shaping/bidi,
#13 positioned/complex text, #10 physical 8 GB laptop validation. These remain
open; local implementation alone is not evidence for closing every acceptance gate.

## Cycle order

1. Paragraph editing usability: original page with selectable text, visible area,
   zoom and original/edited comparison. Preserve preview ownership and one-step undo.
2. Document organization: extract selected pages/ranges and create/insert pages.
3. Paragraph compatibility and annotation coexistence, driven by native fixtures.
4. Reading/navigation and supported form filling.
5. Password workflows, local OCR, image workflows and safe document protection.
6. Corpus/performance/accessibility/recovery audits and packaging improvements.

Reorder based on observed failures and user steering. Each large subsystem gets a
separate design/plan; do not implement several unverified subsystems at once.

## Progress

- Baseline: uniform paragraph milestone complete, independently reviewed; supplied
  quiz insertion and negative-bearing glyph checks passed in MuPDF and pypdf,
  with no changes outside the edited area. Original file hash unchanged.
- Cycle 1: complete. Native original preview, direct piece selection, area outline,
  zoom and Original/Edited comparison. 348 frontend tests, production build,
  desktop executable and browser acceptance passed. Fresh review found no blocking
  issues. Deferred minor: page targets at the 64-piece limit should announce their
  disabled state, matching checkboxes. Design: `superpowers/specs/2026-10-22-paragraph-usability-design.md`.
- Cycle 2a: complete — extract current/all/range pages into an editable copy;
  preserve original workspace history and dirty status. 355 frontend tests, five
  native export tests, browser acceptance and desktop build pass. Review caught a
  delayed-search selection race; frozen extraction selection and deferred search
  navigation fixed it with a failing-then-passing regression test.
- Cycle 2b: complete — create blank PDFs and insert Letter/A4/Legal pages with
  native source ownership, undo/redo and recovery. 362 frontend tests, 20 native
  export/recovery tests, browser acceptance and desktop build pass. Review caught
  active Find results overriding inserted-page selection; insertion now closes Find
  while retaining its query. Browser creation reports desktop-only availability.
- Desktop acceptance: isolated real Windows executable created A4, inserted Letter,
  undid/redid, rotated, added text, recovered after forced exit, and retained both
  generated sources, text, rotation, selected page and unsaved status. Test instance
  used separate FOLIO_DATA_DIR/WebView storage and was closed after verification.
- Cycle 3: complete — paragraph editing on annotated pages with native composite
  original/candidate previews. 363 frontend tests, 30 native font/export/paragraph
  tests and desktop build pass. Fresh review found no material defects. Actual
  Windows quiz workflow added a comment, rotated, edited, compared, applied,
  undid/redid, saved and reopened. MuPDF/pypdf confirm replacement; one editable
  comment and rotation survive, original hash unchanged. Custom-font area preview
  remains pixel-identical after editable save/reopen.
- Cycle 4: image-to-PDF implemented. Ordered PNG/JPEG imports create new documents
  or insert pages with fit, margins, automatic orientation, all EXIF transforms,
  white transparency and bounded decoding. Four native integration tests and one
  budget unit test pass, alongside 21 export/recovery tests. Real Windows workflow
  saved/reopened three pages; independent MuPDF/pypdf checks confirm sizes and pixels.
  Fresh review found only a limit-description minor. Desktop keyboard testing caught
  focus loss after reorder/removal; regression RED→GREEN, all 370 frontend tests,
  production/desktop builds and the 900×600 keyboard/visible-footer retest pass.
  All test windows used isolated recovery/profile directories and are closed.
- Cycle 5: bookmarks and page navigation complete. Read/create/edit nested trees,
  move sibling branches, delete, undo/redo and jump to pages. Stable targets survive
  page operations, source edits, extraction and recovery; preserve title styles,
  initial expansion, destination views and opaque external actions on save.
  Fresh review's three material findings were reproduced and fixed: malformed roots
  hidden by PDFium, keyboard focus on hidden descendants, and reference chains
  bypassing the depth cap. All 385 frontend tests, production/desktop builds, 31
  native bookmark/export/recovery tests and nine printing tests pass (two physical
  printer tests remain ignored). Real Windows save/extract/forced-exit recovery/
  reopen and 900×600 checks pass. MuPDF/pypdf independently confirm hierarchy,
  styles and targets; page pixels and source hash unchanged. Isolated test app closed.
- Cycle 6a: AcroForm preservation prerequisite complete. Saving, extracting,
  reordering and duplicating pages retain field definitions, values, appearances
  and shared widget identity. Independent-page source text edits retain forms;
  shared-field source edits and unsupported/ambiguous rewrites fail explicitly.
  All material findings from one fresh review were fixed with regression coverage.
  134 native tests pass; two physical-printer tests remain ignored. Production and
  Windows desktop builds pass. Actual desktop save/extract/duplicate/reopen passes;
  MuPDF/pypdf confirm field graphs, pixel-identical pages and unchanged source hash.
  External filling updates both duplicated shared widgets. Completed native render
  inspected; isolated test process closed. Form entry controls remain unfinished.
- Cycle 6b: supported AcroForm filling complete. Fill forms opens a page preview and
  accessible text/checkbox/radio/choice controls, including multiline text, multiple
  selections and editable-combo options/custom text. Whole-source version changes
  preserve shared fields, page organization, overlays, bookmarks, undo and recovery.
  One fresh review exposed internal native reset/hide actions despite null callbacks,
  editable-combo export/display confusion, and missing hybrid-XFA rejection. All
  reproduced and fixed; action definitions are preserved but disabled during editing.
  Full suites: 395 frontend and 263 native tests passed, zero failures; native dialog,
  virtual-printer and measured large-corpus checks remain explicitly ignored. One old
  persistence test fixture needed a correct stream Length/Filter after changing its
  appearance; its intended stale-metadata checks still pass. Production/Windows
  builds pass. Actual Windows fill/all controls/undo/redo/duplicate/forced-exit
  recovery/save/reopen and 900×600 dialog checks pass. MuPDF/pypdf confirm all seven
  field values in the saved three-page fixture, identical duplicate rasters and
  unchanged pixels outside annotation bounds. Source hash unchanged; owned test
  processes and tabs closed. Design: `superpowers/specs/2026-10-22-form-filling-design.md`.
- Cycle 7: local portable checkpoint 0.14.0-dev.1 complete. Version-aware launcher
  checks the current executable and bundled PDFium. Packaging stages complete output,
  retains existing packages, bundles 551 dependency-license records and records binary
  and ZIP hashes. Optimized Windows build passed; all 1,104 archive entries matched
  the package and the checksum verified. One fresh review found no material defects;
  fixed its minor destination-directory publication race using exact .NET moves.
  Extracted ZIP ran with its own PDFium and isolated recovery/profile storage. Actual
  Windows open/fill/save/reopen passed; MuPDF/pypdf confirmed both shared field values,
  unchanged other values and identical pixels outside the edited field. Original hash
  unchanged; owned test app closed. Launcher regression and existing-output rejection
  pass. This packages the preceding full-suite baseline (395 frontend, 263 native),
  without rerunning unchanged application tests or publishing an external release.
- Cycle 8a: native protected-PDF codec prerequisite complete. Unlock/reprotect
  Standard revisions2–6 while retaining both credentials, first identifier and rights
  across edits/object renumbering. Handles empty/Unicode passwords, compressed objects
  and direct encryption dictionaries; rejects malformed/unsupported protection.
  Thirteen synthetic fixtures, eleven integration tests, fourteen upstream encryption
  tests and independent pypdf/MuPDF checks cover eight output variants with identical
  page pixels. One fresh review's three material findings were reproduced and fixed:
  assembly permissions, malformed crypt-filter fallback and clear-metadata dictionary
  strings. Independent checks additionally required an explicit Identity metadata
  stream filter. Full native suite:274 passed, zero failed, three intentionally ignored;
  production and Windows desktop builds pass. Frontend395-test baseline unchanged.
  A maintained patch of pinned lopdf0.45.0 corrects reproduced library defects without
  changing crypto primitives; exact archive/patch hashes, license and a verifier are
  retained. This is not yet user-facing password support or secure recovery/export.
  Design: `superpowers/specs/2026-10-22-pdf-protection-design.md`.
- Cycle 8b: Windows account-protected recovery complete. New workspace/source/font
  payloads and atomic temporary writes use current-user DPAPI; restore passes verified
  plaintext bytes directly into the engine without a plaintext temporary PDF. Readable
  legacy files migrate; interrupted migration, font restoration, original-file guards
  and source reuse remain covered. One fresh review found abandoned plaintext legacy
  temporary files and fail-fast migration blocking good fallback; reproduced both and
  fixed cleanup and per-payload failure handling. No usable generation means failed
  data remains for retry/discard; inaccessible leftovers can still defeat cleanup.
  Native verification:285 passed in the full run, one outdated plaintext snapshot
  assertion corrected and its exact regression passed, giving286 verified tests;
  three measured/platform workloads remain ignored. Production, desktop and embedded
  frontend desktop builds pass; unchanged frontend395-test baseline retained. An
  independent .NET DPAPI reader verifies Folio's synthetic envelope. Actual Windows
  edit/forced-exit/restore/save/reopen passes with encrypted on-disk recovery. pypdf
  and MuPDF confirm both shared field values, unchanged other values and identical
  pixels outside the edited field; original fixture and private quiz hashes unchanged.
  Owned test app closed. Account/profile loss can make recovery unavailable; this is
  not secure deletion or protection from same-account software. Protection context,
  native rights, password UI and protected export remain next; package0.14.0-dev.1
  remains the earlier cycle7 checkpoint. Design: `superpowers/specs/2026-10-22-private-recovery-design.md`.
- Cycle 8c completed: password retry/cancel, owner unlock, native permissions,
  restricted search and protected edit/save/recovery are integrated. Composition and
  print preparation use memory; final encrypted output retains original credentials,
  permissions and identifier. Protected source provenance survives text/group/paragraph/
  shared-form replacements, form filling, bookmarks and annotations. Incompatible
  combinations are rejected before append; restricted printing is capped at 150 dpi.
  Full native315 passed with3 opt-ins skipped; one fresh review found orphaned imported
  fonts on rejected/cancelled opens. Reproducing native/UI tests and a focused fix pass
  reclaim unowned resources while preserving other owners.80 relevant native tests
  pass after the fix, giving316 distinct verified tests; full frontend412 and production
  and embedded builds pass. Actual isolated Windows retry/cancel, restricted Find,
  owner unlock/edit, forced-exit recovery, encrypted save/reopen and print cancel pass.
  Independent pypdf/MuPDF checks verify credentials/rights/ID, edited text, surrounding
  pixels and original hashes. The final executable passes another reader/search/close
  smoke check. Lazy expiry housekeeping remains deferred. Portable0.14.0-dev.1 remains
  the older cycle7 checkpoint. Plan: `superpowers/plans/2026-10-22-protected-workflow.md`;
  evidence: `artifacts/protected-workflow-progress.md`.
- Cycle9a: local OCR recognition foundation complete. Pinned offline worker/core and
  English/French/Spanish models; bounded raster/result admission and cancellable worker
  lifecycle. One fresh review found a mutable-input validation gap; a private snapshot
  fix passes its two regressions.464 frontend tests across76files,10 asset/policy tests,
  production and embedded desktop builds pass. Real Chromium SIMD/non-SIMD and Windows
  WebView checks cover printed samples, skew/blank, cancellation, missing models and
  worker cleanup with no external requests. Combined languages retain one measured
  accent error (tomó → tomé); general accuracy is not claimed. The source module is
  injected for this subsystem's desktop test, using the app's actual embedded assets;
  no product OCR UI is exposed yet. Plan: `superpowers/plans/2026-10-22-local-ocr-engine.md`;
  evidence: `artifacts/ocr-engine-progress.md`. The earlier portable checkpoint is unchanged.
- Cycle9b: integrated local recognition with permission-checked rasterization,
  word review/correction and invisible searchable PDF output. Source-page copies update
  atomically, including multi-source workspaces. Owned layers can be corrected without
  recognition, retaining original character direction after page rotation. The fresh
  review found that direction defect; reproducing tests and the fix pass. Desktop
  checks also exposed raster scaling/CropBox alignment and native-word exclusion gaps;
  regression fixes pass. Full native340 passed with4 opt-ins skipped; frontend491
  across80files and production/embedded builds pass. Actual Windows scan/review/Find,
  undo/redo, protected save/reopen, forced-exit recovery, rotated correction and the
  user's native-text quiz pass. MuPDF/pypdf independently confirm unchanged pixels,
  text, permissions, comments, bookmarks and original hashes. Rotated corrected
  character boxes match exactly in MuPDF. Portable0.15.0-dev.1 passes offline embedded
  asset verification, review cancellation, shared-page copies, multi-source atomic
  apply/undo/redo and save/reopen. Independent readers verify its two- and five-page
  outputs, unchanged pixels/native text/comments/bookmarks and source hashes. All1132
  ZIP entries match the portable folder;565 dependency records and model licenses are
  bundled. Archive SHA256:
  `300b79551e810f28b923bb1bcb5aad955cc20f98198783b44d571ff5ade0de2c`.
  No Adobe/Foxit parity claim. Plan: `superpowers/plans/2026-10-22-pdf-ocr-workflow.md`;
  evidence: `artifacts/pdf-ocr-progress.md`.
- Cycle10a: paragraph selection limits now agree between the checkbox list and page
  targets. At64 pieces, unselected targets announce disabled state, leave Tab order
  and ignore activation; selected pieces remain removable, with visible guidance.
  Image import states its existing32,768-pixel per-dimension limit. Deferred annotated
  preview cancellation verifies exactly-once candidate/URL cleanup; late Find cannot
  retarget image insertion. Full frontend496/80files and production build pass;
  Chromium900x600 keyboard/pointer/layout acceptance passes. Fresh focused review found
  no blockers and independently reran22focused tests. Its minor: picker-unmount test
  is lifecycle smoke coverage, not direct proof of the mounted guard (React also
  ignores late state writes); guard verified by inspection. No native behavior changed.
  Portable0.15.0-dev.1 is preserved; these UI changes require a current source build.
  Evidence: `artifacts/editing-interaction-progress.md`.
- Cycle10b: position uniform paragraphs with Left/Top fields or drag the area in
  Original view. Reset retains edited text/size; invalid drafts stay editable;
  cancelled/no-op gestures retain the candidate. Pointer and numeric controls use
  original page axes and constrain the complete rectangle to the page. A fractional
  no-op regression exposed coordinate rounding; quantizing deltas fixes it. Fresh
  review found no material defects; its minor request for explicit busy comparison
  assertions was added and the browser check rerun. Full frontend507/81files,
  production/Windows builds and14 relevant native tests pass. The full native340
  gate remains the earlier cycle9b result, not a new full-suite run. Four cropped/
  ordinary and rotated native outputs pass MuPDF/pypdf text, geometry and pixel
  checks. Actual isolated Windows numeric/drag, preview/apply, undo/redo and rotated
  save/reopen pass. Independent readers confirm the requested baseline at190/222pt,
  retained comment/neighbor geometry, unchanged pixels outside the old/new areas
  and original source hash. Portable0.15.0-dev.1 is preserved; positioning requires
  the current source build. Plan: `superpowers/plans/2026-10-23-paragraph-position.md`;
  evidence: `artifacts/paragraph-position-progress.md`.
- Cycle10c: uniform paragraphs remain editable after intrinsic page rotation is
  saved into a PDF. Public selection/position rectangles use displayed source axes;
  raw PDF coordinates determine wrapping and font direction. All four rotations and
  cropped pages pass replacement, movement, refusal and save/reopen/re-edit checks.
  Embedded subset fonts and annotation roundtrips cover all four rotations; protected
  sources retain rights/credentials at0/270degrees.72 related native tests pass;
  the final paragraph15 rerun includes the expanded font cases. Full frontend507/
  81files and production/Windows builds pass. Eight native outputs pass independent
  MuPDF/pypdf text, font, direction, crop, origins, unchanged neighbor/pixels and
  source hashes. Fresh review found no material issue; its minor wrong-dimension
  overflow guidance is fixed. Actual Windows saved-rotated-source selection, numeric
  movement/drag, preview/apply, undo/redo, save/reopen/Find and selection for another
  edit pass. Independent readers verify the final baseline130/217pt, retained comment
  and unchanged pixels outside old/new areas. Raw text-matrix rotations, mixed formats
  and independent paragraph rotation remain unsupported. This is current-source work,
  newer than portable0.15.0-dev.1. Plan: `superpowers/plans/2026-10-23-rotated-paragraph.md`;
  evidence: `artifacts/rotated-paragraph-progress.md`.
- Cycle10d: portable0.16.0-dev.1 contains cycles10a–10c and preserves earlier packages.
  Optimized release build passes; all1138 ZIP files match the portable folder,
  binary/PDFium hashes,565 dependency records and OCR provenance verify. The launcher
  resolves the new executable. Actual isolated packaged paragraph editing passes
  rotation, position/drag, preview/apply, undo/redo and save/reopen/reselection;
  independent readers preserve font/direction, comment, neighbor and outside pixels.
  The same binary passes offline OCR asset hashes, cancellation, shared-page updates,
  multi-source atomic apply/undo/redo and save/reopen. Two- and five-page outputs pass
  independent text/pixel/comment/bookmark checks; original hashes are unchanged.
  Test processes are closed. Archive SHA256:
  `17e879ff81dd971109e2e4602eac226ec3e521fbf4f66883ea58453e11ec94dc`.
  Evidence: `artifacts/checkpoint-0.16-verification.json` and
  `artifacts/checkpoint-0.16-progress.md`. Packaged docs are the build-time snapshot;
  this workspace record includes the subsequently completed runtime acceptance.
- Cycle11a: native image asset foundation completed. Original PNG/JPEG bytes and
  independent ownership leases preserve alpha,16-bit PNG, EXIF orientation and profile
  metadata. Atomic capacity/duplicate/concurrent-owner checks pass. Review exposed
  accepted truncated images; PNG terminal CRC/framing checks and a pinned JPEG
  entropy-consumption patch fix the reproduced failures. A second focused review
  found no blockers.13 public asset tests,3 capacity tests,4 image-page tests and6
  font-registry tests pass; Windows app build passes. Fifteen original JPEG fixtures
  match independent Pillow/libjpeg references within3 channel values. Source/patch
  provenance and five license notices verify; inventory has566 records. Decoder
  admission bounds are not a total-memory guarantee, and metadata retention is not
  color-management proof. No image-placement UI, PDF appearance or recovery is yet
  exposed; portable0.16 is unchanged. Plan: `superpowers/plans/2026-10-23-image-assets.md`;
  evidence: `artifacts/image-assets-verification.json`, `artifacts/image-placement-progress.md`.
- Cycle11b complete: deterministic PDF image appearance resources preserve PNG
  transparency and8/16-bit samples, original JPEG DCT bytes/all8 EXIF orientations,
  and supported RGB/gray/CMYK ICC descriptions. PNG gamma/chromaticity uses generated
  ICC because PDFium's CalRGB image path ignored calibration in a reproduced test.
  Focused review's four metadata findings were reproduced and fixed, including
  discarded profile declarations, mDCV, required conversion payloads and channel
  checks; duplicate PNG profiles also have a reproduced regression.32 related native
  tests and app build pass.31 PDFs pass independent MuPDF/pypdf checks for native
  text, outside pixels, alpha/depth, orientation and original DCT identity; RGB/gray/
  CMYK colors match LittleCMS at sampled positions in PDFium and MuPDF. This is a
  resource milestone, not exposed placement/editability. Portable0.16 remains unchanged.
  Evidence: `artifacts/image-pdf-verification.json`; next integration plan:
  `superpowers/plans/2026-10-23-image-portable-integration.md`.
- Cycle11c integration implemented: native image overlays save/reopen with original
  attachments and full resource proof; modified third-party appearances stay native.
  Frontend ownership now spans tabs/undo/redo, with cancelled-open/late-response cleanup.
  Native-composed pages, thumbnails and transient ink/signatures preserve color/alpha
  and annotation order. Dedicated DPAPI image payloads recover after original files
  disappear, retaining source permissions and independent leases. Review found and
  reproduced protected-image reuse through a blank source; native provenance checks
  now guard export/preview/recovery, and the unused raw-byte command was removed.
  Image-only flatten gating and draft layering findings are also fixed.531 frontend
  tests, production frontend build and86 independent PDFs pass. The full native suite passes400 tests with4 ignored; the Windows app build passes.
  Evidence: `artifacts/image-integration-verification.json`.
  The image picker/resize UI and real desktop acceptance remain the next phase;
  portable0.16 is unchanged. Review evidence: `artifacts/image-integration-review.md`.
  Next plan: `superpowers/plans/2026-10-23-image-placement-controls.md`.
- Next: complete image placement and editing on existing pages. Current image-page conversion
  flattens alpha to white; placed images need transparency-preserving assets, lifetime/
  recovery ownership and saved-copy editability. Adobe's documented
  [insertion workflow](https://helpx.adobe.com/acrobat/desktop/edit-documents/edit-images-or-objects/add-image.html)
  and [image controls](https://helpx.adobe.com/acrobat/desktop/edit-documents/edit-images-or-objects/modify-image.html)
  provide a concrete comparison target (checked2026-10-23). Existing-image crop,
  replacement and stacking remain part of the broader gap. Assessment:
  `artifacts/next-image-workflow-assessment.md`.
- Parity assessment: **not achieved**. Advanced forms, broader OCR capabilities,
  protection management/signing, image editing, broader layout support and several
  quality gates remain missing.

## Remaining review coverage notes

- Paragraph selection cap and deferred-composition cancellation after candidate creation
  are covered by cycle10a.
- Cycle10b adds automated actual-desktop rotated-workspace paragraph acceptance
  and independent pixel assertions that include the preserved comment icon.
These are recorded quality gaps, not evidence of observed data loss.

- Image importer: dimension guidance and active-Find regression completed in cycle10a;
  pending-picker unmount has smoke coverage and a reviewed mounted guard.
- Image conversion currently uses decoded RGB samples; print ICC color management
  and individual image-object editing remain separate milestones.
- Bookmarks: moving an existing branch to a different parent and executing external
  actions inside Folio are not implemented. Current nesting uses child creation;
  sibling movement preserves complete branches. Local checkpoint packaging is tracked
  separately from published releases; see the current cycle record above.
- Forms: direct page interaction, form authoring, calculations, complex form fonts
  and large-form resource/performance coverage remain open. Readonly, rich-text and
  file-selection fields are not editable. Cross-page shared fields block isolated
  source-text editing until document-wide replacement can preserve their identity.
  Signed/XFA rewriting and export-based printing are unsupported. Combining forms
  with name/action or document-script conflicts can require manual renaming.
  Complete JavaScript semantics, tagged/optional-content dependencies, legacy
  resource lookup and large-file/fuzz coverage are not established by this cycle.
  Deferred review minor: separate field events and widget events in merged AA
  dictionaries rather than carrying the full dictionary on both split objects.
- Protection: PDF contexts, native/UI permissions, password retry/owner unlock, restricted
  search and encrypted exports are integrated. Desktop lifecycle acceptance passes;
  review cleanup finding is fixed with native/UI regressions. Abandoned challenges
  expire on the next password operation; idle ciphertext housekeeping remains deferred.
  Signed/public-key workflows,
  general per-stream crypt overrides and filtered clear-metadata chains are unsupported.
  Limits have thin boundary/fuzz coverage and do not prove a whole-process memory cap.
  pypdf6.14.2 decrypts an Identity metadata body incorrectly; its dictionary/page checks
  pass, while MuPDF independently verifies both clear body and encrypted dictionary.
  Portable0.15.0-dev.1 includes protected workflows; the earlier0.14.0-dev.1 package is
  preserved separately.


## Verified image placement checkpoint 0.17 (2026-10-23)

PNG/JPEG insertion now has a native page preview, pointer/keyboard placement,
local move and resize drafts, shared proportion lock, numeric position/size and
quarter-turn rotation. Canceled work stays outside history. Original image tokens
transfer into workspace ownership and survive undo/redo without another acquisition.
A bounded128MiB prepared-image cache avoids repeated decoding/compression; native
permissions remain checked before cache access. Preview/print omit the original
editable-image attachment, while Save retains it.

Verification:403 native tests pass,4 ignored;588 frontend tests pass. One fresh
integrated review found two application integration defects (Enter intercepted
Cancel/Retry; Find left invisible placement active). Both are fixed with four
regressions connecting the real App and viewport. Existing86 independent PDF
cases pass. Actual Windows acceptance on a copy of the user's quiz passes native
PNG/JPEG import, EXIF, transparent appearance, move/resize/rotation, undo/redo,
editable/flattened save/reopen, restricted-reader controls, and forced-exit recovery
with unavailable original PDF/image copies. Original page drawing bytes and image
bytes are unchanged. MuPDF text is exactly unchanged; transparency adds at most
2/255 rounding outside image frames, and removing only the added image annotations
restores exact native pixels.

Release synthetic measurements: warm1200px8MP alpha composition improved from
1032ms to77ms; JPEG259ms to118ms. Cold first8MP alpha preview remains about593ms.
The coalesced queue avoids obsolete-frame buildup but these measurements do not
establish60fps dragging or a whole-process memory ceiling. Debug desktop mouse
gesture plus preview checks measured540ms/381ms including test-driven movement.

Portable0.17.0-dev.1 is built and verified:1148 archive files,566 dependency records,
packaged startup and the full image workflow including recovery. Independent
checks pass on the packaged outputs; package contents are unchanged after running.
Packaged pointer gesture plus preview measurements were207ms/191ms for the small
image and388ms/390ms for the8MP photo, including scripted mouse movement.
Portable0.16 and the user's original quiz remain preserved. Existing-image
replacement, crop, stacking controls, broader file/memory corpus, advanced forms
and signing, true redaction, and other parity gaps remain. The toolbar currently
scrolls horizontally at narrower window widths; reducing that friction is a
separate interface improvement.


Next cycle: improve toolbar layout so Save, undo/redo, zoom, Find and Print remain
visible at the supported window sizes. Keep image/text editing and document
creation actions accessible without requiring a horizontal toolbar scroll. This
is a bounded usability pass before the next larger PDF capability. Evidence is
the actual desktop screenshots in artifacts/image-controls-portable; the present
toolbar scrolls as an entire row, sometimes hiding primary actions. No native PDF
changes are implied by this next cycle.


## Toolbar visibility source checkpoint (2026-10-23)

Document actions now occupy a separate row from editing tools. Buttons retain
readable labels and wrap whole; the workspace uses the remaining height. At900px
before this change,11 owner controls and12 reader controls were outside the viewport;
at1280px, reader Save controls were still clipped. Afterward all toolbar controls
fit at900x600,1280x820,1920x1080 and853x547 (150%-zoom-equivalent reflow). The smallest
checked workspace is349px high. Reader mode can use a third physical toolbar row.

588 frontend tests across91files pass; final TypeScript/production build passes.
Browser acceptance covers every enabled toolbar control in Tab order, Save menu
Enter/focus/anchor/Escape and continuing Tab, Find/Ctrl+F, zoom and protected editing
states. Fresh review has no remaining findings. Evidence: artifacts/toolbar-layout;
plan: superpowers/plans/2026-10-23-toolbar-layout.md. Shared preview navigation timed
out twice, so the repository Playwright workflow supplied browser evidence. Actual
WebView zoom/Windows scaling and assistive-technology announcements were not tested.
No native changes and no new package: ready portable0.17 remains unchanged and does
not include this toolbar source change. Native403-test results belong to that prior
checkpoint, not a rerun for this CSS/markup pass.

Next candidate: navigation history so readers can return after bookmark, search,
and page-jump navigation. Establish per-document identity and page-edit behavior
before implementation; preserve existing source ownership and recovery semantics.
Broader text/image compatibility, forms, true redaction, conversion, performance
and corpus gaps remain; Adobe/Foxit parity is not established.


## Reading navigation source checkpoint (2026-10-23)

Back/Forward now retain per-tab reading positions and zoom after bookmark, thumbnail,
page-jump, page-button, Find and review-list navigation.100 entries per direction;
scrolling does not flood history. PDF-space points and stable workspace page IDs
survive reorder/rotation; deleted targets are skipped. Editing undo and dirty state
remain separate. History resets on recovery. Toolbar zoom keeps the reading center;
Find no longer replays an old result on modal/tab return, but deliberate query edits
can revisit it. Alt+Left/Right and accessible page-nav buttons expose traversal.

603 frontend tests across93files pass; production and copied Windows debug builds
pass. One fresh review found no-op short-page entries, repeated-query suppression
and unavailable-shortcut side effects. Reproducing regressions and fixes pass, plus
manual-scroll-return history consumption. Actual Chromium and Windows WebView checks
cover all jump types, point/zoom restoration, tabs, Find dismissal/re-entry, page
reorder, single-page mode and short-page controls.3synthetic sourcePDF hashes are
unchanged. One full-suite run had an OCR alert timeout under concurrent nativebuild;
isolated OCR and subsequent fullsuite passed without changing OCR behavior/tests.
Native-codec tests were not rerun because native code is unchanged.

Evidence: artifacts/navigation-history-verification.json and the linked browser,
review, build and desktop records. ActualWindows test uses900x600 CSS viewport via
CDP, not a full OS scaling matrix. Its native-picker helper gained a bounded,
process/dialog/control-scoped fallback for Windows generic UIA filename controls;
forced fallback passes3realOpen dialogs. Owned GUI stopped after verification.
Readyportable0.17 is preserved and lacks these source toolbar/navigation updates.
README now points to the actual0.17 package rather than stale0.16 instructions.

Next evidence-driven gap: a standard PyMuPDF sticky note in Navigation fixture.pdf
is rendered natively but omitted from editable Review because itsNoZoom/NoRotate
flags fail editable_annotation admission (engine.rs). Investigate standard annotation
interoperability while preserving native appearance, flags, popup/metadata, permissions
and original source immutability. Do not simply remove admission checks or redraw
unknown appearances. This was exposed by the real desktopfixture; its navigation
acceptance used a Folio-created comment instead. Broader editing/form/conversion,
true redaction and resource/corpus gaps still prevent an Adobe/Foxit parity claim.


## Native sticky-note source checkpoint (2026-10-23)

Review now lists remaining native Text annotations alongside Folio overlays in page
order. Plain-text notes with fixed-size/orientation flags can edit Contents while
retaining icon/AP, popup, author, subject, dates and original files. Immutable full
source replacement updates shared pages with one undo step; encrypted copies and
private recovery retain policy and edited text. Imported overlay indices prevent
duplicates and resurrection of removed overlays. Read-only cases are explained.

610 frontend tests across96files pass. The full native suite passed411 with4existing
ignored tests before the final export repair. Actual Windows acceptance then exposed
PDFium popup-parent corruption that ordinary render/reopen checks missed. A native
regression reproduced it with duplicated/rotated pages; export now derives each
popup parent from its unique Text.Popup forward link, refusing ambiguous ownership.
62 affected native tests across6suites pass after that fix. Final production/Windows
build, real desktop Save/reopen and independent pypdf/MuPDF checks pass: metadata,
popup links, AP bytes and page content retained; every pixel identical at72/144dpi.
One fresh read-only review had no actionable findings; the later acceptance finding
was fixed in one pass. Aggregate adversarial parser allocation remains unmeasured.

Evidence: artifacts/native-comments-verification.json. Copied development executable:
artifacts/native-comments-desktop/Folio.exe, SHA256
701b1c5bc264eee7a9cb191a860a85c50474f03eaf67ac15cacbda434b4e63a4.
Owned GUI stopped. Original quiz and readyportable0.17 executable/ZIP unchanged.
No commit, publish, version bump or replacement portable package was performed.

Next interoperability gap to investigate: external F4 Text annotations still follow
the legacy overlay import path, which may discard author/icon/popup metadata; this
checkpoint specifically preserves notes already kept native. Native movement,
deletion, reply threads and rich-text authoring remain unsupported. A new verified
portable checkpoint should eventually collect toolbar/navigation/comment source work.
The overall Adobe/Foxit-quality goal remains active.


## Standard sticky-note fidelity checkpoint (2026-10-23)

Normal opens now retain all saved Text annotations natively, including standard F4
notes. Untouched author/subject/dates/icon/bounds/popups survive export; custom AP
content is compared after decompression. Native Review supports text, displayed-page
Left/Top movement, plain-icon color and deletion with popup removal. Each combined
edit/deletion updates shared source pages in one undo step. Custom AP colors,
locked/signed/rich-text/reply/state cases retain the stated restrictions; parent
notes with replies cannot be deleted.

Legacy recovery source ownership is explicit and follows forms, OCR, owner unlocking
and native replacements. The current reader stops on newer manifest versions before
schema parsing, fallback, autosave or cleanup. Incompatible app storage uses the
comment-format-3 subdirectory while retaining the old slot's lock. Existing old drafts
migrate once before the old slot is retired; later old-build sessions stay separate.
The actual previous executable seeded an edited/deleted legacy draft, the new build
migrated it and mixed in a native source, the old build cleared/saved its own slot
without changing any newer payload hashes, and the new build restored the mixed draft.

Verification:617 frontend tests/97files,424 native tests/42binaries with4existing
ignored, production and Windows debug builds pass. After the full native run, two
existing native-comment tests were extended to cover deletion permissions/read-only
refusals and both saved-copy passwords; all9native-comment tests pass afterward.
Actual Windows text/move/color/delete/undo/redo/Save/reopen passes. Independent pypdf
and MuPDF checks confirm metadata, custom AP, popup linkage and rectangle, deleted
note/popup absence, and unchanged underlying page text/pixels at72/144dpi. Dialog
controls remain reachable at900x600. Owned test GUIs and build jobs are stopped.

One fresh focused review found two Important issues, both fixed with regressions:
implicit yellow color on a text-only edit of a null-color note, and unsafe fallback
across incompatible recovery generations. One Minor is deferred: position/color-only
changes normalize Contents to UTF-16 despite unchanged decoded text. Review report:
artifacts/comment-fidelity-review/review.md. During downgrade acceptance the harness
initially attempted to hash the exclusively locked recovery.lock file; excluding
that coordination file fixed the harness. All checkpoint/source/font/image payloads
remain in the comparison. No application workaround was needed for that harness issue.

Authoritative evidence: artifacts/comment-fidelity-verification.json. Newest copied
development executable: artifacts/comment-fidelity-desktop/Folio.exe, SHA256
c7ae493f32e7de2eba6f800d218495c50a33287949802a46b31ed0861f229a53.
This is a local debug acceptance build, not a portable release. Original quiz,
portable0.17 executable/ZIP, and previous native-comment executable hashes unchanged.
No commit, publish, version bump or portable overwrite performed.

Next: package accumulated toolbar/navigation/comment improvements into a verified
portable checkpoint, then improve direct on-page native-note interaction. Rich
threads, richer formatting, broader forms/conversion, true redaction, and corpus/
resource coverage remain gaps; the overall Adobe/Foxit parity goal remains active.


## Verified portable checkpoint 0.18 (2026-10-23)

Packaged the accumulated toolbar, reading-history and native-comment fidelity work
as 0.18.0-dev.1. The optimized Windows release build passed. The archive was checked
before and after acceptance: all 1,157 files match the package, 566 dependency
license records are included, and bundled OCR provenance matches pinned assets.
The version-aware launcher resolves the new executable; earlier packages remain.

Actual packaged-app workflows passed in isolated profiles: comment text/move/color/
delete with undo/redo and save/reopen; bookmark/search/review/page-jump history and
tab returns; rotated paragraph positioning and editing; offline OCR correction,
cancellation, shared-page apply, undo/redo and save/reopen. Independent pypdf/MuPDF
checks preserve comment metadata/custom appearances/popups, neighboring paragraph
text/geometry and pixels outside edited areas, and scanned page pixels after OCR.
The OCR test blocks external requests and checks every embedded asset hash.

One test harness assumption failed: its new review note reused the label of a
saved native note that is now visible. Giving the newly created note a distinct
label fixed the selector ambiguity; fresh-profile navigation acceptance passes.
Both the initial failure and successful retry are retained. No product change was
needed. The prior source checkpoint's 617 frontend and 424 native tests remain the
source-suite evidence; this milestone adds fresh release and packaged-app checks.

Evidence: artifacts/portable-018-verification.json. Executable:
artifacts/Folio-v0.18.0-dev.1/Folio.exe, SHA256
a6f2caecb976a30a236c8b5d1675780dd47caf96e07983e9b92e6d64d2f6d76f.
Archive: artifacts/Folio-v0.18.0-dev.1-windows-x64.zip, SHA256
d4c2b0bbf1c962b41afa4b028a5dc153caf4d855027b1289319ccd820593f335.
Original quiz, portable0.17 executable/archive and prior comment debug executable
hashes are unchanged. All owned acceptance/build processes exited. No commit or
publication performed. Package contents remain immutable; this post-acceptance
record lives in the checkout and is not retroactively injected into the archive.

Next: direct on-page interaction with saved native notes. Keep the deferred minor
Contents encoding normalization, richer formatting/thread authoring, forms,
conversion, true redaction and broader performance/corpus coverage visible. The
overall Adobe/Foxit-quality goal remains active.


## Saved-note page controls source checkpoint (2026-10-23)

Select and drag saved native notes with one commit per pointer gesture; use arrow
keys for a local position draft and Enter to apply, Escape to cancel. Double-click
or Enter without a draft opens the existing editor. Read-only notes remain readable;
hidden/invisible/no-view/toggle-view annotations have no page targets. Page bounds,
rotations, competing pointers, focus/tool/source/zoom cancellation and shared-source
undo are covered. Native movement now preserves unchanged Contents representation.

Review found an intrinsic NoRotate hit-target mismatch and two focus/permission
issues. All were fixed with regressions in one pass. Native pixel tests compare
hit bounds against the bundled PDFium at all four intrinsic rotations, including
NoRotate/NoZoom flags. Desktop acceptance uncovered PDFium modifying default-note
Rect/AP while rendering; composition now restores their original geometry and
appearance ownership from immutable source bytes after checking correspondence.

Verification:648 frontend tests in98files,428 native tests in42binaries with4existing
ignored, production and Windows debug build. Actual Windows cropped/intrinsically
rotated plus workspace-rotated NoRotate note movement, keyboard focus, cancellation,
undo/redo/save/reopen passed. Independent pypdf/MuPDF checks preserve Contents bytes,
metadata, custom AP/absence, popup linkage/rectangles, all untouched note rectangles,
and underlying page text/pixels at72/144dpi. Numeric saved geometry matches the UI.

One separate preview gap remains: rotating the whole workspace page rotates its
rasterized NoRotate icon, while the saved PDF correctly re-evaluates the flag with
the final intrinsic rotation. Observed preview icon bounds [455,500,16,16] differ
from saved bounds [471,500,16,16] despite correct stored rectangle coordinates.
Evidence: artifacts/comment-page-final-desktop/remaining-rotation-preview-gap.json.
Next cycle must render this preview with native rotation semantics and align hit
bounds/thumbnails accordingly. Do not claim complete annotation appearance parity.

Authoritative record: artifacts/comment-page-verification.json. Copied debug exe:
artifacts/comment-page-final-desktop/Folio.exe, SHA256
9e6bf9a29e91b1fadcdcbf991ee81cff32bb685dcc65e2b00d0bb3cfe05c806d.
Earlier acceptance output/exe is retained separately. Portable0.18 and earlier
packages, original quiz and prior debug checkpoints are unchanged. Owned build and
GUI processes exited. No version bump, commit, publication or package overwrite.
The overall quality goal remains active with this preview correction next.


## Native rotation preview source checkpoint (2026-10-23)

Resolved the preceding measured workspace-rotation gap. PageView and thumbnails
render rotated native pages at their final angle, with inverse raster transforms
inside the existing canonical interaction coordinates. Rotation participates in
request identity, obsolete frames are hidden/disposed, and the existing direct
cache remains for unrotated ordinary pages. NoRotate hit geometry follows the
actual renderer; demo/adapters without native composition retain matching targets.

One focused review found the fallback mismatch and an unmocked native rendering
path in the recovery test harness. Both were corrected with regressions. Windows
acceptance then found a genuine native preview failure after comment replacement:
PDFium can leave a dangling Popup.Parent when copying one page from an edited
multipage source. The validated unique Text.Popup forward link now repairs that
backlink. The exact synthetic acceptance fixture is retained as
`tests/fixtures/native-comments-rotation.pdf`; its native regression failed before
and passes after the correction, including saved popup ownership and pixel equality.

Verification: 670 frontend tests in 99 files; 55 affected native tests in five
binaries covering comments, annotations, forms and engine round trips; production
and Windows debug builds. The previous 428-test native full run remains a prior
baseline, not a fresh full-suite claim. Actual Windows pointer/keyboard moves,
cancellation, focus, undo/redo and save/reopen pass. Before-save and reopened native
raster pixels and full displayed canvas pixels are exactly identical. Both displayed
NoRotate targets are [471,500,16,16] within 0.02pt and agree with independent MuPDF
annotation geometry. Independent checks retain original Contents bytes, metadata,
custom appearance ownership, popup links/rectangles, untouched note rectangles,
and underlying page text/pixels at 72/144dpi.

Acceptance evidence: `artifacts/native-rotation-final-acceptance/` and
`artifacts/native-rotation-verification.json`. The earlier failed runs remain for
diagnosis, including the screenshot framing error where the toolbar overlapped the
page; final captures require the whole page inside the viewport and mask no pixels.
Verified debug executable: `artifacts/native-rotation-verified-desktop/Folio.exe`,
SHA256 `9a8b807026a7e10f5f6bb5e5a9f76c33070c3623e584837a2d021df0e0286f1a`.
Portable 0.18 and earlier packages remain unchanged. This is a source checkpoint,
not a new portable release or a general annotation appearance parity claim.

Next: integrate the source note controls/rotation corrections into a new portable
checkpoint with existing-text, image and recovery acceptance, followed by broader
paragraph compatibility and resource/corpus work. The overall quality goal remains
active; mixed-format paragraph editing, form authoring, conversion and true redaction
still have substantial gaps.

## Portable 0.19 integration and text-rewrite correction (2026-10-23)

The immutable 0.19.0-dev.1 package passed archive checks, native note rotation,
insertion of "this" into the supplied quiz, paragraph positioning, image editing
and missing-original recovery, and offline OCR. The saved rotated-paragraph check
found a real fidelity defect: an untouched native note shrank from 24pt to 20pt
and acquired a generated appearance. Independent rendering detected changes
outside the edited text. Dev.1 is retained as failed integration evidence and is
not an accepted release. The earlier 0.18 portable remains the accepted package.

Single-run, grouped and paragraph text rewrites now restore native note geometry
and appearance ownership from immutable source bytes before publishing candidate
bytes. Annotated form-occurrence editing retains its existing refusal. A copied
0.19.0-dev.2 debug build passes the exact failing Windows workflow and independent
verification, including zero changed pixels outside the paragraph regions.
Evidence: `artifacts/text-edit-comment-acceptance-result.json`.

One focused review found no production defect and requested two coverage additions:
popup ownership in candidate bytes before export, and retained custom appearances
with their resources. Both are added for the three supported rewrite modes at
all four intrinsic page rotations, with original engine and file bytes checked.
The full native regression gate passed: 434 tests across 42 binaries, zero failed,
four existing ignored tests. The 22-test focused suite also passes. Evidence:
`artifacts/text-edit-comment-native-result.json` and its recorded full log.
Dev.2 portable acceptance subsequently passed, as recorded below. One earlier recovery-migration test
failure is retained; isolated, subsequent focused and final full-suite rechecks
passed, but no cause has been established. Do not treat this source checkpoint
as general feature parity.

### Accepted portable 0.19.0-dev.2

The exact optimized package passed Windows and independent PDF checks for native
note movement/rotation, the supplied quiz insertion, paragraph positioning and the
previously failing saved-rotation edit, images/permissions/save/reopen/flatten,
forced-exit recovery without the original PDF or images, and bundled offline OCR.
The quiz retains Calibri12 and has zero changed pixels outside the paragraph.
The saved-rotation edit preserves its untouched comment and surrounding pixels.
Image acceptance retains the documented MuPDF alpha-buffer rounding tolerance;
it does not claim exact pixels for that separate alpha-overlay comparison.

Archive verification matched all 1163 files and 566 dependency license records.
Executable: `artifacts/Folio-v0.19.0-dev.2/Folio.exe`, SHA256
`b5d18bd2454ce0f50f58ca3b32a473e9a39ae971fae3adbc4010b90fd53265bf`.
ZIP: `artifacts/Folio-v0.19.0-dev.2-windows-x64.zip`, SHA256
`d37274087cdcd0315635b01da5511d421fc2579246cf93ee5acf4746cb5c271e`.
Authoritative evidence: `artifacts/portable-0192-verification.json`; owned build and
GUI processes exited (`artifacts/portable-0192-acceptance/cleanup.json`). Original
quiz, earlier accepted packages, failed dev.1, and copied debug checkpoints retain
their recorded hashes. No package overwrite, publication, or commit occurred.

The overall goal remains active. Next priority: reduce manual selection of PDF
text fragments for paragraph editing while retaining uniform formatting, explicit
selection correction, native validation and preview. The actual quiz still needs
three fragments selected, including a split inside the word "database". Preliminary
observations are in `artifacts/next-paragraph-selection-notes.txt`; implementation
has not begun. Mixed-format reflow and broader parity gaps remain open.

## Automatic paragraph suggestions source checkpoint (2026-10-23)

Paragraph editing now starts with a validated suggestion around the clicked text.
Native geometry groups split words and wrapped/centered rows in raw PDF coordinates,
with list, column and spacing boundaries. The existing paragraph baseline still
validates font identity, size, color, ordering, page-copy appearance and permissions.
Suggestion creates no edited source/history. The dialog initializes text and area,
offers Adjust selection, and falls back to manual pieces for uncertain formatting.
Canceled or obsolete suggestions cannot replace current dialog state.

One focused review found partial suggestions beside superscripts/subscripts. The
native regression reproduced an x-only suggestion from x² value; nearby excluded
text on the same visual line now causes manual fallback. Actual quiz acceptance
also found centered mixed instructions split after the first line. Center alignment
now groups those rows before the existing mixed-format refusal. Both failures and
earlier copied binaries remain recorded, not overwritten.

Verification: 675 frontend tests/99files; six final native suggestion tests cover
split-word anchors, cropped quarter turns, boundaries, permissions, stale/bounded
requests, mixed rows, inline baseline shifts and centered paragraphs. 68 related
native text/comment tests passed before the selector-only fix pass. Production
frontend/typecheck and copied Windows debug builds pass. Actual quiz automatically
selects all three question fragments, permits manual adjustment/cancel, and refuses
its centered mixed instructions. Insertion, preview/apply/undo/save/reopen/Find pass;
MuPDF/pypdf confirm Calibri12 and zero changed pixels outside the paragraph. Rotated
paragraph selection/reediting and untouched comment/neighbor preservation also pass.

Evidence: `artifacts/paragraph-suggestion-verification.json`. Runnable source build:
`artifacts/paragraph-suggestion-verified-desktop/Folio.exe`, SHA256
`6e8e0864ef19643005fd5e794fbd6b66b1c8ef4151b42fed4dfd194d0df3bb76`.
All owned jobs exited and original/prior package hashes remain unchanged. The
accepted portable0.19.0-dev.2 remains a separate pre-suggestion checkpoint. No
version bump, publication, commit or parity claim. Suggestions are adjustable
geometric proposals; ambiguous paragraph semantics remain a corpus limitation.

Next: simplify the paragraph dialog after successful suggestion. Actual screenshot
`artifacts/paragraph-suggestion-verified-acceptance/quiz/preview.png` shows the full
piece list plus redundant Check selection above the paragraph editor, pushing the
primary text/area controls down. Preserve explicit adjustment and preview ownership
while putting the selected paragraph first. Broader mixed-format/layout, performance,
forms, conversion and true-redaction gaps remain open; the overarching goal is active.

## Paragraph dialog flow source checkpoint (2026-10-23)

After a validated suggestion, the dialog shows the paragraph editor immediately.
Adjust selection temporarily shows PDF pieces and the original preview. Canceling,
checking the unchanged selection, or returning from a rejected check preserves
the typed draft, area and exact preview candidate. Accepting a different validated
selection replaces them. Preview and Apply remain disabled while choosing pieces;
keyboard focus follows the explicit adjustment/return transitions.

One scoped review found four unsupported test-query options blocking TypeScript
and missing source-switch coverage. The options are removed and late inspection
success/rejection tests now verify old-adapter cleanup and new-source ownership.
Final verification: 684 frontend tests in100files, TypeScript/Vite and Windows
debug build pass. Actual quiz and rotated-PDF acceptance pass, including
adjustment retention, insertion, undo/redo, save/reopen and independent MuPDF/pypdf
checks. Calibri12 and all pixels outside the quiz paragraph remain unchanged;
the rotated edit retains its comment and neighbor geometry. The editor and primary
actions fit tested CSS viewports1280x720,1024x700,800x600 and640x720. This is not a
comprehensive DPI/accessibility audit.

Evidence: `artifacts/paragraph-flow-verification.json`. Test executable:
`artifacts/paragraph-flow-desktop/Folio.exe`, SHA256
`97b02c4210206ec94e726bcdb58577e9a4d024dd0024c6bba3d69e49c84a5918`.
All native implementation hashes match the preceding suggestion checkpoint; no
fresh native suite is claimed for this UI-only change. Owned test processes exited.
Original PDF and older binary/package hashes remain unchanged. Portable0.19.0-dev.2
still predates automatic suggestion and this flow; no version bump or publication.

Next: package these two source milestones into an optimized portable release and
run acceptance against that exact executable, so the everyday test build includes
the simpler paragraph workflow. Mixed formatting and the broader parity gaps
remain open; the overall goal stays active.

## Accepted portable0.20.0-dev.1 (2026-10-23)

Automatic paragraph selection and the text-first dialog are now included in an
optimized portable package. The exact executable passed Windows workflows for
saved-note controls/rotation, the supplied quiz insertion and reversible selection
adjustment, paragraph positioning, reediting after saved rotation, image editing
and protected-document restrictions, recovery without original PDF/image files,
and bundled offline OCR. Independent MuPDF/pypdf checks confirm saved output.
The quiz retains Calibri12 and zero changed pixels outside the paragraph. Notes,
comments and neighboring content remain intact in the checked rotation/edit cases.
Image comparison retains the documented MuPDF alpha-buffer rounding tolerance;
this is not an exact-pixel claim for alpha overlays.

All1166 archive files match the assembled package;566 license records and the
embedded OCR provenance are verified. No private quiz PDF is packaged. Current
launcher resolves to the new executable. Previous packages, source PDFs and copied
debug builds retain their hashes. All owned build/test processes exited.

Executable: `artifacts/Folio-v0.20.0-dev.1/Folio.exe`, SHA256
`726afd0f8c47790195650f4efbfaeb06a983d9c6dd23022611de15ebbbda2240`.
ZIP: `artifacts/Folio-v0.20.0-dev.1-windows-x64.zip`, SHA256
`e068eebd6cbc5a00f3c44f3a19874f8554ef3d6fa945b6aa5c7d39142b7162a0`.
Evidence: `artifacts/portable-020-verification.json`, including prebuild/final
source fingerprints and a proved Cargo.toml line-ending normalization by the build.
The684-test frontend checkpoint and preceding native/review evidence are scoped
explicitly; release metadata was the only source change. No fresh full native run,
publication, commit or Adobe/Foxit parity claim.

Next: make interactive forms usable directly on the page. Inspection confirms
the current Fill forms dialog uses a Field dropdown beside a static preview,
and FormField metadata lacks widget bounds. Establish reliable visible widget
geometry and selection, preserve dirty drafts/shared identity and validate the
actual click/edit/save/reopen workflow. Notes are in
`artifacts/next-form-interaction-notes.txt`; implementation has not begun. Mixed
paragraph typography, large-document performance, true redaction and other
checklist gaps remain open. The overarching goal remains active.

## Interactive form page selection source checkpoint (2026-10-23)

Fill forms now outlines visible widgets in its page preview. Clicking or pressing
Enter/Space selects that field and focuses its value control. Re-selecting the
current field retains a dirty draft; other targets and the list remain unavailable
until Apply or Reset. Hidden/NoView/invisible fields have no page target; visible
read-only fields can be selected for their explanation. The list remains available
when geometry is absent or unusable. Obsolete source/adapter field or raster replies
cannot expose current targets. Native fill validation/shared-source ownership is
unchanged; this does not add main-canvas inline typing.

New native metadata supplies verified rectangles, visibility and NoRotate flags.
The worker converts crop/intrinsic rotation and the preview applies workspace
rotation/clipping. Native regression covers all four source rotations and normal/
NoRotate rectangles. Frontend regressions cover selection, focus, draft/busy
protection, geometry, hidden/invalid bounds and stale responses.694 frontend tests
in101files,23 native form tests/two binaries and production/debug builds pass.
One fresh scoped review found no actionable issue.

Actual Windows acceptance fills text/checkbox/choice/radio fields by page selection,
resets drafts, applies/undoes/redoes, rotates, saves/reopens and uses keyboard/footer
controls at800x600. Independent MuPDF/pypdf verifies field values and shared name
on both pages, retained comments and unchanged pixels outside annotation bounds.
A cyan NoRotate appearance supplies an actual native-raster oracle: its bounds
match the page target at intrinsic90, workspace+90 and reopened180 within raster
rounding. Original source remains unchanged. The first attempt's ambiguous test
locator failure is preserved; exact matching fixed the harness only.

Evidence: `artifacts/form-page-verification.json`. Runnable copied debug build:
`artifacts/form-page-desktop/Folio.exe`, SHA256
`4613fa367a170e655c2c819bae7fd101a4c6b13cf2b9b818658418ba090fd590`.
All owned jobs exited; prior binaries/packages and private quiz retain hashes.
Portable0.20.0-dev.1 remains the earlier immutable package. No version bump,
publication, commit or parity claim. Full screen-reader, dense-overlap and large-form
performance audits remain open.

Next: improve inspection of small fields with form-preview zoom and selected-field
navigation. Actual800x600 screenshot shows the fit-width preview makes form content
small; selection geometry must remain tied to the raster while zooming/scrolling.
Main-canvas inline interaction and the wider form-authoring/compatibility gaps remain
part of the overall goal.

## Form preview zoom and navigation checkpoint (2026-10-23)

Source builds now offer Fit width,1.5×,2× and3× fit-width form previews plus
**Show selected field**. Locating scrolls only the preview; zoom and navigation
preserve selection and unsaved drafts. A same-page raster remains visible while
sharpening, with requests capped at2400px. Source/adapter changes hide obsolete
previews, and superseded/late blob URLs are released.

Six new regressions first failed and then passed; all700 frontend tests across102
files, TypeScript/Vite and copied Windows debug build passed. One scoped review
found no actionable issues. Native code fingerprints are unchanged from the prior
23-test checkpoint; no fresh native-suite result is claimed.

Actual Windows acceptance in `artifacts/form-preview-acceptance-2` passes dirty
draft retention,2400/1800px raster resolution, locating, rotation,800×600 and640×720
resizing, keyboard selection, undo/redo, save and reopen. Independent MuPDF/pypdf
checks confirm shared field values, NoRotate appearance/outline alignment, source
preservation and unchanged pixels outside annotations. Screenshots inspected.
The first acceptance's prior-width ratio assertion was unreliable across layout
changes; preserved evidence and the corrected current-layout geometry check are
recorded. Product source and executable were unchanged between those runs.

Manifest: `artifacts/form-preview-verification.json`. Copied debug executable:
`artifacts/form-preview-desktop/Folio.exe`, SHA256
`7c63bf04fcf9f1f3428e5cce558d1d2a6f141b808ef3400e410003d610ea376e`.
All five tracked helpers/apps exited. Prior packages, binaries and private quiz
retain their hashes. Portable0.20.0-dev.1 is still the earlier package.

Next candidates: main-canvas form interaction and broader existing-paragraph
typography/compatibility. Relative zoom does not establish physical paper scale;
dense-overlap, full screen-reader and large-form performance audits remain open.
The overall Adobe/Foxit quality goal remains active.

## Paragraph font-size source checkpoint (2026-10-23)

Uniform paragraph editing now offers an explicit 1–300 pt font size and reset to
the inspected size. Native glyph metrics, wrapping, baselines, output font size
and reopened validation use that effective size; the existing font program/color
and surrounding-content checks remain in place. Default-size calls preserve the
old API behavior. Invalid size/overflow retains the draft; any size edit releases
an obsolete candidate. New checked selections restore their own original size.

Verification: 709 frontend tests in 102 files; 46 native tests across text_paragraph,
paragraph_suggestion and comment_fidelity; TypeScript/Vite and copied debug build.
Native cases include scaled source matrices, all four intrinsic rotations, embedded
font resizing, missing glyphs, invalid/nonfinite values, 1/300 boundaries and save/reopen.
One scoped review found no correctness defect; both suggested async/selection
coverage additions pass. No fresh whole-native-suite result is claimed.

The Windows workflow previews/applies 18 pt, undoes/redoes, saves/reopens, then
resizes the saved paragraph with intrinsic 90° rotation to 10 pt and saves/reopens/edits again.
Overflow/reset, draft retention, preview invalidation and access at 640×720 pass.
Independent MuPDF/pypdf checks prove saved sizes, font/color, neighbor geometry/style,
native note/source preservation and zero changed pixels outside edited areas.

Two test assumptions were corrected without product changes: an embedded-font fixture's
edit area overlapped its neighbor, and MuPDF's synthesized note icon bounds depended on
page rotation despite identical saved Rect/F. Both failures remain preserved; final
verification compares native PDF data and pixels at matching rotation.

Manifest: `artifacts/paragraph-size-verification.json`; accepted desktop evidence:
`artifacts/paragraph-size-acceptance/result-final.json`. Copied debug executable:
`artifacts/paragraph-size-desktop/Folio.exe`, SHA256
`6baab22bbfb52fcd88a4c76a144df9ce6ff2f175cc803a22e3d36cad76e2ac2f`.
Source fingerprint: `9ae1ac623fa0781db4244fd1a8e790e41759a2fc7fc0277892435353f3763df2`.
All owned jobs exited; prior packages/binaries/private quiz hashes match. Portable 0.20
remains the earlier immutable package. No version bump, publication or parity claim.

Next: paragraph alignment/line spacing and broader format/font compatibility.
Mixed formatting, marked content, unsupported encodings and font substitution remain
outside current paragraph support; refusals preserve original content. Overall goal active.

## Paragraph alignment source checkpoint (2026-10-23)

Uniform paragraph editing now offers Left, Center and Right. Initial alignment is
estimated from multiple distinctly different row widths with a unique shared edge
or center; single-line, equal-width and ambiguous selections default to Left.
Explicit alignment composes with font size and rotation. Changes invalidate old
previews, and canceled selection adjustments retain the draft formatting.

Two review findings were reproduced and fixed: trailing spaces caused valid
previews to be rejected, and differing terminal glyph bearings lost inferred
alignment on re-edit. Layout, inference and automatic paragraph selection now use
consistent measured extents. Trailing spaces remain encoded without affecting
alignment width; containment verifies visible glyph bounds and intended baselines.
Actual Windows testing exposed an additional right-aligned grouping gap, reproduced
in a native regression and corrected before the final acceptance run.

Verification: 712 frontend tests across 102 files; 51 native tests across
paragraph_alignment, text_paragraph, paragraph_suggestion and comment_fidelity;
TypeScript/Vite and copied debug build. No fresh whole-native-suite claim.
Windows acceptance covers centered/right paragraphs at 16 pt, trailing spaces,
preview invalidation, canceled adjustment, 640×720 controls, undo/redo, saved 90°
rotation and save/reopen/re-edit. Independent MuPDF/pypdf checks confirm alignment,
font/size/color, native notes, unchanged neighbors/source and zero pixel changes
outside edited areas. Three screenshots were visually inspected.

Manifest: `artifacts/paragraph-align-verification.json`. Final desktop evidence:
`artifacts/paragraph-align-acceptance-2`. Copied debug executable:
`artifacts/paragraph-align-final-desktop/Folio.exe`, SHA256
`bb534b937c413ffbd2297569a734366431024221447eece1ea493dde7e261788`.
Source fingerprint: `baee810569063cf98c243bb113b8b00a71466035acf02f1410d1df2fbe75ed6a`.
All 13 tracked helpers/apps exited. Earlier failures, prior binaries/packages and
the private quiz retain their evidence/hashes. Portable 0.20 remains unchanged.

Line spacing, justification and broader font/format compatibility remain open.
Alignment inference is geometric rather than stored paragraph metadata; preview
review remains necessary. The overall Adobe/Foxit quality goal remains active.

## Paragraph line-spacing source checkpoint (2026-10-23)

Uniform paragraph editing now offers line spacing from 0.6–3 times the font size,
including single, 1.5 and double spacing. Regular baseline gaps initialize the
control; single/irregular rows default to1.2. Reset restores the inspected value.
Resizing scales spacing proportionally. Explicit spacing affects blank-line
positions and overflow validation, while invalid drafts remain editable. Existing
candidate invalidation and selection-adjustment behavior is preserved.

Verification: 719 frontend tests/102 files, 56 native tests/5 scoped binaries,
TypeScript/Vite and Windows debug build. Native cases cover fragmented/scaled
sources, all intrinsic rotations, regular/unknown spacing, size/alignment,
blank lines, invalid/nonfinite values, boundary rounding and save/reopen/re-edit.
No fresh whole-native-suite claim. Two review findings resolved: the minimum
spacing could fail reselection due to f32 rounding, fixed with the existing0.02pt
geometry tolerance; a reset test needed to actually select different pieces.
The failing regression and initial builds/logs remain preserved.

Actual Windows acceptance passes 16pt double-spaced center alignment, overflow and
draft retention, reset, 640×720 controls, undo/redo, saved90° rotation, manual
selection of wide-spaced rows, then20pt1.5× right alignment and re-edit. Independent
MuPDF/pypdf verifies exact32pt/30pt baseline gaps, alignment, font/color, native
notes, neighbors/source and zero pixel changes outside edited areas.

The supplied private quiz also passes insertion of “this,” automatic three-piece
selection, mixed-format fallback, adjustment/candidate retention, four viewport
sizes, undo/redo, save/reopen and Find. Independent readers confirm Calibri12pt and
zero changed pixels outside the paragraph. Six screenshots inspected. The quiz
remains private acceptance data; it is not a fixture or packaged example.

Manifest: `artifacts/paragraph-spacing-verification.json`. Copied debug executable:
`artifacts/paragraph-spacing-final-desktop/Folio.exe`, SHA256
`3d88b795764d00259e2d034ba6e3e2bb061666e33096bc015a029ce4234f3322`.
Source fingerprint: `062f6a9c6684d0fca8d7badda08cbd29503608267820b341d86fe65c5754bf27`.
All10 tracked helpers/apps exited; previous binaries/packages/private quiz hashes
match. Portable0.20 remains unchanged; these are newer source features.

Remaining gaps: semantic hard/blank-line breaks are not recovered from geometry;
wide spacing may need manual selection, and wide gaps combined with blank lines
can exceed its grouping limit. The quiz exposes excess precision in the inferred
spacing display (1.2200012); display rounding should retain the exact native default.
Next package can consolidate recent form and typography controls. Wider font/format
compatibility, justification and the overall quality objective remain open.

## Portable 0.21 verified checkpoint (2026-10-23)

The local portable 0.21.0-dev.1 package consolidates form page selection, preview
zoom/navigation, and paragraph size/alignment/line spacing. Inferred spacing now
displays at most four decimal places while preserving the exact native default
unless explicitly edited. The quiz displays 1.22 and still retains its original
spacing when the control is untouched or reset.

Verification: 720 frontend tests/102 files, 454 native tests passed with four
explicit opt-in tests ignored, optimized release build, and all eight packaged
Windows workflows with independent MuPDF/pypdf checks. Workflows cover notes,
the supplied quiz, paragraph positioning/rotation, spacing, forms, image editing
and crash recovery, and offline OCR. Eight practical screenshots inspected;
all 11 tracked helpers/apps exited. The archive matches all 1172 packaged files,
includes 566 dependency records, and verifies offline OCR asset provenance.
Private quiz data is excluded; earlier packages and source inputs are preserved.

Manifest: `artifacts/portable-021-verification.json`. Executable:
`artifacts/Folio-v0.21.0-dev.1/Folio.exe`, SHA256
`7caf745e44727887f58835c1cbe4030315886fbe6cafa770078b984eae16bb00`.
ZIP: `artifacts/Folio-v0.21.0-dev.1-windows-x64.zip`, SHA256
`e3de1fab592d233bfa997e8ccbe1ca0e8b389d75c96097fe3a9a5667b2606a82`.
Final production fingerprint:
`92b1e16a5239be09f6bcf622a23218860445aa03b2044e2f06ac01d63768a4ae`.
Only Cargo.toml newline normalization occurred during building. The fingerprint
covers production source and five metadata files, not all distribution inputs.

Native opt-ins not run by this checkpoint: independent OCR fixture generator,
native print cancellation, virtual printer spooling, measured large corpus.
No publication or Adobe/Foxit parity claim. Next existing-text work is explicit
paragraph font substitution; mixed formatting, tagged text, semantic paragraph
break recovery and broader compatibility remain open.

## Explicit paragraph font source checkpoint (2026-10-23)

Uniform paragraph edits now offer an explicit substitute font through the existing
installed-font/import picker. The original PDF font remains the default. Choosing
a font keeps draft text, size, alignment, spacing and area; canceling the picker
keeps an existing candidate. Reset and different selections clear the substitute.
Independent operation leases retain fonts through stale or canceled native previews.

The engine embeds the verified full TrueType program and Unicode map, measures its
glyph advances and ink, then verifies the reopened program hash, text, style,
origins, neighbors, comments and surrounding pixels. Missing original-subset letters
can now be inserted by explicit font choice. Latin/uniform source admission remains
unchanged; mixed formatting, tagged content and shaping remain outside this scope.

Verification: 726 frontend tests/103 files plus six focused font tests after adding
one pending-reset/rejection case; final typecheck, Vite and copied debug build.
59 native tests across six binaries pass. Scoped review found no actionable issues.
Windows acceptance covers native font import, picker cancellation, formatting,
640×720 controls, undo/redo, saved 90° rotation, re-edit without the original font
file, save/reopen and Find. MuPDF/pypdf confirm exact embedded font bytes, 16pt size,
24pt baseline gaps, right alignment, unchanged neighbor/native note and zero pixel
changes outside edited areas. Four screenshots inspected; all five owned jobs exited.

Test-only issues were diagnosed and retained as evidence: a shared native registry
race, unsupported Testing Library option, missing font-dialog title in the desktop
helper, and an independent verifier expecting a family name instead of the existing
embedder's Folio+hash resource name. No product changes followed the reviewed build.

Manifest: `artifacts/paragraph-font-verification.json`. Accepted evidence:
`artifacts/paragraph-font-acceptance-2/result-verified.json`. Copied executable:
`artifacts/paragraph-font-desktop/Folio.exe`, SHA256
`34e988e21896706fa6eae728a4f20cbc5fb927897e5a79c038d0063d81e78105`.
Production fingerprint:
`d966c1222b35b8df9e9bf33539effef6c0f084186661ba6a09e3a724ed393f30`.
Portable 0.21 and older packages/private inputs remain unchanged. This newer source
checkpoint is not a new portable release. Justification, broader compatibility and
the overall Adobe/Foxit quality objective remain open at that checkpoint.

## Paragraph justification source checkpoint (2026-10-23)

Uniform paragraphs now support Justify alongside Left, Center and Right. Only
soft-wrapped lines expand interior word-space groups; final, hard-break and
single-word lines remain natural. Original and explicit substitute fonts retain
their encoding, with measured glyph advances and ink including negative bearings.
Saved paragraphs can infer Justify when multiple rows show uniform positive gap
expansion. One review finding was reproduced and fixed: mixed natural/expanded
gaps no longer change the default re-edit alignment to Justify.

Verification: 729 frontend tests/103 files, 48 supplemental focused tests after one
additional font-composition case, final typecheck, Vite and copied debug build;
64 native tests across seven paragraph/comment binaries. Actual Windows acceptance
covers hard breaks, narrow controls, undo/redo, overflow with retained draft,
enlargement, imported font, size/spacing, intrinsic 90-degree rotation and reopened
alignment inference. Five screenshots inspected. MuPDF/pypdf confirm Unicode;
fontTools metrics independently confirm equal expanded word gaps, natural final
lines, ink extents and baseline distances. Font bytes, neighbor and native note
survive; pixels outside edited areas are unchanged. All six tracked jobs exited.

The independent verifier required explicit UTF-8 JSON decoding on Windows and
baseline grouping for MuPDF's segmented justified rows. Original failure evidence
is retained; verification reran on unchanged saved PDFs and the same binary.
Manifest: `artifacts/paragraph-justify-verification.json`. Accepted result:
`artifacts/paragraph-justify-acceptance-2/result-verified.json`. Executable:
`artifacts/paragraph-justify-final-desktop/Folio.exe`, SHA256
`b249832c13029bfd3723e3539af389000166e1c0970629e554f38356975feb82`.
Production fingerprint:
`ddbba4731e08c035a26f7077d898b1e2209f0b3df34d8ba94162bda6be8cbf38`.

Portable packages and private inputs remain unchanged. This is a source/debug
checkpoint. Mixed formatting, tagged content, semantic hard-break/edge-whitespace
reconstruction and broader compatibility remain open. Next cycle checks the
existing large-document performance harness; no parity or 8 GB hardware claim.

## Export memory and Windows publication checkpoint (2026-10-23)

Complete for the final combined source/debug build. Six fresh release corpus runs
pass. Scan export peak private memory fell from 652.46–652.73 to 524.38–524.95 MiB
after releasing superseded buffers/documents before subsequent serialization and
protection. Peak working set fell from about 555 to 497 MiB. Final scan export median
was slower (270 to 535 ms); timing variation is retained without a speed claim.

Repeated full-suite Windows error 5 failures were traced to final publication and
reproduced with a controlled destination lock. A bounded retry now reuses the same
synced temporary, retaining atomic replacement and permanent-failure reporting.
Transient lock, persistent lock and read-only destination checks pass; original
image rotation assertions remain. The original external lock owner is unidentified.

Final verification: 465 native tests passed, four ignored; the large-corpus opt-in
ran separately six times. Fresh typecheck/Vite/debug build and actual Windows
paragraph/font/justification/undo/save/reopen acceptance pass. Independent readers,
font metrics and pixel comparison confirm output fidelity. Five screenshots
inspected; all ten tracked owned processes exited. Two scoped reviews found no
actionable issues. The unchanged frontend retains the prior 729 full plus 48 focused
test evidence. Printing opt-ins and independent OCR fixture generation were not run.

Manifest: `artifacts/corpus-current-20261023/verification.json`. Executable:
`artifacts/corpus-current-20261023/desktop-build/Folio.exe`, SHA256
`0f1602e1ce9af24cf8fd23a00c6798c009cc9535e1844f670e7f98fbbb1c53e8`.
Production fingerprint:
`6ba3c2212f8df1d5414ec3a4c17f3c60833fc685cbb82a4c31ef5cf849d92ff4`.
[Corpus report](corpus/2026-10-23-source.md) distinguishes the prior portable UI
baseline from the final debug acceptance and records timing/coverage limitations.
Earlier packages and private inputs are unchanged. The overall goal remains active;
broader existing-text compatibility and semantic re-edit fidelity are next candidates.

## Faithful paragraph re-edit checkpoint (2026-10-23 local)

Complete for supported Folio-created uniform paragraph edits. Save/reopen now
retains entered hard breaks, blank lines including their spaces, edge spaces,
the chosen area, alignment and line spacing. Automatic suggestion can recover the
complete paragraph from a visible row below a blank line. Partial selections and
foreign PDFs without valid hints continue using geometric inference.

Bounded page-local records store hashes, break counts and geometry, never a second
copy of paragraph words. Restoration validates actual operators, font/style,
effective text state, glyph coordinates and reproduced layout. Rotation, page
duplication/reorder and protected export retain settings. Limits remain 64 rows
per remembered paragraph, 64 records/page and 512 KiB; older hints can be evicted.

Three P2 review findings were reproduced and fixed: refreshed untrusted glyph
coordinates no longer authorize different character spacing; overlapping records
cannot choose a paragraph by JSON order; space-only hard lines roundtrip in original
and substitute fonts without relaxing foreign-PDF admission. Review and resolution:
`artifacts/paragraph-reedit-review/`. No second review round was requested.

Final native gate: 68 passing tests across eight suites, plus a supplemental
protected Unicode/rotation/duplicate/page-reorder check after expanding that case.
Fresh typecheck/Vite/debug build and actual Windows acceptance pass. MuPDF/pypdf
confirm exact pixel and glyph-geometry identity for two no-op re-edits (original and
substituted font, including rotation), Unicode/font bytes, native note/neighbor
preservation, and unchanged pixels outside the first edit area. Five screenshots
inspected; all nine owned jobs/apps exited. A one-rule CSS fix prevents a long
embedded-font name from pushing the form into its preview, verified by desktop
column separation and the final screenshot. No frontend behavior code changed;
the full frontend suite and full native suite were not repeated for this checkpoint.

Manifest: `artifacts/paragraph-reedit-verified-20261023/verification.json`.
Executable: `artifacts/paragraph-reedit-verified-20261023/desktop-build/Folio.exe`.
SHA256: `47f9c8083558680826a68695207976385855606b5947910b8559d19e18cf699e`.
Production fingerprint:
`3b7741c18fc8840e970237663dbd2a818326e86f5488785e69226f8244305a90`.
Its scope remains production source plus five metadata files, not every distribution
input. Earlier packages, accepted executables and the private quiz remain unchanged.

This source/debug checkpoint does not infer missing author intent in arbitrary PDFs.
Mixed formatting, tagged content, shaping, broader font compatibility and the overall
quality goal remain open. The UI still exposes some technical font-resource names;
they now wrap correctly, but friendly font naming remains a usability follow-up.

## Readable embedded-font labels checkpoint (2026-10-23 local)

Complete for already verified embedded TrueType fonts. Existing-text, group and
paragraph dialogs show the embedded full name, including after save/reopen and
font-registry release. Raw PDF names, resource/program identities, mappings and
edit eligibility remain unchanged. Missing or unusable names retain the raw-name
fallback; standard fonts retain familiar names. Nested-form font support remains
at its existing boundary. This resolves the friendly-name follow-up above.

The picker and embedded label path share bounded name decoding and reject blank,
control/directional and malformed UTF-16 records. A scoped review found one P3
odd-length UTF-16 truncation bug, reproduced then fixed; later valid localized
names remain eligible. No second review round. Nonblocking coverage gaps and
Unicode separator display policy remain recorded in `artifacts/font-label-review/`.

Verification: 733 frontend tests in 103 files, 89 native integration tests before
the review fix, then two unit and ten integration executions after it. Typecheck,
Vite and debug build pass. Actual Windows save/reopen confirms readable labels;
MuPDF/pypdf confirm exact pixel and glyph identity for two no-op re-edits, Unicode
and font bytes, native comment/neighbor preservation, and unchanged pixels outside
the first edit area. Four screenshots inspected, all three owned processes closed.
The full native suite, large corpus, physical 8 GB machine and print opt-ins were
not rerun for this checkpoint.

Manifest: `artifacts/font-label-20261023/verification.json`.
Executable: `artifacts/font-label-20261023/desktop-build/Folio.exe`.
SHA256: `bba4a9d18ce0a4f97b3f94a7cf9bb3b1be3a504dac503101cc477b7f7f322b29`.
Production fingerprint:
`9b2c11a3a71673698b3fd1daf946818e17ffd1316971061716d4411ff2b1bbb0`.
Earlier packages, accepted executables and the supplied private quiz remain
unchanged. This is a source/debug checkpoint, not a new portable release.
The overall quality goal remains active; broader existing-text compatibility,
mixed formatting, tagging and shaping remain open.

## Uniform paragraph color checkpoint (2026-10-23 local)

Complete for supported uniform paragraphs. Text color shows the current RGB value;
an explicit color choice and Use original color invalidate the preview. New checked
membership resets the color draft; cancelling adjustment preserves it. Font reset
retains color. Requests omit unchanged color, and native validation confirms the
requested replacement color while retaining neighbor, glyph and outside-area pixel
checks. Existing paragraph memory binds actual run color and retains it on re-edit.

Verification: 57 native tests across seven suites, 739 frontend tests across 104
files, plus four focused tests after correcting a test-only type error. The full
frontend run initially caught an existing clipboard test selecting an empty layer
before asynchronous extraction; it now waits for the text. Production copy code
was unchanged. One scoped review found no actionable color defect. Its earlier
failure snapshot and the subsequent results are reconciled in
`artifacts/paragraph-color-review/acceptance-notes.md`.

Actual Windows edit/reset, original/substitute font, undo/redo, save/reopen, rotation
and narrow-window checks pass. MuPDF/pypdf confirm blue/purple output values,
unchanged neighbor spans, comment and embedded font, identical pixels/glyphs for
two no-op re-edits, and exact original-page restoration after Undo. Screenshot
inspection prompted a color-swatch height fix; the final typecheck/Vite/debug build
and complete desktop acceptance include that CSS and a height assertion. Four final
screenshots inspected. All eight owned jobs/apps exited. Earlier packages, accepted
executables, the intermediate color executable and private quiz remain unchanged.

Manifest: `artifacts/paragraph-color-verified-20261023/verification.json`.
Executable: `artifacts/paragraph-color-verified-20261023/desktop-build/Folio.exe`.
SHA256: `35e217fefbf8ebb031b9d8e6044c58e0107f405e1a3e0d86f10a8d08341a4481`.
Production fingerprint:
`11dee4374b00d6ce46797b15e89361844c9ecffe2942459032d8b158eefdb53a`.

This remains a source/debug checkpoint, with opaque RGB and existing uniform
paragraph admission. It does not establish wider color-space fidelity or add
mixed-format/transparency support. Full native/large-corpus, print opt-ins and
physical 8 GB hardware gates were not repeated. Overall parity remains unproven;
broader existing-text compatibility and document workflows remain open.

## Embedded form fonts and resource preservation checkpoint (2026-10-23 local)

Supported nested/shared form occurrences now reuse verified embedded simple
TrueType and Identity-H CIDFontType2 fonts for bounded Latin text, including
precomposed accents. The dialog shows the readable embedded name and explains
subset limits and unavailable substitution. Encoded source bytes are bounded and
decoded through the proof tied to the actual native font program. Replacement
uses that proof's encoding; the isolation no-op retains original bytes. The
existing glyph, raster, clipping-box, neighbor and source-immutability checks stay
in force. Grouping, substitution and paragraph editing inside forms remain open.

A regression exposed an independent PDFium import defect: legal resource names
First/Prev/Parent retain source object IDs after native page copy. Saving could
lose content. A bounded source-graph restoration now repairs affected page
resources before loading imported pages or adding overlays. It preserves resource
names, stream bytes and intra-page aliases. Normal pages avoid the extra output
save/reload. A scoped review found obsolete imported graphs doubling intermediate
output size; a reproduced 64 KiB budget regression drove bounded reachability
pruning. Resources used by other pages/annotations are retained. An indirect
page-tree type guard and duplicate error prefix were also corrected with failing
regressions first. Review and response: `artifacts/embedded-form-review/`.

Verification: full native suite 488 passed, four existing opt-in ignores; 740
frontend tests across 104 files; TypeScript, Vite and debug build passed. Native
coverage includes both encodings and all four rotations, malformed/ambiguous
maps, missing glyphs, raw CID truncation, stale selections and overflow; resource
names at page/nested/font scope, unique/shared forms, reordered/duplicated pages,
flattened/editable overlays, alias identity, cycles, inherited resources and
bounded intermediate output. Owned Windows checks cover both encodings, draft
retention on missing glyphs, undo/redo, save/reopen, re-edit and narrow dialogs.
MuPDF/pypdf confirm reference pixels/glyph geometry and original font programs,
unchanged other occurrences/pages, and exact original restoration after Undo or
re-edit. Four screenshots inspected; owned build/test processes closed.

Manifest: `artifacts/embedded-form-20261023/verification.json`.
Executable: `artifacts/embedded-form-20261023/desktop-build/Folio.exe`.
SHA256: `e0035f44a142463f53ff4fae6b5fec076f4ebaad2fc6b773c82ea6cc1ab13a72`.
Production fingerprint:
`b1af723c78ae07430d2b504ea415ecd661e5f4729558b9a52627c68879e6fd5c`.

Earlier packages/executables and the private quiz remain unchanged. This is a
source/debug checkpoint; overall Adobe/Foxit parity remains unproven. Form
admission still requires the existing text-only grammar, positive transforms,
verified Latin mappings and no tags/layers/source annotations/clipping. Resource
graphs exceeding bounds or referring to document page trees are refused. Large
corpus, opt-in OCR fixture generation/printing and physical 8 GB hardware gates
were not repeated.

## Explicit form font substitution checkpoint (2026-10-23 local)

Supported shared/nested form occurrences can now choose an installed or imported
font when the original embedded subset lacks a character. The existing chooser
previews the draft; Apply changes embeds the complete chosen program in the
selected private resource chain. Other copies retain their original font and
text. Size, color and baseline remain unchanged. Same-text font changes, reset,
cancel and retry after a layout refusal retain the expected draft/history behavior.
Reopening and re-editing use the embedded program without the imported file or
temporary registry entry.

Native validation binds the selected result to the actual chosen font-program
hash and retains all unchanged-run, resource-scope, bounds and pixel checks.
Last-active Tf selection, inherited leaf resources, same-name alias collisions,
neighboring text and a selected parent with inherited children have regressions.
Choosing the current program again reuses its verified encoding when possible.
An obsolete alias is removed only from a childless node with no remaining Tf
references; descendant-bearing nodes retain aliases conservatively.

Verification: full native suite **492 passed**, four existing opt-in ignores;
**749 frontend tests across 106 files**; TypeScript, Vite and Windows debug build
passed. The initial frontend run found an outdated expectation hiding an allowed
chooser; its test now matches the capability. The scoped review found no confirmed
actionable defects. Added review-followup tests cover a rejected substitute retry
and font release after abandoned asynchronous rejection.

Actual Windows checks pass for simple and Identity-H CID fonts: missing-glyph
error/draft, chooser cancel/reset, real import and preview, failed substitute retry,
640×720 controls, undo/redo, save/reopen and re-edit after the imported font file was
renamed and its registry entry was confirmed absent. MuPDF, pypdf and fontTools
verify eight native rotation/encoding outputs plus both desktop flows: exact chosen
program and glyph IDs, correct stored widths and baseline/size/color, untouched
shared copies/pages, unchanged outside-area pixels and exact Undo restoration.
MuPDF models observed integer-width extraction rounding; exact fractional PDF
widths are checked independently. pypdf omits the original inherited-resource leaf
text in these fixtures; MuPDF verifies all original/neighbor glyphs and pixels.
Four screenshots inspected; all three owned process records closed.

Manifest: `artifacts/form-font-20261023/verification.json`.
Executable: `artifacts/form-font-20261023/desktop-build/Folio.exe`.
SHA256: `4bca2acbd2086c0581df12a777fbcd915b15df695988fbb18da29208d4acdc55`.
Production fingerprint:
`2f3d7be421fe3bb3a5d21a99495b270d613884f38c302f773b5090cb22d1323a`.

Source/debug checkpoint only; prior executables/packages and the private quiz are
preserved. Original-program reuse under alternative/conflicting original mappings
and repeated switching among distinct fonts in a parent with inherited descendants
remain explicit coverage gaps. No general no-growth claim is made for retained
aliases. Latin/text-only form admission remains bounded; grouping and paragraph
editing inside forms are unsupported. Large corpus, opt-in printing and physical
8 GB hardware gates were not rerun. Overall Adobe/Foxit parity remains unproven.

## Affine shared-form text checkpoint (2026-10-23 local)

Supported text inside shared/nested forms now retains bounded rotations, shears,
reflections and scaling during edits, including explicit font substitution. The
existing dialog edits the selected occurrence; original angle/transform and other
copies remain intact. This removes the prior positive-axis-only restriction.

Each ancestor BBox stays in its own coordinates with the transform fixed at form
entry. All four native rotated text-bound corners are checked against each box,
using a full inverse and page-space per-edge tolerance. Published matrices remain
unchanged. The conditioning rule generalizes the old minimum axis scale through
the minimum singular value; a reproduced arithmetic regression prevented a new
raw-determinant cutoff from rejecting previously supported compensated small scales.

Verification: **501 native tests passed**, four existing opt-in ignores, across
52 result summaries. Frontend source/dependencies are unchanged; the preceding
749-test result is retained explicitly, not claimed as a fresh run. Fresh
TypeScript/Vite/debug build passed. Native tests cover seven transform arrangements
at all four page rotations with crop offsets, no-op/longer/shorter/repeated edits,
embedded encodings/substitution, ancestor/leaf clipping, invalid/composed transforms
and vertical growth into another occurrence. MuPDF/pypdf/fontTools independently
verify **92 authored reference outputs and eight font substitutions**, including
exact pixels/glyph data, original transforms, font programs/IDs/widths, substituted
character positions and unchanged copies/pages/outside-area pixels.

Five actual Windows workflows pass: selecting transformed hit targets, editing,
undo/redo, save/reopen and restoration for rotated, mirrored, text-rotated and
composed cases; and missing-glyph font import/substitution in a sheared CID
occurrence on a rotated page. Re-edit succeeds after removing access to the font
file and confirming its registry release. Independent desktop checks pass, six
screenshots were inspected, and all three owned process records are closed.
The scoped review found no demonstrated defects; its additional tolerance-boundary,
small-scale native and branch-specific clipping coverage opportunities remain
explicit in `artifacts/form-affine-review/acceptance-notes.md`.

Manifest: `artifacts/form-affine-20261023/verification.json`.
Executable: `artifacts/form-affine-20261023/desktop-build/Folio.exe`.
SHA256: `b95a6755d3346479686acd6757d56403d684b4d42853fc7d99619d54387439a6`.
Production fingerprint:
`137ce62f0313e320184944b7cb6fb22a56b848f2a1834e3e3a4b97d33bd60d97`.

Source/debug checkpoint only. Prior executables/packages and the private quiz
remain unchanged. Existing verified Latin/text-only grammar and refusal of source
tags/layers/annotations, unsupported clips and text states remain. Hit targets and
collision checks still use conservative page-axis envelopes; no transform controls
or grouping/paragraph editing inside forms are added. Large-corpus/physical 8 GB/
print opt-ins were not rerun. Overall parity remains unproven.

Next observed usability issue: the ten-tab Windows screenshot leaves the selected
last tab mostly outside the visible strip after resizing. Reproduce and correct
active-tab visibility without disturbing per-tab document state or editor focus.

## Active document tab visibility checkpoint (2026-10-23 local)

Opening, switching and closing documents and resizing the window now reveal the
active tab wrapper, including its close button. The hook measures actual flex
geometry and adjusts only the strip's horizontal scroll. It observes strip/tab
size changes, cleans up old callbacks and leaves intentional manual scrolling
alone during ordinary edits. Oversized tabs align at their start. Existing
ellipsis, keyboard behavior and per-document state remain intact.

Fresh verification: **752 frontend tests in 107 files**, TypeScript, Vite and
Windows debug build pass. Nine real-browser flows cover narrow/wide layouts,
keyboard/programmatic selection, inactive and active close, last close/reopen,
oversized tabs, manual scroll and editor focus/draft/page-scroll preservation.
Visibility is rechecked after layout settles. Seven Windows workflows pass with
thirteen actual PDFs, including independent undo/redo/zoom and saving/reopening
a text edit. MuPDF reads the saved text; source hashes remain unchanged. Native
source/dependencies match the preceding checkpoint, so its **501 native tests**
are retained explicitly rather than reported as rerun.

Scoped review found no confirmed defects. Its lifecycle/layout coverage notes
were addressed in the browser script; actual recovery restore was not repeated.
Three screenshots were inspected and all five owned process records are closed.
The thread-owned failed preview tab was closed. Earlier executables/packages and
the private quiz are unchanged.

Manifest: `artifacts/tab-visibility-20261023/verification.json`.
Executable: `artifacts/tab-visibility-20261023/desktop-build/Folio.exe`.
SHA256: `c02568e2aeab5b5b8cc119ad9c5bda7e526daca33dd9208706d5f4414e6f6160`.
Production fingerprint:
`c65bb5035a87dc01cce1b1d8832af8672a0c65a0081e955fb281a7078c14fe81`.

Source/debug checkpoint only; overall Adobe/Foxit parity remains unproven. Large
corpus, physical 8 GB and print gates were not rerun for this frontend-only fix.
The initial browser rerun exposed stale Vite source; restarting the owned server
and checking served source resolved that harness issue. Evidence is preserved.

Next observed usability issue: the existing <=850px layout hides properties,
including the focused text editor. This checkpoint tests narrow tab visibility
at 640px and editor focus at 1100px. A subsequent responsive-editing pass should
keep properties reachable and drafts usable at narrow widths.

## Responsive editing properties checkpoint (2026-10-23 local)

At widths <=850px, Properties is now a collapsible bottom panel instead of being
hidden. Selecting an object or choosing Draw/Text area opens its controls; readers
can collapse the panel to recover page space. Wide windows retain the sidebar.
The same editor subtree remains mounted through layout changes, preserving draft,
focus and selection. Controls scroll independently, the toggle has an accessible
label/state/target, and page navigation sits above the panel. Returning to a tool
or object resets a previous manual collapse; ordinary updates within that context
preserve the user's choice. This last behavior fixes a reproduced P2 review finding.

Fresh verification: **756 frontend tests / 108 files**, TypeScript/Vite and debug
build pass. Eight browser and eight Windows WebView workflows cover 1280x900,
640x720 and 480x640 layouts, keyboard collapse/expand, last-control reachability,
page-navigation overlap, new text/comments, undo/redo, tool re-entry, and saving
and reopening. Synthetic composition events retain the draft/DOM across resizing;
actual Windows IME behavior is not claimed. Browser checks also cover tab switching,
selection range preservation and window overflow. Native source/dependencies are
unchanged by hash; the preceding **501 native tests** are explicitly retained.

MuPDF independently extracts both saved text edits and the comment, retains the
original page text, and confirms identical text/pixels on the untouched second
page. Source bytes, the private quiz and prior executables/packages are unchanged.
Three final Windows screenshots were inspected. All nine owned process records
and the thread-owned failed preview tab were closed. The intermediate pre-review
build is preserved separately from the final corrected build.

Manifest: `artifacts/responsive-properties-verified-20261023/verification.json`.
Executable: `artifacts/responsive-properties-verified-20261023/desktop-build/Folio.exe`.
SHA256: `4ddea3909aef9d3f41647bb35e772b6421fae8e0973a62572342ab2f1fb6c759`.
Production fingerprint:
`57bfc868121681cf02217c6b5aeb6e7b5879a35c3f6d5a894c756618b4a6794e`.

Source/debug checkpoint only. Original-PDF text dialogs are unchanged; this cycle
improves overlay properties and page/review controls. Physical DPI, general mobile
usability, large corpus, physical 8 GB and print gates were not rerun. Overall
Adobe/Foxit parity remains unproven. The next editing compatibility assessment
should return to mixed-format paragraphs: uniform paragraphs remain supported,
but mixed fonts/sizes/colors are still a material everyday-editing gap. Inspect
the current parsing/layout/selection invariants before choosing an implementation.

## Mixed-paragraph model milestone (2026-10-23 local; feature incomplete)

Returned to the core existing-PDF editing gap. Three authored PDFs isolate mixed
font, size and color changes; native inspection rejects each combined paragraph
with the uniform-format message while accepting all nine pieces individually.
The unchanged private quiz has six MuPDF text styles, two mixed geometric blocks
and one vector drawing. These are inventory facts, not paragraph eligibility or
proof of safe highlighted-text reflow. No private text was copied into fixtures.

The full implementation plan is `superpowers/plans/2026-10-23-mixed-paragraphs.md`.
Native admission, resource selection, layout, output verification and re-edit hints
all assume one style today. The plan retains the full mixed-format objective and
separates an explicit attributed editing model, verified native spans/resources,
mixed layout/publication, independently checked metadata, and the styled editor UI.
Graphics/highlighting compatibility remains a separate fidelity requirement.

The internal attributed model is implemented in `src/editor/styled-paragraph.ts`.
It carries ordered text/style-ID runs, preserves unaffected formatting through
explicit UTF-16 range edits, uses deterministic typing-style inheritance, supports
range formatting/mixed-state queries, and owns frozen snapshots for undo. It
coalesces equal adjacent styles, preserves hard breaks and Unicode, validates
grapheme boundaries, and bounds the source palette and logical draft. Native
font/encoding admission is explicitly not established by these IDs.

Review caught valid CRLF pastes rejected before normalization; a failing regression
and corrected raw/normalized limits resolve it. An empty typing-style restoration
defect was also reproduced and corrected. Unicode seam tests require atomic
rejection of incompatible style joins, and a caret helper snaps positions after
successful accent/ZWJ/regional-indicator joins. Deserialized snapshots must pass
through the constructor. These contracts are prerequisites for UI integration.

Verification: **773 frontend tests / 109 files** passed, including 17 model tests.
Then findLast was replaced with equivalent reverse/find for the project's ES2022
target; all 17 model tests and typecheck passed again. Native source/dependencies
and every preceding production file are unchanged by hash. The previous 501-test
native result is retained; this cycle's native work is diagnostic inspection only.
No new desktop executable was produced for unconnected model code. The last runnable
checkpoint remains `artifacts/responsive-properties-verified-20261023/desktop-build/Folio.exe`.
All prior executable/package and private quiz hashes remain intact.

Manifest: `artifacts/mixed-paragraph-model-20261023/verification.json`.
Production fingerprint:
`f83f1bc56c136cf7c3c4bab5122a6bd7d8ec5e36408b3cbac36c747cea5ad298`.
Review response: `artifacts/mixed-paragraph-model-review/acceptance-notes.md`.

**Still incomplete:** native mixed inspection/palette binding, per-style wrapping
and publishing, faithful save/re-edit metadata, styled UI/IME integration and
end-to-end output/Windows acceptance. The app continues to refuse mixed-format
paragraphs. Next work is native inspection using verified per-member resources
and logical spans, without exposing a mixed selection to the old uniform caller.
Overall Adobe/Foxit parity remains unproven and the goal remains active.

## Native mixed-paragraph inspection milestone (2026-10-23 local; feature incomplete)

The engine now has a separate read-only `inspect_styled_paragraph` Rust API. It
returns logical attributed runs and a palette bound to verified source font
resources, effective sizes, and colors. Adjacent equal styles coalesce; inserted
separators have explicit provenance. Font aliases can share a style only when they
refer to the same verified resource; equal display names alone do not merge fonts.
Standard and embedded fonts, intrinsic rotations, cropping, and equivalent scaling
have focused evidence. Existing uniform callers retain their original path.

Review found that a later large piece on a line could make a valid paragraph fail
the spacing check. A failing regression confirmed it; admission now uses both
complete contiguous rows' maximum sizes. Another regression corrected inferred
word spaces being suppressed by a larger first row. Tight/excessive spacing remains
rejected. Boundary checks accept 64 pieces/4096 bytes and refuse 65/4097 without
truncation or source mutation.

Verification: the full native suite passed **509 tests, four ignored, 53 summaries**
before the final mixed-only row-size correction. The corrected source passed
**44 focused tests**, including ten mixed inspection tests and 34 existing uniform
paragraph/alignment/spacing/suggestion tests. These are separate evidence snapshots,
not a claim that the final source had another complete native run. MuPDF agrees
with native visible characters, fonts, effective sizes, and colors on all three
authored font/size/color sample PDFs. Source bytes, private quiz, prior executables,
and packages retain their recorded hashes. Frontend source is unchanged this cycle.

Manifest: `artifacts/mixed-paragraph-inspection-20261023/verification.json`.
Production fingerprint:
`797298e416c760a78cf986c993df98bdd580f79612c6fbc5fe82737b7f00597a`.
Review response: `artifacts/mixed-paragraph-inspection-review/acceptance-notes.md`.
The full native process and final focused test/build commands have exited.

**Still incomplete:** this API has no Tauri command or UI integration. Copy raster
equality and read-only source invariance do not prove mixed no-op encoding or saved
output equivalence. Suggested bounds still use em estimates; actual mixed-line
ascent/descent, unusual fonts, and crop edges need publication-stage verification.
Expanded fragment limits, inherited/malformed resources, mixed publication and
faithful re-edit metadata remain future work. The last runnable GUI remains the
responsive-properties checkpoint; no replacement executable was packaged here.
Next: mixed-style word wrapping and measured line boxes, then verified publication.
The overall Adobe/Foxit objective remains active.

## Native mixed-paragraph layout stage (2026-10-23 local; publication incomplete)

Added a read-only, source-bound layout staging API. It re-inspects the immutable
selection and validates expected text/style IDs before measuring source font
advances, ascent/descent and glyph ink. Words remain whole across formatting
changes. The deterministic kernel retains spaces and hard breaks, accounts for
negative bearings and tall/descending glyphs, and supports left/center/right and
soft-wrap-only justification. An interword space group gets one expansion even
when it crosses multiple styles. Blank rows retain break-style metrics. Minimum
leading uses both adjacent rows so automatic line boxes do not overlap.

A regression exposed the first hard row's larger font leaking into later soft
rows' heights. The corrected kernel uses each actual row's styles. Review found
no remaining concrete correctness defects. Added coverage exercises adversarial
later negative bearings plus earlier right overhangs, leading/final blank rows,
tall trailing spaces, UTF-8 byte boundaries, 64/65 styles and 4096 fragments.

Verification: **130 native tests passed, three ignored** (all library tests plus
mixed inspection, mixed layout, and uniform paragraph integration). Three later
review-coverage additions brought the kernel to eleven tests, all passing; no
production source changed after the 130-test run or review. This is not a complete
native integration-suite rerun. Frontend source is unchanged and its prior result
is retained. No GUI build or Windows interaction acceptance was needed for this
unconnected staging API.

**48 independent diagnostic PDF cases passed**: three drafts × four alignments ×
four intrinsic rotations. A separate pypdf fixture writer emits the planned
fragments, and MuPDF checks visible text/font/size/color/origin and raster ink
inside the requested area at 2× scale. Left/justified images were visually checked.
These outputs prove layout geometry on controlled standard-font fixtures, not
Folio publication, source/annotation preservation, or save/re-edit behavior.
Real embedded subset layout and missing-glyph refusal have native test evidence.

Manifest: `artifacts/mixed-paragraph-layout-20261023/verification.json`.
Production fingerprint:
`9700272a29f817726ce57368573dd71f41d052ae339dba7f3e624f6581653610`.
Plan: `superpowers/plans/2026-10-23-mixed-paragraph-layout.md`.
Review response: `artifacts/mixed-paragraph-layout-review/acceptance-notes.md`.
Prior package/executable and private quiz hashes remain intact. All owned test
commands and the review completed. The GUI executable remains the responsive
properties checkpoint; no mixed editing command is exposed.

**Next:** connect native publication to the verified source resources and planned
fragments, prove emitted encoding/style/glyph geometry after reopening, preserve
surrounding pixels and comments, and add explicit per-style overrides. Versioned
faithful memory, expanded source/output fragment limits, styled UI and Windows
acceptance still follow. Milestone 4 and the full Adobe/Foxit goal remain open.

## Native mixed source-font publication stage (2026-10-23 local; GUI incomplete)

Mixed paragraphs can now be emitted through a native staging preview API and
exported as PDFs. The writer retains each verified source resource key and normalizes
effective sizes into explicit fragment matrices. Selected original shows become
cursor-only advances; root graphics state is isolated once. It reopens the result
before returning an edited handle and verifies remaining text/glyphs, fragment
text/font/program/proof/color/size/matrix, visible character origins from verified
advances, and tight glyph ink inside the area. Neighbor/graphics refusals, native
comments, outside-change-area pixels, policy/credentials and original-path guards
remain active. The uniform publisher has no behavior changes in this cycle.

Expanded tests reproduced PDFium returning empty object text for an encoded
space-only style fragment. The narrow correction recognizes only writer-owned
ASCII-space fragments while retaining all independent style/state/position checks;
foreign empty source objects remain refused. A separate scaled repeat failure was
an authored fixture with an incorrect matrix translation, corrected before its
repeat loop was exercised. Review has no unresolved correctness findings.

Verification: **47 focused native tests pass** across comments, mixed inspection,
layout/publication and uniform paragraphs. Final publication coverage has **eight
passing tests**, adding actual font-resource aliases/distinct same-name resources,
relative unselected text after selected TJ/Tj with character/word spacing, and
embedded output export after closing the original source. Coverage includes all
rotations, notes, save/reopen, missing glyphs, whitespace and blank lines, protected
rights/passwords, original-path refusal, collisions and three admitted repeat edits.
Only tests and a request documentation comment changed after the reviewed behavior.

**48 real Folio-export cases pass independent acceptance.** MuPDF visible
text/font/size/color/origins and exact 2× rasters agree with independent pypdf
references, with unchanged native note metadata/geometry and surrounding text/vector
graphics/background. Source hashes remain unchanged. The reference writer uses the
declared f32 numeric precision; permitted erasure includes independently measured
original italic overhang. These two verifier-assumption corrections and their
limits are documented, rather than treating a wider arbitrary tolerance as success.
Two final left/justified PDFs with notes were visually inspected.

Manifest: `artifacts/mixed-paragraph-publication-20261023/verification.json`.
Production fingerprint:
`f28b5898068dc05368da9bdd02442fcf40f255e5dd760bc7c7199227cf56816f`.
Plan: `superpowers/plans/2026-10-23-mixed-paragraph-publication.md`.
Review response: `artifacts/mixed-paragraph-publication-review/acceptance-notes.md`.
Prior packages/executables and the private quiz remain unchanged. Test/build jobs
and the review finished. Frontend source is unchanged; no GUI executable or Tauri
command was added. No full native integration suite or Windows run is claimed.

**Next:** explicit per-style size/color/font overrides, then independently validated
mixed paragraph memory with expanded source/output fragment limits and faithful
hard/soft breaks/whitespace/no-op restoration. General mixed re-edit is not proven
by the short repeat test. Styled UI, imported-overlay composition, font leases and
Windows acceptance still follow. Graphics/highlight intersections remain refused.
Milestone 4 and the full Adobe/Foxit objective remain active.

## 2026-10-24 — native mixed paragraph per-style formatting

Mixed paragraph requests now support source-bound target styles with explicit font,
effective size and color overrides. New contiguous palette IDs enable range-local
changes without changing other runs. All definitions resolve from the immutable
original palette; duplicate targets, unknown sources, holes, more than 64 styles,
invalid sizes/colors/fonts and unsupported characters are refused atomically.
Source-font encoding remains authoritative absent an explicit substitute.

Imported fonts retain Arc leases through planning/publication, embed full programs,
reuse one resource per unique program and preserve existing resource keys. Actual
reopened output must match font program/encoding, size/color, matrix, visible glyph
origins and bounds; neighbor/comment/policy/raster checks remain active.

The first multi-font test exposed PDFium truncating fractional CID widths, causing
cumulative origin drift beyond the existing 0.02 pt proof tolerance. New mixed
resources now emit rounded integer widths and measure the same advances, with a
separate Folio{hash}Paragraph name. Existing font() resources retain their original
width/name behavior. No proof tolerance was widened. The later coexistence test
initially used a temporary uniform edit area over another word; moving that test
area resolved the intentional collision refusal without a product change.

Verification: 160 native tests pass, three ignored: 39 focused paragraph tests,
101 library tests, 19 inspection/native-comment tests and one added legacy/new
same-program coexistence regression. A compiled native preview/export probe passed
32 independent cases across source/imported styles, four rotations and four
alignments. Independent fontTools/pypdf references reproduce program mappings and
integer widths; MuPDF text/font/size/color/origins and exact 2x pixels match. Native
notes, background, neighboring text/vector graphics and source hashes stay intact.
Two images were visually inspected. References reuse declared layout placements;
they prove emission rather than independently proving line-break choices.

Review has no unresolved demonstrated P0–P3 findings. Product bytes match reviewed
hashes; only the coexistence test and artifacts/docs were added afterward. Existing
packages/executables and the private quiz retain their recorded hashes.
Manifest: artifacts/mixed-paragraph-formatting-20261023/verification.json.
Production fingerprint:
ba3599828bb4d910dfa15272a3bf5b31cab95cf4ba236353dcb13a25f240942a.
Review response: artifacts/mixed-paragraph-formatting-review/acceptance-notes.md.
No GUI executable was created; latest runnable remains responsive-properties.
No full native integration, frontend or Windows suite rerun is claimed.

Milestone 4 (native mixed layout/publication with explicit overrides) is complete.
Next: independently validated versioned mixed paragraph memory, bounded expanded
source/output fragment policy, exact no-op restoration, then styled UI, composition,
undo/font leases and Windows acceptance. General mixed re-edit, highlighted text,
imported bold/italic combinations and concurrent registry removal need further
coverage. The overall Adobe/Foxit quality goal remains active.

## 2026-10-24 — native mixed paragraph faithful save/re-edit

Mixed paragraphs now retain their logical hard/soft breaks, blank-line styles,
palette, area, alignment and spacing through save/reopen and no-op editing.
Versioned FolioStyledParagraphs hints remain disposable: current resource fonts,
encoded show bytes, exact native size/matrix/origin, actual glyphs and replayed
pixels must independently reproduce the page before restoration. Uniform memory
is unchanged. Ordinary selections remain limited to 64 pieces; only a complete
verified saved paragraph admits up to 4096 fragments.

The maximum-fragment reproduction exposed accumulating obsolete text state until
the content-operation limit prevented another edit. Verified saved blocks now
compact as a complete balanced unit, preserving the cursor fallback for other
shapes. Native owner association and exact binding indexes remove repeated scans
on unambiguous direct-text pages; collisions/forms retain the conservative path.
Subpixel bounds/font-size/linear-state mutations are rejected by exact proof.

Review also exposed invalid hints consuming an unrelated edit's capacity. Cheap
pruning removes overlapping and stale bindings before emission. Exact prospective
record/fragment/byte overflow additionally replays retained candidates against
the emitted native page before refusing capacity. A regression proves 64 valid
records are preserved on refusal while 63 valid plus one uniquely bound forged
draft allow the unrelated edit without changing the source PDF.

Final-source validation: 203 selected native tests pass, three ignored; no full
integration suite claim. Two native examples build. Thirty-two independently
emitted source/imported-font cases cover four rotations and four alignments;
another 128 actual saved exports pass native logical/no-op checks and independent
MuPDF text/font/size/color/origin/comment/exact-2x-pixel comparisons. The independent
first-publication references reuse declared placements, not an independent
line-breaking algorithm. Visual inspection caught a Windows-default-encoding bug
in the new test harness; explicit UTF-8 fixed the authored accented sample and
the complete matrix was rerun. The earlier stopped/misdecoded run is excluded.

All four 4096-fragment stress exports contain 53,284 operations and 1,663,047 bytes,
with identical independent reader text/style/origins/comments/pixels. An extra
binding is refused atomically. Debug full-cycle times were 17.122/31.503/31.152/
30.885 seconds, improved from 23.234/44.025/43.650/43.771 but still too slow for
comfortable maximum-size interactive editing. Release performance remains open.

Four review rounds have no unresolved demonstrated P0–P3 findings. Implementation
hashes match round four; acceptance notes retain coverage gaps for resource
mutation, capacity-pressure combinations and form/altered-block cases. All 47
previous recorded package/executable artifacts and the private quiz remain
unchanged. No frontend or Windows rerun, connected mixed UI, or new GUI executable
is claimed.

Manifest: `artifacts/mixed-paragraph-memory-20261024/verification.json`.
Production fingerprint:
`828dc90a146beef47a6071c2e0455d597c346ae7f7a07b5b06e7ae5b72b387d4`.
Review response: `artifacts/mixed-paragraph-memory-review/acceptance-notes.md`.
Milestone 5 is complete as a native checkpoint. Next: the range-aware editor,
composition/keyboard/undo, preview ownership/font leases, workspace integration
and Windows acceptance in `2026-10-24-styled-paragraph-editor.md`. Graphics and
highlighting remain a separate fidelity limit. The overall goal remains active.

## 2026-10-24 — Connected styled paragraph editor

The mixed native pipeline now has checked suggestion/inspection/preview commands,
immutable range formatting with original-palette derivation, draft undo/redo and
a contenteditable input driven by explicit ranges. The dialog supports selected
size/color/substitute font, caret formatting, page area/alignment/spacing, manual
piece adjustment and PDF comparison. History and each in-flight request own their
font leases. Stale outputs are reclaimed; synchronous accepted preview transfer
preserves the workspace source. App uses the styled dialog only with the complete
capability set and retains uniform fallback.

Validation: 809 frontend tests across 113 files; 41 focused native tests across
six suites; TypeScript/Vite and Windows debug build; 9 input and 4 dialog browser
checks. Windows authored fixtures at 0/90/180/270 degrees exercised insertion of
this, deletion, selected size/color, caret size, native font import, preview/apply,
workspace undo/redo, save/reopen and no-op re-edit. MuPDF/pypdf independently
verified eight saved outputs: styles/origins/comments/neighbors and exact 2x
annotated pixels survive no-op re-edit. Composition used WebView2 CDP; clipboard
DataTransfer was synthetic. OS input acceptance is still open.

Release full-cycle probe (layout/preview/raster/export/reopen/inspection): small
source font 68–75 ms; imported fonts 514–787 ms; maximum 4096 fragments 1425 ms
initially and 2398–2721 ms on re-edit. Large-case work still has a visible delay,
with cancellation/stale-result cleanup retained. The initial Windows harness
looked in the wrong save directory after font import; its saved PDF and diagnostic
were preserved, the font was placed in the isolated fixture directory, and the
complete acceptance was rerun. No product fix was attributed to that harness issue.

The private quiz remains unchanged. Its embedded subsets lack a verified h for
several attempted insertions; other attempts collided with neighboring text.
An explicitly selected substitute at 10pt previewed an insertion without export.
This does not accept its highlighted instructions. Three scoped reviews found no
P0–P2; one P3 numeric Reset position draft issue remains documented, along with
OS input, delayed font acquisition, and stale-page coverage gaps.

Manifest: `artifacts/styled-paragraph-editor-20261024/verification.json`.
Source fingerprint: `c4d2d834c0db137750e1e4b0a5fd9a6801d706e19aea69dbc4a0abdf5c03343a`.
Executable: `artifacts/styled-paragraph-editor-20261024/desktop-build/Folio.exe`,
SHA-256 `d38c69cfe9319393ee2220c1b2e8d491731c159c65865a819f44010b648ee713`.
All 47 retained artifact hashes verified. Owned test apps and Vite were stopped.
Next: numeric reset usability, broader source/OS-input acceptance, and graphics/
highlight-aware paragraph editing. Adobe/Foxit parity remains unproven.

## 2026-10-24 — Highlight ownership and measured geometry

Later checkpoints fixed the numeric Reset position draft issue and measured
initial mixed-paragraph areas with actual font metrics. The last verified runnable
application is recorded in `artifacts/paragraph-initial-area-20261024/verification.json`;
subsequent highlight work has not produced a new executable.

Highlight detection now binds native rectangle paint ownership to selected glyph
ranges and preserves that ownership through paragraph joins/trimming and original
style identity. Geometry derives physical PDF-point padding, reserves it during
layout, and constructs final rectangles from actual reopened glyph ink. A rotated
page exposed a one-ULP font-probe edge difference that changed pixels; native final
measurement fixed it without relaxing raster comparison. Review also found and
closed cumulative baseline drift by checking the full mark's baseline range.

The reviewed geometry checkpoint has 121 final library passes and three ignored;
61 paragraph integration passes precede the final inactive-helper guard correction.
Twelve authored scratch comparisons (three rectangle forms at four rotations)
preserve exact PDFium pixels. These are native scratch replay, not independent
reader proof or public editing acceptance. The private quiz remains unchanged;
only numeric highlight measurements were logged, with no exported copy.

Manifest: `artifacts/highlight-geometry-20261024/verification.json`.
Source fingerprint: `67433ba98b05b49f9d0805182831b8e1fd53370dcdf5f77016cfa417b3070647`.
Native palette/layout integration is the next active checkpoint. Actual highlighted
publication, independently verified background memory and editor cues remain
unfinished; the overall quality goal remains active.

## 2026-10-24 — Highlighted publication and fresh mixed suggestions

Subsequent highlight publication and verified saved-background memory are now
connected. The editor shows verified highlight colors through replacement,
formatting and history. Source marks follow reflow; saved marks are restored only
after native paint, glyph and raster verification. The highlight-editor checkpoint
records 816 frontend passes, 9 focused native passes, 10 browser checks and four Windows
rotations/eight independently checked exports. Earlier native publication has a
separate 191-pass/3-ignored checkpoint and 14 independent saved-output comparisons.
Manifest: `artifacts/highlight-editor-20261024/verification.json`.

Fresh mixed paragraphs now suggest complete adjacent pieces and supported wrapped
rows from a clicked piece. Saved verified paragraphs retain priority. A review
found that earlier large text could widen a later small-piece gap; a native
red/green regression fixed this by using adjacent sizes for horizontal gaps.
Whole-row maximum size remains available for vertical leading. All suggestions
still pass native inspection; ambiguous groups keep manual selection.

The corrected suggestion checkpoint has 21 native and 15 dialog passes, successful
TypeScript/Vite/debug build, four Windows rotations and eight independent export
comparisons. Review2 closes the gap issue with no new demonstrated defects. The
private quiz's seven-piece, three-row paragraph is consistently suggested from
all seven anchors; original-font insertion previews/renders within the suggested
area in a native in-memory probe. The private source hash is unchanged and no
copy/export was written. This does not claim private Windows acceptance.

Manifest: `artifacts/mixed-suggestions-corrected-20261024/verification.json`.
Source fingerprint: `35829e8d445859b15e41ac593464c1999aa75917e06d043b0323cf6efc7f4ab5`.
Executable: `artifacts/mixed-suggestions-corrected-20261024/desktop-build/Folio.exe`,
SHA256 `4570ffa82198d53f1ff22df21249199e8153f9a8714607783c8adffdea4fe4a3`.
All 47 retained artifact hashes and both prior runnable checkpoints were verified.
The earlier mixed-suggestions-20261024 build predates the reviewed correction.
Owned test processes were stopped after identity checks.

Remaining: assist fitting added text within available space; small malformed-hint
fresh fallback and unsupported/whitespace-neighbor cases; dense-page latency and
memory; broader multi-mark/Unicode/graphics corpus; packaging and the other broad
workflow gaps above. Adobe/Foxit parity is still unproven; goal remains active.

## 2026-10-24 — Fit area to current paragraph text

The paragraph dialog now offers **Fit area to text**. It measures the current
draft with its original or explicitly substituted fonts, sizes and verified
highlights, then tries available width/height while keeping the raw PDF top/left
anchor. It avoids unselected text and graphics. Changed bounds are one undoable
step and require a new preview; already-fitting or failed requests preserve a
valid preview. The search is bounded and may refuse constrained areas.

Tight fitting exposed an imported-font accent ink discrepancy. New/changed marked
full-font drafts now use independently reproduced PDFium glyph ink, with version3
saved measurement policy. Legacy v1/v2 unchanged drafts retain their exact old
policy. Review caught a UI normalization edge that incorrectly upgraded legacy
paragraphs; an actual-editor/native red-green regression reproduces and closes it.
Review2 finds no new actionable defects.

Final evidence: 823 frontend passes, 27 targeted native passes after correction,
successful TypeScript/Vite/Windows build, four Windows rotation workflows and
eight independently checked saved PDFs. Broad library/paragraph regression202
passes/3 ignored precedes the final semantic classification correction. MuPDF
checks exact pixels, glyph styles/positions and rectangles after saved re-edit;
neighboring text and source files remain unchanged. All50 retained hashes match,
including the private quiz, which was not exported or modified in this checkpoint.

Manifest: `artifacts/paragraph-fit-corrected-20261024/verification.json`.
Source fingerprint: `74824bc9204580bab3749a612b389ff6dcb38a959fe522a6d05b664e8935c393`.
Executable: `artifacts/paragraph-fit-corrected-20261024/desktop-build/Folio.exe`,
SHA256 `46efe8772961832ac3f56fbf3c229466e12ca520d104742eff251b938f5e2c15`.
The initial paragraph-fit-20261024 build predates the reviewed normalization fix.
Owned desktop processes were stopped after verified identity checks.

Remaining: clearer overflow guidance/access to fitting, broader legacy edit-policy
branch coverage, multi-imported-font/highlight and complex-document corpus,
dense-page performance, packaging and the broader workflow checklist. Supported
editing still has native font/script/geometry limits; Adobe/Foxit parity remains
unproven and the goal remains active.

## 2026-10-24 — Visible paragraph fitting and feedback

Fit, errors, pending status and adjustment feedback now remain in the paragraph
footer beside Preview/Apply. Guidance explains fitting without changing fonts or
sizes. Controls wrap on narrow viewports; long feedback has bounded scrolling.
Review found retained draft font warnings masking native selection-check failures
during adjustment. A combined red/green regression and actual Windows sequence
verify that adjustment reports its own error and cancel restores the draft warning.

Final evidence:25 focused frontend passes, TypeScript/Vite/debug build,12 footer
viewport/state cases at1280/640/390 widths with body at both scroll extremes and
Fit/Cancel keyboard navigation, four rotated save/reopen workflows, and8 independent
saved-output comparisons. Review2 resolves theP2 with no new findings. Native code
is byte-identical to the previous fitting checkpoint; native/full frontend suites
were not rerun for this UI-only change. Screen-reader announcements, arbitrary
long-error keyboard scrolling and all OS scaling combinations remain unverified.

Manifest: `artifacts/paragraph-feedback-corrected-20261024/verification.json`.
Source fingerprint: `c55afc30f51d24d9800ac2a05800015424fc23f2ab0a1bcc8b86d3fbc5f4e4f1`.
Executable: `artifacts/paragraph-feedback-corrected-20261024/desktop-build/Folio.exe`,
SHA256 `e4bca648d8fb544155bedb92c2e0066d127339f33e56517f300c2dda290a79c7`.
All52 retained hashes match; private quiz unchanged/unexported. Owned apps stopped.
The initial paragraph-feedback build predates the selection-mode correction.

Next compatibility candidate: multiple marked imported-font styles sharing native
probe owner properties, mixed glyph sets and multiline highlights. Existing exact
owner scans are present but this combination needs direct corpus evidence. Broader
workflow/performance/packaging gaps persist; the quality goal remains active.

## 2026-10-24 — Multiple highlighted imported-font styles

Repeated glyphs in differently colored imported-font styles could fail paragraph
preview because PDFium discarded coincident identical metric probes. Authored
regressions reproduced missing glyphs; each style now has its own zero-origin
measurement page with one exact font resource. Minimal inherited page geometry
avoids copying unrelated page data for every style. Existing glyph, origin, ink,
ownership, containment and publication checks remain unchanged. Saved version3
measurement policy remains compatible with the prior authored golden.

Final evidence:152 selected native passes and3 intentionally ignored library tests;
27 independently checked saved outputs (19 native,8 actual Windows). Cases include
two font programs, different marks/colors, wraps/hard/blank lines, all rotations,
registry/source release,64 styles, legacy v2/v3 and exact unchanged re-edit pixels.
The four Windows workflows type identical accented words, change the second color,
fit, preview, apply, save and reopen. Independent Windows results also exactly
match the native authored outputs. TypeScript/Vite/native build passed; frontend
source is unchanged and its full suite was not rerun. Review found no defects.

Windows acceptance required a scoped Win32 file-dialog helper after the existing
accessibility enumeration failed. Observed standard filename controls differ for
Open and Save; the helper verifies process/title/control identity and expected
filename. Initial failed attempt evidence is retained. Final owned app was stopped.

Manifest: `artifacts/multifont-highlights-20261024/verification.json`.
Source fingerprint: `09fdbd963946a880e1102317144eabf03e213c40f919585c783b9afecfae1e85`.
Executable: `artifacts/multifont-highlights-20261024/desktop-build/Folio.exe`,
SHA256 `db9a1258a398af66ca1c221b8dbb6482f994cc2e13984597be3f235db7395e80`.
All53 retained hashes match, including private quiz and prior runnable checkpoints.
No private document was exported or changed.

Next: directly exercise inherited page geometry/resources and non-default UserUnit.
Review also retains large-resource/peak-memory/many-font gaps. The64-style debug
workflow completed in10.639seconds; this is not an interactive latency guarantee.
Full native integration breadth, complex scripts, packaging and broader everyday
workflow gaps remain. Adobe/Foxit parity remains unproven; the goal stays active.

## 2026-10-24 — Inherited-page corpus and physical-unit defect (open)

New native fixtures verify indirect/inherited page boxes, resources and rotation,
nearest/local overrides, crop offsets, highlighted imported-font edits and saved
replay. Eight unit-1 workflows pass;16 saved outputs pass independent comparisons.

The same corpus reproduced a broader UserUnit defect: Folio reports raw dimensions
as physical points, and a requested18pt font saves as36pt onU2 or9pt onU0.5. All
rotations reproduce it. Plain exports retain UserUnit and correct independent
physical size; edited saved replay retains exact pixels. Therefore screenshot
equality alone concealed the point-size mismatch.32 edited outputs were inspected
independently, plus8 untouched exports. Three new tests remain failing pending
implementation; this is diagnostic progress, not a completed fix or green suite.

Architecture review and response are recorded in
`artifacts/userunit-architecture-review/review.md` and
`docs/superpowers/specs/2026-10-24-physical-units-boundary.md`.
The next work must reconcile public physical-point geometry with source raw units
across editing, overlays, forms, OCR, printing, recovery and permissions, preserving
verified replay. Product source and the last accepted executable remain unchanged.
Evidence: `artifacts/inherited-paragraph-pages-20261024/diagnostic-evidence.json`.



### Physical page units — native intermediate checkpoint (2026-10-24)

Common-size editing now converts public measurements to physical points while
preserving raw PDF operators, source bytes, and saved paragraph replay. Corrected
font-probe overlap and direct-resource amplification, migrated legacy recovery
lengths once, and preserved physical comment icon size. Scaled forms, comments,
OCR, password/recovery/owner unlock, protected export and print DPI have native
regression evidence. 211 tests passed across the selected final executable runs;
four explicit tests remain ignored. Independent readers checked40 saved edited/
replayed outputs. Prior runnable artifacts and the private quiz remain unchanged.

Evidence: `artifacts/inherited-paragraph-pages-20261024/implementation-progress.json`.
Source fingerprint: `87e9c2a0a59a5d60cda1900d37c5da373b321cf91afe4ebfc3c8fad6ae027770`.
Scoped review rounds closed the resource finding; broad acceptance remains open.
Font/overlay policy limits still need physical-unit admission, and general decimal
no-op inversion needs verification. No new desktop build or Windows acceptance
is claimed. Continue this gate before publishing a new executable.


Physical paragraph source checkpoint (2026-10-24): source-owned units now govern
1..300pt paragraph size admission and saved restoration. Reproduced and corrected
exact no-op coordinate drift at decimal scales and minimum-font public round-trip
rejection at unit1.7. Focused native union152passed/4ignored;40independent saved
outputs verified. The final endpoint correction has125library+6physicaltests;
fit/memory/inheritance and independent18ptoutputs precede that display-only fix.
See artifacts/physical-paragraph-20261024/implementation-progress-pending-review.json.
Reviewround2pending. Overlayphysicalpolicy, extreme/rotatedexactness, scaledpage
inspectionperformance, desktopbuild and Windowsacceptance remain open. Lastaccepted
runnableunchanged; no Adobe/Foxitparityclaim.


Physical-unit desktop checkpoint (2026-10-24): reviewed physical paragraph and
added-text/area/ink limits, decimal endpoint restoration, inherited page geometry,
legacy shaped-annotation editability, exact rotated text flattening and same-frame
annotation replay. Affected overlay union150 native passes/3ignored;144 corrected
saved outputs independently verified. New debug build passes actual Windows
paragraph editing/save/reopen on four rotations and three scales;8 UI outputs
match native oracles. Source and executable hashes, evidence timing, reviews and
remaining limits: artifacts/physical-overlays-20261024/verification.json. New tested
runnable: artifacts/physical-overlays-20261024/desktop-build/Folio.exe. Prior builds
and private quiz unchanged. No full-suite, printer, extreme-scale, accessibility,
low-memory hardware, performance or Adobe/Foxit parity claim. Physical overlays
were verified natively/readers; scaled overlay interactions in Windows remain a
separate gap. The overarching goal remains active.


### Reversible page cropping — reviewed and tested checkpoint (2026-10-24)

Added per-occurrence retained-page bounds with numeric margins, drag handles,
original-context and native cropped previews, reset, one-step undo/redo, recovery,
and source-mapped CropBox publication. Existing content coordinates remain stable
through workspace rotation and immutable text replacement. Cropping requires edit
permission and hides content rather than deleting it; it is not redaction. Reset
returns to the current source's visible area, so a reopened saved crop becomes the
new reset boundary.

Independent readers verified 100 native outputs across rotations and physical
page units. A decimal1.7 inverse-multiplication edge discrepancy was reproduced
and fixed with crop-only direct division. Selected native tests:177 passed,
3 ignored; additional protected-recovery check passed. Native product sources are
unchanged since that evidence. Full frontend:118 files/850 tests passed.

The first review identified three P2 interactions, now corrected with focused and
App regression tests: new text areas outside a crop, invisible focusable handle
padding, and search navigation to hidden geometry. The corrected executable also
passed Windows crop/preview/undo/redo/rotate/existing-text-edit/save/reopen workflows
at four intrinsic rotations/scales, numeric focus order, wide and520px dialog
layout. Eight saved outputs passed independent geometry and exact re-save pixel
checks. Owned test apps were identity-checked and closed; user apps were untouched.

Tested development executable:
`artifacts/page-cropping-20261024/reviewed/desktop-build/Folio.exe`.
Final evidence: `artifacts/page-cropping-20261024/verification.json`.
Follow-up review closed all three P2 findings with no new actionable defects;
all34 scope hashes still match. Its pending corrected-desktop gate is closed by
the coordinator evidence in that record, with unrelated coverage limits retained.
Prior builds and the private quiz retain their recorded hashes. Cropped forms,
native comments and all overlay types still lack a complete independent rendering
matrix. No printer hardware, screen-reader, low-memory hardware, performance,
packaged release or Adobe/Foxit parity claim. The overarching goal remains active.


### Edited-page PNG/JPEG export — final review pending (2026-10-24)

Implemented Windows image export for current/all/custom pages with exact DPI,
PNG/JPEG quality, crop/rotation/current edits, source-owned copy permission, bounded
serial rendering, job cancellation and fresh exclusive output folders. Six review
defects were reproduced and corrected: file deletion race, marker loss on final
cleanup, unreported setup leftovers, hidden JPEG draft blocking PNG, creation/open
folder replacement, and missing tracked marker restoration. Directory creation now
returns a locked original handle atomically; cleanup deletes retained objects only.

Final candidate source fingerprint b3f9f44ad0f7f455ee799428a311432ff0d5b99cc91a42302edf1590a672c310.
Candidate executable SHA256 6d673d490ebe2c5688b6a92a609db9e814ae6c0b13cf36f16a166b13e6fcd1f7.
860 frontend tests and165 selected native tests pass;3 native tests remain ignored.
138 generated image outputs pass saved-PDF reader/independent geometry/DPI/JPEG
checks. The final owned Windows app passed edited/cropped/rotated PNG batch/JPEG
range export, dirty/source preservation, keyboard/narrow layout, folder-picker
cancel and running13page cancellation cleanup. Three Windows image outputs also
passed separate saved-PDF checks. Owned test apps are closed.

Evidence: artifacts/page-image-export-20261024/reviewed-ownership/verification-pending-review.json.
Independent review folio-page-image-export-review-20261024-3 remains pending; the
last accepted executable remains the crop checkpoint until that review is resolved.
Retain original cross-renderer threshold failure and all compatibility, filesystem,
performance, accessibility, printing and hardware limits. Windows-only publication,
not packaged release or Adobe/Foxit parity. The overarching goal remains active.


Image-export checkpoint accepted (2026-10-24): independent round3 closes the six
reported reproductions with no new demonstrated actionable finding and all19 scope
hashes matching. Coordinator final-source build, Windows workflow and reader checks
close the separate pending gates. Final evidence: artifacts/page-image-export-20261024/verification.json.
Tested development executable: artifacts/page-image-export-20261024/reviewed-ownership/desktop-build/Folio.exe.
SHA2566d673d490ebe2c5688b6a92a609db9e814ae6c0b13cf36f16a166b13e6fcd1f7.
The earlier pending-review record remains historical. Broad compatibility, reparse/
ancestor mutation, filesystem/hardware/performance/accessibility limits remain.
The overarching Adobe/Foxit usefulness goal remains active.

## 2026-10-24 — reviewed nested-form text-state checkpoint

Supported shared-form occurrences now preserve explicit character/word spacing,
horizontal text scale, rise and leading through inherited/saved graphics state.
Source operators remain intact; one occurrence changes while its other shared
copies remain unchanged. Original/private-flat, actual no-op, verified encoding,
ancestor clipping, collision and outside-region raster proofs remain mandatory.
Single-byte nonzero word spacing disables new font installation with an explicit
original-font explanation; two-byte Identity-H substitution remains available.
Exact program/encoding reuse now correctly relies on the verified source mapping
when the embedded subset lacks a corresponding Unicode cmap entry.

Accepted development executable: `artifacts/form-text-state-20261024/desktop-build/Folio.exe`,
SHA-256 `2dbc5b5a986a83cbb816077fdd38df99aededac6f6aaba8b9c2d9d59ff2b9af5`.
Product fingerprint `5d19407700f0d687110b1ed30e3af0f718ef79bedcbc82ea5ea6282dd67eada9`.
Evidence: `artifacts/form-text-state-20261024/verification.json` and
`artifacts/form-text-state-review/review.md` (no demonstrated P0–P3 findings).
Current-source scoped native checks: 181 passed, 3 ignored. Frontend: 861 passed
in 121 files; TypeScript and debug build passed. MuPDF/pypdf independently verified
15 authored saved references and three font substitutions. Owned Windows tests
verified actual hit targets, spacing explanation, narrow dialogs, substitution,
undo/redo, save/reopen and restoration; independent readers checked those outputs.
Both owned test instances were closed. The previous executable and private quiz
retain their recorded fingerprints.

Failed evidence remains preserved: the reproduced spacing/cmap defects have
passing corrections; the first desktop attempt's UIA-gated Save helper timed out.
The existing exact PID/title/native-control helper submitted that same pending
Save, then the complete fresh desktop run passed without product changes. One
rotated baseline remains conservatively refused by the unchanged private-flat
appearance proof. Direct between-Tj-and-ET state-mutation coverage and independent
inherited/reset scope references remain separate gaps. General TJ/quote operators,
complex scripts, broader form/annotation/graphics corpus, accessibility, printing,
resource/performance and hardware acceptance remain open. No release or parity
claim; the broad quality goal remains active.

## 2026-10-24 — reviewed positioned nested-form text checkpoint

Supported nested forms now edit bounded `TJ` arrays as well as `Tj`, preserving
numeric adjustments at original logical character slots. Original and substitute
font encodings can use different byte widths without moving those slots. Numeric
cursor arrays retain state without consuming selectable object paths. Listing
rejects split encoded characters; publication retains the existing no-op, native
font, shared-copy, ancestor-box, collision and outside-pixel proofs.

Accepted development executable: `artifacts/form-positioned-20261024/desktop-build/Folio.exe`.
SHA-256 `ac56f603f9a33993312efec6d6f51f8a3f20b29eaa71d117e80debd17e6da5e9`.
Product fingerprint `d0a227a1c908aae622d76565539d96646534a4d1b932471f71dab27437edd462`.
Evidence: `artifacts/form-positioned-20261024/verification.json` and
`artifacts/form-positioned-review/review.md` (no demonstrated P0–P3 defects;
19 reviewed fingerprints matched before the plan completion update).

Relevant current-source native suites passed 226 tests, with 3 ignored. TypeScript
and debug build passed. Frontend source matches the prior 861-test checkpoint;
that suite was not rerun for this native-only change. MuPDF/pypdf verified 12
independently authored saved references and 3 substitutions. The owned Windows
app passed actual text hit targets, narrow dialogs, longer edits, font import and
substitution, undo/redo, save/reopen and original-text restoration. Independent
readers verified those saved outputs and untouched pages. The owned process is
closed; prior executable and private quiz fingerprints are unchanged.

Preserved failures distinguish test/oracle corrections from product changes: the
ancestor-box fixture now detects both Tj and TJ, protection checks no longer compare
random in-memory identities across opens, and the reader's rotated UserUnit mask
uses physical translation units. Exact outside-pixel comparison was retained.

Shortening intentionally discards later spacing slots; Undo retains original source.
End-to-end same-text encoding transitions, TJ-specific exact reuse under nonzero
word spacing, native empty segments, and editing a later sibling after numeric
cursor arrays remain coverage gaps. General multi-show/quote operators, inferred
spaces, complex scripts, form paragraph reflow and broader source graphics remain
unsupported. Corpus breadth, performance, hardware, printing and accessibility
acceptance remain open. This checkpoint does not establish packaged-release
readiness or Adobe/Foxit parity; the overarching goal remains active.

## 2026-10-24 — reviewed reusable text font and line flow checkpoint

Ordinary ReportLab reusable text previously failed listing at empty font-setup
BT/ET objects. Supported source builds now retain the actual resolved font across
text objects and graphics/form scopes, accept independently positioned multiple
lines, preserve Tm/Td/TD/T* and quote operators, and retain double-quote word/character
spacing. Installing a font selects and restores it around only the chosen show;
later lines no longer inherit an unintended substitution. Ancestor font resource
identity survives a child reusing the same name. Published forms remain nested.

Accepted development executable: `artifacts/form-text-flow-20261024/desktop-build/Folio.exe`.
SHA-256 `57d31eae36b3e11c7990a3683f44baa62820383259d1d9d53bedb962e9e83435`.
Product fingerprint `d854a9f9137953903f5ac303241a685b46175400abd2d5a287d13057cec4b9cb`.
Evidence: `artifacts/form-text-flow-20261024/verification.json` and
`artifacts/form-text-flow-review/review.md` (no demonstrated P0–P3 defects).
All 20 review hashes matched at review; two parent-owned integration regressions
were appended afterwards. Runtime product source stayed unchanged; final hashes
are in `final-validation-fingerprint.json`. Completing the plan changes its
documentation hash after that snapshot.

Native validation: 239 passes/3 ignored in the broad relevant run plus two focused
combination passes, 241 unique tests total. The two added cases cover font/leading
scopes with changed TD leading and mixed cursor/TJ/quote/font substitution. Earlier
matrix loops are cases inside tests, not additional test counts. TypeScript and
debug build passed. Frontend source still matches the prior 861-test checkpoint;
that suite was not rerun for this native-only change.

MuPDF/pypdf independently verified 14 authored saved references (including six
actual ReportLab first/later-line edits) and 24 font substitutions. Actual Windows
tests passed later-line hit targets, narrow dialogs, longer text, embedded font
substitution, undo/redo, save/reopen and restoration. Independent readers checked
the desktop outputs and unchanged pages. The owned process is closed. Previous
executable and private quiz fingerprints remain unchanged.

The additional inherited-leading-only fixture exposed a renderer disagreement:
MuPDF renders source and explicit reference identically, while native PDFium
does not. The original/private-flat appearance guard refuses that case. Kept the
failed run, generated PDFs, native/reference rasters and geometry diagnostics;
added an explicit refusal assertion. Local leading, TD changing 13 to 30, later
T*, parent q/Q font/leading and child-return state have passing positive coverage.
No product guard was weakened to obtain those results.

Adjacent shows dependent on earlier glyph advance, inferred spaces, complex
scripts, broader graphics/annotation combinations and form paragraph reflow remain
open. Direct selected-font sharing/cumulative-budget stress is a coverage gap.
Broader producer/native-merging, resource/performance, hardware, accessibility and
printing acceptance remain separate. This is development progress, not a packaged
release or Adobe/Foxit parity; the overarching goal remains active.

### Renderer inheritance diagnosis — 2026-10-24

Isolated the recorded leading discrepancy directly against the bundled PDFium
DLL, without Folio code. Eighteen synthetic inherited/local pairs identify eight
PDFium mismatches (leading, rise, horizontal scale and combined state, each at one
and two form levels), ten equal controls, and zero MuPDF pair mismatches. Exact
pinned source omits those three scalar values when constructing child form state.
Details and pending correction gates: [renderer diagnosis](pdfium-form-inheritance.md).

Added native refusal/source-preservation regressions and positive local-override
and inherited-state edit/export/reopen coverage. Current evidence is 25 unique
native passes: 12 flow tests plus 13 corrected state tests. One review found a
masked color test and an ignored bitmap-fill result; both were reproduced and
corrected. Also reproduced and closed blank-render false acceptance in the probe.
The normal probe correctly remains failing until the dependency is repaired;
diagnostic mode asserts only the observed defect matrix.

No product code or bundled DLL changed; all 200 prior build fingerprints still
match. The last verified executable remains the form-text-flow checkpoint. No
fresh app build/desktop acceptance is claimed for this test/documentation cycle.
Evidence: `artifacts/form-inherited-state-20261024/verification.json`. A separately
pinned source-patched renderer, required Windows SDK 10.0.28000.0, dependency
fingerprinting, and broad native/independent-reader/Windows acceptance remain
pending. SDK 10.0.26100.0 is installed; no toolchain installation or renderer build
was attempted. Existing appearance checks continue to refuse the mismatching PDFs.

## 2026-10-24: Corrected inherited form state in the renderer

Completed the dependency correction described in [the renderer diagnosis](pdfium-form-inheritance.md).
PDFium now inherits leading, rise and horizontal scale at a child-form boundary;
no parser cursor/matrix copying, PDF compensation or weakened Folio appearance
guard was introduced. The otherwise identical source baseline reproduced all
eight discrepancies and all 36 prior PNGs; the patched DLL passes all 18 pairs.
Standard, embedded simple and CID fonts cover 15 native state/transform combinations
with real edit/export/reopen and independent MuPDF/pypdf authored references.

The full native library/integration run completed **703 passed, zero failed,
seven ignored**, across 76 groups. The separate opt-in Microsoft Print to PDF test
passed real edited-page spooling/reopening. TypeScript/Vite/debug app build passed.
The actual Windows app passed three inherited-text editing/undo/redo/save/reopen/
restore workflows, form filling, native comment editing, PNG export and native
print-dialog cancellation. Independent desktop checks match text pixels/glyphs,
untouched second pages, changed form appearances and comment values. Original
synthetic inputs stayed unchanged. The owned test process was closed.

Current development checkpoint:
`artifacts/form-renderer-fix-20261024/desktop-build/Folio.exe`, SHA-256
`ed7bbf2604f5c33724dc5b816ba1e89fe180a235a875cfa2498543b29ea74de2`.
Its packaged/observed loaded DLL hash is
`7aaf99fff2ff089444832b0d481eb870b3c391262d0cff7bf1f53f93271728e6`.
The 204-file source/dependency fingerprint is
`65ecac7527347830f84db45bea8bb00360aff33d10d98e901f179ab52cbd7903`.
The prior accepted EXE and original DLL are preserved together under
`artifacts/form-renderer-fix-20261024/previous-working/`.

Added a pinned source-build recipe, private signed SDK assembly, explicit dependency
and tool hashes, and a setup guard against silently downloading the faulty baseline.
The recipe reproduced the same DLL from the populated cache. Build fingerprints
now cover DLL, provenance, patch and source lock. Portable copy/hash checks reject
corruption of each dependency file. Five setup regressions pass, with old fallback
failures retained. One independent scoped review found no actionable defects;
the later portable copy/hash addition was coordinator-tested and remains outside
that review snapshot. No automatic second review was requested.

Evidence: `artifacts/form-renderer-fix-20261024/verification.json`. Limits remain:
empty-cache source bootstrap, physical-printer output, a newly packaged release,
ignored private/large-corpus cases and broader producer/performance/accessibility
acceptance. This is a runnable development checkpoint, not release or Adobe/Foxit
parity approval. Continue the overarching goal with these gaps explicit.


## 2026-10-24: Consecutive form text and precise horizontal advances

Supported text pieces inside reusable PDF forms can now grow without shifting
following pieces. The edit isolates the chosen occurrence, preserves embedded
fonts and explicit spacing, and survives save/reopen. Nonblank ordinary leading,
trailing and repeated spaces are supported. Repeated font substitutions keep
cursor corrections and font resources bounded, including resources inherited by
child forms. The renderer retains fractional horizontal font widths, with matching
AllCap fallback metrics. Existing collision and exact appearance guards remain.

Verification covers **712 distinct native tests with seven ignored**, combining
710 passes from the full run with complete corrected embedded-form (3/3) and
text-group (9/9) reruns. The original full run exited101 with two failures and is
preserved. One expectation still rejected newly supported ordinary spaces. The
other assumed every embedded-font split could merge losslessly: isolated renderer
comparisons show two split boundaries differ in pixels despite identical glyph
origins, while five alternate boundaries pass. Those two cases remain refused;
this is a compatibility limit, not a relaxed appearance check. No product code
changed after the successful desktop build.

The corrected pinned renderer recipe reproduced the bundled DLL and passed 30
native reference pairs. Fifteen fresh saved-PDF comparisons passed independent
MuPDF/pypdf checks. Seven actual Windows checks and seven independent desktop
checks passed: longer standard/simple/CID edits through narrow dialogs, undo/redo,
save/reopen/restore, form filling, comment preservation, PNG export and native
print-dialog cancellation. Seven setup tests and dependency/package tamper checks
also pass. No physical printing was attempted in this cycle.

Runnable development checkpoint:
`artifacts/form-dependent-text-20261024/desktop-build/Folio.exe`, SHA-256
`dee1ad26fc8bc677d35e171b30aa9da39334cfba519ee71448842442a0ed00b4`.
Packaged and observed loaded renderer:
`3e7bfd03797ecc5f9be06489ee162ca8761ff1482df4c6974d99bdebf9d6d62b`.
Source/dependency fingerprint:
`4f427b49073ae60d18211cba0242c219a8debd22d525da7c461ee649a7fc9841`.
Prior accepted app/resources and original inputs remain preserved. Owned test app
and temporary build-drive mapping are closed/removed.

Evidence: `artifacts/form-dependent-text-20261024/verification.json` and
`artifacts/form-dependent-text-review/correction-response.md`. Review's two P2
findings have reproduced corrections; P3 malformed boolean font widths remains
deferred. Independent geometry tolerance is 0.01 pt for MuPDF rounding, with exact
unchanged outside-edit pixels and PDF cursor math within 0.0001 pt. Remaining work
includes raster-sensitive grouping, malformed-font compatibility, empty-cache
build reproducibility, broader producer/performance/accessibility coverage, and
release acceptance. No Adobe/Foxit parity or release approval is claimed.


## 2026-10-24: Faithful grouped editing across rendering boundaries

The isolated embedded-font phrases that the preceding checkpoint refused can now
be edited together. Inspection retains the original page separately from its
private merged representation. An unchanged replacement preserves original text
pieces, pixels and extraction order. Changed text still passes font, placement,
crop, collision and surrounding-content proofs. A raster-only merge difference
is admitted only within a clear selection whose glyph geometry is preserved;
annotated or overlapping raster-sensitive selections remain conservative refusals.
The review caught neighboring antialias fringes entering that mask. Reproduced
and fixed: exclusion now reserves a three-pixel fringe for both objects and rejects
touching edges, with four-rotation edge/contact controls. No renderer change.

Corrected verification: **250 native tests passed, three ignored**, across the
library and six relevant integration suites. This is scoped regression, not a
fresh whole-project run. All 48 standard saved cases and seven embedded-font pairs
pass independent text, glyph geometry and raster comparisons; embedded font bytes
are preserved. Exact no-op note/popup metadata survives closing the original source.
The initially added rotated no-op test expected a literal contiguous substring;
its corrected assertion requires exact original extraction order instead.

The final Windows executable passed selection of the formerly refused phrase,
longer replacement, undo/redo, save/reopen and original-file preservation. The UI
correctly disables unchanged Apply; native tests cover no-op publication. Two
independent desktop comparisons confirm unchanged output against the original and
edited output against an authored reference at two raster scales. The packaged
renderer's actual loaded path/hash was verified and the owned app was closed.

Runnable development checkpoint:
`artifacts/group-boundary-editing-20261024/final/desktop-build/Folio.exe`, SHA-256
`56a07e32e81bfc1f576e3d5dd9c6badf9593cca571aa66fbf22defd540ff74bc`.
Source/dependency fingerprint:
`2e92cc3a563271a8dbe7e3bfd13e3df2e34d741b191a16bdc7158c9e30844ec0`.
Renderer remains `3e7bfd03797ecc5f9be06489ee162ca8761ff1482df4c6974d99bdebf9d6d62b`.
Previous executables, source inputs and failed diagnostic evidence remain intact.
Evidence: `artifacts/group-boundary-editing-20261024/final/verification.json`.

No automatic rereview followed the regression-verified P2 correction. Remaining
limits include annotated/overlapping raster-sensitive groups, rotated non-ASCII
admission, nested forms/tagged/mixed-style groups, arbitrary physical scaling and
partially hidden geometry, broad performance/accessibility acceptance and release
packaging. The earlier malformed boolean-width P3 remains. The overarching
Adobe/Foxit usefulness goal is active; no parity or release claim is made.


## 2026-10-24: Selected rotated Latin groups

Grouped editing now admits verified accented Latin and single-character pieces
on rotated pages. The group checks the selected transforms and native character
origins directly; an unrelated text object's orientation no longer rejects the
selection. The shared reading-order workaround is unchanged. Rotated groups still
require a common source baseline, forward origins, positive axis-aligned matrices,
64 or fewer page objects and 4096 or fewer extracted characters. Existing font,
encoding, collision, outside-pixel and exact unchanged-page checks remain.

Verification: **252 native tests passed, three ignored**, across seven focused
suites. All **28** rotation/split combinations passed independent MuPDF/pypdf
checks of text, glyphs, embedded font bytes and two raster scales. Exact unchanged
output and saved/reopened edited output passed. New controls cover eight individual
letters, differently oriented neighbors, and selected direction/baseline refusals.
A fresh scoped review found no demonstrated P0-P3 defects. This is not a fresh
whole-project regression or release/parity certification.

Actual Windows selection, accented replacement, undo/redo and native save/reopen
passed. Independently checked files saved through the app match original unchanged
content or authored edited references. The first harness assumed Edit text remained
active after Apply; it was corrected to select the tool explicitly and rerun in a
fresh owned session. The failed evidence is retained; no product fix was needed.
The actual loaded packaged renderer was verified and both owned apps were closed.

Runnable development checkpoint:
`artifacts/rotated-latin-groups-20261024/checkpoint/desktop-build/Folio.exe`.
SHA-256: `6d718d2a445d461770ecd8d129fc545812bbb42c3f64a172580a808a967b524e`.
Source/dependency fingerprint:
`473d9fb65e05c6c1158c412d23b895bb50532ab8e48d0937b226ae1dcf717746`.
Renderer unchanged: `3e7bfd03797ecc5f9be06489ee162ca8761ff1482df4c6974d99bdebf9d6d62b`.
Evidence: `artifacts/rotated-latin-groups-20261024/checkpoint/verification.json`.
Review: `artifacts/rotated-latin-group-review/review.md`.

Follow-up coverage includes exact page/character-limit boundaries, malformed or
stationary origins, unselected non-Latin plus annotation/protection combinations,
rotated omitted-space failures, and resource counts for those refusal paths.
Tagged/nested-form/mixed-style/complex-script groups, arbitrary physical scaling,
partial clipping, broad performance/accessibility and physical printing remain
outside this checkpoint. Original files and previous executables are preserved;
exported copies are not promised byte-identical serialization. The earlier
malformed-font-width P3 remains. The overarching quality goal is active.


## 2026-10-24: Rotated Latin copying and search

A reproduced 180-degree page copied `Café old` as `afé old C` because the reader's
old rotation workaround excluded accented text and single-letter pieces. The
reader now admits bounded precomposed Latin text and singleton pieces with native
forward evidence across their exact baseline. Original supported multi-character
ASCII eligibility remains. Mirrored, negative-advance, mixed-direction, unsupported
script/combining and isolated-singleton layouts keep the raw native fallback.
Original rendering, source bytes, raw diagnostic extraction, geometry, OCR and
copy permissions remain unchanged; this feature rewrites no source PDF content.

Verification: **221 native passes, four ignored**, across nine relevant groups;
**26 frontend reader/search tests**; **28 independent cases** comparing reader
text to MuPDF/pypdf and source/saved exact text, glyphs, raster at two scales and
font bytes. Added controls cover protected no-copy accented search, Greek/combining
ActualText fallback, negative/stationary/reversed singletons and existing geometry.
These are scoped regressions, not a fresh full-project run. A fresh scoped review
found no demonstrated P0-P3 findings or source drift.

Actual Windows mouse selection/Control+C and Find succeeded at 0/90/180/270 degrees
on originals and native saved/reopened copies. Four independent saved-PDF checks
confirmed unchanged content. Copy-event text/plain payloads were checked throughout;
the final saved 270-degree phrase also matched the actual Windows OS clipboard.
The loaded packaged renderer was verified, screenshots inspected, owned PID 61552
closed and its absence confirmed. Original PDFs and previous checkpoints remain.

Development executable:
`artifacts/rotated-latin-reading-20261024/checkpoint/desktop-build/Folio.exe`.
SHA-256 `bbd0a2066b1a8b91718c784f2c18c60e28bf2db14409ee64985d4f2742bbd257`.
Source/dependency fingerprint
`a424dafa1147ee446d9f16215a8a99493e884beb6623d84f50a65c1bd11b1f09`.
Renderer unchanged `3e7bfd03797ecc5f9be06489ee162ca8761ff1482df4c6974d99bdebf9d6d62b`.
Evidence: `artifacts/rotated-latin-reading-20261024/checkpoint/verification.json`,
its `acceptance-supplement.json`, and `artifacts/rotated-latin-reading-review/review.md`.

Still unproven: every admitted scalar/font/ToUnicode variant, native bidi/control
exposure, malformed and exact budget endpoints, interleaved baselines and resource-
heavy page latency/lifetimes. Object/character caps bound eligibility scans, not
resource-graph import size. No renderer/import upgrade, generalized layout/script
reconstruction, release publication or parity claim. The broader goal remains active.

### Native page content replacement — 2026-10-24

Added an immutable native API for replacing one page's content while retaining
destination page geometry/identity, annotations, form hierarchy, links and bookmarks.
Incoming content/resources are imported directly and fitted to the retained viewport;
same-aspect imports avoid introducing an unnecessary clipping restriction. Standard
and embedded text edits pass after supported replacements. Incoming annotations and
bookmarks are not imported; protected incoming PDFs, editable-overlay/OCR inputs,
tagged/layered/output-intent metadata and unsafe resource contexts reject explicitly.

Native API only: no IPC/UI command or new packaged executable yet. Preview/apply,
one-step undo, duplicate occurrence/source ownership, cross-version native links and
shared fields, and recovery/Windows acceptance remain pending. Do not mark page
replacement as an available end-user feature. Follow-on architecture notes are in
`artifacts/page-content-native-20261024/follow-on-ui-notes.md`.

Final verification: **272 native passes, 3 ignored across 10 affected suites**;
**32 independent pypdf/MuPDF cases** cover all quarter-turn combinations and physical
scaling, comparing exact two-scale pixels, text, retained interaction metadata,
unchanged second pages and original bytes. Repeated replacements retain stable
object counts; embedded font bytes and edits, field filling and protected
save/reopen are checked. These are scoped tests, not a full-project/parity gate.

A fresh review found a P1 appearance-copy memory amplification defect. Corrected
with a pre-allocation 16 MiB/100,000-value direct-copy budget and per-page shared-AP
memoization. Byte-budget and alias/context tests were RED→GREEN; a 1,024-annotation
stress regression shares a single 1 MiB appearance and keeps output under 2 MiB.
Other-page appearance contexts remain separate. No automatic rereview was used;
the original report and completed correction evidence remain available.

Evidence: `artifacts/page-content-native-20261024/final/verification.json`;
review: `artifacts/page-content-native-review/review.md`.
Product fingerprint: `5b9ea1c14830ca531e049e6548780be61043788fb4fad5374b937eeb9927fdad`.
Only engine dispatch, page resource helpers and the new replacement module changed
from the prior accepted product checkpoint. Existing executables and original PDFs
remain untouched. Letterboxed imports still encounter existing clipping-related
text-edit restrictions; broader resource, geometry, annotation hierarchy, overlay
lifetime and performance coverage remain open. The broader goal remains active.

### Saved PDF internal links — 2026-10-24

Fixed a baseline save defect found while preparing page replacement: individual
native page imports dropped direct cross-page destinations and left named targets
unresolved. The composition pipeline now reconstructs supported Link navigation
from immutable sources, bound to actual output pages. Reorder, duplicate, combine
and extract preserve source ownership; self-links target their own occurrence,
other links target the first surviving occurrence, and omitted targets are disabled.
Page content and link appearance remain unchanged.

A fresh scoped review identified one P1 and two P2 issues. All were reproduced and
corrected in one pass: indirect Subtype detection, validation before malformed
GoTo actions could disappear, and explicit rejection of action types whose target
object identities cannot yet be preserved. Supported action reconstruction covers
GoTo, GoToR, URI, Named and JavaScript data; no actions are executed by validation.
Hide, field/optional-content actions and other unsupported types reject the save
before publication. These remain compatibility gaps, not implemented action support.

Final evidence: **256 native tests passed, 3 ignored, nine affected suites**;
**seven independent saved documents / sixteen pages** checked by pypdf and MuPDF,
including explicit targets, chained/remote actions, null/view parameters, protected
permissions, unchanged text and exact two-scale pixels. A shared-script-stream
control retains stable object count through six saves. Two actual Windows
Open / Save a copy / reopen cycles on the corrected executable pass, with four
saved pages independently verified. Original files are unchanged; the owned test
app was closed and its absence confirmed. This is scoped verification, not a fresh
full-project test run or parity approval.

Development executable:
`artifacts/pdf-link-preservation-20261024/checkpoint-final/desktop-build/Folio.exe`.
SHA-256 `75c808afd7e0ec6ac292f059914f0605aca73d99053b9a81ee49886ea963e07f`.
Source fingerprint `8868caa920f3ea6ac1aa6a3f4a294f7471df25cf4b0d4e1dd84e6d74ca790734`.
Renderer remains `3e7bfd03797ecc5f9be06489ee162ca8761ff1482df4c6974d99bdebf9d6d62b`.
Evidence: `artifacts/pdf-link-preservation-20261024/checkpoint-final/verification.json`;
review and disposition are retained under `artifacts/pdf-link-preservation-review`
and `artifacts/pdf-link-preservation-20261024/review-disposition.md`.

Replacement UI remains pending. The corrected feasibility probe now preserves
baseline navigation, but mixing old/new source versions for one duplicate still
splits shared fields and cross-version targets. Resolve that ownership explicitly
before exposing preview/apply; preserve undo, recovery and reversible crop/rotation.
The broad quality goal remains active.

### Single-occurrence native page replacement — 2026-10-24

The native API now replaces one duplicated workspace occurrence while retaining
one complete source, shared fields, internal links, original catalog/page IDs,
and independent workspace crop/rotation/overlays. It appends one native copy only
when the selected index repeats, returns an explicit occurrence mapping, and
retains protected origin/credentials with native edit/assemble checks. Unpublished
candidate replies release their source and image ownership.

The scoped review found two P2 defects, reproduced and corrected in one pass:
annotation appearance resources could resolve to an imported catalog, and retained
page actions could target obsolete fields. Non-widget appearances now reuse the
original reference graph; retained page/annotation actions bind to live fields and
occurrence-specific pages. Unknown contexts retaining old fields reject safely.

Final evidence: **320 native passes, 3 ignored, fifteen suites**, plus **sixteen
independent geometry cases / forty-eight pages** and **six custom-appearance cases
/ twelve unchanged pages**, with exact two-scale pixels. Nested inherited page
trees, Stamp states/aliases, ResetForm/Hide/GoTo targets, protected recovery, undo
source ownership and repeated edits have scoped controls. See
`artifacts/page-occurrence-native-20261024/checkpoint-final/verification.json`;
fingerprint `87cc54e7e673222194fc67d3cba72bd65a8317a874b2eb1aa72d73fecd62ca5d`.

This is a native API checkpoint. Preview/Apply, workspace undo integration and
Windows acceptance are next; no new executable was built here. Shared-field
isolated text editing and already-split cross-version lineage remain unsupported.
The broad quality goal remains active.

### Page content replacement workflow — 2026-10-24

Completed the user-facing workflow on top of that native API. Page actions now
offers **Replace page content…**: choose an incoming PDF/page, compare current and
replacement previews, and Apply in one undo step. Existing page IDs, crop, rotation,
workspace overlays/bookmarks and shared-source interactions remain intact. Old
sources remain owned by history; stale or cancelled candidates are discarded.
Incoming ownership remains alive while native preparation is pending. Incoming
annotations are not imported; native compatibility/protection admission remains.

One scoped review identified a malformed-response ownership gap: another tab's
source could be adopted as a candidate. Both current-tab-external and history-only
variants were reproduced, then rejected before rendering/adoption and again at
App transfer. Native-request lifetime and deferred-render cancellation are covered.
No automatic rereview. The original failing tests, typecheck attempts, first
desktop harness failure, and reviewer report remain in the artifacts.

Verification: **876 frontend tests**, **15 focused replacement tests**, TypeScript
check and Windows debug build pass. Actual Windows testing passed native file
dialogs, cropped/rotated duplicate replacement, Cancel, page-change invalidation,
focus return, narrow layout, Apply, Undo/Redo, save and reopen. Independent readers
verify all three saved pages' text and exact 1x/2x pixels, page frames, shared field,
links and bookmarks. Controlled restart restores both tabs and replacement text;
independent comparison of the recovered save verifies the same three pages and
interactions. Test input hashes remain unchanged. Owned test processes were closed
and their absence confirmed; both actual processes loaded the staged renderer.

Accepted development executable:
`artifacts/page-replacement-dialog-20261024/checkpoint-accepted/desktop-build/Folio.exe`.
SHA-256 `05c631df86fe6ebfdd1b3d5f0e204a66640533cfef4501781abf9f753cca3d7c`.
Product fingerprint `b3b09a4393b4167fd1d0456b9030739ef74b4edd31a5d25ee0ed1b4b22912034`.
Evidence: `artifacts/page-replacement-dialog-20261024/checkpoint-accepted/verification.json`.
The prior 320-pass native checkpoint remains applicable to unchanged engine files;
only IPC wiring changed afterward, compiled and exercised by Windows acceptance.

Remaining gaps include broader replacement producer/protection coverage, imported
annotation choices, shared-field isolated text editing, nested-form paragraph
compatibility, dense-page performance, true redaction and full release acceptance.
No Adobe/Foxit parity or release claim. The broad goal stays active; the next cycle
should return to existing-text compatibility, prioritizing the shared-field
isolation limitation exposed by the replacement fixture before adding new features.

### Complete-source native text editing — 2026-10-24

Added a native transaction for editing a selected existing text run without
splitting a field shared with other pages. It validates the change on a private
page, publishes the exact content into the complete original document, and returns
the occurrence mapping. First/later duplicates change independently while fields,
links, bookmarks, original page frames and protected provenance remain connected.
Private sources are discarded on success, failure and abandoned replies. Final
publication is checked again against the validated text/glyph/raster result.

A real regression exposed native regeneration invalidating unrelated paragraph
replay bindings. The corrected transaction preserves text operators and font
resource names when paragraph memory is present, including font substitution.
Bounded hints remain subject to existing independent replay verification.

Verification: **372 native tests passed, 3 ignored, 20 suites**; the strengthened
shared-field filled-value save/reopen test also passed. Independent readers verify
**15 cases / 44 pages** with exact text and pixels at 1x/2x, native frames, shared
fields, notes and links; another **3 cases / 8 pages** verify persisted shared
field values. Tests cover units 1/1.7/2, quarter-turn rotations, repeated edits,
protected edit/assemble/no-copy permissions and native recovery. One scoped review
found no demonstrated P0-P3 defects. Original REDs and diagnosis remain retained.

Accepted native evidence:
`artifacts/occurrence-text-edit-20261024/checkpoint-accepted/verification.json`.
Product fingerprint `62440a9f6d1730b32923b69f048008bfcf16f333743803d332fabd8d994c7851`.
No new desktop executable was built in this milestone. The desktop still uses the
legacy isolated text API and its shared-field refusal. Next: connect new inspection
and replacement APIs to the canvas/App, preserve complete-source ownership in
undo/redo, and verify actual Windows save/reopen/recovery. Paragraph/group/nested
form transactions, broader paragraph/duplicate combinations, asset-bearing failure
lifetimes and release/parity acceptance remain open. Broad goal stays active.

### Complete-source desktop text editing — 2026-10-24

The canvas and existing-text dialog now use complete-source inspection and
replacement for supported single text runs. Editing a selected duplicate preserves
other copies and keeps shared fields connected. Apply validates source ownership
across tabs/history, commits one undo step, and disposes only fresh rejected results.
Older adapters retain their established path; native refusal never silently retries
through isolated editing. Paragraph/group/nested-form transactions remain pending.

Actual Windows acceptance exposed and corrected a navigation defect: selecting a
short page could immediately select its taller neighbor through the generated
scroll event. Explicit navigation now remains selected until the viewport moves;
reading-history capture retains that target. A regression reproduced the failure
before the fix. One earlier scoped integration review found no demonstrated defects;
the viewport correction is subsequent work covered by tests and desktop acceptance.

Verification: **886 frontend tests / 128 files**, TypeScript and debug build passed.
Actual Windows tests passed keyboard selection, Cancel, retained drafts after
refusal, narrow dialog, rotated/cropped duplicate editing, re-editing, two Undo/Redo
steps, save/reopen/search, shared-field updates and two-tab restart recovery.
Independent readers checked six saved documents' fields, links, bookmark and frames;
four text/undo documents match exact reference text and 1x/2x pixels. Two recovered
documents match their pre-restart saves at both scales. A checker assumption about
widget text extraction was corrected with diagnosis; the initial failure remains.
Original synthetic input hash is unchanged. Owned test processes are closed.

Accepted development executable:
`artifacts/occurrence-text-ui-20261024/checkpoint-corrected/desktop-build/Folio.exe`.
SHA-256 `4ca42c140d7ff3d7e242f86fe487ada213550094752e6c6987129ccba584aea6`.
Product fingerprint `27ea59f1618fb7efe35d223da5dae4b17fe99d7c2203733fbe1dc8595286dfca`.
Evidence: `artifacts/occurrence-text-ui-20261024/checkpoint-corrected/verification.json`.
The native 372-pass engine checkpoint remains unchanged; new IPC wiring compiled
and ran in Windows acceptance. No release or Adobe/Foxit parity claim. Next priority:
paragraph editing through the same complete-source ownership boundary.

### Complete-source native paragraph transactions — 2026-10-24

Uniform and styled paragraph APIs now validate on a private, source-authorized
projection and publish the checked content into a complete immutable source. Shared
fields, links, bookmarks, native annotations and page frames remain connected;
first/later duplicates edit independently. Original edit/assembly rights and
provenance survive. Legacy isolated APIs retain their shared-field guard. Private
projections/candidates and abandoned final replies are discarded by their owner.
Existing font/layout/highlight/replay checks remain unchanged and final publication
must match the private candidate's text objects, glyphs and raster.

Verification: **328 native regression tests passed, 4 opt-in checks ignored, 19
suites**. A subsequent test passed all four uniform/styled saved-versus-edited
paragraph combinations: another paragraph's substituted font, color, blank lines,
area, alignment and spacing survive duplicate editing, save/reopen and exact no-op
replay. The expanded corpus covers all quarter turns, UserUnit 1/1.7/2, substitutions,
mixed colors/fonts, source highlights, blank lines, protected rights and stale input.
One scoped review found no demonstrated P0–P3 defects; scope hashes remain stable
apart from the added test and completion documentation.

Independent MuPDF/pypdf checks pass **30 cases / 88 pages** with exact text and
1x/2x pixels, raw frames/units, fields, native notes, direct/named/self links and
bookmark. Six filled saves / 16 pages retain shared values. Selected-page reference
uses the established isolated paragraph editor on an equivalent unshared-field
fixture; this proves publication against that reference, not a separate layout
implementation. Original REDs, f32 oracle correction and review limits are retained.

Accepted native evidence:
`artifacts/occurrence-paragraph-20261024/checkpoint-accepted/verification.json`.
Product fingerprint `0f527fe9ebd726f0f7acc7acb32119170d24e0af2ee086ef4eba2b4079ee0bb5`.
No new desktop executable is claimed. Next: capability/IPC wiring, full-source
preview ownership and mapped-page rendering, Apply/Undo, Windows save/reopen/fill
and recovery. Imported editable annotation/legacy popup combinations, direct numeric
fit/layout assertions at non-unit scales and registry-level fault injection remain
coverage gaps. Group/nested-form transactions, broader producer/performance work
and release/parity acceptance remain open; broad goal stays active.


### Complete-source desktop paragraph editing — 2026-10-24

Paragraph inspection, suggestion, fitting, preview and Apply now use the accepted
complete-source native path. Both uniform and styled dialogs carry an explicit
owned source and mapped preview page. App validates all linked page mappings again
at Apply and commits one undo step. Borrowed sources from other tabs/history are
never adopted or closed; cancelled, stale and failed fresh previews are released.
Complete native capabilities take precedence over legacy paths. Native refusal
retains the draft without falling back to isolated editing.

Verification: **907 frontend tests / 132 files passed**, including **33 focused
regressions**; TypeScript/Vite and Windows debug build passed. One scoped independent
review found no demonstrated P0–P3 defects; all 13 reviewed hashes still match.
Six product files differ from the accepted native checkpoint, exclusively desktop
routing/ownership/dialogs/IPC. Native algorithm test evidence remains the preceding
328-pass checkpoint plus the subsequent neighboring-paragraph replay test.

Actual Windows/WebView acceptance passed rotated/cropped duplicate editing,
preview cancellation, rejected long draft, fitting, two edits, Undo/Redo,
save/reopen/search, saved no-op replay and linked field filling. A separate mixed
fixture passed highlighted text extension, selected font size/color, fitting,
Undo/Redo, save/reopen/no-op replay and linked fields. Controlled restart restored
both main-workflow tabs. Independent MuPDF/pypdf checks cover **13 saved workflow
PDFs and 2 recovered PDFs**, each with 3 pages; unchanged/undo/replay/recovery pixels
match at 1x/2x. Fields, direct/named/self links, bookmarks, frames and mixed text
size/color/highlight remain intact. Changed mixed-page text is compared spatially;
raw content-stream reading order can change. Selected changed-layout quality was
visually inspected, not compared with an independent layout implementation.

Accepted development executable:
`artifacts/occurrence-paragraph-ui-20261024/checkpoint/desktop-build/Folio.exe`.
SHA256 `a0a0606cebd15c19e9672ad928a9b8141cb244d0d0c9f9f3d02d46f0e75b377b`.
Product fingerprint `7dc6c892e33d8c17bc8ffe9fc4fa8cab08f42f8859e6dc5b892784b506a87b7b`.
Evidence: `artifacts/occurrence-paragraph-ui-20261024/checkpoint/verification.json`.
Harness/oracle failures, corrections and direct integration coverage gaps are kept
in `review-disposition.md`. No test app remains running. No release/parity claim.
Next: complete-source grouped and nested-form editing, plus broader producer,
performance and acceptance coverage. The overall goal remains active.

### Complete-source grouped text editing — 2026-10-24

Eligible same-line pieces can now be edited together on pages with linked form
fields, including a selected duplicate. Native inspection and mutation retain
original-source restrictions, use a private page projection for established group
proofs, and publish the complete document with explicit occurrence mapping. Desktop
Apply validates ownership and frozen page state, commits linked source pages in
one undo step, and releases only fresh abandoned candidates. Native rejection
retains the draft. No layout, font, collision or raster-proof rules were broadened.

Verification: **298 native tests passed, 3 ignored, 11 suites; 916 frontend tests
passed across 134 files**. TypeScript and Windows debug build passed. One scoped
review found no concrete defects. A test-only shared-font lifetime race exposed
by the larger matrix was corrected by serializing three font-owning tests; the
original failure and corrected run remain recorded. No product changes followed
review. Raw unchanged split-text extraction at rotation 180 retains its existing
order limitation; logical group inspection and reference equivalence are tested.

Independent MuPDF/pypdf validation passed **72 cases / 192 saved pages**, plus
**192 filled pages**, across rotations, physical scales and unique/duplicate
selections. Actual Windows acceptance passed keyboard group selection, cancellation,
rejected-draft retention, narrow dialog, rotated/cropped duplicate editing, a later
single-run edit, Undo/Redo, save/reopen/search, shared field updates and two-tab
recovery. Independent checks of six workflow PDFs and two recovered PDFs verify
text, unchanged/undo/recovery pixels at 1x/2x, fields, links, bookmarks and frames.
Selected first-edit pixels match the established isolated group editor reference;
this is not an independent layout implementation.

Accepted development executable:
`artifacts/occurrence-group-20261024/checkpoint/desktop-build/Folio.exe`.
SHA256 `dbe1831c08b984bdcdbf1be1cd87d5fae15247cefd9aaebe922decf7f49b8dff`.
Product fingerprint `ee329ec3da1cf3161b4c8c21e04d57fa93017cc8ee7c9c91c9ad8f739e998a3e`.
Evidence: `artifacts/occurrence-group-20261024/checkpoint/verification.json`.
Both owned test apps were stopped. Direct integration gaps remain documented in
review-disposition.md. Next: reusable Form XObject text on connected documents;
its current source-wide annotation refusal needs a separate preservation design.
Broader producer/performance work and release/parity acceptance remain open.

### Complete-source reusable form text: native engine — 2026-10-24

The native engine can now edit an eligible nested Form XObject occurrence on a
document containing shared interactive fields, notes and links. Source graph,
tag/layer and permission checks run before private page projection. Existing form
font/state/advance/clip proofs validate the edit; the complete-source publisher
preserves connected pages, original permissions and occurrence mappings. Private
projections, candidates and abandoned results are released. Legacy APIs retain
their annotation refusal pending desktop migration. Annotation collision checks
include raw interaction rectangles, native note geometry and raster fringes.

A reproduced private-validation issue is explicitly addressed: three pixels differ
by one gray level when native nested transforms are flattened at one fractional
raster scale, including on an unannotated source. The private comparison accepts
only interior RGB one-level differences with identical alpha AND exact equality
at a second, higher raster resolution, still requiring matching physical glyphs.
Actual isolation, no-op cloning, publication and outside-edit pixels remain exact.
The second-render rejection test prevents treating the one-level predicate alone
as sufficient. This deliberate rule change and raw evidence are documented.

Verification: **357 native regression tests passed / 4 ignored / 18 suites**, plus
**2 supplementary tests passed**. Coverage includes protected credentials,
duplicate authorization, stale requests, source-only restrictions, cleanup, font
substitution, saved re-edit/no-op and shared annotation/content resources. Independent
MuPDF/pypdf checks passed **72 cases / 192 saved pages + 192 filled pages** against
authored nested-form references. Exact 1x/2x pixels, text, retained nested form graph,
fields, notes, links, bookmarks and physical frames are checked. Filled pages use
value/linkage/text checks, not an independently authored filled raster reference.

One scoped review found no concrete correctness defects. Post-review changes were
tests, verifier and documentation; runtime methods remain as reviewed. Exact old
form_text.rs snapshot was unavailable, so whole-file historical equivalence is not
certified. Annotation edge cases, inactive/inherited AP resources, arbitrary AP
graph bounds, and enlarged existing annotation overlap remain explicit gaps or
conservative restrictions. No general producer/performance or parity assertion.

Accepted native evidence:
`artifacts/occurrence-form-20261024/checkpoint-native-accepted/verification.json`.
Product fingerprint `d3518f161ffd5c4d20953f0824281907afcb7395e505e69b66adc949dca47fe7`.
Frontend and renderer are unchanged; no new desktop executable is claimed. The
last accepted executable is the preceding grouped-text checkpoint. Next: route
desktop listing and Apply through these native methods, verify source ownership,
then test Windows editing, Undo/Redo, save/reopen, linked fields and recovery.
The overall usefulness/quality goal remains active.

### Complete-source reusable form text: desktop — 2026-10-24

The desktop now lists and edits supported nested Form XObject text through the
complete-document native methods. Editing a selected occurrence, including a
duplicate, preserves connected fields, notes, links and bookmarks. The existing
font picker supports explicit substitution and saved embedded-font re-editing.
Native failures retain the draft; legacy adapters remain supported only when the
complete native capability pair is absent. Borrowed source IDs are rejected and
fresh abandoned results released by the shared transaction ownership path.

Verification: **934 frontend tests / 137 files passed**, then **30 focused tests /
7 files passed** after a copied-path TypeScript correction. Typecheck and debug
build passed. All 218 build source hashes match; the native engine algorithms are
unchanged from the prior accepted 357+2 native-test milestone. Five product files
changed: adapter, capability helpers, layer listing, App commit routing and IPC.

Real Windows acceptance covers keyboard selection, rejected/cancelled drafts,
600px dialog, rotated/cropped duplicate, imported font, two Undo/Redo steps,
save/reopen/search, further edit, linked field fill and two-tab restart recovery.
Independent MuPDF/pypdf checks pass eight three-page saved PDFs plus two recovered
PDFs. First replacement matches an authored reference; untouched pages, undo,
unchanged save roundtrip and recovery are exact at 1x/2x. Embedded font bytes match
the imported font exactly. Later substituted layout was visually inspected; no
independent layout implementation is claimed. Original PDF/font hashes unchanged.

Review found a P2 harness error: unchanged-text Apply is deliberately disabled.
The initial run reproduced it; corrected acceptance asserts disabled Apply,
cancels and saves. A separate verifier assumed the display name was the PDF font
identity; correction checks the content-derived identity and exact embedded bytes.
Failed evidence and frozen snapshots are preserved. No product changes followed
review. Direct delayed adapter/unmount, stale App and native-only toolbar coverage
gaps remain documented separately. All three owned test processes were stopped.

Accepted executable:
`artifacts/occurrence-form-ui-20261024/checkpoint/desktop-build/Folio.exe`.
SHA256 `c1cb5fecdf4b274c2166d24df387050357e505ab6d374b7987c510dd2784450f`.
Product fingerprint `c2701831896652bf2003fa638fd81ce8b854cfd891192894c13791cfd2d0ef38`.
Evidence: `artifacts/occurrence-form-ui-20261024/checkpoint/verification.json`.
This supersedes the earlier grouped-text desktop checkpoint. Next priorities are
broader producer/dense-page acceptance and grouping/paragraph compatibility inside
reusable forms. No commit, release, packaging or parity approval; goal stays active.

### Dense-page discovery and generated-separator defect — in progress, 2026-10-24

Synthetic100/400/1600-piece probes exposed wasted form discovery on ordinary pages.
An authorized immediate-object check now avoids private projection when no page
form exists, retaining full-source graph and permission checks. A5001-object empty
form-list regression went RED/GREEN; source/appearance/permission cases pass. One
scoped review found no defects.294native tests passed with5ignored, and build passed.
Three isolated debug probes put empty-form discovery at median4/12/46ms, compared
with single baseline12/31/159ms. These are synthetic measurements, not release or
general UI latency guarantees. Evidence: artifacts/edit-discovery-scale-20261024.

Desktop acceptance then exposed a real pre-existing edit refusal: a native run is
reported as `Old ` although its PDF show contains `Old`. Both legacy and complete-
source mutation fail their unchanged-text preservation proof. A new failing test
pins this behavior; the prior294-pass run predates this reproduction. The native
ownership probe distinguishes actual object characters from generated page spaces.
Do not treat this candidate as accepted or skip the edit to obtain a green run.

Next: fix generated-separator attribution while preserving real spaces, exact
no-op glyph/raster validation, source mapping, paragraph compatibility and dense
page performance. Then rerun desktop editing and independently authored saved-PDF
comparisons. Owned WindowsPID64528 stopped. Last accepted desktop remains the
preceding occurrence-form-ui checkpoint. Goal remains active; no release/parity.

### Verified source spaces and dense discovery — accepted checkpoint, 2026-10-24

The preceding pending milestone is now accepted together with the generated-space
correction. A bounded operand mapping supplies actual source text to the draft and
single-run mutation checks, retaining raw native text for selection identity and
paragraph/glyph/raster evidence. Real leading/trailing/repeated spaces survive;
generated reader separators no longer cause the reproduced edit refusal. The
empty-form optimization retains source authorization and the actual form path.

One review P2 found excessive embedded decoding before text-size admission. Two
direct budget regressions failed before correction; combined Tj/TJ byte limits
now precede copying/decoding and UTF-8 output is bounded during decoding. An
oversized embedded run keeps its ordinal and does not block a valid neighboring
edit. Parent verified the correction; no automatic second review. Coverage limits
and exact reviewed hashes remain in artifacts/generated-separator-review/review.md.

Final correction evidence: 212 native passes, 4 ignored; unchanged frontend 938
passes in 137 files; TypeScript/debug build passed. Earlier scoped group13 and
occurrence replay4 passes precede the final size guard. Original red runs and the
old test expecting generated-space refusal are preserved. The first desktop
harness also failed after Undo because it omitted re-entering Edit text; corrected
fresh runs passed, with no product workaround.

Final Windows build passed all six synthetic 100/400/1600-item pages, keyboard
selection, Apply, save, Undo, reopen, exact drafts and unchanged Apply gating.
Independent references match both saved PDFs' text and 1x/2x pixels: one New and
99 unchanged Old items per document. Input hashes are preserved. Owned final
PID58888 stopped and absence checked; previous owned PIDs11444/34624 also stopped.

Evidence: artifacts/generated-separator-20261024/checkpoint-final/verification.json.
Source fingerprint: 4a961992b7ba4b4494c94add26aa9a23faf39f6206b745ec47b3f1aec5e3911c.
Executable: 29b1c7b5c72d8c7d740c10167a45b71efcd0a2b5cc019c11fc56585fb0824ac0.
Loaded renderer: 3e7bfd03797ecc5f9be06489ee162ca8761ff1482df4c6974d99bdebf9d6d62b.

Three pre-size-guard serialized debug samples measured ordinary1600-item median
total discovery237ms versus187ms before operand decoding; empty form discovery
medians3/12/46ms. Final desktop readiness measurements are separate single cold
samples including automation/IPC overhead. No broad latency guarantee. Embedded
subsets missing a generated native space, unsupported scripts, arbitrary producers
and fuzzing remain gaps. The broader goal is active; no release or parity claim.

### Embedded subset source eligibility — accepted checkpoint, 2026-10-24

Verified CID subsets missing U+0020 now allow eligible individual source-text edits
when only native reading text adds that space. Complete property validation is
shared between raw snapshots and source-aware local clones; raw text, reasons and
glyph evidence retain their existing group/paragraph identity. Actual missing
source/replacement glyphs, stroked/transparent/singular text and failed font proofs
remain refused. No permission, graph or publication guard was removed.

The scoped reviewer found one P2 in enabled font substitution: its operand check
still encoded raw native text with the original subset. A new test reproduced it;
the source clone now reaches both substitution normalization and operand matching.
Final embedded suite15passed; earlier broad regression261passed/3ignored covers
library, ordinary/embedded/grouped/uniform/styled text and occurrence replay.
The broad run predates this final argument correction; no duplicate aggregate test
count is claimed. Frontend source hashes match the previous938-test checkpoint;
the final build ran fresh types. Reviewer was not rerun after the parent correction.

Independent native references match24saved/restored/substituted outputs across both
APIs and four page rotations. Final Windows checks exercise keyboard selection,
original-font edit, real-space U+0020 refusal, Undo, save/reopen/reedit, importing
DejaVuSerif and explicit substitution including the actual trailing source space.
All12desktop outputs match independent text and1x/2x full-page pixels. Original
font bytes are retained where requested; substituted text references the exact
selected full-font bytes. Original PDF hashes are preserved. Owned finalPID44932
and earlierPID60984 stopped and absence checked.

Evidence: artifacts/subset-source-eligibility-20261024/checkpoint-final/verification.json.
Source:93c7417c54a38e4aa160c31803654dc0d1d8156e2d49491db7ee51f6042586f5.
Exe:9c6b6642cf0142013eb0558c40ffcf60976baec935dc4c5e387ac69fd9abaf71.
Loaded renderer:3e7bfd03797ecc5f9be06489ee162ca8761ff1482df4c6974d99bdebf9d6d62b.
Red tests and test-harness mistakes (optional sourceText/raw generated neighbor
assumptions and borrowed font-id compile error) remain in their original logs.

Limits: controlled verified CID fixtures, not every font encoding or producer.
Raw grouped/paragraph eligibility intentionally remains unchanged; this exact
subset plus stored paragraph replay was not independently combined. Further
compatibility, usability and performance work remains. No release or parity claim.

## Source-aware subset paragraphs — accepted scoped checkpoint, 2026-10-24

Uniform and styled paragraph inspection now admit verified actual source text
when an embedded subset lacks a space generated only by reader extraction. Output
validation and saved styled replay use independently decoded operands. Raw
snapshots remain authoritative for selection and glyph identity. A rotated/moved
paragraph may alter a neighbor's extracted separator; that fallback now requires
exact actual source text before/after plus unchanged style, bounds, glyphs and
outside-area pixels. Genuine missing glyphs and unsafe source properties remain
refused. No error-string bypass or draft/metadata-derived font proof was added.

Final regression: 266 native passes, 4 opt-in ignores, zero failures across 11
suites. Scoped review found no demonstrated must-fix defects and verified all 11
scope hashes. Fresh debug build/typecheck passed. Frontend source/manifest hashes
match the prior 938-test accepted checkpoint; frontend tests were not rerun.

Both native paragraph modes pass four-rotation inspection/suggestion, edit,
export/reopen and unchanged replay. The Windows styled editor passes keyboard
selection, actual missing-space refusal, fit, preview, Apply, save, Undo, reopen
and unchanged replay. Independent MuPDF/pypdf checks cover 16 native and 8 desktop
saved outputs: actual text/style, original embedded font bytes, exact neighbor
geometry/pixels and exact no-op replay at 1x/2x. Original input hashes are preserved.
Owned desktop PID15080 was stopped and absence checked.

Evidence: artifacts/subset-paragraph-20261024/checkpoint/verification.json.
Source: 00694081f2b129076fa7d26a3ae94cad10065c5937703e04a9b197cbf4565c7a.
Exe: c443226c1efc7c686b7de74d74b52b686a1644d3f8434c828d1da12bc7a22b46.
Loaded PDFium: 3e7bfd03797ecc5f9be06489ee162ca8761ff1482df4c6974d99bdebf9d6d62b.
Inspection/publication/neighbor repros and the omitted-caller compile failure
remain in their original logs; none is counted as final passing evidence.

Limits remain explicit: controlled CID subset with one selected piece and a
standard-font neighbor; no independent line-breaking oracle, highlighted-subset
or multi-piece subset acceptance, broad producer matrix or large-input performance
claim. Group eligibility is unchanged. This closes the prior paragraph-specific
gap for the demonstrated cases; it is not release or Adobe/Foxit parity approval.

## Canvas form filling — accepted scoped checkpoint, 2026-10-24

Fill forms now uses targets on the main document canvas and persistent value
controls in Properties. Navigation and zoom retain the current draft; selecting
another field requires Apply or Reset. Save, tab changes and document mutations
remain guarded until the session closes. A full-page overview remains available
for fields outside a workspace crop. Existing native whole-source transactions,
shared fields, Undo/Redo and saved appearances are retained.

Review reproduced two defects: cross-page non-first selection caused a feedback
loop, and same-field selection could not reopen collapsed Properties. Selection
now resolves the latest request on load and reports changes only at selection
events; each canvas selection also expires the panel's collapsed state. Regression
tests and the final Windows executable exercise both corrections. The second
review found no unresolved product defect. A test-only unsupported query option
caused an intermediate typecheck failure; its correction and all failed evidence
are retained.

Verification: 139 frontend files / 956 tests passed, followed by 10 focused tests
after that test-only type correction. Fresh debug build and typecheck passed.
No native source changed, so native suites were not rerun. Final Windows checks
cover text, multiline, checkbox, radio, choice, editable choice and multiselect;
draft navigation/zoom/locate, shared values, Undo/Redo, intrinsic plus workspace
rotation, optional overview, save/reopen, and clean/dirty collapsed-panel reopening
by pointer, Enter and Space at 800x600. MuPDF/pypdf confirm field values, shared
name appearances on both pages, unchanged pixels outside annotation regions and
unchanged original input. NoRotate marker geometry matches native overview
appearances. All five owned test processes were stopped and absence verified.

Evidence: artifacts/canvas-form-filling-20261024/checkpoint-final/verification.json.
Source: 1d7cac9e17967a8c5397df3ec8d7940868186f9b25f2c55d22e1047addcf1fdc.
Exe: 54b89f9d374191ee99dc53c800b8a08d59d889a62613a78b1a5bfd958b0d8c8a.
Loaded PDFium: 3e7bfd03797ecc5f9be06489ee162ca8761ff1482df4c6974d99bdebf9d6d62b.

Limits: field values are entered in Properties, not directly over PDF glyphs.
Restricted fill-only native save, password-field desktop behavior, exhaustive
crop/NoRotate edges, recovery combinations and broad producer compatibility were
not newly accepted here. This adds no form authoring, calculation scripts, XFA or
signature support, and does not establish release readiness or product parity.

## 2026-10-25 — edited-page UTF-8 text export checkpoint

Save options now offers Export text with current/all/range selection and optional
labeled form values. Native copy rights, immutable composition and bounded
extraction/publication apply. Edited text, added text, crops, rotations and
verified OCR are included; hidden/password fields are omitted. Output uses UTF-8
with a BOM and page separators. Export preserves PDF dirty state and undo history.

Review reproduced two P2 issues: invalid OCR ownership proof aborted export, and
excluded fields consumed the form-value budget. Both were corrected and passed
regression tests. Round 2 found no new actionable defects; all 20 reviewed file
hashes still match. Native verification: 179 library tests passed (3 ignored),
12 form, 9 OCR and 9 text-export tests passed. Full frontend: 142 files / 962 tests
passed before a checkbox styling adjustment; 6 focused tests and fresh build /
typecheck passed after it. No all-native-suite or broad corpus claim is made.

The final Windows run verifies existing-text replacement, unsaved overlay text,
crop/rotation, all-page and selected-range output, labeled values, password
omission, picker cancellation, reachable narrow-window controls, dirty state and
undo. Independent UTF-8/expected-text checks and pypdf source checks pass. Source
bytes are unchanged; cancellation leaves no output or temporary file. All five
owned test app processes were stopped and their absence verified.

Evidence: artifacts/text-export-20261024/checkpoint-final/verification.json.
Final desktop: artifacts/text-export-20261024/desktop-final-4.
Source: b4588679f1da46c57d1fa6b52d921fdf0c15cceca44f2d09efce22ff15dc4b5a.
Exe: 11f535b9a163b4613b29e0fb3c29ea308ffa000713339bd3f7ca3c191fb2715c.
Loaded PDFium: 3e7bfd03797ecc5f9be06489ee162ca8761ff1482df4c6974d99bdebf9d6d62b.

Initial desktop evidence uncovered a real existing-text compatibility failure for
widgets with local appearance fonts and no AcroForm /DR. That failure remains
open and is the next priority. A separately derived explicit-DR fixture allowed
export acceptance; it is not a product correction. Subsequent harness selector
failures and earlier regression failures remain preserved beside the final run.

Limits: plain text does not reconstruct Office/table layout or guarantee visual
visibility/redaction. Scans need existing OCR; comments/ink/images are excluded.
Cancellation is cooperative; late cancellation cannot retract committed output.
The review retains broader producer, field-type, resource-lifetime and filesystem
coverage gaps. This is a scoped checkpoint, not release or Adobe/Foxit parity.

## 2026-10-25 — independent form fonts survive existing-text editing

Fixed the original PyMuPDF missing-AcroForm-DR refusal. The immutable page-content
replacement path now recognizes explicit normal-appearance fonts and inherited
field resources. It preserves font names, DA, field values and source bytes.
Button/signature types no longer require text default-font metadata. Indirect
widget subtype names reach the same checks as direct names. The sole product
file changed is src-tauri/src/page_content_replace.rs.

Review found two P2 issues: inherited-only acceptance could change the later-fill
font after AP resource freezing, and dictionary-shaped malformed fonts passed.
Both reproduced, then passed corrected tests. The correction compares the old
and newly bound fill contexts and refuses a change that would alter that binding;
recognized font kinds receive bounded structural validation. The review report
and failed evidence remain intact. Final corrected bytes were verified by the
coordinator's tests rather than a second independent review.

Final native evidence: 179 library tests (3 ignored), 12 form-filling, 14 page
replacement, 31 occurrence editing (1 ignored), and 9 text-export tests passed:
245 passed / 4 ignored. This is the related suite, not every native integration.
No frontend product code changed; fresh typecheck, frontend build and debug
native build passed. Direct/indirect local and inherited cases retain field
pixels through replacement, save/reopen and occurrence re-edit. Immediate and
later filling match filling the original. MuPDF/pypdf independently confirm
field pixels, unrelated page pixels and values for these native fixtures.

Windows acceptance used the original failing PDF byte-for-byte, without adding
DR or DA. Existing-text edit, Undo/Redo, save/reopen, Customer Ada→Grace, another
text edit, and a second save/reopen passed. Independent MuPDF/pypdf checks confirm
unchanged original bytes and unrelated page pixels; form pixels survive text
edits, and the fill changes pixels only inside Customer. The owned app was stopped
and PID absence verified.

Evidence: artifacts/widget-font-context-20261025/checkpoint/verification.json.
Source: 8a2149fde0207b23d51f8789d708ba290eef22c3c959bffbe7829045cd93d9f0.
Exe: e6c92b4b6a03743bcbc06db045162479afe9410bc2ee45dbcfcfe09c67fa7b12.
Loaded PDFium: 3e7bfd03797ecc5f9be06489ee162ca8761ff1482df4c6974d99bdebf9d6d62b.

Remaining limits: ambiguous page-dependent/fallback fill contexts are refused,
not silently substituted. Font structure validation is not a complete embedded
program/glyph audit. Shared-parent missing-global-DR combinations, checkbox/radio
appearance-state matrices, signature handling and broader producers need further
coverage. Existing document permissions, copy budgets and source ownership remain
intact. No release readiness or Adobe/Foxit parity claim.

## 2026-10-25: physical text-size labels in existing-text dialogs

The original quiz audit found a visible inconsistency: individual text displayed
1 pt while paragraph editing displayed 12 pt. The source uses Tf=1 with a scaled
text matrix. Direct, grouped and reusable-form listings now carry an optional
physical display size: the full transformed vertical em-vector magnitude, with
UserUnit applied once. Dialogs use that measurement, falling back for older
payloads. Existing fontSize semantics, PDF operands and edit identity stay intact.
Unrepresentable optional measurements are omitted instead of rejecting the DTO.

Test-first regressions reproduced the label and optional-overflow failures.
Final related native suites: 237 passed / 3 ignored. Full frontend: 964 passed
in 142 files. Typecheck, frontend build and native debug build passed. Independent
scoped review found no concrete defects; all reviewed product/test hashes still
matched at the final checkpoint. A wrong test-target command ran no tests and is
preserved as failed command evidence, excluded from these totals.

Windows acceptance verified direct nonidentity-Tm text (12 pt), grouped scaled
page text (20.4 pt) and nested reusable-form text (12 pt). Changed-text Apply,
Undo/Redo, save and reopening retained the labels. MuPDF and pypdf independently
confirmed replacement text, physical sizes, starting positions, original input
hashes and unchanged pixels outside the changed text. The original quiz now shows
12 pt and still accepts adding “this” in the paragraph preview. That private
document was not applied/exported; original attachment bytes were rechecked.

Evidence: artifacts/text-display-size-20261025/checkpoint/verification.json.
Source: eaa322233a15a61561cd9cd3937f65ef80cedccfe77a4c8d54074ab6ebe0f827.
Exe: 684ffb63a2afe53ce7791e37e4543c4fa5f8b236a705ab4463f7ac5135fcc694.
Loaded PDFium: 3e7bfd03797ecc5f9be06489ee162ca8761ff1482df4c6974d99bdebf9d6d62b.
Owned PID 28744 was stopped and absence verified. Prior checkpoints preserved.

Limits: this size measures an em vector, not ink height or inferred typographic
intent. Noncommuting nested transforms, signed font sizes and numerical underflow
remain additional coverage opportunities. New direct native tests conditionally
exercise no-op edits when supported; not every native integration suite ran.
The form desktop case uses nested uniform scaling, and the private quiz check is
preview-only. Broad producer compatibility, release readiness and Adobe/Foxit
parity remain unestablished.

## 2026-10-25: original quiz Apply, save and faithful re-edit

Closed the previous preview-only gap for the supplied quiz using the exact
physical-size checkpoint above. No product source changed. A private copy of the
highlighted paragraph accepted a word, Apply, logical-text Undo/Redo, save and
reopening. Its saved paragraph was rediscovered and edited again. A second added
word required Fit area to text, followed by the explicit Preview step, then
Apply and save. Reopening and publishing unchanged content also succeeded.

Two automation failures omitted the required Fit and subsequent Preview actions;
the UI correctly retained the draft and explained the next action. Original
failures and harness snapshots remain intact. The same owned app continued from
those retained drafts; completed document mutations were not repeated.

Independent MuPDF/pypdf checks confirm saved text. All 216 retained nonwhitespace
characters kept font name, size, color and yellow-fill membership at their glyph
centers. Pixels at 144 dpi outside the union of paragraph areas plus 2 pt are
unchanged. Unchanged re-edit produces identical page pixels. Original attachment
and private input bytes are preserved. The fixture has one page, so this is not
an unrelated-page preservation test; highlight membership is not a full edge or
whitespace appearance proof. Full native/frontend suites were not rerun because
product bytes remained identical to the verified checkpoint.

Evidence: artifacts/quiz-roundtrip-20261025/execution.md; detailed document data
and copies remain in its private directory. Source fingerprint rechecked and
loaded renderer verified. Owned PID 72916 stopped and absence verified.

Next compatibility target: paragraphs inside reusable/nested PDF form objects.
Current UI deliberately excludes objectPath runs from paragraph editing; single
run edits already work. Extend occurrence-safe native paragraph transactions,
font/geometry/highlight ownership and save/re-edit coverage before exposing this
workflow. No release readiness or Adobe/Foxit parity claim.


## 2026-10-25: paragraph editing inside reusable PDF objects

Added Edit paragraph for verified nested/reused text objects. The clicked root
invocation is privately promoted to ordinary page text, with original source/path
scope and complete glyph/raster checks. Existing mixed-format selection, typing,
font substitution, fitting, preview and complete-document Apply remain one undo
transaction. Other invocations and duplicate pages stay independent. Saved output
is rediscovered through the existing paragraph-memory workflow.

Review found a preservation-proof gap; a regression reproduced generated space
changing to CRLF despite identical pixels. Actual promotion now compares complete
glyph snapshots and rejects this case. Private flattened measurement retains its
previous authored-glyph comparison. No broader form admission was relaxed.

Evidence: artifacts/form-paragraph-20261025/checkpoint/verification.json. Frontend
988passed/144files. Broader native309passed/5ignored before the scoped correction;
post-correction library+facade191passed/3ignored. Fresh typecheck/Vite/debug build
and source fingerprint passed. Windows verified mixed nested selection, added
words,Fit,Preview,Apply,Undo/Redo,save/reopen/re-edit and unchanged publication.
Independent MuPDF/pypdf verified saved text/styles/comment, unchanged sibling and
second-page pixels at144dpi, and identical all-page pixels for unchanged replay.
A harness failure expected Edit text handles in Select mode; original evidence is
preserved, corrected isolated run passed. OwnedPIDs67476/61660 stopped/absent.

Checkpoint exe: artifacts/form-paragraph-20261025/checkpoint/desktop-build/Folio.exe.
SHA256168a9d83b815c33a5a265aa07d0da03b255d4df395bb0045eca2fc9422c6eeee;
source b328b0a1724e872c8e6b7b49ff5c1f7e8cba0b5bd258510c89d2505d42e60529.
Prior binaries and original/private PDFs remain preserved. No commit or release.

Limits: text-only form graph, original clipping/script/orientation admission;
separator-changing promotion refuses even visually identical cases. Separate
projection tests cover rotation/crop/noncommuting transforms, and facade tests
coverUserUnit1/1.7; their combined facade save/replay path is not yet established.
Mounted stale-session preparation has source guards but only unmount acceptance.
Synthetic desktop corpus is not arbitrary producer, printing, performance, release
or Adobe/Foxit parity evidence. Next work should close the combined geometry gap
and expand producer/performance coverage before widening admission further.


## 2026-10-25: combined paragraph geometry and producer corpus

Closed the previous form-paragraph combined geometry gap without changing product
bytes. New native regression covers eight intrinsic-rotation/UserUnit combinations
with shifted crop/media frames, later duplicate editing, unchanged siblings/pages,
save/reopen and explicit unchanged font-size replay. Added three ReportLab text-flow
and four Platypus/MuPDF imported-wrapper cases, including embedded fonts, mixed
font/color spans and accented text. Final form-paragraph suite: 8 passed, 0 ignored.

MuPDF/pypdf independently verify all 7 producer outputs, retained character styles,
sibling and unrelated-page pixels; all 4 new producer cases also have exact no-op
pixels. One verifier initially clipped the legitimately expanded edit at x=300;
corrected to the independently checked x=350 boundary, with initial evidence retained.
Windows on the same accepted exe passed combined Rotate90+CropBox+UserUnit1.7+
imported mixed-font paragraph editing/fit/preview/undo/redo/save/reopen/no-op.
Independent physical frame, 20.4pt styles, accents and 144dpi preservation checks pass.
Owned PID 42704 stopped/absent. Product fingerprint and original inputs unchanged.

Evidence: artifacts/form-paragraph-corpus-20261025/verification.json. No new build
or unrelated frontend/native rerun: no product code changed. Previous checkpoint
remains current. Mounted stale-session simulation, broad third-party documents,
performance, printing, accessibility, release and Adobe/Foxit parity remain open.
Next implementation target is existing PDF image replacement, a concrete missing
everyday editing capability; preserve occurrence scope, full-source fidelity,
preview ownership and Undo while adding it.


## 2026-10-25: existing PDF image replacement

Added Edit images: select an existing image, choose PNG/JPEG, Fit/Fill/Stretch,
preview Original/Edited with zoom, then Apply as one undo step. Native rewriting
isolates the selected raw Do path, preserves transforms/clipping/paint order and
unrelated shared uses, retains annotation appearance bindings, and publishes a
complete immutable source. Re-editing recognizes structurally verified frames;
seven saved replacements keep graph/file growth bounded. Policy and protected
asset origins remain enforced. Visible image polygons are clipped to page crops.

Evidence: artifacts/existing-image-20261025/checkpoint/verification.json.
Broad native274passed/4ignored; final image9passed. Frontend1003passed/148files,
typecheck and fresh debug build passed. Scoped review found no demonstrated defects;
three specific coverage gaps gained unique-alias, deferred-response and independent
interior-color checks. Windows exercised alpha Fit, EXIF Fill, preview/comparison,
zoom, keyboard/narrow760px layout, Apply/Undo/Redo/save/reopen/re-replacement/no-op
with intrinsic rotation90, crop and UserUnit1.7. Independent MuPDF/pypdf/Pillow
checks confirm text/comments, sibling/page pixels, all eight EXIF orientations,
alpha samples, empty Fit margins, Fill crop samples and exact no-op output.

Initial independent RGB comparison found861 text-edge pixels lightened by1 after
transparency introduction. Equal premultiplied RGBA rendering proves all channels
identical outside the selected frame; font dictionaries and positions were unchanged.
Both verifier versions and diagnosis remain saved. No product tolerance workaround.

Checkpoint exe: artifacts/existing-image-20261025/checkpoint/desktop-build/Folio.exe.
SHA256903ab7bd0aa1213a84229e42210782a382f08d82867ce13177c25519d6cdfd5f;
source95fd3c5e17f219444c1208cc70c6a0b6c135a876319ea3b81fa1463ab84d20c5.
OwnedPID63140 stopped/absent; source fingerprint and authored inputs unchanged.
No prior package overwritten, commit or release.

Limits: explicit Form resource scopes only; inline images, Type3/pattern consumers,
graphics-state soft masks and ambiguous inheritance conservatively refuse. This is
replacement, not secure redaction. Existing-image movement/crop authoring and broader
producer/performance/recovery/printing/a11y acceptance remain open. Next loop should
expand those everyday image controls or address another capability gap; no parity
claim follows from this checkpoint.

### 2026-10-25 — existing image position, size, rotation and removal

The Edit image dialog now offers Replace, Position and size, and Remove. Numeric
physical center/axis-size/clockwise-angle controls follow displayed page rotation,
with aspect locking, exact Reset, explicit comparison/Apply and one-step Undo/Redo.
Raw selected-invocation edits preserve shared images, original masks/color, parent
clipping and paint order. Repeated saved edits coalesce exact local transform groups
and keep resource/operator counts bounded. Remove does not promise secure erasure.

A reflected/sheared stress case reproduced eight PDFium image-edge pixels beyond
the geometric two-pixel envelope. The correction uses exact image-free witnesses:
remove the selected occurrence from each version and require all remaining glyphs,
page geometry and pixels to match. It does not widen the geometric allowance.
Positive, unrelated-paint negative, hidden-paint, stale-path and cleanup tests pass.
Scoped review found no demonstrated defects before this acceptance correction;
its review limits remain recorded, with no automatic rereview claim.

Evidence: artifacts/image-position-20261025/checkpoint/verification.json. Full
frontend1012/149files passed; broad native272/4ignored before correction; corrected
library202/3ignored plus12 image integration passed; final borrowed-annotation
transform/remove save/reopen regression1passed. Fresh debug build passed. Owned
Windows acceptance covered combined workspace/intrinsic rotation/UserUnit1.7,
move/locked resize/angle, compare/Apply/Undo/Redo, narrow invalid-field Reset, exact
saved no-op, removal and replacement after positioning. Independent MuPDF/pypdf
checks confirm actual geometry/colors, clipping, underlying/later paint, unchanged
text/notes/siblings/pages and original hashes. Initial reader-coordinate and tab
locator harness failures, plus the genuine reflected-edge rejection, are preserved.

Exe: artifacts/image-position-20261025/checkpoint/desktop-build/Folio.exe;
SHA256 d668f6a78f3d9672af53cd0c60109436e8a496c2c2e1045bf919f1cbd0c717be.
Source844a691b2e4940d1b972b3cf3a588f79f1c70bdae46fd7f78377554ff7e0037a.
Both owned app processes68948/40624 were stopped by identity and confirmed absent.
Earlier executables/packages remain preserved; no commit/release/parity claim.
Direct canvas handles, image crop authoring, wider producer/resource admission,
printing/performance/accessibility/recovery coverage remain next work. Private quiz
was not retested on this binary. The overarching quality goal remains active.

## 2026-10-25 — Direct on-page existing image controls

Verified checkpoint: `artifacts/image-canvas-20261025/checkpoint-accepted/verification.json`.
Existing image selection now opens a nonmodal workspace on the document page.
Move, corner resize and rotation support shear/reflection, aspect locking, keyboard
steps and Shift snapping. Gestures show an outline; release prepares the actual native
PDF. Multiple adjustments make one Apply/Undo transaction. Zoom/navigation remain
available; other mutations are blocked. Original comparison, precision fields, Reset,
replacement and removal share the same candidate/source ownership controller.

Final evidence: 1,042 frontend tests across 152 files, 33 focused correction tests,
fresh fingerprinted debug build and two Windows workflows at normal/narrow sizes.
Mouse/keyboard movement, resizing, snapped rotation, off-center handle grabs,
Ctrl-wheel cancellation, minimum-size crossing, reading navigation, focus restoration,
Escape, Apply/Undo/Redo and saved reopen passed. Independent MuPDF/pypdf/RGBA checks
confirm saved physical geometry, exact Reset pixels and preserved outside-frame pixels,
text, notes, sibling images and other pages. All original inputs retained their hashes.
Owned test apps were stopped; final PID72660 confirmed absent. Native source hashes
match the preceding image-position checkpoint; this cycle adds no native proof changes.

Review raised three P2 and one P3; all were reproduced and corrected. The final
roundoff guard also rejects nonfinite inputs. Failed tests/builds/desktop runs and
prior binaries remain preserved. No automatic second review or parity/release claim.
Broader producer/resource admission, compact precision controls, image crop authoring,
performance/printing, accessibility and recovery matrices remain open. Overall goal active.

## 2026-10-25 — Reversible existing-image cropping

Verified checkpoint: `artifacts/image-crop-20261025/checkpoint-corrected/verification.json`.
Crop an existing image with corner handles, screen-direction keyboard steps, a sliding
crop window or retained-edge percentage fields. Crop and geometry share one native
Adjust and one Apply/Undo. Saved crops remain editable; Restore recovers their hidden
pixels while retaining other PDF clipping. Precision fields collapse without losing
invalid drafts; aspect lock, status and Apply/Cancel stay outside the settings scroll.

Final checks: 1,059 frontend tests/154 files; 210 native library tests (3 ignored),
15 image integration tests; fresh fingerprinted Windows build. Desktop acceptance
covered crop/combined geometry, pointer cancellation and offset grabs, minimum clamping,
shared images, crop-window movement, Undo/Redo, saved reopen/Restore, Replace/Remove,
reading navigation and normal/narrow/minimum-window controls. Independent MuPDF/pypdf
checks confirm exact restored pixels, retained image/mask bytes, geometry, text, notes,
sibling images, other pages and original input hashes. Loaded PDFium matched the build;
owned final PID64856 was stopped and confirmed absent.

The sole final review found two P2 and one P3: intermediate resize admission, external
crop metadata below the public minimum, and scrolling/hidden essential controls.
All were corrected with regression/desktop evidence. Independent-reader acceptance
also found redundant full-clip edge antialiasing; Restore now removes the selected
wrapper only when its retained child's color context is equivalent and its logical
parent clipping boundary remains stable. Otherwise it retains the local scope.
The first movement harness checked a clamped direction; its corrected test asserts
actual displacement. All failed evidence and old executables remain preserved.

Broader producer/inline-image admission, printing/performance and recovery/security/
accessibility matrices remain open. Expanded precision can leave little page space at
the minimum window height; collapsing it recovers the workspace. The private quiz was
not rerun in this image milestone. This is no release/parity claim; overall goal active.

## 2026-10-25 — Direct paragraph workspace

Verified checkpoint: `artifacts/paragraph-canvas-20261025/checkpoint-corrected/verification.json`.
Uniform and styled paragraph controllers now support editing beside the main PDF
viewport. Four corners and four edge handles resize and reflow at retained font
sizes; pointer release and screen-direction keys queue native previews. Text and
format changes keep explicit Preview. Zoom/scroll/page navigation/Locate retain the
draft, including hidden single-page targets; Apply remains one document Undo step.
The nested font picker preserves the workspace. Invalid fields and incomplete
rasters cannot authorize Apply. Temporary source readers delay candidate disposal.

Final frontend: 1,088 passed  / 158 files. Native: 210 library and 36 related integration
passed, 4 ignored. Fresh corrected Windows checkpoint and loaded PDFium hashes were
verified. Authored mixed-font/UserUnit/crop/rotated duplicate acceptance covers text
and selected-style edits, local Undo/Redo, native reflow, pointer/keyboard geometry,
focus across previews, navigation/picker, invalid drafts, native refusal recovery,
Apply/document Undo/Redo, save/reopen and unchanged re-edit. The 900x600 WebView
viewport retains 112 px of visible text input and reachable actions; unrelated
Properties and the old selection banner are hidden during paragraph editing.

MuPDF/pypdf confirm zero changed pixels outside the authored edit area, untouched
siblings, note contents, retained blue bold 20.4 pt text, selected 22 pt text, measured
rotated area, unchanged originals and exact no-op pixels. Local-only original quiz
acceptance confirms insertion, Apply/UndoRedo, saved reopen and unchanged re-edit;
retained character font/size/color/yellow-fill center membership and surrounding
pixels match. This checks highlight association, not every edge or whitespace.

The sole final review's two P2 and one P3 were reproduced and corrected: queued
preview during font choice, removed focused resize handles, and duplicate automatic
publication after explicit Preview. Final regressions include actual mock font
choice and all four rotated pointer/crop mappings. Initial harness failures
(wrong duplicate target, duplicate tab filename, hardcoded color rounding) and
all prior builds are preserved. Owned PIDs 29604, 41420, 72928, 26172 are stopped/absent.

Native glyph-position caret editing, wider producer/script/typography admission,
performance/low-memory, printing/recovery and broader accessibility matrices remain
open. Uniform fallback is frontend-tested; Windows acceptance used the styled
native controller. No release, parity claim or overall-goal completion.


## 2026-10-25 — Editable batch PDF splitting

Checkpoint: artifacts/pdf-split-20261025/checkpoint-corrected/verification.json.
Save options and Page actions now offer Split PDF. Every-N, selected page boundaries,
and top-level bookmarks partition the complete current workspace once, with visible
filenames/page spans. One native job preserves editable Save behavior, authorizes all
parts before publication, remaps bookmarks and preserves original protection. New
unique folders, handle-bound rollback and atomic cancellation reuse image-export
ownership; 10,000 pages, 1,000 parts and 1 GiB output are bounded.

Verification: 1,099 full frontend passes, then 11 focused passes after the CSS-only
narrow layout correction; fresh TypeScript/build. Native 215 library + 8 split + 8
shared image-export tests passed, 3 ignored. Review's cleanup oracle mismatch and
pending-registration expiry are corrected. Desktop inspection caught zero-height
preview rows at 900x600; a failing probe and fresh corrected-build assertion prove
the table now retains visible height. Original failed artifacts and builds remain.

Final Windows acceptance covers current existing-text and form-value edits, physical
UserUnit crop/rotation, all three split previews/exports, invalid final boundaries,
folder-picker cancellation, unchanged dirty/Undo state, save and editable reopen.
MuPDF/pypdf compare nine PDFs with the saved complete-workspace oracle: exact pixels,
text, editable field values, note contents, retained/pruned bookmark hierarchy and
positive within-part links. Source hash unchanged; loaded PDFium verified. Owned
processes stopped and verified absent. Executable/source hashes are in verification.json.

File-size/custom overlapping splitting, cross-file links and naming templates are
outside this milestone. Full-limit resource/performance stress, shared fields across
parts, broader producer/accessibility/printing/recovery matrices remain open. Legacy
image-export registration's lazy expiry was not changed. No release/parity approval;
the overall quality goal remains active.

## 2026-10-25 — Multi-page organizer

Checkpoint: artifacts/page-organizer-20261025/checkpoint-corrected/verification.json.
The dedicated thumbnail grid supports Ctrl/Shift selection, row-aware keyboard
navigation, group dragging, batch rotation/duplication/deletion/moves, selected-draft
extraction, local Undo/Redo and one parent Apply transaction. Cancel preserves the
parent, extraction retains its dirty/saved state, and deleted destinations retain
valid bookmark ancestors. Original source ownership stays with the workspace.

Verification: full frontend 1,118 tests across 164 files passed before the final
opener guard; 21 focused tests, fresh TypeScript/build and packaged desktop passed
after it. Native regression: 13 AcroForm preservation, 10 bookmark and 5 crop tests.
The review found oversized documents could throw on mount; a failing 10,001-page
case now reports a controlled refusal, while 10,000 is accepted. The entry-point
test deliberately isolates sidebar rendering and is not a full-limit UI benchmark.

Corrected-build Windows acceptance covers edited text/form values/crop, discontiguous
rotation/moves/duplication/deletion, local Undo/Redo, selected extraction, Cancel,
keyboard selection, real pointer group dragging, 900x600 footer/scroll behavior,
one parent Undo/Redo, save/reopen and deletion with retained bookmark ancestry.
A supplementary check waits for all five rotated draft thumbnail rasters; initial
screenshots had captured transient placeholders. MuPDF and pypdf independently
verify three outputs against the edited baseline: exact pixels, text, crop/rotation,
editable widget values, notes, bookmark destinations/ancestor headings and retained
internal links. Original bytes unchanged; loaded PDFium verified; owned PID 23544
stopped and verified absent. Both initial and corrected builds and failed logs remain.

Remaining limits: full-limit grid performance and memory, broader producer/protection,
screen-reader/keyboard/autoscroll matrices, native Save cancellation and recovery/printing
coverage. No commits, release or parity claim. The broad quality goal remains active.

## 2026-10-25 — Large-document thumbnail navigation

Checkpoint: artifacts/large-page-navigation-20261025/checkpoint-final/verification.json.
Measured 100, 1,000 and 10,000-page inputs before changing code. Replaced all-page
thumbnail DOM with nearby fixed-height rows plus focused and actual drag-source rows;
full-model selection/ranges and transactions stay intact. Sidebar has one roving tab
stop with ArrowUp/Down/Home/End activation. Resize preserves logical context after
committing the expanded spacer. Organizer selection/scroll no longer recalculates the
complete dirty digest, and grid-level edge scrolling crosses gaps/selected tiles.

Three samples per document size, same fixture bytes/viewport/machine/debug profile,
no concurrent heavy work during comparison. The large baseline continued the same
native process after an observation timeout. At 10,000 pages, median open 2,039.8 ->
62.7 ms, End 211.9 -> 9.5 ms, Select all 431.7 -> 8.5 ms, clear 453.8 -> 10 ms. Mounted
organizer tiles: 10,000 -> 30; sidebar buttons: 10,000 -> 7. Process-tree private-byte
snapshot 2,729,127,936 -> 913,063,936, not a peak or universal memory claim. At 100 pages,
clear median increased 8.2 -> 10.1 ms; other measured medians improved. Raw samples,
GC/measurement caveats and comparison thresholds are retained in candidate/comparison.json.

Review R1/R2 reproduced red and corrected: middle selected drag-origin retention and
resize scroll clamping against the old spacer. Full suite initially found a sidebar
attribute collision; corrected full run passes 1,136 tests in 168 files. Subsequent
native desktop autoscroll failure corrected at grid level, with final 29 focused tests
and a fresh TypeScript/build. Original snapshots, failed tests, three builds and failed
observation results remain. Native sources/PDFium unchanged from the preceding tested
checkpoint (108 matching native files; 28 prior targeted native passes).

Final Windows acceptance proves far sidebar navigation/raster readiness; a real group
drag from a middle selected page over more than 1,200 scroll pixels; actual near-bottom
resize anchoring; 900x600 far Shift selection; rotation/move/local Undo/Redo/extraction;
and one parent Undo/Redo plus full 10,000-page save. Independent MuPDF verification
checks every page's text/order/dimensions and sampled exact pixels in the five-page
extraction and 10,000-page arranged output. Inputs unchanged. Screenshots inspected,
loaded PDFium verified, owned PIDs 53976/66772/69024 stopped and verified absent.

Important remaining gap: extracting five pages from this large source exceeded a
five-second observation, and full 10,000-page native Save exceeded 60 seconds. Both
same jobs completed successfully; neither was restarted or silently counted as a
failure. Profile native export composition/resource handling next. Main-page placeholder
layout and geometry scanning, very wide/zoomed/screen-reader/drag matrices, repeated
long-lived memory stress and broader producer/protection coverage remain open. This
checkpoint is progress toward the full quality goal, not release or parity approval.


## October 25 checkpoint: faster single-source PDF composition

Verified checkpoint: `artifacts/large-export-20261025/checkpoint/verification.json`.
Executable `8c3bc11eed09616e0b8fde0250d389bb9bd42dda96d7af9fe1eff45af70f1511`,
source fingerprint `c3c98177dc65b2fb92553c515201ee46ebc9d6104cec2746d25e68719427c09e`.

Phase profiling showed that five repeated strict parses dominated extraction from
our 10,000-page source; individual page importing was inexpensive. SourceForm now
privately retains one immutable parse for the duration of eligible single-source
composition, sharing it with form, link, resource and native-comment preservation.
Eligibility is <=8 MiB source bytes and <=100,000 parsed objects. Every validation,
authorization and traversal budget remains; combined/larger sources stay uncached.
The retained parse is dropped before final serialization and protection.

Three samples each at 1,000 and 10,000 pages were measured without simultaneous
builds/tests. At 10,000 pages, median five-page extraction improved 7.05 -> 1.56 s,
and full native export 11.75 -> 5.32 s. Sampled process peak private bytes increased
169,619,456 -> 210,444,288 (about 41 MB). This is a deliberate bounded-admission
latency/memory tradeoff, not a total heap-size guarantee. Highly compressed object
streams can allocate beyond the admission numbers; that coverage remains open.

346 native checks passed, five diagnostics ignored. Coverage includes forms,
bookmarks, protected exports/recovery, resource-name repair, crops, comments,
duplicate occurrences and existing text editing. Frozen-scope review found no
demonstrated defects. A fresh TypeScript/desktop build passed; frontend implementation
was unchanged, so its full suite was not redundantly rerun.

Packaged Windows acceptance rotated/extracted five far pages, moved them to the
start and saved the 10,000-page arrangement. Independent MuPDF verified all saved
page text/dimensions and representative exact pixels, including repeated native
benchmark outputs. An additional packaged save took 7.58 s including dialog and
automation (6.22 s after the dialog helper returned). The attempted IPC wrapper
collected no events, so there is no claimed stage attribution for that desktop run.
The preceding >60 s observation remains unreproduced/unexplained. The second PDF
has fresh IDs/timestamps; after a byte-equality shortcut failed, full semantic and
sampled raster comparison passed. Originals, failed logs and prior builds preserved.
Loaded PDFium matched; owned PID 73464 stopped/absence verified; screenshot inspected.

Next: measure compressed-object-stream memory and repeated long-lived saves before
expanding retention. Broader PDF producer/annotation/security matrices and the
unexplained earlier desktop delay remain gaps. This is verified incremental progress,
not release approval or Adobe/Foxit parity.


## October 25 follow-up: compressed-source and repeated-save memory

Verification: `artifacts/export-memory-20261025/verification.json`. Production source
fingerprint remains `c3c98177dc65b2fb92553c515201ee46ebc9d6104cec2746d25e68719427c09e`;
the last packaged build is still current. Only the opt-in native measurement harness
and local evidence changed. No new production restriction was justified.

Generated two valid redistributable five-page PDFs with compressed object streams:
4,845 bytes containing 3 MiB of string payload and 38,490 bytes containing 36 MiB.
Each old/new executable ran each fixture twice, saving two outputs per run, with
20 ms private-memory sampling. The expanded fixture showed roughly 118 MB peak in
both implementations, while save time fell from about 3.5 s to about 0.6 s. These
payloads live in custom catalog data; this is parser-retention coverage, not a broad
producer/image/form-resource memory guarantee.

A new ignored Windows measurement test holds one engine/source open for sixteen
saves. It passed; private memory after each completed save stayed between 3,530,752
and 3,985,408 bytes, with the final sample below the first, then fell to 2,695,168
after closing the source. No cumulative retention was observed in this workload.
Independent MuPDF checked all 32 outputs/160 pages for exact text, dimensions and
pixels. Original SHA256s remain unchanged. Regenerating the fixtures is supported by
`artifacts/export-memory-20261025/generate.py <new-directory>`; existing inputs are
never overwritten. Exact test and comparison evidence is retained alongside it.

The earlier general retained-heap limitation remains explicit; these two shapes and
sixteen saves do not prove a universal bound. The next user-visible gap is progress
and cancellation for ordinary PDF saving: main Save currently offers only a busy
message while the native composition runs, unlike image/text export and splitting.
Plan that workflow with atomic publication and clean cancellation, retaining all
existing document authorization and preservation checks.

## October 25 checkpoint: ordinary PDF save progress and cancellation

Executable: `artifacts/pdf-save-progress-20261025/checkpoint-reviewed/desktop-build/Folio.exe`.
Verification: adjacent `verification.json`. SHA256
`4ca545429465872b17e848203b8fd4b4be5c148376398af8ba3d79540d737722`;
source fingerprint `aca44de9ee2ce54fd7d453ccf85b355f1134997d719b32653cdde38e7e1f5eae`.

Main Save, editable/flattened save and Ctrl+S use a window-owned job with real
stage/page progress. Cancellation checks run through normalization, composition,
actual text/image/ink appearance finalization and temporary writing. A synced
temporary crosses one atomic commit boundary before final publication; cancellation
accepted earlier preserves the existing destination. A late request cannot turn
a successful save into cancellation. Errors and cancelled/flattened saves retain
editable dirty state. Retry, keyboard cancellation, focus restoration and unmount
cleanup have targeted coverage. Extraction and organizer dialogs keep their existing
flow to avoid competing modal focus traps.

Final validation: 1,151 frontend tests in 171 files; 313 native tests, three existing
ignored diagnostics; TypeScript/Vite/debug build. Native coverage includes protected
credentials/permissions, denied edits/source overwrites, locked destinations,
temporary cleanup, forms, comments, links, crops, text/images and physical scaling.
The single scoped review found TypeScript narrowing, a transient-ID test comparison,
and missing cancellation inside portable overlay finalization. All three were
corrected; the latter has a failing-then-passing integration test and a single-page
test proving later appearances are skipped. Original review, hashes and failed logs
remain intact; `coordinator-response.md` records the corrections, not a second review.

Packaged Windows acceptance cancelled the native Save dialog, cancelled a 10,000-page
composition with no output, retried successfully and verified flattened export kept
dirty state. Focus returned to Save a copy; no page errors. Independent MuPDF verified
text/dimensions on 20,005 output pages, exact pixels on twelve sampled large-document
pages and all five feature pages, plus form values, comments, links and bookmarks.
Input hashes are unchanged and no temporary export files remain. Loaded PDFium
matched the build. Owned PIDs 34244 and 63548 were stopped and absence verified.
Progress and completed-window screenshots were inspected.

Preserved limitations/failures: the first desktop observer waited for a brief Copying
stage that was not rendered; it never requested cancellation and the save completed.
Its output/logs are retained. A fresh profile targeting the visible Applying stage
passed. One parallel frontend run timed out in an existing paragraph test while
Cargo compiled; the corrected four-worker suite passed twice without relaxing test
timeouts. The pre-review executable is preserved separately and is not this checkpoint.

Cancellation remains cooperative across individual parser/PDFium/encryption calls.
Broader producer/security matrices, screen-reader acceptance and commercial parity
remain open. The work is uncommitted with prior inputs/builds preserved for later
integration; no release, merge or Adobe/Foxit parity approval is claimed.

## October 25: verified shared on-page form entry

Executable: `artifacts/on-page-form-entry-20261025/checkpoint-corrected/desktop-build/Folio.exe`.
Verification: adjacent `verification.json`. SHA256
`7b77c97a46049a10f50a736f6687b3219e4a3aa1ec92a3e426ca3de3c66ad02a`;
source fingerprint `ef5e0d72369c3428b9e60959dc7aafaaf61a30317a80b904e92ac4657a8a4705`.

Canvas field selection now opens an upright draft card beside the actual projected
widget target. It shares draft, native Apply, Reset, errors and pending guards with
Properties. It supports all current value kinds, keyboard Apply/Escape, source
refresh, and target disappearance without discarding the draft. Anchors bind the
adapter, page occurrence, source, annotation, geometry and exact mounted element.

The single review found two focus defects. Both were reproduced in the old Windows
candidate and in four failing regressions. Corrections route repeated selection to
the visible card and explicitly reveal Properties before dismissal focus. Ordinary
portal focus does not expand Properties; intentional external focus is preserved.
The original review, snapshot and failures remain, with a coordinator response and
corrected hashes. No second independent review was requested.

Validation: 1,174 frontend tests in 173 files, TypeScript/Vite/debug build, and 35
native form/protection/preservation tests. Native product sources match the prior
save-progress checkpoint. Real Windows acceptance covered every supported field
kind, shared fields, Undo/Redo, intrinsic/workspace rotations, zoom/scroll/locate,
900x600 and 800x600 bounds, mouse/Enter/Space reselection, collapsed-panel Escape,
Use Properties and scroll handoffs, save and reopen. MuPDF/pypdf independently
verified values, source preservation, shared updates, NoRotate appearance alignment,
and unchanged pixels outside annotation regions. Screenshots were inspected;
loaded PDFium matched the build and owned PID 68288 was stopped and absence checked.

Preserved failures: the first desktop harness tried to collapse Properties at 900
pixels, above its responsive threshold; the corrected run retains that bounds check
and uses 800 pixels for collapsed-panel checks. A concurrent full suite timed out
in an existing font test; the four-worker rerun passed without relaxing timeouts.
The pre-review candidate and source inputs remain intact.

The card is not exact over-glyph/native-font typing. Full IME, screen-reader and
broader observer/virtualization timing acceptance remain open, as do broader PDF
producer and security matrices. No commercial parity or release claim; broad goal
remains active and work is uncommitted.

## October 25: verified edited-copy password security

Executable: `artifacts/protected-copy-20261025/checkpoint/desktop-build/Folio.exe`.
Verification: adjacent `verification.json`. SHA256
`741f0a34b28ae84c9b44d13e6d02e524520668f98978899017af7e3071af1057`;
source fingerprint `f297afefc4c2775c39450531e3200286b7095a5d45e777a7bd72e695ca8b0daf`.

Save options now provides Security settings for an edited copy: new AES-256 revision-6
passwords and permissions, or owner-authorized removal. Every protected input needs
native owner authorization, including readers permitted all editing. Explicit changes
allow mixed owner-unlocked sources; ordinary Save retains its prior preservation and
mixed-protection rules. The current document, dirty state, history and recovery stay
unchanged. Unicode normalization, length/equality checks, secure random file keys,
permission dependencies and redacted debug data are native enforced. No plaintext
intermediate output is written. UI passwords clear after settlement/cancel and remain
outside page plans/history/recovery. Cancellation uses the existing atomic save path.

Validation: 1,186 frontend tests in 176 files, 62 native protection/save/form tests,
TypeScript/Vite and Windows debug build. The single final review found no demonstrated
defects; all twenty reviewed hashes match. Earlier native unknown-field and two
cancellation-lifecycle defects have retained failing-then-passing evidence.

Windows acceptance edited a form and rotated a page, cancelled/retried the Save
picker, opened with Unicode reader credentials, rejected reader security changes,
unlocked with the owner password, replaced passwords, removed protection, and opened
a permissions-only copy. It also checked normalization-equivalent password rejection,
retry, unchanged dirty/Undo state, and 800x600 keyboard focus. Screenshots inspected.
Independent MuPDF/pypdf checks validated six outputs/thirty pages: credentials,
AESV3/revision6/actual 32-byte keys, signed/reserved permission bits and decrypted
/Perms authentication, field values, links, comments, bookmarks, exact text and pixels.
Four new policies use distinct keys; ordinary Save retains the old key. Nine recovery
files contained none of the synthetic passwords in UTF-8/UTF-16LE plaintext.
Original hashes remain unchanged; loaded PDFium matched; owned test PIDs61880/38516
were stopped and absence checked. No user editor or original PDF was modified.

Preserved validation failures: the first harness used an exact label lookup including
select options; role/name fixed it. An independent assertion incorrectly required
optional encryption /Length; AESV3 filter and actual key checks now enforce the right
rule, supported by Adobe-hosted ISO Table25. A live recovery-file lock blocked scanning
until verified process shutdown. These failures did not require post-review product
changes. Metadata-stream variants, all permission combinations, broad producers,
physical units, signing/certificates/XFA and redaction remain gaps; no release or
commercial-parity claim. Work stays uncommitted and the overarching goal active.


## October 25: verified common form field authoring

Executable: `artifacts/form-authoring-20261025/checkpoint-final/desktop-build/Folio.exe`.
Verification: adjacent `verification.json`. SHA256
`5e71a69f0c5f19226db856132157c910bc3c4a52993d40dd7996d330033cadcc`;
source fingerprint `ddf20068e03f51435eeb7b20e5a33d43fe19087b1dd602aae44bb313bd60c86d`.

Create form field adds single/multiline text, checkbox, dropdown and single/multiple
selection lists. Physical-point placement supports mouse move, keyboard move/resize
and numeric controls with crop containment. Native Preview precedes Apply; changing
any definition invalidates the candidate. One Undo restores creation, and Fill forms
uses the existing value-editing workflow. Repeated source pages isolate the chosen
occurrence while existing shared field identities, links, comments and bookmarks
remain connected. Native content-edit and annotation permissions are required;
duplicate isolation also requires assembly. Names are unique across the source and
may be Unicode; Helvetica choice labels use an explicitly checked WinAnsi repertoire.

Validation: 1,194 frontend tests in 178 files; final native run 233 library tests
(three ignored), 13 AcroForm preservation, eight authoring and 12 filling tests.
The earlier unchanged occurrence suite passed 31 tests, one ignored. TypeScript/Vite
and the final Windows debug build passed. Ninety-six saved annotation-only MuPDF
rasters cover 48 filled-text and 48 unfilled-list combinations of intrinsic/workspace
quarter-turns and UserUnit 1/1.7/3. Every rotation matches its same-unit reference
pixel-for-pixel at 144dpi; visible list rows include accented and Euro glyphs.

The single final review found two P1 expansion-budget issues and one P2 unfilled-list
appearance issue. All have observed red-to-green regressions. Authoring now budgets
resolved names, qualified-prefix expansion and retained names before allocation;
resolved Type/Subtype/FT copies are charged before graph cloning. Creation carries
its exact annotation index and validates only that widget under a finite budget,
without reading unrelated choice data. Unfilled lists have clipped, oriented local
Helvetica appearances. Repeated authoring prunes obsolete form/resource dictionaries.
The retention test distinguishes legitimate serialized XRef streams from stale roots.
Review and coordinator response remain in `artifacts/form-authoring-review`.

Final Windows acceptance creates five fields on a rotated duplicate, fills all values,
checks Undo/Redo and cancelled candidates, saves/reopens, and verifies the original
occurrence lacks the added fields. It checks duplicate-name rejection, retained-crop
containment, real pointer move, keyboard resizing and 640px controls. Final screenshot
inspection led to a scoped CSS specificity fix: wide dialogs now exceed 900px with
page previews over 600px at a 1280px viewport. The full desktop workflow was rerun on
the resulting executable. MuPDF/pypdf independently verified all values, five existing
fields, five unchanged original pages, links/bookmarks and exact 72dpi pixels outside
the created-field regions. Input hashes are unchanged. Loaded PDFium matched the
build; final owned PID35696 was stopped and absence checked. Earlier owned test apps
were also stopped; all earlier binaries and failure evidence remain intact.

Preserved failures include missing-API red tests, negative-width admission, unsupported
choice glyphs, stale-root accumulation, the three review cases and related resolved
metadata amplification. A test incorrectly counted the serializer XRef stream as a
stale object; the corrected oracle permits only that stream. Desktop initially used
an exact label lookup including select option text; role/name fixed the harness.
Independent multiline comparison initially expected CR instead of the actual CRLF;
the verifier now normalizes both supported line endings. No user source was modified.

Radio authoring, existing-field design editing/removal, custom field fonts, calculation
scripts, signing/XFA, broader malformed graph and producer matrices, and broader
accessibility/IME checks remain gaps. General existing-field enumeration still uses
an unlimited aggregate value budget: tightening that inherited API is the next quality
priority, separate from the new bounded single-widget creation validation. No commercial
parity, release, commit or merge claim; the overarching goal remains active.


## 2026-10-25 — bounded existing-form inspection

Latest verified development executable:
`artifacts/form-inspection-budget-20261025/checkpoint/desktop-build/Folio.exe`.
SHA-256 `3844b6b8e95dce1dd47cd138f99be37e1b1c54e0e082b756aad99f8a72009d87`;
source fingerprint `1e69d254cd914707049f757cddb1f2db81a99330179d26c0ecfa8b9d842751bb`.
The adjacent `verification.json` binds build, tests, renderer, desktop and cleanup.

Existing field enumeration and single-field filling now have a conservative 8 MiB
inspection budget. Native string lengths and minimum cost are checked before reading
payloads; UTF-16 validity and exact UTF-8 size are checked before decoded allocation.
Vector capacities, fallback labels, kind/reason strings and duplicated selections
are accounted. Text line endings normalize in owned storage. Authoring's smaller
budget and text export's filter-before-read behavior remain intact. Failed inspection
no longer falsely says the page has no fields. No partial field model is returned.

Observed red-to-green failures cover the too-late native string budget, shared
option amplification and misleading empty-page guidance. Final native regression:
298 passed across library, AcroForm preservation, authoring, filling, inspection,
protected source/copy and text export; three library tests ignored. Frontend:
1,195 passed in 179 files. TypeScript/Vite and native debug build passed. The single
scoped reviewer found no actionable P0–P3 findings; coverage gaps remain in
`artifacts/form-inspection-budget-review/review.md` and coordinator response.

A 9,590-byte synthetic source expands shared options beyond the model budget.
Windows acceptance verifies refusal, continued normal-page filling, Undo/Redo,
save/reopen and preserved source bytes. The first harness attempt hit its default
five-second assertion while fields were still loading; a live subsequent read
confirmed the original value. The explicit loading wait passed from fresh profiles.
All three owned test PIDs (38124, 18196, 70552) were stopped and absence checked.
The loaded renderer matched the build. No source originals or prior binaries changed.

Independent checking first compared document-local indirect object IDs; comparing
all resolved option values corrects that oracle and passes. The missing-appearance
source then failed MuPDF raster equivalence: MuPDF synthesizes source list appearances
differently from the saved PDFium appearances. Native source/reopened screenshot
page regions are exact, but that does not establish cross-reader equality. Both the
slow raster attempt and failure remain preserved. A second synthetic source with
explicit widget appearances retains the same oversized shared data and passes the
entire fresh Windows workflow. MuPDF/pypdf independently verify all six unchanged
choice fields, the saved text value, exact first-page pixels and exact pixels outside
the edited field on page two. No product change was made to obtain this pass.

Limits: the budget covers each retained Rust inspection model, not total operation
or process memory, PDFium, parsing, rendering, serialization, allocator overhead or
vector-reallocation overlap. One separate UTF-16 scratch may use 65,538 bytes. Valid
large forms may be refused before 8 MiB of logical payload because accounting is
conservative. Lazy field/option loading, missing-appearance interoperability and
synthesis performance, additional budget-boundary/producer/accessibility coverage,
radio authoring and existing-field definition editing remain unfinished. No release,
commit, merge or commercial-parity claim; the broad project goal remains active.

## 2026-10-25 — labeled radio-group creation

Latest verified development executable:
`artifacts/radio-authoring-20261025/checkpoint-corrected/desktop-build/Folio.exe`.
SHA-256 `3634eded22bce18a2e0dab51183e03f3d14aec6da71850cf18257f14d1260584`;
source fingerprint `582f340f6a158312845c908227114070a9c07bc6f30cfbcf584304455764f08b`.
The adjacent `verification.json` binds tests, build, loaded renderer and acceptance.

Create form field now offers complete vertical radio groups with 2–32 unique,
visible Helvetica WinAnsi captions. Creation is one immutable transaction with
placement, resize, preview and Undo/Redo. Too-small frames refuse rather than
truncate. Filling selects one choice, retaining human-readable export labels and
saved selection across reopen. Native validation reads only new widget values with
bounded per-widget inspection; existing resource and permission checks remain.

One final scoped reviewer found large accented captions could clip in an accepted
minimum-height row. The parent reproduced the failure and centered the baseline
using Helvetica's full AFM vertical bounds. Corrected native regression passes
291 tests in seven suites, three ignored; frontend passes 1,197 in 180 files.
TypeScript/Vite/native build passed. Independent unclipped reference captions verify
100 pt Å and Á in both states across four transforms (eight exact ink-mask cases).
All 48 rotation/unit cases pass exact threshold-128 ink masks with channel delta
at most 16/255 and changed crop pixels at most 0.1%. The failed exact-grayscale
comparison remains preserved; transform consistency is not exact grayscale equality.

Windows acceptance passed on the corrected binary: rotated duplicate creation,
640px keyboard placement, height refusal, preview, creation/fill Undo/Redo,
cancelled creation, exclusive switching and save/reopen. Independent MuPDF/pypdf
checking confirms the saved selected value, five unchanged original pages and
fields, and exact pixels outside the group at 72 dpi. Link/bookmark counts were
checked; broader semantic preservation is not established by those counts alone.
Original source bytes remain unchanged. Both owned PIDs52944/23924 were stopped
and absence checked. Loaded PDFium matches the build manifest.

The first full frontend run's unrelated image-edit timeout is retained; the unchanged
test passed alone, then the unchanged suite passed with four workers. The first
desktop harness missed an exact label lookup; the actual textbox role/name fixed
the locator and the entire workflow passed from a fresh profile. Neither correction
weakened product assertions. Original builds and red/failed evidence remain intact.

Remaining gaps include custom fonts, arbitrary button arrangements, existing-group
definition editing, lazy loading of large forms, and broader producer, accessibility,
resource and font-boundary coverage. No release, commit, merge or commercial-parity
claim; the broad project goal remains active.


## 2026-10-25 — existing field position and size

Latest verified development executable:
`artifacts/form-position-20261025/checkpoint-corrected/desktop-build/Folio.exe`.
SHA-256 `f401b48fed241a294ad13f959415b66e00fa9b06f9e059b2e0993e99f5ab9b56`;
source fingerprint `d70c6aa0bca1d30929edd88a788709a8dfbc250b91fb2a4f5d4f9107ed170893`.
The adjacent verification.json binds build, renderer, tests and desktop evidence.

Fill forms now offers Position and size for a selected common widget. Numeric,
pointer and keyboard controls prepare a native preview; Apply is one Undo step.
The native transaction changes only Rect, preserving field definitions, appearance
resources, actions and shared values. Duplicate-page positioning isolates geometry.
Resize scales saved artwork; later filling uses the original text settings. This
tradeoff is stated in the dialog; typography-preserving reflow remains unfinished.

Single review found two admission defects: original aliases could be normalized by
page duplication before their check, and malformed normal appearance dictionaries
could be accepted without an applicable stream. Both reproduced red and now pass
regressions. Original-source validation precedes copying/native inspection, and all
appearance states require usable streams plus current-state membership. The separate
shared-text fixture defect was corrected by retaining its actual exported parent.
Final native regression: 289 passed in seven suites, three ignored. Frontend: 1202
passed in 182 files. TypeScript/Vite/native debug build passed. Eight positioning tests
and twelve independent rotation/unit/crop output comparisons passed; text resize also
compares the complete resolved saved appearance graph.

Windows acceptance passed numeric and pointer move/resize, keyboard move/resize,
640px preview invalidation, main-page hit targets, Undo/Redo, cancellation, filling
and save/reopen. Five original pages/values remain exact after the layout change.
Later filling intentionally updates both widgets of the duplicated shared field;
four unrelated pages/fields and pixels outside affected rectangles remain unchanged.
Independent MuPDF/pypdf checks verify this distinction, saved geometry and values.
Link/bookmark counts were checked, not exhaustive semantic equivalence. The first
Windows test incorrectly expected independent duplicate values; its failure remains
preserved. The corrected workflow saves layout separately before filling. No product
change was made for that oracle correction. Source bytes and earlier binaries remain
untouched; owned PIDs48300/60072 stopped and absence checked. Screenshots inspected.

Limits: fixed-view, locked, hidden, reused-object and missing/malformed-appearance
widgets are refused. Broader producer, appearance, permission, resource high-water,
dialog-failure and accessibility matrices remain. Existing field-definition edits,
custom fonts and lazy loading of large forms remain separate gaps. No release,
commit, merge or commercial-parity claim; broad goal remains active.


## 2026-10-25 — text-field resize reflow

Latest verified development executable:
`artifacts/form-reflow-20261025/checkpoint-corrected/desktop-build/Folio.exe`.
SHA-256 `d6f10c4a5bf40565a2a6c856c547df98a8e57721568606bd5857e71417b10694`;
source fingerprint `30de13ac66b1b5a293960042752cc16734ac93707af70d31c5dacf2c48fbfe09`.
The adjacent verification.json binds native/frontend/build/renderer/desktop evidence.

Text fields default to Reflow with field settings when resized. An isolated native
one-widget probe lays out the unchanged value with the source-bound font, then a
bounded font-graph proof precedes grafting only the selected normal appearance.
Original field metadata, shared values, sibling appearances and global resources stay
intact; move-only operations retain exact saved APs. Explicit saved-appearance scaling
remains available. Replaced appearance graphs are pruned;12 sequential resizes remain
bounded by object-count regression. This is not a measured memory high-water claim.

The single final review found3 P2 defects, all reproduced red and corrected green:
private DA color is canonicalized in execution order; unsupported fractional/custom
borders refuse reflow; resource traversal rejects untyped field/widget/action ownership
markers. Source DA and border metadata are not rewritten. Original findings, failing
logs, pre-correction binaries and coordinator dispositions are retained.

Final native regression:304 passed in8 suites,3 ignored. Frontend:1204 passed in182
files. TypeScript/Vite/native debug build passed. Independent pypdf/MuPDF checks cover
22 normal appearances (including conflicting-color cases),12 page rotation/unit/crop
cases, physical geometry and exact pixels outside old/new fields with2px margins.
Windows acceptance covers default reflow, explicit scaling, mode invalidation,
narrow640px preview, keyboard edits, Apply/Undo/Redo, later fill and save/reopen.
Thin-border refusal invalidates a prior successful candidate; scaling remains usable.
Independent saved-output checks confirm12pt wrapping, complete values, original-page
pixels and shared-field identity. Owned PIDs19556/54828/68692 are stopped and absent.

Limits: reflow currently supports text fields with a source-bound font, supported
DA color/font operators and solid integer-width borders. Thin/dashed/rounded or
ambiguous borders, unsupported text state and substituted fonts require scaling.
Fixed-size text can clip in a smaller field. Other field types retain scaling.
Broader embedded/mixed-script fonts, widget MK rotation, shared inherited settings,
producer/resource/accessibility/performance cases remain. Ordinary later filling of
conflicting DA color operators is a separate existing native limitation; carrying
canonical color handling into that path is a concrete follow-up. Existing-field
settings editing, large-form lazy loading and custom fonts remain broader gaps.
No release, commit, merge or Adobe/Foxit parity claim; broad goal stays active.


## 2026-10-25 — faithful ordinary form-fill colors

Latest verified development executable:
`artifacts/form-fill-color-20261025/checkpoint-corrected/desktop-build/Folio.exe`.
SHA-256 `49dad6b0bfd0760cdabf2287c8e9f737c2dec6a57a0def0d6ec1243bb1b8caee`;
source fingerprint `a11a78fc6ac9ad759aa487ff7e623833ffdea34e3411dbab3b2c52d44342a25d`.
The adjacent verification.json binds the executable, renderer, complete native run,
frontend, direct probes, desktop and independent saved-output evidence.

Ordinary native form filling now uses the final valid device color instruction in
DA order, including repeated/mixed gray, RGB and CMYK instructions. The pinned
PDFium v3 patch changes color lookup only; font parsing and source settings remain
unchanged. Linked widgets retain their local/inherited colors across repeated fills.
The source recipe verifies three patches, source/DLL hashes and direct probes;
setup rejects an older or mismatched dependency. Previous v2 resources, first v3
candidate, failed probes, review freeze and prior accepted executables are retained.

The final review found an escaped-parenthesis tokenizer defect. Both cases were
reproduced against the first candidate; the archived v2 regression control passed.
The correction skips escaped/nested strings locally before parsing color tokens.
All33 color comparisons pass, along with18 inheritance,10 advance and2 AllCap
controls. Eleven focused native tests pass; an independent reader confirms21 saved
normal appearances. Setup tamper/provenance checks:9 passed. No rereview was used.

Full corrected native regression completed:972 passed,0 failed,11 ignored across95
suites. The ignored diagnostic/private-source/benchmark/printing cases are listed
individually in verification.json. Frontend:1204 passed in182 files on the bounded
rerun; the original single five-second timeout and focused passing rerun are kept.
TypeScript/Vite/native debug build passed and source fingerprints stayed unchanged.
The interrupted first-candidate full run is partial evidence only, not a passing run.

Windows acceptance covers Fill/Undo/Redo/save/reopen and a narrow640px edit of a
linked differently colored widget. Independent readers verify complete values,
red/blue12pt appearances, unchanged rectangles, shared parent identity, local versus
inherited style ownership, names/labels/flags and exact untouched reference-page
pixels. A separate native API harness opened12 synthetic rotation/UserUnit fixtures,
reflowed their nonempty text widgets and filled their empty widgets without changing
neighbor values. This harness is supplemental API evidence, not additional UI
acceptance. Owned app PIDs3456 and23572 were stopped and absence recorded.

Limits: device default colors only, not arbitrary color-space interpretation.
Finite components are clipped; nonrepresentable/nonfinite numbers discard pending
operands. Color lookup retains four operands and scans linearly but has no absolute
native token/time budget. Empty-cache dependency rebuild, broader producer/font/
accessibility/performance and printing acceptance remain separate. No release,
commit, merge or Adobe/Foxit parity claim; the broad goal stays active.

Follow-up completed below: existing text-widget font size, original/custom text
color and alignment, with selected-widget preview/Undo and saved original-font proof. Design and plan:
`docs/superpowers/specs/2026-10-25-form-text-appearance-design.md` and
`docs/superpowers/plans/2026-10-25-form-text-appearance.md`. Eighteen baseline files
and12 synthetic independently/native-verified fixtures supplied the implementation baseline.

## 2026-10-25 — selected text-field appearance

Verified development executable:
`artifacts/form-text-appearance-20261025/checkpoint-corrected/desktop-build/Folio.exe`.
SHA-256: `856e96fcb6b5dac354c5be8acec465185f652a74490eaa8da7b295298480c8c2`.
Source fingerprint: `4480aa980a8c9aa855b41e138b700067eedfed5de54c4185bffe8aeb7ea3fd12`.
The renderer remains the verified v3 ordered-color PDFium. Evidence is bound in
the adjacent `verification.json`; earlier executables and failed runs are preserved.

**Fill forms → Text appearance…** now shows the original font, physical font size,
Auto fit, alignment, and Original color versus explicit Custom RGB. The selected
widget gets a native preview and one-step Apply/Undo/Redo. Shared values, sibling
appearances, source fonts, field metadata/actions, geometry, protection and page
occurrences are preserved within the admitted cases. Unchanged size/color settings
are omitted from requests. Original CMYK/gray is not implicitly converted to RGB.

The final review identified three defects. Public regressions reproduced custom
paint loss, visible text settings differing from DA, and cleanup through a changed
adapter. Corrections conservatively admit ordinary text and dictionary-backed solid
rectangular borders/backgrounds; check visible fixed size/color and neutral text
scaling; account for Auto fit; and retain the producing adapter with each candidate.
Custom painting, altered paint order/clipping and ambiguous visible/default settings
are refused. The original review and parent response are retained; no rereview.

Corrected evidence: **45 native tests** across appearance/filling/positioning/reflow,
**1,215 frontend tests** in184 files, TypeScript/Vite/native build and unchanged build
fingerprint. Native coverage includes empty, embedded, single-line, multiline and
plain comb fields; AP-bound font-program identity; shared/repeated occurrences;
UserUnit1/1.7/2 and rotations; unchanged fractional CMYK; Auto fit save→reopen→fill;
readonly fields, alternate artwork, protected copies and repeated-edit retention.
Twelve saved PDFs were independently checked for settings and unchanged sibling/page
pixels. The prior972-test full native renderer run is baseline evidence, not a new
full native run for this feature.

The corrected Windows executable passed size/alignment/color preview, Apply,
Undo/Redo, later filling, save/reopen, Auto fit and a640px empty-field workflow.
Two adversarial PDFs displayed a refusal with disabled Preview/Apply and unchanged
history/source. Independent PyMuPDF/pypdf checks verified all four desktop outputs,
including actual CMYK operators (PyMuPDF's widget-color accessor does not report
CMYK correctly), complete shared values, metadata/actions, rectangles and unchanged
page paint. Owned process53672 was stopped. Earlier harness locator failures remain
recorded; they were not product defects.

Limits: original font only; conservative AP support; some valid producer-specific
artwork, borders, transforms or visible/default disagreements cannot be restyled.
Fixed-size text can clip. No exhaustive malformed/alias/flag/crop matrix, broad
producer/performance/printing/accessibility acceptance, or Adobe/Foxit parity claim.
The next cycle should prioritize broader real-PDF editing compatibility and field
definition controls, using the remaining review coverage gaps to choose concrete cases.

## Saved field answer preservation — October 25

Latest verified development executable:
`artifacts/form-appearance-value-20261025/checkpoint-corrected/desktop-build/Folio.exe`.
Executable SHA-256: `f7e9556a73c69d24193a9d2a5207da22515ca7cd43d519792f7ecdf8c2f77786`.
Source fingerprint: `a58aba09e189eda1a9b0f0ba3762f3ba714813450ba1e1c5738be02a8e2736a7`.
Evidence: `artifacts/form-appearance-value-20261025/checkpoint-corrected/verification.json`.

A public regression reproduced an appearance-only edit changing the saved answer
`Visible answer` into the different stored field value `Original value`. Inspection
now copies the admitted appearance/resources into a bounded private page and compares
native Unicode text with the stored value before editing and before publishing a
candidate. Real spaces require matching boundaries; generated wrapping/comb separators
do not invent characters. Inconsistent, missing nonempty, or unreadable answers are
refused with a direction to explicit form filling. Source values are not inferred or
silently repaired. Value limits precede decoding; UTF-8 encoding markers are stripped
and incomplete UTF-16 is refused.

The final scoped review found an indirect-BBox compatibility regression. Its public
test failed before the correction and passes afterward: both the bounds array and
all four coordinates are resolved into direct numbers for the private page. Direct
and indirect combinations pass inspection, mutation and reinspection. The original
review, failed logs, frozen sources and parent disposition are preserved; no rereview.

Corrected verification: **297 native tests passed, 3 ignored**, comprising246 library
and51 focused integration tests; **1,215 frontend tests in184 files** passed. Only a
native source file changed after the frontend gate; frontend hashes remain identical.
TypeScript/Vite/native build passed and its complete source fingerprint was rechecked.
Existing embedded-font preservation and populated ASCII reopen inspection passed;
populated non-ASCII embedded restyling remains a coverage gap.

The corrected Windows workflow began with indirect bounds and coordinates whose
three rendered input pages independently matched the original. Size/color/alignment,
Auto fit, Preview/Apply, Undo/Redo, later filling,640px layout and save/reopen passed.
Three inconsistent-answer fixtures were refused with disabled editing actions and
unchanged source/history. PyMuPDF/pypdf independently verified four saved files for
values, settings, shared field identity, actions/defaults/geometry and unchanged page
paint. Owned test process25028 was stopped and its absence recorded. Earlier binaries
and failed evidence remain intact.

Limits: native extraction can refuse ambiguous mappings; character limits apply after
native text-page construction and are not a hard native memory/time guarantee. The
original-font and conservative artwork restrictions remain. Fixed-size text can clip.
Malformed encoding/near-limit cases, populated non-ASCII embedded restyling and broad
producer/printing/accessibility acceptance remain explicit gaps. No release or
Adobe/Foxit parity approval is implied; the overall goal remains active.

## Existing field properties — October 25

Latest verified development executable:
`artifacts/form-properties-20261025/checkpoint-final/desktop-build/Folio.exe`.
Executable SHA-256: `6fdd49266353be54b240c3a9fd6c09f63a3560a636d2a3efb5f300dd164d85ef`.
Source fingerprint: `39e90e0a4a6163ce036310aaffaa6bd37b7fa3255f27a18f59d03b6b4792f6c4`.
Evidence: `artifacts/form-properties-20261025/checkpoint-final/verification.json`.

Fill forms now offers Field properties for supported existing text, checkbox,
radio and choice fields: partial name, tooltip, Read only and Required. One immutable
source transaction updates all linked appearances and duplicated source occurrences
with one Undo/Redo step. Original widgets, values/defaults, appearances, resources,
geometry and unrelated field flags remain intact. Read-only definitions can be
unlocked. Changed settings alone are validated and sent. Standard ResetForm,
SubmitForm and Hide name targets are rewritten locally without changing shared
string objects or reference targets. Script/import/unknown-action dependencies
prevent renaming while leaving tooltip and flag changes available.

The final scoped review identified three P2 defects; all reproduced and were fixed:
native display-label fallback for empty tooltips, ambiguous unnamed-terminal action
scope, and inconsistent UTF-8 BOM name decoding. Canonical names now share the same
bounded decoder as action targets, before and after serialization. Prospective full
names are confirmed. Unnamed terminal fields refuse renaming; explicitly empty
partial names remain distinct. Original review, snapshot and parent disposition
are preserved, with no second review.

Real Windows acceptance additionally found later filling refused a saved widget
ResetForm action because an obsolete unreferenced action inflated the restoration
count. A public regression reproduced it. The private editing copy now prunes
unreachable objects before masking/counting actions; loss of a live action still
fails a dedicated regression. This parent-owned follow-up was not independently
reviewed. Its exact prior source is archived against the prior build fingerprint.

Final gates: **311 native tests passed, 3 ignored** (249 library and 62 focused
integration tests); **1,225 frontend tests in 186 files** passed. Frontend/package
hashes are unchanged since that gate. TypeScript/Vite and native Windows build
passed; complete source/renderer/executable fingerprints match the tested app.
Windows normal and 640px property editing, duplicate-name refusal, Reset, linked
second-page behavior, unlocking/later filling, empty tooltips, Undo/Redo and saved
reopen passed. Five saved outputs were independently checked by PyMuPDF/pypdf for
shared identity, answers, defaults, actions/scripts, flags, names and rectangles.
Page paint remained identical; metadata-only edits preserved all rendered pixels.
All four owned test processes were stopped and absence recorded.

The earlier textarea locator and private-catalog fixture errors remain recorded;
they did not require product changes. Earlier binaries and failed results remain
intact. Bounds and conservative field-tree/action admission still apply. No broad
producer, performance, printing, accessibility or commercial-parity acceptance is
claimed. Continue with real-PDF compatibility and remaining field-definition gaps;
the overall goal remains active.

## Recovery font ownership audit — verified checkpoint

The complete ordinary native audit finished on unchanged source with1,009passed,
2failed and11ignored across98targets. Both failures were in form_text_state: an
unexpected word-spacing refusal error, followed by a poisoned test mutex. The
primary test passed alone. Investigation found recovery and legacy migration
cleaning every font added since a registry snapshot, including unrelated imports.
Four deterministic recovery regressions reproduced that ownership defect; a
preexisting-font control passed. This does not prove the cause of the original
unprinted spacing error, which remains separately recorded.

Recovery now owns explicit font import scopes through native source opening,
validation, rollback and legacy migration. Cleanup releases only still-owned
imports, preserves later claims, and retains referenced recovered fonts. Existing
font limits and image/source/protection handling remain. Focused verification
passed326tests with3ignored, including all13parallel form-text-state tests and a
native abandoned-reply/repeated-import regression. The final scoped review found
no actionable defects; its coverage gaps remain explicit in
`artifacts/recovery-font-ownership-review/review.md`.

The fresh debug build and three Windows workflows are independently verified in
`artifacts/native-regression-audit-20261025/desktop-verification.json`: custom-font
crash recovery with moved inputs and later edit/save/reopen; original quiz insertion,
Undo/Redo, highlighted paragraph re-edit and exact no-op replay; and source-text
editing followed by filling a retained form and another saved edit. Original inputs
remain intact; all owned test processes are stopped. Frontend/package inputs match
the prior1,225-test checkpoint; the fresh TypeScript/Vite/native build passed.

The corrected full native run completed with **1,021 passed, 0 failed and 11 ignored
across 98 targets**, exit0, on unchanged source and test inputs. Both originally
failing form-text-state tests pass in this run. All ordinary default-feature native
targets were included; ignored tests and reasons are listed individually in
`artifacts/native-regression-audit-20261025/verification-corrected.json`.
That record binds the review, failed baseline, focused gates, full run, renderer,
fresh executable and three independent Windows workflows. Source fingerprint:
`474efc6e755ea973fdba41924266a8d547d43a1a94cc5a9fa43582e16b80e588`.
Executable SHA256:
`76217c28c9d17d9d9b6edcc078a5c791aea0b6e691fc76c4c79300d4d680455c`.

README now points to the recovery checkpoint as the latest verified development
build; prior failed logs, source inputs and binaries remain intact. Combined
fallback/migration-failure interleavings, queued font-bearing final-Arc cleanup,
scope-specific capacity/contention and broad printer/performance/accessibility
acceptance remain gaps. The original unprinted spacing error's cause remains
unproven despite the corrected full run. This is no release or commercial-parity
claim. The overall goal remains active.

Separate artifact-only choice-editor reconnaissance passed22controlled appearance
cases, including exact embedded-font programs, no-op pixels and custom-artwork
preservation in their stated separate scopes. It is not a product capability.
`artifacts/form-choice-recon-20261025/verification.json` and the draft
`docs/superpowers/specs/2026-10-25-form-choice-design.md` record the next workflow
and unproven resource/global-appearance-policy boundaries.

## Choice editor native model — implementation in progress

The native value-model foundation now resolves edits by original row identity,
preserving current selection through label/export changes and reordering. Removed
selected/default rows require explicit replacement or clearing. Duplicate export
defaults retain value semantics without inventing a unique row; free-text answers
cannot silently become option selections. Sorted fields require explicit manual
order for row changes. Option/value counts and combined output payloads are bounded
before text cloning; unknown transport fields and invalid identities are refused.

Model gate: **259 library and 17 model tests passed, 3 ignored**, with source
fingerprint `8a075d58be66fd61963471370a0cec8ace83a737a918173c2833174d37558ced`.
Only the new native model and lib exports changed in the product fingerprint.
Evidence is in `artifacts/form-choice-model-20261025/verification.json`.
The missing-API red test and intermediate lifetime compile error remain preserved.

This is not an available desktop feature. Source-bound PDF inspection/mutation,
raw-string budgets, native selected-value confirmation, font/artwork preservation,
preview/Apply/UI, history, save/reopen/recovery and final review remain required.
The latest verified executable is still the recovery checkpoint. No new app build
or desktop acceptance is claimed for the model alone.

### Source-bound choice inspection

The next native layer now reads paired export/display options, current/default
values and linked widget locations from the validated logical field hierarchy.
Source/page/widget keys bind inspection to exact input bytes. Empty/free-text,
duplicate-export and inherited values are distinguished; malformed encodings,
ambiguous selection and inconsistent saved values/indices are refused.

Native comparison exposed and corrected explicit-null/stale-index and missing
Parent-link mistakes. Dropdowns also retain harmless list-only metadata while
inspection follows PDFium's effective single-select/top-index behavior. Repeated
placements of one widget object are listed separately. Existing field-property
editing keeps its original inheritance behavior and passes its regression suite.

Final gate: **301 native tests passed, 3 ignored**:259library,17model,14inspection
and11existing-properties. Eight PDF fixture variants compare labels/selection with
PDFium, plus explicit-null and ignored-dropdown-setting checks. Evidence:
`artifacts/form-choice-inspection-20261025/verification.json`, source
`ab238b0e99c09534218d4cdcb33f6402146ef497e6656a3adf3dfab989dd940b`.
Failed reproductions and pre-correction snapshots are retained. This remains
read-only infrastructure; immutable PDF mutation, appearance preservation, worker
integration, UI and full-feature acceptance are still pending. No new executable
or completed choice-editor capability is claimed.

### Choice editor private transaction checkpoint (2026-10-25)

The private source-bound option mutation is verified:311 native tests passed,
3 ignored, including10 new graph/value tests. Unrelated logical fields, shared
option/value operands, widget appearances and raw default values remain intact.
Evidence: artifacts/form-choice-draft-20261025/verification.json; source fingerprint
343dcdb13faed13786772c18c8bab8cd9292876d8f351cb029b1909952761dc2.
This is unpublished infrastructure, not a usable choice editor. Appearance/font
proofs, native publication, UI/history/save/recovery and final review remain.
Latest verified executable is still the recovery checkpoint.

### Choice appearance text isolation checkpoint (2026-10-25)

Verified a private bounded text-block replacement helper that preserves surrounding
widget drawing. Current gate:321 native tests passed,3 ignored;10 independent
MuPDF/pypdf cases also passed. Synthetic dropdown/list no-op pixels remain exact;
changed selected labels become visible while artwork/unrelated fields remain intact.
Evidence: artifacts/form-choice-text-20261025/verification.json; fingerprint
6f9da875544cbf7816a725b31ab86be1f51d7fc72c75a6c685abb0d262afc1c9.
The helper is not a published choice editor. Native font coverage/generation,
source compatibility, UI/history/save/recovery and whole-feature review remain.
Two test-oracle mistakes were corrected with failed evidence retained; product
source was unchanged after its first implementation. Latest verified executable
remains the recovery checkpoint.

### Isolated native choice generation checkpoint (2026-10-25)

The private native generator now preserves original font graphs while producing
choice appearances, including linked widgets and full embedded WinAnsi fonts.
355 native tests passed,3 ignored;12 independent MuPDF/pypdf checks passed for
pixels, staged options/answers, global flags, artwork and embedded program hashes.
Evidence: artifacts/form-choice-native-probe-20261025/verification.json; fingerprint
 d1694d491366705a3e0ff6bb16e507d9ae55fc6feab13e0042eeedf53ba64cae.

Native probing revealed that the older fixture named empty actually displays a
fallback default because V is absent. Corrected generation preserves raw V/I/DV;
default edits require an explicit current-answer choice in that state, and clearing
it triggers repaint. Both transaction defects were reproduced before correction.
Explicitly cleared dropdown/list generation is now tested separately.

This remains private infrastructure. All-label glyph coverage, empty-Tx insertion,
geometry/no-op/source compatibility proofs, publication/worker/UI/history/recovery
and whole-feature review remain. Latest verified executable is still the recovery
checkpoint; no Adobe/Foxit parity or release claim.

### Empty choice appearance transitions (2026-10-25)

360 native tests passed,3 ignored;5 independent clear/restore/native-empty cases
passed. Empty fields can retain or acquire a text slot while preserving vector
backgrounds. Clearing retains the original layer marker, so later text does not
paint over foreground artwork. Exact restored pixels include a deliberately
intersecting artwork fixture. Evidence: artifacts/form-choice-empty-20261025/verification.json;
fingerprint478121141222c0b537d3fd9759a4038708e01c2b60d0e25c20c6c48590c08101.
This is private infrastructure; glyph, publication, UI and final review gates remain.

### Choice font repertoire checkpoint (2026-10-25)

369 native tests passed,3 ignored across eight targets. A private choice font
proof now checks bounded Unicode/code/glyph/width agreement for supported embedded
TrueType resources, plus explicit StandardEncoding/WinAnsi base fonts. It rejects
unknown/custom encodings, missing glyphs, conflicting Unicode maps and malformed
width evidence. Indexed decoding bounds input and decoded output. Existing text
editing keeps its Latin policy; a reproduced nonfinite default-width defect was
fixed in the shared verifier. Evidence: artifacts/form-choice-font-proof-20261025/verification.json;
fingerprintc08cb3868b24d53314ddf7f895f44a30a79d5651af0709ef469d7bade5193c70.

Generation has not yet adopted this proof. All-label admission, native encoding
and layout, publication, UI/history/recovery and whole-feature review remain.
No new executable or release/parity claim.

### Original-font checks for every choice label (2026-10-25)

Native choice generation now checks every display label, including unselected and
offscreen rows, plus free-text answers/defaults against the actual widget font.
Opaque export keys are kept separate from displayed text. Linked widgets cannot
borrow one another's font proof merely because the resource names match.

339 native tests passed,3ignored;19 independent reader cases passed. Exact pixels
are preserved for Unicode export-key changes; accented labels retain their original
embedded programs and exact generated character codes on both linked widgets.
A new test's incorrect default-encoding assumption was corrected; failed evidence
is retained and product code was unchanged. Evidence:
artifacts/form-choice-label-admission-20261025/verification.json; fingerprint
b291446103a260678302eacf3efcbb7da61d68bb3559003b9c13f6b6bff759ee.

This private generator is not a published choice editor. General native encoding,
shaping/layout, source geometry/global flags/no-op proof, atomic publication,
UI/history/recovery and full-feature review remain. Latest verified executable
continues to be the recovery checkpoint; no release or parity claim.

### Native choice encoding and renderer prerequisite (2026-10-26)

Original embedded-font generation now verifies every label through native encoded
appearances, including hidden rows. The patched development renderer retains the
original supported embedded font instead of substituting a fallback for covered
Greek characters. Focused evidence includes62choice tests,81direct renderer
probes and24independent reader cases. The complete ordinary native suite passed
1,114tests,0failed,11ignored across100targets with unchanged source fingerprint
c7236c34ab83d076885a3decfefe59b7657bac5693105e9bfe57e5585de724cd.
Evidence: artifacts/form-choice-native-codec-20261025/full-native-verification.json.
This is still private infrastructure: atomic choice publication, dialog, fresh
Windows build/acceptance and whole-feature review remain. Previous accepted EXE
is preserved; no release or parity claim.

### Atomic choice editing and document service (2026-10-26)

Choice edits now create an isolated complete-source candidate after checking every
linked appearance, original font, source geometry and native value. Shared normal
appearances and rollover/down artwork remain isolated; metadata-only edits retain
encoded appearance bytes. Repeated edits do not accumulate transform wrappers.
Both rendered work and retained staged copies are bounded before allocation.

The atomic publication gate passed437tests,0failed,3ignored across10targets.
Independent pypdf/MuPDF checks passed22candidate pairs across44pages at 1x/2x/4x,
including exact restoration and original geometry/resource/artwork preservation.
The later complete-source worker integration passed4tests covering save/reopen,
later filling, recovery/original paths, repeated pages, bookmarks/actions and
password rights. Adapter tests5/5 and TypeScript checking passed. These later
changes have a separate source fingerprint and are not covered by the437-test
snapshot. Evidence: artifacts/form-choice-publication-20261025/worker-checkpoint/verification.json.

The choice dialog, native Preview/Apply, UI Undo/Redo, whole-feature review and a
fresh Windows executable remain pending. Existing accepted EXE is preserved.


### Corrected choice editor desktop checkpoint (2026-10-26)

Task4 complete; choice-specific Task5 checks complete. One final review returned
two P2 findings. Both reproduced and fixed inline, without re-review: empty Rows
decisions now require a row or Clear; duplicate-export default values disclose
matching rows and reset ambiguity. RED4 -> GREEN25 for empty actions; RED2 ->
GREEN35 across four focused files for ambiguity. Full frontend1260/190files passed.
Corrected Windows build and source-fingerprint check0; fingerprint:
0410f39546b0604cc9015b1ca50d16a7d359588f54bc64cbce07199bd16e6c42.
EXE: 3ae33763abc4490b9a7464be710f42a905bab22a411928c8035e3de0aaf8fa0f.
Renderer: ae6b07c4a7dc0f17be3937acf73761e59924e703777eb99657fb07a1149ead6a.
Prior accepted EXE preserved. corrected-build is a tested development checkpoint,
not a release or broad parity approval.

Windows desktop-run-4 passes real dropdown/list/free-answer editing, linked native
preview, Cancel, repeated-page Undo/Redo, 640px controls, keyboard reorder focus,
save/reopen/later fill, explicit row decisions, default ambiguity disclosure and
unsupported-font draft retention. Exact candidate identity remains covered by
unit/App tests; the desktop harness does not claim its failed IPC observer worked.
Crash restore passes all7tabs, unsaved Recovered Alpha, Later answer and repeated
Combo edits. Independent pypdf/MuPDF checks cover7saved pages at1/2/4x with exact
outside-widget pixels, values/defaults and source preservation. Recovered values
and original embedded Latin/Greek font programs independently verified.

Harness failures retained: run1 exact label lookup included option text (use
accessible role/name); run2 nonwritable Tauri invoke prevented observation;
run3 older Save helper missed hidden Shell filename control (existing
set-release-dialog helper passes). run4 initial startup race is separately logged;
subsequent run used confirmed live process and passed. Independent audit initially
compared pypdf NullObject with Python None; corrected explicit-PDF-null handling.
No product guards weakened. Greek probe with NeedAppearances=true correctly
refused; a separate synthetic fixture removed that policy while preserving its
already-generated appearances, and passed. Original fixtures were preserved.

Task5 broader renderer acceptance remains LIMITED: supplied quiz successfully
inserts 'this', previews/Applies, Undo/Redo, save/reopen and faithful re-edit. But
independent MuPDF inspection finds first-line baseline moves upward3pt; unsorted
extraction appends the paragraph and sorted extraction moves nearby 'a.' after it.
Outside-paragraph pixels exact at2x; word counts differ by precisely one 'this'.
Record this as the next fidelity investigation, not a passed exact-placement or
reading-order check. Comparison against the prior accepted binary is not yet run;
attribution to renderer v4 is unproven.

Ruling: retain positive choice acceptance separately from broader paragraph
acceptance -- the new observation is outside the choice delta but gates a fully
accepted general-purpose build -- cost: another focused compatibility cycle before
promotion. Review/dispositions: artifacts/form-choice-final-review-20261026.
Runtime evidence: artifacts/form-choice-ui-20261026. No commits/push/publish.
Goal active. Next: reproduce and trace quiz baseline/extraction-order drift against
prior accepted binary, then fix with a focused before/after regression.

Later comparison: quiz-baseline-comparison.json proves the corrected choice EXE
and prior accepted EXE produce identical 2x pages and first-line baselines. The
3pt shift therefore predates renderer v4. Likely cause: fresh area top uses
font size while styled layout subtracts measured ascent (12pt versus9pt here).
See artifacts/form-choice-ui-20261026/paragraph-followup.md. No follow-up product
changes yet; next goal cycle starts from that reproduction, not choice rework.

### Fresh paragraph source-baseline checkpoint (2026-10-26)

Fresh automatic paragraph areas now retain the checked first source baseline.
Their top is measured from the actual first wrapped line, including mixed font
sizes and source-bound highlight padding. Safe width endpoints are retained when
fitting also needs more height. Fresh full-font highlights use the same native
ink measurements as publication; explicit positioning and saved replay retain
existing semantics. No font-specific offset or relaxed collision admission.

Behavioral REDs: original uniform/mixed drift; review's safe-width-plus-height
counterexample; highlighted embedded font drift693.97595->693.7564. Corrected
native gate:405passed,4ignored across12targets; exit0/fingerprint0. Fresh Windows
build passed, with unchanged frontend and renderer inputs. The previous1260
frontend pass remains historical evidence; no redundant frontend suite rerun.

Source fingerprint:cadd2f2334856d30ac8e718a798827f7146809bf679847215b9b7983a3b5cdb2.
EXE:artifacts/paragraph-baseline-20261026/desktop-build/Folio.exe.
EXE SHA256:2b623dce8833fe9fd75721f4da1cf9d879ece93cf912d61ef5504eb25580f813.
Evidence:artifacts/paragraph-baseline-20261026/verification.json.

Actual Windows supplied-quiz acceptance: insert this, Preview/Apply, Undo/Redo,
save/reopen, faithful re-edit/Cancel all passed without page errors. Original
attachment and working input hashes unchanged. Independent MuPDF first baseline
215.22003173828125->215.219970703125 (0.000061pt difference); only one added word;
all changed2x pixels inside the edited paragraph. The list marker and neighboring
content remain pixel-identical. Geometrically sorted extraction now matches the
expected document order, closing the prior marker-order displacement.

Remaining demonstrated defect: unsorted PDF extraction and Folio's selectable
text both put the edited paragraph at page end, including after reopen. Publication
currently appends independent fragment blocks; verification assumes fragments
follow retained text. The next milestone is source-order paragraph publication
with independent reading/copy checks, state isolation, highlight paint ordering,
neighbor fidelity, repeated re-edit and memory ownership. Do not mask this with
an unproved whole-page geometric sort. This checkpoint is accepted for placement,
not general reading-order readiness or Adobe/Foxit parity. Prior EXEs preserved.

One final review retained at artifacts/paragraph-baseline-review-20261026/review.md;
coordinator corrections and evidence in dispositions.md. No second review loop,
commits, publishing, or original-document mutation. Goal remains active.

### Source-order paragraph desktop checkpoint (2026-10-26)

Paragraph publication now inserts replacement fragments at the checked source
span and preserves the interrupted graphics/text cursor state. Highlight paint and
saved-draft validation use internally measured fragment positions. Review found
leading TJ double-count and closed text-clip refusal; both have behavioral REDs
and corrected passes. Additional corrections retain reusable-form discovery and
avoid exponential state reconstruction across successive paragraph edits. Existing
neighbor/glyph/pixel and metadata ownership gates remain enforced.

Current correction evidence:382 unique passing native tests across the library,
form paragraph, source-order, review and memory runs,3ignored library tests.
review-green-2 retains one failed new test assertion that omitted a generated
space; its exact-original-string correction passes in collision-green.log. This
is not a claim that the entire affected gate passed. The remaining17-target run
is active; corrected independent synthetic audit is pending its captured PDFs.

Fresh Windows build and input fingerprint passed:
source feaca99533f69c331a46d00614e8828c79b951125df855ba58adc277ac9af1d1.
EXE artifacts/paragraph-order-20261026/desktop-build/Folio.exe.
SHA256 7f206ae644b6b47a763af6c12cd268a8d43cfd0518af337a72edbb44608f5a87.
Actual supplied-quiz workflow passes insertion, preview/apply, Undo/Redo,
save/reopen and faithful re-edit. Independent MuPDF unsorted/sorted order and
Folio selectable/copy-handler order now match the original with only this added.
First baseline differs by0.000061pt; surrounding2x pixels and original bytes are
unchanged. Copy uses a synthetic ClipboardEvent/DataTransfer; OS clipboard was
not tested or modified. Isolated test app remains open; previous EXEs preserved.

Evidence: artifacts/paragraph-order-20261026/verification-in-progress.json.
Review/dispositions: artifacts/paragraph-order-review-20261026/.
A separate renderer empty-string/trailing-TJ discrepancy remains safely refused;
its original full fixture and unchanged-byte/pixel checks are retained. No native
renderer change, semantic-order inference, general compatibility, release or
Adobe/Foxit parity claim. Finish the remaining affected gate and independent
fixture audit before closing this milestone. The overarching goal remains active.

Source-order milestone complete (2026-10-26): corrected affected gate119passed,
2ignored across17targets; exit0/fingerprint0. Combined with correction gates:
486unique native passes,5ignored across20targets. Corrected10-case MuPDF/pypdf
unsorted order and neighbor positions plus1x/2x/4x surrounding/repeat pixels pass.
Final verification: artifacts/paragraph-order-20261026/verification.json.

Additional Windows highlighted-instructions workflow passes per-style insertion,
original red font/yellow highlight, preview/apply/undo/redo/save/reopen/re-edit and
reading order. Independent baseline/style/mark and1x/2x/4x surrounding pixel checks
pass. It also demonstrates a separate existing gap: centered source instructions
become left aligned. That gap is explicitly recorded in its independent report.
Next milestone: fresh source alignment inference and alignment-aware area fitting,
with original center/right anchors, mixed styles, physical geometry and saved replay.
Plan: docs/superpowers/plans/2026-10-26-source-paragraph-alignment.md.
Three native behavioral REDs now reproduce missing inference, initial-frame anchor
movement and centered fitting growth drift. No alignment product changes yet.
Overarching parity goal remains active.


### 2026-10-26 source alignment: desktop evidence, review correction pending

Fresh styled paragraphs now infer distinct-row Center/Right alignment and preserve
anchors during fitting. Six focused native tests and eight independent synthetic
physical-page cases pass. The pre-correction desktop build/source fingerprint are
recorded in artifacts/source-paragraph-alignment-20261026/desktop-build and desktop-run.
Actual quiz highlighted instructions automatically selected Center; insertion, native
Preview/Apply, Undo/Redo, Save/reopen/re-edit passed. Independent audit in
highlight-desktop-5 confirms three baselines, centers, original red font/yellow mark,
reading order, source hashes and unchanged surrounding pixels at 1x/2x/4x.

This milestone is not complete: final review found asymmetric edge-highlight padding
can shift the text anchor. A four-case native reproduction is staged; the specification
records separate text positioning/highlight reservation and versioned saved layout
semantics to keep old paragraphs unchanged. Broad native regression remains active;
final corrected evidence and desktop build remain pending. Full-font minimum spacing
is still a documented dense-leading limitation. No release or Adobe/Foxit parity claim.


### 2026-10-26 source alignment corrections: final candidate under acceptance

The edge-highlight review reproduction moved the original center from300 to302pt.
The correction separates text positioning from mark clearance, persists explicit
horizontal text insets in version4 replay, and leaves versions1/2/3 on their prior
measurement/placement policy. The full source frame retains its anchor when marks
extend left/right, when text grows, and when the final marked word is removed.
Also corrected the initial-area one-line-to-two-line regression and duplicate
wrapping during256-line metric validation; no wrapping/pixel tolerance was enlarged.

Current focused native15pass and independent16case PDF audits pass. Final candidate
EXE ac089f2845eab11e3a6779d01c707b11c5677ba58e2fa3292586dca831d7e552
(source e14ec907751a1296c80b7a9440560872c553e2634d2acd01a0eb8fed3c2c8f28)
passes both actual quiz workflows: centered highlighted insertion and original
plain-word insertion, with Preview/Apply, Undo/Redo, Save/reopen/re-edit. Independent
checks confirm baselines, reading order, style/highlight preservation, unchanged
surrounding pixels and source hashes. All evidence is under
artifacts/source-paragraph-alignment-corrected-20261026/verification-progress.json.

Milestone remains pending the active final native compatibility gate and fingerprint;
46 latest-source paragraph library tests have passed. Retain the exact dense-leading
limitation and broad roadmap. No release or overall parity claim.


Source-alignment milestone verified (2026-10-26): final gate terminal;46 library
and77 unique integration tests pass,1 ignored. Original native batch had2 obsolete
highlight-shift assertions; corrected four-test target terminal0/fingerprint0.
No product change after final EXE e14ec907 source / ac089f28 executable. Both quiz
desktop workflows and16 independent-reader cases passed. Exact evidence and
failed-batch reconciliation: artifacts/source-paragraph-alignment-corrected-20261026/verification.json.
Review P2 closed in dispositions.json. Dense source leading remains next; broader
quality goal stays active. No release or Adobe/Foxit parity claim.


2026-10-26 tight-leading candidate: fresh paragraphs use measured glyph/highlight
vertical clearance, preserving18pt source baseline gaps instead of expanding them
to18.112pt; blank rows retain full-font spacing. Saved v1–4 layouts retain exact
old policy.50library tests and focused compatibility tests pass after correcting
two new test expectations (replay-equivalent flag and f32display rectangle).
Eight independent physical-page cases and both actual quiz desktop workflows pass.
Candidate verification-progress.json is under artifacts/paragraph-tight-leading-20261026.
The broad native gate is running. Final review found one P3 old-version field-
presence admission mismatch; correction is staged after the frozen gate completes.
Milestone remains open; no release or Adobe/Foxit parity claim.

### 2026-10-26 tight-leading checkpoint complete

Fresh styled paragraphs now preserve requested18pt baselines when visible text and
highlights fit. Blank rows retain full-font spacing; v1–4 saved paragraphs retain
their original policy. Native full-font ink also covers unmarked substitutions,
including exact18physical pt spacing at UserUnit1.7 and all four rotations after
font registry release. Same-page old/new records survive neighbor edits, save/reopen,
color changes and exact repeated pixels.

One P3 review finding (explicitfalse new field admitted in old versions) reproduced
natively and was corrected with presence-aware boolean parsing. Malformed old hints
are rejected, valid mixed envelopes retained. Final corrected evidence:51library,
32integration and1explicit real-editor normalized-legacy test passed;83default
passes plus the formerly ignored opt-in=84unique. Pre-correction broader gate had
130passes/1ignored. Exact18pt marked/full-font cases also pass, without source drift.
Frontend/package hashes match the1,260-test checkpoint; new desktop build passes.

Final EXE7ba8af04e7388217abc217591702326d25fd4739a5b9346040f439ac997fd824,
source0bafff53182187f668a5be144abb608232500da809511e9c3a5edaeda82963b2.
Both actual quiz workflows pass Preview/Apply, Undo/Redo, Save/reopen/re-edit, with
independent font/highlight/order/baseline/surrounding-pixel checks and unchanged
original input. Evidence: artifacts/paragraph-tight-leading-20261026/verification.json.
README links the latest tested paragraph build. Prior artifacts and failed evidence
remain intact. Next functional gap to investigate: existing field removal, alongside
continuing corpus/accessibility/performance work. No overall parity or release claim.

## 2026-10-26: Existing form field removal

Whole logical fields can now be removed from Fill forms, with the affected linked
appearances and source pages shown before applying. All copies of a source in the
active document change together; other tabs and original files retain their
sources. Undo/Redo, editable export and reopen are verified. Printed page text
and artwork remain. Individual widgets/radio options are a future scope.

The native edit prunes empty ancestors and calculation-order entries, copies shared
arrays privately, and refuses surviving action/structure references. Selected alias
identities and script-dependent forms are refused. Three independent review P2
findings were reproduced and fixed, with exact evidence in
[the verification record](../artifacts/form-removal-20261026/verification.json).
The corrected native scope passed 22 tests. The full frontend suite passed 1,269 tests
with four workers; two later lifecycle checks also passed. An initial five-second
timeout in the existing 2,000-option dialog test is retained; no timeout was raised.
The final Windows workflow covers Cancel, linked removal across copied pages,
Undo/Redo, save and reopen. MuPDF/pypdf checks found no differences outside removed
widget rectangles across 12 page-scale comparisons at 1x/2x/4x.

Latest tested executable:
`artifacts/form-removal-20261026/desktop-final-build/Folio.exe`
SHA256 `115989563f107da606ca92695b19a391312dfab49faad85b233e43190d09bb9a`.
No full native suite, broad producer/performance/printing acceptance, publication
or Adobe/Foxit parity is claimed for this milestone. Next form usability candidate:
border/background controls while preserving existing custom appearance artwork.

## 2026-10-26: Faithful form answer publication

Ordinary filling now changes answers while retaining surrounding field artwork,
defaults and the original document graph. Text, dropdown and list edits cover
clear/refill, linked widgets, Undo/Redo, editable save/reopen and workspace recovery.
Checkbox/radio changes retain existing appearance states. Ambiguous unmarked
captions in empty fields and unproved inherited artwork resources refuse the edit.

One final review found inherited-resource shadowing, empty-caption deletion and
missing appearance-import limits. All three reproduced and were corrected inline.
The broader regression caught an empty-list compatibility issue; option rows now
retain their list-specific proof. Nested Form, Type3, mask and pattern programs
receive bounded admission, with shared font data memoized separately. Static
caption fields also pass repeated isolated fill/clear cycles without resource growth.

Final evidence: 594 native tests passed across the library and 18 integration
suites, with zero failures and three ignored tests. TypeScript/Vite and the fresh
native build passed. Four uninterrupted Windows field workflows, recovered-answer
save/reopen and five independent pypdf/MuPDF audits passed on the corrected binary.
The audits require unchanged artwork and pixels outside widget rectangles,
preserved effective default appearance/font bindings, intact defaults and no
temporary probe markers. Failed runs and prior executables remain available.

Latest tested executable:
`artifacts/form-fill-fidelity-20261026/desktop-reviewed-build/Folio.exe`
SHA256 `9dc5544b8fd25cd5aeb99bf6c04153789fee41435b1012b2036793afbd917665`.
Source fingerprint:
`21c2b0de9a97cd694efb68a5be8461207e92fbc9d02d7d9fc9c67300a9fd26d6`.
[Checkpoint and limits](../artifacts/form-fill-fidelity-20261026/checkpoint.json)
bind the completed gates to the unchanged executable, sources and saved PDFs.

This is the relevant native scope, not a fresh run of every native/frontend test.
Broader producer/font compatibility, inherited resource resolution, inline-image
appearance instructions, performance and physical printing remain separate work.
No release or Adobe/Foxit parity is claimed. The next visible feature is existing
field border/background controls, with this preservation path as its prerequisite.

### 2026-10-26: form frame foundation in progress

Bounded frame inspection and common paint rewriting now cover rectangle rings,
stroked rectangles, underlines and circular radio frames. Metadata validation
retains gray/CMYK colors and fractional widths, distinguishes absent colors from
transparency, and rejects malformed fallback border settings. The 31 focused tests
include 19 synthetic saved appearance programs and 100 successive paint edits
without instruction growth. The full native library gate passed 448 tests with
three ignored and no failures; source and fixture fingerprints stayed unchanged.

[Foundation checkpoint](../artifacts/form-frame-20261026/foundation-checkpoint.json)
records exact hashes and unfinished work. This is not a completed visible feature:
all-state publication, beveled/inset styles, restoration after removing all frame
paint, worker/UI integration and desktop acceptance remain pending. The current
tested executable remains the faithful-form-filling build linked above. The
[implementation plan](superpowers/plans/2026-10-26-form-frame.md) is on task 2;
task 1 is complete. No review, release or parity approval is inferred.

The subsequent [compound paint checkpoint](../artifacts/form-frame-20261026/compound-checkpoint.json)
adds beveled/inset frame geometry, restoration after removing generated borders,
and bounded tagged-content output. All 40 focused frame tests and 457 native
library tests passed (three ignored). Fourteen independent MuPDF/pypdf checks
retained text instructions and exact RGB pixels outside the changed border bands.
These are standalone appearance tests; all-state widget publication, source-absence
admission, UI and Windows acceptance remain pending. The executable is unchanged.

### 2026-10-26: existing field borders and backgrounds verified

The frame milestone now includes the native immutable transaction and UI preview
controls for text, checkbox, radio, dropdown and list fields. Solid/dashed radio
circles and solid/dashed/underline/beveled/inset rectangle frames preserve proved
source paint, aliases and selected page occurrences. Original palettes and dash
paths remain intact; zero/transparent borders can be restored. Unsupported source
artwork, ambiguous states and borders overlapping a radio answer remain refusals.

The one final review found two preservation defects. Caption text outside the
answer region now blocks whole-appearance reflow; Scale saved appearance retains
it. Background-only edits preserve the original border program; changed dashed
circles retain their path start, traversal and closure. Both findings have failing
reproductions followed by green tests. No second reviewer was used.

Final evidence:601native passes/3ignored across14targets,1296frontend passes,
fresh TypeScript/Vite and native builds, six Windows Preview/Cancel/Apply,
Undo/Redo/later-fill/save/reopen workflows,900x600 keyboard/reset checks and copied
recovery. Independent pypdf/MuPDF audits cover six Windows saves, recovered2.75pt
physical width and three-page non-frame RGB invariance, plus the native eight
rotation/unit cases and dashed-radio ink placement. This is not a full native
project rerun or physical-printing/performance certification.

Executable: artifacts/form-frame-20261026/desktop-build-2/Folio.exe
SHA256 e4315edfc98ace1053f210da77727c45e8f192462ddf7629c35e831140fcd46a.
Source fingerprint01ece81588392a9c65270b025b7336e6ef4aa36dbd3f220edbd88f9175c1ca4f.
[Checkpoint](../artifacts/form-frame-20261026/checkpoint.json) binds the sources,
renderer, tests and saved-output evidence. Original PDFs, old executables/apps,
failed harness runs and review snapshots are retained. No commit, release or
Adobe/Foxit parity claim. Continue with broader producer compatibility and an
integrated usability/resource audit; the overarching goal remains active.


## 2026-11-11 — verified existing unshaped Unicode editing

Development source after portable0.43 now shares the imported-font character policy across verified existing single/grouped text, uniform/styled paragraphs, explicit substitutes and reusable-object text. Greek, Cyrillic and covered symbols retain exact font/code/glyph/width and source/context checks; standard-font encoding admission is unchanged. A Greek-only font without Latin glyphs survives saved re-editing and fresh CLI/MCP processes.

Fresh validation:2,747native passes/32explicit skips (1,556Folio-opt0library correctness and1,191optimized integration/bin passes across139targets),1,517frontend passes, normal optimized GUI/CLI,52CLI calls/fourMCP sessions andthreeWindows desktop workflows. Independent MuPDF/pypdf checks cover150optimized native saves and28runtime PDFs, including complete-page Undo equality. The one final scoped review passed without consequential findings; the3,548-file local evidence checkpoint passes12corruption/required-membership controls plusrelocated andarchive-only verification. The first two runtime-auditor failures andfirst seal-control oracle mismatch remain preserved; corrected receipts identify the accepted evidence.

[Final component contract](../artifacts/existing-unshaped-unicode-20261111/final-contract.json) and[review](../artifacts/existing-unshaped-unicode-20261111/review/review.md) record hashes, matrices andlimits. This is authored-fixture/localWindows acceptance, not universal producer, complex-script/CFF/variable/color-font, performance/memory/printing or commercial-parity certification. No new portable promotion: the selected0.43 launcher remains unchanged.
