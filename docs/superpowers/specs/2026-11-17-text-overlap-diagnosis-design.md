# Diagnose text overlap before contextual reader changes

Existing-text insertion in three runs of the original quiz reports a generic
font/placement/preservation error. The replacement actually crosses the next
text fragment. Overlap also changes PDFium's contextual extraction of that
neighbor, so the neighbor-equality guard wins before the concrete collision
check. Three small authored Helvetica PDFs reproduce the same behavior. The
existing paragraph inspection, fitting and preview route succeeds for all three
quiz selections; a single-run replacement must still refuse their overlap.

Preserve the existing eligibility, font, style, membership, crop, collision,
exact-text, raster and publication checks. Validate the edited run's own style
and object count before diagnosing geometry. Report demonstrated crop/text/
graphics collisions before comparing unselected runs' contextual text. Require
the original unselected-run comparison afterwards, before publication. Explain
that paragraph editing can reflow the text while a single-run edit cannot.

Considered alternatives: relax neighbor text equality (risks accepting unrelated
changes), retry via paragraph automatically (changes the selected scope without
the user's review), or report the actual collision and preserve the existing
explicit paragraph handoff. Choose the third: clear recovery without weakening
publication or changing which content the user selected. This is the
implementer's choice under the standing instruction to proceed autonomously.

Use an authored duplicate-glyph overlap fixture, both root and occurrence
transactions, rotations, source preservation, and successful shortening controls.
Prove the paragraph route still fits, saves and reopens independently. Test the
original quiz privately with the compiled candidate; do not publish the PDF or
its content. No new dependency, metadata version, archive, launcher promotion,
main merge, clipboard operation or claim of universal PDF compatibility.
