//! Read-only, page-scoped inspection of the annotations shown in Review.
use super::{inspection::bounded_json, invalid};
use crate::{AnnotationRect, DocumentInfo, EngineError, EngineResult, NativeComment, Overlay, PdfEngine};
use serde::Serialize;
use serde_json::{json, Value};

const MAX_BODY: usize = 256 * 1024;
const BATCH: usize = 25;

#[derive(Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
enum Item<'a> {
    Native {
        #[serde(flatten)]
        note: &'a NativeComment,
    },
    Highlight {
        text: Option<&'a str>,
        rects: &'a [AnnotationRect],
        color: &'a str,
        opacity: Option<f32>,
    },
    Comment {
        text: &'a str,
        x: f32,
        y: f32,
        color: &'a str,
    },
}

pub(crate) fn check_response(value: &Value) -> EngineResult<()> {
    bounded_json(value, 2 * 1024 * 1024 - 1)
        .map(|_| ())
        .map_err(|_| invalid("Review inspection exceeds its 2 MiB response limit."))
}

pub(super) fn inspect(
    engine: &PdfEngine,
    info: &DocumentInfo,
    page: u32,
    offset: usize,
) -> EngineResult<Value> {
    let index = page.checked_sub(1).ok_or_else(|| invalid("The requested page is outside this PDF."))? as usize;
    let size = info.pages.get(index).ok_or_else(|| invalid("The requested page is outside this PDF."))?;
    if info.protection.as_ref().is_some_and(|p| !p.permissions.copy_content) {
        return Err(EngineError::PermissionDenied("copying review notes"));
    }
    let notes = engine.list_native_comments(&info.id)?;
    let entries: Vec<_> = notes.iter().filter(|note| note.page_index == index)
        .map(|note| Item::Native { note })
        .chain(size.overlays.iter().filter_map(|overlay| match overlay {
            Overlay::Highlight(mark) => Some(Item::Highlight {
                text: mark.text.as_deref(),
                rects: &mark.rects,
                color: &mark.color,
                opacity: mark.opacity,
            }),
            Overlay::Comment(mark) => Some(Item::Comment {
                text: &mark.text,
                x: mark.x,
                y: mark.y,
                color: &mark.color,
            }),
            _ => None,
        }))
        .collect();
    let total = entries.len();
    if offset > total {
        return Err(invalid("Review offset is outside the item list."));
    }
    let mut values = Vec::new();
    // Reserve the fixed page metadata and commas before measuring each item.
    let mut remaining = MAX_BODY - 1024;
    for item in entries.iter().skip(offset).take(BATCH) {
        let bytes = match bounded_json(item, remaining) {
            Ok(bytes) => bytes,
            Err(_) if !values.is_empty() => break,
            Err(_) => return Err(invalid("This item exceeds the review inspection response limit.")),
        };
        remaining -= bytes.len();
        values.push(serde_json::from_slice::<Value>(&bytes).map_err(|_| invalid("Cannot encode review item."))?);
    }
    let end = offset + values.len();
    let response = json!({"page":page,"width":size.width,"height":size.height,
        "coordinateSpace":"displayed-page-points","offset":offset,"totalItems":total,
        "nextOffset":(end < total).then_some(end),"items":values});
    bounded_json(&response, MAX_BODY).map_err(|_| invalid("Review inspection exceeds its response limit."))?;
    Ok(response)
}
