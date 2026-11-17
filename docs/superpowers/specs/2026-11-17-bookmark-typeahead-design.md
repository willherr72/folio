# Bookmark title type-ahead

Improve navigation in long PDF outlines: typing a visible bookmark title prefix
focuses/selects a matching row without jumping pages or editing the document.
Arrow/Home/End, expand/collapse and Enter activation remain available. This is a
frontend reading improvement on the current 0.58 source, independent of the
quarantined system-clipboard QA. It is not full assistive-technology acceptance.

Choose incremental tree type-ahead rather than adding another search field or
reusing document Find. It works directly in the already keyboard-navigable tree
and does not change its visible contents or collapse state. This is the
implementer's choice under the user's standing instruction to proceed autonomously.
The WAI tree pattern recommends prefix navigation, particularly in larger trees:
https://www.w3.org/WAI/ARIA/apg/patterns/treeview/.

Match visible titles only, including headings and preserved external actions;
typing must never invoke a destination or external action. Use the displayed
Untitled bookmark fallback for empty titles. Match case-insensitively with NFC
normalization over the complete retained input sequence and the shared Unicode
case-fold table used by document Find. Reuse only scalar folding, not Find's
whitespace/query-size/word rules or locale-dependent collation. This supersedes
the initial JavaScript-lowercase choice: contextual sigma otherwise loses valid
prefixes. Collapsed children remain hidden.

The first character searches after the focused row and wraps. Characters typed
within 800 ms extend the prefix and may retain the current match. Repeating a
single character cycles matching rows. Unmatched prefixes leave focus unchanged.
Cap the raw input buffer at 128 Unicode scalars before normalization/folding. Use a pure matching helper with explicit
time/state so behavior is deterministic and no idle timers remain mounted.

Space extends an active prefix; otherwise it retains the current Space activation
behavior. Enter always activates. Arrow/navigation, clicking, leaving the tree,
bookmark-data changes and disabled transitions reset the prefix. Independent
focus transfers within the tree also reset it; matching's own focus moves retain
it. Ignore composing, keyCode 229, Dead/Process keys and Ctrl/Alt/Meta chords so
IME/shortcuts are not intercepted. Bare Shift preserves a prefix and shifted
printable characters participate normally. Type-ahead selects and focuses
only; document content, dirty state and Undo must remain unchanged. Disabled trees
do nothing; read-only documents still support reading navigation.

Verify the matching boundaries, Unicode/empty/repeated/missing prefixes, wrap,
hidden descendants, Enter/Space, focus leaving/re-entering, modified/composing
events, changed data, disabled/read-only transitions and source-document immutability.
Run meaningful DOM integration tests plus the full frontend suite/typecheck/build.
Build a source-bound normal optimized desktop candidate and exercise the behavior
in the actual Windows app using authored PDF bookmarks, recording DOM/CDP key
provenance honestly. No OS clipboard writes, Windows SendInput, physical keyboard
or screen-reader claim. Reuse native qualification only after exact native/shared
input equality; no native product change is intended. Keep existing packages,
launcher, main, historical evidence and unrelated bytecode files intact.

One fresh final review, one Important correction pass, no re-review. Commit the
verified source/tests and documentation; leave the broad editor-quality goal active.
