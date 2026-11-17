# Linked editing and recovery checks

The local Windows candidate passed combined text editing, paragraph editing,
internal-link navigation, page duplication, Undo/Redo, dirty-tab isolation and
recovery checks on two public authored inputs. This is finite integration
coverage. It adds no product behavior and does not certify commercial parity.
The final review found no Important/Critical defect in this qualification; one
Minor receipt overstatement remains deferred as described below.

The accepted runs use the unchanged normal optimized candidate from commit
`eeb0aebebe8a147c62cf679a67971e4a0a85ee0c`. Its executable SHA-256 is
`ed0a704d853455cb369f38d7315008116bccc49cd2369ef195726af990bf09a3`;
source/renderer fingerprint is
`4c229a7d76534e03c56aa7a509d741b08edd45208f17b1b6165dee178e37bec4`.
Current source, native/shared inputs and candidate resources were checked against
that build. The previous component's native/frontend/build results are qualified
reuse, not new executions for this documentation and qualification work.

## Actual workflows

Each input was opened twice in independent tabs. The primary tab duplicated its
first page and changed only the second occurrence through existing-text and
paragraph editing. The other tab retained its own dirty arrangement and rotation.
Direct, named and self links were followed after source replacement and history
transitions. Navigation assertions used the actual current-page toolbar and target
focus. Paragraph Preview/Cancel preserved content and editing history.

The final actual recovery checkpoint contained both dirty drafts. Their owned
original input paths were made unavailable, with bytes and hashes preserved under
withheld paths. A fresh application profile restored the drafts from the copied
sealed data, followed links, saved both drafts, reopened the primary, then edited
the paragraph again. A separate four-file Windows suffix reopened both saved
drafts for each input and followed the untouched first occurrence's self and direct
links. All tabs stayed clean during that suffix; no new PDFs were generated.
Recovery of previous Undo history is not claimed.

| Public input | Accepted Windows runs | Saved PDFs | Pages | Exact raster comparisons |
| --- | --- | ---: | ---: | ---: |
| Plain text and links | edit-4, recover-1 | 12 | 48 | 96 |
| Shared form field, text and links | edit-8, recover-2 | 12 | 36 | 72 |
| Total | Four runs | 24 | 84 | 168 |

Independent pypdf/MuPDF checks compare source-derived page order/rotation,
link destinations and views, metadata/XMP, bookmark titles/destinations, shared
field ownership and values, extracted text, and complete saved-page pixels at
72 and 144 dpi. There are no output-derived exclusion masks or pixel tolerances.
Seventeen actual source-PDF corruption controls were rejected, with an equivalent
unmodified writer rewrite accepted before each mutation.

[Reconciled local evidence](../artifacts/linked-editing-session-20261116/qualification.json)
binds captured runtime helpers, candidate/resources, actual receipts, independent
audits and saved-output hashes. Failed and diagnostic attempts remain available.
The main branch, portable packages and selected launcher are preserved.

## Review disposition

The [fresh review](../artifacts/linked-editing-session-20261116/review/review.md)
verified 116 frozen entries and found no Important/Critical defect. Its snapshot
predates the parent-owned four-file reopen suffix; that suffix was not re-reviewed.
[Completion and dispositions](../artifacts/linked-editing-session-20261116/component-completion.json)
bind both the principal result and the supplemental runtime receipts.

Deferred Minor: the preparation flag named
`latestCheckpointMatchesFinalDirtySources` compares page bindings, metadata and
bookmarks, but not the complete source table. The actual recovery outputs pass
independent checks, so this is a receipt overstatement, not demonstrated false
acceptance of these outputs. Complete source-table equality is not claimed.

UI link following occurs at the recorded transitions, not every individual Undo
step: paragraph Undo has saved-graph coverage without an intervening link click.
Text and exact pixels bound font behavior for these inputs; arbitrary font-resource
or encoding preservation is not proved. Captured preparation/controller files
provide provenance; execution from captured copies applies to the runtime
workflow, verifier, dialog, checkpoint-reader and process helpers.

## Open issues and limits

One supported-input attempt (`edit-5`) stalled while opening the second tab after
a successful baseline save. The app displayed Opening PDF; the tab did not appear
within 30 seconds. Its cause is unclassified: neither a product defect nor a native
dialog-driver failure has been established. Later positive runs and eight
additional traced open/duplicate/save cycles do not close this reliability issue.
The diagnostic observed 184 native requests and callbacks, all settled. It is
excluded from the principal acceptance counts.

Subsequent [dialog-driver investigation](release-test-dialogs.md) reproduced and
corrected a hidden-chooser initialization race using controlled early submission.
That establishes a driver failure mechanism, but the untraced edit-5 attempt
remains unclassified; its original evidence is preserved.

The legacy shared-form seed has a 37-byte XML placeholder outside Folio's admitted
XMP root formats. Recomposition Save refused it, retained the original input and
dirty draft, and created no destination. The positive form input is explicitly an
authored counterpart with supported XMP carrying the legacy text as a custom
property. That checkpoint did not support custom XML during recomposition.

The subsequent [custom XML compatibility change](metadata-preservation.md)
closes this specific limitation using the original packet unchanged, including
duplicate-page text/paragraph editing and Save/reopen. The earlier refused run
and authored-XMP counterpart remain historical evidence. Malformed XML and other
preservation limits still apply during recomposition; complete-source graph
retention keeps its existing opaque-metadata policy.

These checks do not cover arbitrary PDF producers, exact destination zoom,
printing, physical clipboard/IME, comprehensive accessibility or hardware/resource
quality. The existing malformed-destination-namespace recovery minor remains open.
The broader quality goal continues; no new portable promotion or main-branch push
is part of this milestone.
