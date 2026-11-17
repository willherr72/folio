# Preserve custom XML metadata during ordinary Save

An existing public shared-form PDF contains a valid XML metadata stream,
`<retained>original catalog</retained>`. Recomposition currently refuses it
because the preservation parser requires an XMP/RDF root. The property editor
uses that same parser, although retaining an original packet does not require
understanding its property structure.

Separate bounded XML validation from the XMP-root requirement. Ordinary Save
accepts well-formed custom XML within the existing encoding, byte, depth, event,
attribute, namespace, stream and traversal limits. If no conformance claims need
removal, retain exact source packet bytes and stream properties, including wide
encodings and compression. Keep ordinary/custom Info and graph aliases.

Use the existing namespace-based conformance-claim filtering on all accepted XML
roots. Do not carry PDF/A, PDF/UA, PDF/X or PDF/VT assertions into recomposed output
by hiding them under a custom root. Revalidate filtered XML; if removing a root
would produce invalid XML, refuse atomically. Keep DTD/entity, malformed syntax,
invalid encodings, external streams and resource-limit refusals.

Property inspection/editing still requires the admitted XMP/RDF shape. Custom XML
must not be silently rewrapped, rewritten as understood properties or discarded.
Explicit removal/replacement stays available through its existing contract.
Malformed metadata remains a recomposition refusal with unchanged source and
destination. The complete-source graph route deliberately retains original
metadata without interpretation (including a rotation-only Save); exact copies
also retain original bytes. This compatibility change preserves that existing
capability rather than introducing a new blanket validation gate. Redaction/explicit removal behavior is unchanged.

Validate plain and tagged recomposition, repeated Save/reopen, source identity,
compression/encodings, shared resources and actual text/paragraph editing of the
previously refused public form input. Independently compare metadata and graph,
text and page pixels. Use a fresh source-bound optimized GUI/CLI candidate after
native tests. No dependency/version change, package promotion, merge/push,
private inputs or clipboard use. The broader quality goal remains active.

The user's autonomous instruction opts out of routine design questions. Inline
implementation in the existing worktree; one final whole-component review and
one Important/Critical TDD correction pass, no re-review.
