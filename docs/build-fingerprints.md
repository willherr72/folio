# Build source fingerprints

`scripts/build-fingerprint.py` captures product source, native code, the renderer
and every local path in the root Cargo manifest's patch tables. Local patch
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
