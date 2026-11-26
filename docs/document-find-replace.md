# Document Find and Replace

These steps describe the current Windows development workflow.

Open a PDF and choose **Find** (Ctrl+F). Enter literal text; Match case and Whole
words control matching. Enter/F3 and Shift+Enter/Shift+F3 navigate matches. Search
state stays with each tab. Ctrl+F returns focus to the existing query. Find skips
matches entirely outside the visible page, including on reopened cropped PDFs.

For replacement:

1. Choose **Replace text** from Find, or Ctrl+H in the document workspace.
2. Enter Find text and Replace with, choose matching options and **Check matches**.
3. Review the results and choose which matches to change. Use **Match page** to
   narrow the list to a page. A blocked checked match prevents the batch.
   **Preview unblocked matches** unchecks the blocked matches and rechecks
   the remaining checked matches before preparing their preview.
4. Choose **Preview replacements** to check the selected changes and compare
   the results. Use **Next checked match** to review each change, or choose
   **Before** or **After** in **Comparison view** for a full-width view.
   Changing the text, options, or selection requires a new preview.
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
paragraph action to check the same replacement when it is available, or choose
**Uncheck blocked matches** to review the remaining selection before previewing.

Replacement includes imported and duplicate page occurrences and editable added
text. Matches partly outside the visible page are listed as blocked, including
after saving and reopening a cropped PDF. Local crop/rotation,
workspace metadata/bookmarks, unrelated annotations and native protection remain
part of the preserved document. Original source files are not overwritten.

Matching is literal Unicode text, including case-fold matching where enabled;
replacement strings do not interpret regular-expression captures. Native font,
layout, neighboring-content and permission checks still govern existing PDF text.
When **Check matches** identifies a character the original font cannot encode,
use the paragraph action for those matches when it appears. Ctrl+Enter in
**Replace with** opens the paragraph when Folio can
identify a single group. Choose a substitute font in the paragraph editor.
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
can identify them again. You can review the results before requesting the next
preview. Form answers use **Fill forms**.
An empty replacement may remove added text; deleting a whole existing text object
can require the separate Remove text workflow.

One request is bounded to 64 changed text objects on 32 pages and 512 KiB actual batch
strings. Larger selections need smaller checked subsets. Blocked selections do
not become silent partial success. Expired previews must be created again.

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
