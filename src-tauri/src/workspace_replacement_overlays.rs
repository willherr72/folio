use super::*;
use super::super::search_matching::{SearchMatches,whitespace};
use super::super::persistence;
use lopdf::dictionary;
use std::fmt::Write;

pub(super) type StandardInk = [Option<[f32; 4]>; 256];

fn standard_ink(pdfium: &Pdfium, font: TextFont) -> EngineResult<StandardInk> {
    const EM: f32 = 128.;
    const STEP: f32 = 384.;
    const PAD: f32 = 128.;
    let mut content = String::new();
    // Probe each WinAnsi byte on its own baseline. Positions identify glyphs
    // independently of PDFium's Unicode decoding or reading order.
    for code in 33..=255 {
        let x = PAD + (code % 16) as f32 * STEP;
        let y = PAD + (code / 16) as f32 * STEP;
        writeln!(content, "BT /F {EM} Tf 1 0 0 1 {x} {y} Tm <{code:02X}> Tj ET").unwrap();
    }
    let mut pdf = lopdf::Document::with_version("1.7");
    let pages = pdf.new_object_id();
    let contents = pdf.add_object(lopdf::Stream::new(lopdf::Dictionary::new(), content.into_bytes()));
    let page = pdf.add_object(dictionary! {
        "Type" => "Page", "Parent" => pages,
        "MediaBox" => vec![0.into(), 0.into(), 6200.into(), 6200.into()],
        "Resources" => dictionary! {"Font" => dictionary! {"F" => persistence::font(font)}},
        "Contents" => contents,
    });
    pdf.objects.insert(pages, dictionary! {
        "Type" => "Pages", "Kids" => vec![lopdf::Object::Reference(page)], "Count" => 1,
    }.into());
    let catalog = pdf.add_object(dictionary! {"Type" => "Catalog", "Pages" => pages});
    pdf.trailer.set("Root", catalog);
    let bytes = crate::pdf_output::save(&mut pdf)?;
    let doc = pdfium.load_pdf_from_byte_slice(&bytes, None)?;
    let page = doc.pages().get(0)?;
    let mut measured = [None; 256];
    for glyph in page.text()?.chars().iter() {
        if glyph.is_generated()? { continue; }
        let (x, y) = glyph.origin()?;
        let col = (x.value - PAD) / STEP;
        let row = (y.value - PAD) / STEP;
        if !(0. ..=15.).contains(&col) || !(0. ..=15.).contains(&row)
            || col != col.round() || row != row.round() {
            return Err(invalid());
        }
        let code = 16 * row as usize + col as usize;
        let rect = glyph.tight_bounds()?;
        let ink = [
            (rect.left().value - x.value) / EM,
            (rect.bottom().value - y.value) / EM,
            (rect.right().value - x.value) / EM,
            (rect.top().value - y.value) / EM,
        ];
        if !ink.into_iter().all(f32::is_finite) || ink[0] > ink[2] || ink[1] > ink[3]
            || measured[code].replace(ink).is_some() {
            return Err(invalid());
        }
    }
    Ok(measured)
}

fn legacy_crop_ink(
    text: &TextOverlay, layout: &[PdfTextCharacter],
    measure: impl Fn(char, &str) -> EngineResult<[f32; 4]>,
) -> EngineResult<Vec<PdfTextCharacter>> {
    let mut ink = layout.to_vec();
    for character in &mut ink {
        if character.text.chars().all(whitespace) { continue; }
        let value = character.text.chars().next().ok_or_else(invalid)?;
        let [left, bottom, right, top] = measure(value, &character.text)?;
        let size = text.font_size;
        // Remove the search box's rotation to recover the pen position.
        let (x, y) = (character.x - text.x, character.y - text.y);
        let (pen_x, line_y) = match text.rotation {
            90 => (y, -x - character.width),
            180 => (-x - character.width, -y - character.height),
            270 => (-y - character.height, x),
            _ => (x, y),
        };
        let mut rect = AnnotationRect {
            x: pen_x + left * size, y: line_y + (1. - top) * size,
            width: (right - left) * size, height: (top - bottom) * size,
        };
        rotate(text, &mut rect);
        (character.x, character.y, character.width, character.height) =
            (rect.x, rect.y, rect.width, rect.height);
    }
    Ok(ink)
}

fn rotate(text:&TextOverlay,r:&mut AnnotationRect){
    let(x,y,w,h)=(r.x,r.y,r.width,r.height);
    *r=match text.rotation{
        90=>AnnotationRect{x:text.x-y-h,y:text.y+x,width:h,height:w},
        180=>AnnotationRect{x:text.x-x-w,y:text.y-y-h,width:w,height:h},
        270=>AnnotationRect{x:text.x+y,y:text.y-x-w,width:h,height:w},
        _=>AnnotationRect{x:text.x+x,y:text.y+y,width:w,height:h},
    };
}

fn character_fits(character: &PdfTextCharacter, bounds: &AnnotationRect) -> bool {
    let epsilon = 0.01;
    let PdfTextCharacter { x, y, width, height, .. } = *character;
    [x, y, width, height].into_iter().all(f32::is_finite)
        && x >= bounds.x - epsilon
        && y >= bounds.y - epsilon
        && x + width <= bounds.x + bounds.width + epsilon
        && y + height <= bounds.y + bounds.height + epsilon
}

fn fits_visible_crop(
    candidate: &[PdfTextCharacter],
    original: &[PdfTextCharacter],
    original_offsets: &[usize],
    edits: &[(usize, usize, &str)],
    crop: &AnnotationRect,
) -> bool {
    let mut edits = edits.iter().copied().peekable();
    let (mut original_cursor, mut candidate_cursor) = (0, 0);
    let mut offset = 0;
    for character in candidate {
        let start = offset;
        offset += character.text.len();
        if character.text.chars().all(whitespace) || character_fits(character, crop) {
            continue;
        }

        // Text already outside the crop can stay if this character comes
        // from an untouched range and still has the same position and size.
        while let Some(&(edit_start, edit_end, replacement)) = edits.peek() {
            let replacement_start = candidate_cursor + (edit_start - original_cursor);
            if offset <= replacement_start {
                break;
            }
            let replacement_end = replacement_start + replacement.len();
            if start < replacement_end {
                return false;
            }
            original_cursor = edit_end;
            candidate_cursor = replacement_end;
            edits.next();
        }
        let original_start = original_cursor + (start - candidate_cursor);
        let original_character = original_offsets.binary_search(&original_start)
            .ok().and_then(|index| original.get(index));
        if original_character != Some(character) {
            return false;
        }
    }
    true
}

impl WorkerRuntime{
    fn added_text_fits_crop(
        &self, text: &TextOverlay, original: &[PdfTextCharacter], layout: &[PdfTextCharacter],
        offsets: &[usize], edits: &[(usize, usize, &str)], crop: &AnnotationRect,
        standard: &mut HashMap<TextFont, StandardInk>,
    ) -> EngineResult<bool> {
        let fits = |layout, original| fits_visible_crop(layout, original, offsets, edits, crop);
        if text.shaping.is_some() { return Ok(fits(layout, original)); }
        let (original, layout) = if let Some(id) = text.font_id.as_deref() {
            let font = self.fonts.get(id)?;
            let face = font.face()?;
            let em = f32::from(face.units_per_em());
            let measure = |value, _: &str| {
                let glyph = face.glyph_index(value).ok_or_else(invalid)?;
                let ink = face.glyph_bounding_box(glyph).ok_or_else(invalid)?;
                Ok([ink.x_min, ink.y_min, ink.x_max, ink.y_max].map(|b| f32::from(b) / em))
            };
            (legacy_crop_ink(text, original, measure)?, legacy_crop_ink(text, layout, measure)?)
        } else {
            let ink = match standard.entry(text.font_name) {
                std::collections::hash_map::Entry::Occupied(entry) => entry.into_mut(),
                std::collections::hash_map::Entry::Vacant(entry) => entry.insert(standard_ink(&self.pdfium, text.font_name)?),
            };
            let measure = |_, value: &str| {
                let code = persistence::win_ansi(value)?;
                let [code] = code.as_slice() else { return Err(invalid()); };
                ink[usize::from(*code)].ok_or_else(invalid)
            };
            (legacy_crop_ink(text, original, measure)?, legacy_crop_ink(text, layout, measure)?)
        };
        Ok(fits_visible_crop(&layout, &original, offsets, edits, crop))
    }

    fn workspace_overlay_characters(&self,text:&TextOverlay,page:&PagePlan)->EngineResult<Vec<PdfTextCharacter>>{
        let custom=text.font_id.as_deref().map(|id|self.fonts.get(id)).transpose()?;
        validate_text(text,page.width,page.height,custom.as_deref())?;
        if text.text.chars().count()>250_000{return Err(invalid());}
        let mut characters=if text.shaping.is_some(){
            #[cfg(feature="shaped-text")]
            {crate::prepare_text_overlay(custom.as_deref().ok_or_else(invalid)?,text)?.characters}
            #[cfg(not(feature="shaped-text"))]
            {return Err(invalid());}
        }else{
            let mut chars=Vec::new();let mut x=0.;let mut y=0.;
            for ch in text.text.chars(){
                let delimiter=matches!(ch,'\n'|'\r');let value=ch.to_string();
                let width=if delimiter{0.}else{custom.as_ref().map_or_else(||super::super::persistence::text_advance(&value,text.font_name),|font|font.advance(ch))?*text.font_size};
                chars.push(PdfTextCharacter{text:value,x,y,width,height:text.font_size*1.2});
                if ch=='\n'{x=0.;y+=text.font_size*1.2;}else{x+=width;}
            }chars
        };
        if characters.iter().map(|c|c.text.as_str()).collect::<String>()!=text.text{return Err(invalid());}
        for c in &mut characters{let mut r=AnnotationRect{x:c.x,y:c.y,width:c.width,height:c.height};rotate(text,&mut r);c.x=r.x;c.y=r.y;c.width=r.width;c.height=r.height;}
        Ok(characters)
    }
    pub(super) fn plan_workspace_overlays(&self,page:&PagePlan,intent:&WorkspaceReplacementIntent,replacements:&ReplacementText<'_>,chosen:&impl Fn(&str,usize)->bool,rows:&mut Vec<WorkspaceReplacementMatch>,patches:&mut Vec<WorkspaceOverlayReplacement>,snippet_view:Option<&AnnotationRect>,include_identities:bool,standard:&mut HashMap<TextFont,StandardInk>)->EngineResult<()>{
        let annotate=self.document(&page.source_id)?.policy.as_ref().is_none_or(|p|p.protection.permissions().annotate);
        let bounds = AnnotationRect { x: 0., y: 0., width: page.width, height: page.height };
        let viewport = page.crop.as_ref().unwrap_or(&bounds);
        let mut characters_total=0usize;
        for overlay in &page.overlays{
            let Overlay::Text(text)=overlay else{continue};
            characters_total=characters_total.checked_add(text.text.chars().count()).filter(|n|*n<=250_000).ok_or_else(invalid)?;
            let characters=self.workspace_overlay_characters(text,page)?;
            let mut offsets=Vec::with_capacity(characters.len()+1);let mut offset=0;for c in &characters{offsets.push(offset);offset+=c.text.len();}offsets.push(offset);
            let owner=include_identities.then(|| {
                let mut hash=Sha256::new();
                hash.update((text.id.len() as u64).to_le_bytes());
                hash.update(text.id.as_bytes());
                hash.update(text.text.as_bytes());
                hash.finalize()
            });
            let mut edits=Vec::new();let start=rows.len();
            for range in SearchMatches::new(characters.iter().map(|c|c.text.as_str()),&intent.query,intent.options){
                let rects=super::super::page_search::merge_rects(&characters[range.clone()],matches!(text.rotation,90|270));
                if !visible(&rects, viewport) { continue; }
                let clipped = !match_fits_crop(&rects, viewport);
                let index = rows.len();
                let selected = chosen(&page.id, index);
                let mut unchanged = false;
                if selected && !clipped {
                    let (start,end)=(offsets[range.start],offsets[range.end]);
                    let matched=&text.text[start..end];
                    let insertion=replacements.for_match(matched);
                    unchanged = matched == insertion;
                    if !unchanged && annotate {
                        edits.push((start,end,insertion));
                    }
                }
                let snippet = if clipped { None } else {
                    snippet_view.and_then(|view| super::super::replacement_plan::replacement_snippet(&characters, range.clone(), view, 1.))
                };
                let blocker = if clipped { Some(CLIPPED_MATCH.into()) } else {
                    (!annotate && !unchanged).then(|| "This PDF does not permit changes to added text annotations.".into())
                };
                let match_identity=owner.as_ref().filter(|_|!clipped&&!rects.is_empty()).map(|owner|
                    ReplacementMatchIdentity::for_range(b"Folio added text\0",owner,offsets[range.start],offsets[range.end],&rects,None));
                rows.push(WorkspaceReplacementMatch{match_index:index,overlay_id:Some(text.id.clone()),rects,selected,blocker,unchanged,blocker_code:None,paragraph_spans:vec![],match_identity,snippet,source_object_path:None});
                if rows.len()>1000{return Err(invalid());}
            }
            if edits.is_empty(){continue;}
            let length=edits.iter().try_fold(text.text.len(),|n,(a,b,insertion)|n.checked_sub(b-a)?.checked_add(insertion.len())).ok_or_else(invalid)?;
            let mut replacement=String::new();let mut reason=None;
            if length>512*1024{reason=Some("The added text exceeds the replacement batch limit.");}
            else{
                replacement=text.text.clone();for &(a,b,insertion) in edits.iter().rev(){replacement.replace_range(a..b,insertion);}
                if replacement==text.text{continue;}
                if !replacement.is_empty(){
                    let mut candidate = text.clone();
                    candidate.text = replacement.clone();
                    let does_not_fit = "The replacement does not fit the page or its saved text area with the current font.";
                    reason = match self.workspace_overlay_characters(&candidate, page) {
                        Ok(layout) if layout.iter().filter(|c| !c.text.chars().all(whitespace))
                            .all(|c| character_fits(c, &bounds)) => {
                            match self.added_text_fits_crop(
                                text, &characters, &layout, &offsets, &edits, viewport, standard,
                            ) {
                                Ok(true) => None,
                                Ok(false) => Some("The replacement would extend outside the visible page."),
                                Err(_) => Some("The replacement's printed bounds could not be verified at the visible page crop."),
                            }
                        }
                        _ => Some(does_not_fit),
                    };
                }
            }
            if let Some(reason)=reason{for row in &mut rows[start..]{if row.selected && !row.unchanged && row.blocker.is_none(){row.blocker=Some(reason.into());}}}
            else{patches.push(WorkspaceOverlayReplacement{page_id:page.id.clone(),overlay_id:text.id.clone(),expected_text:text.text.clone(),text:(!replacement.is_empty()).then_some(replacement)});}
        }Ok(())
    }
}
