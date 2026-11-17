# Selected-page proof for empty form discovery

Current normal optimized GUI diagnostics on the generated dense 300-page PDF
record roughly 1.4s Apply and 1s subsequent display settling. An idle first
`list_occurrence_form_text_runs` takes 467ms for zero runs; warm calls take 3ms.
The code validates every page's expanded form graph before finding that the
selected page has no forms. Compact reading itself is about 6–8ms warm and is
not the optimization target. These are local diagnostic bridge timings, not
isolated CPU or broad performance promises.

Coordinator choice under the existing autonomous-work authorization: prove a
negative result from bounded raw data before native form traversal. Keep the
existing full path for positive or uncertain cases. Do not move native object
inspection ahead of its raw graph guard, transfer successful admission between
immutable sources, weaken publication checks, or retain parsed models, text or errors in a cache.

The fast probe declines inputs over 8 MiB, more than 100,000 indirect objects or page-tree nodes,
or more than 64 tree levels; these are optimization ceilings, not raised
editing limits. The proof requires an unambiguous canonical page tree: resolved Page/Pages
types, unique reachable nodes, exact parent/count relationships, bounded depth
and visits, agreement with native page count, and no detached Page dictionaries.
Resolve the selected page only after that proof. Decode its content under the
existing form guard's byte, operation and copy budgets and strict grammar. A
page can be proved form-free only when its actual operator sequence contains
no `Do`. Inline images, invalid/ambiguous trees/resources, unsupported decoding,
oversized work or any invocation return to the original full guard. This helper
must not touch native page objects or authorize copying or editing.

For a proved empty page, current editing permissions/print policy, source text
restrictions and the existing global source-admission policy still apply. Return
zero runs without treating that negative proof as full admission. The optional
wider-navigation promotion below can populate a slot only through the existing
full validator. Full
form discovery, projections, substitutions, edits and publication retain their
existing guard order and limits. Use the existing bounded request-local parser
for compatible16 reads while retaining the exact prior loader options and error
mapping; retain no model after the request. Only bounded successful empty-page
indices and an attempted-promotion hint can outlive it.

TDD must cover empty selected pages beside unrelated cyclic/over-budget form
pages; any selected invocation falling back to the full guard; inherited and
indirect resources/types; malformed, aliased, cyclic and inconsistent page trees;
invalid page indices; permissions and print-only sources; global tagged/optional
content policy; both admission modes and fresh-source isolation. Parser policy
equivalence and budget failures must remain covered.

Acceptance: observed RED then GREEN, complete library correctness and affected
ordinary optimized integration gates, source/input binding, fresh normal GUI/CLI
build, repeated equivalent untraced six-edit workflows and direct idle reads,
save/reopen plus independent full-page glyph/pixel checks, and one fresh final
whole-component review. Do not claim faster behavior before those measurements.
Preserve the prior failed harness attempt (obsolete command), source/builds,
packages, selected launcher, main branch and unrelated bytecode changes. No new
dependencies, version changes or portable promotion. The overarching goal stays
active.

## Measured warm-query correction

The first implementation passed native/fidelity checks but failed the repeated
lookup gate: median87.13ms bare native and93–103ms in the compiled GUI, versus
prior3.3–3.5ms GUI bridge observations. Preserve it as unaccepted precache
evidence. Coordinator ruling: replace the earlier no-persistent-cache choice
with at most64 successful empty-page indices per immutable source (no models,
text or errors), checked only after current permissions. Repeated proofs stay
separate from the two full admission slots. New/closed sources cannot inherit
them; failures and panics never record an empty result.

When discovery spreads beyond two distinct empty pages, try the existing full
source guard once, after proving the newly selected page empty. Success alone
sets the existing full admission slot, amortizing wider navigation. A failed
optional promotion never authorizes forms or refuses an independently proved
empty page; a one-bit attempted-promotion hint prevents repeated speculative
work. Actual form discovery/edits always retry their original guards. This hint
is not an error or eligibility cache. Extend the explicit native workload with
all-page discovery to detect document-size repeated work.
