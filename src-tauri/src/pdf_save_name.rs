//! Filename suggestions for the native PDF Save dialog.

pub(crate) fn pdf_save_name(document_name: Option<&str>, purpose: &str) -> String {
    let name = document_name.unwrap_or_default().trim();
    let stem = match name.rsplit_once('.') {
        Some((stem, extension)) if extension.eq_ignore_ascii_case("pdf") => stem,
        _ => name,
    };
    // Treat the display name as text. It must never select a directory or stream.
    let cleaned: String = stem
        .chars()
        .filter(|character| {
            !character.is_control()
                && !matches!(character, '\u{200e}' | '\u{200f}' | '\u{202a}'..='\u{202e}' | '\u{2066}'..='\u{2069}')
        })
        .take(96)
        .map(|character| {
            if matches!(character, '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*') {
                '_'
            } else {
                character
            }
        })
        .collect();
    let stem = cleaned.trim_matches(|character: char| character.is_whitespace() || character == '.');
    if stem.is_empty() {
        return format!("Folio {purpose}.pdf");
    }
    let device = stem.split('.').next().unwrap_or_default().trim_end().to_ascii_uppercase();
    let numbered_device = device.strip_prefix("COM").or_else(|| device.strip_prefix("LPT"))
        .is_some_and(|number| matches!(number, "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "¹" | "²" | "³"));
    let prefix = if matches!(device.as_str(), "CON" | "PRN" | "AUX" | "NUL" | "CONIN$" | "CONOUT$") || numbered_device {
        "Folio "
    } else {
        ""
    };
    format!("{prefix}{stem} - {purpose}.pdf")
}

#[cfg(test)]
mod tests {
    use super::pdf_save_name;

    #[test]
    fn retains_readable_unicode_and_gives_each_copy_a_pdf_extension() {
        assert_eq!(pdf_save_name(Some(" Quiz Énergie.PDF "), "edited"), "Quiz Énergie - edited.pdf");
        assert_eq!(pdf_save_name(Some("Appendix.v2.pdf"), "flattened"), "Appendix.v2 - flattened.pdf");
        assert_eq!(pdf_save_name(Some("Untitled"), "protected"), "Untitled - protected.pdf");
        assert_eq!(pdf_save_name(None, "edited"), "Folio edited.pdf");
    }

    #[test]
    fn removes_path_syntax_controls_and_device_names() {
        assert_eq!(pdf_save_name(Some("C:\\Drafts/A:1\u{202e}\0.pdf"), "edited"), "C__Drafts_A_1 - edited.pdf");
        assert_eq!(pdf_save_name(Some("con.old.pdf"), "edited"), "Folio con.old - edited.pdf");
        assert_eq!(pdf_save_name(Some("LPT².old.pdf"), "edited"), "Folio LPT².old - edited.pdf");
        assert_eq!(pdf_save_name(Some(". .pdf"), "edited"), "Folio edited.pdf");
    }

    #[test]
    fn bounds_utf16_length_for_supplementary_characters() {
        let long = format!("{}.pdf", "🧾".repeat(300));
        let truncated = pdf_save_name(Some(&long), "flattened");
        assert_eq!(truncated, format!("{} - flattened.pdf", "🧾".repeat(96)));
        assert!(truncated.encode_utf16().count() < 255);
    }
}
