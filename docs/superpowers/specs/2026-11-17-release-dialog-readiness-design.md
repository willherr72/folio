# Windows release dialog readiness

Two controlled prewarmed-driver runs reproduce a file-opening stall: the helper
sets and accepts a hidden chooser during initialization, returns success, and
leaves the app waiting on that chooser with a native error modal. Attempt 3 keeps
the historical 30-second tab assertion. Historical untraced edit-5 remains
unclassified.

Keep the existing PID/title/class-scoped Win32 driver. Wait for the dialog,
filename edit and exact action button to be visible and enabled before changing
or accepting them. Revalidate readiness at filename write and acceptance. Accept
the same dialog handle whose filename was read back, retaining PID/title/class
checks, rather than searching again. Submission means the message was posted;
caller workflows must verify the actual app operation completes.

Avoid timing sleeps, longer waits, SDK changes or native PDF changes. Hidden
initializing or closing windows are never ready. A deterministic Win32 fixture
tests hidden/disabled controls and ready dialogs. The actual prewarmed app
open/duplicate/save/open must pass with its unchanged 30-second assertion. Test
Save and Import-font selection as well. Preserve failures, main, packages,
launcher and unrelated pycs.

The user's autonomous instruction opts out of design questions. This is a test
driver correction, not a claim that all PDF-opening stalls are fixed. One final
component review, one Important/Critical TDD pass, no re-review.
