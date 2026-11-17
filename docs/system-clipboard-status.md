# System clipboard acceptance

Folio 0.58 remains the verified development package. Its existing paragraph-paste
tests cover injected paste events; **real Windows clipboard paste is still an
open acceptance gate**. No product change or package promotion resulted from this
investigation.

The new private QA helper preserved every offered clipboard format, including
the bitmap, in a live temporary-write test. A separate deliberate termination
test, terminated after a complete public write, recovered the original formats
exactly using an encrypted, current-user
recovery record. Those two helper proofs passed, and the private recovery files
were removed. Original clipboard content was excluded from public evidence.

Six full desktop attempts stopped before sending Windows keys or installing
authored test payloads. They encountered ambiguous framework window selection,
a bounded snapshot refusal, foreground refusal, or `OpenClipboard` error 5.
The window-selection guard was corrected and tested. Clipboard access and focus
also failed in probes with Folio closed, while another probe succeeded. The
observations do not establish a product clipboard defect or a reliable cause
for the intermittent Windows refusals. All six owned app sessions stopped and
their recovery checks passed. Attempts that had taken a snapshot restored it
exactly.

The final review found that interruption during a partial write or restoration
can leave the encrypted original intact while automatic recovery refuses to
overwrite the now-unbound clipboard. The completed-write crash test does not
cover that case. **The QA helper's clipboard writes and Windows key delivery are
quarantined in code, with no flag or environment override.** No recovery data was
pending when the quarantine was installed. Historical run copies are evidence;
do not execute their commands as a resume path.

The review also found a focus fallback could swallow a failed input-queue
detachment. Cleanup failure now aborts instead of allowing fallback or success,
even when the owned app became foreground. Three regression controls first
failed, then passed with the correction/quarantine; the complete helper suite
passes 12 tests. These are simulated API-boundary tests, not native paste
acceptance. The interrupted-write recovery design remains unresolved.

The planned accessibility focus path has not been reached in a complete run.
No native-key delivery, trusted paste event, complete paste matrix, or new saved
PDF audit is claimed. Further complete runs require a corrected, qualified
partial-write recovery design and consistently available clipboard/foreground
access. There is no synthetic
fallback. Existing source, selected launcher, packages and historical receipts
remain unchanged.

Resume from the [design](superpowers/specs/2026-11-17-system-clipboard-design.md)
and [plan](superpowers/plans/2026-11-17-system-clipboard.md). Local raw evidence is
under `artifacts/system-clipboard-20261117`; `partial-status.json` records the
stopped attempts and pins their receipts; `post-review-status.json` records the
quarantine and retained acceptance limits. These local artifacts are QA evidence,
not files distributed in the portable archive.
