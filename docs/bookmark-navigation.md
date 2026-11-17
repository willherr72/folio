# Navigate bookmarks by title

The 0.59 development candidate includes title type-ahead in the Bookmarks sidebar.
The earlier 0.58 portable and selected launcher remain separate.

Focus a bookmark and type a short title prefix. Focus and selection move to a
matching visible bookmark; typing does not jump pages or change the PDF. Press
Enter to go to its page. Repeating a letter cycles through matching titles and
wraps around the visible list. A brief pause (800 ms) starts a new prefix.

Space extends a prefix while it is active, allowing titles such as “Chapter 2”.
Without an active prefix, Space keeps its existing activation behavior. Arrow
keys, Home/End and expand/collapse remain available. Clicking, leaving the tree,
changing bookmark data or disabling the tree clears the prefix. Independent focus
changes inside the tree also clear it; matching's own moves retain it. Bare Shift
preserves the prefix. Ctrl/Alt/Meta shortcuts, composing/dead-key input and the
IME 229 sentinel are not captured as title searches or activation.

Collapsed children are excluded until expanded. Empty titles use the displayed
“Untitled bookmark” name. Matching normalizes the complete input sequence and
titles to NFC, then uses the same Unicode case-fold table as document Find. It
does not apply Find's whitespace rules, accent removal or transliteration.
Read-only PDFs support title navigation while
bookmark-authoring controls remain disabled. Preserved external actions are not
executed by type-ahead.

The corrected source passed 1,898 frontend tests in 263 files, including 34
bookmark matching/UI/App tests, and a normal optimized Windows GUI build.
Twelve compiled desktop checks and three protected-document reading checks
passed. The saved normal PDF retained its detailed outline and complete text;
all three pages matched in six exact whole-page RGB comparisons. Deliberate
paint and destination corruptions were rejected. Four Important review findings
were reproduced and corrected in one pass, with fresh full tests/build/runtime.
The actual desktop checks use Chromium CDP keyboard delivery; they do not qualify
Windows SendInput, physical keyboards, installed IMEs or assistive technology.
The clipboard QA helper remains quarantined and was not used. Local component
evidence is under `artifacts/bookmark-typeahead-20261117`; existing packages and
their historical acceptance retain their own scope.
