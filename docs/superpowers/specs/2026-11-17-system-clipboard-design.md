# Real Windows clipboard acceptance

Close the existing paragraph-paste system-clipboard gate on the verified 0.58
portable. The earlier 2026-11-13 component proved injected event behavior but
could not open the OS clipboard. The initial read-only probe succeeded, but later
probes encountered intermittent access/foreground refusals. This is
the implementer's next quality task under the standing autonomous goal, not a
claim of overall parity or physical keyboard/IME qualification.

Use the exact accepted outside-extracted 0.58 executable, renderer and public
fixtures. Drive paste through the Windows clipboard and guarded Windows keyboard
input. Observe trusted DOM keyboard/paste events passively. Do not inject a
ClipboardEvent, supply clipboardData to the renderer, replace native bridges, or
silently fall back to an injected event when OS input fails.

Considered approaches: repeating the synthetic test cannot close the open gate;
CDP keyboard plus OS clipboard exercises clipboard integration but bypasses the
Windows input stream; an owned Win32 helper exercises both. Choose the last.
Reuse the existing current app and independent paste auditor. Do not rebuild
unchanged product source merely to obtain a new candidate name.

The helper must bind process creation time, executable hash, owned root window
and foreground/focus before key delivery. Only Ctrl+V/Z/Y are supported; reject
pressed interfering modifiers and wrong/stale targets. Record delivery and
trusted-event evidence without claiming a physical hardware or IME test.

Preserve the preexisting clipboard in every offered format, including its current
bitmap. Materialize and bound native data before changing anything; support
HGLOBAL data and CF_BITMAP, and refuse unsupported handles without mutation.
Preflight bitmap reconstruction and byte equality before use. Original clipboard
content must never enter public logs, screenshots, fixtures or the evidence seal.
Keep recovery data encrypted with current-user Windows DPAPI outside the evidence
tree; restore and verify original formats/bytes on normal/error exits. A unique
test marker and owner/sequence checks must preserve newer external clipboard
changes. A stopped run retains an encrypted recovery record; recover it before
another clipboard run. No background scheduler or global configuration change.

Exercise all four original authored cases: plain text, full substitute font,
restricted Greek substitute and exact 4096-byte capacity. Preserve the nontrivial
backward input selection, CRLF/blank lines, prefix/suffix, staged paste/discard,
font-picker ownership and refusal, paragraph caret, local Undo/Redo, document
Undo/Redo, Cancel, refused native layout, Preview/Apply and save/reopen. Include
ordinary single-line native paste and an over-capacity refusal. HTML clipboard
content must not replace the intended plain text. Use the current explicit fixed
area control for the layout refusal; do not disable current automatic fitting
without an explicit test purpose.

Independently audit complete saved text/lines, source-preserved footer glyphs and
paint, blank-line spacing, embedded substitute bytes and font/size. Keep the
existing corruption controls. Assess an independently authored full-page paint
reference before claiming whole-page equality; the earlier fixed-area exclusion
audit alone does not establish that stronger claim. Never derive the permitted
change region or expected text from candidate paint.

Only demonstrated product defects enter a product fix: reproduce, correct,
rerun meaningful tests and build/accept that exact source. Otherwise record
unchanged 0.58 source/binary qualification and the new runtime evidence. Do not
rewrite the old failed/limited paste acceptance or 0.58 package checkpoints.
Preserve main, selected 0.50 launcher, old packages, originals and two dirty pycs.
No physical printing, public release, remote push or automatic promotion.

Current outcome: the [partial checkpoint](../../system-clipboard-status.md) leaves
native paste unaccepted and quarantines live mutation. The completed-write crash
proof does not establish interruption safety inside clipboard replacement or
restoration. A corrected recovery design with deterministic fault controls at
each native mutation boundary is required before live resumption. Preserve newer
external clipboard contents; never infer ownership merely from an empty clipboard.

One final fresh review after terminal acceptance or a documented partial checkpoint, one Important correction pass,
no re-review. Commit the scoped new status/design/plan and any justified source
fixes, retain the evidence, and leave the broad goal active.

API references: [clipboard ownership and memory](https://learn.microsoft.com/en-us/windows/win32/dataxchg/clipboard-operations),
[SetClipboardData](https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-setclipboarddata),
[format synthesis](https://learn.microsoft.com/en-us/windows/win32/dataxchg/clipboard-formats),
[SendInput](https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-sendinput).
