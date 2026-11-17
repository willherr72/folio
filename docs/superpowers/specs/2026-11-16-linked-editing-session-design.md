# Linked editing session verification

## Intent and approach

Exercise everyday editing and reading together on the committed internal-link
candidate. A source replacement on one duplicated page must preserve the right
links, surrounding content and other dirty tabs through editing, history, saving
and recovery. This closes a specific desktop integration gap; the broader
Adobe/Foxit usefulness and quality objective remains open.

My choice under the user's standing autonomous execution instruction is an
actual Windows workflow on the existing verified normal GUI, with independent
saved-PDF checks. Unit-only coverage would miss the integration boundary; a new
portable build would add packaging work without testing that boundary better.
Use public authored plain and shared-widget documents, with two separately opened
copies of each. The legacy widget seed's non-XMP metadata placeholder is retained
as a rejected admission case; the positive authored counterpart has a proper XMP
packet carrying that legacy text as a custom property. No product guard is bypassed.
This is finite integration coverage, not broad producer acceptance.

## Contract

- Start at local commit `eeb0aebebe8a147c62cf679a67971e4a0a85ee0c` and the
  existing `internal-link-navigation-20261116/normal-build-2/candidate`.
  Prove current source/input/resource equality before reusing that candidate.
- For each document, duplicate its first page, edit only the selected copy's
  existing text and then its paragraph, preview/Cancel, Undo/Redo, and follow
  direct/named/self links after each source transition. The unedited occurrence
  retains its content and self-link. Other targets use their surviving workspace
  pages, and no link may navigate the other tab.
- Keep a second tab dirty with its own arrangement and rotation. Its content,
  source versions, metadata, links and dirty status must survive primary-tab
  editing. Navigation itself must add neither document changes nor Undo steps.
- Save the important original/text/paragraph/history states. Check page frames,
  text and fonts, unchanged content, navigation, metadata/bookmarks, and shared
  form identity/answers where present. Compare to independent source-authored
  references at 72 and 144 dpi, without increasing a tolerance to obtain a pass.
- Rotate the edited occurrence and capture a real durable checkpoint with both
  tabs dirty. Stop only the verified owned process, make only owned public input
  paths unavailable, and restore the actual checkpoint into a fresh owned profile.
  Both drafts and their links must work, save and reopen. Recovery restores the
  current drafts; prior Undo history is not currently serialized.
- Calibrate independent checks with actual corrupted PDFs, plus an equivalent
  unmodified rewrite control. Pin input/output/binary/helper identities and keep
  failed attempts. Do not manufacture expected state from the edited pixels.

## Constraints and decisions

Existing isolated worktree; inline execution, no implementer agents or design
review. The user's question opt-out permits these implementation choices. One
fresh final review of this qualification component, then one Important/Critical
TDD correction pass; no re-review. It is not another review of the completed
reader-link component. Preserve the two preexisting pycache changes, main,
packages, selected launcher and all previous evidence.

No new private inputs, clipboard operations, external link execution,
dependencies/version changes, publication or destructive cleanup. Native,
frontend, build and desktop work remain serial; one Cargo job, two frontend
workers and default 5,000 ms frontend test timeout. Only owned process identities
and files under this attempt may be stopped or moved. Preserve original bytes.

Initially change only qualification helpers and documentation. If a workflow
exposes a product defect, first reproduce it, add an appropriate failing test,
fix the smallest cause, and refresh the affected checks/build/runtime. A script
or oracle defect must be corrected explicitly without weakening the contract.

Printing, physical clipboard/IME, hardware/resource limits, general accessibility,
arbitrary producers, external links, exact destination zoom and the known
malformed-namespace recovery minor remain separate open work.
