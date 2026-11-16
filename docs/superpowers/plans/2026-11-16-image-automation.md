# Existing-image automation implementation plan
> REQUIRED SUB-SKILL: superpowers:executing-plans; inline implementation, no implementer agents, one final fresh reviewer.
**Goal:** Expose existing-image inspection/edit/replacement through CLI/MCP using native fidelity and immutable previews.
**Architecture:** Stable source identities and authorized immutable image inputs feed existing native image transactions; strict version7previews use the established publication/Apply lifecycle.
**Tech:** Rust/serde/SHA256/native PDFium/lopdf; existing Node/PowerShell/Python public acceptance helpers.
**Spec:** docs/superpowers/specs/2026-11-16-image-automation-design.md

## Global constraints
Preserve baseline9dad9ed/main,056archive/checkpoint/selected050launcher. No dependency/version/desktop UI change; public inputs only/no clipboard/deletion/automatic pushes. Serial native/frontend/build/UI,1Cargo job,D:/Folio-build-cache/t3-8962a327 and established D:temp; frontend2workers/default5000ms. Native opt0 correctness never called optimized performance. Keep failures and exact source/input receipts.
## Review focus
Ephemeral native IDs must not leak into stable selections across workers.
Other shared/nested image invocations and full-source annotations/forms/tags/links must survive.
Configured replacement bytes, held-file snapshots and leases must outlive workers without broadening authority.
No-op edits must still enforce permissions; ciphertext and untouched graph preservation must not be inferred from pixels.
Final protocol envelopes/manifest branches/cancel paths must remain bounded and compatible.

### Task1: Stable inspection and explicit image assets
Files: create automation/image_inputs.rs,image_automation.rs and tests/automation_images.rs; modify automation.rs,cli.rs for working images catalog and inspect-images.
Interfaces: ImageInputs::load(&[PathBuf]),catalog(),get(id),install(&Arc<ImageRegistry>,id); image_automation::inspect(engine,info,page,offset). Task2 owns valid_selection(id) and ImageEdit::read/validate with preview metadata. Later tasks consume immutable image assets and source-stable external IDs.
- [x] RED unit tests: strict catalog/inspection arguments and descriptor bounds,stable identical-image descriptors across native IDs,changed source/page/path/crop rejection,asset file limits/duplicate accounting/authorization/lease cleanup.
- [x] Implement focused schema/input/inspection modules and CLI catalog/inspection, preserving existing entrypoints.
- [x] GREEN focused tests plus native actual inspection after separate opens; IDs equal, shared occurrences distinct,protected restrictions retained,final256KiB envelopes bounded. Record complete task evidence.
### Task2: Native preview and CLI editing
Files: image_automation.rs,automation.rs,text_preview.rs,cli.rs; tests/automation_images.rs and existing CLI/manifests.
Interfaces: image preview returns existing owned bundle with version7/image-onlymetadata; execute_with_assets preserves old execute/execute_with_fonts wrappers.
- [x] RED strict action/request schemas and finite/positive transform/crop limits; actual transform/adjust/remove/replace/no-op Save/reopen; source/tamper/unauthorized image/unknown fields/old manifests/permissions and surrounding graph invariants.
- [x] Implement version7 strict metadata and publication; invoke existing complete-source native operations; RAII selected-asset-only install/cleanup; exact original no-op only after native validation.
- [x] GREEN native image and existing preview/CLI/permission suites; independent full-page public fixture references and corruption controls.
### Task3: MCP authorized asset and edit capabilities
Files: mcp/{config,protocol,worker,previews,session,mod}.rs; tests/mcp.rs and new automation_images_mcp.rs if focused separation helps.
Interfaces: launch-only images,stableIDs and native preview bundle feed unchanged Save/Apply/Discard.
- [x] RED strict discovery/parsing/config/auth/worker ownership/response-size/schema and version compatibility tests.
- [x] Implement list/inspect/preview image tools; image snapshots held until worker reap, cancellation/adoption-failure cleanup, no request paths/passwords; propagate derived document credentials.
- [x] GREEN actual compiled MCP chained edit/reinspect/save/close under public protected inputs; unchanged root/shared siblings/graph and exclusive outputs.
### Task4: Integrated qualification and documentation
Files: docs/automation.md,existing-text-editing.md if needed,README/developmentstatus; bounded artifacts/image-automation-20261116 helpers,one review.
- [x] Run full library opt0 correctness,affected ordinary optimized integrations; fresh full frontend/typecheck/normal GUI+CLI candidate with source/native/shared guards. Do not build another portable solely to rename a source component.
- [x] Actual normal CLI/MCP and owned desktop existing-image regression; independent saved PDF glyph/raster/structure checks and corruption controls.
- [x] Sole final fresh most-capable review; disposition all findings, one ImportantTDDcorrection pass,no re-review; keep minors deferred. Record source completion and ongoing broad goal.
Preflight: Task1asset IDs/lease ownership ->Task2native registration; stable selections ->Task2freshworkerresolution; Task2version7/files ->Task3existingPreviewStore; Task3worker snapshot lifetime ->cancel/reap tests. All interfaces must preserve old callers; no design review subagent.

Task4 complete: corrected source fingerprint 0a44a8152470b9e18f38de64a851c953016ef3aa53f4b14ecd0ee88b76deb5bf. Library1771/11ignored,13ordinary optimized targets205/3ignored; fullfrontend1805/252 source-qualified reuse, fresh typecheck/assets/normalGUI+CLI, compiled CLI/MCP and actual Windows desktop-3 accepted. Five saved desktop pairs/20 independent rasters, exact loaded candidate renderer, source/native-input guards and baseline archive/launcher integrity checked. Sole final review Important I1 corrected with actual RED8failures/12 to GREEN12/12; Minor newline byte deferred, no re-review. Main stays9dad9ed; broad goal active.
