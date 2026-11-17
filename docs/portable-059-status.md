# Folio 0.59 development integration

This separate Windows development portable combines bookmark title type-ahead
with the existing PDF editor, CLI/MCP automation and offline OCR. Extract the full
archive and launch Folio.exe beside its resources directory. Start with the
included [quick-start guide](quick-start.md).

In Bookmarks, typing a title prefix selects a matching visible row without
jumping pages. Enter activates it. Repeating a letter cycles matches; Space
extends an active prefix and otherwise retains its activation behavior.
The implementation preserves bare Shift, ignores composing/229 sentinel input,
resets on independent focus transfers and uses complete-input NFC plus shared
Unicode folding. See [bookmark navigation](bookmark-navigation.md).

This file describes the build-time feature snapshot, not a claim that later
package tests have already passed. Separate developer receipts under
`artifacts/portable-059-20261117` record the exact source/version/native reuse,
fresh frontend, normal optimized build, archive/extraction, actual extracted
workflows, full-history resource checks and review disposition. Those local QA
records are omitted from the portable ZIP.

The integration contract contains the previous 37 declared extracted workflows
plus normal and protected bookmark checks. It retains the exact original
105-edit/100-Undo/100-Redo/300-page workload, all 600 raster comparisons and eight
corruption controls, the 1,024 MiB lifetime commitment quality target and 8 GiB
operational cap. A contract is not evidence of passing; only the matching
terminal receipts establish the finite result.

Native implementation/resources/shared and test inputs must match the qualified
0.58 authority, with six separately checked version tokens. Its library opt0
correctness and ordinary optimized integration results retain their original
meaning; no fresh native suite is inferred. Physical keyboard, installed IME,
SendInput, clipboard, assistive technology, real 8 GB hardware, continuous
memory/leak behavior and broad producer/reader compatibility remain separate work.
The system clipboard QA helper remains quarantined.

Existing packages, selected launcher and main are preserved. This candidate does
not establish a public release or Adobe/Foxit parity. The project goal continues.
