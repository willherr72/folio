# Document Find and Replace

These steps describe the current Windows development workflow.

When editing a paragraph, open **Find and replace…** inside the paragraph editor
to change that draft. With **Match case** off, enable **Preserve case** to carry
lowercase, initial-capital, or uppercase spelling from each match into its
replacement. Mixed-case matches keep the replacement as entered. **Replace
all** is one paragraph Undo step. Preview and apply the paragraph to save it
to the document.

Choose **Find** (Ctrl+F) and enter literal text, or select a phrase within one PDF
page before opening Find to use it as the query. **Match case** and **Whole words**
control matching. Enter/F3 and Shift+Enter/Shift+F3 navigate matches. Search state
stays with each tab. Without a page selection, Ctrl+F focuses the existing query. Find skips
matches entirely outside the visible page, including on reopened cropped PDFs.
While Find is searching, it shows how many pages it has checked. You can browse
the matches found so far. Navigation wraps once the search finishes.
If Folio cannot read a page, choose **Retry failed pages** to try it again.
Existing matches stay available during the retry.
Open **Results by page** to see which pages have matches. Filter by page number
or PDF label, then choose a page to jump to its first match.

For replacement:

**Replace this match** opens Replace with the current Find match checked and
visible in the results when Folio can identify it uniquely.

1. Choose **Replace text** from Find, or Ctrl+H in the document workspace.
   Select a phrase on one page before pressing Ctrl+H to fill **Find text**.
2. Enter Find text and Replace with, choose matching options and **Check matches**.
   With **Match case** off, **Preserve case** carries lowercase, initial-capital,
   or uppercase spelling into each replacement. Mixed-case matches use the
   replacement as entered. Changing **Preserve case** keeps the checked matches
   selected and requires checking the replacements again.
3. Review the results and choose which matches to change. Use **Match page** to
   narrow the list to a page. A blocked checked match prevents the batch.
   **Preview unblocked matches** unchecks the blocked matches and rechecks
   the remaining checked matches before preparing their preview.
4. Choose **Preview replacements** to check the selected changes and compare
   the results. Use **Next checked match** to review each change, or choose
   **Before** or **After** in **Comparison view** for a full-width view.
   Matches that already contain the replacement stay checked in the results
   and are skipped when stepping through the preview.
   Changing the text, options, or selection requires a new preview. Apply is
   disabled during input-method composition. Canceling composition keeps the
   comparison when the checked text is unchanged.
5. Choose **Apply replacements** or press Ctrl+Shift+Enter when the page comparison
   is ready to commit one Undo action. To apply and keep
   working, choose **Apply and check remaining matches**. The search runs again
   in the same scope, and results start unchecked. **Cancel** discards the
   pending preview.

If a page image fails to load, choose **Retry page preview**. If Folio identifies
a page where the replacement cannot be made, review that page's matches or skip
the page and preview the remaining checked matches. When a failed preview
identifies specific checked matches, **Checked with blockers** shows those
matches alongside any blockers found during **Check matches**. Use the
paragraph action to preview the reported paragraph with all checked matches
Folio can verify in it. Choose **Uncheck blocked matches** to review the
remaining selection before previewing.

Replacement includes imported and duplicate page occurrences and editable added
text. Matches partly outside the visible page are listed as blocked, including
after saving and reopening a cropped PDF. Local crop/rotation,
workspace metadata/bookmarks, unrelated annotations and native protection remain
part of the preserved document. Original source files are not overwritten.

Matching is literal Unicode text, including case-fold matching where enabled;
replacement strings do not interpret regular-expression captures. Native font,
layout, neighboring-content and permission checks still govern existing PDF text.
Find and Replace match Latin ligatures such as `ﬁ` with their letters even
with **Match case** enabled. If the searchable text represents the ligature
as one character, the match must include that whole character.
When **Check matches** identifies a character the original font cannot encode,
use the paragraph action for those matches when it appears. Ctrl+Enter in
**Replace with** opens the first paragraph with checked font-blocked matches
on the page shown in **Match page**, or on the first eligible page if the filter
is blank. All checked matches Folio can verify in that paragraph transfer
together, including matches the original font can already handle. Choose a
substitute font in the paragraph editor. Other matches stay checked when you
return to Replace.
To start from a different match, choose **Recover font-blocked paragraph…**
next to that result when the page has several checked font-blocked matches.
When a checked match spans several PDF text pieces, Ctrl+Enter in **Replace
with** can open the first eligible paragraph on the displayed **Match page**.
With the page filter cleared, it starts on the first eligible page. Folio also
transfers other checked matches it can verify in the same paragraph.
When replacement text includes line breaks, including pasted Unicode line and
paragraph separators, Ctrl+Enter can open the checked matches in a paragraph.
With several checked matches, **Edit first checked paragraph** starts on the
page shown in **Match page**, or on the first eligible page if the filter is
blank. Other matches, including matches in other paragraphs on the same page,
stay checked when you return to Replace.
If that paragraph cannot be opened, use **Edit checked in this paragraph…**
next to a match in another paragraph.
**Back to Replace** restores the checked selection. After a paragraph edit,
**Apply and check remaining matches** keeps untouched matches checked when Folio
can identify them again. A match spanning several text objects stays checked
when Folio can identify all of its untouched pieces together. Review the results
before requesting the next preview. If the recheck fails, choose **Check matches**
to retry with the same selection. You can revise **Replace with** before retrying.
Form answers use **Fill forms**.
An empty replacement may remove added text; deleting a whole existing text object
can require the separate Remove text workflow.

One request is bounded to 64 changed text objects on 32 pages and 512 KiB actual batch
strings. If Folio offers to keep the first few checked edits, matches that already
contain the replacement stay checked and do not take up room in the smaller batch.
Blocked selections do
not become silent partial success. If the preview expires, press Ctrl+Enter in
**Replace with** to refresh the same checked matches. Apply becomes available
when the new comparison renders.

The desktop edits the current workspace, including unsaved arrangement and added
text. [CLI/MCP automation](automation.md) operates on saved PDFs through explicit
inspection/planning, preview, Apply and save. Its validated source selections and
native limits remain in force.

Compiled tests cover Apply/Cancel/Undo and cancellation after native Apply but
before its reply, narrow previews, protected saves and independent saved-output
checks. Physical system Ctrl+V/installed IME, broader producer/font/reader/DPI and
maximum-size performance remain separate acceptance work. No Adobe/Foxit parity
or public-release certification is implied.

## Find and replace inside a paragraph

In an open paragraph editor, **Ctrl+F** focuses **Find in paragraph**.
**Ctrl+H** focuses **Replace with in paragraph** when there is a query or
you open it with paragraph text selected. With an empty query, start in
**Find in paragraph**. Use **Next match** or **Previous match** to choose a
match. Press **Ctrl+Enter** in the replacement field to replace the selected
match and advance to the next one. Preview and apply the paragraph separately
after reviewing your draft.

**Whole words** uses the same word boundaries in the paragraph and document.
For example, it finds `com` in `example.com` and treats `can't` as one word.
