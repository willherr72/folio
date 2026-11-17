# Start using Folio

Extract the complete Windows ZIP and open **Folio.exe**. Keep its adjacent
**resources** folder. Microsoft Edge WebView2 Runtime is required. Folio edits
locally; it does not require an account or subscription.

1. **Open a PDF.** Choose Open, then select your file. Use the page thumbnails,
   Go to page, Find, or Bookmarks to move around. In the bookmark tree, type a
   title prefix to select a visible bookmark, then press Enter to go to it.
2. **Edit existing text.** Choose Edit text and select an eligible text item.
   Change the replacement, choose Preview on page, and inspect the result before
   Apply. If the original font cannot represent a new character, choose an
   explicit substitute through the font control.
3. **Edit a paragraph.** Use Edit paragraph for changes that need line wrapping,
   a larger area, alignment or multiple text styles. Review the preview and fit
   before applying. Native preservation checks may refuse an unsupported edit;
   your draft remains available for adjustment.
4. **Make other changes.** Use Fill forms for answers, Edit images for existing
   images, or Organize pages for page arrangement. Recognize text adds searchable
   text to scans; the scanned picture itself may still need image editing.
5. **Save a copy.** The source file is kept. Choose Save a copy, select a
   destination and reopen the saved PDF to check it. Undo and Redo operate on
   edits; reading Back and Forward track navigation separately.

For more detail, see [text editing](existing-text-editing.md),
[bookmark navigation](bookmark-navigation.md), [Find](document-find.md),
[Find and Replace](document-find-replace.md) and [offline OCR](local-ocr.md).
These guides are included in the archive.

The adjacent **folio-cli.exe** and [automation guide](automation.md) provide
local CLI and MCP workflows. Automation works on saved PDFs; save a copy before
using it with changes from a desktop tab.

This is a development portable. The [0.59 status guide](portable-059-status.md)
explains its scope. Historical developer verification receipts referenced by
other repository documents live in the developer checkout and are not included
in the ZIP. They are not needed for the everyday workflows above.
