# Changelog

## 0.74.0-dev.110 — Windows development candidate (2026-11-28)

- Press Down on Edit text or Edit paragraphs to focus existing text on the current page.
- Return focus to the new position when an applied paragraph edit moves the text.
- Use Up and Down to move between lines in their displayed positions, including on rotated pages.

## 0.74.0-dev.109 — Windows development candidate (2026-11-28)

- Return keyboard focus to the edited text after applying a text or paragraph edit so the next edit can start from the keyboard.
- Keep remaining matches checked after editing one part of a split match result, and preserve that selection when revising the replacement after a failed recheck.

## 0.74.0-dev.108 — Windows development candidate (2026-11-28)

- Include all verified checked matches in the paragraph opened after a replacement preview is refused.
- Keep checked matches available for retry when an edited page cannot be rechecked.
- Show the selected occurrence when opening Replace from Find, even deep in the results list.

## 0.74.0-dev.107 — Windows development candidate (2026-11-27)

- Preview checked matches together when the same paragraph includes both split and regular matches.
- Include all verified checked matches in the paragraph when recovering a replacement that needs a substitute font.

## 0.74.0-dev.106 — Windows development candidate (2026-11-27)

- Keep untouched matches checked after a paragraph edit when a phrase spans several PDF text objects.

## 0.74.0-dev.105 — Windows development candidate (2026-11-27)

- Open the paragraph editor with Ctrl+Enter when a checked Find and Replace match spans multiple text pieces.

## 0.74.0-dev.104 — Windows development candidate (2026-11-27)

- Start font recovery from a specific Find and Replace match while keeping matches in other paragraphs selected.

## 0.74.0-dev.103 — Windows development candidate (2026-11-27)

- Open font-blocked Find and Replace matches from separate text pieces in one verified paragraph.

## 0.74.0-dev.102 — Windows development candidate (2026-11-27)

- Show the edited page after retrying a failed preview from the original-page view.

## 0.74.0-dev.101 — Windows development candidate (2026-11-27)

- Avoid an extra PNG buffer copy when displaying composed pages and print previews.

## 0.74.0-dev.100 — Windows development candidate (2026-11-27)

- Reuse the open PDF when rendering eligible text-edit previews, avoiding an extra document load.

## 0.74.0-dev.99 — Windows development candidate (2026-11-27)

- Reuse identical page previews during editing, Undo, and Redo. Open pages keep their previews when another document version closes.

## 0.74.0-dev.98 — Windows development candidate (2026-11-27)

- Render standard PDF previews into one pixel buffer to reduce temporary memory while preserving the rendered image.

## 0.74.0-dev.97 — Windows development candidate (2026-11-27)

- Fix Find and Replace for embedded-font ligatures on rotated PDF pages.

## 0.74.0-dev.96 — Windows development candidate (2026-11-27)

- Edit eligible PDF text containing literal Latin ligatures in raw CID-keyed CFF fonts. Keep the original embedded font or choose an explicit substitute.

## 0.74.0-dev.95 — Windows development candidate (2026-11-27)

- Keep the original appearance and attached popups of unchanged imported highlights when saving a copy after a text edit.

## 0.74.0-dev.94 — Windows development candidate (2026-11-27)

- Edit eligible existing PDF text containing CFF fi or ffi ligatures while retaining the original font.
- Fix text edits on duplicated pages when a comment popup has an optional parent link.
- Saving a copy can still drop popups attached to imported highlights and change their appearance.

## 0.74.0-dev.93 — Windows development candidate (2026-11-27)

- Find Latin ligatures by typing their letters or pasting the ligature with Match case enabled.
- Replace eligible existing text containing embedded TrueType ligatures, or edit adjacent text while retaining the original glyph.

## 0.74.0-dev.92 — Windows development candidate (2026-11-27)

- If the first page preview fails in Edit text or Edit text together, retry the same checked edit.
- Press Ctrl+Enter to retry a failed preview. Apply becomes available after the preview loads.

## 0.74.0-dev.91 — Windows development candidate (2026-11-27)

- Keep a rotated page visible if its zoom render fails, with Retry preview at the requested resolution.
- Request a fresh raster after a source is cleared and release the old image once its last viewer leaves.
- Reuse completed text inspections when returning to Edit text on a page.
- Remove the unnecessary blur behind the opaque page toolbar.

## 0.74.0-dev.90 — Windows development candidate (2026-11-27)

- Use **Results by page** in Find to filter by page number or PDF label and jump to the first match on a page.
- See how many pages Folio has checked, and browse available matches while the search runs. Navigation wraps when the search finishes.
- Retry pages that could not be searched while keeping your current match selected.

## 0.74.0-dev.89 — Windows development candidate (2026-11-27)

- Select text on a page and press Ctrl+F or Ctrl+H to start Find or Replace with that phrase.
- Press Ctrl+S while Find is focused to save an editable PDF copy and keep the query available.

## 0.74.0-dev.88 — Windows development candidate (2026-11-27)

- Open up to 16 PDFs by passing paths to Folio.exe. Skip protected files and continue past unreadable files.
- See which installed fonts cover the replacement text when choosing a substitute font.
- Replace the current Find match without changing identical matches elsewhere.
- Filter OCR review by text and confidence, and keep accepted corrections when an OCR rerun fails.

## 0.74.0-dev.87 — Windows development candidate (2026-11-27)

- Retry finding nearby text in **Edit together** and keep the replacement you typed.
- Reconnect **Find and Replace** after a session failure and recheck the same selected matches.
- Retry a failed copy or flattened export in the original format.

## 0.74.0-dev.86 — Windows development candidate (2026-11-27)

- Retry opening a paragraph inside a reusable PDF object from the original selection.
- See progress and cancel while Folio collects text across pages for Copy.

## 0.74.0-dev.85 — Windows development candidate (2026-11-27)

- Include skipped pages when a highlight or copied selection crosses a fast scroll jump.
- Undo or redo a cross-page highlight in one step.
- Keep a text selection active after you release the mouse so you can copy it even when its first page is offscreen.

## 0.74.0-dev.84 — Windows development candidate (2026-11-27)

- Save copies of edited PDFs from **Save options** and keep their tabs open. Retry after cancelling or encountering an error to save the remaining edits.
- Retry a failed page text scan while keeping any editable outlines already found.
- Retry styled paragraph suggestions and reload missing pieces in **Adjust selection** while keeping the draft and preview.

## 0.74.0-dev.83 — Windows development candidate (2026-11-27)

- Choose **Open PDFs…** to open up to 16 PDFs in separate tabs. Folio continues past unreadable files and reports them when the batch finishes.
- Skip a password-protected PDF or cancel the remaining batch. Tabs that already opened stay open.

## 0.74.0-dev.82 — Windows development candidate (2026-11-27)

- Save edited PDF copies when closing a tab or quitting Folio. Cancelling a save keeps the remaining edits open.
- Suggest names based on the source PDF for editable, flattened, and security copies.
- Keep export progress visible after a failed cancellation request, and report when an export is finishing.
- Retry removal comparison images while keeping the marked areas, and wait for the new images before enabling Apply.

## 0.74.0-dev.81 — Windows development candidate (2026-11-27)

- Keep foreground page renders responsive while the sidebar loads thumbnails.
- Retry failed page and paragraph previews, and automatically retry a failed thumbnail once.
- Keep the selected pages, print options, and preview open when the printer reports an error.

## 0.74.0-dev.80 — Windows development candidate (2026-11-27)

- Inspect and preview edits across consecutive PDF text fragments from the CLI or MCP.
- Suggest a nearby fragment after a line-edit collision, including a preceding fragment on the same line.
- Open a paragraph preview with Ctrl+Enter when the first group check refuses an edit. Your draft carries over.
- Report group style and merge refusals to automation callers with a paragraph inspection hint.

## 0.74.0-dev.79 — Windows development candidate (2026-11-26)

- Keep the current reading position when switching page layouts on the active PDF.
- Keep that position when resetting page layout and default zoom together.

## 0.74.0-dev.78 — Windows development candidate (2026-11-26)

- Keep your place when returning to a PDF tab after switching between Single Page and Continuous view.
- Preserve the page and reading position in recovery snapshots.

## 0.74.0-dev.77 — Windows development candidate (2026-11-26)

- Preserve page labels when an edit changes only one copy of a duplicated page.
- Open Go to page with Ctrl+G during form entry while retaining the draft in its original field.

## 0.74.0-dev.76 — Windows development candidate (2026-11-26)

- Keep provisional input method text in the active form input until it is committed. Disable Apply during composition in on-page entry and Properties.

## 0.74.0-dev.75 — Windows development candidate (2026-11-26)

- Keep checked matches that already contain the replacement when narrowing a large batch.
- Explain immediately when only unchanged matches remain and keep Preview disabled.

## 0.74.0-dev.74 — Windows development candidate (2026-11-26)

- Use the same Whole words boundaries when editing a paragraph or searching the document.
- Label checked matches that already contain the replacement and skip them in the preview.

## 0.74.0-dev.73 — Windows development candidate (2026-11-26)

- Wait for input method composition to finish before finding or replacing text inside a paragraph.

## 0.74.0-dev.72 — Windows development candidate (2026-11-26)

- Preserve lowercase, initial-capital, and uppercase spelling in paragraph and document Find and Replace.
- Support the same Preserve case option in CLI and MCP replacement plans.

## 0.74.0-dev.71 — Windows development candidate (2026-11-26)

- Select whole unsupported characters when correcting a substitute-font line edit.
- Try the original font for unsupported paragraph characters in one undoable change.

## 0.74.0-dev.70 — Windows development candidate (2026-11-26)

- Edit longer single lines and groups up to the native 4,096-byte limit.
- Keep the chosen substitute font and require a fresh preview after correcting a draft or discarding a failed preview.

## 0.74.0-dev.69 — Windows development candidate (2026-11-26)

- Jump to an exact page label even when another label differs only by spaces.
- Keep intentionally blank page labels when reorganizing or combining PDFs.

## 0.74.0-dev.68 — Windows development candidate (2026-11-26)

- Show embedded page labels in the status bar, thumbnails, and page organizer alongside physical numbers.
- Choose the physical page to open when a label matches several pages.

## 0.74.0-dev.67 — Windows development candidate (2026-11-26)

- Open Go to page with Ctrl+G, type the page number directly, and return focus after Go or Cancel.
- Jump by an embedded PDF page label when labels are available.
- Keep embedded labels with their pages in reordered, duplicated, and combined PDF output.

## 0.74.0-dev.66 — Windows development candidate (2026-11-26)

- Recover several missing characters in a draft substitute font with one font confirmation before preview.
- Show installed fonts that cover the complete recovery sample first and explain why other faces are unavailable.

## 0.74.0-dev.65 — Windows development candidate (2026-11-26)

- Reuse a font already in the paragraph when it is the only draft font that covers the entire missing-character group.
- Recover distinct and repeated missing characters together when editing a previously saved paragraph.

## 0.74.0-dev.64 — Windows development candidate (2026-11-26)

- Offer one substitute font for multiple missing characters in a paragraph style when the original font uses ligatures.

## 0.74.0-dev.63 — Windows development candidate (2026-11-26)

- Confirm a substitute font once for distinct missing characters in the same paragraph style when Folio can verify their original font encoding.
- Preview the affected characters together and keep the font change in one undo step.

## 0.74.0-dev.62 — Windows development candidate (2026-11-26)

- Keep new sticky-note icons upright on rotated pages and fully visible inside the crop.
- Allow posting and moving sticky notes after a narrow cropped PDF is reopened.
- Show an upright icon’s visible Left and Top coordinates when editing its position.

## 0.74.0-dev.61 — Windows development candidate (2026-11-26)

- Keep existing sticky notes inside the visible crop when dragging, using the keyboard, or entering coordinates.
- Keep new sticky notes within the crop when placed near an edge. Validate positions before posting, including on rotated pages with fractional crop margins.
- Explain when the crop is too small for the sticky-note icon.

## 0.74.0-dev.60 — Windows development candidate (2026-11-26)

- Keep checked previews when input-method composition is canceled without changing the draft, including in Find and Replace, line, grouped, and styled paragraph editing.
- Pause Apply during composition and cancel any pending paragraph fit before it can change the draft.

## 0.74.0-dev.59 — Windows development candidate (2026-11-26)

- Use Ctrl+Enter to recover the first checked font-blocked group in the Find and Replace page filter.
- Refresh an expired comparison from the keyboard while keeping the checked matches.
- Leave keyboard input to the input method during modal text composition.

## 0.74.0-dev.58 — Windows development candidate (2026-11-26)

- Skip a draft font that cannot display the replacement in line and paragraph recovery.
- Recover an incompatible font in a staged multiline paste without losing the text.
- Preview a unique installed source-name match during grouped text recovery.

## 0.74.0-dev.57 — Windows development candidate (2026-11-26)

- Reuse a compatible draft font for repeated missing characters in the affected paragraph style, including with Ctrl+Enter.

## 0.74.0-dev.56 — Windows development candidate (2026-11-26)

- Preview a unique installed source-name match when changing the font for a missing character in a paragraph.

## 0.74.0-dev.55 — Windows development candidate (2026-11-26)

- Preview the unique installed source-name match when recovering from a missing glyph. The font and PDF edit still require confirmation.

## 0.74.0-dev.54 — Windows development candidate (2026-11-26)

- Correct measured rounding shifts so more cropped PDF table edits can save without changing the following column.

## 0.74.0-dev.53 — Windows development candidate (2026-11-26)

- Preserve copied separator spaces in more fitted numeric table edits while keeping neighboring columns in place.

## 0.74.0-dev.52 — Windows development candidate (2026-11-26)

- Preserve nonbreaking spaces in eligible WinAnsi and MacRoman PDF table values, including grouped digits and currency codes. Fitting edits keep the next column in place.

## 0.74.0-dev.51 — Windows development candidate (2026-11-26)

- Keep neighboring columns fixed when editing eligible signed numbers, accounting values, currencies, percentages, and durations.
- Preserve spaces inside values such as USD 9, 9 %, and 9 000,5. Refuse values that would move the following column.
- Preserve the literal separator in the verified one-digit widening cases across the twelve standard Latin PDF fonts.

## 0.74.0-dev.50 — Windows development candidate (2026-11-26)

- Edit later numeric entries in supported PDF table rows while retaining adjacent column positions.
- Keep the original table separators and improve how external PDF readers extract spaces from compressed gaps.
- Refuse numeric edits that would move the following entry, including in tables without drawn rules. CLI and MCP return the same reason for single and batch previews.

## 0.74.0-dev.49 — Windows development candidate (2026-11-26)

- Lengthen the first numeric entry in supported PDF table rows while keeping the later entries in place.
- Fit and preview from paragraph position controls with Ctrl+Enter. CLI and MCP fit refusals explain how to supply an explicit edit area.

## 0.74.0-dev.48 — Windows development candidate (2026-11-26)

- Reuse a compatible substitute already in a paragraph when the next unsupported character is flagged.
- Jump to paragraph position controls when no area fits, then fit and check the moved draft in one preview.

## 0.74.0-dev.47 — Windows development candidate (2026-11-26)

- If the suggested text group fails its first check, try the original draft in a paragraph preview.
- Use F3 and Shift+F3 to navigate paragraph matches from the current caret, including immediately after moving it.

## 0.74.0-dev.46 — Windows development candidate (2026-11-26)

- Inside a paragraph, use Ctrl+H to focus the replacement and Ctrl+Enter to replace the selected match and advance.
- When a longer replacement overlaps neighboring text, check nearby text with the draft still available. Escape returns to the draft before a group is checked.

## 0.74.0-dev.45 — Windows development candidate (2026-11-25)

- Preserve pasted Unicode line and paragraph breaks in existing text and Find and Replace drafts.
- Open multiline replacements one paragraph at a time while keeping other matches checked across pages and paragraphs.
- Stop paragraph setup or keep revising the draft while earlier checks finish. Late results cannot restore a superseded draft.

## 0.74.0-dev.44 — Windows development candidate (2026-11-25)

- When a single-line or grouped edit cannot preserve the requested text or page, try the same draft in a checked paragraph preview. Cancel to return to the original draft and selection.
- Find and Replace lists verified preview failures under Checked with blockers. Uncheck those matches and review the remaining selection before previewing again.

## 0.74.0-dev.43 — Windows development candidate (2026-11-25)

- Add an optional subject when posting a PDF comment. See subjects in Review, and edit or clear subjects on existing comments and markup notes.
- Set subjects when creating comments or update existing subjects through CLI and MCP comment previews.

## 0.74.0-dev.42 — Windows development candidate (2026-11-25)

- Recover existing-text edits after a missing-glyph or layout refusal. Select an identified unsupported character, choose a substitute font, or continue with the same draft in the paragraph editor.
- Expand paragraph suggestions across verified PDF highlights and preserve the highlights during reflow. Find and Replace can check the matching text pieces when an automatic suggestion covers only part of a highlight.

## 0.74.0-dev.41 — Windows development candidate (2026-11-25)

- Start a native PDF comment thread from Review or create one through CLI and MCP. Reply before saving and undo posts separately.
- Filter Review by current page and annotation type. Apply or discard edits within a thread and continue reading replies.

## 0.74.0-dev.40 — Windows development candidate (2026-11-20)

- Read, post, and edit PDF comment replies in Review. Delete replies with no dependents and undo each change.
- Filter Review by note text, author, or subject and open matching replies directly. Edit notes on native highlights, underlines, strikeouts, and squiggles. Existing highlight threads keep their links when saved.
- Inspect comments, replies, and highlight notes by page through CLI and MCP. Preview text edits to source-bound native notes and save or apply the result.

## 0.74.0-dev.39 — Windows development candidate (2026-11-20)

- Check matches identifies characters the original PDF font cannot encode. Open the blocked matches together in the paragraph editor or preview the compatible matches separately.
- Use Ctrl+Enter in Replace with to open a single verified group, then use Ctrl+Enter in the editor to open font recovery for the missing characters.
- After applying a paragraph edit, keep untouched matches checked when Folio can verify their new positions. Large result sets preserve paragraph editing actions and excerpts ahead of automatic reselection data.

## 0.74.0-dev.38 — Windows development candidate (2026-11-20)

- Find and Replace reports the checked matches that share a refused PDF text piece. Open them together in the paragraph editor, or skip them and preview the remaining matches.
- Recover missing glyphs in reopened paragraphs and in text that uses verified ligature fonts, including single pieces, groups, and reusable PDF objects.
- Choose a substitute for one missing character or all matching characters in its style while keeping the surrounding text in its original font.

## 0.74.0-dev.37 — Windows development candidate (2026-11-20)

- Clear a piece, checked group, or verified paragraph to review removal of existing PDF text. Return to the edit draft or apply the removal in one Undo step.
- Review empty replacements for checked Find and Replace matches across pages, including split matches that can be verified in the paragraph editor.
- Preserve source padding during replacement and recognize pieces that become blank.

## 0.74.0-dev.36 — Windows development candidate (2026-11-20)

- Keep typed grouped edits when changing the selected pieces, and preserve verified source text when the PDF reader adds a separator.
- Preview refused line edits, long drafts, and multiline pastes in the paragraph editor with Ctrl+Enter.
- Fit just the verified selection when the suggested paragraph is obstructed, including checked Find and Replace matches.
- Open paragraph editing directly after Check matches. Use Ctrl+Enter to preview a mapped multiline replacement on one page.

## 0.74.0-dev.35 — Windows development candidate (2026-11-20)

- Fit and preview a paragraph from the keyboard, including split matches and batches that need a smaller paragraph selection.
- Identify the checked replacement that failed when the native edit can be traced to one match. Open that match in the paragraph editor or skip it and retry the others.
- Restore the warning and checked selection after inspecting a match on the PDF. Review refreshed matches on the edited page after applying a paragraph edit.
- Explain empty searches and unchanged replacements, and stop a preview if the plan omits a checked match.
- Keep exact no-ops from blocking valid edits or hiding which match failed.

## 0.74.0-dev.34 — Windows development candidate (2026-11-20)

- Navigate existing PDF text outlines with arrows, Home and End. Open a piece with Enter or Space.
- Keep the editing location after canceling or applying a single, grouped or direct paragraph edit.
- Adjust paragraph membership from one Tab stop on the page or in the preview.

## 0.74.0-dev.33 — Windows development candidate (2026-11-20)

- Wrap text in a paragraph when a substitute font makes the same words too wide for the original line.
- Recover checked group pieces and split Find and Replace matches when the automatic paragraph suggestion omits a piece.
- Fit and preview a paragraph frame that extends past the visible crop.

## 0.74.0-dev.32 — Windows development candidate (2026-11-20)

- Stop an existing-text preview before rendering starts and keep the draft for retry.
- Return from a Find and Replace comparison with Escape or Back to matches and reuse the checked selection.
- Revisit either of the two most recently viewed pages in a Find and Replace comparison without rendering it again.

## 0.74.0-dev.31 — Windows development candidate (2026-11-20)

- Preview an existing-text replacement with Ctrl+Enter and apply a ready preview with Ctrl+Shift+Enter.
- Suggest the following text piece after a neighboring-text collision.
- Check grouped text with Ctrl+Enter and stop a pending check without losing the selection.
- Stop a pending line preview with Escape or Stop preview and keep the replacement.

## 0.74.0-dev.30 — Windows development candidate (2026-11-20)

- Keep font and layout recovery available when returning to an existing-text draft.
- Carry typed drafts beyond the single-line limit into paragraph editing.
- Open just the checked text when the suggested paragraph would exceed the text limit.

## 0.74.0-dev.29 — Windows development candidate (2026-11-19)

- Restore reviewed line previews when returning from paragraph editing.
- Cancel a tentative grouped-text selection and recover the checked draft and its reviewed page.
- Explain redaction capacity shared across sessions and how to retry.

## 0.74.0-dev.28 — Windows development candidate (2026-11-19)

- Wrap an existing-text edit as a paragraph when the original PDF clip blocks line growth.
- Carry checked groups beyond the 1,000-character line limit into paragraph editing.
- Open eligible checked pieces in the paragraph editor when merging them would shift glyph positions.

## 0.74.0-dev.27 — Windows development candidate (2026-11-19)

- Open a checked group of existing text as a paragraph without changing the wording first. The text selection carries over for formatting.
- Keep a reviewed grouped preview after an identical selection recheck or when paragraph setup fails or is canceled.
- Jump directly to a draft page in the page organizer preview. Closing the preview returns focus to that page and preserves the page selection.

## 0.74.0-dev.26 — Windows development candidate (2026-11-19)

- Find and replace equivalent Unicode spellings in paragraph drafts while keeping spaces, line breaks and original text styles.

## 0.74.0-dev.25 — Windows development candidate (2026-11-19)

- Find and Replace matches composed and decomposed spellings of accented text while retaining the original glyph ranges.
- Press Escape to stop a Find and Replace check, preview, or paragraph setup and keep your draft.

## 0.74.0-dev.24 — Windows development candidate (2026-11-19)

- Press Escape to discard a staged paragraph paste or line break and keep your edited line, selection, and reviewed page preview.

## 0.74.0-dev.23 — Windows development candidate (2026-11-19)

- Cancel a removal adjustment with Escape and preserve the coordinates for the next mark.
- Keep the reviewed removal preview when an adjustment leaves the mark unchanged.

## 0.74.0-dev.22 — Windows development candidate (2026-11-19)

- Remove content from PDFs with supported trim, bleed and art boxes and preserve those boxes in the saved copy.

## 0.74.0-dev.21 — Windows development candidate (2026-11-19)

- Resize an existing removal mark by dragging its corner.
- Open removal previews on an affected page and jump directly to the next page awaiting review.

## 0.74.0-dev.20 — Windows development candidate (2026-11-19)

- Edit existing removal marks in page points or drag them on the page.
- Updating a mark requires a fresh preview and review before applying removal.

## 0.74.0-dev.19 — Windows development candidate (2026-11-19)

- Find skips hidden matches and navigates to visible text on reopened cropped PDFs.
- Find and Replace respects the saved crop when checking which matches can change.

## 0.74.0-dev.18 — Windows development candidate (2026-11-19)

- Apply a ready Find and Replace preview with Ctrl+Shift+Enter.
- List partly cropped matches as blocked so replacing visible matches preserves hidden text.

## 0.74.0-dev.17 — Windows development candidate (2026-11-19)

- In Find and Replace, preview the checked unblocked matches in one step.

## 0.74.0-dev.16 — Windows development candidate (2026-11-19)

- Preview a paragraph with Ctrl+Enter and apply a ready preview with Ctrl+Shift+Enter.
- Undo and Redo discard a pending fitted preview so a late image cannot change the restored frame.

## 0.74.0-dev.15 — Windows development candidate (2026-11-19)

- Keep paragraph errors visible when the window is narrow.
- Open the font picker directly for a missing paragraph character.
- Use one font choice for matching characters in the same paragraph style.

## 0.74.0-dev.14 — Windows development candidate (2026-11-19)

- Fit longer paragraph edits into stepped margins around artwork.
- Reset the original paragraph area and baseline while keeping the edited text and formatting.
- Switching off automatic fitting while a preview loads checks the existing frame.

## 0.74.0-dev.13 — Windows development candidate (2026-11-19)

- Offer Fit and Preview when text does not fit its paragraph frame.
- Offer Wrap in paragraph when a text edit would overlap an existing link or form field.
- Keep the draft frame and block Apply until the fitted page preview is ready.

## 0.74.0-dev.12 — Windows development candidate (2026-11-19)

- Wrap taller words below a cropped first line and wrap added words below existing linked labels.
- Set the size and color of selected paragraph spans in CLI and MCP.
- Keep exact PDF bytes when a checked Fit leaves the paragraph unchanged.
- Report separate automation reasons for undersized frames and overlap with nearby text or artwork.

## 0.74.0-dev.11 — Windows development candidate (2026-11-19)

- Fit paragraphs between staggered page objects while keeping the source baseline and font sizes.
- Try growing downward before widening when wider frames run into artwork below the paragraph.

## 0.74.0-dev.10 — Windows development candidate (2026-11-19)

- Fit oversized styled paragraph frames around neighboring text and artwork while keeping the original anchor and font sizes.
- Distinguish saved-annotation overlap from an unavailable paragraph fit in CLI and MCP error responses.

## 0.74.0-dev.9 — Windows development candidate (2026-11-19)

- Protect saved links and form fields during uniform paragraph reflow.
- Fit wide styled paragraphs beside existing links and fields while preserving already linked labels.

## 0.74.0-dev.8 — Windows development candidate (2026-11-19)

- Check added-text replacements against crops saved in reopened PDFs.
- Check and preview Find and Replace from the keyboard, with a separate Apply action.
- Protect saved links and form fields during single-line edits and styled paragraph reflow.

## 0.74.0-dev.7 — Windows development candidate (2026-11-19)

- Check added-text replacements against the workspace crop, including italic glyph overhang.
- Keep the entire batch unapplied when a selected replacement would cross the crop.

## 0.74.0-dev.6 — Windows development candidate (2026-11-19)

- Keep manual paragraph placement and edits to existing text inside the visible page crop.
- Refuse a Find and Replace batch if a replacement of existing PDF text crosses its page crop. Keep the draft
  available for paragraph editing.

## 0.74.0-dev.5 — Windows development candidate (2026-11-19)

- Offer **Wrap in paragraph** when an existing-text edit would hit nearby graphics.
- Use the visible crop for manual and automatic paragraph fitting. Keep the draft
  and its dimensions if a safe fit cannot be found.

## 0.74.0-dev.4 — Windows development candidate (2026-11-19)

- Preserve font setup blocks and their font resources when saving eligible
  single-line edits in ReportLab PDFs.

## 0.74.0-dev.3 — Windows development candidate (2026-11-19)

- Press Shift+Enter in single-line or grouped text editing to add a line break
  in the paragraph editor. The shortcut no longer applies the single-line draft.
- Reset the font-size field for original and mixed sizes without losing Redo.
- Fit a longer draft on its first preview after Undo and Redo, then reuse the
  fitted area during later history navigation.

## 0.74.0-dev.2 — Windows development candidate (2026-11-19)

- Manual Preview shows the edited page in single-line, grouped, and paragraph
  editing. Automatic previews keep the selected comparison view.

## 0.74.0-dev.1 — Windows development candidate (2026-11-19)

- Recover individual characters from single-line and grouped font refusals.
  Paragraph preview selects the exact rejected copy of a repeated character.
- Keep adjacent matches in order when a shorter paragraph replacement shifts
  the remaining text.
- Press Escape during paragraph selection adjustment to keep the draft, Find
  fields, and preview. Holding Escape leaves the current tool selected.

## 0.73.0-dev.1 — Windows development candidate (2026-11-19)

- Preview replacements that need paragraph editing, then apply and check for
  remaining matches without re-entering the search.
- Preserve formatting on unchanged text in mixed paragraphs during Find and
  Replace. Single replacements advance forward and stop at the last match.
- When the original PDF font rejects a character, identify it so you can
  select it and choose a substitute for that character.

## 0.72.0-dev.1 — Windows development candidate (2026-11-19)

- Automatically preview a paragraph after wrapping a single-line or grouped
  edit that would overlap other text or extend beyond the page.
- Automatically preview a substitute after the original font rejects a
  character. Grouped edits carry the full draft into the paragraph editor.
- Recover unsupported paragraph characters with a substitute for selected text.
  Folio can select the first missing character when it knows the font's coverage.

## 0.71.0-dev.1 — Windows development candidate (2026-11-19)

- Wait for an edited text or paragraph preview to display before applying it.
  Retry an unreadable image without losing the draft or repeating the edit.
- Recover unreadable previews when editing forms, images, and pages. Keep the
  pending change available while the preview reloads.
- Retry a failed print preview while keeping the selected page.

## 0.70.0-dev.1 — Windows development candidate (2026-11-18)

- Keep typing history, text selection, and paragraph Find and Replace fields
  while browsing substitute fonts.
- Retain the paragraph draft and preview when returning to the same selection.
  Pending automatic previews resume when you return to the draft.
- Keep the Original or Edited view while a single-line or grouped preview
  refreshes.

## 0.69.0-dev.1 — Windows development candidate (2026-11-18)

- Browse an incoming PDF and select pages visually or by range. Insert them
  anywhere in the organizer draft, or replace whole selected pages.
- Preview header and footer numbers on selected pages. Count consecutively
  or use draft positions, and choose plain, Page N of M, or Bates-style labels.
- Update or remove previously saved Folio page numbers in the organizer.

## 0.68.0-dev.1 — Windows development candidate (2026-11-18)

- Preview single, grouped, and paragraph text edits automatically. Compare the
  original and edited page while keeping the chosen zoom and scroll position.
- Select page ranges and crop or split selected pages from the organizer draft.
- Insert PDFs, blank pages, and images into the draft. Inspect the resulting
  pages at full size before applying the arrangement as one Undo step.

## 0.67.0-dev.1 — Windows development candidate (2026-11-18)

- Filter checked matches by PDF page and step through them in the preview.
  Compare both images or switch between full-width Before and After views.
- Keep the reviewed match when revising the replacement. Uncheck a match in
  the preview, retry a failed page image, or skip a page that blocks the batch.
- Apply a batch and immediately check the updated PDF in the same search
  scope. New results start unchecked, and each applied batch has its own Undo.

## 0.66.0-dev.1 — Windows development candidate (2026-11-18)

- Review a checked match in a synchronized close-up of the Before and After
  previews. Filter results to checked matches or checked matches with blockers.
- Change the selection or replacement text and rebuild the preview in one
  action. Folio keeps the match list and returns to the reviewed page when it
  still has a checked change.
- Reflow checked matches within their paragraph and return to the batch with
  the other checked pages still selected. Paragraph editing preserves unchanged
  text when transferring a replacement draft.
- Check large batches faster by reusing native page reads, measuring the result
  size incrementally, and skipping top-level edit proofs on pages without hits.

## 0.65.0-dev.1 — Windows development candidate (2026-11-18)

- Check all pages, the current page, or a page range. Stop a long check or
  preview and keep the draft and checked matches for another attempt.
- Uncheck blocked matches together or keep a smaller batch when the selection
  exceeds the preview limits. Each open tab keeps its own Find and Replace draft.
- Review changed pages in order, with optional outlines around checked matches
  in the original image. Preview shows preparation progress for PDF text edits
  and identifies the workspace page when a native edit cannot be made.
- Limit automated Find and Replace to selected pages through CLI and MCP.

## 0.64.0-dev.1 — Windows development candidate (2026-11-18)

- Choose **Current page** or **Entire document** in Find and Replace. Each
  editable match includes a highlighted excerpt to help identify repeated text.
- Go directly to a match, or open checked matches from one paragraph in the
  paragraph editor. If the direct preview fails, use paragraph reflow to fit
  longer text when the source supports it.
- **Back to Replace** restores the search, replacement, and checked matches.
  Changing the replacement text keeps the checkboxes selected.
- If a longer direct text edit cannot fit, Folio can offer paragraph wrapping.
  The font picker can still preview available faces when another face fails.

## 0.63.0-dev.1 — Windows development candidate (2026-11-18)

- Preview an **Edit together** replacement directly on the PDF page before applying.
- Move a checked grouped draft into paragraph editing to wrap longer text. Paste
  multiline or over-limit text into a checked group with **Paste as paragraph**.
- Keep checked previews and drafts after rejected pastes, and keep the current
  font preview if a font import is canceled or fails validation.

## 0.62.0-dev.1 — Windows development candidate (2026-11-18)

- Preview the current edited pages before opening the Windows printer dialog.
- Select open-ended ranges, odd or even pages, and reverse order. See the
  resulting page order before printing.
- Render sharper output where the printer and PDF permissions allow it.
- Warn before printing at Actual size if the printer will clip a page.

## 0.61.0-dev.1 — Windows development candidate (2026-11-17)

- Keep edited text available while stale previews finish.
- Cancel paragraph setup or return from paragraph editing without losing the
  original replacement, font or selection.
- Prevent silent truncation when pasting into existing text. Offer Paste as
  paragraph for eligible long pastes.
- Restore Enter activation on Find buttons and add arrow-key opening for Save
  options.

## 0.60.0-dev.1 — Windows development candidate (2026-11-17)

- Preserve raised and lowered text during verified paragraph reflow, including
  attached line-ending markers and original line breaks in centered headings.
- Reuse verified fonts defined directly in PDF resources for existing-text
  editing, including grouped runs and text inside reusable objects.
- Keep the replacement caret and selection after choosing a substitute font.
  Report concrete text overlap when the replacement collides with a neighbor.

## 0.59.0-dev.1 — development integration candidate (2026-11-17)

- Add bookmark title type-ahead with visible-row cycling, complete-input Unicode
  matching, focus ownership and modifier/composition guards.
- Include an archive-local quick-start guide and preserve existing packages and
  launcher selection. Native/profile and actual extracted acceptance remain
  separately recorded; the version number does not establish release or parity.

## 0.58.0-dev.1 — combined development integration (2026-11-17)

- Combine progressive Find, source-bound Edit together draft preservation and
  optional native existing-text preview in one desktop/CLI/MCP portable.
- Preview on page shows the actual original/substitute-font edit; matching Apply
  uses that exact source. Back retains the original grouped-edit draft and caret.
- Use the expanded prospective application/capability/icon/helper build guard.
  The earlier 0.57 capture limitation stays attached to that historical build.
- This is a separate development candidate. Its source, execution profiles,
  extracted workflows, sustained resource/fidelity acceptance and remaining
  limits are recorded in the [integration status](docs/portable-058-status.md).
  Archive documents remain their build-time snapshot; no public-release or
  commercial-parity claim follows from this version number.

## Unreleased — native existing-text preview (2026-11-17)

- Preview on page renders the actual original/substitute-font edit before Apply,
  with crop, rotation and annotation context. Matching Apply adopts that exact
  native source; direct Apply remains available. Cancel, typing and font changes
  discard previews and release temporary sources/images, including late replies.
- Fresh 1,879 frontend tests/261 files, production typecheck and normal optimized
  GUI passed. Actual root/shared-form duplicate editing, held native replies,
  narrow windows, imported fonts, Undo/Redo and save/reopen passed. Ten saved
  public-fixture PDFs matched 60 independent full-page 72/144-dpi renders, exact
  text/font-program/color and rounded glyph metrics; six corruption controls
  were rejected. Substitute reference PDF widths explicitly round the pinned
  font's hmtx advances to integer thousand-em units. Initial harness/reference
  failures and unused reference cmap warnings remain recorded. Final review
  found no actionable defects; no new native tests, portable or launcher change.
  [Evidence and limits](artifacts/existing-text-preview-20261117/completion.json).

## Unreleased — keep grouped text drafts (2026-11-17)

- Edit together carries a typed replacement into the exact checked source piece.
  Back restores the original input, selection and local Undo; a same-group
  recheck retains the grouped draft, including after a refused check.
- Grouping keeps the original font. A chosen substitute stays available through
  Edit paragraph or Use original font, with grouping disabled until that choice
  is resolved. Cancel ends the edit; Back returns to the original draft.
- Fresh 1,857 frontend tests/260 files, production typecheck, normal optimized
  GUI and actual Windows editing passed. Three saved public-fixture PDFs matched
  all nine independently rendered expected pages and exact text/font/color and
  second-reader text checks; glyph origins were rounded to 0.001 pt and sizes to
  0.0001 pt for comparison. Final review found no blocking defects. The historical
  audit's “exact” metric label remains a deferred reporting minor; this precision
  clarification leaves its receipt unchanged. No new portable or launcher change.
  [Evidence and limits](artifacts/grouped-draft-20261117/completion.json).

## Unreleased — progressive Find responsiveness (2026-11-17)

- Classify new page matches once instead of repeatedly scanning earlier page
  owners and crop visibility on each progress update. Preserve immutable result
  snapshots, source/overlay matching, protected search and cancellation.
- Fresh corrected frontend: 1,842 tests/259 files, production typecheck and normal optimized
  GUI passed. Both baseline and candidate retained all 960 matches in the public
  80-page fixture, crop/Undo, duplicate-source and protected/narrow-window search.
- Current GUI text/paragraph save/reopen checks and four independently audited
  saved PDFs passed. A real unchanged late native reply cannot erase newer search
  matches. The first nonintercepting cancellation probe is preserved as a harness
  failure. The final review found an aggregate argument-limit regression;
  iterative append now retains all 262,144 matches from eight bounded overlays.
  Fresh corrected GUI/runtime checks passed. [Completion and limits](artifacts/search-progress-20261117/completion.json).
  No new portable or launcher change.

## 0.57.0-dev.1 — separate development portable (2026-11-17)

- Combine internal-link navigation, XML metadata preservation, image automation
  and bounded source-opening improvements with existing editing workflows.
- Fresh pre-version native qualification: 3,147 passes/32 explicit skips;
  library opt0 correctness and ordinary optimized integrations remain distinct.
  Six version tokens qualify reuse. Fresh frontend: 1,839 tests/258 files.
- All 33 extracted editing/CLI/MCP/forms/OCR/recovery stages passed. Original
  105-edit/100-Undo/100-Redo workload, 300 saved pages and 600 raster checks passed;
  lifetime job commitment was 854.94 MiB against the unchanged 1,024 MiB target.
- Review corrected missing frozen frontend/helper sources. Capabilities/icons
  and four build-preparation helpers were first captured after compilation:
  historical complete-source equality remains unproved. The tested package and
  old receipts are preserved. [Acceptance and limits](artifacts/portable-057-20261117/bounded-acceptance.json).
- Selected launcher stays unchanged; no public release or commercial-parity claim.
  The archive retains its build-time documentation snapshot.

## 0.56.0-dev.1 — development integration candidate (2026-11-16)

- Integrate reviewed compact logical reading and immediate exact Copy when
  selection geometry becomes ready, alongside the existing text, paragraph,
  fonts, forms, page, automation and offline OCR workflows.
- Reviewed extracted package: 23 editing/automation/forms/OCR stages and eight
  alias checks passed, plus full 105-edit/100-Undo/100-Redo/save/reopen acceptance.
  All 300 glyph pages, 600 rasters and eight corruption controls passed.
  Measured lifetime job commitment: 1,010.68 MiB against the fixed 1,024 MiB target.
- Fresh frontend: 1,805 tests/252 files. Native 3,073 passed/32 ignored retains
  explicit opt0-library reuse and pre-version optimized integration/bin/doc
  qualifications. Broader gates remain open. [Completion and limits](artifacts/portable-056-20261116/completion.json).
  The archive retains its earlier build-time documentation snapshot.

## Unreleased — compact reading data (2026-11-16)

- Send exact logical reading strings for inactive uncropped pages, retaining
  rich geometry for Select, Highlight and crops. Preserve Unicode, permissions,
  source/provider ownership and bounded cache retention.
- Install exact Copy handling in the commit that exposes asynchronously loaded
  selection glyphs. A real Windows failure and a commit-time regression both
  preceded the verified correction.
- Fresh corrected frontend: 1,805 tests/252 files. Normal GUI and unchanged
  105-edit/100-Undo/100-Redo/save/reopen workflow passed; all 300 saved pages,
  600 independent raster checks and eight corruption controls passed.
- Lifetime job commitment was 996.54 MiB against the fixed 1,024 MiB target.
  This finite workload passed; broader resource and compatibility gates remain
  open. Native 1,759/11 library correctness plus 82/0 affected optimized results
  retain exact-byte qualification after the frontend-only correction.
  [Completion and limits](artifacts/compact-reading-data-20261115/completion.json).

## Unreleased — deferred reading geometry (2026-11-15)

- Avoid building and retaining selection hit geometry for inactive, uncropped
  logical text. Build it when Select/Highlight needs it; retain cropped
  coincident-glyph visibility and exact Unicode/whitespace behavior.
- Fresh frontend: 1,795 passes/249 files. Normal optimized GUI: full 105-edit,
  100-Undo/100-Redo history and 300 saved pages/600 raster checks passed.
- Original-observer peak improved from 1,044.44 to 1,025.35 MiB in these finite
  runs, but the 1,024 MiB target remains failed by 1.35 MiB. No statistical,
  leak-freedom, physical-hardware, release or parity claim.
  [Scope and limits](artifacts/editing-memory-attribution-20261115/completion.json).

## 0.55.0-dev.1 — separate development integration candidate (2026-11-15)

- Integrate reviewed source-font equivalent encodings, CFF ligatures and original
  physical accent clusters across eligible text, groups, shared objects and styled
  paragraphs. Preserve exact Unicode, source glyphs, font programs and placement;
  unavailable mappings and contradictory aliases remain refusals.
- Fit transferred paragraph drafts and edited paragraph previews automatically,
  with fixed-area opt-out, local history and provisional-input ownership fixes.
- Current pre-version native qualification covers the exact complete library
  correctness result (1,759 passed/11 ignored, Folio opt0 with release dependencies)
  and fresh complete 150 optimized integration targets plus both binaries
  (1,312 passed/21 ignored). Documentation tests passed after correcting an
  incompatible selector combination; the failed original command is preserved.
  This is reconciled current-source evidence, not fresh 0.55 native tests.
- Normal optimized portable build and verified outside extraction passed for all
  1,754 package files. Fresh frontend passed 1,793 tests/249 files. The declared
  20-stage extracted CLI/MCP/Windows/forms/OCR matrix and eight mixed-alias calls
  passed, with source-authored independent saved-output checks.
- The single review's auditor-preservation gap was corrected and verified by
  omission/mutation controls and the complete 15-test component suite.
  [Completion and limits](artifacts/portable-055-20261115/completion.json).
  Archive documents preserve their earlier integration-time snapshot. Existing
  packages and launcher selection stay intact; broad quality gates remain open.

## 0.54.0-dev.1 — reviewed separate development candidate (2026-11-15)

- Integrate the reviewed CID original-font deletion/re-edit repair and copied
  page boundaries. Exactly six metadata version tokens change from the reviewed
  source baseline; dependencies and renderer are unchanged.
- Fresh frontend passed 1,747 tests/246 files. Normal optimized GUI/default CLI,
  12 offline OCR assets, 567 dependency records, the ZIP and its outside-checkout
  extraction passed verification for all 1,742 package files.
- Actual extracted checks passed 13 CLI calls, 17 MCP requests, and four Windows
  CID, reader, paragraph/font and OCR workflows. Include re-edit of an older
  0.53 saved PDF, independent saved-output checks, a nonempty 10-object paragraph
  structure graph, seven OCR saved pages and packaged renderer module provenance.
- One fresh integration review found no findings. Native evidence remains the
  existing qualified 3,043-pass/32-skip composite with its original library
  correctness and optimized integration meanings; no fresh 0.54 native run or
  complete rerun of the historical 0.53 matrix is claimed.
- Selected launcher and older packages remain unchanged. Physical clipboard/IME,
  broader compatibility, printing/accessibility, continuous resource measurements
  and commercial parity remain open. [Completion and limits](artifacts/portable-054-20261115/completion.json).

## Unreleased — reader-copy page boundaries (2026-11-15)

- Separate selected text from adjacent mounted PDF page occurrences, including
  duplicates, without merging boundary words. Preserve existing CR/LF/CRLF,
  spaces, partial supplementary characters, crop visibility and copy permissions.
- Keep single-page text, input/editor copy behavior and viewport ownership.
  Empty/hidden-only fragments add no separators; no eager extraction or PDF edit.
- Fresh frontend passed 1,747 tests/246 files; the optimized Windows candidate
  passed eight exact constructed-copy checks and one restricted-source check.
  Native/shared inputs match the prior qualified CID component; no new native
  suite or system clipboard/physical Ctrl+C qualification is claimed.
  [Completion and limits](artifacts/reader-copy-pages-20261115/completion.json).

## Unreleased — CID source-font edit repair (2026-11-15)

- Restore retained-code deletions such as `Cafe old` to `Cafe` without changing
  original/shared font resources, glyph programs/maps or surrounding text.
  Retry only in a selected private font resource with the existing exact cursor,
  nominal-width and shared work-budget checks.
- Check saved re-edit, Undo/Redo, source immutability and invalid-draft retention
  in the actual optimized CLI/Windows app. Independent checks include fixed
  source-only pixel regions, restored whole-page pixels and an actual balanced
  interior-spacing corruption that the strengthened root oracle rejects.
- Fresh frontend: 1,735 tests/245 files. Qualified native composite: 3,043 passes,
  32 explicit skips; the full run's old refusal oracle was replaced by its whole
  corrected 38-case target with unchanged production inputs. This is not a fresh
  monolithic rerun after the test-only change. Existing portable/launcher unchanged.
  [Completion and limits](artifacts/cid-dependent-cursor-20261115/completion.json).

## 0.53.0-dev.1 — reviewed separate development candidate (2026-11-15)

- Integrate document-wide literal Unicode Find/Replace with Match case and Whole
  words, explicit match selection/blockers, before/after preview, Cancel and one
  Apply/Undo action across imported or duplicated pages and editable added text.
- Preserve local crop/rotation, workspace metadata/bookmarks, original sources
  and native protection. Verify cancellation after native Apply but before its
  reply, without adopting or retaining the cancelled candidate.
- Include current atomic CLI/MCP text replacement and stable document planning;
  existing native layout/font refusals remain explicit rather than skipping
  selected failures. Use the automation guide for supported saved-document edits.
- Retain shared source language defaults during ordinary imported/overlay Save;
  differing defaults use existing source-specific preservation adapters.
- The completed source component passed 1,735 frontend tests,193 current ordinary
  optimized integration tests and actual Windows/independent checks of3 PDFs and
 8 pages, with 11 actual corruption controls. Full library 1,745/11 evidence predates
  the Save correction; these are not fresh 0.53 native or performance results.
- Complete extracted desktop/CLI/MCP acceptance with retained editing, forms,
  OCR and page-organization workflows. New replacement checks cover 13 saved
  PDFs/28 pages, 37 CLI calls, 11 refusals and 18 corruption controls. The
  105-edit/100-Undo/100-Redo history test retains its original resource limits.
- Fresh frontend checks passed 1,735 tests/245 files. The reviewed 8,534-file
  standalone seal passed 58 final corruption/omission checks, relocated-directory
  and archive-only verification. Selected 0.50 and separate 0.51/0.52 remain
  unchanged; physical clipboard/IME and commercial parity remain open.
  [Portable completion](artifacts/portable-053-20261115/completion.json) and
  [source evidence](artifacts/desktop-replacement-20261114/completion.json).

## Unreleased — document Find source component (2026-11-14)

- Add document-wide Match case and Whole words, per-tab options/results,
  wrapped Enter/F3 navigation and Ctrl+F refocus without losing search state.
- Share pinned Unicode case folding between frontend and protected native
  search, retaining source glyph bounds and refusing half-character expansions.
- Preserve a later-page saved hit and reading history while a returning tab's
  search is incomplete; disable navigation until that hit is available.
- Corrected checks passed 1,704 frontend tests across 240 files and the normal
  optimized Windows workflow, including a deliberately delayed protected reply.
  This component is a separate test candidate; it is not in the completed 0.52
  portable or selected 0.50. [Evidence](artifacts/document-search-options-20261114/completion.json).

## 0.52.0-dev.1 — reviewed separate development candidate (2026-11-14)

- Edit supported source-bound ligatures such as fi and ffi in verified embedded
  CID TrueType fonts, including eligible paragraphs and reusable form content.
  Preserve original glyph identity and fonts when the source provides proof.
- Keep following text unchanged in the verified native and independent-reader
  cases, including explicit font substitution and saved re-editing. Retain exact
  no-ops, shared-object isolation and guarded refusal when safety cannot be proved.
- Support eligible embedded CID TrueType fonts without an intrinsic Unicode cmap
  when the PDF's Unicode, glyph, outline and width mappings supply complete proof.
- Show clearer source-font names and keep/substitute choices without silently
  replacing a subset font or broadening unsupported shaping and encoding rules.
- Complete the separate GUI/CLI package with OCR, licenses and retained
  automation workflows. Extracted acceptance, the reviewed 7,452-file checkpoint,
  50 final negative controls and relocation/archive-only verification passed.
  Selected 0.50, reviewed 0.51 and the physical clipboard/IME gate remain unchanged.
  [Package evidence](artifacts/portable-052-20261114/completion.json).

## 0.51.0-dev.1 — reviewed separate development candidate (2026-11-13)

- Add Find and Replace inside the current paragraph, with case/whole-word
  options, keyboard navigation and one-step Undo for Replace all.
- Preserve source formatting and native Preview/Apply validation. Fix skipped
  valid matches after rejected word/grapheme candidates, and keep first Escape
  from sibling controls from discarding an open Find session's paragraph draft.
- Stage multiline existing-text pastes through **Paste as paragraph**, retaining
  surrounding draft text, line breaks, caret and font choice. Validate substitute
  fonts against the pending paste and accept valid final-size styled transfers.
- Keep real system Ctrl+V/IME acceptance open. Compiled injected paste-event
  checks do not close that gate. Prepare a separate combined candidate while
  keeping selected local 0.50 and the existing native admission rules unchanged.

## 0.50.0-dev.1 — local integration candidate (2026-11-13)

- Add CLI/MCP page selection, reordering, duplication and rotation with editable
  private results and exclusive new PDF exports.
- Compose multiple PDFs through CLI or MCP, preserving supported forms, tags,
  navigation, encryption and native permissions. Repeated source identities
  share answers; independent documents keep independent field groups.
- Support per-source launch credentials and protected preview/Apply/re-edit
  after original IDs close. Keep secrets out of tool arguments and result data.
- Correct owned credential parsing/escape buffer zeroing and refuse observed
  source growth/truncation during capture. Preserve native unsupported-graph,
  mixed-form-language and incompatible-encryption refusals.
- Separate generated frontend assets from the large native engine library to
  improve warm desktop build iteration; no general application-speed claim.
- Begin a separately qualified normal portable build and extracted runtime
  acceptance. Accepted current native1596/11 library and120 optimized integration
  results are prior evidence with original profile meanings, not fresh050native
  tests. Selected0.49 stays unchanged until qualification; no public release or
  commercial-parity certification.

## 0.49.0-dev.1 — qualified local development package (2026-11-12)

- Restore full-value selection after keyboard focus expands precise numeric
  drafts. Tab, Shift+Tab and programmatic focus replace instead of appending
  digits; preserve native pointer caret placement and exact owner values.
- Pass 1,554 fresh frontend tests, normal optimized GUI/default CLI builds and all 28
  checks of the extracted package. Numeric keyboard/pointer/precision/bounds checks pass
  on the extracted app, with existing Unicode/CFF, forms, OCR and navigation audits.
- Pass 105 edits / 100 Undo / 100 Redo and independent checks of all 300 saved pages.
  The sample after 105 edits is 274,968,576 native / 984,072,192 tree bytes, below the
  unchanged 512 MiB / 1 GiB limits; no peak/leak/general speed claim.
- Correct the final review's nested-source evidence gap with five failing
  regressions followed by 42 passing helper tests. Retain original review inputs
  and exact correction provenance. The 8,260-file seal, 33 negative controls and
  relocation/archive-only checks pass. Select 0.49 locally with PowerShell 5/7 resolution;
  preserve 0.48 without opening the normal app. Native 2,784/32 remains qualified
  prior evidence, with original profiles. No public release/parity certification.

## 0.48.0-dev.1 — qualified local development package (2026-11-12)

- Reduce retained decoded page images from96MiB to32MiB. Preserve mounted leases,
  full rendered resolution, the two-request queue and100 Undo/Redo states.
- Remove modal backdrop blur, retaining dimming, geometry and keyboard/focus
  behavior. Normal production styling and focus checks passed; injected diagnostic
  measurements remain separate. Cold revisits can render again; no speed claim.
- Deliver the cancellation component from0.47. Pass fresh1,548frontend tests,
  normal optimized GUI/CLI builds and all27actual extracted acceptance stages.
- Pass the full300-page105-edit/100Undo/100Redo/save/reopen and independent page
  audit. The selected after105sample is270,020,608native/965,029,888tree bytes,
  below unchanged512MiB/1GiB targets at naturalDPR1.5; not peak/leak acceptance.
- Complete one combined review,8,193-member seal,29negative controls and relocated/
  archive-only verification. Select048locally with PS5/7ResolveOnly;046preserved.
  Native2,784/32-skips remains qualified prior reuse with original profiles. No
  public release or Adobe/Foxit parity approval; earlier OCR timeout unresolved.

## 0.47.0-dev.1 — preserved candidate, resource gate failed (2026-11-12)

- Add Cancel opening and Escape recovery, prompt password-verification
  cancellation, late source/font cleanup and native picker window ownership.
- Verify the development candidate with 1,546 frontend tests, four fresh optimized
  native password/open tests, seven real delayed-reply cancellation cases and five
  overlapping-request cases. Preserve dirty work, selection, pixels and Undo/Redo.
- Retain successful OCR save/reopen and independent saved-output checks. The
  earlier intermittent OCR reopen timeout remains unresolved. Native parsing is
  not forcibly terminated by cancellation.
- Extracted editing/output checks passed, but the sustained high-DPI workload
  exceeded the1GiB whole-process-tree target. Preserve the failed attempt and keep
  qualified046 selected. Full native2,784/32-skips remains qualified prior reuse.

## 0.46.0-dev.1 — qualified local development package (2026-11-12)

- Add verified original-font CFF source editing through existing text, group,
  paragraph and reusable-object transactions. Preserve source programs, encoding,
  fractional metrics, surrounding content and occurrence ownership.
- Validate complete reachable Type2 glyph programs within the existing work
  allowance; preserve valid zero-ink spaces and reject conflicting raw outline
  tables. Strengthen independent tag checks to ordered character/font/owner data.
- Complete the corrected source component with 2,784 native tests, 1,528 frontend
  tests, 80 independently checked runtime PDFs, 13 integrity controls and actual
  standalone relocation. Fresh extracted046 acceptance passed CFF, Unicode,
  navigation, core/OCR, 82 saved form states and the complete large-history workflow.
  The reviewed portable was sealed and selected locally; 0.45 remains preserved.

## 0.45.0-dev.1 — qualified local development package (2026-11-12)

- Limit the shared page-image cache to two adapter renders in progress, cancel queued work after its last viewer leaves, preserve shared/mounted images and existing idle cache limits, isolate adapter namespaces, and handle errors/retries safely.
- Pass 1,528 fresh frontend tests, normal optimized desktop/CLI builds and all 19 extracted acceptance stages. Cached navigation stays within two outstanding requests; eight exact native/screen image comparisons and three corruption controls pass.
- Pass 52 CLI calls, four MCP sessions, 28 independently audited Unicode saves, seven core editing/OCR saves, 82 saved form states and the full 300-page 105-edit/100-Undo/100-Redo workflow. Native 2,747 passes / 32 skips remain explicitly qualified reuse with their original profiles.
- Seal 6,950 indexed files. All 15 negative controls, relocated/archive-only verification and PowerShell 5/7 launcher resolution pass. Native Windows path-alias regression coverage includes an observed failing case and three corrected passing checks.
- Select 0.45 locally and preserve 0.44 without opening the normal app. Broader memory/display/producer and commercial-quality work stays open; this is a local development qualification.

## 0.44.0-dev.1 — qualified local development package (2026-11-11)

- Delivers verified Greek/Cyrillic and covered-symbol existing-text editing in the desktop, CLI and MCP package, retaining source font, width, layout and nominal standard-font encoding guards.
- Qualifies reuse of 2,747 native passes / 32 skips with original profiles; fresh 1,517 frontend tests, normal optimized desktop/CLI compilation and extracted runtime checks pass.
- Passes 52 CLI calls, four MCP sessions, 28 independently audited Unicode saves, core text/paragraph/OCR, 82 saved form states and the full 300-page 105-edit/100-Undo/100-Redo workflow.
- Seals 6,899 files; all 13 corrected negative controls, relocation/archive-only verification and PowerShell 5/7 launcher resolution pass. Preserves the initial duplicate-preview control-oracle failure and its correction; no product fix or engine changes were needed.
- Selects 0.44 locally without opening the normal app. Version 0.43 remains intact. No public release or commercial-parity claim; selected resource samples do not certify peaks/leaks or arbitrary documents.

## 0.43.0-dev.1 — qualified local development package (2026-11-11)

- Corrects List selection highlights for options with an empty exported value,
  including clear, refill, save and reopen. Uses the existing native selection
  policy while preserving supported frame artwork, text and scroll state.
- Qualifies reuse of the identical reviewed implementation's 2,731 native passes
  and 32 explicit skips, retaining the original correctness and optimized profiles.
  Fresh checks passed all 1,517 frontend tests, 142 CLI/desktop saved form states,
  five MCP preview/discard cases and the full extracted editing/recovery matrix.
- Retains the original history and resource limits, including the complete
  300-page 105-edit/100-Undo/100-Redo workflow. The reviewed evidence archive passed
  relocation and nine corruption or omission controls. PowerShell 5/7 resolution
  selects 0.43 locally; 0.41 and the unqualified 0.42 candidate remain preserved.

## 0.42.0-dev.1 — unqualified local candidate, retained (2026-11-11)

- Integrates supported painted and scrolled single/multi-select List filling,
  clearing and refilling while retaining verified frame artwork and scroll state.
- Rejects ambiguous paths, paint over answer text and row backgrounds without
  measured ownership. A lone visible row can remain ineligible.
- Qualifies the corrected component's 2,729 native passes and 32 explicit skips
  through exact version-only input equality, with the original test profiles.
  Fresh frontend, combined release build and extracted acceptance are required.
- Keeps the reviewed 0.41 package as the local launcher target until qualification.
- Qualification was blocked by missing selection paint for an option with an
  empty export value. The correction is being integrated separately in 0.43.

## 0.41.0-dev.1 — qualified local development package (2026-11-11)

- Integrates reviewed bordered-dropdown and plain single/multi-select List filling support.
- Shares unchanged retained-source blocks while preserving independent PDF versions and all 100 Undo/Redo states. Fresh extracted acceptance passes 105 edits, all 100 Undo/Redo states, all 300 saved pages and the original selected memory limits.
- Builds desktop and CLI/MCP automation together. The reviewed, sealed 0.41 package is now the local launcher target. Earlier 0.39 and failed 0.40 remain preserved.

## 0.40.0-dev.1 (local development candidate in qualification)

- Fill more bordered dropdowns, including editable choices and initially empty
  fields, while preserving their frame and surrounding artwork.
- Fill, clear and refill supported plain single- and multi-select lists, with
  save/reopen and Undo/Redo. Custom row shading and ambiguous artwork remain
  guarded where their ownership cannot be established safely.
- Integrate the separately validated form improvements into the combined
  desktop/CLI/MCP package. Native correctness reuses the actual source-bound
  2,692-pass/32-ignore evidence with its original profiles and complete library
  provenance; fresh frontend, build and extracted-runtime qualification are required.
- Preserve accepted 0.39 and its launcher until the new package qualifies.

## 0.39.0-dev.1 (qualified local development package)

- Combine the reviewed 64 MiB decoded-source cache with the OCR review fix.
- Keep OCR fields disabled while the initial review preview is preparing, so a
  typed correction cannot be silently ignored. Cancel remains available.
- Reuse source-bound native correctness evidence with its original source and
  profiles; require fresh frontend, package and extracted-runtime qualification.
- Qualify the optimized desktop/CLI/MCP package with fresh frontend, extracted
  editing/OCR/recovery, saved-file, preview/cancel and full-history checks.
  The local launcher selects 0.39; commercial parity remains an open goal.

## 0.38.0-dev.1 (unqualified local development candidate)

- Reduce the decoded source cache target from 128 MiB to 64 MiB while retaining
  exact source bytes, encrypted backing and all 100 Undo/Redo states.
- The reviewed implementation passed fresh native tests and the original
  300-page editing, history, saved-page fidelity and sampled memory gates.
  Individual history latency, peaks and broad leak freedom remain unclaimed.
- Preserve this separate candidate as unqualified: its multi-page OCR review
  could ignore a correction while the initial preview was still preparing.
  Version 0.39 fixes that readiness issue and completes combined qualification.

## 0.37.0-dev.1 (local development candidate)

- Reuse bounded immutable PDF parses within existing-text inspection and edit
  requests. Mutable edits retain independent documents; parser policies,
  validation, original source bytes and the full Undo/Redo history are preserved.
- Integrate the reviewed native optimization into the combined desktop/CLI/MCP
  package. Selected native workload improvements have source-bound evidence;
  general desktop latency, peak memory and commercial parity remain unclaimed.
- Preserve this candidate as unqualified: its large-history whole-process memory
  sample exceeded the original 1 GiB target despite passing saved-page fidelity.

## 0.36.0-dev.1 (local development candidate)

- Keep typed replacements and chosen fonts when switching from Edit text to
  Edit paragraph. Transfer only the selected source piece, retain surrounding
  styles, and make the handoff one local paragraph Undo/Redo action.
- Keep the original text dialog and input when paragraph preparation cannot
  retain the draft. Uniform and mixed native paragraphs use the styled editor.

## 0.35.0-dev.1 (local development candidate)

- Keep single-run and grouped existing-text edits in Edit mode after Apply.
- Expose compact current reading text for inactive selection tools; restore
  measured glyph geometry when Select or Highlight is active.
- Place tool instructions above the PDF viewport so they cannot cover editable
  text, with wrapping instructions and content-sized placement actions.
- Preserve all 100 Undo/Redo states. The quality ledger records source-bound
  small and 300-page desktop checks; package verification remains a separate gate.

## 0.34.0-dev.1 (local development candidate)

- Store retained PDF versions in independent compressed blocks with bounded
  encoded/raw caches and encrypted anonymous-file spill, preserving all 100 Undo
  actions and exact source bytes.
- Keep source identity independent of byte-cache residency so cold reopening,
  annotation ownership, text/form/image edits and current-state recovery remain
  source-bound.
- Keep temporary backing I/O errors retryable instead of caching absent OCR
  ordering proof. The quality ledger records the reproduced correction and
  complete native/desktop acceptance.
- Integrate the implementation into the combined desktop/CLI/MCP portable.
  Resource observations are scoped to matched cases; WebView memory, broader
  latency and whole-process peak limits remain separate work.

## 0.33.0-dev.1 (local development candidate)

- Retain at most four idle native PDF readers, reopening older versions from
  immutable source bytes while preserving the 100-action Undo/Redo window.
- Replay imported annotation removals before exposing reopened readers; preserve
  document policies, font/image ownership and missing-original recovery.
- Reuse bounded source admission and request-local parsing during existing-text
  discovery. The quality ledger records scoped fidelity and workload evidence.
- Prepare a combined desktop/CLI/MCP package. Four readers is not a byte or peak
  memory limit; retained PDF buffers and WebView memory remain separate work.

## 0.32.0-dev.1 (local development candidate)

- Keep the nearest 100 document actions per tab and release abandoned Redo PDF
  versions once retained, in-flight and recovery owners finish. This limits action
  count; it is not a total-memory bound.
- Preserve pending paragraph input through unrelated renders and show compact
  idle numeric fields while retaining precise editing values.
- Keep supported original-page text/image exports and previews from unnecessarily
  rebuilding forms. Editable Save and unsupported semantics retain their guards.
- Prepare an optimized desktop/CLI/MCP package with fresh extracted-binary
  acceptance. The quality checklist records completed gates and open limitations;
  candidate preparation alone is not package acceptance or commercial parity.

## 0.31.0-dev.1 (local development build)

- Remove admitted text, graphics and image areas together with paired previews,
  source-derived removal/influence shading and review of every affected page.
- Preserve retained image samples and JPEG coefficients; disclose whole-graphic
  and image-block expansion. Unsupported semantics or outside-pixel changes
  refuse safely. This is not arbitrary-PDF sanitization certification.
- Keep one-step Undo/Redo, native Save/reopen and recovery with exact edited-source
  checkpoints. The combined native API requires the session-owned working copy.
- Integrate the desktop and CLI/MCP in a new offline portable package; preserve
  earlier packages. Consult the quality checklist for acceptance and limits.

## 0.30.0-dev.1 (local development build)

- Keep dialog/search shortcuts from interrupting active text composition; ordinary
  shortcuts retain their behavior. Installed-IME coverage remains limited.
- Edit supported browser-produced tagged table cells while retaining existing
  cell spans and header relationships. Unknown or stale semantic attributes stay
  guarded; this is not table remediation or accessibility certification.
- Prepare the combined desktop/CLI/MCP portable checkpoint with original-producer
  saved-edit checks. Earlier packages remain intact; consult the quality checklist
  for completed acceptance and remaining limitations.

## 0.29.0-dev.1 (local development build)

- Preserve supported compound text-field borders/backgrounds while filling, clearing
  and refilling answers. Ambiguous custom appearances remain guarded.
- Preserve ordinary/custom Info and XMP through supported composition while
  removing recognized conformance claims and keeping object aliases isolated.
- Inspect source metadata presence; edit or explicitly remove document properties
  with draft history, Save and recovery. Preserve untouched translations and custom
  fields on ordinary edits.
- Combine the accepted changes in a new optimized desktop/CLI/MCP package. Prior
  packages remain intact. General compatibility and commercial parity remain open.

## 0.28.0-dev.1 (local development build)

- Bound the Windows browser image cache while retaining the existing PDF page
  renderer and native editing behavior.
- Verify repeated preview/Cancel sessions and image-heavy, multi-document
  navigation with explicit fidelity and resource checks.
- Preserve earlier packages and original PDFs. Performance evidence remains
  workload-specific; printing, accessibility and commercial parity remain open.

## 0.27.0-dev.1 (local development build)

- Preserve supported tagged-document structure, existing form answers and
  navigation through page composition and eligible text/paragraph editing.
- Keep added text, images, ink, highlights and comments associated with the
  correct page copy through save, reopen and recovery; preserve supported
  flattened-highlight paint order relative to native annotations.
- Package the accepted editor and CLI/MCP runtime with the pinned renderer and
  offline OCR assets. Preserve previous portable builds and original PDFs.
- Structured composition retains ordinary Info but omits source XMP metadata.
  General producer compatibility, sustained-memory quality, printing,
  accessibility and commercial parity remain unverified.

## 0.25.0-dev.1 (local development build)

- Fit eligible paragraphs while preserving their original first-line position;
  retain supported clipping, hollow callout borders and surrounding content.
- Reuse successful existing-text discovery across repeated editing. Bound retained
  discovery, retry refusals/errors, and keep native edit validation unchanged.
- Combine these source-verified changes into a fresh optimized desktop/CLI/MCP
  development package with the pinned renderer and offline OCR assets.
- Preserve prior packages and original PDFs. Compatibility remains conditional;
  general performance, physical printing, low-memory hardware and Adobe/Foxit
  parity are not established by this development checkpoint.

## 0.24.0-dev.1 (local development build)

- Edit eligible accented Latin text using verified standard-font mappings,
  including grouped text, and retain source-bound embedded font repertoires.
- Accept usable embedded CMap mappings without granting authority to excluded
  characters; preserve strict complete-font checks for form editing.
- Keep saved text and paragraphs editable when equivalent historical and current
  Folio font resources coexist. New embedded fonts use valid bounded mappings.
- Combine these source-verified changes in the optimized desktop and CLI/MCP
  package. Preserve prior packages, pinned renderer and offline OCR resources.
- Compatibility remains conditional. An inherited native regeneration path can
  remove an unused ReportLab Helvetica resource; general graph equivalence,
  arbitrary-script editing and Adobe/Foxit parity are not claimed.

## 0.23.0-dev.1 (local development build)

- Consolidate reviewed desktop and CLI/MCP improvements since0.22 in one combined
  portable package, retaining the pinned renderer and offline OCR assets.
- Inspect and edit eligible nested text and paragraphs through CLI/MCP; bind
  selections and saved previews to their exact immutable source.
- Choose explicit fonts for page text and paragraphs through the desktop or
  bounded automation catalogs. Preserve supported Word clipping and tagged
  context; embed chosen fonts for subsequent saved edits.
- Grow or shrink supported saved text while retaining its original font, spacing
  and following text positions. Repeated edits retain bounded cursor corrections.
- Keep exact original bytes for validated unchanged automation saves, including
  protected PDFs; preserve eligible inherited form appearance resources.
- Refresh package instructions and editing limits. This is a development build;
  general PDF compatibility, MCP password entry, secure redaction, physical
  printing and commercial parity are not claimed.

## 0.22.0-dev.1 (local development checkpoint)

- Combine the desktop editor and CLI/MCP automation in one portable package with a
  shared renderer, separate executable hashes and an included automation guide.
- Verify extracted packages from any working directory; detect missing or changed
  executables, source-manifest mismatch, duplicate ZIP entries and altered assets.
- Consolidate the existing text, paragraph and form automation work. No public
  release, new compatibility guarantee or commercial-parity claim.

## Earlier development notes

Previous local checkpoint: **0.21.0-dev.1**, adding form preview selection/navigation and
paragraph typography controls to existing editing, image, recovery and OCR workflows.
This is not a published release; earlier portable checkpoints are preserved.
The checkout launcher follows the version in `package.json` and
reports a missing build or PDF engine. Packaging preserves existing output and
assembles a complete app, resources, licenses and archive before enabling launch.

- Current development source: edit paragraphs with mixed fonts, sizes and colors.
  Select text to change its formatting, or set a caret format for new text. Keep
  draft undo/redo, explicit font substitution and native preview ownership through
  cancellation and failed edits. Restore verified saved paragraphs after reopening.
  Windows save/re-edit checks cover all four rotations and preserved native notes.
  Highlight/graphics overlap and unavailable subset glyphs remain guarded limits;
  exact embedded-font appearance is shown in the PDF preview.

- Measure initial styled paragraph areas with the same fonts as reflow, avoiding
  unnecessary overflow for unchanged text when safe space is available. Keep
  saved areas and neighbor/graphics checks intact. Reset position also restores
  cleared coordinate fields when their underlying position was already original.

- Checkpoint 0.21.0-dev.1: select visible form fields directly in the Fill forms
  preview; zoom up to3× and locate the selected field without losing drafts.
  Edit uniform paragraphs with explicit font size, Left/Center/Right alignment
  and line spacing. Infer regular source formatting, preserve fonts/colors and
  surrounding content, and invalidate obsolete previews after formatting changes.
  Fix trailing-space alignment and minimum-spacing reselection after save/reopen.
  Round inferred spacing for display while retaining its exact untouched value.

- Checkpoint 0.20.0-dev.1: suggest uniform paragraphs around the clicked text,
  including split words and wrapped or centered rows. Fall back to manual pieces
  for uncertain formatting. Show the text editor immediately; canceled, rejected
  or unchanged selection adjustments preserve the typed draft, area and preview.
  Preview and Apply stay unavailable while choosing pieces.

- Checkpoint 0.19.0-dev.2: preserve untouched native note rectangles, popup
  ownership and original icon appearances through paragraph, single-run and
  grouped text edits, including previously rendered and rotated pages.

- Checkpoint 0.19.0-dev.2: render rotated pages and thumbnails with
  native PDF rotation semantics so “do not rotate” note icons match saved output.
  Align hit targets with the active renderer and hide obsolete rotation previews.
  Repair dangling copied popup backlinks using their validated owning note;
  moving notes on rotated multipage PDFs no longer blanks the page preview.

- Checkpoint 0.19.0-dev.2: select saved notes on the page, drag a
  position outline, or adjust with arrow keys and apply with Enter. Double-click
  opens the existing editor. Cancel drafts without history, preserve keyboard
  focus without overriding later navigation, and keep hidden notes out of page
  hit testing. Account for intrinsic rotation and NoRotate icon appearances.
  Native movement retains the exact unchanged Contents representation; export
  restores original note rectangles and appearance ownership after PDFium has
  rendered default icons. The existing 0.18 package is preserved separately.

- Checkpoint 0.18.0-dev.1: preserve all saved PDF sticky notes natively, including standard
  notes previously converted into overlays. Keep original author, subject, dates,
  icon appearances, popup links and bounds. Edit text, move with displayed-page
  coordinates, recolor plain icons and delete notes with their popups; each operation
  is undoable. Preserve custom-appearance colors and protect read-only/reply cases.
  Per-source recovery ownership keeps older edited/deleted comments from returning,
  including drafts mixing old recovery sources with newly opened PDFs.

- Checkpoint 0.18.0-dev.1: keep primary toolbar actions visible with
  separate document and editing rows. Add per-tab reading Back/Forward with page
  position and zoom, including Alt+Left/Right. Preserve reading positions through
  page reorder/rotation and skip deleted targets. Keep toolbar zoom centered and
  avoid replaying Find results after modal/tab returns.

- Checkpoint0.17.0-dev.1: insert PNG/JPEG images on existing PDF pages, including
  alpha transparency, EXIF orientation and supported color profiles. Move, resize,
  rotate and adjust dimensions with pointer or keyboard controls; keep proportions
  locked or edit them freely. Cancel pending work without an undo entry. Preserve
  editable images through save/reopen and encrypted recovery without original files.
  Use the same native image appearance for preview, printing and flattened export.
  Bound prepared-image caching and coalesce preview requests during gestures.

- Checkpoint0.16.0-dev.1: make the 64-piece paragraph selection limit accessible on
  the page preview, retain keyboard deselection, and explain image dimension limits.
  Move uniform paragraphs with Left/Top fields or drag their area in Original view;
  preview changes before applying, and reset position without losing edited text.
  Continue paragraph editing after reopening a PDF with saved page rotation, retaining
  text direction, font and crop coordinates through reflow and movement.
  These changes are included in0.16.0-dev.1 and newer than the preserved0.15 checkpoint.

- Recognize scanned PDFs locally in English, French and Spanish. Review word boxes,
  correct or remove uncertain text, and apply a searchable layer without changing
  scanned lettering. Retain native text on mixed pages and avoid duplicate text on
  already-selectable pages. Choose the current page, a range or all pages; shared
  source-page copies update together in one undo step.
- Reopen verified Folio OCR for correction without another recognition pass. Preserve
  original character direction after page rotation, native comments/forms/bookmarks,
  source immutability, protected export and recovery. Reject ambiguous ownership,
  unsupported signed/XFA/certified files and changes that fail pixel/text verification.
- Bundle pinned local OCR assets and enforce bounded input, output and cancellation
  handling. Printed Latin text is the initial scope; handwriting, automatic orientation
  and general recognition/reader parity are not claimed.

- Open Standard password-protected PDFs with masked retry/cancel and owner unlock.
  Enforce independent permissions in the native engine and controls; retain Find and
  review on restricted documents. Preserve original encryption credentials/permissions
  through edits, source replacements, extraction and saved copies. Reject incompatible
  protected combinations before appending; cap restricted printing at 150 dpi.
- Keep PDF composition and print preparation in memory until final encrypted output.
  Protect recovery payloads and authenticated PDF contexts with Windows account
  encryption; bind contexts to source bytes and migrate readable legacy checkpoints.

- Fill existing AcroForm text, checkbox, radio, combo and list fields with native
  appearance regeneration, PDF preview, draft reset, undo/redo and recovery.
  Keep shared fields linked across pages and retain imported comments/overlays.
  Distinguish editable-combo option indices from custom text, preserve action
  definitions without executing them, and reject readonly/unsupported/XFA edits.

- Preserve AcroForm definitions through PDF page copying: field values, hierarchy,
  shared and duplicated widgets, appearance/default resources, radio export values,
  calculation order and document script dependencies. Preserve independent fields
  through source-text edits. Bound widget expansion before copying; reject ambiguous
  name/action conflicts and unsupported signed/XFA rewriting before publication.
  Supported form-filling controls are included in this development checkpoint.

- Read and edit nested PDF bookmarks with page navigation, titles/destinations,
  sibling branch movement, deletion and undo/redo. Preserve styles, named local
  destinations and opaque external actions when saving; remap targets through page
  reordering, extraction, appending and recovery. Add a direct page-number jump.

- Create PDFs from ordered PNG/JPEG images, or insert image pages into a document.
  Fit to Letter/A4/Legal with margins and automatic orientation, apply all EXIF
  rotations/flips, composite transparency onto white, and preserve undo/recovery.
  Bound compressed input, per-image pixels and total pixels before full decoding.

- Edit uniform paragraphs on pages with Folio annotations. Compose original/edited previews through the PDF export pipeline, preserving custom-font areas and annotation appearance; retain overlays and workspace rotation through Apply, undo/redo and save/reopen.

- Create blank PDFs and insert Letter, A4 or Legal pages in portrait/landscape. Keep generated sources in memory, preserve them through undo/redo and recovery, and mark new documents unsaved.

- Extract current pages or ranges to a separate editable PDF, preserving current order, rotation and annotations without changing workspace history or saved status. Retain range drafts on save cancellation or errors.

- Add direct paragraph-piece selection on the original page, area outlines, zoom and Original/Edited comparison. Keep Preview and Apply reachable in the dialog footer.

- Add uniform paragraph editing: select source pieces, edit and wrap within an adjustable area, preview the actual PDF, then Apply as one undo step. Retain the original font, size and color; reject overflow and mixed formatting while preserving the draft and source. Verify neighboring characters and pixels, and keep the result editable in later operations.

- Report text overlap before extraction differences caused by colliding glyphs. Explain that existing-text edits do not reflow paragraphs, while retaining exact-text and unchanged-source checks.

- Edit verified WinAnsi embedded TrueType text even when a print-to-PDF driver omits `ToUnicode`. Preserve bounded printer graphics settings through the stream-editing route. Retain glyph/width checks and reject unsupported mappings or font substitution on printer-state pages.

- Add desktop text-area creation with font selection, corner and keyboard resizing, dimensions, alignment, inset and line spacing. Rewrap without changing source text or font size; cancel unfinished gestures without document changes and commit each completed resize as one undo step.

- Preserve native text areas through editable PDF save/reopen and crash recovery, including original text, area settings and exact fonts. Add version 4 area records, bounded multiline appearances, restored-area previews and editing safeguards.

- Adopt the approved text-area copying contract: exact logical text within Folio and bounded whitespace differences in external readers. Add a reader-compatible verifier policy, preserve strict raw-copy diagnostics, and reject lost content or joined words. Seven saved native-area exports pass the new reader check; broader text-area release acceptance remains open.

- Correct multiline selection geometry in an experimental export candidate using real row baselines; add original/resaved reader comparisons. Exact multiline copying remains an unresolved release gate.
- Measure native text-area copying with fresh PDFium range text and MuPDF selection text before/after save, retaining page extraction separately. Preserve exact whitespace requirements and reject missing selection evidence.
- Add tagged-PDF and native selection-copy diagnostics plus an exact external-viewer clipboard checker. Retain the 100-case evidence, including cross-reader selection geometry failures; text areas remain unreleased.
- Require exact external-reader text in the text-area verifier by default; diagnostic results cannot satisfy the release gate. Retain 80 experimental separator-encoding cases with their copying failures.

- Add a native Latin text-area layout API with measured wrapping, alignment, exact logical source ranges and explicit overflow.
- Add native-vector/PDFium preview comparisons and saved-reader fixtures. Preserve raw soft-wrap newline and repeated-space copy diagnostics alongside the approved reader-compatible copying policy for #16.

## 0.13.0

- Edit one selected text occurrence inside a supported nested form without changing shared placements on the same or other pages.
- Preserve occurrence identity, immutable undo/redo, search, save/reopen and recovery through the existing text dialog. Add a two-page shared-occurrence practice PDF.
- Verify resource isolation, glyph placement and page appearance before publishing an edit. Bound expanded form traversal and direct resource copies; prune unreachable private resources after repeated edits.
- This initial subset supports standard Latin Type1 fonts, printable ASCII and verified positive scale/translation in text-only forms. Embedded fonts, complex form state, grouping and substitution remain unsupported for form occurrences.

## 0.12.0

- Add **Edit together…** for explicitly selected compatible adjacent text pieces. Check the selection, then replace the combined text in one undo step.
- Verify actual font identity, encoded text, character positions and whole-page appearance before grouping. Refuse generated or omitted spaces, uncertain ordering, marked/tagged content and unsupported text state.
- Preserve immutable sources, neighboring content, save/reopen and recovery through the existing replacement pipeline. Add a split-word practice PDF and native, UI and independent-reader coverage.
- Issue #15 now includes bounded adjacent groups; isolated nested-form occurrences remain open.

## 0.11.0

- Edit verified single text runs with rotation, scale, shear, horizontal scaling and text rise while preserving their affine placement.
- Preserve explicit character/word spacing and bounded TJ adjustments for uniquely mapped same-font edits, including spacing activated only by a new replacement. Existing font substitution remains restricted on explicitly spaced pages.
- Retain original font resources, source isolation, no-op glyph/raster validation, crop/collision checks and immutable undo/recovery sources. Ambiguous mappings and edits that move relative neighboring runs are refused.
- Add native reference-PDF comparisons, independent MuPDF/pypdf verification, embedded multibyte-font coverage, and tests for dormant spacing, shorthand operators and split streams. Issue #15 remains open for selected adjacent groups and isolated nested forms.

## 0.10.1

- Shaped text boxes can exceed 255 distinct character definitions using one bounded semantic CID font; existing smaller boxes keep their original representation.
- Plain Backspace/Delete in shaped Content removes complete graphemes, including combining marks and supplementary Unicode, while preserving native undo/redo and IME behavior.
- Native, independent-reader and browser checks cover wide text, ligature interiors, character geometry and editable/flattened save/reopen. Mixed direction and RTL word separator restrictions remain.

## 0.10.0

- Add opt-in **Shaped text** for single-line custom-font text boxes, with native outline previews, direction and ligature controls, and font validation at the authored size.
- Preserve shaped controls and exact embedded fonts through editable save/reopen and recovery. Flattened exports share native glyph placement, color and semantic text; search uses logical cluster bounds.
- Commit IME composition as one edit, retain unsupported drafts for recovery, discard stale preview work, and protect fonts through canceled requests. Share duplicate preparations, bound preview memory, and offer retry after failures.
- Preserve reader/search order on eligible rotated simple-text pages while retaining source display geometry.
- Bound malformed font character-map and shaping work; retain explicit unsupported-script and 255-definition guards. Mixed-direction text, RTL separators/joiners, whitespace-only lines and general paragraph reflow remain unsupported.

## 0.9.1

- Make coincident PDF character boxes selectable together, so ligatures and combining sequences no longer hide behind overlapping character spans.
- Preserve exact copied text, including partial ligatures and supplementary Unicode, and use the full shared source rectangle for highlights.
- Keep cross-page copying within the originating document and retain cached text measurements when switching tabs.
- Combine native UTF-16 surrogate pairs into one selectable Unicode character with the complete source bounds.

## 0.9.0

- Redesign More fonts with a searchable font list, exact-font preview and explicit Apply font action; match the print dialog in light/dark themes and smaller windows.
- Edit verified embedded TrueType fonts, including supported simple subsets and Type0 CID fonts, while preserving source placement and surrounding content.
- Preview and explicitly choose a substitute when the original subset lacks a character. Embed the substitute in the changed PDF source for export, reopening and recovery.
- Protect font previews during canceled/late loads, dialog switching and subsequent PDF imports.
- Record the complex-text shaping and reader investigation, with separate tracked stages for shaped text, positioned runs/forms and bounded wrapping. Complex-script editing remains future work.

## 0.8.0

- Choose installed fonts or import local static TrueType-outline TTF/OTF files for added text boxes through More fonts… in Properties.
- Use the exact same font bytes in previews and embedded PDF appearances; retain custom fonts through undo/redo, multiple tabs, editable save/reopen, flattened export and recovery without the original font file.
- Check embedding permissions and character coverage. Explain unsupported fonts or characters without silently substituting glyphs; complex shaping remains separate work.
- Bound font resources, share repeated font programs, release unused resources, and validate imported PDF font resources before restoring editable controls.
- Preserve overlapping text/ink order in custom-font flattened copies and clean up discarded recovery font resources.

## 0.7.1

- Allow longer existing-text replacements to grow into available page space, preserving font size and baseline. Reject page overflow and new or expanded overlap with neighboring source text and graphics.
- Add a text-box Font picker with Helvetica, Times and Courier in regular, bold, italic and bold italic styles. Preserve font choice in undo/redo, recovery, editable export/reopen and flattened copies.
- Measure added-text selection/search geometry with the selected preview font. Preserve compatibility with older Helvetica annotations.
- Document the next steps for installed, embedded/subset and complex-font support.

## 0.7.0

- Edit supported existing PDF text runs through the new Edit text tool.
- Preserve the original standard Latin font, color and placement; report unsupported fonts, layouts and replacements that do not fit.
- Commit actual changed PDF content as an undoable page version, keeping duplicates and annotations independent.
- Search, copy, printing, save/reopen and recovery use the replacement text.
- Validate no-op geometry and rendering before changes, reject unsafe page features, and protect original files.
- Add font/rotation, content-preservation, source-lifecycle and browser editing regressions.

## 0.6.1

- Reuse measured text geometry when revisiting cached PDF pages, reducing dense-page tab layout work.
- Release off-screen thumbnail images so scrolling long documents respects the existing raster cache limits.
- Cover warm text selection, copy and highlighting across page rotations, duplicate-page metric reuse, and fast thumbnail visibility transitions.
- Add repeatable packaged tab and WebView process-memory profiling, including explicitly labeled CPU-throttled simulations.

## 0.6.0

- Added text, drawings and signatures remain editable after save and reopen, without original files or sidecars.
- Portable standard FreeText/Ink annotation appearances with versioned, validated Folio metadata.
- Explicit Flatten text and ink export, with editable Save a copy/Ctrl+S as the default.
- Restored text orientation, selection, search and dragging across page rotations.
- Recovery migrates earlier annotation import versions without resurrecting deleted additions.
- Redistributable synthetic PDF corpus, large-document generators and native/desktop performance reports.
- Expanded crop, rotation, organization, repeated save/reopen and bounded-cache regression coverage.

## 0.5.0

- Named local signature library with previews, reuse, rename and deletion.
- Proportional width controls for placed signatures and other ink.
- Embedded text highlights across lines, rotation and zoom.
- Anchored comments with immediate editing and a document-wide review list.
- Standard PDF Highlight/Text annotation export and editable reopen, including notes.
- Annotation undo/redo, per-tab isolation and recovery compatibility.

## 0.4.0

- Local crash recovery restores editable tabs, source snapshots, page organization, zoom and scroll.
- Atomic checkpoints, previous-generation fallback, safe discard and instance locking protect recovery data.
- Ctrl+F searches embedded and added text, with per-tab queries and rotated-page result highlights.
- Ctrl+P prints current edits through Windows, with page ranges, fit/actual sizing and printer properties.
- Immutable source snapshots survive moved originals and retain original-path export protection.
- Additional lifecycle, geometry, native printing and crash/restart regression coverage.
## 0.3.1

- Faster PDF tab switching: measure the text layer in one batch instead of forcing layout for every character.
- Reuse recently rendered pages when revisiting tabs or scrolling back.
- Limit retained page images by estimated decoded memory (96 MiB) and entry count, while protecting currently displayed pages.
- Regression checks cover cache reuse, eviction, late native renders and dense-page tab performance.

## 0.3.0

- Open PDFs in separate top tabs, retaining each document's edits, undo/redo
  history, selected page, zoom and scroll position.
- Open creates a new tab; Add PDF continues to append pages to the active document.
- Ctrl+Tab/Ctrl+Shift+Tab switch tabs; Ctrl+W closes the active tab.
- Closing an unsaved tab asks for confirmation; closing Folio checks all dirty
  tabs, including inactive documents.
- Creating text immediately focuses Content and selects the placeholder for typing.
- Pending signatures follow the pointer at their actual size, clamp to page edges,
  and offer a placement hint and Escape cancellation.
- Select and copy embedded PDF text with native browser selection, preserving
  spaces and line breaks through page rotation and zoom. No OCR is included.
- Load text geometry for mounted pages, bound its cache, and release closed sources.

## 0.2.0

- Centered app confirmation dialogs replace browser prompts for opening and closing.
- Freehand drawing with remembered pen color and width, one undo step per stroke.
- Ctrl+scroll zoom anchored to the pointer.
- Continuous page scrolling with lazy rendering and synchronized page selection.
- Settings for Light/Dark/System themes, page view and drawing defaults.
- Working thumbnail drag-and-drop on Windows, insertion markers and undo.
- Removed the PDF engine status badge.
- Fixed undo for a drag interrupted by a dialog and restored keyboard focus after dialogs.
- Versioned portable folders let the update coexist with the first build.

## 0.1.0

Initial prototype: native PDF viewing, added text, signatures, page organization,
merging, undo/redo, and vector-preserving PDF export.
