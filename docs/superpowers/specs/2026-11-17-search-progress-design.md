# Responsive progressive document search

Find currently rebuilds each progressive result by looking up the page owner and
checking crop visibility for every accumulated match after every page. An80-page
document with12matches/page repeatedly scans prior owners/crops. Keep searching
and results responsive by classifying only the current page's matches, then
publishing an immutable snapshot of accumulated visible matches.

Retain exact source/overlay matching, protected native search, shaped-text leases,
page order, duplicate-source identities, crop semantics (retain the full match
when any ink is visible), progress after each page, errors, cancellation and
hasText behavior. Keep the existing native source/font/publication proofs intact.
Do not change source extraction policies, match limits or document contents.

Approaches: an owner map alone removes linear lookups but still rechecks every
old crop; batching all results until completion removes useful progress. Filter
the current page once and copy the visible accumulated array for each update.
This is the implementer's choice under standing autonomous authorization.

Prove the issue with actual hook execution and deterministic property-access
budgets, not wall-clock thresholds. Verify960matches over80authored pages,
bounded owner/crop work and immutable prior progress snapshots. Run relevant and
full fresh frontend tests/typecheck. Build a separate normal optimized GUI from
the expanded prospective capture, then exercise actual Find and existing editing.
Preserve old packages/main/launcher, private inputs and unrelated bytecode.
One final whole-component review and one inline Important fix pass; no re-review.
No broad performance, leak, producer or commercial-parity claim from this fixture.
