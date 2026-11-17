# Build source fingerprints

`scripts/build-fingerprint.py` captures product source, native code, the renderer,
application capabilities and referenced icons, frontend build inputs, and every
local path in the root Cargo manifest's patch tables. Local patch
membership comes from TOML rather than a list of crate names. The complete local
trees are included conservatively, including build scripts, embedded data and
metadata, alongside the capture script itself. The helper uses Python 3.11+.

```powershell
python -B scripts/build-fingerprint.py write artifacts/new-gate
# Perform the intended build or checks.
python -B scripts/build-fingerprint.py check artifacts/new-gate
```

Create the evidence directory first. Writes are exclusive and preserve an
existing receipt. Check compares file membership and bytes, and also validates
the recorded fingerprint against its file set. Missing or invalid local packages,
paths outside the repository, and linked entries within local patch trees fail
capture. Strict directory enumeration propagates read/stat failures; it does not
silently omit an unreadable source subtree. Missing required source directories
also fail capture. Remote/version-only patches remain represented by Cargo.toml/Cargo.lock.
The `files`/`fingerprint` JSON contract is unchanged, including for package
verification.

The previous capture omitted harfrust/jpeg-decoder and limited other local Rust
patches to selected file extensions. The corrected prospective capture includes
all five configured patch trees. The real-repository transition checked 2,421
files, retaining all 1,646 formerly included files with identical bytes and adding
775 entries. Earlier manifests remain unchanged. The current checker rejects
those incomplete manifests; that is an input-coverage transition, not proof that
an older executable failed or that its missing dependency bytes were verified
historically.

The correction passed 24 fingerprint regressions, seven native-input regressions
and 26 portable-manifest tests. These are development-tool tests; no new native
build or PDF runtime result is claimed by this correction. A new complete capture
must be taken before subsequent integration gates. Existing source-component
results retain their documented historical limitation.

The [corrected prospective transition record](../artifacts/dependency-fingerprint-20261117/transition-3.json)
records the configured roots, membership checks, old-receipt rejection and
preserved package/launcher hashes. This guard is an input snapshot/check, not a
fully hermetic compiler, environment or filesystem snapshot.

The final review found directory-error suppression in the initial collector.
The retained failing regressions reproduce that case; the corrected collector
and independent strict membership check passed. The initial capture and review
remain preserved alongside the corrected capture, rather than being overwritten.

## Application input coverage — 2026-11-17

The prospective guard now includes the complete `src-tauri/capabilities`, `tests`
and `public` trees, `index.html`, TypeScript/Vite/Vitest configuration, and the
icons explicitly referenced by `src-tauri/tauri.conf.json`. TypeScript includes
test sources during the normal build, and public OCR assets feed the bundled
frontend. Root `tsconfig*.json` and Vite/Vitest configuration membership is also
checked. Generated `tsconfig.tsbuildinfo` is excluded: the current TypeScript
configuration is nonincremental and it is not a source input.

Optional Tauri platform JSON configurations are also enumerated. Icon references
from the base and every platform override are conservatively captured together;
the guard does not reproduce Tauri's complete merge semantics. JSON5/TOML Tauri
configuration variants require explicit capture support and currently refuse
capture. Root `.env`/`.env.*` files are included for Vite's current default envDir,
including optional production/local files and membership changes. External process
environment variables and future custom envDir/import chains remain outside this
enumerated-input contract.

The renderer/OCR preparation chain is bound through `build-portable.ps1`,
`collect-licenses.ps1`, `fetch-pdfium.ps1`, `setup-ocr.mjs`, `ocr-assets.mjs` and
`ocr-assets.json`. Missing inputs, malformed/empty icon lists, external or linked
icon paths, and unreadable capability subtrees refuse capture. Referenced icons
can live elsewhere inside the repository. Required input files and ancestor
directories must be regular, unlinked repository paths.

The real transition retains all 2,421 old members, adds 828 members, and changes
only the capture helper's bytes among the existing members (3,249 total inputs).
The actual checker rejects the unchanged historical 0.57 source receipt and
accepts the new one. The original package, launcher and historical receipts are
preserved. [Corrected transition evidence](../artifacts/application-build-inputs-20261117/transition-2.json).

The coverage correction passed 41 fingerprint tests, seven native-input tests
and 26 portable-manifest tests. These are tool checks, not new application,
frontend or native tests. In particular, 0.57's omitted pre-build capability,
icon and preparation-helper bytes remain historically unproved; its later
supplement is not retroactive qualification. Subsequent builds must capture the
expanded set before building. This is an enumerated-input guard, not hermetic
toolchain capture or an atomic filesystem snapshot.

The single final review found the optional Tauri/Vite configuration omissions.
Both were reproduced before correction, then covered by added/change/remove,
override-icon and linked-file regressions. The first correction retry also
retains its env-prefixed test-output-directory error; a non-input fixture name
corrected it without relaxing the guard. Current real-tree capture and the
historical rejection were rerun; the original captures and review stay intact.
