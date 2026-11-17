# Preserve raised and lowered text during paragraph reflow

Folio should edit a heading containing an ordinal suffix without flattening the
suffix, changing adjacent page content, or making the saved text harder to edit.
The same requirement applies to ordinary superscripts and subscripts supported by
the existing text and font checks.

In the quiz, two insertions require a full font and more horizontal space. Using
an installed Calibri Bold face resolves the missing character, then the single
run correctly refuses overlap. The paragraph suggestion isolates one fragment.
Combining the heading fragments with the desktop engine fails the consecutive
lines check. The selected runs include normal 12-point text on both sides of a
raised 7.98-point suffix. The authored baseline-change cases in
`src-tauri/tests/paragraph_suggestion.rs` provide public controls without using
the quiz or its text.

The paragraph inspector currently uses baseline equality to decide whether two
fragments are on the same line. The layout code also assumes an unshifted
baseline for each style on that line. Relaxing inspection alone would admit
content that the publisher cannot reproduce. Editing the pieces independently
would keep their original positions and leave no room for the insertion. Extend
the styled paragraph model so a verified inline fragment carries a baseline
offset across inspection, editing, layout and saved re-editing.

- Prove the parent baseline from neighboring normal runs in reading order.
  Start with upright text where the normal pieces bookend the shifted fragment,
  the smaller fragment sits between their horizontal extents, and its relative
  position distinguishes it from a separate line. Use existing font, context,
  crop and collision checks. Reject uncertain membership and unrelated raised
  text such as a footnote outside the selected line.
- Keep the offset in the source style identity. Bold and regular text, and
  raised and unraised uses of the same font, must remain separable. Changes to
  font, color or size should retain the selected text's baseline role. New text
  inherits the style at the caret through the existing attributed editor.
- Use the shifted ink in line ascent, descent, preview fitting and collision
  checks. Keep the first normal baseline anchored. Width comes from verified
  glyph advances. Do not add a space merely because the baseline shifted.
- Publish the text in logical reading order. Prove each fragment's font, text,
  position and paint after reopening. If a saved paragraph records the offset,
  bind it to measured saved geometry and keep older unshifted records readable.
- Exercise both a direct paragraph edit and the single-run draft handoff after
  explicit font substitution. Preview and Apply must agree, and Undo/Redo and
  reopening a saved copy must retain the raised or lowered fragment.

Use authored raised and lowered suffixes, ordinary consecutive lines, a
same-size slight baseline shift, an unrelated raised fragment and an ambiguous
neighbor as controls. Require full-page text with word boundaries intact, the
requested relative glyph positions and exact raster equality outside a fixed
edit region in an independent reader. Run the private quiz cases only after the
authored checks pass. Report the supported geometry separately from arbitrary
mathematical layout, vertical text and complex-script shaping.
