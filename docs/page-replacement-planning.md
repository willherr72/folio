# Replacement planning and automation

## Desktop Find and Replace

Press **Ctrl+H**, or choose **Replace text** from Find. Enter the literal text to
find and its replacement, choose **Entire document** or **Current page**, then
click **Check matches**. Highlighted excerpts show the match in context where
Folio can extract it from the page.

Check the matches you want, click **Check matches** again if you changed the
selection, then preview before applying. One Undo restores the previous
document. The current-page scope treats a duplicate as its own page.

After checking matches, **Edit in paragraph…** opens a mapped source match
with the replacement draft. Use **Edit selected in paragraph…** when the
checked matches belong to one paragraph. If the suggestion misses a piece of
a checked match, Folio checks the combined selection before it opens the draft.
For a multiline replacement with mapped matches on one page, press
**Ctrl+Enter** in **Replace with** to check matches, then press it again to
preview the replacement in the paragraph editor with its line breaks.
To delete a whole PDF text piece, leave **Replace with** blank and choose
**Edit in paragraph…** if the surrounding paragraph still contains text.
When a checked match fills an entire PDF text piece, **Review removal…** opens
**Remove text** with the match area selected. Preview the result and check the
highlighted glyphs before applying. **Back to Replace** restores the checked
search. When all checked matches need whole-piece removal, you can review
their areas together. Open the preview for every affected page before applying
the batch as one Undo step.
Folio can also verify a match inside encoded leading or trailing spaces.
Regular replacements preserve those spaces. If the edit leaves only spaces,
review it as a whole-piece removal.
If the full paragraph exceeds its text limit or cannot fit around nearby
content, Folio can open the verified pieces from the first checked match to the
last. Text between those matches stays in the draft.
**Edit checked in this paragraph…** can also recover checked matches that share
pieces of the same split text. Checked matches in other paragraphs stay available
for the next replacement.
**Back to Replace** rechecks the previous selection and discards the unapplied
paragraph draft. If a preview had identified a refused page, the page warning
and **Skip page and preview remaining matches** return after the same selection
is checked again. When Folio can trace the refusal to one checked match or to
several checked matches in the same PDF text piece, use
the **Skip … and preview remaining matches** action in the warning to retry the
rest of the selection. **Edit … in paragraph…** opens a draft for the reported
matches when Folio has verified their source text ranges.
Press **Ctrl+Enter** in **Replace with** to open the same paragraph preview
after a refusal identifies those matches.
If the refused page has multiple checked matches, use
**Skip this match and preview** to retry without that match and keep the other
checked matches on the page. Exact no-ops do not count toward the reported set.

Use **Go to match** to inspect the text on the PDF. Press **Ctrl+H** to return to
Replace. If the document and search scope are still the same, Folio rechecks the
same selection before showing the previous warning and retry actions.

After a paragraph edit, **Apply and check remaining matches** keeps checks on
other pages and finds matches again on the edited page. Use **Review remaining
matches on edited page** to choose which of those refreshed matches to check.

## Document automation

Start with a literal intent file:

```json
{"version":1,"query":"old","replacement":"new","options":{"wholeWords":true}}
```

Run `folio-cli plan-replacement INPUT.pdf --request intent.json`. The report
includes `planId`, complete counts, bounded matches/blockers and `canApply`.
Automation pages are one-based; each page's `matchIndex` is zero-based. Optional
`pages:[2,5]` scans only those PDF pages, in document order. Omit `pages` to scan
the whole PDF. A page list must be nonempty, unique, and within the document.
The report includes the normalized `scopePages`, and `scannedPages` counts only
the pages scanned. Keep the same page scope when requesting a preview.

`selected:[{"page":2,"matchIndex":0}]` chooses original Find results. Omit it for
all matches in scope, or use `[]` for none. Duplicate, nonexistent, and
out-of-scope pairs are rejected.
Query and replacement are literal, with no regex or replacement expansion.

Add `expectedPlanId` with the exact returned `planId`, retaining the same intent,
then run:

```text
folio-cli preview-replacement INPUT.pdf --request intent.json --out-dir EXISTING_DIR
```

Preview recomputes the plan, checks its identity and converts exact native edits
to inspected selections internally. It uses the existing batch preview and
returns its normal bundle/manifest and before/after page images. Save the exact
candidate with `save-text-preview`. Blocked/no-change plans create no successful
bundle. Font, fit and preservation checks remain active at preview time.
Planning omits `expectedPlanId`; preview requires it.

MCP tools `folio_plan_replacement` and `folio_preview_replacement` accept the same
fields plus a launch-authorized `documentId`, without request files. Preview
returns a normal `previewId` for Save/Apply/Discard. After Apply, plan again on
the returned document ID; a previous version's plan is stale. Existing expiry,
capacity, credential handling and worker cancellation/deadline apply. Tools
accept no passwords.

A scan covers its declared scope or returns an error. The report's `pages`
contains details only for pages with matches, and `totalPages` counts all pages
in the source. Limits include
10,000 source pages, 1,000 matches per page, 10,000 matches/selections per document,
64 changed objects, 32 changed pages and 512 KiB actual native batch strings.
No-op selections consume no changed object/page capacity. Any selected blocker
suppresses all executable edits; excluded blocked rows remain visible. Overflow
never returns a truncated successful Replace all. Requests are bounded at
512 KiB and final CLI/MCP responses, including envelopes, at 2 MiB.

## Native interfaces and identity

`PdfEngine::plan_text_replacement_page` provides the individual page API below.

The API accepts an immutable native source ID, zero-based page index, literal
query and replacement, document Find options, and optional zero-based match
ordinals. Omitting the ordinals selects all page matches. An empty list selects
none. Unknown or repeated ordinals are rejected. Matching uses the same pinned
Unicode policy as [document Find](document-find.md), including page-wide word
boundaries and phrases across separate text objects.

The result retains every bounded match, its displayed physical-point rectangles,
selection state, and a blocking reason when one native edit cannot represent it.
Mapped source ranges contain object paths and **UTF-8 byte offsets in the logical
source text**. Those offsets are not JavaScript UTF-16 caret positions. They do
not become authority when copied into a caller-authored request.

The result's grouped `edits` use the separate native extracted `expectedText`
identity required by `replace_text_batch`. For example, PDFium can display a
generated space in `Alpha Beta` while the encoded source is `AlphaBeta`; a
replacement of `Beta` may produce logical `AlphaNew` while still checking native
`expectedText: "Alpha Beta"`. A phrase containing the generated separator stays
visible but blocked rather than encoding an invented space.

Native object ownership establishes identity. Geometry only reconciles copies or
distinguishes invocations already associated with an actual native object. When
Find uses the original native reading page, authoritative character ordinals
retain source ligatures even when several letters share identical boxes.
Uncertain copied-reader mappings stay blocked. Both copy and edit permission
are required, including unchanged replacement text.

`sourceFingerprint` identifies the immutable **native working snapshot**. A
protected file's encrypted on-disk bytes have a separate checksum; do not replace
the native fingerprint with a file checksum. A consumer must retain the source
ID/version and validate the returned identity before offering an edit.

`canApply` means a nonempty candidate edit list is available. It is not a validated
PDF preview or a guarantee of replacement font coverage, fit or publication.
`replace_text_batch` still performs those final native checks. Selected blocked
matches suppress the executable edit list atomically. An explicitly chosen
eligible subset can be planned while excluded matches and their reasons remain
visible. No-op plans return no changed edits.

Current limits include 1,024 UTF-8 bytes/query, 4,096 bytes/replacement,
250,000 reading entries, 1,000 matches/page and 2 MiB serialized page results.
Native batch limits of 64 changed objects and 512 KiB expected/replacement bytes
also apply. Exceeding limits fails or reports a batch blocker without a truncated
successful plan. Native batch plans exclude whole-object deletion and inserted
line breaks. The desktop can handle eligible edits through paragraph preview
as described above. Existing source-font eligibility remains in force;
an exactly mapped supplementary character can still be ineligible for editing.

`PdfEngine::plan_text_replacement_document` accepts the same source/query/options,
optional `TextReplacementSelection {page_index,match_index}` pairs, and a
`ReplacementPlanningControl`. Native page indices are zero-based. It returns
physical-point page plans and complete counts without registering a candidate.
`plan_text_replacement_document_in_pages` accepts an optional page index list.
Native document JSON is bounded at 4 MiB, with each page retaining its 2 MiB
bound. Progress reports `(completed,total)` at start and after each page;
`cancel()` is checked before and after pages, without interrupting an individual
PDFium operation. CLI adds no progress-stream flag; MCP uses its owned worker
process cancellation.

This API registers no candidate and changes no source bytes. Desktop Find and
Replace uses a separate workspace planner that binds current page occurrences,
overlays, and crops to the checked preview and applies it in one Undo action.
