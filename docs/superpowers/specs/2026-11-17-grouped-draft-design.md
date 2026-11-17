# Preserve drafts across grouped text editing

Moving from Edit text to Edit together currently discards the typed replacement.
Checking an already edited group again also resets it. Preserve the original
single-run editor while group inspection is open, with one active modal and a
Back to Edit text action restoring its exact text/caret. Cancel still cancels
the whole operation; successful Apply closes both editors.

Carry an immutable snapshot of the original-font draft into native-checked group
text only when the selected indices include the anchor and exact source strings
concatenate to the checked text. Compute the anchor offset from indices, never
substring guessing, trimming or normalization. Reject ambiguous/mismatched source
mapping while keeping Back available. Own native preview data before retaining
it; validate returned membership. Preserve the checked group's edited text and
caret on recheck/retry of the same source/membership. Checking a different group
starts a new grouped draft; its original single-run draft remains available.

Group native APIs retain the original font. Disable this handoff while an explicit
substitute is chosen and explain the existing original-font/paragraph alternatives;
do not silently discard font intent or imply new native font support. Multiline
paste continues through Paste as paragraph. Native group admission, publication,
ownership, Undo/Redo and font/layout/collision proofs remain unchanged.

Alternatives: remounting the original editor would require transferring font and
history ownership; guessing an anchor substring could modify repeated text in the
wrong piece. Keep the existing editor and input DOM alive with an inactive,
hidden modal portal while grouping (no background inert/focus trap), and
require exact checked mapping. These are implementer choices under the user's
standing autonomous authorization; no approval pause is needed.

Prove draft loss before correction; cover mapping, native refusals, delayed
checks/Back, recheck, single-modal focus, font intent and complete-source Apply.
Run fresh full frontend/typecheck, build a separate normal optimized GUI using
the expanded input guard, and exercise actual grouped edit/Back/refusal/recheck,
duplicate-page isolation, Undo/Redo, save/reopen/re-edit and font guidance. Audit
saved text, fonts, unaffected pages/paint independently. Preserve all historical
packages, launcher/main, private inputs and unrelated dirty bytecode.
One final component review and one inline Important correction pass; no re-review.
