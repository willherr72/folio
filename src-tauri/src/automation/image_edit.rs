//! Strict edit intent and informational source/asset metadata for image previews.
use super::invalid;
use crate::{EngineResult,ExistingImage,ExistingImageEdit,ImageCrop,ImageFitMode,ImageTransform};
use crate::automation::{image_inputs::ImageInputs,inspection::bounded_json,paragraph_preview::non_null,text_preview};
use serde::{Deserialize,Serialize};
use std::path::Path;

#[derive(Debug,Clone,Serialize,Deserialize)]
#[serde(tag="kind",rename_all="camelCase",deny_unknown_fields)]
pub(crate) enum ImageAction {
    Transform{transform:ImageTransform},
    Adjust{transform:ImageTransform,crop:ImageCrop},
    Remove{},
    Replace{#[serde(rename="imageId")]image_id:String,#[serde(rename="fitMode")]fit_mode:ImageFitMode},
}
impl ImageAction {
    pub fn validate(&self)->EngineResult<()>{match self {
        Self::Transform{transform}=>transform.validate(),
        Self::Adjust{transform,crop}=>{transform.validate()?;crop.validate()},
        Self::Remove{}=>Ok(()),
        Self::Replace{image_id,..}=>if text_preview::valid_hash(image_id){Ok(())}else{Err(invalid("Use an imageId from the authorized image catalog."))},
    }}
    pub fn image_id(&self)->Option<&str>{match self{Self::Replace{image_id,..}=>Some(image_id),_=>None}}
    pub fn native(&self)->Option<ExistingImageEdit>{match self {
        Self::Transform{transform}=>Some(ExistingImageEdit::Transform{transform:*transform}),
        Self::Adjust{transform,crop}=>Some(ExistingImageEdit::Adjust{transform:*transform,crop:*crop}),
        Self::Remove{}=>Some(ExistingImageEdit::Remove),Self::Replace{..}=>None,
    }}
    pub fn unchanged(&self,image:&ExistingImage)->bool{
        let identity=|t:&ImageTransform|t.delta_x==0.&&t.delta_y==0.&&t.scale_x==1.&&t.scale_y==1.&&t.rotation_degrees==0.;
        match self {Self::Transform{transform}=>identity(transform),Self::Adjust{transform,crop}=>identity(transform)&&*crop==image.crop.unwrap_or(ImageCrop::FULL),_=>false}
    }
}

#[derive(Debug,Clone,Serialize,Deserialize)]
#[serde(rename_all="camelCase",deny_unknown_fields)]
pub(crate) struct ImageEdit {pub version:u32,pub page:u32,pub selection_id:String,pub action:ImageAction}
impl ImageEdit {
    pub fn validate(&self)->EngineResult<()>{
        if self.version!=1 || !(1..=10000).contains(&self.page) || !super::valid_selection(&self.selection_id){return Err(invalid("Choose an inspected image selection and version1 image edit."));}
        self.action.validate()?;bounded_json(self,super::MAX_REQUEST)?;Ok(())
    }
    pub fn read(path:&Path)->EngineResult<Self>{
        let bytes=text_preview::read_bounded(path,super::MAX_REQUEST as u64)?;
        let value:Self=serde_json::from_slice(&bytes).map_err(|_|invalid("The image request must match the declared JSON schema."))?;
        value.validate()?;Ok(value)
    }
}

#[derive(Debug,Clone,Serialize,Deserialize)]
#[serde(deny_unknown_fields)]
struct ImagePoint{x:f32,y:f32}
#[derive(Debug,Clone,Serialize,Deserialize)]
#[serde(deny_unknown_fields)]
struct ImageRect{x:f32,y:f32,width:f32,height:f32}
#[derive(Debug,Clone,Serialize,Deserialize)]
#[serde(rename_all="camelCase",deny_unknown_fields)]
struct ImageDescription {
    corners:[ImagePoint;4],bounds:ImageRect,pixel_width:u32,pixel_height:u32,
    #[serde(default,skip_serializing_if="Option::is_none",deserialize_with="non_null")]
    crop:Option<ImageCrop>,
}
impl ImageDescription {
    fn from_native(image:&ExistingImage)->Self{Self{
        corners:image.corners.map(|p|ImagePoint{x:p.x,y:p.y}),
        bounds:ImageRect{x:image.bounds.x,y:image.bounds.y,width:image.bounds.width,height:image.bounds.height},
        pixel_width:image.pixel_width,pixel_height:image.pixel_height,crop:image.crop,
    }}
    fn validate(&self)->EngineResult<()>{
        if self.pixel_width==0||self.pixel_height==0||self.bounds.width<=0.||self.bounds.height<=0.
            ||self.corners.iter().any(|p|!p.x.is_finite()||!p.y.is_finite())
            ||[self.bounds.x,self.bounds.y,self.bounds.width,self.bounds.height].iter().any(|v|!v.is_finite()){
            return Err(invalid("Invalid image preview source geometry."));
        }
        if let Some(crop)=self.crop{crop.validate()?;}Ok(())
    }
}
#[derive(Debug,Clone,Serialize,Deserialize)]
#[serde(rename_all="camelCase",deny_unknown_fields)]
struct ImageChoice{image_id:String,width:u32,height:u32,mime_type:String,has_alpha:bool,bits_per_channel:u8,bytes:usize}
impl ImageChoice {
    fn validate(&self)->EngineResult<()>{
        if !text_preview::valid_hash(&self.image_id)||self.width==0||self.height==0||self.width>32768||self.height>32768
            ||u64::from(self.width)*u64::from(self.height)>32_000_000||self.bytes==0||self.bytes>64*1024*1024
            ||!matches!(self.mime_type.as_str(),"image/png"|"image/jpeg")||!matches!(self.bits_per_channel,8|16)
            ||(self.mime_type=="image/jpeg"&&self.has_alpha){return Err(invalid("Invalid replacement-image metadata."));}Ok(())
    }
}
#[derive(Debug,Clone,Serialize,Deserialize)]
#[serde(rename_all="camelCase",deny_unknown_fields)]
pub(crate) struct ImageMetadata {
    pub action:ImageAction,old_image:ImageDescription,
    #[serde(default,skip_serializing_if="Option::is_none",deserialize_with="non_null")]
    replacement_asset:Option<ImageChoice>,
}
impl ImageMetadata {
    pub fn new(image:&ExistingImage,action:ImageAction,inputs:&ImageInputs)->EngineResult<Self>{
        let replacement_asset=if let Some(id)=action.image_id(){let asset=inputs.get(id)?;let info=asset.info();Some(ImageChoice{image_id:info.id.clone(),width:info.width,height:info.height,mime_type:info.mime_type.clone(),has_alpha:info.has_alpha,bits_per_channel:info.bits_per_channel,bytes:info.byte_length})}else{None};
        let value=Self{action,old_image:ImageDescription::from_native(image),replacement_asset};value.validate()?;Ok(value)
    }
    pub fn validate(&self)->EngineResult<()>{
        self.action.validate()?;self.old_image.validate()?;
        match(self.action.image_id(),&self.replacement_asset){
            (None,None)=>{},(Some(id),Some(asset))if id==asset.image_id=>asset.validate()?,
            _=>return Err(invalid("Image action and authorized replacement metadata do not agree.")),
        }Ok(())
    }
}
