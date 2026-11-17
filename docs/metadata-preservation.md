# Custom XML metadata preservation

Native, build and actual compiled CLI/desktop checks passed. The single final
review found no Important/Critical or concrete product findings. No new portable
release or launcher promotion is implied.

Recomposition Save now accepts well-formed custom XML metadata without requiring an
XMP/RDF root. This covers the original public shared-form example whose packet
is `<retained>original catalog</retained>`. Editing or rearranging its pages should
not require deleting or wrapping that packet in a new metadata format.

If no conformance claims need removal, preservation keeps the packet bytes,
encoding and compression. The existing namespace-based filtering of PDF/A,
PDF/UA, PDF/X and PDF/VT claims still applies during recomposition. Filtered output is validated again;
an invalid or missing XML root remains a refusal. Malformed XML, DTD/entities,
invalid encodings, external stream data and resource-limit failures retain their
existing atomic recomposition behavior. Complete-source graph retention and
exact copies preserve original metadata without interpretation, including
malformed packets; this change does not add a blanket validation gate there.

The property editor still requires a supported XMP/RDF structure. A custom packet
can be retained during ordinary Save while its properties remain unavailable for
editing. Explicit property removal stays available; preservation does not
silently discard or reinterpret an unknown packet.

## Verification

Four focused regressions failed before the parser separation and passed afterward.
The complete library passed 1,792 tests with 11 existing skips. Ten affected
optimized integration targets passed 167 tests with five existing skips.
The previous blanket non-XMP refusal regression now checks both successful exact
preservation and malformed-XML refusal with unchanged inputs/destination.

An independent audit covers eight reordered/repeated native saves, sixteen pages,
32 complete-page pixel comparisons at 72 and 144 dpi, and eighteen actual-PDF
corruption controls. Plain/tagged and compressed/uncompressed cases retain exact
metadata, custom Info fields and per-page tag/ParentTree ownership. Global tag
reading order is outside that audit's scope. Wide encodings are covered by parser
preservation tests and the existing XMP publication tests, rather than a new
matrix of custom-root desktop saves.

The frontend's unchanged source/configuration/test bytes qualify reuse of its
existing 1,839-test run; those tests were not rerun for this native-only change.
The fresh optimized GUI/CLI candidate passed seven actual CLI calls and the
Windows duplicate/text/paragraph editing, Cancel/Undo/Redo, Save/reopen and
property-removal/Undo workflows. The original 37-byte legacy packet was used
unchanged. An independent audit covers 23 saved PDFs, 55 pages and 110 exact
raster comparisons across native, CLI and Windows runs, with 29 actual-PDF
corruption controls. Original inputs remained unchanged.

The verifier initially assumed an Info dictionary was always present and applied
recomposition claim-removal rules to whole-graph retention. Both assumptions were
corrected explicitly, with missing/null/empty Info tests and retained-claim
corruption controls. Failed attempts, original runtime verifiers and corrected
read-only audit snapshots remain available; the successful UI execution was not
repeated for these verifier-only corrections. Whole-graph rotation preserves
original malformed XML; reordered malformed XML refuses publication atomically.

[Runtime reconciliation](../artifacts/metadata-xml-compatibility-20261117/runtime-reconciliation.json)
binds the composite evidence and distinguishes it from earlier failed controller
results. No package or launcher promotion is included; the broader quality goal
remains active.

Tested GUI SHA-256: `3f158b445a9ca882208d7b58e6167dd8c13001ac1763c56f14d08afc4a3fd0b8`.
Tested CLI SHA-256: `13b5137b95e3f0ad72220c414290d599eeb3f72099222ac8b97a94299baf32dc`.

[Final review and dispositions](../artifacts/metadata-xml-compatibility-20261117/review/dispositions.json)
and [component record](../artifacts/metadata-xml-compatibility-20261117/component-completion.json)
retain source/binary identities, failed runs and the remaining coverage limits.
