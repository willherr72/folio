# Application build input capture

Extend the actual prospective build guard before another Folio build. The 0.57
review identified omitted capabilities, referenced icons and renderer/OCR setup
helpers. Inspection also shows that Vite's entry/configuration, public OCR assets
and the test sources included by TypeScript affect the normal frontend build.
Capture these inputs with the existing strict enumeration and SHA-256 contract.

Preserve the existing `files`/`fingerprint` format, all local Cargo patch trees,
renderer inputs and exclusive receipt writes. Strictly enumerate capability,
test and public directories; read referenced icons from Tauri configuration.
Require regular repository files and reject missing inputs, linked entries,
outside paths, malformed icon lists and read/enumeration failures. Bind the
repository-owned build/preparation entrypoints and their current direct helpers.
Include root frontend entry/configuration files. Generated tsbuildinfo is not a
source input to this nonincremental tsconfig; do not bind build outputs.

Approaches: keeping a supplement alone would leave the real guard incomplete;
snapshotting the entire checkout would capture caches/generated artifacts and
unrelated evidence. Extend the existing strict, repository-owned input set.
This implementation choice follows the user's standing autonomous-work request.

Qualify the membership transition against the immutable 0.57 source manifest:
retain every old member, report the intentional guard-code change and all new
inputs, and demonstrate rejection of an incomplete old receipt. Preserve old
packages, historical manifests, main/origin/main, launcher and unrelated pycs.
No new product/native/runtime build result, hermeticity or retrospective source
equality is claimed. The next build must start from the expanded capture.

One final whole-component review and one inline Important correction pass;
no implementation delegates or re-review. After this bounded tool correction,
return to practical text-editing/producer compatibility and responsiveness.
