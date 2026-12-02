use super::{dict, optional, resolve, Budget};
use crate::{EngineError, EngineResult};
use lopdf::{dictionary, Document, Object};
use std::collections::{BTreeMap, HashSet};

const MAX_PAGES: usize = 100_000;
const MAX_LABEL_BYTES: usize = 128;
const MAX_TOTAL_BYTES: usize = 1024 * 1024;

fn collect<'a>(
    doc: &'a Document,
    node: &'a Object,
    depth: usize,
    seen: &mut HashSet<lopdf::ObjectId>,
    budget: &mut Budget,
    ranges: &mut BTreeMap<usize, &'a Object>,
) -> Option<()> {
    budget.take(0, depth).ok()?;
    if let Object::Reference(id) = node {
        if !seen.insert(*id) {
            return None;
        }
    }
    let node = dict(doc, node).ok()?;
    match (optional(doc, node, b"Nums").ok()?, optional(doc, node, b"Kids").ok()?) {
        (Some(nums), None) => {
            let pairs = resolve(doc, nums).ok()?.as_array().ok()?;
            if pairs.len() % 2 != 0 || pairs.len() > MAX_PAGES * 2 {
                return None;
            }
            for pair in pairs.chunks_exact(2) {
                budget.take(0, depth).ok()?;
                let index = usize::try_from(resolve(doc, &pair[0]).ok()?.as_i64().ok()?).ok()?;
                if ranges.insert(index, &pair[1]).is_some() {
                    return None;
                }
            }
        }
        (None, Some(kids)) => {
            for child in resolve(doc, kids).ok()?.as_array().ok()? {
                collect(doc, child, depth + 1, seen, budget, ranges)?;
            }
        }
        _ => return None,
    }
    Some(())
}

fn number_suffix(style: &[u8], number: usize) -> Option<String> {
    match style {
        b"" => Some(String::new()),
        b"D" => Some(number.to_string()),
        b"A" | b"a" => {
            let n = number.checked_sub(1)?;
            let repeat = 1 + n / 26;
            if repeat > MAX_LABEL_BYTES {
                return None;
            }
            let base = if style == b"A" { b'A' } else { b'a' };
            Some(char::from(base + (n % 26) as u8).to_string().repeat(repeat))
        }
        b"R" | b"r" => {
            if number / 1000 > MAX_LABEL_BYTES {
                return None;
            }
            let mut remaining = number;
            let mut result = String::new();
            for (value, numeral) in [(1000,"M"), (900,"CM"), (500,"D"), (400,"CD"), (100,"C"),
                (90,"XC"), (50,"L"), (40,"XL"), (10,"X"), (9,"IX"), (5,"V"), (4,"IV"), (1,"I")] {
                for _ in 0..remaining / value { result.push_str(numeral); }
                remaining %= value;
            }
            if style == b"r" { result.make_ascii_lowercase(); }
            Some(result)
        }
        _ => None,
    }
}

/// Source labels are optional reading metadata. A malformed tree leaves the
/// physical page numbering available.
pub(super) fn read(doc: &Document, page_count: usize) -> Option<Vec<Option<String>>> {
    if page_count == 0 || page_count > MAX_PAGES {
        return None;
    }
    let catalog = doc.catalog().ok()?;
    let tree = optional(doc, catalog, b"PageLabels").ok()??;
    let mut ranges = BTreeMap::new();
    collect(doc, tree, 0, &mut HashSet::new(), &mut Budget::default(), &mut ranges)?;
    let mut labels = vec![None; page_count];
    let mut total = 0;
    let mut ranges = ranges.into_iter().peekable();
    while let Some((start, rule)) = ranges.next() {
        if start >= page_count {
            return None;
        }
        let end = ranges.peek().map_or(page_count, |(next, _)| (*next).min(page_count));
        let rule = dict(doc, rule).ok()?;
        let prefix = match optional(doc, rule, b"P").ok()? {
            None => String::new(),
            Some(text) => {
                let text = resolve(doc, text).ok()?;
                if text.as_str().ok()?.len() > MAX_LABEL_BYTES * 2 { return None; }
                lopdf::decode_text_string(text).ok()?
            }
        };
        let style = match optional(doc, rule, b"S").ok()? {
            None => b"".as_slice(),
            Some(style) => resolve(doc, style).ok()?.as_name().ok()?,
        };
        let first = match optional(doc, rule, b"St").ok()? {
            None => 1,
            Some(number) => usize::try_from(resolve(doc, number).ok()?.as_i64().ok()?).ok()?,
        };
        if first == 0 {
            return None;
        }
        for (index, label) in labels.iter_mut().enumerate().take(end).skip(start) {
            let suffix = number_suffix(style, first.checked_add(index-start)?)?;
            let text = format!("{prefix}{suffix}");
            if text.len() > MAX_LABEL_BYTES || text.chars().any(char::is_control) {
                return None;
            }
            total += text.len();
            if total > MAX_TOTAL_BYTES { return None; }
            // An explicit blank label must remain distinct from an unlabeled
            // page, which receives the output page number during composition.
            *label = Some(text);
        }
    }
    labels.iter().any(Option::is_some).then_some(labels)
}

/// Imported output has its own physical page order. Store explicit labels as
/// text, with decimal rules for spans that did not have a source label.
pub(crate) fn write_output(
    doc: &mut Document,
    labels: &[Option<&str>],
    check: &mut impl FnMut() -> EngineResult<()>,
) -> EngineResult<bool> {
    if !labels.iter().any(Option::is_some) {
        return Ok(false);
    }
    let mut rules = Vec::new();
    let mut total = 0;
    for (index, label) in labels.iter().enumerate() {
        check()?;
        total += label.map_or_else(|| (index + 1).to_string().len(), str::len);
        if total > MAX_TOTAL_BYTES {
            return Err(EngineError::InvalidRequest("Combined PDF page labels exceed the supported size.".into()));
        }
        if index > 0 && *label == labels[index - 1] {
            continue;
        }
        let rule = match label {
            Some(text) => dictionary! {"P"=>lopdf::text_string(text)},
            None => dictionary! {"S"=>"D","St"=>(index + 1) as i64},
        };
        rules.extend([Object::Integer(index as i64), Object::Dictionary(rule)]);
    }
    doc.catalog_mut().map_err(|error| EngineError::InvalidRequest(error.to_string()))?
        .set("PageLabels", dictionary! {"Nums"=>rules});
    Ok(true)
}
