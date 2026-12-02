//! Review native notes without rebuilding annotation appearances or popups.
use super::*;
use lopdf::{dictionary, Dictionary, Document, Object, ObjectId, StringFormat};
use serde::{Deserialize, Serialize};

pub(super) const REVIEW_OWNERSHIP: &[u8] = b"FolioNativeReview";
const MAX_SUBJECT_BYTES: usize = 4096;
// PDFium's built-in Text appearance is a square of this size in source units.
const NOTE_ICON_SIZE: f32 = 20.0;
const UPRIGHT_NOTE_FLAGS: i64 = 4 | 8 | 16;

#[cfg(test)]
mod placement_tests {
    use super::*;

    #[test]
    fn new_note_keeps_the_requested_upright_anchor_on_an_already_rotated_page() {
        let mut pdf=Document::with_version("1.7");
        let tree=pdf.new_object_id();
        let page=pdf.add_object(dictionary!{"Type"=>"Page","Parent"=>tree,"Rotate"=>90});
        pdf.objects.insert(tree,dictionary!{"Type"=>"Pages","Count"=>1,"Kids"=>vec![Object::Reference(page)],
            "MediaBox"=>vec![0.into(),0.into(),300.into(),400.into()],"Resources"=>dictionary!{}}.into());
        let root=pdf.add_object(dictionary!{"Type"=>"Catalog","Pages"=>tree});
        pdf.trailer.set("Root",root);
        let bytes=crate::pdf_output::save(&mut pdf).unwrap();
        let request=CreateNativeCommentRequest{page_index:0,position:Point{x:210.,y:80.},
            text:"Upright note".into(),author:None,subject:None,visible_bounds:None,rotation:0};
        let geometry=PageGeometry{left:0.,bottom:0.,right:300.,top:400.,rotation:90};
        let output=load(&create_note(&bytes,&HashMap::new(),&request,geometry,1.).unwrap()).unwrap();
        let notes=read(&output,&HashMap::new()).unwrap();
        assert_eq!(notes.len(),1);
        let note=&notes[0];
        let anchor=geometry.pdf_to_displayed(note.bounds.x,note.bounds.y+note.bounds.height);
        assert_eq!((anchor.x,anchor.y),(210.,80.));
        assert!(note.no_rotate);
        assert!(note.can_change_color);
    }

    #[test]
    fn upright_creation_range_keeps_the_full_icon_within_a_crop_at_every_rotation() {
        let geometry=PageGeometry{left:10.,bottom:30.,right:310.,top:430.,rotation:0};
        let crop=AnnotationRect{x:20.,y:25.,width:70.,height:85.};
        for (rotation, expected) in [
            (0, (20.,25.,70.,90.)),
            (90, (20.,45.,70.,110.)),
            (180, (40.,45.,90.,110.)),
            (270, (40.,25.,90.,90.)),
        ] {
            let range=note_position_range(geometry,rotation,Some(&crop),1.).unwrap().unwrap();
            assert_eq!((range.min_x,range.min_y,range.max_x,range.max_y),expected);
        }
        let unit=2.;
        let scaled_crop=AnnotationRect{x:40.,y:50.,width:140.,height:170.};
        let range=note_position_range(geometry,90,Some(&scaled_crop),unit).unwrap().unwrap().in_points(unit).unwrap();
        assert_eq!((range.min_x,range.min_y,range.max_x,range.max_y),(40.,90.,140.,220.));
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum NativeMarkupKind {
    Highlight,
    Underline,
    Strikeout,
    Squiggly,
}

impl NativeMarkupKind {
    fn from_name(name: &[u8]) -> Option<Self> {
        match name {
            b"Highlight" => Some(Self::Highlight),
            b"Underline" => Some(Self::Underline),
            b"StrikeOut" => Some(Self::Strikeout),
            b"Squiggly" => Some(Self::Squiggly),
            _ => None,
        }
    }
}

fn note_subtype(name: &[u8]) -> bool {
    name == b"Text" || NativeMarkupKind::from_name(name).is_some()
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NativeComment {
    pub page_index: usize,
    pub annotation_index: usize,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub markup: Option<NativeMarkupKind>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub reply_to: Option<usize>,
    #[serde(default)]
    pub can_reply: bool,
    #[serde(skip)]
    thread_root: bool,
    pub text: String,
    pub author: Option<String>,
    pub subject: Option<String>,
    pub bounds: AnnotationRect,
    pub reason: Option<String>,
    pub color: Option<String>,
    pub can_change_color: bool,
    pub delete_reason: Option<String>,
    pub on_page: bool,
    pub hit_bounds: AnnotationRect,
    pub no_rotate: bool,
    #[serde(skip)]
    default_appearance: bool,
}
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct EditNativeCommentRequest {
    pub page_index: usize,
    pub annotation_index: usize,
    pub expected_text: String,
    pub text: String,
    #[serde(default)]
    pub position: Option<Point>,
    #[serde(default)]
    pub color: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub subject: Option<String>,
}
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct DeleteNativeCommentRequest {
    pub page_index: usize,
    pub annotation_index: usize,
    pub expected_text: String,
}
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ReplyNativeCommentRequest {
    pub page_index: usize,
    pub annotation_index: usize,
    pub expected_text: String,
    pub text: String,
    pub author: Option<String>,
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(crate) struct CreateNativeCommentRequest {
    pub page_index: usize,
    pub position: Point,
    pub text: String,
    pub author: Option<String>,
    pub subject: Option<String>,
    #[serde(default)]
    pub visible_bounds: Option<AnnotationRect>,
    #[serde(default)]
    pub rotation: u16,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(crate) struct NativeCommentPlacementRequest {
    pub page_index: usize,
    #[serde(default)]
    pub rotation: u16,
    pub visible_bounds: Option<AnnotationRect>,
}

#[derive(Default, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(crate) struct NativeCommentViewport {
    #[serde(default)]
    rotation: u16,
    visible_bounds: Option<AnnotationRect>,
}

#[derive(Debug, Clone, Copy, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct NativeCommentPositionRange {
    min_x: f32,
    min_y: f32,
    max_x: f32,
    max_y: f32,
}

impl NativeCommentPositionRange {
    fn in_points(mut self, unit: f32) -> EngineResult<Self> {
        self.min_x.scale(unit)?;
        self.max_x.scale(unit)?;
        self.min_y.scale(unit)?;
        self.max_y.scale(unit)?;
        Ok(self)
    }

    fn contains(&self, point: Point) -> bool {
        point.x >= self.min_x && point.x <= self.max_x
            && point.y >= self.min_y && point.y <= self.max_y
    }
}

// Bounds of the rotated icon relative to its upper-left anchor.
fn icon_footprint(rotation: u16, width: f32, height: f32) -> AnnotationRect {
    match rotation {
        0 => AnnotationRect { x: 0., y: 0., width, height },
        90 => AnnotationRect { x: -height, y: 0., width: height, height: width },
        180 => AnnotationRect { x: -width, y: -height, width, height },
        270 => AnnotationRect { x: 0., y: -width, width: height, height: width },
        _ => unreachable!("rotation must be a quarter turn"),
    }
}

fn comment_view_bounds(
    geometry: PageGeometry,
    rotation: u16,
    visible: Option<&AnnotationRect>,
    unit: f32,
) -> EngineResult<AnnotationRect> {
    if !matches!(rotation, 0 | 90 | 180 | 270) {
        return Err(bad("Comment placement rotation must be a quarter turn."));
    }
    let size = geometry.displayed_size();
    let crop = visible.map(|crop| super::page_crop::in_raw(crop, unit)).transpose()?;
    super::page_crop::validate(crop.as_ref(), size.width, size.height, unit.recip())?;
    Ok(match crop {
        Some(crop) => AnnotationRect { width: crop.width.min(size.width - crop.x), height: crop.height.min(size.height - crop.y), ..crop },
        None => AnnotationRect { x: 0., y: 0., width: size.width, height: size.height },
    })
}

fn footprint_position_range(visible: &AnnotationRect, ink: &AnnotationRect) -> NativeCommentPositionRange {
    NativeCommentPositionRange {
        min_x: visible.x - ink.x,
        min_y: visible.y - ink.y,
        max_x: visible.x + visible.width - (ink.width + ink.x),
        max_y: visible.y + visible.height - (ink.height + ink.y),
    }
}

fn note_position_range(geometry: PageGeometry, rotation: u16, visible: Option<&AnnotationRect>, unit: f32)
    -> EngineResult<Option<NativeCommentPositionRange>>
{
    let visible = comment_view_bounds(geometry, rotation, visible, unit)?;
    let ink = icon_footprint((360 - rotation) % 360, NOTE_ICON_SIZE, NOTE_ICON_SIZE);
    let range = footprint_position_range(&visible, &ink);
    Ok((range.min_x <= range.max_x && range.min_y <= range.max_y).then_some(range))
}

fn source_display_boxes(note: &NativeComment, geometry: PageGeometry) -> (AnnotationRect, AnnotationRect) {
    let raw = &note.bounds;
    let projected = |width, height| {
        let a = geometry.pdf_to_displayed(raw.x, raw.y + height);
        let b = geometry.pdf_to_displayed(raw.x + width, raw.y);
        AnnotationRect { x: a.x.min(b.x), y: a.y.min(b.y), width: (a.x - b.x).abs(), height: (a.y - b.y).abs() }
    };
    let bounds = projected(raw.width, raw.height);
    let (width, height) = if note.default_appearance { (NOTE_ICON_SIZE, NOTE_ICON_SIZE) } else { (raw.width, raw.height) };
    let hit = if note.no_rotate {
        let anchor = geometry.pdf_to_displayed(raw.x, raw.y + height);
        AnnotationRect { x: anchor.x, y: anchor.y, width, height }
    } else {
        projected(width, height)
    };
    (bounds, hit)
}

fn move_position(note: &NativeComment, geometry: PageGeometry, viewport: &NativeCommentViewport, unit: f32, point: Point) -> EngineResult<Point> {
    let visible = comment_view_bounds(geometry, viewport.rotation, viewport.visible_bounds.as_ref(), unit)?;
    let (bounds, hit) = source_display_boxes(note, geometry);
    let mut ink = if note.no_rotate {
        icon_footprint((360 - viewport.rotation) % 360, hit.width, hit.height)
    } else {
        AnnotationRect { x: 0., y: 0., width: hit.width, height: hit.height }
    };
    ink.x += hit.x - bounds.x;
    ink.y += hit.y - bounds.y;
    let mut range = footprint_position_range(&visible, &ink);
    let size = geometry.displayed_size();
    if !note.no_rotate {
        range.min_x = range.min_x.max(0.);
        range.min_y = range.min_y.max(0.);
        range.max_x = range.max_x.min(size.width - bounds.width);
        range.max_y = range.max_y.min(size.height - bounds.height);
    }
    // Cover the display-to-PDF f32 round trip at the edge, then write a
    // coordinate inside the bound.
    let tolerance = 4. * f32::EPSILON * size.width.max(size.height);
    if range.min_x > range.max_x || range.min_y > range.max_y
        || !point.x.is_finite() || !point.y.is_finite()
        || point.x < range.min_x - tolerance || point.x > range.max_x + tolerance
        || point.y < range.min_y - tolerance || point.y > range.max_y + tolerance
    {
        return Err(bad("comment position must fit inside the visible page"));
    }
    Ok(Point { x: point.x.clamp(range.min_x, range.max_x), y: point.y.clamp(range.min_y, range.max_y) })
}
fn bad(message: impl std::fmt::Display) -> EngineError {
    EngineError::InvalidRequest(format!("PDF comments: {message}"))
}

pub(crate) fn normalize_comment_subject(value: &str) -> EngineResult<&str> {
    if value.len() > MAX_SUBJECT_BYTES || value.chars().any(char::is_control) {
        return Err(bad("Use a single-line subject within 4,096 UTF-8 bytes."));
    }
    Ok(value.trim())
}

fn load(bytes: &[u8]) -> EngineResult<Document> {
    Document::load_mem_with_options(
        bytes,
        lopdf::LoadOptions {
            strict: true,
            max_decompressed_size: Some(64 * 1024 * 1024),
            ..Default::default()
        },
    )
    .map_err(bad)
}
fn resolve<'a>(doc: &'a Document, mut value: &'a Object) -> EngineResult<&'a Object> {
    let mut seen = HashSet::new();
    while let Object::Reference(id) = value {
        if seen.len() >= 64 || !seen.insert(*id) {
            return Err(bad("cyclic or deep reference"));
        }
        value = doc
            .objects
            .get(id)
            .ok_or_else(|| bad("missing referenced object"))?;
    }
    Ok(value)
}
fn text(doc: &Document, data: &Dictionary, key: &[u8]) -> EngineResult<Option<String>> {
    let Ok(value) = data.get(key) else {
        return Ok(None);
    };
    let value = resolve(doc, value)?;
    if matches!(value, Object::Null) {
        return Ok(None);
    }
    let bytes = value.as_str().map_err(bad)?;
    if bytes.len() > 2_000_002 {
        return Err(bad("comment metadata exceeds the text size limit"));
    }
    let result = if bytes.starts_with(&[0xef, 0xbb, 0xbf]) {
        std::str::from_utf8(&bytes[3..]).map_err(bad)?.to_owned()
    } else {
        lopdf::decode_text_string(value).map_err(bad)?
    };
    validate_annotation_text(&result)?;
    Ok(Some(result))
}
fn annotations(doc: &Document, page: ObjectId) -> EngineResult<&Vec<Object>> {
    let data = doc.get_dictionary(page).map_err(bad)?;
    resolve(doc, data.get(b"Annots").map_err(bad)?)?
        .as_array()
        .map_err(bad)
}
fn color(doc: &Document, data: &Dictionary) -> Option<String> {
    let Ok(value) = data.get(b"C") else {
        return Some("#ffcc00".into());
    };
    let values = resolve(doc, value)
        .ok()?
        .as_array()
        .ok()?
        .iter()
        .map(|v| resolve(doc, v).ok()?.as_float().ok())
        .collect::<Option<Vec<_>>>()?;
    if values
        .iter()
        .any(|v| !v.is_finite() || !(0.0..=1.0).contains(v))
    {
        return None;
    }
    let rgb = match values.as_slice() {
        [g] => [*g, *g, *g],
        [r, g, b] => [*r, *g, *b],
        [c, m, y, k] => [
            (1.0 - c) * (1.0 - k),
            (1.0 - m) * (1.0 - k),
            (1.0 - y) * (1.0 - k),
        ],
        _ => return None,
    };
    Some(format!(
        "#{:02x}{:02x}{:02x}",
        (rgb[0] * 255.0).round() as u8,
        (rgb[1] * 255.0).round() as u8,
        (rgb[2] * 255.0).round() as u8
    ))
}
fn reply_targets(doc: &Document) -> EngineResult<HashSet<ObjectId>> {
    let mut targets = HashSet::new();
    let mut count = 0usize;
    for page in doc.get_pages().values() {
        if !doc.get_dictionary(*page).map_err(bad)?.has(b"Annots") {
            continue;
        }
        let values = annotations(doc, *page)?;
        count = count.saturating_add(values.len());
        if count > 100_000 {
            return Err(bad("document exceeds 100000 annotations"));
        }
        for value in values {
            let data = resolve(doc, value)?.as_dict().map_err(bad)?;
            if let Ok(parent) = data.get(b"IRT") {
                if let Some(id) = terminal_reference(doc, parent)? {
                    targets.insert(id);
                }
            }
        }
    }
    Ok(targets)
}

fn text_reply_parent(doc: &Document, data: &Dictionary) -> Option<ObjectId> {
    if data.has(b"State") || data.has(b"StateModel") {
        return None;
    }
    if let Ok(kind) = data.get(b"RT") {
        let kind = resolve(doc, kind).ok()?;
        if !matches!(kind, Object::Null) && kind.as_name().ok()? != b"R" {
            return None;
        }
    }
    terminal_reference(doc, data.get(b"IRT").ok()?).ok().flatten()
}
fn signature_reason(doc: &Document) -> EngineResult<Option<String>> {
    // References are scanned once as entries in doc.objects; do not recursively
    // expand shared resources or cycles. Direct nested dictionaries still count.
    let mut stack: Vec<_> = doc.objects.values().map(|v| (v, 0usize)).collect();
    let mut visited = 0usize;
    let mut signed = doc.catalog().map_err(bad)?.has(b"Perms");
    while let Some((value, depth)) = stack.pop() {
        visited += 1;
        if visited > 1_000_000 || depth > 64 {
            return Err(bad("document metadata exceeds the inspection limit"));
        }
        let data = match value {
            Object::Dictionary(d) => Some(d),
            Object::Stream(s) => Some(&s.dict),
            Object::Array(a) => {
                stack.extend(a.iter().map(|v| (v, depth + 1)));
                None
            }
            _ => None,
        };
        if let Some(data) = data {
            let kind = data
                .get(b"Type")
                .ok()
                .map(|v| resolve(doc, v))
                .transpose()?;
            signed |= data.has(b"ByteRange")
                || kind.is_some_and(|v| v.as_name().is_ok_and(|n| n == b"Sig"));
            stack.extend(data.iter().map(|(_, v)| (v, depth + 1)));
        }
    }
    Ok(signed.then(|| {
        "Signed or certified PDFs cannot be rewritten without invalidating their signatures.".into()
    }))
}

fn read(
    doc: &Document,
    excluded: &HashMap<usize, HashSet<usize>>,
) -> EngineResult<Vec<NativeComment>> {
    if doc.objects.len() > 100_000 {
        return Err(bad("document exceeds 100000 objects"));
    }
    let global_reason = signature_reason(doc)?;
    let reply_targets = reply_targets(doc)?;
    let mut result = vec![];
    let mut count = 0usize;
    let mut bytes = 0usize;
    for (page_index, page_id) in doc.get_pages().values().enumerate() {
        if !doc.get_dictionary(*page_id).map_err(bad)?.has(b"Annots") {
            continue;
        }
        let annots = annotations(doc, *page_id)?;
        count = count.saturating_add(annots.len());
        if count > 100_000 {
            return Err(bad("document exceeds 100000 annotations"));
        }
        let first_note = result.len();
        let mut positions = HashMap::<ObjectId, Option<usize>>::new();
        let mut parents = Vec::new();
        for (annotation_index, value) in annots.iter().enumerate() {
            if excluded
                .get(&page_index)
                .is_some_and(|indices| indices.contains(&annotation_index))
            {
                continue;
            }
            let data = resolve(doc, value)?.as_dict().map_err(bad)?;
            let subtype = data
                .get(b"Subtype")
                .ok()
                .map(|v| resolve(doc, v))
                .transpose()?;
            let Some(subtype) = subtype.and_then(|v| v.as_name().ok()).filter(|name| note_subtype(name)) else {
                continue;
            };
            let markup = NativeMarkupKind::from_name(subtype);
            if result.len() >= 10_000 {
                return Err(bad("document exceeds 10000 native comments"));
            }
            let contents = text(doc, data, b"Contents")?.unwrap_or_default();
            let author = text(doc, data, b"T")?;
            let subject = text(doc, data, b"Subj")?;
            bytes = bytes.saturating_add(
                contents.len()
                    + author.as_ref().map_or(0, String::len)
                    + subject.as_ref().map_or(0, String::len),
            );
            if bytes > 16 * 1024 * 1024 {
                return Err(bad("comment text exceeds 16 MiB"));
            }
            let flags = data
                .get(b"F")
                .ok()
                .map(|v| resolve(doc, v)?.as_i64().map_err(bad))
                .transpose()?
                .unwrap_or(0);
            if flags < 0 || flags > u32::MAX as i64 {
                return Err(bad("invalid annotation flags"));
            }
            let reason = global_reason.clone().or_else(|| {
                if flags & (64 | 128 | 512) != 0 {
                    Some("This comment is locked or read-only.")
                } else if flags & (1 | 2 | 32 | 256) != 0 {
                    Some("This comment has visibility behavior that cannot be edited yet.")
                } else if data.has(b"RC") {
                    Some("Rich-text comments can be read here but cannot be edited yet.")
                } else if data.has(b"State") || data.has(b"StateModel") {
                    Some("Comment review states cannot be edited yet.")
                } else {
                    None
                }
                .map(str::to_owned)
            });
            let rect = resolve(doc, data.get(b"Rect").map_err(bad)?)?
                .as_array()
                .map_err(bad)?;
            if rect.len() != 4 {
                return Err(bad("invalid comment rectangle"));
            }
            let values = rect
                .iter()
                .map(|v| resolve(doc, v)?.as_float().map_err(bad))
                .collect::<EngineResult<Vec<_>>>()?;
            if values
                .iter()
                .any(|v| !v.is_finite() || v.abs() > 10_000_000.0)
            {
                return Err(bad("invalid comment coordinates"));
            }
            let object = terminal_reference(doc, value).ok().flatten();
            if let Some(object) = object {
                positions.entry(object).and_modify(|index| *index = None).or_insert(Some(annotation_index));
            }
            parents.push((object, text_reply_parent(doc, data)));
            let thread_root = !data.has(b"IRT") && !data.has(b"RT")
                && !data.has(b"State") && !data.has(b"StateModel");
            // Adding a reply keeps the existing contents and appearance. A
            // direct annotation can be promoted when it has no linked popup.
            let can_reply = global_reason.is_none() && flags & (1 | 2 | 32 | 64 | 128 | 256 | 512) == 0
                && (object.is_some() || !data.has(b"Popup"));
            let delete_reason = object
                .filter(|id| reply_targets.contains(id))
                .map(|_| "This comment has dependent replies or annotations.".into());
            let has_appearance = data
                .get(b"AP")
                .ok()
                .map(|v| resolve(doc, v))
                .transpose()?
                .is_some_and(|v| !matches!(v, Object::Null));
            result.push(NativeComment {
                page_index,
                annotation_index,
                markup,
                reply_to: None,
                can_reply,
                thread_root,
                text: contents,
                author,
                subject,
                reason,
                color: color(doc, data),
                can_change_color: markup.is_none() && !has_appearance,
                delete_reason,
                on_page: markup.is_none() && flags & (1 | 2 | 32 | 256) == 0,
                no_rotate: flags & 16 != 0,
                default_appearance: markup.is_none() && !has_appearance,
                hit_bounds: AnnotationRect {
                    x: 0.0,
                    y: 0.0,
                    width: 0.0,
                    height: 0.0,
                },
                bounds: AnnotationRect {
                    x: values[0].min(values[2]),
                    y: values[1].min(values[3]),
                    width: (values[2] - values[0]).abs(),
                    height: (values[3] - values[1]).abs(),
                },
            });
        }
        // A reply can only identify a unique, listed comment on its own page.
        for (note, (object, parent)) in result[first_note..].iter_mut().zip(parents) {
            note.reply_to = parent.and_then(|id| positions.get(&id).copied().flatten())
                .filter(|index| *index != note.annotation_index);
            note.can_reply &= (note.thread_root || note.reply_to.is_some())
                && object.is_none_or(|id| positions.get(&id)==Some(&Some(note.annotation_index)));
        }
        // Only threads reachable from an original comment can accept new replies.
        let notes=&mut result[first_note..];
        let mut children=HashMap::<usize, Vec<usize>>::new();
        let mut pending=Vec::new();
        for note in notes.iter() {
            if note.thread_root { pending.push(note.annotation_index); }
            if let Some(parent)=note.reply_to { children.entry(parent).or_default().push(note.annotation_index); }
        }
        let mut rooted=HashSet::new();
        while let Some(index)=pending.pop() {
            if rooted.insert(index) { pending.extend(children.remove(&index).unwrap_or_default()); }
        }
        for note in notes {
            note.can_reply &= rooted.contains(&note.annotation_index);
            if !note.thread_root && !note.can_reply {
                note.reason.get_or_insert_with(|| {
                    "This comment's reply relationship could not be verified for editing.".into()
                });
            }
            note.can_change_color &= note.reply_to.is_none();
            note.delete_reason = note.reason.clone().or(note.delete_reason.take());
        }
    }
    Ok(result)
}

fn pdf_comment_text(text: &str) -> Object {
    Object::String([0xfe, 0xff].into_iter().chain(text.encode_utf16().flat_map(u16::to_be_bytes)).collect(), StringFormat::Hexadecimal)
}
// Mutate the terminal object while retaining every indirect reference and alias.
fn terminal_reference<'a>(
    doc: &'a Document,
    mut value: &'a Object,
) -> EngineResult<Option<ObjectId>> {
    let mut last = None;
    let mut seen = HashSet::new();
    while let Object::Reference(id) = value {
        if seen.len() >= 64 || !seen.insert(*id) {
            return Err(bad("cyclic or deep reference"));
        }
        last = Some(*id);
        value = doc
            .objects
            .get(id)
            .ok_or_else(|| bad("missing referenced object"))?;
    }
    Ok(last)
}
fn set_entries(doc: &mut Document, value: &mut Object, entries: Dictionary) -> EngineResult<()> {
    let data = if let Some(id) = terminal_reference(doc, value)? {
        doc.objects
            .get_mut(&id)
            .ok_or_else(|| bad("missing annotation"))?
            .as_dict_mut()
            .map_err(bad)?
    } else {
        value.as_dict_mut().map_err(bad)?
    };
    for (key, value) in entries {
        data.set(key, value);
    }
    Ok(())
}

pub(super) struct SourceComments<'a> {
    pub source: &'a crate::acroforms::SourceForm<'a>,
    pub excluded: &'a HashMap<usize, HashSet<usize>>,
}

/// Rendering a default Text icon mutates PDFium's Rect/AP in memory. Composition
/// restores native geometry and appearance ownership from immutable source bytes.
/// Retained annotation order, subtype and text are checked before changing fields.
pub(super) fn preserve_geometry(
    output: &mut Document,
    sources: &[SourceComments<'_>],
) -> EngineResult<bool> {
    let output_pages: Vec<_> = output.get_pages().values().copied().collect();
    let mut changed = false;
    for source in sources {
        let original = source.source.document()?;
        let source_pages: Vec<_> = original.get_pages().values().copied().collect();
        for &(source_index, output_index) in &source.source.pages {
            let source_page = *source_pages
                .get(source_index)
                .ok_or_else(|| bad("missing source comment page"))?;
            if !original
                .get_dictionary(source_page)
                .map_err(bad)?
                .has(b"Annots")
            {
                continue;
            }
            let kept: Vec<_> = annotations(&original, source_page)?
                .iter()
                .enumerate()
                .filter(|(i, _)| {
                    !source
                        .excluded
                        .get(&source_index)
                        .is_some_and(|set| set.contains(i))
                })
                .collect();
            if !kept.iter().any(|(_, v)| {
                resolve(&original, v)
                    .ok()
                    .and_then(|v| v.as_dict().ok())
                    .is_some_and(|d| {
                        d.get(b"Subtype")
                            .ok()
                            .and_then(|v| resolve(&original, v).ok())
                            .is_some_and(|v| v.as_name().is_ok_and(note_subtype))
                    })
            }) {
                continue;
            }
            let output_page = *output_pages
                .get(output_index)
                .ok_or_else(|| bad("missing output comment page"))?;
            let mut destination = annotations(output, output_page)?.clone();
            if destination.len() < kept.len() {
                return Err(bad("copied annotations are missing"));
            }
            for (output_annotation, (_, original_value)) in kept.iter().enumerate() {
                let data = resolve(&original, original_value)?.as_dict().map_err(bad)?;
                let Some(subtype) = data
                    .get(b"Subtype")
                    .ok()
                    .map(|v| resolve(&original, v))
                    .transpose()?
                    .and_then(|v| v.as_name().ok())
                    .filter(|name| note_subtype(name))
                else {
                    continue;
                };
                let target = resolve(output, &destination[output_annotation])?
                    .as_dict()
                    .map_err(bad)?;
                if !target
                    .get(b"Subtype")
                    .ok()
                    .map(|v| resolve(output, v))
                    .transpose()?
                    .is_some_and(|v| v.as_name().is_ok_and(|n| n == subtype))
                    || text(&original, data, b"Contents")? != text(output, target, b"Contents")?
                {
                    return Err(bad("copied comment identity changed"));
                }
                let rect = resolve(&original, data.get(b"Rect").map_err(bad)?)?
                    .as_array()
                    .map_err(bad)?;
                let rect = Object::Array(
                    rect.iter()
                        .map(|v| resolve(&original, v).cloned())
                        .collect::<EngineResult<Vec<_>>>()?,
                );
                let remove_ap = !data
                    .get(b"AP")
                    .ok()
                    .map(|v| resolve(&original, v))
                    .transpose()?
                    .is_some_and(|v| !matches!(v, Object::Null));
                let mut entries = Dictionary::new();
                entries.set("Rect", rect);
                if matches!(data.get(REVIEW_OWNERSHIP), Ok(Object::Boolean(true))) {
                    entries.set(REVIEW_OWNERSHIP, true);
                }
                set_entries(output, &mut destination[output_annotation], entries)?;
                if remove_ap {
                    let target = if let Some(id) =
                        terminal_reference(output, &destination[output_annotation])?
                    {
                        output.get_dictionary_mut(id).map_err(bad)?
                    } else {
                        destination[output_annotation].as_dict_mut().map_err(bad)?
                    };
                    if data.has(b"AP") {
                        target.set("AP", Object::Null);
                    } else {
                        target.remove(b"AP");
                    }
                    if !data.has(b"PDFIUM_HasGeneratedAP") {
                        target.remove(b"PDFIUM_HasGeneratedAP");
                    }
                }
                changed = true;
            }
            output
                .get_dictionary_mut(output_page)
                .map_err(bad)?
                .set("Annots", destination);
        }
    }
    Ok(changed)
}

/// PDFium's page copy can turn an explicit Popup.Parent into a self-reference.
/// The unique forward annotation Popup link identifies the owner in the copy.
/// Missing and null backlinks are valid and retain their original representation.
pub(super) fn repair_popup_parents(doc: &mut Document) -> EngineResult<bool> {
    let mut owners = HashMap::new();
    for page in doc.get_pages().values() {
        let data = doc.get_dictionary(*page).map_err(bad)?;
        let Ok(annots) = data.get(b"Annots") else {
            continue;
        };
        let annots = resolve(doc, annots)?;
        if matches!(annots, Object::Null) {
            continue;
        }
        for value in annots.as_array().map_err(bad)? {
            let data = resolve(doc, value)?.as_dict().map_err(bad)?;
            if !data.get(b"Subtype").is_ok_and(|v| {
                resolve(doc, v).is_ok_and(|v| v.as_name().is_ok_and(note_subtype))
            }) {
                continue;
            }
            let Ok(popup) = data.get(b"Popup") else {
                continue;
            };
            if matches!(resolve(doc, popup)?, Object::Null) {
                continue;
            }
            let owner = terminal_reference(doc, value)?;
            let popup_id = terminal_reference(doc, popup)?
                .ok_or_else(|| bad("popup has no indirect identity"))?;
            let popup_data = resolve(doc, popup)?.as_dict().map_err(bad)?;
            if !popup_data.get(b"Subtype").is_ok_and(|v| {
                resolve(doc, v).is_ok_and(|v| v.as_name().is_ok_and(|n| n == b"Popup"))
            }) {
                return Err(bad("comment popup does not identify a Popup annotation"));
            }
            if owners
                .insert(popup_id, owner)
                .is_some_and(|previous| owner.is_none() || previous != owner)
            {
                return Err(bad("one popup is linked to multiple comment owners"));
            }
            if owners.len() > 10_000 {
                return Err(bad("export exceeds 10000 native comment popups"));
            }
        }
    }
    let mut changed = false;
    for (popup, owner) in owners {
        let data = doc.get_dictionary(popup).map_err(bad)?;
        let Ok(parent) = data.get(b"Parent") else {
            continue;
        };
        if matches!(resolve(doc, parent), Ok(Object::Null)) {
            continue;
        }
        let owner = owner.ok_or_else(|| bad("popup owner has no indirect identity"))?;
        // Page import can also leave a dangling reference. The unique forward
        // link identifies the owner even when that backlink cannot be resolved.
        let parent = terminal_reference(doc, parent).ok().flatten();
        if parent != Some(owner) {
            doc.get_dictionary_mut(popup)
                .map_err(bad)?
                .set("Parent", Object::Reference(owner));
            changed = true;
        }
    }
    Ok(changed)
}

fn edit(
    bytes: &[u8],
    excluded: &HashMap<usize, HashSet<usize>>,
    request: &EditNativeCommentRequest,
    geometry: PageGeometry,
    viewport: &NativeCommentViewport,
    unit: f32,
) -> EngineResult<Vec<u8>> {
    validate_annotation_text(&request.text)?;
    let mut doc = load(bytes)?;
    let notes = read(&doc, excluded)?;
    let note = notes
        .iter()
        .find(|n| {
            n.page_index == request.page_index && n.annotation_index == request.annotation_index
        })
        .ok_or_else(|| bad("comment is no longer available"))?;
    if let Some(reason) = &note.reason {
        return Err(bad(reason));
    }
    if note.text != request.expected_text {
        return Err(bad("comment changed; reopen it before editing"));
    }
    if note.markup.is_some() && (request.position.is_some() || request.color.is_some()) {
        return Err(bad("Only the note text and subject can change on native text markup."));
    }
    if note.reply_to.is_some() {
        if request.position.is_some() || request.color.is_some() || request.subject.is_some() {
            return Err(bad("Replies can only change their text."));
        }
        if request.text.trim().is_empty() {
            return Err(bad("Enter reply text."));
        }
    }
    let subject = match request.subject.as_deref() {
        Some(value) => {
            let value = normalize_comment_subject(value)?;
            (!value.is_empty()).then_some(value)
        }
        None => note.subject.as_deref(),
    };
    // Reuse the full-source form preflight to reject malformed/signed field trees
    // or XFA before any rewrite. No form value or appearance is regenerated.
    crate::acroforms::filling_document(bytes)?;
    let page = *doc
        .get_pages()
        .values()
        .nth(request.page_index)
        .ok_or_else(|| bad("page is no longer available"))?;
    let annots_value = doc
        .get_dictionary(page)
        .map_err(bad)?
        .get(b"Annots")
        .map_err(bad)?
        .clone();
    let mut annots = annotations(&doc, page)?.clone();
    let mut entries = Dictionary::new();
    // Movement/color changes must retain the original string object (or its absence).
    if request.text != note.text {
        entries.set("Contents", pdf_comment_text(&request.text));
    }
    if subject != note.subject.as_deref() {
        entries.set("Subj", subject.map(pdf_comment_text).unwrap_or(Object::Null));
    }
    let position = request.position.map(|point| move_position(note, geometry, viewport, unit, point)).transpose()?;
    if let Some(position) = position {
        let (bounds, _) = source_display_boxes(note, geometry);
        let a = geometry.displayed_to_pdf(position);
        let b = geometry.displayed_to_pdf(Point {
            x: position.x + bounds.width,
            y: position.y + bounds.height,
        });
        entries.set(
            "Rect",
            vec![
                Object::Real(a.0.value.min(b.0.value)),
                Object::Real(a.1.value.min(b.1.value)),
                Object::Real(a.0.value.max(b.0.value)),
                Object::Real(a.1.value.max(b.1.value)),
            ],
        );
    }
    if let Some(color) = &request.color {
        if !note.can_change_color {
            return Err(bad("This comment uses a custom appearance. Its color cannot be changed without replacing the icon."));
        }
        let rgb = parse_color(color)?;
        entries.set(
            "C",
            vec![
                Object::Real(rgb.red() as f32 / 255.0),
                Object::Real(rgb.green() as f32 / 255.0),
                Object::Real(rgb.blue() as f32 / 255.0),
            ],
        );
    }
    set_entries(&mut doc, &mut annots[request.annotation_index], entries)?;
    // Only direct annotations need their array container updated. For indirect
    // annotations, the existing reference and all shared placements stay intact.
    if !matches!(annots[request.annotation_index], Object::Reference(_)) {
        if let Some(id) = terminal_reference(&doc, &annots_value)? {
            doc.objects.insert(id, Object::Array(annots));
        } else {
            doc.get_dictionary_mut(page)
                .map_err(bad)?
                .set("Annots", annots);
        }
    }
    let output = crate::pdf_output::save(&mut doc)?;
    let verified = read(&load(&output)?, excluded)?;
    if !verified.iter().any(|n| {
        n.page_index == request.page_index
            && n.annotation_index == request.annotation_index
            && n.text == request.text
            && n.subject.as_deref() == subject
            && n.markup == note.markup
            && n.reply_to == note.reply_to
            && request
                .color
                .as_ref()
                .is_none_or(|c| n.color.as_deref() == Some(c.to_ascii_lowercase().as_str()))
            && position.is_none_or(|position| {
                let a = geometry.pdf_to_displayed(n.bounds.x, n.bounds.y);
                let b = geometry
                    .pdf_to_displayed(n.bounds.x + n.bounds.width, n.bounds.y + n.bounds.height);
                (a.x.min(b.x) - position.x).abs() < 0.01 && (a.y.min(b.y) - position.y).abs() < 0.01
            })
    }) {
        return Err(bad("serialized comment differs from the requested text"));
    }
    Ok(output)
}

struct DeletedComment {
    bytes: Vec<u8>,
    removed: Vec<(usize, usize)>,
}
fn delete(
    bytes: &[u8],
    excluded: &HashMap<usize, HashSet<usize>>,
    request: &DeleteNativeCommentRequest,
) -> EngineResult<DeletedComment> {
    let mut doc = load(bytes)?;
    let notes = read(&doc, excluded)?;
    let note = notes
        .iter()
        .find(|n| {
            n.page_index == request.page_index && n.annotation_index == request.annotation_index
        })
        .ok_or_else(|| bad("comment is no longer available"))?;
    if let Some(reason) = &note.delete_reason {
        return Err(bad(reason));
    }
    if note.text != request.expected_text {
        return Err(bad("comment changed; reopen it before deleting"));
    }
    crate::acroforms::filling_document(bytes)?;
    let pages: Vec<_> = doc.get_pages().values().copied().collect();
    let page = pages[request.page_index];
    let target = annotations(&doc, page)?[request.annotation_index].clone();
    let target_id = terminal_reference(&doc, &target)?;
    let data = resolve(&doc, &target)?.as_dict().map_err(bad)?;
    let review_parent = note.reply_to.and_then(|_| text_reply_parent(&doc,data)).filter(|parent| {
        doc.get_dictionary(*parent).is_ok_and(|data| data.get(b"Subtype").is_ok_and(|kind|
            resolve(&doc,kind).is_ok_and(|v|v.as_name().ok()==Some(b"Highlight"))))
    });
    let mut popup_ids = HashSet::new();
    if let Ok(popup) = data.get(b"Popup") {
        if !matches!(resolve(&doc, popup)?, Object::Null) {
            let id = terminal_reference(&doc, popup)?
                .ok_or_else(|| bad("direct popup relationships cannot be deleted safely"))?;
            let popup_data = resolve(&doc, popup)?.as_dict().map_err(bad)?;
            if !popup_data
                .get(b"Subtype")
                .is_ok_and(|value| resolve(&doc, value).is_ok_and(|v| v.as_name().ok() == Some(b"Popup")))
            {
                return Err(bad("invalid linked popup"));
            }
            if let Ok(parent) = popup_data.get(b"Parent") {
                if !matches!(resolve(&doc, parent)?, Object::Null)
                    && (target_id.is_none() || terminal_reference(&doc, parent)? != target_id)
                {
                    return Err(bad("This popup belongs to another annotation."));
                }
            }
            popup_ids.insert(id);
        }
    }
    // Discover reverse-only popup links, and refuse a popup owned by another note.
    for page in &pages {
        if !doc.get_dictionary(*page).map_err(bad)?.has(b"Annots") {
            continue;
        }
        for value in annotations(&doc, *page)? {
            let data = resolve(&doc, value)?.as_dict().map_err(bad)?;
            if target_id.is_some()
                && data
                    .get(b"Subtype")
                    .is_ok_and(|value| resolve(&doc, value).is_ok_and(|v| v.as_name().ok() == Some(b"Popup")))
            {
                if let Ok(parent) = data.get(b"Parent") {
                    if terminal_reference(&doc, parent)? == target_id {
                        let id = terminal_reference(&doc, value)?.ok_or_else(|| {
                            bad("direct popup relationships cannot be deleted safely")
                        })?;
                        popup_ids.insert(id);
                    }
                }
            }
        }
    }
    let mut updates = Vec::new();
    let mut removed = Vec::new();
    for (page_index, page) in pages.iter().enumerate() {
        if !doc.get_dictionary(*page).map_err(bad)?.has(b"Annots") {
            continue;
        }
        let old = annotations(&doc, *page)?;
        let mut kept = Vec::with_capacity(old.len());
        for (index, value) in old.iter().enumerate() {
            let id = terminal_reference(&doc, value)?;
            let is_target = target_id.is_some() && id == target_id
                || page_index == request.page_index && index == request.annotation_index;
            let data = resolve(&doc, value)?.as_dict().map_err(bad)?;
            if !is_target {
                if let Ok(popup) = data.get(b"Popup") {
                    if terminal_reference(&doc, popup)?.is_some_and(|id| popup_ids.contains(&id)) {
                        return Err(bad(
                            "This comment shares its popup with another annotation.",
                        ));
                    }
                }
                if let Ok(parent) = data.get(b"IRT") {
                    if terminal_reference(&doc, parent)?.is_some_and(|id| popup_ids.contains(&id)) {
                        return Err(bad("An annotation depends on this popup."));
                    }
                }
            }
            if !is_target && !id.is_some_and(|id| popup_ids.contains(&id)) {
                kept.push(value.clone());
            } else {
                if removed.len() >= 1_000_000
                    || removed.len().checked_add(1).and_then(|n| n.checked_mul(std::mem::size_of::<(usize, usize)>()))
                        .is_none_or(|n| n > 16 * 1024 * 1024) {
                    return Err(bad("deleted comment ownership exceeds its transfer budget"));
                }
                removed.push((page_index, index));
            }
        }
        if kept.len() != old.len() {
            updates.push((*page, kept));
        }
    }
    // Assign page-local arrays, so shared indirect arrays cannot cause index drift.
    for (page, kept) in updates {
        doc.get_dictionary_mut(page)
            .map_err(bad)?
            .set("Annots", kept);
    }
    // The parent already belongs to native Review. Its final reply being
    // removed must not turn it into an overlay the current editor never owned.
    // Keep that ownership when the PDF is reopened or restored from recovery.
    if let Some(parent) = review_parent {
        if !reply_targets(&doc)?.contains(&parent) {
            doc.get_dictionary_mut(parent).map_err(bad)?.set(REVIEW_OWNERSHIP, true);
        }
    }
    let output = crate::pdf_output::save(&mut doc)?;
    let verified = load(&output)?;
    for page in verified.get_pages().values() {
        if !verified.get_dictionary(*page).map_err(bad)?.has(b"Annots") {
            continue;
        }
        for value in annotations(&verified, *page)? {
            let id = terminal_reference(&verified, value)?;
            if id.is_some() && (id == target_id || id.is_some_and(|id| popup_ids.contains(&id))) {
                return Err(bad("deleted comment remains on a page"));
            }
        }
    }
    Ok(DeletedComment { bytes: output, removed })
}

fn comment_creation_geometry(source:&OpenDocument,page_index:usize) -> EngineResult<(PageGeometry,f32)> {
    if source.for_printing || source.policy.as_ref().is_some_and(|p| !p.protection.permissions().annotate) {
        return Err(EngineError::PermissionDenied("creating annotations"));
    }
    let page=source.pdf()?.pages().get(page_index_i32(page_index)?)?;
    let unit=*source.units()?.get(page_index).ok_or_else(||bad("page is no longer available"))?;
    Ok((page_geometry(&page)?,unit))
}

fn create_note(bytes:&[u8], excluded:&HashMap<usize,HashSet<usize>>, request:&CreateNativeCommentRequest, geometry:PageGeometry, unit:f32) -> EngineResult<Vec<u8>> {
    validate_annotation_text(&request.text)?;
    if request.text.trim().is_empty() {return Err(bad("Enter comment text."));}
    let author=request.author.as_deref().map(str::trim).filter(|value|!value.is_empty());
    if let Some(author)=author {validate_annotation_text(author)?;}
    let subject = request.subject.as_deref().map(normalize_comment_subject).transpose()?
        .filter(|value| !value.is_empty());
    let mut doc=load(bytes)?;
    if let Some(reason)=signature_reason(&doc)? {return Err(bad(reason));}
    crate::acroforms::filling_document(bytes)?;
    let page=*doc.get_pages().values().nth(request.page_index).ok_or_else(||bad("page is no longer available"))?;
    let outside = || bad(if request.visible_bounds.is_some() {
        "The entire comment icon must fit inside the visible page crop."
    } else {
        "The entire comment icon must fit inside the page."
    });
    let range = note_position_range(geometry, request.rotation, request.visible_bounds.as_ref(), unit)?
        .ok_or_else(outside)?;
    if !range.in_points(unit)?.contains(request.position) {
        return Err(outside());
    }
    // The accepted physical coordinates can round across a raw endpoint.
    let (x, y) = geometry.displayed_to_pdf(Point {
        x: (request.position.x / unit).clamp(range.min_x, range.max_x),
        y: (request.position.y / unit).clamp(range.min_y, range.max_y),
    });
    let rect = vec![Object::Real(x.value), Object::Real(y.value - NOTE_ICON_SIZE),
        Object::Real(x.value + NOTE_ICON_SIZE), Object::Real(y.value)];
    let mut slots=match doc.get_dictionary(page).map_err(bad)?.get(b"Annots") {
        Ok(value)=>match resolve(&doc,value)? {
            Object::Null=>Vec::new(),
            array=>array.as_array().map_err(bad)?.clone(),
        },
        Err(_)=>Vec::new(),
    };
    let index=slots.len();
    let mut mark=dictionary!{
        "Type"=>"Annot","Subtype"=>"Text","Rect"=>rect,"P"=>page,"F"=>UPRIGHT_NOTE_FLAGS,"Name"=>"Note",
        "C"=>vec![Object::Real(1.0),Object::Real(0.8),Object::Real(0.0)],"Contents"=>pdf_comment_text(&request.text),
    };
    mark.set(REVIEW_OWNERSHIP,true);
    if let Some(author)=author {mark.set("T",pdf_comment_text(author));}
    if let Some(subject)=subject {mark.set("Subj",pdf_comment_text(subject));}
    slots.push(Object::Reference(doc.add_object(mark)));
    doc.get_dictionary_mut(page).map_err(bad)?.set("Annots",slots);
    let output=crate::pdf_output::save(&mut doc)?;
    if !read(&load(&output)?,excluded)?.iter().any(|note| note.page_index==request.page_index
        && note.annotation_index==index && note.can_reply && note.text==request.text
        && note.author.as_deref()==author && note.subject.as_deref()==subject)
    {
        return Err(bad("Serialized review note differs from the requested annotation."));
    }
    Ok(output)
}

fn add_reply(bytes: &[u8], excluded: &HashMap<usize, HashSet<usize>>, request: &ReplyNativeCommentRequest) -> EngineResult<Vec<u8>> {
    validate_annotation_text(&request.text)?;
    if request.text.trim().is_empty() { return Err(bad("Enter reply text.")); }
    let author = request.author.as_deref().map(str::trim).filter(|author| !author.is_empty());
    if let Some(author) = author { validate_annotation_text(author)?; }
    let mut doc = load(bytes)?;
    let notes = read(&doc, excluded)?;
    let target = notes.iter().find(|note| note.page_index==request.page_index && note.annotation_index==request.annotation_index)
        .ok_or_else(|| bad("comment is no longer available"))?;
    if target.text!=request.expected_text { return Err(bad("comment changed; reopen it before replying")); }
    if !target.can_reply { return Err(bad("This comment cannot receive a reply.")); }
    crate::acroforms::filling_document(bytes)?;
    let page=*doc.get_pages().values().nth(request.page_index).ok_or_else(|| bad("page is no longer available"))?;
    let mut annots=annotations(&doc,page)?.clone();
    let existing=&mut annots[request.annotation_index];
    let parent=match terminal_reference(&doc,existing)? {
        Some(id)=>id,
        None=>{
            let id=doc.add_object(existing.clone());
            *existing=Object::Reference(id);
            id
        }
    };
    let rect=doc.get_dictionary(parent).map_err(bad)?.get(b"Rect").map_err(bad)?.clone();
    // Replies belong in Review. An empty appearance avoids painting an extra
    // sticky-note icon in readers that draw every Text annotation on the page.
    let appearance=doc.add_object(lopdf::Stream::new(dictionary!{
        "Type"=>"XObject", "Subtype"=>"Form", "BBox"=>vec![0.into(),0.into(),1.into(),1.into()], "Resources"=>Dictionary::new(),
    }, b"q Q".to_vec()));
    let mut reply=dictionary!{
        "Type"=>"Annot", "Subtype"=>"Text", "Rect"=>rect, "P"=>page, "IRT"=>parent, "RT"=>"R",
        "Contents"=>pdf_comment_text(&request.text), "AP"=>dictionary!{"N"=>appearance},
    };
    if let Some(author)=author { reply.set("T",pdf_comment_text(author)); }
    let index=annots.len();
    annots.push(Object::Reference(doc.add_object(reply)));
    doc.get_dictionary_mut(page).map_err(bad)?.set("Annots",annots);
    let output=crate::pdf_output::save(&mut doc)?;
    if !read(&load(&output)?,excluded)?.iter().any(|note| note.page_index==request.page_index
        && note.annotation_index==index && note.reply_to==Some(request.annotation_index)
        && note.text==request.text && note.author.as_deref()==author) {
        return Err(bad("serialized reply differs from the requested comment"));
    }
    Ok(output)
}

impl WorkerRuntime {
    pub(super) fn list_native_comments(&self, source_id: &str) -> EngineResult<Vec<NativeComment>> {
        let source = self.document(source_id)?;
        if source.for_printing
            || source.policy.as_ref().is_some_and(|p| {
                let r = p.protection.permissions();
                !r.annotate && !r.copy_content
            })
        {
            return Err(EngineError::PermissionDenied("reading comments"));
        }
        let mut notes = read(&load(source.bytes()?.as_ref())?, &source.imported_annotations)?;
        for note in &mut notes {
            let page = source
                .pdf()?
                .pages()
                .get(i32::try_from(note.page_index).map_err(bad)?)?;
            let geometry = page_geometry(&page)?;
            (note.bounds, note.hit_bounds) = source_display_boxes(note, geometry);
            if source
                .policy
                .as_ref()
                .is_some_and(|p| !p.protection.permissions().annotate)
            {
                note.reason = Some("This PDF does not permit changing annotations.".into());
                note.delete_reason = note.reason.clone();
                note.can_reply = false;
            }
        }
        Ok(notes)
    }
    pub(super) fn edit_native_comment(
        &mut self,
        source_id: &str,
        request: &EditNativeCommentRequest,
        viewport: &NativeCommentViewport,
    ) -> EngineResult<DocumentInfo> {
        let source = self.document(source_id)?;
        if source.for_printing
            || source
                .policy
                .as_ref()
                .is_some_and(|p| !p.protection.permissions().annotate)
        {
            return Err(EngineError::PermissionDenied("changing annotations"));
        }
        let page = source
            .pdf()?
            .pages()
            .get(i32::try_from(request.page_index).map_err(bad)?)?;
        let geometry = page_geometry(&page)?;
        drop(page);
        let unit = self.source_page_unit(source_id, request.page_index)?;
        let bytes = edit(
            source.bytes()?.as_ref(),
            &source.imported_annotations,
            request,
            geometry,
            viewport,
            unit,
        )?;
        self.register_comment_replacement(source_id, bytes, None)
    }
    pub(super) fn delete_native_comment(
        &mut self,
        source_id: &str,
        request: &DeleteNativeCommentRequest,
    ) -> EngineResult<DocumentInfo> {
        let source = self.document(source_id)?;
        if source.for_printing
            || source
                .policy
                .as_ref()
                .is_some_and(|p| !p.protection.permissions().annotate)
        {
            return Err(EngineError::PermissionDenied("deleting annotations"));
        }
        let deleted = delete(source.bytes()?.as_ref(), &source.imported_annotations, request)?;
        self.register_comment_replacement(source_id, deleted.bytes, Some(&deleted.removed))
    }
    pub(super) fn reply_native_comment(&mut self, source_id:&str, request:&ReplyNativeCommentRequest) -> EngineResult<DocumentInfo> {
        let source=self.document(source_id)?;
        if source.for_printing || source.policy.as_ref().is_some_and(|p| !p.protection.permissions().annotate) {
            return Err(EngineError::PermissionDenied("replying to annotations"));
        }
        let bytes=add_reply(source.bytes()?.as_ref(),&source.imported_annotations,request)?;
        self.register_comment_replacement(source_id,bytes,None)
    }
    pub(super) fn create_native_comment(&mut self, source_id:&str, request:&CreateNativeCommentRequest) -> EngineResult<DocumentInfo> {
        let source=self.document(source_id)?;
        let (geometry, unit)=comment_creation_geometry(source,request.page_index)?;
        let bytes=create_note(source.bytes()?.as_ref(),&source.imported_annotations,request,geometry,unit)?;
        self.register_comment_replacement(source_id,bytes,None)
    }
    pub(super) fn native_comment_position_range(&self, source_id:&str, request:&NativeCommentPlacementRequest) -> EngineResult<Option<NativeCommentPositionRange>> {
        let (geometry, unit)=comment_creation_geometry(self.document(source_id)?,request.page_index)?;
        note_position_range(geometry,request.rotation,request.visible_bounds.as_ref(),unit)?
            .map(|range|range.in_points(unit)).transpose()
    }
    fn register_comment_replacement(
        &mut self,
        source_id: &str,
        bytes: Vec<u8>,
        removed: Option<&[(usize, usize)]>,
    ) -> EngineResult<DocumentInfo> {
        let source = self.document(source_id)?;
        let policy = source.policy.clone();
        let original_path = source.original_path.clone();
        let legacy_comment_import = source.legacy_comment_import;
        let mut info = self.register_generated_document(bytes, "Edited comment.pdf")?;
        info.protection = policy.as_ref().map(SourcePolicy::info);
        let result = (|| {
            let candidate = self.documents.get_mut(&info.id).unwrap();
            candidate.policy = policy;
            candidate.original_path = original_path;
            candidate.legacy_comment_import = legacy_comment_import;
            candidate.imported_overlay_sources = imported_overlay_sources::Index::capturing(candidate.source_bytes.identity().clone());
            let mut metadata = None;
            let mut fonts = vec![];
            let mut images = vec![];
            for index in 0..candidate.document.page_count() {
                let mut page = candidate.document.get(&candidate.imported_annotations)?.pages().get(page_index_i32(index)?)?;
                let geometry = page_geometry(&page)?;
                info.pages[index as usize].overlays = import_annotations(
                    self.pdfium,
                    &mut page,
                    geometry,
                    index as usize,
                    candidate.bytes()?.as_ref(),
                    &mut metadata,
                    &mut fonts,
                    &mut images,
                    &mut candidate.imported_annotations,
                    &mut candidate.imported_overlay_sources,
                    candidate.legacy_comment_import,
                )?;
            }
            candidate.image_leases = Some(ImageSourceLeases {
                registry: self.images.clone(),
                registrations: self.images.register_source_assets(
                    &images,
                    candidate
                        .policy
                        .as_ref()
                        .and_then(SourcePolicy::image_restriction),
                )?,
            });
            Ok(())
        })();
        if let Err(error) = result {
            self.discard_unpublished_source(&info.id);
            return Err(error);
        }
        self.retain_session_annotation_sources(source_id, info, removed)
    }
}
