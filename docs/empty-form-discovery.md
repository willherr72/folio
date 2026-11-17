# Faster empty form discovery

Folio now proves that a selected page has no form invocation before running a
whole-document form expansion check. The proof accepts only an unambiguous page
tree and bounded, strictly parsed content with no `Do` operator. Uncertain or
form-bearing pages retain the original full path.

Each immutable source keeps at most 64 successful empty-page indices. Current
editing permissions and print-only restrictions are checked before every hit.
The hints contain no document text, parsed models or error messages and do not
authorize form editing. New sources start empty. After discovery reaches a
third distinct empty page, Folio tries its original full validator once to
amortize wider navigation. Only successful full validation sets full admission;
a failed optional promotion does not authorize later form operations.

The first implementation reduced first-use cost but repeatedly parsed the same
document. Actual native and GUI observations caught that regression, and its
source, binaries, failed quality receipt and saved outputs remain preserved.
The bounded hints and wider-navigation promotion address that measured cost.

## Measurements

These are finite, serial observations on this Windows PC using the same public
300-page fixture, DPR 1, 1280×820 CSS viewport and 600×776 page rasters.

| Measurement | Earlier normal build | Corrected normal build |
|---|---:|---:|
| First empty-form GUI lookup | 467 ms | 53 and 93 ms |
| Repeated GUI lookups | 3.3–3.5 ms | 1.7–4.0 ms |
| Per-app median six-edit cycle | 2.63, 2.65, 2.89 s | 1.85, 2.61 s |
| Pooled median cycle | 2.77 s | 2.52 s |

The cycle includes opening the editor, filling its input, applying, and waiting
for text/raster verification. It is not isolated typing or native CPU latency.
The small sample and run-to-run variation do not establish a population speedup.
In a separate optimized native API workload, repeated discovery had a 0.0509 ms
median and all-page discovery took 898 ms. Those measurements include worker
request overhead and are not interchangeable with GUI timings.

## Verification and scope

The current complete library correctness gate passed 1,803 tests with 11 explicit
skips, using release dependencies and Folio opt0. Thirteen affected ordinary
optimized integration suites passed 140 tests with one explicit skip. The
explicit optimized first/repeated/all-page workload passed separately. The
unchanged frontend's 1,839 tests across 258 files were qualified by exact input
equality; they were not rerun. Typecheck/assets and the normal optimized GUI/CLI
were built fresh.

Actual GUI checks cover two fresh six-edit/save/reopen sessions on the 300-page
fixture and six nested-text edits on the original two-page shared-form seed.
Independent MuPDF checks cover five corrected native/GUI outputs, 904 compared
pages and 1,808 full-page RGB comparisons at 72/144 dpi, plus exact glyph/text
data and page geometry. The GUI audit also checks visible field values/defaults,
metadata packet bytes and resolved links. These counts repeat authored fixtures;
they do not represent 904 different producer documents. No new negative PDF
mutation controls were added. Loaded renderer and owned-process absence checks
passed.

The [core reconciliation](../artifacts/text-response-attribution-20261117/core-reconciliation.json)
and [timing summary](../artifacts/text-response-attribution-20261117/timing-summary.json)
bind exact sources, inputs, binaries, helpers and saved-output receipts.
The corrected GUI SHA-256 is
`618eb0de12825c99d85c41bcd1a046883b376fb315351665079525d4f37da84a`.

This is a source component, not a portable release or Adobe/Foxit parity claim.
Broad producer coverage, physical printing, memory-quality remeasurement and
further replacement/response-time work remain separate. The existing packages,
selected launcher and main branch are unchanged.
