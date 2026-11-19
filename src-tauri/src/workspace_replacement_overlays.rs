use super::*;
use super::super::search_matching::{SearchMatches,whitespace};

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
    edits: &[(usize, usize)],
    replacement_len: usize,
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
        while let Some(&(edit_start, edit_end)) = edits.peek() {
            let replacement_start = candidate_cursor + (edit_start - original_cursor);
            if offset <= replacement_start {
                break;
            }
            let replacement_end = replacement_start + replacement_len;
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
    pub(super) fn plan_workspace_overlays(&self,page:&PagePlan,intent:&WorkspaceReplacementIntent,chosen:&impl Fn(&str,usize)->bool,rows:&mut Vec<WorkspaceReplacementMatch>,patches:&mut Vec<WorkspaceOverlayReplacement>,snippet_view:Option<&AnnotationRect>)->EngineResult<()>{
        let annotate=self.document(&page.source_id)?.policy.as_ref().is_none_or(|p|p.protection.permissions().annotate);
        let mut characters_total=0usize;
        for overlay in &page.overlays{
            let Overlay::Text(text)=overlay else{continue};
            characters_total=characters_total.checked_add(text.text.chars().count()).filter(|n|*n<=250_000).ok_or_else(invalid)?;
            let characters=self.workspace_overlay_characters(text,page)?;
            let mut offsets=Vec::with_capacity(characters.len()+1);let mut offset=0;for c in &characters{offsets.push(offset);offset+=c.text.len();}offsets.push(offset);
            let mut edits=Vec::new();let start=rows.len();
            for range in SearchMatches::new(characters.iter().map(|c|c.text.as_str()),&intent.query,intent.options){
                let rects=super::super::page_search::merge_rects(&characters[range.clone()],matches!(text.rotation,90|270));if !visible(&rects,page.crop.as_ref()){continue;}
                let index=rows.len();let selected=chosen(&page.id,index);if selected{edits.push((offsets[range.start],offsets[range.end]));}
                let snippet=snippet_view.and_then(|view|super::super::replacement_plan::replacement_snippet(&characters,range,view,1.));
                rows.push(WorkspaceReplacementMatch{match_index:index,overlay_id:Some(text.id.clone()),rects,selected,blocker:(!annotate).then(||"This PDF does not permit changes to added text annotations.".into()),paragraph_spans:vec![],snippet});
                if rows.len()>1000{return Err(invalid());}
            }
            if edits.is_empty()||!annotate{continue;}
            let length=edits.iter().try_fold(text.text.len(),|n,(a,b)|n.checked_sub(b-a)?.checked_add(intent.replacement.len())).ok_or_else(invalid)?;
            let mut replacement=String::new();let mut reason=None;
            if length>512*1024{reason=Some("The added text exceeds the replacement batch limit.");}
            else{
                replacement=text.text.clone();for &(a,b) in edits.iter().rev(){replacement.replace_range(a..b,&intent.replacement);}
                if replacement==text.text{continue;}
                if !replacement.is_empty(){
                    let mut candidate = text.clone();
                    candidate.text = replacement.clone();
                    let bounds = AnnotationRect { x: 0., y: 0., width: page.width, height: page.height };
                    let does_not_fit = "The replacement does not fit the page or its saved text area with the current font.";
                    reason = match self.workspace_overlay_characters(&candidate, page) {
                        Ok(layout) if layout.iter().filter(|c| !c.text.chars().all(whitespace))
                            .all(|c| character_fits(c, &bounds)) => {
                            page.crop.as_ref().filter(|crop| !fits_visible_crop(
                                &layout, &characters, &offsets, &edits, intent.replacement.len(), crop,
                            )).map(|_| "The replacement would extend outside the visible page.")
                        }
                        _ => Some(does_not_fit),
                    };
                }
            }
            if let Some(reason)=reason{for row in &mut rows[start..]{if row.selected{row.blocker=Some(reason.into());}}}
            else{patches.push(WorkspaceOverlayReplacement{page_id:page.id.clone(),overlay_id:text.id.clone(),expected_text:text.text.clone(),text:(!replacement.is_empty()).then_some(replacement)});}
        }Ok(())
    }
}
