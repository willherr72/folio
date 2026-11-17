# Windows release-test dialog readiness

The release-test driver waits for the native dialog, filename control and exact
Open/Save button to be visible and enabled. It reads back the filename and posts
acceptance to that same dialog, rechecking PID, title, class and readiness. Its
success message means submission; callers must still verify the application
operation completes.

This corrects a reproduced automation race. A prewarmed driver could previously
find the chooser's controls while the chooser was still hidden and initializing.
It wrote the filename and returned success after posting Open, but the chooser
then displayed a native error modal. The app's second open request remained
pending through a 30-second assertion. The original failed attempts are retained.

The correction changes the Windows test driver, not Folio's PDF engine or GUI.
It demonstrates one failure mechanism; it does not establish the cause of the
earlier untraced opening stall or prove that every opening problem is solved.

## Verification

Run the Windows regression with:

```powershell
pwsh -NoProfile -File scripts/tests/test_release_dialog_readiness.ps1
```

The fixture creates its own offscreen native dialog windows and destroys them
in finally blocks. Its 42 checks cover Open, Save and Import-font controls,
hidden/disabled states, wrong PID/title/action, a competing ready dialog and the
exact native message target. Removing readiness guards fails 18 checks; replacing
the pinned dialog with another search fails three. The original driver failed
15 of the initial 27 readiness checks before the correction.

Two corrected Windows runs passed the same prewarmed
open/duplicate/save/open sequence with the 30-second assertion. Both native open
success callbacks settled and no error modal was observed. The second run also
used the exact normal driver for ordinary dialogs and exercised font import,
preview and Cancel without changing the PDF. The two saved PDFs match the
source-derived graph, text and full page pixels at 72 and 144 dpi: six pages,
twelve exact raster comparisons.

[Qualification and identities](../artifacts/open-dialog-diagnosis-20261117/qualification.json)
bind driver/test bytes, captured runtime helpers, traces, outputs and mutation
controls. Native/frontend/build evidence is qualified reuse of the unchanged
candidate, not a fresh run for this driver-only change. The final scoped review
found no actionable correctness/security defects and checked 103 frozen files.
The standalone saved-output audit was added during review and is recorded as a
parent-owned supplement outside that frozen count.

The fixture does not cover every possible child-window replacement, message
parameter, timeout or read-back failure. Readiness checks and native messages
are separate operations; they cannot make window lifetime or concurrent user
input atomic. The observer samples state, so absence of an observed error modal
does not prove that no transient modal existed. The serialized, owned workflows
and actual completion checks remain part of the verification contract.

[Review and dispositions](../artifacts/open-dialog-diagnosis-20261117/review/dispositions.json)
record those coverage limits. The broader quality goal remains active.
