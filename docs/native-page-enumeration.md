# Faster page enumeration after editing

Folio can now read the dimensions of a proven annotation-free PDF without loading
every page's content. This removes unnecessary work when opening the new source
version produced by an edit, and also applies when opening an eligible original.
Annotation-bearing and uncertain sources keep the existing loading/import path.

The optional proof accepts at most 8 MiB of input and uses the existing canonical
page-tree validator: correct parents/counts, unique reachable nodes, resolved
types, no detached page dictionaries, and agreement with the native page count.
Any annotation marker, catalog forms/XFA, ambiguous tree, proof failure, or
unsupported native size declines the optimization. Dimensions still come from
PDFium. Physical-unit conversion, security, annotation ownership, font/image
registration, rendering and edit/publication checks remain in their existing
paths. No persistent cache or new public API was added.

## Observations

These are serial observations on this Windows PC with the same authored fixtures
and renderer. The native workload makes seven consecutive edits through the
ordinary optimized public engine API; the GUI uses two fresh apps with six edits
each, DPR 1, 1280×820 viewport and 600×776 page rasters.

| Interval | Prior component | Page enumeration |
|---|---:|---:|
| Two-page native edit median | 98.21 ms | 94.78 ms |
| 300-page native edit median | 1588.26 ms | 1022.20 ms |
| Pooled GUI edit cycle median | 2521.55 ms | 2222.65 ms |
| Per-app GUI cycle medians | 1847.15, 2605.40 ms | 2042.45, 2298.50 ms |

![All native cycles and GUI app medians](../artifacts/page-admission-20261117/observed-times.png)

The baseline is retained from the preceding component, not an interleaved control.
GUI intervals include trusted actions, waits and raster verification; these are
not typing latency or isolated CPU measurements. Small samples and variation
between runs do not establish a generalized speedup. Page refresh still takes
substantial time and remains future work.

## Verification

The five new admission tests and five existing tree regressions passed. The
complete library gate passed 1,808 tests with 11 explicit skips, using release
dependencies and Folio opt0 for correctness. Twenty-eight ordinary optimized
integration suites passed 283 tests with one explicit skip. The separate
optimized repeated/wide-navigation workload passed. The unchanged frontend's
1,839 tests across 258 files were qualified by exact input equality, rather than
rerun. Typecheck/assets and the normal optimized GUI/CLI were built fresh.

Actual compiled acceptance covers nine CLI calls, two consecutive saved CLI
edits, two dense GUI sessions, original shared-form editing, and editing with an
additional native note. Independent MuPDF checks cover eight outputs, 910
compared pages and 1,820 full-page RGB comparisons at 72/144 dpi, plus text/glyph
data and geometry. GUI checks also compare visible fields/defaults, metadata
packets, resolved links and native note properties. All four owned GUI process
trees were confirmed absent after cleanup.

These counts repeat authored fixtures; they are not 910 producer documents.
No new negative PDF mutation controls were added. Broader parser/producer
coverage, physical printing, memory-quality acceptance and commercial parity
remain open. This is a source component, not a portable release; main, the
accepted packages and selected launcher are unchanged.

The [core reconciliation](../artifacts/page-admission-20261117/core-reconciliation.json)
binds the source, checks, compiled runtime and saved-output evidence. The
[timing summary](../artifacts/page-admission-20261117/timing-summary.json) and
[native comparison](../artifacts/page-admission-20261117/native-comparison.json)
retain every measured cycle and both GUI app medians. The normal GUI SHA-256 is
`bcc633353f275b135cb6fbdf869b97e19c7d330f3481b3a1dd9197eb3ef0d478`.

Final review found no demonstrated product regression. It identified a nonblocking
provenance limitation: the source fingerprint covers its included files but omits
the local `harfrust-0.13.3` and `jpeg-decoder-0.3.2` trees. Those trees are clean
now; that does not prove their bytes during historical builds. The native
comparison therefore establishes equality of the recorded input set and outputs,
not every compiled dependency. Extend dependency capture before subsequent
integration gates; preserve the original receipts.

The subsequent [fingerprint correction](build-fingerprints.md) closes this gap
for future captures. The page-enumeration component's historical receipts retain
the limitation above.
