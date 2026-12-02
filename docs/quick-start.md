# Start using Folio

Extract the complete Windows ZIP and open **Folio.exe**. Keep its adjacent
**resources** folder. Microsoft Edge WebView2 Runtime is required. Folio edits
locally; it does not require an account or subscription.

1. **Open a PDF.** Choose **Open a PDF** to select one file or **Open PDFs…** to open
   up to 16 files in separate tabs. If Folio asks for a password during a batch,
   choose **Skip PDF** to continue or **Cancel opening** to stop the remaining
   files. Tabs that already opened stay open. Use the page thumbnails,
   Go to page (Ctrl+G), Find, or Bookmarks to move around. In the bookmark tree, type a
   title prefix to select a visible bookmark, then press Enter to go to it.
   For a PDF with embedded labels, enable **Go by page label** and enter a label
   such as **iv**. When a label repeats, choose one of its matching pages.
   The status bar, page thumbnails, and organizer show embedded labels beside
   the physical page numbers.
2. **Edit existing text.** Choose Edit text and select an eligible text item.
   Change the replacement, choose Preview on page, and inspect the result before
   Apply. If the original font cannot represent a new character, choose an
   explicit substitute through the font control. Use **Retry finding text** if
   Folio reports a scan failure on the page.
3. **Edit a paragraph.** Use Edit paragraph for changes that need line wrapping,
   a larger area, alignment or multiple text styles. Review the preview and fit
   before applying. Native preservation checks may refuse an unsupported edit;
   your draft remains available for adjustment. If Folio cannot suggest a paragraph
   or list its pieces, retry from the selection controls.
4. **Make other changes.** Use Fill forms for answers, Edit images for existing
   images, or Organize pages for page arrangement. Recognize text adds searchable
   text to scans; the scanned picture itself may still need image editing.
5. **Save a copy.** The source file is kept. Choose **Save a copy** or press Ctrl+S, then select a
   destination and reopen the saved PDF to check it. With multiple PDFs open,
   choose **Save options** → **Save edited copies…** to save each edited PDF
   and keep the tabs open. Folio asks where to save each copy. If you cancel,
   run the command again to save the remaining edits. Undo and Redo operate on
   edits, while reading Back and Forward track navigation separately.

In Continuous view, drag across pages to select text, then release the mouse
before pressing Ctrl+C. Folio includes text from pages skipped during a scroll
jump. A drag with the Highlight tool makes one edit you can undo together.

From the portable folder, run `.\Folio.exe "First.pdf" "Second.pdf"` in PowerShell or
pass a PDF to Folio through Windows **Open with**. Up to 16 paths open in
separate tabs after workspace recovery. Folio keeps earlier tabs open if you
skip a protected PDF or cancel the remaining files.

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
