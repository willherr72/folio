//! Source-bound image selections for workers that reopen the same immutable PDF.
use super::invalid;
use crate::{DocumentInfo,EngineResult, ExistingImage,PdfEngine};
use serde_json::{json,Value};
use sha2::{Digest, Sha256};
use std::path::Path;
use super::{image_inputs::ImageInputs,original_snapshot::OriginalSnapshot,text_preview};
#[path="image_edit.rs"]mod edit;
pub(crate) use edit::{ImageAction,ImageEdit,ImageMetadata};
pub(crate) const MAX_REQUEST:usize=32*1024;
pub(crate) const MAX_MANIFEST:usize=32*1024;
pub(crate) fn valid_selection(value:&str)->bool{value.strip_prefix("image-v1-").is_some_and(text_preview::valid_hash)}

pub(crate) fn check_response(value:&Value)->EngineResult<()> {
    super::inspection::bounded_json(value,256*1024).map(|_|())
        .map_err(|_|invalid("Image response exceeds its256 KiB limit."))
}

pub(super) fn inspect(engine:&PdfEngine,info:&DocumentInfo,page:u32,offset:usize)->EngineResult<Value>{
    if page==0 || page>10000 || page as usize>info.pages.len() {
        return Err(invalid("The image page is outside this PDF."));
    }
    let index=page as usize-1;
    // The native facade enforces the same editing/copy policy as desktop.
    let images=engine.list_existing_images(&info.id,index)?.images;
    if offset>images.len(){return Err(invalid("Image offset is outside the image list."));}
    let source:[u8;32]=Sha256::digest(engine.source_bytes(&info.id)?.as_ref()).into();
    let mut seen=std::collections::HashSet::new();let mut values=Vec::new();
    for (position,image)in images.iter().enumerate(){
        let id=selection_id(&source,page,image)?;
        if !seen.insert(id.clone()){return Err(invalid("The native image selection is ambiguous."));}
        if position<offset || position>=offset.saturating_add(25){continue;}
        let mut value=json!({"selectionId":id,"corners":image.corners,"bounds":image.bounds,
            "pixelWidth":image.pixel_width,"pixelHeight":image.pixel_height});
        if let Some(crop)=image.crop {value["crop"]=json!(crop);}
        values.push(value);
    }
    let end=offset+values.len();
    let result=json!({"page":page,"width":info.pages[index].width,"height":info.pages[index].height,
        "coordinateSpace":"displayed-page-points","sourceFingerprint":source.iter().map(|b|format!("{b:02x}")).collect::<String>(),
        "offset":offset,"totalImages":images.len(),"nextOffset":if end<images.len(){Some(end)}else{None},"images":values});
    check_response(&result)?;Ok(result)
}

pub(super) fn preview(engine:&PdfEngine,info:&DocumentInfo,edit:ImageEdit,parent:&Path,password:Option<&str>,original:&OriginalSnapshot,inputs:&ImageInputs)->EngineResult<Value>{
    edit.validate()?;
    if edit.page as usize>info.pages.len(){return Err(invalid("The image page is outside this PDF."));}
    let index=edit.page as usize-1;
    let images=engine.list_existing_images(&info.id,index)?.images;
    let source:[u8;32]=Sha256::digest(engine.source_bytes(&info.id)?.as_ref()).into();
    let mut found=None;
    for image in images{
        if selection_id(&source,edit.page,&image)?==edit.selection_id{
            if found.is_some(){return Err(invalid("The image selection is ambiguous."));}found=Some(image);
        }
    }
    let image=found.ok_or_else(||invalid("The image selection is stale or unavailable. Inspect this PDF again."))?;
    let metadata=ImageMetadata::new(&image,edit.action.clone(),inputs)?;
    let unchanged=edit.action.unchanged(&image);
    let _held=edit.action.image_id().map(|id|inputs.install(&engine.images(),id)).transpose()?;
    let order=(0..info.pages.len()).collect::<Vec<_>>();
    // Even identity edits go through the native permission, source and geometry proofs.
    let changed=match &edit.action{
        ImageAction::Replace{image_id,fit_mode}=>engine.preview_image_replacement_occurrence(&info.id,&order,index,&image.object_path,&image.selection_id,image_id,*fit_mode)?,
        _=>engine.preview_image_edit_occurrence(&info.id,&order,index,&image.object_path,&image.selection_id,edit.action.native().ok_or_else(||invalid("Invalid native image action."))?)?,
    };
    text_preview::publish(engine,info,changed,text_preview::PreviewDescription{
        unchanged_input:unchanged.then_some(original),source_fingerprint:source.iter().map(|b|format!("{b:02x}")).collect(),
        page:edit.page,selection_id:edit.selection_id,old_text:String::new(),replacement:String::new(),
        substitute_font:None,paragraph:None,form:None,image:Some(metadata),comment_action:None,
    },parent,password)
}

fn selection_id(source: &[u8; 32], page: u32, image: &ExistingImage) -> EngineResult<String> {
    if !(1..=10000).contains(&page) || image.object_path.is_empty()
        || image.object_path.len()>13 || image.object_path.iter().any(|i|*i>=100_000)
        || image.pixel_width==0 || image.pixel_height==0
        || image.bounds.width<=0. || image.bounds.height<=0.
        || image.corners.iter().any(|p|!p.x.is_finite()||!p.y.is_finite())
        || [image.bounds.x,image.bounds.y,image.bounds.width,image.bounds.height].iter().any(|v|!v.is_finite())
    {return Err(invalid("The native image descriptor is invalid."));}
    if let Some(crop)=image.crop {crop.validate()?;}
    let mut digest=Sha256::new();
    digest.update(b"folio-image-selection-v1\0");digest.update(source);digest.update(page.to_be_bytes());
    digest.update((image.object_path.len()as u32).to_be_bytes());
    for index in &image.object_path {digest.update((*index as u64).to_be_bytes());}
    for value in image.corners.iter().flat_map(|p|[p.x,p.y])
        .chain([image.bounds.x,image.bounds.y,image.bounds.width,image.bounds.height])
    {digest.update((if value==0. {0f32}else{value}).to_bits().to_be_bytes());}
    digest.update(image.pixel_width.to_be_bytes());digest.update(image.pixel_height.to_be_bytes());
    match image.crop {
        None=>digest.update([0]),
        Some(crop)=>{
            digest.update([1]);
            for value in [crop.left,crop.top,crop.right,crop.bottom] {
                digest.update((if value==0. {0f64}else{value}).to_bits().to_be_bytes());
            }
        }
    }
    Ok(format!("image-v1-{}",digest.finalize().iter().map(|b|format!("{b:02x}")).collect::<String>()))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{AnnotationRect, ImageCrop, Point};

    fn image() -> ExistingImage {
        ExistingImage {
            object_path: vec![2, 0], selection_id: "a".repeat(64),
            corners: [Point{x:10.,y:20.},Point{x:30.,y:20.},Point{x:30.,y:40.},Point{x:10.,y:40.}],
            bounds: AnnotationRect{x:10.,y:20.,width:20.,height:20.},
            pixel_width: 16, pixel_height: 16, crop: None,
        }
    }

    #[test]
    fn separate_workers_keep_one_source_image_selection_identity() {
        let first = image(); let mut reopened = first.clone(); reopened.selection_id = "b".repeat(64);
        let original = selection_id(&[1;32],1,&first).unwrap();
        assert_eq!(original,selection_id(&[1;32],1,&reopened).unwrap());
        assert!(original.starts_with("image-v1-") && original.len()==73);
    }

    #[test]
    fn selections_bind_source_page_shared_occurrence_geometry_and_crop() {
        let original = image(); let id = selection_id(&[1;32],1,&original).unwrap();
        assert_ne!(id,selection_id(&[2;32],1,&original).unwrap());
        assert_ne!(id,selection_id(&[1;32],2,&original).unwrap());
        for kind in 0..5 {
            let mut changed=original.clone();
            match kind {0=>changed.object_path=vec![3,0],1=>changed.corners[0].x+=1.,2=>changed.bounds.width+=1.,3=>changed.pixel_width+=1,_=>changed.crop=Some(ImageCrop{left:0.1,..ImageCrop::FULL})}
            assert_ne!(id,selection_id(&[1;32],1,&changed).unwrap(),"descriptor mutation {kind}");
        }
    }

    #[test]
    fn malformed_descriptors_cannot_be_hashed_into_valid_selections() {
        for kind in 0..8 {
            let mut changed=image();
            match kind {0=>changed.corners[0].x=f32::NAN,1=>changed.bounds.width=0.,2=>changed.bounds.y=f32::INFINITY,3=>changed.object_path.clear(),4=>changed.pixel_height=0,5=>changed.crop=Some(ImageCrop{right:0.,..ImageCrop::FULL}),6=>changed.object_path=vec![0;14],_=>changed.object_path=vec![100_000]}
            assert!(selection_id(&[1;32],1,&changed).is_err(),"malformed descriptor {kind}");
        }
        for page in [0,10001] {assert!(selection_id(&[1;32],page,&image()).is_err());}
    }
}
