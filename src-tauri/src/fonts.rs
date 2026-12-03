use crate::{EngineError, EngineResult};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::collections::{BTreeMap, BTreeSet};
use std::io::Read;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex, MutexGuard};

const MAX_FONT_BYTES: usize = 16 * 1024 * 1024;
const MAX_TOTAL_BYTES: usize = 128 * 1024 * 1024;
const MAX_FONTS: usize = 64;

fn invalid(message: impl Into<String>) -> EngineError {
    EngineError::InvalidRequest(message.into())
}

fn digest(bytes: &[u8]) -> String {
    Sha256::digest(bytes)
        .iter()
        .map(|byte| format!("{byte:02x}"))
        .collect()
}

// Deliberately unshaped BMP text. Combining marks, bidi controls, joiners,
// variation selectors and scripts requiring shaping are excluded even when a
// font provides their glyphs. Newlines are handled separately as line breaks.
pub(crate) fn allowed_character(character: char) -> bool {
    matches!(character as u32,
        0x20..=0x7e | 0xa0..=0xac | 0xae..=0x2ff | 0x370..=0x482 | 0x48a..=0x52f |
        0x1d00..=0x1dbf | 0x1e00..=0x1fff | 0x2000..=0x200a |
        0x2010..=0x2027 | 0x202f..=0x205e | 0x2070..=0x20cf |
        0x2100..=0x2bff | 0x2c60..=0x2c7f | 0xa640..=0xa66e |
        0xa673 | 0xa67e..=0xa69d | 0xa720..=0xa7ff | 0xab30..=0xab6f)
}

pub(crate) fn checked_face(bytes: &[u8]) -> EngineResult<ttf_parser::Face<'_>> {
    if bytes.len() > MAX_FONT_BYTES {
        return Err(invalid("A font file cannot exceed 16 MiB."));
    }
    if bytes.starts_with(b"ttcf") {
        return Err(invalid("Font collections (TTC/OTC) are not supported. Choose a standalone TTF or TrueType-outline OTF font."));
    }
    let raw = ttf_parser::RawFace::parse(bytes, 0)
        .map_err(|_| invalid("This file is not a valid standalone TrueType or OpenType font."))?;
    let table = |tag| raw.table(ttf_parser::Tag::from_bytes(tag));
    if table(b"CFF ").is_some() || table(b"CFF2").is_some() {
        return Err(invalid(
            "CFF-outline fonts are not supported. Choose a TrueType-outline font.",
        ));
    }
    if table(b"fvar").is_some() || table(b"gvar").is_some() {
        return Err(invalid(
            "Variable fonts are not supported. Choose a static font face.",
        ));
    }
    if [b"COLR", b"CPAL", b"CBDT", b"CBLC", b"sbix", b"SVG "]
        .iter()
        .any(|tag| table(*tag).is_some())
    {
        return Err(invalid(
            "Color fonts are not supported. Choose a static monochrome TrueType font.",
        ));
    }
    let face = ttf_parser::Face::parse(bytes, 0)
        .map_err(|_| invalid("The font has malformed or missing required tables."))?;
    if face.tables().glyf.is_none() || face.tables().hmtx.is_none() || face.tables().cmap.is_none()
    {
        return Err(invalid("The font must contain valid TrueType outlines, character mappings, and horizontal metrics."));
    }
    // Interpret every permission bit conservatively, including old OS/2
    // versions whose parsers sometimes ignore bitmap-only/no-subsetting bits.
    let os2 = table(b"OS/2")
        .filter(|table| table.len() >= 10)
        .ok_or_else(|| invalid("Font embedding permissions could not be verified."))?;
    let flags = u16::from_be_bytes([os2[8], os2[9]]);
    if flags & 0x0002 != 0 {
        return Err(invalid(
            "This font prohibits embedding (restricted license permissions).",
        ));
    }
    if flags & 0x0004 != 0 {
        return Err(invalid(
            "This font permits preview/print embedding only; editable embedding is required.",
        ));
    }
    if flags & 0x0200 != 0 {
        return Err(invalid(
            "This font permits bitmap-only embedding; outline embedding is required.",
        ));
    }
    if flags & !0x030e != 0 || face.tables().os2.is_none() {
        return Err(invalid(
            "Font embedding permissions are malformed or unsupported.",
        ));
    }
    // Installable/editable faces with no-subsetting are accepted because the
    // complete immutable program is retained and embedded by the PDF writer.
    Ok(face)
}

pub(crate) fn bounded_cmap_coverage(data: &[u8]) -> EngineResult<()> {
    let bad = || invalid("Font cmap coverage exceeds its work limit or is malformed.");
    let u16_at = |i: usize| {
        data.get(i..i + 2)
            .map(|b| u16::from_be_bytes([b[0], b[1]]) as usize)
            .ok_or_else(bad)
    };
    let u32_at = |i: usize| {
        data.get(i..i + 4)
            .map(|b| u32::from_be_bytes([b[0], b[1], b[2], b[3]]) as usize)
            .ok_or_else(bad)
    };
    let count = u16_at(2)?;
    if count > 32 {
        return Err(bad());
    }
    let mut work = 0usize;
    let mut linear_groups = 0usize;
    for i in 0..count {
        let offset = u32_at(4 + i * 8 + 4)?;
        match u16_at(offset)? {
            0 => work += 256,
            2 => {
                for j in 0..256 {
                    let key = u16_at(offset + 6 + j * 2)?;
                    if key % 8 != 0 {
                        return Err(bad());
                    }
                    let first = u16_at(offset + 518 + key)?;
                    let count = u16_at(offset + 520 + key)?;
                    if first + count > 256 {
                        return Err(bad());
                    }
                }
                work += 65536;
            }
            4 => {
                let n = u16_at(offset + 6)? / 2;
                for j in 0..n {
                    let end = u16_at(offset + 14 + j * 2)?;
                    let start = u16_at(offset + 16 + n * 2 + j * 2)?;
                    if end < start {
                        return Err(bad());
                    }
                    work = work.saturating_add(end - start + 1);
                    if work > 2_000_000 {
                        return Err(bad());
                    }
                }
            }
            6 => work += u16_at(offset + 8)?,
            10 => {
                let start = u32_at(offset + 12)?;
                let count = u32_at(offset + 16)?;
                if start > 0x10ffff || count > 0x110000 - start {
                    return Err(bad());
                }
                work = work.saturating_add(count);
            }
            12 | 13 => {
                let n = u32_at(offset + 12)?;
                if u16_at(offset)? == 13 {
                    linear_groups = linear_groups.saturating_add(n);
                }
                if linear_groups > 64 {
                    return Err(bad());
                }
                if n > data.len() / 12 {
                    return Err(bad());
                }
                for j in 0..n {
                    let start = u32_at(offset + 16 + j * 12)?;
                    let end = u32_at(offset + 20 + j * 12)?;
                    if end < start || end > 0x10ffff {
                        return Err(bad());
                    }
                    work = work.saturating_add(end - start + 1);
                    if work > 2_000_000 {
                        return Err(bad());
                    }
                }
            }
            _ => {}
        }
        if work > 2_000_000 {
            return Err(bad());
        }
    }
    if (work + 45_000).saturating_mul(linear_groups) > 4_000_000 {
        return Err(bad());
    }
    Ok(())
}

/// Informational name only: never use this value as proof of font identity or
/// support. Bound decoding and exclude controls that can spoof or break labels.
pub(crate) fn font_display_name(face: &ttf_parser::Face<'_>) -> Option<String> {
    for english in [true, false] {
        for name in face.names().into_iter().take(4096) {
            if name.name_id == ttf_parser::name_id::FULL_NAME
                && (!english || name.language_id == 0x0409)
                && name.name.len() <= 1024
                // to_string decodes UTF-16 only, but silently drops an odd
                // trailing byte. Reject incomplete code units before decoding.
                && name.name.len() % 2 == 0
            {
                if let Some(value) = name.to_string().filter(|value| {
                    !value.trim().is_empty() && value.len()<=1024 && value.chars().count()<=256
                        && !value.chars().any(|c|c.is_control() || matches!(c as u32,0x061c|0x200b..=0x200f|0x202a..=0x202e|0x2060..=0x2069|0xfeff))
                }) {
                    return Some(value.trim().to_owned());
                }
            }
        }
    }
    None
}
fn display_name(face: &ttf_parser::Face<'_>) -> String {
    font_display_name(face).unwrap_or_else(|| "Imported font".into())
}

#[cfg(test)]
mod font_label_tests {
    use super::*;
    #[test]
    fn unusable_embedded_full_names_fall_back_without_rejecting_the_font() {
        let original = std::fs::read(
            PathBuf::from(env!("CARGO_MANIFEST_DIR"))
                .join("../tests/fixtures/corpus/fonts/DejaVuSerif.ttf"),
        )
        .unwrap();
        assert_eq!(
            display_name(&checked_face(&original).unwrap()),
            "DejaVu Serif"
        );
        // Include an unpaired UTF-16 surrogate: a malformed label must not
        // invalidate an otherwise usable font program.
        for character in [0x000a_u16, 0x202e, 0x2066, 0xd800] {
            let mut bytes = original.clone();
            let count = u16::from_be_bytes(bytes[4..6].try_into().unwrap()) as usize;
            let entry = (0..count)
                .map(|i| 12 + i * 16)
                .find(|i| &bytes[*i..*i + 4] == b"name")
                .unwrap();
            let table =
                u32::from_be_bytes(bytes[entry + 8..entry + 12].try_into().unwrap()) as usize;
            let records =
                u16::from_be_bytes(bytes[table + 2..table + 4].try_into().unwrap()) as usize;
            let strings = table
                + u16::from_be_bytes(bytes[table + 4..table + 6].try_into().unwrap()) as usize;
            for i in 0..records {
                let at = table + 6 + i * 12;
                if u16::from_be_bytes(bytes[at + 6..at + 8].try_into().unwrap())
                    != ttf_parser::name_id::FULL_NAME
                {
                    continue;
                }
                let length =
                    u16::from_be_bytes(bytes[at + 8..at + 10].try_into().unwrap()) as usize;
                let offset = strings
                    + u16::from_be_bytes(bytes[at + 10..at + 12].try_into().unwrap()) as usize;
                if length >= 2 {
                    bytes[offset..offset + 2].copy_from_slice(&character.to_be_bytes());
                }
            }
            let face = checked_face(&bytes).unwrap();
            assert_eq!(
                display_name(&face),
                "Imported font",
                "control U+{character:04X} is not a usable font label"
            );
        }
    }

    #[test]
    fn missing_blank_and_localized_names_keep_font_admission_unchanged() {
        let original = std::fs::read(
            PathBuf::from(env!("CARGO_MANIFEST_DIR"))
                .join("../tests/fixtures/corpus/fonts/DejaVuSerif.ttf"),
        )
        .unwrap();
        for mode in ["missing", "blank", "localized", "odd", "odd-with-fallback"] {
            let mut bytes = original.clone();
            let count = u16::from_be_bytes(bytes[4..6].try_into().unwrap()) as usize;
            let entry = (0..count)
                .map(|i| 12 + i * 16)
                .find(|i| &bytes[*i..*i + 4] == b"name")
                .unwrap();
            let table =
                u32::from_be_bytes(bytes[entry + 8..entry + 12].try_into().unwrap()) as usize;
            let records =
                u16::from_be_bytes(bytes[table + 2..table + 4].try_into().unwrap()) as usize;
            let strings = table
                + u16::from_be_bytes(bytes[table + 4..table + 6].try_into().unwrap()) as usize;
            for i in 0..records {
                let at = table + 6 + i * 12;
                if mode == "odd-with-fallback"
                    && u16::from_be_bytes(bytes[at..at + 2].try_into().unwrap()) == 3
                    && u16::from_be_bytes(bytes[at + 6..at + 8].try_into().unwrap())
                        == ttf_parser::name_id::FAMILY
                {
                    bytes[at + 6..at + 8]
                        .copy_from_slice(&ttf_parser::name_id::FULL_NAME.to_be_bytes());
                    bytes[at + 4..at + 6].copy_from_slice(&0x0411_u16.to_be_bytes());
                    continue;
                }
                if u16::from_be_bytes(bytes[at + 6..at + 8].try_into().unwrap())
                    != ttf_parser::name_id::FULL_NAME
                {
                    continue;
                }
                match mode {
                    "missing" => bytes[at + 6..at + 8].copy_from_slice(&255_u16.to_be_bytes()),
                    "localized" => bytes[at + 4..at + 6].copy_from_slice(&0x0411_u16.to_be_bytes()),
                    "odd" | "odd-with-fallback" => {
                        let length = u16::from_be_bytes(bytes[at + 8..at + 10].try_into().unwrap());
                        bytes[at + 8..at + 10].copy_from_slice(&(length - 1).to_be_bytes());
                    }
                    _ => {
                        let length =
                            u16::from_be_bytes(bytes[at + 8..at + 10].try_into().unwrap()) as usize;
                        let offset = strings
                            + u16::from_be_bytes(bytes[at + 10..at + 12].try_into().unwrap())
                                as usize;
                        for pair in bytes[offset..offset + length].chunks_exact_mut(2) {
                            pair.copy_from_slice(&0x20_u16.to_be_bytes());
                        }
                    }
                }
            }
            let face = checked_face(&bytes).unwrap();
            assert_eq!(
                font_display_name(&face).as_deref(),
                if mode == "localized" || mode == "odd-with-fallback" {
                    Some("DejaVu Serif")
                } else {
                    None
                },
                "{mode}"
            );
            assert!(face.glyph_index('A').is_some());
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct FontInfo {
    pub id: String,
    pub name: String,
    pub weight: u16,
    pub italic: bool,
    pub coverage: Vec<[u32; 2]>,
    #[serde(default)]
    pub shaped_coverage: Vec<[u32; 2]>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InstalledFont {
    pub id: String,
    pub name: String,
    pub supported: bool,
    pub reason: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub covers_sample: Option<bool>,
}

fn unshaped_coverage(face: &ttf_parser::Face<'_>) -> Vec<[u32; 2]> {
    let mut coverage: Vec<[u32; 2]> = Vec::new();
    for code in 0x20..=0xab6f {
        let Some(character) = char::from_u32(code) else { continue };
        if !allowed_character(character)
            || face.glyph_index(character)
                .is_none_or(|glyph| glyph.0 == 0 || face.glyph_hor_advance(glyph).is_none())
        {
            continue;
        }
        match coverage.last_mut() {
            Some(range) if range[1] + 1 == code => range[1] = code,
            _ => coverage.push([code, code]),
        }
    }
    coverage
}

#[derive(Debug)]
pub struct FontAsset {
    pub info: FontInfo,
    pub bytes: Arc<[u8]>,
}

impl FontAsset {
    pub fn parse(bytes: Vec<u8>) -> EngineResult<Self> {
        Self::parse_profile(bytes, cfg!(feature = "shaped-text"))
    }

    /// Validate an exact font program for the experimental shaping gate. The
    /// legacy coverage metadata and legacy text validation are not widened.
    #[cfg(feature = "shaped-text")]
    pub fn parse_for_shaping(bytes: Vec<u8>) -> EngineResult<Self> {
        Self::parse_profile(bytes, true)
    }

    fn parse_profile(bytes: Vec<u8>, shaping: bool) -> EngineResult<Self> {
        let face = checked_face(&bytes)?;
        // Bound cmap callback work, including malicious overlapping/oversized
        // format 4/12/13 ranges, before enumerating any character coverage.
        bounded_cmap_coverage(
            face.raw_face()
                .table(ttf_parser::Tag::from_bytes(b"cmap"))
                .ok_or_else(|| invalid("Missing font cmap."))?,
        )?;
        let coverage = unshaped_coverage(&face);
        if coverage.is_empty() && !shaping {
            return Err(invalid("This font has no supported Latin, Greek, Cyrillic, punctuation, or symbol characters."));
        }
        let mut codepoints = BTreeSet::new();
        if let Some(cmap) = face.tables().cmap {
            for table in cmap.subtables.into_iter().filter(|t| t.is_unicode()) {
                table.codepoints(|code| {
                    if char::from_u32(code).is_some_and(|c| {
                        !c.is_control()
                            && face
                                .glyph_index(c)
                                .is_some_and(|g| g.0 != 0 && face.glyph_hor_advance(g).is_some())
                    }) {
                        codepoints.insert(code);
                    }
                });
            }
        }
        let mut shaped_coverage: Vec<[u32; 2]> = Vec::new();
        for code in codepoints {
            match shaped_coverage.last_mut() {
                Some(range) if range[1] + 1 == code => range[1] = code,
                _ => shaped_coverage.push([code, code]),
            }
        }
        let info = FontInfo {
            id: digest(&bytes),
            name: display_name(&face),
            weight: face.weight().to_number(),
            italic: face.is_italic() || face.is_oblique(),
            coverage,
            shaped_coverage,
        };
        Ok(Self {
            info,
            bytes: bytes.into(),
        })
    }

    pub fn face(&self) -> EngineResult<ttf_parser::Face<'_>> {
        ttf_parser::Face::parse(&self.bytes, 0)
            .map_err(|_| invalid("The registered font could not be parsed."))
    }

    pub fn validate_text(&self, text: &str) -> EngineResult<()> {
        let face = self.face()?;
        for character in text.chars().filter(|&character| character != '\n') {
            self.checked_glyph(&face, character)?;
        }
        Ok(())
    }

    fn checked_glyph(
        &self,
        face: &ttf_parser::Face<'_>,
        character: char,
    ) -> EngineResult<ttf_parser::GlyphId> {
        if !allowed_character(character) {
            return Err(invalid(format!("Character U+{:04X} requires unsupported shaping or is a control/combining character. Use unshaped BMP Latin, Greek, Cyrillic, punctuation, or symbols.", character as u32)));
        }
        face.glyph_index(character)
            .filter(|glyph| glyph.0 != 0 && face.glyph_hor_advance(*glyph).is_some())
            .ok_or_else(|| {
                invalid(format!(
                    "{} has no glyph for U+{:04X} ({character}).",
                    self.info.name, character as u32
                ))
            })
    }

    pub fn glyph_id(&self, character: char) -> EngineResult<u16> {
        Ok(self.checked_glyph(&self.face()?, character)?.0)
    }

    pub fn advance(&self, character: char) -> EngineResult<f32> {
        let face = self.face()?;
        let glyph = self.checked_glyph(&face, character)?;
        Ok(face
            .glyph_hor_advance(glyph)
            .ok_or_else(|| invalid("The glyph has no horizontal metrics."))? as f32
            / face.units_per_em() as f32)
    }
}

#[derive(Debug, Default)]
pub struct FontRegistry {
    state: Mutex<RegistryState>,
}

#[derive(Debug, Default)]
struct RegistryState {
    assets: BTreeMap<String, Arc<FontAsset>>,
    registrations: BTreeMap<String, Arc<()>>,
    bytes: usize,
    catalog: Option<BTreeMap<String, CatalogEntry>>,
}

#[path="font_imports.rs"]
mod imports;

#[cfg(target_os = "linux")]
#[path = "linux_font_paths.rs"]
mod linux_font_paths;
#[cfg(target_os = "linux")]
use linux_font_paths::installed_paths as installed_font_paths;

/// Recovery owns only imports whose current registration still carries its marker.
pub(crate) struct FontImportScope {
    registry: Arc<FontRegistry>,
    marker: Arc<()>,
    created: Mutex<BTreeSet<String>>,
}

/// A new import may be rolled back only while no later registration has claimed it.
#[derive(Debug)]
pub(crate) struct FontRegistration {
    id: String,
    marker: Arc<()>,
}

#[derive(Debug)]
struct CatalogEntry {
    path: PathBuf,
    info: InstalledFont,
    coverage: Vec<[u32; 2]>,
}

impl FontRegistry {
    pub fn new() -> Self {
        Self::default()
    }

    fn lock(&self) -> EngineResult<MutexGuard<'_, RegistryState>> {
        self.state
            .lock()
            .map_err(|_| invalid("The font registry is unavailable."))
    }

    pub fn register(&self, bytes: Vec<u8>) -> EngineResult<FontInfo> {
        if bytes.len() > MAX_FONT_BYTES {
            return Err(invalid("A font file cannot exceed 16 MiB."));
        }
        let id = digest(&bytes);
        {
            let mut state = self.lock()?;
            if let Some(info) = state.assets.get(&id).map(|asset| asset.info.clone()) {
                state.registrations.insert(id, Arc::new(()));
                return Ok(info);
            }
        }
        let asset = Arc::new(FontAsset::parse(bytes)?);
        self.register_assets(std::slice::from_ref(&asset))?;
        Ok(asset.info.clone())
    }

    pub fn get(&self, id: &str) -> EngineResult<Arc<FontAsset>> {
        self.lock()?
            .assets
            .get(id)
            .cloned()
            .ok_or_else(|| invalid("The requested font is not loaded. Select or import it again."))
    }

    pub fn ids(&self) -> EngineResult<BTreeSet<String>> {
        Ok(self.lock()?.assets.keys().cloned().collect())
    }

    pub fn remove(&self, id: &str) -> EngineResult<()> {
        let mut state = self.lock()?;
        state.registrations.remove(id);
        if let Some(asset) = state.assets.remove(id) {
            state.bytes -= asset.bytes.len();
        }
        Ok(())
    }

    // Caller stages only parsed, verified assets. Check the entire batch before
    // inserting anything so failed PDF imports cannot leave partial resources.
    pub(crate) fn register_assets(
        &self,
        assets: &[Arc<FontAsset>],
    ) -> EngineResult<Vec<FontRegistration>> {
        self.register_assets_scoped(assets, None)
    }

    fn register_assets_scoped(
        &self,
        assets: &[Arc<FontAsset>],
        scope: Option<&FontImportScope>,
    ) -> EngineResult<Vec<FontRegistration>> {
        let mut state = self.lock()?;
        // Always lock registry before scope, including during cleanup.
        let mut owned = scope.map(|scope| scope.created.lock()
            .map_err(|_| invalid("Font import ownership is unavailable."))).transpose()?;
        let added: BTreeMap<_, _> = assets
            .iter()
            .filter(|asset| !state.assets.contains_key(&asset.info.id))
            .map(|asset| (asset.info.id.clone(), asset.clone()))
            .collect();
        if state.assets.len() + added.len() > MAX_FONTS {
            return Err(invalid(
                "At most 64 fonts can be loaded at once. Close documents using other fonts first.",
            ));
        }
        let bytes = added.values().try_fold(state.bytes, |total, asset| {
            if asset.bytes.len() > MAX_FONT_BYTES { return Err(invalid("A font file cannot exceed 16 MiB.")); }
            total.checked_add(asset.bytes.len()).filter(|&total| total <= MAX_TOTAL_BYTES)
                .ok_or_else(|| invalid("Loaded font resources cannot exceed 128 MiB. Close documents using other fonts first."))
        })?;
        let new_ids: BTreeSet<_> = added.keys().cloned().collect();
        let ids: BTreeSet<_> = assets.iter().map(|asset| asset.info.id.clone()).collect();
        if owned.as_ref().is_some_and(|owned| owned.union(&new_ids).count() > MAX_FONTS) {
            return Err(invalid("A recovery font import scope cannot exceed 64 fonts."));
        }
        state.assets.extend(added);
        state.bytes = bytes;
        let mut registrations = Vec::new();
        for id in ids {
            if let (Some(scope), Some(owned)) = (scope, owned.as_mut()) {
                if new_ids.contains(&id) {
                    owned.insert(id.clone());
                    state.registrations.insert(id, scope.marker.clone());
                } else if !state.registrations.get(&id)
                    .is_some_and(|marker| Arc::ptr_eq(marker, &scope.marker)) {
                    // Borrowing is an external claim, never acquisition. A later
                    // same-scope use cannot undo a registration by another caller.
                    state.registrations.insert(id, Arc::new(()));
                }
                continue;
            }
            let marker = Arc::new(());
            if new_ids.contains(&id) {
                registrations.push(FontRegistration {
                    id: id.clone(),
                    marker: marker.clone(),
                });
            }
            state.registrations.insert(id, marker);
        }
        Ok(registrations)
    }

    pub(crate) fn rollback_imports(&self, registrations: &[FontRegistration]) -> EngineResult<()> {
        let mut state = self.lock()?;
        for registration in registrations {
            if state
                .registrations
                .get(&registration.id)
                .is_some_and(|marker| Arc::ptr_eq(marker, &registration.marker))
            {
                state.registrations.remove(&registration.id);
                if let Some(asset) = state.assets.remove(&registration.id) {
                    state.bytes -= asset.bytes.len();
                }
            }
        }
        Ok(())
    }

    fn ensure_catalog(&self) -> EngineResult<()> {
        if self.lock()?.catalog.is_none() {
            let catalog = discover_fonts();
            self.lock()?.catalog.get_or_insert(catalog);
        }
        Ok(())
    }

    pub fn list_installed(&self) -> EngineResult<Vec<InstalledFont>> {
        self.list_installed_for_sample(None)
    }

    pub fn list_installed_for_sample(&self, sample: Option<&str>) -> EngineResult<Vec<InstalledFont>> {
        if sample.is_some_and(|text| text.len() > 4096) {
            return Err(invalid("Font coverage samples cannot exceed 4096 UTF-8 bytes."));
        }
        let required = sample.filter(|text| !text.is_empty()).map(|text| {
            text.chars().filter(|&ch| ch != '\n').map(u32::from).collect::<BTreeSet<_>>()
        });
        self.ensure_catalog()?;
        let mut result: Vec<_> = self
            .lock()?
            .catalog
            .as_ref()
            .unwrap()
            .values()
            .map(|entry| {
                let mut info = entry.info.clone();
                if info.supported {
                    info.covers_sample = required.as_ref().map(|codes| codes.iter().all(|code| {
                        let index = entry.coverage.partition_point(|range| range[1] < *code);
                        entry.coverage.get(index).is_some_and(|range| range[0] <= *code)
                    }));
                }
                info
            })
            .collect();
        result.sort_by(|a, b| {
            a.name
                .to_lowercase()
                .cmp(&b.name.to_lowercase())
                .then(a.id.cmp(&b.id))
        });
        Ok(result)
    }

    pub fn load_installed(&self, id: &str) -> EngineResult<FontInfo> {
        self.ensure_catalog()?;
        let path = self
            .lock()?
            .catalog
            .as_ref()
            .unwrap()
            .get(id)
            .map(|entry| entry.path.clone())
            .ok_or_else(|| {
                invalid("The selected installed font was not found in the font catalog.")
            })?;
        self.register(read_font(&path)?)
    }

    pub(crate) fn rediscover_installed(&self, expected_digest: &str) -> EngineResult<FontInfo> {
        if expected_digest.len() != 64
            || !expected_digest.bytes().all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b))
        {
            return Err(invalid("Invalid substitute font digest."));
        }
        // Discover again so a relocated font or a retry after reinstall works.
        // Compare and register the same buffer even if the file changes again.
        for path in installed_font_paths() {
            if let Ok(bytes) = read_font(&path) {
                if digest(&bytes) == expected_digest {
                    return self.register(bytes);
                }
            }
        }
        Err(invalid("The exact substitute font is unavailable or has changed."))
    }
}

fn read_font(path: &Path) -> EngineResult<Vec<u8>> {
    let file = std::fs::File::open(path).map_err(|error| EngineError::Io(error.to_string()))?;
    if file
        .metadata()
        .map_err(|error| EngineError::Io(error.to_string()))?
        .len()
        > MAX_FONT_BYTES as u64
    {
        return Err(invalid("A font file cannot exceed 16 MiB."));
    }
    let mut bytes = Vec::new();
    file.take(MAX_FONT_BYTES as u64 + 1)
        .read_to_end(&mut bytes)
        .map_err(|error| EngineError::Io(error.to_string()))?;
    if bytes.len() > MAX_FONT_BYTES {
        return Err(invalid("A font file cannot exceed 16 MiB."));
    }
    Ok(bytes)
}

fn discover_fonts() -> BTreeMap<String, CatalogEntry> {
    installed_font_paths()
        .into_iter()
        .map(|path| {
            #[cfg(target_os = "linux")]
            let path_bytes = path.as_os_str().as_encoded_bytes();
            #[cfg(not(target_os = "linux"))]
            let path_text = path.to_string_lossy();
            #[cfg(not(target_os = "linux"))]
            let path_bytes = path_text.as_bytes();
            let id = format!("installed-{}", digest(path_bytes));
            let inspected = read_font(&path).and_then(|bytes| {
                let face = checked_face(&bytes)?;
                bounded_cmap_coverage(face.raw_face().table(ttf_parser::Tag::from_bytes(b"cmap"))
                    .ok_or_else(|| invalid("Missing font cmap."))?)?;
                Ok((display_name(&face), unshaped_coverage(&face)))
            });
            let (name, reason, coverage) = match inspected {
                Ok((name, coverage)) => (name, None, coverage),
                Err(error) => (
                    path.file_stem()
                        .unwrap_or_default()
                        .to_string_lossy()
                        .into_owned(),
                    Some(error.to_string()),
                    Vec::new(),
                ),
            };
            let info = InstalledFont {
                id: id.clone(),
                name,
                supported: reason.is_none(),
                reason,
                covers_sample: None,
            };
            (id, CatalogEntry { path, info, coverage })
        })
        .collect()
}

#[cfg(not(target_os = "linux"))]
fn installed_font_paths() -> BTreeSet<PathBuf> {
    let windows = PathBuf::from(std::env::var_os("WINDIR").unwrap_or_else(|| "C:/Windows".into()));
    let system_fonts = windows.join("Fonts");
    let mut paths = BTreeSet::new();
    let mut directories = vec![system_fonts.clone()];
    if let Some(local) = std::env::var_os("LOCALAPPDATA") {
        directories.push(PathBuf::from(local).join("Microsoft/Windows/Fonts"));
    }
    for directory in directories {
        if let Ok(entries) = std::fs::read_dir(directory) {
            for entry in entries.flatten() {
                let path = entry.path();
                if path.is_file()
                    && path.extension().is_some_and(|extension| {
                        matches!(
                            extension.to_string_lossy().to_ascii_lowercase().as_str(),
                            "ttf" | "otf" | "ttc" | "otc" | "fon" | "fnt"
                        )
                    })
                {
                    paths.insert(path);
                }
            }
        }
    }
    #[cfg(windows)]
    registered_font_paths(&system_fonts, &mut paths);
    paths
}

#[cfg(windows)]
fn registered_font_paths(system_fonts: &Path, paths: &mut BTreeSet<PathBuf>) {
    use windows_sys::Win32::System::Registry::*;
    let key_name: Vec<u16> = "SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Fonts\0"
        .encode_utf16()
        .collect();
    for hive in [HKEY_LOCAL_MACHINE, HKEY_CURRENT_USER] {
        let mut key = std::ptr::null_mut();
        // Values are read only. Buffers have explicit byte/code-unit bounds;
        // oversized or inaccessible entries are skipped, never interpreted.
        if unsafe { RegOpenKeyExW(hive, key_name.as_ptr(), 0, KEY_READ, &mut key) } != 0 {
            continue;
        }
        for index in 0..16384 {
            let mut name = [0_u16; 16384];
            let mut name_len = name.len() as u32;
            let mut data = [0_u16; 32768];
            let mut data_len = (data.len() * 2) as u32;
            let mut kind = 0;
            let result = unsafe {
                RegEnumValueW(
                    key,
                    index,
                    name.as_mut_ptr(),
                    &mut name_len,
                    std::ptr::null(),
                    &mut kind,
                    data.as_mut_ptr().cast(),
                    &mut data_len,
                )
            };
            if result == windows_sys::Win32::Foundation::ERROR_NO_MORE_ITEMS {
                break;
            }
            if result != 0
                || !matches!(kind, REG_SZ | REG_EXPAND_SZ)
                || data_len as usize > data.len() * 2
                || data_len % 2 != 0
            {
                continue;
            }
            let value = String::from_utf16_lossy(&data[..data_len as usize / 2]);
            let mut value = value.trim_end_matches('\0').to_string();
            if kind == REG_EXPAND_SZ {
                for (name, replacement) in std::env::vars_os() {
                    let token = format!("%{}%", name.to_string_lossy());
                    if let Some(index) = value
                        .as_bytes()
                        .windows(token.len())
                        .position(|part| part.eq_ignore_ascii_case(token.as_bytes()))
                    {
                        value.replace_range(
                            index..index + token.len(),
                            &replacement.to_string_lossy(),
                        );
                        // Environment values are not recursively expanded.
                    }
                }
            }
            if value.is_empty() {
                continue;
            }
            let path = PathBuf::from(value);
            paths.insert(if path.is_absolute() {
                path
            } else {
                system_fonts.join(path)
            });
        }
        unsafe {
            RegCloseKey(key);
        }
    }
}

#[cfg(test)]
mod coverage_budget_tests {
    use super::bounded_cmap_coverage;
    fn cmap(format: u16, size: usize) -> Vec<u8> {
        let mut bytes = vec![0; 12 + size];
        bytes[2..4].copy_from_slice(&1u16.to_be_bytes());
        bytes[8..12].copy_from_slice(&12u32.to_be_bytes());
        bytes[12..14].copy_from_slice(&format.to_be_bytes());
        bytes
    }
    #[test]
    fn inflated_format2_subheader_counts_are_refused_before_callbacks() {
        let mut bytes = cmap(2, 526);
        bytes[12 + 520..12 + 522].copy_from_slice(&256u16.to_be_bytes());
        assert!(bounded_cmap_coverage(&bytes).is_ok());
        bytes[12 + 520..12 + 522].copy_from_slice(&257u16.to_be_bytes());
        assert!(bounded_cmap_coverage(&bytes).is_err());
    }
    #[test]
    fn format13_many_singleton_groups_are_refused_before_linear_lookups() {
        let mut bytes = cmap(13, 16 + 65 * 12);
        bytes[24..28].copy_from_slice(&65u32.to_be_bytes());
        for i in 0..65 {
            let value = (i as u32).to_be_bytes();
            let offset = 28 + i * 12;
            bytes[offset..offset + 4].copy_from_slice(&value);
            bytes[offset + 4..offset + 8].copy_from_slice(&value);
        }
        assert!(bounded_cmap_coverage(&bytes).is_err());
        bytes[24..28].copy_from_slice(&64u32.to_be_bytes());
        assert!(bounded_cmap_coverage(&bytes).is_ok());
        // Few groups still need a bound on coverage-times-linear-lookup work.
        bytes[32..36].copy_from_slice(&100_000u32.to_be_bytes());
        assert!(bounded_cmap_coverage(&bytes).is_err());
    }
}
