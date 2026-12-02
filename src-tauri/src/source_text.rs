//! Exact operand text, distinct from PDFium's generated reading separators.
//! This does not authorize editing: the normal no-op/style/glyph/raster proofs do.
use super::*;
use lopdf::{content::Content, Dictionary, Document, Object};

const LIMIT: usize = 16 * 1024 * 1024;

fn operand_bytes(op: &lopdf::content::Operation, max_len: usize) -> EngineResult<Option<Vec<u8>>> {
    let error = || invalid("The source text operands cannot be mapped safely.");
    let encoded = match (op.operator.as_str(), op.operands.as_slice()) {
        ("Tj" | "'", [value]) | ("\"", [_, _, value]) => {
            let bytes = value.as_str().map_err(|_| error())?;
            if bytes.len() > max_len { return Ok(None); }
            bytes.to_vec()
        }
        ("TJ", [Object::Array(values)]) => {
            let mut total = 0usize;
            for value in values {
                if let Object::String(bytes, _) = value { total = total.checked_add(bytes.len()).ok_or_else(error)?; }
                else if !value.as_float().is_ok_and(f32::is_finite) { return Err(error()); }
            }
            if total > max_len { return Ok(None); }
            let mut encoded = Vec::with_capacity(total);
            for value in values {
                if let Object::String(bytes, _) = value { encoded.extend_from_slice(bytes); }
            }
            encoded
        }
        _ => return Err(error()),
    };
    Ok(Some(encoded))
}

pub(super) fn values(bytes: &[u8], runs: &[RunSnapshot]) -> EngineResult<Vec<Option<String>>> {
    if runs.is_empty() { return Ok(vec![]); }
    let error = || invalid("The source text operands cannot be mapped safely.");
    let pdf = Document::load_mem_with_options(bytes, lopdf::LoadOptions::with_max_decompressed_size(LIMIT)).map_err(|_| error())?;
    let pages = pdf.get_pages();
    if pages.len() != 1 { return Err(error()); }
    let page = *pages.values().next().unwrap();
    values_on_page(&pdf, page, runs)
}

// Paragraph font probes can contain several isolated pages. The caller supplies
// the exact page whose native snapshots are being checked; all operand and
// resource bounds are identical to the single-page editing path.
pub(super) fn values_on_page(pdf: &Document, page: lopdf::ObjectId, runs: &[RunSnapshot]) -> EngineResult<Vec<Option<String>>> {
    Ok(read_on_page(pdf, page, runs, None)?.into_iter().map(|row| row.text).collect())
}

pub(super) fn bind_resources(bytes: &[u8], runs: &mut [RunSnapshot], resource_proofs: Option<&FontProofs>) -> EngineResult<()> {
    let pdf = Document::load_mem_with_options(bytes, lopdf::LoadOptions::with_max_decompressed_size(LIMIT))
        .map_err(|_| invalid("The source font bindings could not be decoded."))?;
    let pages = pdf.get_pages();
    if pages.len() != 1 { return Err(invalid("Source font binding requires an isolated page.")); }
    let page = *pages.values().next().unwrap();
    bind_on_page(&pdf, page, runs, resource_proofs)
}

pub(super) fn bind_standard_on_page(pdf: &Document, page: lopdf::ObjectId, runs: &mut [RunSnapshot]) -> EngineResult<()> {
    bind_on_page(pdf, page, runs, None)
}

fn bind_on_page(pdf: &Document, page: lopdf::ObjectId, runs: &mut [RunSnapshot], resource_proofs: Option<&FontProofs>) -> EngineResult<()> {
    // Do not assign any authority until the complete operation/native mapping
    // succeeds. Each proof belongs to the actual Tf resource for that show.
    let values = read_on_page(pdf, page, runs, resource_proofs)?;
    for (run, SourceValue {text, standard, binding, direct_embedded, refused_embedded}) in runs.iter_mut().zip(values) {
        run.source_encoding=binding;
        if direct_embedded || refused_embedded {
            run.direct_embedded = text.is_some();
            if run.direct_embedded {
                run.reason = run_content_reason(run);
            } else {
                run.proof = None;
                if run.reason.is_none() {
                    run.reason = Some("The embedded font or its exact source operands could not be verified.".into());
                }
            }
        }
        if !run.embedded {
            run.standard = standard;
            if run.standard.is_some() { run.reason = run_content_reason(run); }
        } else if run.source_encoding.is_some() {
            run.reason=run_content_reason(run);
        }
    }
    Ok(())
}

#[derive(Default)]
struct SourceValue {
    text: Option<String>,
    standard: Option<Arc<standard_font::StandardFont>>,
    binding: Option<Arc<source_glyphs::BoundText>>,
    direct_embedded: bool,
    refused_embedded: bool,
}

fn read_on_page(pdf: &Document, page: lopdf::ObjectId, runs: &[RunSnapshot], resource_proofs: Option<&FontProofs>) -> EngineResult<Vec<SourceValue>> {
    if runs.is_empty() { return Ok(vec![]); }
    let error = || invalid("The source text operands cannot be mapped safely.");
    let data = pdf.get_page_content_with_limit(page, LIMIT).map_err(|_| error())?;
    let content = Content::decode_strict(&data).map_err(|_| error())?;
    if content.operations.len() > 100_000 { return Err(error()); }
    let mut current = page;
    let mut seen_pages = HashSet::new();
    let mut resources: Option<&Dictionary> = None;
    for _ in 0..64 {
        if !seen_pages.insert(current) { return Err(error()); }
        let d = pdf.get_dictionary(current).map_err(|_| error())?;
        if let Ok(value) = d.get(b"Resources") {
            resources = Some(pdf.dereference(value).map_err(|_| error())?.1.as_dict().map_err(|_| error())?);
            break;
        }
        current = d.get(b"Parent").and_then(Object::as_reference).map_err(|_| error())?;
    }
    let fonts = pdf.dereference(resources.ok_or_else(error)?.get(b"Font").map_err(|_| error())?).map_err(|_| error())?.1.as_dict().map_err(|_| error())?;
    let mut active: Option<(Vec<u8>, f32)> = None;
    let mut stack = vec![];
    let mut in_text = false;
    let mut result = vec![];
    let mut binding_budget=16*1024*1024usize;
    let mut direct_programs = HashMap::<Vec<u8>, Option<String>>::new();
    let mut standard_fonts = HashMap::<Vec<u8>, Option<Arc<standard_font::StandardFont>>>::new();
    for op in &content.operations {
        match op.operator.as_str() {
            "q" => { if stack.len() >= 64 { return Err(error()); } stack.push(active.clone()); }
            "Q" => active = stack.pop().ok_or_else(error)?,
            "BT" => { if in_text { return Err(error()); } in_text = true; }
            "ET" => { if !in_text { return Err(error()); } in_text = false; }
            "Tf" => {
                let [name, size] = op.operands.as_slice() else { return Err(error()); };
                let size = size.as_float().map_err(|_| error())?;
                if !size.is_finite() || size <= 0.0 || size > 10_000.0 { return Err(error()); }
                active = Some((name.as_name().map_err(|_| error())?.to_vec(), size));
            }
            "Tj" | "TJ" | "'" | "\"" => {
                if !in_text { return Err(error()); }
                if positioned_text::cursor_only(op) { continue; }
                let run = runs.get(result.len()).ok_or_else(error)?;
                let (name, size) = active.as_ref().ok_or_else(error)?;
                let (id, font) = pdf.dereference(fonts.get(name).map_err(|_| error())?).map_err(|_| error())?;
                let font = font.as_dict().map_err(|_| error())?;
                if !embedded_font::matches_name(pdf, font, &run.font, run.embedded) || (size - run.font_size).abs() > EPSILON { return Err(error()); }
                if run.embedded && resource_proofs.is_some_and(|proofs| id.is_some_and(|id| !proofs.allows_resource(id))) {
                    result.push(SourceValue {refused_embedded:true, ..Default::default()});
                    continue;
                }
                let direct_embedded = resource_proofs.is_some() && id.is_none() && run.embedded;
                if direct_embedded {
                    let program = direct_programs.entry(name.clone()).or_insert_with(|| {
                        if !embedded_font::verifiable_resource(pdf, font) {
                            return None;
                        }
                        embedded_font::program(pdf, font).ok().map(|bytes| embedded_font::key(&bytes))
                    });
                    if run.proof.is_none() || program.is_none() || run.program != *program {
                        result.push(SourceValue {direct_embedded, ..Default::default()});
                        continue;
                    }
                }
                let mut source = run.clone();
                source.source_encoding=None;
                if !source.embedded {
                    source.standard = standard_fonts.entry(name.clone()).or_insert_with(||
                        standard_font::StandardFont::read(pdf, font).ok().map(Arc::new)).clone();
                }
                let run = &source;
                let max_len = if run.proof.as_ref().is_some_and(|proof| !proof.single_byte()) { 8192 } else { 4096 };
                let Some(encoded) = operand_bytes(op, max_len)? else { result.push(SourceValue {direct_embedded, ..Default::default()}); continue; };
                // A unique mapping and verified encoding are required. Whitespace
                // may differ in reader extraction; every non-space character must
                // agree in the same order. The source owns the actual spaces.
                let parsed = (|| -> EngineResult<(String,Option<Arc<source_glyphs::BoundText>>,usize)> {
                    let candidate = if let Some(proof) = &run.proof {
                        proof.bind(&encoded)?
                    } else if let Some(font) = &run.standard {
                        font.bind_ligatures(&encoded)?
                    } else {
                        None
                    };
                    // The resource may encode a replacement sequence even when
                    // this operand currently contains only scalar glyphs.
                    let binding=candidate.clone();
                    let charge = binding.as_ref().map_or(0, |bound| {
                        let owned_book = run.standard.as_ref().is_some_and(|font| font.has_declared_widths());
                        bound.retained_bytes() + if owned_book { bound.codebook().retained_bytes() } else { 0 }
                    });
                    if charge > binding_budget {return Err(error());}
                    let mut checked=run.clone();checked.source_encoding=binding.clone();let run=&checked;
                    let value = if let Some(bound)=candidate {bound.encoded().text().to_owned()}else if let Some(proof) = &run.proof {
                        // Bound decoder work before copying and stop decoded UTF-8
                        // output at the same byte limit used by editable text.
                        let code_len = if proof.single_byte() { 1 } else { 2 };
                        let mut value = String::new();
                        for code in encoded.chunks(code_len) {
                            let character = proof.decode(code)?;
                            if value.len() + character.len() > 4096 { return Err(error()); }
                            value.push_str(&character);
                        }
                        value
                    } else if let Some(proof) = &run.standard { proof.decode(&encoded)? }
                        else if !run.embedded && base_font(&run.font) { std::str::from_utf8(&encoded).map_err(|_| error())?.to_owned() }
                        else { return Err(error()); };
                    // Saved paragraph fragments can contain only literal spaces.
                    // Their encoding proof still belongs to the source resource,
                    // even when PDFium returns no visible text for the fragment.
                    let reader_space = |c| c == ' ' || (run.standard.is_some() && c == '\u{a0}');
                    let nominal_spaces = (run.standard.is_some() || run.proof.is_some()) && !value.is_empty()
                        && value.chars().all(reader_space);
                    if !(nominal_spaces || run.allows_source_text(&value))
                        || positioned_text::encoded(run, &value)? != encoded
                        || !value.chars().filter(|&c| !reader_space(c))
                            .eq(run.text.chars().filter(|&c| !reader_space(c) && !matches!(c, '\r' | '\n')))
                    { return Err(error()); }
                    if let ("TJ", [Object::Array(values)]) = (op.operator.as_str(), op.operands.as_slice()) {
                        let boundaries = positioned_text::boundaries(run,&value)?;
                        text_show::validate_segments(values, &encoded, &boundaries)?;
                    }
                    Ok((value,binding,charge))
                })().ok();
                let (value,binding)=match parsed {
                    Some((value,binding,charge))=>{
                        binding_budget-=charge;
                        (Some(value),binding)
                    },
                    None=>(None,None),
                };
                let standard = value.as_ref().and(source.standard);
                result.push(SourceValue {text:value, standard, binding, direct_embedded, refused_embedded:false});
            }
            _ => {}
        }
    }
    if result.len() != runs.len() || in_text || !stack.is_empty() { return Err(error()); }
    Ok(result)
}

pub(super) fn selected(bytes: &[u8], runs: &[RunSnapshot], index: usize) -> Option<String> {
    let ordinal = runs.iter().position(|run| run.index == index)?;
    values(bytes, runs).ok()?.get_mut(ordinal)?.take()
}

#[cfg(test)]
mod tests {
    use super::*;
    use lopdf::content::Operation;
    #[test]
    fn excessive_single_show_is_skipped_before_copying_or_decoding() {
        for operator in ["Tj", "'", "\""] {
            let mut values = if operator == "\"" { vec![0.into(), 0.into()] } else { vec![] };
            values.push(Object::string_literal(vec![b'A'; 8193]));
            assert_eq!(operand_bytes(&Operation::new(operator, values), 8192).unwrap(), None);
        }
    }
    #[test]
    fn tj_budget_counts_combined_strings_and_preserves_boundary() {
        let values = vec![Object::string_literal(vec![b'A';4096]), 0.into(), Object::string_literal(vec![b'B';4096])];
        let op = Operation::new("TJ", vec![Object::Array(values)]);
        assert_eq!(operand_bytes(&op, 8191).unwrap(), None);
        assert_eq!(operand_bytes(&op, 8192).unwrap().unwrap().len(),8192);
    }
}
