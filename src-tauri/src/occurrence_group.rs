//! Existing group proofs on a private page, followed by complete-source publication.
use super::*;

pub(super) enum Request {
    Inspect{source:String,page:usize,indices:Vec<usize>,reply:mpsc::Sender<EngineResult<TextGroupPreview>>},
    Replace{source:String,occurrences:Vec<usize>,selected:usize,indices:Vec<usize>,expected:Option<String>,replacement:String,crop:Option<AnnotationRect>,reply:mpsc::Sender<EngineResult<(PageContentReplacement,String)>>},
}

impl PdfEngine {
    pub fn inspect_occurrence_text_group(&self,source_id:&str,page_index:usize,indices:&[usize])->EngineResult<TextGroupPreview>{
        let (reply,receive)=mpsc::channel();
        self.send(WorkerRequest::OccurrenceGroup(Request::Inspect{source:source_id.into(),page:page_index,indices:indices.to_vec(),reply}))?;
        self.in_points(source_id,page_index,receive.recv().map_err(|_|EngineError::WorkerStopped)?)
    }
    pub fn replace_text_group_occurrence(&self,source_id:&str,occurrences:&[usize],selected:usize,indices:&[usize],expected:&str,replacement:&str)->EngineResult<PageContentReplacement>{
        self.replace_text_group_occurrence_within(source_id,occurrences,selected,indices,expected,replacement,None)
    }
    pub fn replace_text_group_occurrence_within(&self,source_id:&str,occurrences:&[usize],selected:usize,indices:&[usize],expected:&str,replacement:&str,crop:Option<&AnnotationRect>)->EngineResult<PageContentReplacement>{
        self.replace_occurrence_group(source_id,occurrences,selected,indices,Some(expected),replacement,crop)
            .map(|(document, _)| document)
    }

    /// Automation has already bound the exact source bytes and object indices
    /// using inspected selection IDs. Return the text from the replacement proof.
    pub(crate) fn replace_resolved_text_group(
        &self, source_id: &str, occurrences: &[usize], selected: usize,
        indices: &[usize], replacement: &str,
    ) -> EngineResult<(PageContentReplacement, String)> {
        self.replace_occurrence_group(source_id,occurrences,selected,indices,None,replacement,None)
    }

    fn replace_occurrence_group(
        &self, source_id: &str, occurrences: &[usize], selected: usize, indices: &[usize],
        expected: Option<&str>, replacement: &str, crop: Option<&AnnotationRect>,
    ) -> EngineResult<(PageContentReplacement, String)> {
        if occurrences.is_empty()||occurrences.len()>100_000||selected>=occurrences.len(){return Err(EngineError::InvalidRequest("Invalid group page occurrence selection.".into()));}
        let (reply,receive)=mpsc::channel();
        let crop=crop.map(|rect|self.in_raw(source_id,occurrences[selected],rect)).transpose()?;
        self.send(WorkerRequest::OccurrenceGroup(Request::Replace{source:source_id.into(),occurrences:occurrences.to_vec(),selected,indices:indices.to_vec(),expected:expected.map(str::to_owned),replacement:replacement.into(),crop,reply}))?;
        let (mut result, old_text)=receive.recv().map_err(|_|EngineError::WorkerStopped)??;
        result.document=self.document_in_points(Ok(result.document))?;
        Ok((result,old_text))
    }
}

impl WorkerRuntime {
    pub(super) fn handle_occurrence_group(&mut self,request:Request){
        match request {
            Request::Inspect{source,page,indices,reply}=>{
                // Check the complete source first: projection may omit catalog tags.
                let result=self.group_source_admission(&source).and_then(|()|
                    self.with_text_projection(&source,page,|rt,id|rt.inspect_text_group(id,0,&indices)));
                let _=reply.send(result);
            }
            Request::Replace{source,occurrences,selected,indices,expected,replacement,crop,reply}=>{
                let mut old_text=String::new();
                let result=self.group_source_admission(&source).and_then(|()|
                    self.publish_text_occurrence(&source,&occurrences,selected,|rt,page|
                        rt.with_text_projection(&source,page,|rt,id|{
                            let (document, text)=rt.replace_text_group_checked(
                                id,0,&indices,expected.as_deref(),&replacement,crop.as_ref(),
                            )?;
                            old_text=text;
                            Ok(document)
                        }))).map(|published|(published,old_text));
                if let Err(mpsc::SendError(Ok((result,_))))=reply.send(result){self.discard_unpublished_source(&result.document.id);}
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use lopdf::{dictionary,Document,Stream,Object};
    #[test]
    fn group_transaction_releases_private_documents_and_abandoned_results(){
        let root=PathBuf::from(env!("CARGO_MANIFEST_DIR"));
        let mut rt=WorkerRuntime::new(&root.join("resources/pdfium/pdfium.dll"),Arc::new(FontRegistry::new())).unwrap();
        let mut pdf=Document::with_version("1.7");let pages=pdf.new_object_id();
        let font=pdf.add_object(dictionary!{"Type"=>"Font","Subtype"=>"Type1","BaseFont"=>"Courier"});
        let stream=pdf.add_object(Stream::new(dictionary!{},b"BT /F1 12 Tf 50 240 Td (Old) Tj ( words) Tj ET".to_vec()));
        let page=pdf.add_object(dictionary!{"Type"=>"Page","Parent"=>pages,"MediaBox"=>vec![0.into(),0.into(),300.into(),400.into()],"Resources"=>dictionary!{"Font"=>dictionary!{"F1"=>font}},"Contents"=>stream});
        pdf.objects.insert(pages,dictionary!{"Type"=>"Pages","Count"=>1,"Kids"=>vec![Object::Reference(page)]}.into());
        let root=pdf.add_object(dictionary!{"Type"=>"Catalog","Pages"=>pages});pdf.trailer.set("Root",root);
        let source=rt.register_generated_document(crate::pdf_output::save(&mut pdf).unwrap(),"Group.pdf").unwrap();
        pdf.get_dictionary_mut(page).unwrap().set("PieceInfo",dictionary!{});
        let guarded=rt.register_generated_document(crate::pdf_output::save(&mut pdf).unwrap(),"Guarded.pdf").unwrap();
        let before=rt.documents.len();
        for case in ["stale","publication","abandoned","success","noop","resolved"]{
            let (reply,receive)=mpsc::channel();let receive=if case=="abandoned"{drop(receive);None}else{Some(receive)};
            let expected=match case {"resolved"=>None,"stale"=>Some("stale".into()),_=>Some("Old words".into())};
            rt.handle_occurrence_group(Request::Replace{source:if case=="publication"{guarded.id.clone()}else{source.id.clone()},occurrences:vec![0,0],selected:1,indices:vec![0,1],expected,replacement:if case=="noop"{"Old words"}else{"New text"}.into(),crop:None,reply});
            if let Some(receive)=receive{
                let result=receive.recv().unwrap();
                if matches!(case,"success"|"noop"|"resolved"){let (result,text)=result.unwrap();assert_eq!(text,"Old words");assert_eq!(rt.documents.len(),before+1);rt.discard_unpublished_source(&result.document.id);}
                else{let error=result.unwrap_err();assert!(error.to_string().contains(if case=="stale"{"changed"}else{"document-linked"}),"{case}: {error}");}
            }
            assert_eq!(rt.documents.len(),before,"{case}");
        }
        let (reply,receive)=mpsc::channel();rt.handle_occurrence_group(Request::Inspect{source:source.id,page:0,indices:vec![99,100],reply});assert!(receive.recv().unwrap().is_err());assert_eq!(rt.documents.len(),before);
    }
}
