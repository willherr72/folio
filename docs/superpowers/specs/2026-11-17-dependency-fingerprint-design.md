# Local dependency fingerprint coverage

Close page-admission review finding R1: the source guard omits the local
harfrust/jpeg-decoder Cargo patches. Future snapshots must include every local
path selected by the root manifest's patch tables, including additional packages
or registry tables introduced later. Capture complete patch trees conservatively,
including non-Rust build data, and reject changed/added/removed members.

Use Python's standard TOML reader to derive paths from `src-tauri/Cargo.toml`.
Adding two hardcoded directories would repeat the omission on the next patch;
invoking Cargo metadata adds an unnecessary process and dependency resolution to
each snapshot. Built-in TOML parsing is the chosen implementation under standing
autonomous authorization; this helper requires Python 3.11 or newer.

Keep the public `write DIRECTORY` / `check DIRECTORY` interface and the existing
`files`/`fingerprint` format. Bind the capture script itself. Declared local roots
must exist inside the repository; reject escapes and unresolved paths rather than
silently skipping them. Remote/version-only patches remain represented by the
Cargo manifest/lock file. Validate the stored fingerprint as well as membership.
Linked entries inside patch trees are declined so traversal cannot silently omit
their build data or follow a link outside the repository.
Enumeration and stat failures must abort capture/check for every enumerated
source tree, rather than silently producing an incomplete input set.
Writes remain exclusive. Older incomplete receipts are preserved and must not be
relabelled as historical passes under expanded coverage. Package verification
continues to validate each recorded manifest's own contents.

This changes a development evidence tool, not PDF engine behavior or a shipped
executable. Verify the real repository and consumer contracts without rebuilding
unchanged native code. It does not retroactively prove omitted dependency bytes
in old builds or establish a fully hermetic toolchain.
