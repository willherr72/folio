//! Native reading order and object ownership for read-only replacement plans.
use super::*;
use crate::engine::{page_geometry,reading_characters,PageText,PdfTextCharacter};
use crate::engine::text_edit::ReplacementFont;
use pdfium_render::prelude::*;
use std::collections::HashMap;
use std::ops::Range;

struct Binding {run:PlanningRun,expected:String,bounds:AnnotationRect,reason:Option<String>,verified_source:bool}
#[cfg(test)]
thread_local!{pub(super) static LAST_DIRECT:std::cell::Cell<bool>=const{std::cell::Cell::new(true)};}
#[cfg(test)]
thread_local!{pub(in crate::engine) static PAGE_READS:std::cell::Cell<usize>=const{std::cell::Cell::new(0)};}
#[cfg(test)]
thread_local!{pub(super) static ROOT_PROOFS:std::cell::Cell<usize>=const{std::cell::Cell::new(0)};}

fn collect<'a>(object:PdfPageObject<'a>,path:Vec<usize>,lookup:&HashMap<Vec<usize>,usize>,ordered:&[&[usize]],objects:&mut Vec<PdfPageTextObject<'a>>,indices:&mut Vec<usize>,visits:&mut usize)->EngineResult<()> {
    *visits+=1;if *visits>100_000||path.len()>13{return Err(invalid());}
    let at=ordered.partition_point(|candidate|*candidate<path.as_slice());
    if !ordered.get(at).is_some_and(|candidate|candidate.starts_with(&path)){return Ok(());}
    match object {
        PdfPageObject::Text(text)=>if let Some(index)=lookup.get(&path){objects.push(text);indices.push(*index);},
        PdfPageObject::XObjectForm(form)=>for i in form.as_range(){let mut child=path.clone();child.push(i as usize);collect(form.get(i)?,child,lookup,ordered,objects,indices,visits)?;},
        _=>(),
    }
    Ok(())
}

#[derive(Hash,PartialEq,Eq)]
struct CharacterKey<'a> {text:&'a str,bounds:[u32;4]}
fn key(character:&PdfTextCharacter)->Option<CharacterKey<'_>>{
    let bounds=[character.x,character.y,character.width,character.height];
    bounds.iter().all(|v|v.is_finite()).then(||CharacterKey{text:&character.text,bounds:bounds.map(|v|if v==0.{0}else{v.to_bits()})})
}

fn consecutive_character_spans<'a>(
    characters: impl Iterator<Item = &'a PdfTextCharacter>,
) -> HashMap<CharacterKey<'a>, Option<Range<usize>>> {
    let mut spans = HashMap::new();
    for (index, character) in characters.enumerate() {
        let Some(key) = key(character) else { continue };
        spans.entry(key).and_modify(|span: &mut Option<Range<usize>>| match span {
            Some(span) if span.end == index => span.end += 1,
            _ => *span = None,
        }).or_insert(Some(index..index + 1));
    }
    spans
}

fn copied_character_sources<'a>(
    original: impl Iterator<Item = &'a PdfTextCharacter>,
    copied: &'a [PdfTextCharacter],
    sources: &[Option<SourceRange>],
) -> Vec<Option<SourceRange>> {
    let original_spans = consecutive_character_spans(original);
    let mut mapped = vec![None; copied.len()];
    for (key, copied_span) in consecutive_character_spans(copied.iter()) {
        let (Some(copied_span), Some(Some(original_span))) = (copied_span, original_spans.get(&key)) else {
            continue;
        };
        if copied_span.len() != original_span.len() {
            continue;
        }
        // PDFium can emit multiple consecutive letters for one physical box.
        // Only transfer an exact sequence inside one already proved source
        // operand. Shared boxes across operands or separated entries are ambiguous.
        let source = &sources[original_span.clone()];
        if source.len() > 1 && (key.text.chars().all(char::is_whitespace)
            || key.bounds[2] == 0 || key.bounds[3] == 0
            || !source.windows(2).all(|pair| {
                matches!(pair, [Some(left), Some(right)] if left.run_index == right.run_index && left.end == right.start)
            })) {
            continue;
        }
        mapped[copied_span].clone_from_slice(source);
    }
    mapped
}

#[cfg(test)]
mod tests {
    use super::*;

    fn character(text: &str, x: f32) -> PdfTextCharacter {
        PdfTextCharacter { text: text.into(), x, y: 1.0, width: 8.0, height: 12.0 }
    }

    fn source(run_index: usize, start: usize) -> Option<SourceRange> {
        Some(SourceRange { run_index, start, end: start + 1 })
    }

    #[test]
    fn copied_character_sources_require_consecutive_exact_keys_and_one_owned_run() {
        let original = [character("f", 10.0), character("f", 10.0), character("i", 10.0)];
        let contiguous = [source(0, 1), source(0, 2), source(0, 3)];
        assert_eq!(copied_character_sources(original.iter(), &original, &contiguous), contiguous);

        for unproved in [[source(0, 1), source(1, 0), source(0, 3)],
                         [source(0, 1), source(0, 3), source(0, 4)],
                         [source(0, 1), None, source(0, 3)]] {
            assert_eq!(copied_character_sources(original.iter(), &original, &unproved),
                       [None, None, unproved[2].clone()]);
        }
        let separated = [character("f", 10.0), character("i", 10.0), character("f", 10.0)];
        assert_eq!(copied_character_sources(original.iter(), &separated, &contiguous), [None, source(0, 3), None]);
        assert_eq!(copied_character_sources(separated.iter(), &original, &contiguous), [None, None, source(0, 2)]);
        let shifted = [character("f", 10.0), character("f", 10.001), character("i", 10.0)];
        assert_eq!(copied_character_sources(original.iter(), &shifted, &contiguous), [None, None, source(0, 3)]);
    }
}
fn intersects(character:&PdfTextCharacter,bounds:&AnnotationRect)->bool {
    // This only distinguishes invocations already proved to share one actual
    // native object identity. A rectangle never establishes ownership itself.
    let right=character.x+character.width;let bottom=character.y+character.height;
    character.x<=bounds.x+bounds.width&&right>=bounds.x&&character.y<=bounds.y+bounds.height&&bottom>=bounds.y
}

fn bind_collapsed_spaces(
    original: &str,
    expected: &str,
    indices: &[usize],
    raw: &[reading_characters::NativeReadingEntry],
    run_index: usize,
    numeric_columns: bool,
) -> Option<Vec<(usize, SourceRange)>> {
    fn words(text: &str) -> impl Iterator<Item = &str> {
        text.split(' ').filter(|word| !word.is_empty())
    }
    if !words(original).eq(words(expected)) {
        return None;
    }
    let is_space = |index: &usize| raw[*index].character.text == " ";
    let first = indices.iter().position(|index| !is_space(index))?;
    let last = indices.iter().rposition(|index| !is_space(index))?;
    let mut owned = &indices[first..=last];
    if !owned.windows(2).all(|pair| pair[0] + 1 == pair[1]) {
        return None;
    }
    let mut mapped = Vec::with_capacity(owned.len());
    let mut at = original.len() - original.trim_start_matches(' ').len();
    for word in words(original) {
        let spaces = original[at..].bytes().take_while(|&byte| byte == b' ').count();
        let observed = owned.iter().take_while(|index| is_space(index)).count();
        if spaces == observed {
            for (offset, &index) in owned[..observed].iter().enumerate() {
                let start = at + offset;
                mapped.push((index, SourceRange { run_index, start, end: start + 1 }));
            }
        } else if observed != 1 || spaces < 2 {
            return None;
        } else if numeric_columns && spaces >= 3 {
            // Both adjacent words and this space belong to the same text show.
            // The whole gap is known even though no individual space is unique.
            mapped.push((owned[0], SourceRange { run_index, start: at, end: at + spaces }));
        }
        owned = &owned[observed..];
        at += spaces;
        for character in word.chars() {
            let (&index, remaining) = owned.split_first()?;
            if !raw[index].character.text.chars().eq(std::iter::once(character)) {
                return None;
            }
            let end = at + character.len_utf8();
            mapped.push((index, SourceRange { run_index, start: at, end }));
            owned = remaining;
            at = end;
        }
    }
    owned.is_empty().then_some(mapped)
}

impl WorkerRuntime {
    pub(in crate::engine) fn plan_text_replacement_page_raw(&mut self,source:&str,page_index:usize,query:&str,replacement:&str,options:PageSearchOptions,selected:Option<&[usize]>)->EngineResult<TextReplacementPagePlan>{
        if selected.is_some_and(|s|s.len()>1000){return Err(invalid());}
        self.plan_text_replacement_page_with_selection(source,page_index,query,&ReplacementText::new(replacement,false),options,None,false,|_|Ok(selected.map(<[usize]>::to_vec)))
    }
    pub(in crate::engine) fn plan_text_replacement_page_with_selection(&mut self,source:&str,page_index:usize,query:&str,replacement:&ReplacementText<'_>,options:PageSearchOptions,viewport:Option<(&AnnotationRect,f32)>,match_identities:bool,select:impl FnOnce(&[Vec<AnnotationRect>])->EngineResult<Option<Vec<usize>>>)->EngineResult<TextReplacementPagePlan>{
        self.copying_document(source)?;self.editing_document(source)?;
        validate_request(query,replacement.template)?;
        let _reuse=crate::request_parse::Scope::enter();
        #[cfg(test)]PAGE_READS.with(|reads|reads.set(reads.get()+1));
        // Form discovery can register a private projection, so finish it
        // before borrowing the original PDFium page and its character ordinals.
        let mut fonts:HashMap<Vec<usize>,ReplacementFont>=HashMap::new();
        let nested=self.list_complete_form_text_runs_with(source,page_index,|path,run|{
            if let Some(font)=run.replacement_font(){fonts.insert(path.to_vec(),font);}
        })?;
        const CHARACTER_LIMIT:usize=250_000;
        #[cfg(feature="shaped-text")]
        let ocr=self.read_ocr_page_text(source,page_index,Some(CHARACTER_LIMIT))?;
        #[cfg(not(feature="shaped-text"))]
        let ocr:Option<PageText>=None;
        let document=self.document(source)?;
        let fingerprint=document.replacement_fingerprint()?;
        let pdf=document.pdf()?;
        let page=pdf.pages().get(crate::engine::page_index_i32(page_index)?)?;
        let geometry=page_geometry(&page)?;let size=geometry.displayed_size();let text=page.text()?;
        if ocr.is_none()&&text.len().max(0) as usize>CHARACTER_LIMIT {
            return Err(EngineError::InvalidRequest("This page exceeds the 250,000-character reading limit.".into()));
        }
        let copied_reader = ocr.is_none() && geometry.rotation != 0 && crate::engine::simple_forward_text(&page, &text);
        let direct = ocr.is_none() && !copied_reader;
        let raw=reading_characters::read(&text,geometry,Some(CHARACTER_LIMIT))?;
        let canonical=match ocr {
            Some(text)=>text,
            // Use the same characters and ordinals for reading and ownership.
            None if direct=>PageText {
                intrinsic_rotation:geometry.rotation,
                characters:raw.iter().map(|entry|entry.character.clone()).collect(),
            },
            // The rotation-normalized reader still needs exact reconciliation
            // with the original page. It cannot borrow the original ordinals.
            None=>self.read_document_page_text(pdf,page_index,Some(CHARACTER_LIMIT))?,
        };
        let characters=canonical.characters.iter().map(|character|character.text.as_str());
        validate_characters(characters.clone())?;
        let ranges=find_page_ranges(characters,query,options)?;
        let base=TextReplacementPagePlan{
            source_id:source.into(),source_fingerprint:fingerprint,page_index,width:size.width,height:size.height,
            query:query.into(),replacement:replacement.template.into(),options,matches:vec![],edits:vec![],
            selected_count:0,blocked_count:0,batch_blocker:None,can_apply:false,
        };
        if ranges.is_empty() {
            if select(&[])?.is_some_and(|indices|!indices.is_empty()){return Err(invalid());}
            base.check_size()?;
            return Ok(base);
        }
        #[cfg(test)]ROOT_PROOFS.with(|proofs|proofs.set(proofs.get()+1));
        let roots=self.list_transaction_text_runs_with(source,page_index,true,|index,run|{
            if let Some(font)=run.replacement_font(){fonts.insert(vec![index],font);}
        })?;
        let mut bindings=Vec::with_capacity(roots.runs.len()+nested.runs.len());
        for run in roots.runs {
            let expected=run.text;
            let verified_source=run.source_text.is_some();
            let text=run.source_text.unwrap_or_else(||expected.clone());
            bindings.push(Binding{run:PlanningRun{object_path:vec![run.object_index],text,supported:run.supported},expected,bounds:run.bounds,reason:run.reason,verified_source});
        }
        for run in nested.runs {
            bindings.push(Binding{run:PlanningRun{object_path:run.object_path,text:run.text.clone(),supported:run.supported},expected:run.text,bounds:run.bounds,reason:run.reason,verified_source:false});
        }
        let runs=bindings.iter().map(|binding|binding.run.clone()).collect::<Vec<_>>();
        validate_runs(&runs)?;
        let lookup=bindings.iter().enumerate().map(|(i,b)|(b.run.object_path.clone(),i)).collect::<HashMap<_,_>>();
        let mut ordered=bindings.iter().map(|b|b.run.object_path.as_slice()).collect::<Vec<_>>();ordered.sort_unstable();
        let page_objects=page.objects();let mut objects=Vec::new();let mut object_bindings=Vec::new();let mut visits=0;
        for(index,object)in page_objects.iter().enumerate(){collect(object,vec![index],&lookup,&ordered,&mut objects,&mut object_bindings,&mut visits)?;}
        let object_refs=objects.iter().collect::<Vec<_>>();
        let groups=text.character_groups_for_objects(&object_refs);
        let mut native_groups=vec![None;text.len()as usize];let mut group_bindings=Vec::with_capacity(groups.len());
        for(group,(object_indices,character_indices))in groups.into_iter().enumerate(){
            let mut candidates=object_indices.into_iter().map(|i|object_bindings[i]).collect::<Vec<_>>();candidates.sort_unstable();candidates.dedup();
            group_bindings.push(candidates);
            for index in character_indices{native_groups[index]=Some(group);}
        }
        let mut by_run=vec![Vec::new();bindings.len()];
        for(index,entry)in raw.iter().enumerate(){
            if entry.generated {continue;}
            let group=entry.indices.clone().filter_map(|i|native_groups[i]).collect::<Vec<_>>();
            if group.len()!=entry.indices.len()||group.is_empty()||group.iter().any(|g|*g!=group[0]){continue;}
            let candidates=&group_bindings[group[0]];
            let selected=if candidates.len()==1{Some(candidates[0])}else{
                let mut hits=candidates.iter().copied().filter(|i|intersects(&entry.character,&bindings[*i].bounds));
                match(hits.next(),hits.next()){(Some(i),None)=>Some(i),_=>None}
            };
            if let Some(run)=selected{by_run[run].push(index);}
        }
        let mut sources=vec![None;raw.len()];
        for(run,indices)in by_run.iter().enumerate(){
            // Prove the complete logical string, including scalar boundaries.
            // Reader-generated separators never become source byte authority.
            let binding=&bindings[run];
            let original=binding.run.text.as_str();
            let mut bind=|indices:&[usize],start:usize,limit:usize|{
                let mut at=start;
                for &index in indices {
                    let value=&raw[index].character.text;
                    let end=at+value.len();
                    if end>limit||original.get(at..end)!=Some(value.as_str()){break;}
                    sources[index]=Some(SourceRange{run_index:run,start:at,end});at=end;
                }
                if at==limit && indices.last().is_none_or(|&index|sources[index].is_some()){return true;}
                for &index in indices{sources[index]=None;}
                false
            };
            if bind(indices,0,original.len()){continue;}
            if binding.verified_source {
                let numeric_columns = direct && fonts.get(&binding.run.object_path)
                    .is_some_and(ReplacementFont::supports_numeric_columns);
                if let Some(mapped) = bind_collapsed_spaces(original, &binding.expected, indices, &raw, run, numeric_columns) {
                    for (index, range) in mapped {
                        sources[index] = Some(range);
                    }
                    continue;
                }
            }
            // The reader can collapse encoded spaces at the edges of a root
            // operand. Bind the visible body only when the verified operand,
            // object text, and owned characters agree exactly there.
            let body=original.trim_matches(' ');
            if binding.run.object_path.len()!=1||original==binding.expected||body.is_empty()
                ||body!=binding.expected.trim_matches(' '){continue;}
            let visible=|&index:&usize|raw[index].character.text!=" ";
            let Some(first)=indices.iter().position(visible)else{continue;};
            let last=indices.iter().rposition(visible).unwrap();
            let start=original.len()-original.trim_start_matches(' ').len();
            bind(&indices[first..=last],start,start+body.len());
        }
        #[cfg(test)]LAST_DIRECT.with(|value|value.set(direct));
        let owned=if direct {
            canonical.characters.iter().zip(&sources).map(|(character,source)|OwnedCharacter{text:character.text.clone(),source:source.clone()}).collect::<Vec<_>>()
        } else if copied_reader {
            let reconciled = copied_character_sources(raw.iter().map(|entry| &entry.character), &canonical.characters, &sources);
            canonical.characters.iter().zip(reconciled).map(|(character, source)| OwnedCharacter { text: character.text.clone(), source }).collect()
        }else{
            // The OCR reader may mix unrelated text into the canonical page.
            // Only carry over uniquely located native entries in this path.
            let mut raw_lookup:HashMap<CharacterKey<'_>,Option<usize>>=HashMap::new();
            for(index,entry)in raw.iter().enumerate(){if let Some(key)=key(&entry.character){raw_lookup.entry(key).and_modify(|value|*value=None).or_insert(Some(index));}}
            canonical.characters.iter().map(|character|{
                let source=key(character).and_then(|key|raw_lookup.get(&key).copied().flatten()).and_then(|index|sources[index].clone());
                OwnedCharacter{text:character.text.clone(),source}
            }).collect::<Vec<_>>()
        };
        let rotated=matches!(canonical.intrinsic_rotation,90|270);
        let rects=ranges.iter().map(|range|crate::engine::page_search::merge_rects(&canonical.characters[range.clone()],rotated)).collect::<Vec<_>>();
        let selected=select(&rects)?;
        let mut coverage=HashMap::new();
        let planned=plan_page_matches(&owned,&runs,ranges,replacement,selected.as_deref(),|index,insertion|{
            let font=fonts.get(&runs[index].object_path)?;
            *coverage.entry((font.key(),insertion)).or_insert_with(||font.first_missing_character(insertion))
        })?;
        let mut owner_digests = HashMap::<usize, [u8; 32]>::new();
        let matches=planned.matches.into_iter().zip(rects).enumerate().map(|(index,(found,rects))|{
            let source_reason=if let Some(character)=found.missing_character {
                Some(format!("The original font cannot encode U+{:04X} ({character}).",u32::from(character)))
            } else if found.blocker==Some(Blocker::Ineligible){found.source.as_ref().and_then(|range|bindings[range.run_index].reason.clone())}else{None};
            let editable_source=found.source.as_ref().is_some_and(|range|runs[range.run_index].supported);
            let match_identity=if match_identities&&editable_source&&!rects.is_empty(){
                found.source.as_ref().map(|range|{
                    let run=&runs[range.run_index];
                    let owner=owner_digests.entry(range.run_index).or_insert_with(||Sha256::digest(run.text.as_bytes()).into());
                    let root=(run.object_path.len()==1).then(||run.object_path[0]);
                    ReplacementMatchIdentity::for_range(if root.is_some(){b"Folio root text\0"}else{b"Folio form text\0"},owner,range.start,range.end,&rects,root)
                })
            } else if match_identities && !rects.is_empty() && found.paragraph_ranges.len() > 1 {
                let parts = found.paragraph_ranges.iter().map(|range| {
                    let run = &runs[range.run_index];
                    let owner = *owner_digests.entry(range.run_index)
                        .or_insert_with(|| Sha256::digest(run.text.as_bytes()).into());
                    (run.object_path[0], owner, range.start..range.end)
                });
                Some(ReplacementMatchIdentity::for_split_ranges(parts, &rects))
            } else {
                None
            };
            let ranges=if editable_source&&matches!(found.blocker,None|Some(Blocker::NeedsParagraphLayout|Blocker::NeedsRemoval|Blocker::MissingFontCharacter)){found.source.as_slice()}else{&found.paragraph_ranges};
            let paragraph_spans=ranges.iter().map(|range|{
                let run=&runs[range.run_index];
                if run.object_path.len()!=1{return None;}
                Some(ReplacementParagraphSpan{object_index:run.object_path[0],start:run.text.get(..range.start)?.encode_utf16().count(),end:run.text.get(..range.end)?.encode_utf16().count()})
            }).collect::<Option<Vec<_>>>().unwrap_or_default();
            TextReplacementMatch{match_index:index,character_start:found.characters.start,character_end:found.characters.end,rects,
                source_range:found.source.map(|range|TextReplacementSourceRange{object_path:bindings[range.run_index].run.object_path.clone(),start:range.start,end:range.end}),selected:found.selected,blocker:found.blocker,source_reason,paragraph_spans,changes_source:found.changes_source,
                match_identity,snippet:viewport.and_then(|(visible,unit)|replacement_snippet(&canonical.characters,found.characters,visible,unit))}
        }).collect();
        let edits=planned.edits.into_iter().map(|edit|TextBatchEdit{page_index,object_path:edit.object_path,expected_text:bindings[edit.run_index].expected.clone(),replacement:edit.replacement,font_id:None}).collect();
        let mut result=TextReplacementPagePlan{
            matches,edits,selected_count:planned.selected_count,blocked_count:planned.blocked_count,
            batch_blocker:planned.batch_blocker,can_apply:planned.can_apply,..base
        };
        result.enforce_batch_budget();
        result.check_size()?;Ok(result)
    }
}
