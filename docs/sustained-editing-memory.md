# Sustained editing memory

The current source candidate passed a finite Windows editing workload on
2026-11-17 UTC: a generated 300-page PDF, 105 alternating existing-text edits,
100 Undo operations, 100 Redo operations, editable Save, close and reopen.
The app retained the expected text, page images and history endpoints.

The kernel-accounted lifetime commitment peak for Folio and its owned WebView
processes was **860,000,256 bytes (820.16 MiB)**, below the unchanged 1,024 MiB
quality target. The separate 8 GiB job limit was an operational stop, not a
simulation of an 8 GB computer. This measures commitment, not resident memory.

MuPDF independently compared all 300 saved pages with the previously audited
reference: exact text/glyph data, page geometry and full-page RGB at 72 and
144 dpi, totaling 600 raster comparisons. Eight corrupted test receipts were
also rejected; those controls did not alter PDF files. The loaded PDFium and
owned-process cleanup checks passed.

This was an observation of the existing normal optimized candidate, with no
product changes, new build, or new frontend/native suite execution. The app
includes PDFium resources; it is not a full-OCR portable package. The original
workload, observer and auditor were retained. Only the native file-dialog helper
was replaced with the subsequently reviewed readiness implementation.

The real display used DPR 1, a 3440×1440 screen and a 1280×820 CSS viewport.
The earlier compact-reading run used DPR 1.5 and smaller screen dimensions;
its page rasters were larger. The two runs do not establish a causal memory or
speed improvement across builds. The older compact-reading change had already
passed its own finite memory workload; this observation does not replace it.

[Reconciliation](../artifacts/current-editing-memory-20261117/reconciliation.json)
binds the candidate, source fingerprint, original helpers, kernel samples,
saved-output audit and preservation checks. The source commit was
`ff40c3e069dd4191dec41839673f179fdf1597ec`; the GUI SHA-256 was
`3f158b445a9ca882208d7b58e6167dd8c13001ac1763c56f14d08afc4a3fd0b8`.

This single-host result does not prove leak freedom, physical low-memory
behavior, printing quality, broad producer compatibility or Adobe/Foxit parity.
Existing packages and the selected launcher remain unchanged. The next resource
priority is to isolate text-edit response time with a separately labeled
diagnostic before selecting another optimization; the driver intervals include
UI waits and raster verification and cannot identify that cost by themselves.
