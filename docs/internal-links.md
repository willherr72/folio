# Following internal PDF links

The current source GUI can follow existing links to another page or location in
the same source PDF. This component is separate from the preserved portable
packages and the selected 0.50 launcher.

In reading mode, click a linked region or Tab to its **Go to page …** control and
press Enter. Back/Forward returns to reading locations; Alt+Left/Right also works.
Dragging across linked text still selects text. Following links does not modify
the document or add an editing Undo step.
Clicking an existing highlight selects that annotation; explicit keyboard link
activation remains available over highlighted text.

Targets follow the current page arrangement. Duplicating a page preserves its
self-links on that copy; other targets use the first surviving occurrence of the
source page. Removed targets and targets from another source are unavailable.
Source page scaling, crop and rotation are applied before workspace crop and
rotation. Destination locations are clamped to the retained visible page.

Direct destinations, internal GoTo actions, legacy named destinations and string
name trees are supported. XYZ, Fit, FitB, FitH, FitBH, FitV, FitBV and FitR targets
retain the user's current zoom; exact destination zoom and fit magnification are
deferred. Rectangular and verified convex quadrilateral hotspots are supported.
Ordinary internal viewing works without Copy or Edit permission.

External URLs, files, scripts, chained actions, optional-content membership and
annotations with special zoom/rotation/toggle visibility remain inactive. Hidden
links do not create invisible keyboard targets. Malformed or oversized metadata
is bounded and can make links unavailable.

Verification includes 1,788 complete library correctness passes (11 ignored,
Folio opt-level 0 with release dependencies), 173 ordinary optimized integration
passes (one ignored, 11 targets), and 1,839 frontend passes across 258 files.
The normal optimized GUI/CLI candidate passed actual Windows click, selection,
keyboard, history, page rearrangement, crop/rotation, save/reopen and protected
viewing checks. Independent PDF audits checked four desktop outputs, 14 saved
pages and 38 links with eight actual PDF corruption controls. The sole final
component review found highlight-pointer ownership and destination-name lookup
budget defects. Both were reproduced and corrected in one pass, with fresh
complete checks and an actual Windows highlight-selection regression. Named
lookup operands, including failed lookups and aliases, now share a separate
page-wide byte/work budget charged before hashing. Direct links remain usable
after that budget is exhausted. A malformed
destination namespace can also disable an otherwise healthy namespace; that
lower-priority recovery case is deferred. These finite checks do not establish general
accessibility, printing, producer compatibility or commercial parity.

[Windows acceptance](../artifacts/internal-link-navigation-20261116/desktop-2/acceptance-run.json)
and [saved graph audit](../artifacts/internal-link-navigation-20261116/desktop-2/independent-audit.json)
identify the tested source candidate and outputs.
The [component record](../artifacts/internal-link-navigation-20261116/component-completion.json)
and [review dispositions](../artifacts/internal-link-navigation-20261116/review/dispositions.json)
retain the exact source/binary identities, failed attempts and remaining limits.
