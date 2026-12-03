//! Private source-bound single-show font publication; no caller-supplied recipes.
use super::*;
use lopdf::{
    content::{Content, Operation},
    dictionary, Dictionary, Document, Object, Stream, StringFormat,
};

const LIMIT: usize = 16 * 1024 * 1024;
fn bad() -> EngineError {
    invalid("The selected text cannot preserve its source font and positioning.")
}
fn number(value: &Object) -> EngineResult<f32> {
    value
        .as_float()
        .ok()
        .filter(|v| v.is_finite() && v.abs() <= 1_000_000.)
        .ok_or_else(bad)
}
#[derive(Clone, Copy)]
enum FontMode {
    Original,
    Substitute,
}
fn spacing(value: &Object, mode: FontMode) -> EngineResult<f32> {
    match mode {
        // Retained state may be reset before use, or Tw may remain dormant
        // without code32. Preserve finite values; visible geometry and any
        // generated cursor correction are still validated independently.
        FontMode::Original => value
            .as_float()
            .ok()
            .filter(|v| v.is_finite())
            .ok_or_else(bad),
        FontMode::Substitute => number(value),
    }
}
fn scalar(op: &Operation, mode: FontMode) -> EngineResult<f32> {
    if op.operands.len() != 1 {
        return Err(bad());
    }
    spacing(&op.operands[0], mode)
}
fn equal(a: &[Operation], b: &[Operation]) -> bool {
    a.len() == b.len()
        && a.iter()
            .zip(b)
            .all(|(a, b)| a.operator == b.operator && a.operands == b.operands)
}
#[derive(Clone, Default)]
struct State {
    font: Option<Vec<Object>>,
    character: f32,
    word: f32,
}
struct Mapped {
    pdf: Document,
    page: lopdf::ObjectId,
    resources: Dictionary,
    fonts: Dictionary,
    ops: Vec<Operation>,
    shows: Vec<(usize, State)>,
    index: usize,
    ordinal: usize,
    state: State,
    encoded: Vec<u8>,
}
fn page_map(bytes: &[u8], runs: &[RunSnapshot], mode: FontMode) -> EngineResult<Mapped> {
    let pdf = Document::load_mem_with_options(
        bytes,
        lopdf::LoadOptions::with_max_decompressed_size(LIMIT),
    )
    .map_err(|_| bad())?;
    let pages = pdf.get_pages();
    if pages.len() != 1 {
        return Err(bad());
    }
    let page = *pages.values().next().unwrap();
    let data = pdf
        .get_page_content_with_limit(page, LIMIT)
        .map_err(|_| bad())?;
    let ops = Content::decode_strict(&data).map_err(|_| bad())?.operations;
    if ops.len() > 100_000 {
        return Err(bad());
    }
    let mut current = page;
    let mut resources = None;
    for _ in 0..64 {
        let node = pdf.get_dictionary(current).map_err(|_| bad())?;
        if let Ok(value) = node.get(b"Resources") {
            resources = Some(
                pdf.dereference(value)
                    .and_then(|(_, v)| v.as_dict())
                    .map_err(|_| bad())?
                    .clone(),
            );
            break;
        }
        current = node
            .get(b"Parent")
            .and_then(Object::as_reference)
            .map_err(|_| bad())?;
    }
    let resources = resources.ok_or_else(bad)?;
    let fonts = pdf
        .dereference(resources.get(b"Font").map_err(|_| bad())?)
        .and_then(|(_, v)| v.as_dict())
        .map_err(|_| bad())?
        .clone();
    let mut state = State::default();
    let mut stack = Vec::new();
    let mut inside = false;
    let mut shows = Vec::new();
    for (index, op) in ops.iter().enumerate() {
        match op.operator.as_str() {
            "q" => {
                if stack.len() >= 64 {
                    return Err(bad());
                }
                stack.push(state.clone());
            }
            "Q" => state = stack.pop().ok_or_else(bad)?,
            "BT" => {
                if inside {
                    return Err(bad());
                }
                inside = true;
            }
            "ET" => {
                if !inside {
                    return Err(bad());
                }
                inside = false;
            }
            "Tf" => {
                if op.operands.len() != 2 || op.operands[0].as_name().is_err() {
                    return Err(bad());
                }
                let size = number(&op.operands[1])?;
                if size <= 0. || size > 10_000. {
                    return Err(bad());
                }
                state.font = Some(op.operands.clone());
            }
            "Tc" => state.character = scalar(op, mode)?,
            "Tw" => state.word = scalar(op, mode)?,
            "Tj" | "TJ" | "'" | "\"" => {
                if !inside {
                    return Err(bad());
                }
                if positioned_text::cursor_only(op) {
                    continue;
                }
                if op.operator == "\"" {
                    if op.operands.len() != 3 {
                        return Err(bad());
                    }
                    state.word = spacing(&op.operands[0], mode)?;
                    state.character = spacing(&op.operands[1], mode)?;
                }
                shows.push((index, state.clone()));
            }
            _ => {}
        }
    }
    if inside || !stack.is_empty() || shows.len() != runs.len() {
        return Err(bad());
    }
    Ok(Mapped {
        pdf,
        page,
        resources,
        fonts,
        ops,
        shows,
        index: 0,
        ordinal: 0,
        state: State::default(),
        encoded: vec![],
    })
}
fn bind(m: &mut Mapped, ordinal: usize, selected: &RunSnapshot) -> EngineResult<()> {
    let (index, state) = m.shows.get(ordinal).cloned().ok_or_else(bad)?;
    let font = state.font.as_ref().ok_or_else(bad)?;
    let resource = m
        .pdf
        .dereference(
            m.fonts
                .get(font[0].as_name().map_err(|_| bad())?)
                .map_err(|_| bad())?,
        )
        .and_then(|(_, v)| v.as_dict())
        .map_err(|_| bad())?;
    if !embedded_font::matches_name(&m.pdf, resource, &selected.font, selected.embedded)
        || (number(&font[1])? - selected.font_size).abs() > EPSILON
    {
        return Err(bad());
    }
    let encoded = positioned_text::encoded(selected, &selected.text)?;
    match (
        m.ops[index].operator.as_str(),
        m.ops[index].operands.as_slice(),
    ) {
        ("Tj" | "'", [v]) | ("\"", [_, _, v]) => {
            if v.as_str().ok() != Some(encoded.as_slice()) {
                return Err(bad());
            }
        }
        ("TJ", [Object::Array(values)]) => {
            let bounds = positioned_text::boundaries(selected,&selected.text)?;
            text_show::validate_segments(values, &encoded, &bounds)?;
        }
        _ => return Err(bad()),
    }
    m.index = index;
    m.ordinal = ordinal;
    m.state = state;
    m.encoded = encoded;
    Ok(())
}
fn map(
    bytes: &[u8],
    selected: &RunSnapshot,
    runs: &[RunSnapshot],
    mode: FontMode,
) -> EngineResult<Mapped> {
    let mut m = page_map(bytes, runs, mode)?;
    let ordinal = runs
        .iter()
        .position(|r| r.index == selected.index)
        .ok_or_else(bad)?;
    bind(&mut m, ordinal, selected)?;
    Ok(m)
}
pub(super) fn admit_all(
    bytes: &[u8],
    runs: &[RunSnapshot],
    values: &[Option<String>],
) -> EngineResult<Vec<bool>> {
    let mut m = page_map(bytes, runs, FontMode::Substitute)?;
    if m.fonts.len() > 64 {
        return Err(bad());
    }
    Ok(runs
        .iter()
        .enumerate()
        .map(|(ordinal, run)| {
            let source = source_edit_run(run, values.get(ordinal).and_then(|v| v.as_deref()));
            bind(&mut m, ordinal, &source).is_ok()
        })
        .collect())
}
fn gaps(values: &[Object]) -> EngineResult<f64> {
    values
        .iter()
        .filter(|v| v.as_str().is_err())
        .try_fold(0., |sum, v| Ok(sum + f64::from(number(v)?)))
}
fn depends(ops: &[Operation]) -> bool {
    for op in ops {
        match op.operator.as_str() {
            "BT" | "ET" | "Tm" | "Td" | "TD" | "T*" | "'" | "\"" => return false,
            "Tj" | "TJ" if !positioned_text::cursor_only(op) => return true,
            _ => {}
        }
    }
    false
}
fn numeric(value: f64) -> EngineResult<Object> {
    if !value.is_finite() || value.abs() > 1_000_000. {
        return Err(bad());
    }
    Ok(Object::Real(value as f32))
}
fn source_width(run: &RunSnapshot, text: &str) -> EngineResult<f64> {
    if let Some(bound)=&run.source_encoding {return bound.replace(text).map(|text|f64::from(text.advance())).map_err(invalid);}
    if let Some(proof) = &run.proof {
        return Ok(f64::from(proof.advance(text)?));
    }
    if let Some(proof) = &run.standard {
        return Ok(f64::from(proof.advance(text)?));
    }
    let font: TextFont =
        serde_json::from_value(serde_json::Value::String(run.font.clone())).map_err(|_| bad())?;
    Ok(f64::from(persistence::text_advance(text, font)?))
}

/// Preserve the surrounding fields and the literal separators of one numeric edit.
pub(super) struct ColumnEdit {
    pub(super) before: std::ops::Range<usize>,
    pub(super) after: std::ops::Range<usize>,
    pub(super) first_glyph: usize,
    spaces_after: usize,
}

impl ColumnEdit {
    pub(super) const FIELD_SPACES: [char; 2] = [' ', '\u{a0}'];

    pub(super) fn find(original: &str, replacement: &str) -> Option<Self> {
        fn fields(value: &str) -> impl Iterator<Item = std::ops::Range<usize>> + '_ {
            value.split("   ").scan(0, |offset, field| {
                let start = *offset + field.len() - field.trim_start_matches(' ').len();
                *offset += field.len() + 3;
                Some(start..start + field.trim_matches(' ').len())
            }).filter(|field| !field.is_empty())
        }
        fn currency_code(value: &str) -> bool {
            matches!(value, "AUD" | "BRL" | "CAD" | "CHF" | "CNY" | "CZK" | "DKK" | "EUR"
                | "GBP" | "HKD" | "HUF" | "INR" | "JPY" | "KRW" | "MXN" | "NOK" | "NZD"
                | "PLN" | "SEK" | "SGD" | "TRY" | "USD" | "ZAR")
        }
        fn ascii_digits(value: &str) -> bool {
            !value.is_empty() && value.bytes().all(|b| b.is_ascii_digit())
        }
        fn numeric_field(mut field: &str) -> bool {
            let spaces = ColumnEdit::FIELD_SPACES;
            if let Some((hours, rest)) = field.split_once(':') {
                return !hours.is_empty() && hours.bytes().all(|b| b.is_ascii_digit())
                    && rest.split(':').enumerate().all(|(i, part)| {
                        i < 2 && part.len() == 2 && part.bytes().all(|b| b.is_ascii_digit())
                            && part.parse::<u8>().is_ok_and(|n| n < 60)
                    });
            }
            if let Some(accounting) = field.strip_prefix('(') {
                let Some(amount) = accounting.strip_suffix(')') else { return false; };
                field = amount.trim_matches(spaces);
            }
            const SIGNS: [char; 3] = ['+', '-', '−'];
            const CURRENCIES: [char; 5] = ['$', '€', '£', '¥', '¢'];
            let signed = field.strip_prefix(SIGNS);
            field = signed.unwrap_or(field).trim_start_matches(spaces);
            let prefix = field.strip_prefix(CURRENCIES).or_else(|| {
                field.split_once(spaces).filter(|(code, _)| currency_code(code)).map(|(_, amount)| amount)
            });
            field = if let Some(amount) = prefix {
                let amount = amount.trim_start_matches(spaces);
                let unsigned = if signed.is_none() { amount.strip_prefix(SIGNS).unwrap_or(amount) } else { amount };
                unsigned.trim_start_matches(spaces)
            } else {
                field.strip_suffix(['%', '‰']).or_else(|| field.strip_suffix(CURRENCIES))
                    .or_else(|| field.rsplit_once(spaces).filter(|(_, code)| currency_code(code)).map(|(amount, _)| amount))
                    .unwrap_or(field).trim_end_matches(spaces)
            };
            if let Some((whole, last)) = field.rsplit_once(spaces) {
                let mut groups = whole.split(spaces).filter(|group| !group.is_empty());
                let first = groups.next().unwrap_or_default();
                let (last, fraction) = last.split_once(['.', ','])
                    .map_or((last, None), |(digits, fraction)| (digits, Some(fraction)));
                return first.len() <= 3 && ascii_digits(first)
                    && groups.all(|group| group.len() == 3 && ascii_digits(group))
                    && last.len() == 3 && ascii_digits(last)
                    && fraction.is_none_or(ascii_digits);
            }
            let digits = field.strip_prefix('.').unwrap_or(field);
            digits.as_bytes().first().is_some_and(u8::is_ascii_digit)
                && digits.bytes().all(|b| b.is_ascii_digit() || matches!(b, b'-' | b'.' | b','))
        }
        let mut original_fields = fields(original);
        let mut replacement_fields = fields(replacement);
        let (before, after) = original_fields.by_ref().zip(replacement_fields.by_ref())
            .find(|(a, b)| original[a.clone()] != replacement[b.clone()])?;
        let prefix = &original[..before.start];
        let suffix = &original[before.end..];
        if prefix != &replacement[..after.start] || suffix != &replacement[after.end..]
            || !numeric_field(&original[before.clone()]) || !numeric_field(&replacement[after.clone()])
        {
            return None;
        }
        let has_prefix = !prefix.trim().is_empty();
        let has_suffix = !suffix.trim().is_empty();
        let spaces_after = if has_suffix { suffix.bytes().take_while(|&b| b == b' ').count() } else { 0 };
        if !(has_prefix || has_suffix)
            || (has_prefix && !prefix.ends_with("   "))
            || (has_suffix && spaces_after < 3)
        {
            return None;
        }
        let first_glyph = prefix.chars().filter(|ch| !Self::FIELD_SPACES.contains(ch)).count();
        Some(Self { before, after, first_glyph, spaces_after })
    }

    fn rewrite(
        &self, run: &RunSnapshot, mapped: &Mapped, replacement_text: &str, replacement: &[u8],
        rounding_correction: f64,
    ) -> EngineResult<Option<Operation>> {
        let Some(font) = &run.standard else { return Ok(None); };
        if run.embedded
            || mapped.state.character != 0. || mapped.state.word != 0.
            || run.matrix[0] <= 0. || run.matrix[1] != 0. || run.matrix[2] != 0. || run.matrix[3] <= 0.
        {
            return Ok(None);
        }
        // Each proved nominal-font code decodes to one scalar. UTF-8 ranges
        // locate the fields in the text and scalar offsets locate PDF codes.
        if font.decode(&mapped.encoded)? != run.text || font.decode(replacement)? != replacement_text {
            return Ok(None);
        }

        let previous_field = &run.text[self.before.clone()];
        let replacement_field = &replacement_text[self.after.clone()];
        let field_start = run.text[..self.before.start].chars().count();
        let old_end = field_start + previous_field.chars().count();
        let new_end = field_start + replacement_field.chars().count();
        let units = |text| -> EngineResult<f64> { Ok(f64::from(font.advance(text)?) * 1000.) };
        let delta = units(replacement_field)? - units(previous_field)?;
        let show = &mapped.ops[mapped.index];
        if old_end == new_end && delta.abs() <= 0.01 && rounding_correction == 0. {
            // Keep the original positioning steps for equal-advance changes.
            let operands = match (show.operator.as_str(), show.operands.as_slice()) {
                ("Tj", [_]) => vec![Object::String(replacement.to_vec(), StringFormat::Hexadecimal)],
                ("TJ", [Object::Array(values)]) => vec![Object::Array(positioned_text::rewrite(
                    run, values, &mapped.encoded, replacement, replacement_text,
                )?)],
                _ => return Ok(None),
            };
            return Ok(Some(Operation::new(&show.operator, operands)));
        }

        let source_gap = old_end + 1..=old_end + self.spaces_after;
        let mut old_adjustment = 0.;
        let mut new_adjustments = Vec::new();
        match (show.operator.as_str(), show.operands.as_slice()) {
            ("Tj", [_]) => {}
            ("TJ", [Object::Array(values)]) => {
                let mut cursor = 0;
                for value in values {
                    if let Ok(text) = value.as_str() {
                        cursor += text.len();
                    } else if source_gap.contains(&cursor) {
                        old_adjustment += f64::from(number(value)?);
                    } else if cursor > field_start && cursor <= old_end {
                        // Preserve authored positioning outside the field.
                        // Inside it, font advances alone no longer prove width.
                        return Ok(None);
                    } else {
                        let position = if cursor > old_end {
                            new_end + (cursor - old_end)
                        } else { cursor };
                        new_adjustments.push((position, value.clone()));
                    }
                }
            }
            _ => return Ok(None),
        }

        if self.spaces_after > 0 {
            // Leave one nominal space, including when re-editing an already
            // compressed gap. Other numeric advances are kept in source order.
            let space_width = units(" ")?;
            let max_adjustment = space_width * (self.spaces_after - 1) as f64;
            let adjustment = old_adjustment + delta;
            if adjustment > max_adjustment + 0.01
                || adjustment + rounding_correction > max_adjustment + 0.01
            {
                return Err(EngineError::TableColumnFitUnavailable);
            }
            let adjustment = if adjustment.abs() > 0.01 { adjustment } else { 0. };
            if adjustment != 0. || rounding_correction != 0. {
                let digit_width = units("0")?;
                let count = if adjustment.abs() <= space_width.max(digit_width) + 0.01 {
                    1
                } else if adjustment > 0. && space_width < digit_width {
                    // Concentrate compression in digit-width steps, leaving
                    // more consecutive spaces intact for text extraction.
                    (adjustment / digit_width).round_ties_even() as usize
                } else if adjustment >= 5.5 * space_width
                    && adjustment > 0.8 * self.spaces_after as f64 * space_width
                {
                    // In a nearly exhausted fixed-width gap, spreading the
                    // compression over every space can merge them in readers.
                    (adjustment / (1.25 * space_width)).ceil() as usize
                } else {
                    self.spaces_after
                };
                let count = count.clamp(1, self.spaces_after);
                let first = new_end + self.spaces_after + 1 - count;
                let each = numeric(adjustment / count as f64)?;
                let last = numeric(adjustment - f64::from(number(&each)?) * (count - 1) as f64
                    + rounding_correction)?;
                let at = new_adjustments.partition_point(|(position, _)| *position < first);
                new_adjustments.splice(at..at, (0..count).map(|i| {
                    (first + i, if i + 1 == count { last.clone() } else { each.clone() })
                }));
            }
        }

        let mut operands = Vec::new();
        let mut cursor = 0;
        for (position, adjustment) in new_adjustments {
            if cursor < position {
                operands.push(Object::String(replacement[cursor..position].to_vec(), StringFormat::Hexadecimal));
            }
            operands.push(adjustment);
            cursor = position;
        }
        if cursor < replacement.len() {
            operands.push(Object::String(replacement[cursor..].to_vec(), StringFormat::Hexadecimal));
        }
        Ok(Some(Operation::new("TJ", vec![Object::Array(operands)])))
    }
}
fn utf16(text: &str) -> Vec<u8> {
    text.encode_utf16().flat_map(u16::to_be_bytes).collect()
}
fn inject_spaces(values: Vec<Object>, word: f32, size: f32) -> EngineResult<Vec<Object>> {
    if word == 0. {
        return Ok(values);
    }
    let adjustment = numeric(-f64::from(word) / f64::from(size) * 1000.)?;
    let mut result = Vec::new();
    for value in values {
        if let Object::String(bytes, _) = value {
            if bytes.len() % 2 != 0 {
                return Err(bad());
            }
            let mut start = 0;
            for (i, ch) in bytes.chunks_exact(2).enumerate() {
                if ch == [0, 32] {
                    let end = (i + 1) * 2;
                    result.push(Object::String(
                        bytes[start..end].to_vec(),
                        StringFormat::Hexadecimal,
                    ));
                    result.push(adjustment.clone());
                    start = end;
                }
            }
            if start < bytes.len() {
                result.push(Object::String(
                    bytes[start..].to_vec(),
                    StringFormat::Hexadecimal,
                ));
            }
        } else {
            result.push(value);
        }
    }
    Ok(result)
}

pub(super) struct Plan {
    source: Arc<Vec<Operation>>,
    candidate: Arc<Vec<Operation>>,
    ordinal: usize,
    bytes: Vec<u8>,
    cursor_font_name: Option<String>,
}
impl Plan {
    pub(super) fn cursor_font_name(&self) -> Option<&str> {self.cursor_font_name.as_deref()}
    pub(super) fn matches_source(&self, ops: &[Operation], ordinal: usize) -> bool {
        self.ordinal == ordinal && equal(&self.source, ops)
    }
    pub(super) fn candidate(&self) -> Arc<Vec<Operation>> {
        self.candidate.clone()
    }
    pub(super) fn into_bytes(self) -> Vec<u8> {
        self.bytes
    }
    /// Preserve the original font and show operator, correcting only the cursor
    /// consumed by subsequent relative text. The text line matrix is unchanged.
    pub(super) fn prepare_original(
        bytes: &[u8],
        selected: &RunSnapshot,
        runs: &[RunSnapshot],
        replacement: &str,
    ) -> EngineResult<Self> {
        Self::prepare_original_with_column(bytes, selected, runs, replacement, None)
    }

    pub(super) fn prepare_original_with_column(
        bytes: &[u8],
        selected: &RunSnapshot,
        runs: &[RunSnapshot],
        replacement: &str,
        column: Option<(&ColumnEdit, f64)>,
    ) -> EngineResult<Self> {
        // Outer context planning runs before the transaction's public checks.
        // Bound the input here as well, before mapping or embedded encoding.
        if !selected.allows_source_text(replacement) {
            return Err(bad());
        }
        let mut m = map(bytes, selected, runs, FontMode::Original)?;
        let source = Arc::new(m.ops.clone());
        let original_font = m.state.font.as_ref().ok_or_else(bad)?.clone();
        let size = number(&original_font[1])?;
        let encoded = positioned_text::encoded(selected, replacement)?;
        let old = m.ops[m.index].clone();
        let mut changed = old.clone();
        let (old_gaps, new_gaps) = if let Some((column, rounding_correction)) = column {
            changed = column.rewrite(selected, &m, replacement, &encoded, rounding_correction)?.ok_or_else(bad)?;
            let sum = |op: &Operation| match op.operands.as_slice() {
                [Object::Array(values)] if op.operator == "TJ" => gaps(values),
                _ => Ok(0.),
            };
            (sum(&old)?, sum(&changed)?)
        } else {
            match (old.operator.as_str(), changed.operands.as_mut_slice()) {
                ("Tj" | "'", [v]) | ("\"", [_, _, v]) => {
                    if replacement != selected.text {
                        *v = Object::String(encoded.clone(), StringFormat::Hexadecimal);
                    }
                    (0., 0.)
                }
                ("TJ", [Object::Array(values)]) => {
                    let old_gaps = gaps(values)?;
                    *values = positioned_text::rewrite(selected,values,&m.encoded,&encoded,replacement)?;
                    (old_gaps, gaps(values)?)
                }
                _ => return Err(bad()),
            }
        };
        let end = m.index + 1;
        let source_resource=m.fonts.get(original_font[0].as_name().map_err(|_|bad())?).map_err(|_|bad())?.clone();
        let cursor=if replacement!=selected.text&&depends(&m.ops[end..]) {
            cursor_font::prepare(&m.pdf,&source_resource,selected,&m.encoded,&encoded,replacement,None)?
        }else{None};
        let correction = if replacement != selected.text && depends(&m.ops[end..]) {
            // Tw applies to encoded single-byte code32, never a byte inside a
            // multibyte code. The original font/encoding remain unchanged.
            let spaces = if selected.proof.as_ref().is_none_or(|p| p.single_byte()) {
                encoded.iter().filter(|&&b| b == 32).count() as f64
                    - m.encoded.iter().filter(|&&b| b == 32).count() as f64
            } else {
                0.
            };
            let chars = positioned_text::glyph_count(selected,replacement)? as f64 - positioned_text::glyph_count(selected,&selected.text)? as f64;
            let spacing = chars * f64::from(m.state.character) + spaces * f64::from(m.state.word);
            let width_delta=if let Some(cursor)=&cursor {cursor.width_delta}else{
                (source_width(selected,replacement)?-source_width(selected,&selected.text)?)*1000.
            };
            width_delta
                + spacing / f64::from(size) * 1000.
                - new_gaps
                + old_gaps
        } else {
            0.
        };
        m.ops[m.index] = changed;
        if correction != 0. {
            if m.ops.get(end).is_some_and(positioned_text::cursor_only) {
                let [Object::Array(values)] = m.ops[end].operands.as_mut_slice() else {
                    return Err(bad());
                };
                if let Some(first) = values.first_mut() {
                    *first = numeric(f64::from(number(first)?) + correction)?;
                } else {
                    values.push(numeric(correction)?);
                }
            } else {
                m.ops.insert(
                    end,
                    Operation::new("TJ", vec![Object::Array(vec![numeric(correction)?])]),
                );
            }
        }
        let cursor_font_name=cursor.as_ref().and_then(|c|c.name.clone());
        if let Some(cursor)=cursor.as_ref().filter(|c|c.name.is_some()) {
            let resource=cursor.install(&mut m.pdf,&source_resource)?;
            let mut alias=b"FolioCursorFont".to_vec();
            while m.fonts.has(&alias){alias.push(b'_');if alias.len()>1024{return Err(bad());}}
            m.fonts.set(alias.clone(),resource);
            m.ops.insert(m.index,Operation::new("Tf",vec![Object::Name(alias),original_font[1].clone()]));
            let restore=if m.ops.get(m.index+2).is_some_and(positioned_text::cursor_only){m.index+3}else{m.index+2};
            m.ops.insert(restore,Operation::new("Tf",original_font));
            m.resources.set("Font",m.fonts.clone());
            m.pdf.get_dictionary_mut(m.page).map_err(|_|bad())?.set("Resources",m.resources.clone());
        }
        if m.ops.len() > 100_000 {
            return Err(bad());
        }
        let candidate = Arc::new(m.ops);
        let data = Content {
            operations: (*candidate).clone(),
        }
        .encode()
        .map_err(|_| bad())?;
        if data.len() > LIMIT {
            return Err(bad());
        }
        let content = m.pdf.add_object(Stream::new(dictionary! {}, data));
        m.pdf
            .get_dictionary_mut(m.page)
            .map_err(|_| bad())?
            .set("Contents", content);
        let mut bytes = Vec::new();
        m.pdf.save_to(&mut bytes).map_err(|_| bad())?;
        if bytes.len() as u64 > MAX_SOURCE_BYTES {
            return Err(bad());
        }
        Ok(Self {
            source,
            candidate,
            ordinal: m.ordinal,
            bytes,
            cursor_font_name,
        })
    }
    pub(super) fn prepare(
        bytes: &[u8],
        selected: &RunSnapshot,
        runs: &[RunSnapshot],
        replacement: &str,
        asset: &FontAsset,
    ) -> EngineResult<Self> {
        asset.validate_text(replacement)?;
        if !embedded_font::unshaped(replacement) {
            return Err(bad());
        }
        let mut m = map(bytes, selected, runs, FontMode::Substitute)?;
        // Only substitution searches all aliases for a reusable font. Keeping
        // the source font uses one direct lookup and retains its prior policy.
        if m.fonts.len() > 64 {
            return Err(bad());
        }
        let source = Arc::new(m.ops.clone());
        let original_font = m.state.font.clone().ok_or_else(bad)?;
        let size = number(&original_font[1])?;
        let old = &m.ops[m.index];
        let old_values = match (old.operator.as_str(), old.operands.as_slice()) {
            ("TJ", [Object::Array(values)]) => values.clone(),
            ("Tj" | "'", [v]) | ("\"", [_, _, v]) => vec![v.clone()],
            _ => return Err(bad()),
        };
        let old_boundaries = positioned_text::boundaries(selected,&selected.text)?;
        let new_boundaries = text_show::boundaries(replacement, |ch| Ok(utf16(ch)))?;
        let encoded = utf16(replacement);
        let source_resource=m.fonts.get(original_font[0].as_name().map_err(|_|bad())?).map_err(|_|bad())?.clone();
        let cursor=if depends(&m.ops[m.index+1..]) {
            cursor_font::prepare(&m.pdf,&source_resource,selected,&m.encoded,&encoded,replacement,Some((asset,cursor_font::AssetWidths::Integral)))?
        }else{None};
        let values = if selected.source_encoding.is_some() {text_show::rewrite_clusters(
            &old_values,&m.encoded,&encoded,&old_boundaries,&new_boundaries,
            &positioned_text::logical_boundaries(selected,&selected.text)?,
            &(0..=replacement.chars().count()).collect::<Vec<_>>(),replacement==selected.text,
        )?}else{text_show::rewrite_array(
            &old_values,
            &m.encoded,
            &encoded,
            &old_boundaries,
            &new_boundaries,
            replacement == selected.text,
        )?};
        let single_byte = selected
            .proof
            .as_ref()
            .is_none_or(|proof| proof.single_byte());
        let old_spaces = if single_byte {
            m.encoded.iter().filter(|&&b| b == 32).count()
        } else {
            0
        };
        let word_applies =
            single_byte && positioned_text::encoded(selected, " ").is_ok_and(|v| v == [32]);
        if single_byte && m.state.word != 0. && old_spaces > 0 && !word_applies {
            return Err(bad());
        }
        let values = inject_spaces(values, if word_applies { m.state.word } else { 0. }, size)?;
        let desired_name = format!("Folio{}Paragraph", asset.info.id);
        let mut reuse = None;
        for (name, value) in m.fonts.iter() {
            let Ok((_, resource)) = m.pdf.dereference(value) else {
                continue;
            };
            let Ok(font) = resource.as_dict() else {
                continue;
            };
            if embedded_font::renderer_name(&m.pdf, font).ok().as_deref()
                != Some(desired_name.as_str())
            {
                continue;
            }
            if embedded_font::matches_asset_resource(&m.pdf, font, asset, replacement)? {
                reuse = Some(name.clone());
                break;
            }
        }
        let reused=reuse.is_some();
        let mut alias = if let Some(name) = reuse {
            name
        } else {
            let mut name = b"FolioReplacement".to_vec();
            while m.fonts.has(&name) {
                name.push(b'_');
                if name.len() > 1024 {
                    return Err(bad());
                }
            }
            let font = persistence::install_paragraph_font_resource(&mut m.pdf, asset)?;
            m.fonts.set(name.clone(), font);
            name
        };
        let cursor_font_name=cursor.as_ref().and_then(|c|c.name.clone());
        if let Some(cursor)=cursor.as_ref().filter(|c|c.name.is_some()) {
            let target=m.fonts.get(&alias).map_err(|_|bad())?.clone();
            let adjusted=cursor.install(&mut m.pdf,&target)?;
            if reused {
                alias=b"FolioCursorFont".to_vec();
                while m.fonts.has(&alias){alias.push(b'_');if alias.len()>1024{return Err(bad());}}
            }
            m.fonts.set(alias.clone(),adjusted);
        }
        let mut block = Vec::new();
        if old.operator == "\"" {
            block.push(Operation::new("Tw", vec![old.operands[0].clone()]));
            block.push(Operation::new("Tc", vec![old.operands[1].clone()]));
        }
        if matches!(old.operator.as_str(), "'" | "\"") {
            block.push(Operation::new("T*", vec![]));
        }
        block.push(Operation::new(
            "Tf",
            vec![Object::Name(alias), original_font[1].clone()],
        ));
        block.push(Operation::new("TJ", vec![Object::Array(values.clone())]));
        let mut end = m.index + 1;
        let correction = if depends(&m.ops[end..]) {
            let new_width = replacement
                .chars()
                .try_fold(0f64, |sum, ch| -> EngineResult<f64> {
                    Ok(sum + f64::from((asset.advance(ch)? * 1000.).round() / 1000.))
                })?;
            let chars = replacement.chars().count() as f64 - positioned_text::glyph_count(selected,&selected.text)? as f64;
            let spacing =
                chars * f64::from(m.state.character) - old_spaces as f64 * f64::from(m.state.word);
            let width_delta=if let Some(cursor)=&cursor {cursor.width_delta}else{
                (new_width-source_width(selected,&selected.text)?)*1000.
            };
            width_delta
                + spacing / f64::from(size) * 1000.
                - gaps(&values)?
                + gaps(&old_values)?
        } else {
            0.
        };
        if m.ops.get(end).is_some_and(positioned_text::cursor_only) {
            let mut cursor = m.ops[end].clone();
            end += 1;
            let [Object::Array(ref mut values)] = cursor.operands.as_mut_slice() else {
                return Err(bad());
            };
            if correction != 0. {
                if let Some(first) = values.first_mut() {
                    *first = numeric(f64::from(number(first)?) + correction)?;
                } else {
                    values.push(numeric(correction)?);
                }
            }
            block.push(cursor);
        } else if correction != 0. {
            block.push(Operation::new(
                "TJ",
                vec![Object::Array(vec![numeric(correction)?])],
            ));
        }
        // Replace only adjacent, semantically redundant selections at this show.
        // A previous local restore is reused rather than nested on every edit.
        if m.ops.get(end).is_some_and(|op| op.operator == "Tf") {
            block.push(m.ops[end].clone());
            end += 1;
        } else {
            block.push(Operation::new("Tf", original_font));
        }
        let start = if m.index > 0 && m.ops[m.index - 1].operator == "Tf" {
            m.index - 1
        } else {
            m.index
        };
        m.ops.splice(start..end, block);
        if m.ops.len() > 100_000 {
            return Err(bad());
        }
        let candidate = Arc::new(m.ops);
        let data = Content {
            operations: (*candidate).clone(),
        }
        .encode()
        .map_err(|_| bad())?;
        if data.len() > LIMIT {
            return Err(bad());
        }
        m.resources.set("Font", m.fonts);
        let content = m.pdf.add_object(Stream::new(dictionary! {}, data));
        let page = m.pdf.get_dictionary_mut(m.page).map_err(|_| bad())?;
        page.set("Resources", m.resources);
        page.set("Contents", content);
        let mut bytes = Vec::new();
        m.pdf.save_to(&mut bytes).map_err(|_| bad())?;
        if bytes.len() as u64 > MAX_SOURCE_BYTES {
            return Err(bad());
        }
        Ok(Self {
            source,
            candidate,
            ordinal: m.ordinal,
            bytes,
            cursor_font_name,
        })
    }
}
