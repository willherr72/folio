//! Explicit immutable replacement-image inputs and per-edit registry leases.
use super::{invalid, io};
use crate::{EngineResult, ImageAsset, ImageRegistration, ImageRegistry};
use serde_json::{json, Value};
use sha2::{Digest,Sha256};
use std::{collections::BTreeMap, fs::File, io::Read, path::PathBuf, sync::Arc};

pub(crate) const MAX_FILES:usize=16;
const MAX_FILE_BYTES:usize=64*1024*1024;
const MAX_TOTAL_BYTES:usize=128*1024*1024;

#[derive(Default)]
pub(crate) struct ImageInputs {
    assets:BTreeMap<String,Arc<ImageAsset>>,
    inputs:Vec<String>,
}
impl ImageInputs {
    pub fn load(paths:&[PathBuf])->EngineResult<Self>{Self::load_limited(paths,MAX_FILE_BYTES,MAX_TOTAL_BYTES)}
    fn load_limited(paths:&[PathBuf],per_file:usize,total:usize)->EngineResult<Self>{
        if paths.len()>MAX_FILES {return Err(invalid("Supply at most16 replacement-image files."));}
        let mut result=Self::default();let mut remaining=total;
        for path in paths {
            let mut file=File::open(path).map_err(io)?;
            let before=file.metadata().map_err(io)?;let limit=per_file.min(remaining);
            if !before.is_file() || before.len()==0 || before.len()>limit as u64 {
                return Err(invalid("Images must be nonempty regular files, at most64 MiB each and128 MiB total."));
            }
            let mut bytes=Vec::with_capacity(before.len()as usize);
            file.by_ref().take(limit as u64+1).read_to_end(&mut bytes).map_err(io)?;
            if bytes.len()>limit || bytes.len()as u64!=before.len() || file.metadata().map_err(io)?.len()!=before.len() {
                return Err(invalid("Image bytes exceeded their budget or the file size changed during capture."));
            }
            // Charge every explicit input before deduplicating immutable assets.
            remaining-=bytes.len();
            let id=Sha256::digest(&bytes).iter().map(|b|format!("{b:02x}")).collect::<String>();
            if !result.assets.contains_key(&id){result.assets.insert(id.clone(),Arc::new(ImageAsset::parse(bytes)?));}
            result.inputs.push(id);
        }
        Ok(result)
    }
    pub fn catalog(&self)->Value{
        json!({"images":self.assets.values().map(|asset|{
            let info=asset.info();
            json!({"imageId":info.id,"width":info.width,"height":info.height,"mimeType":info.mime_type,
                "hasAlpha":info.has_alpha,"bitsPerChannel":info.bits_per_channel,"bytes":info.byte_length,
                "inputIndexes":self.inputs.iter().enumerate().filter_map(|(index,id)|(id==&info.id).then_some(index+1)).collect::<Vec<_>>()})
        }).collect::<Vec<_>>()})
    }
    pub fn get(&self,id:&str)->EngineResult<Arc<ImageAsset>>{
        self.assets.get(id).cloned().ok_or_else(||invalid("This replacement image is not authorized. Supply its file with --image and use its catalog imageId."))
    }
    pub fn install(&self,registry:&Arc<ImageRegistry>,id:&str)->EngineResult<ImageInstall>{
        Ok(ImageInstall{registry:registry.clone(),registrations:registry.register_assets(&[self.get(id)?])?})
    }
}
pub(crate) struct ImageInstall {
    registry:Arc<ImageRegistry>,
    registrations:Vec<ImageRegistration>,
}
impl Drop for ImageInstall {fn drop(&mut self){let _=self.registry.release_all(&self.registrations);}}

#[cfg(test)]
mod tests {
    use super::*;
    use image::{DynamicImage, RgbaImage, Rgba, ImageFormat};
    use std::io::Cursor;
    fn png(color:[u8;4])->Vec<u8>{
        let mut output=Cursor::new(Vec::new());
        DynamicImage::ImageRgba8(RgbaImage::from_pixel(2,3,Rgba(color)))
            .write_to(&mut output,ImageFormat::Png).unwrap();
        output.into_inner()
    }
    #[test]
    fn catalog_binds_real_oriented_image_bytes_and_launch_input_indices(){
        let folder=tempfile::tempdir().unwrap();let path=folder.path().join("logo.png");
        let bytes=png([20,80,140,128]);std::fs::write(&path,&bytes).unwrap();
        let inputs=ImageInputs::load(&[path.clone(),path]).unwrap();let value=inputs.catalog();
        let images=value["images"].as_array().unwrap();assert_eq!(images.len(),1);
        let row=&images[0];assert_eq!(row["inputIndexes"],serde_json::json!([1,2]));
        assert_eq!(row["width"],2);assert_eq!(row["height"],3);assert_eq!(row["mimeType"],"image/png");assert_eq!(row["hasAlpha"],true);
        let id=row["imageId"].as_str().unwrap();assert_eq!(id.len(),64);
        assert_eq!(inputs.get(id).unwrap().bytes(),bytes);
        assert!(inputs.get(&"0".repeat(64)).is_err());
        assert!(inputs.get("../logo.png").is_err());
        assert!(!value.to_string().contains(folder.path().to_string_lossy().as_ref()));
    }
    #[test]
    fn snapshot_bytes_and_authority_survive_external_file_change_or_removal(){
        let folder=tempfile::tempdir().unwrap();let path=folder.path().join("logo.png");
        let bytes=png([20,80,140,255]);std::fs::write(&path,&bytes).unwrap();
        let inputs=ImageInputs::load(&[path.clone()]).unwrap();let value=inputs.catalog();
        let id=value["images"][0]["imageId"].as_str().unwrap();
        std::fs::write(&path,b"changed").unwrap();std::fs::remove_file(&path).unwrap();
        assert_eq!(inputs.get(id).unwrap().bytes(),bytes);
    }
    #[test]
    fn inputs_bound_file_count_size_total_and_duplicate_cost_before_admission(){
        let folder=tempfile::tempdir().unwrap();let path=folder.path().join("logo.png");
        let bytes=png([20,80,140,255]);std::fs::write(&path,&bytes).unwrap();
        assert!(ImageInputs::load(&vec![path.clone();17]).is_err());
        assert!(ImageInputs::load_limited(&[path.clone()],bytes.len()-1,bytes.len()*4).is_err());
        assert!(ImageInputs::load_limited(&[path.clone(),path.clone(),path.clone()],bytes.len(),bytes.len()*2).is_err());
        assert!(ImageInputs::load_limited(&[path.clone(),path.clone()],bytes.len(),bytes.len()*2).is_ok());
        let sparse=folder.path().join("too-large.png");let f=std::fs::File::create(&sparse).unwrap();f.set_len(64*1024*1024+1).unwrap();drop(f);
        assert!(ImageInputs::load(&[sparse]).is_err());
        let empty=folder.path().join("empty.png");std::fs::write(&empty,[]).unwrap();
        assert!(ImageInputs::load(&[empty]).is_err());
        assert!(ImageInputs::load(&[folder.path().to_owned()]).is_err());
        std::fs::write(&path,b"not an image").unwrap();assert!(ImageInputs::load(&[path]).is_err());
    }
    #[test]
    fn install_lease_lifetime_preserves_foreign_owners_and_releases_own_assets(){
        let folder=tempfile::tempdir().unwrap();let path=folder.path().join("logo.png");
        std::fs::write(&path,png([20,80,140,255])).unwrap();let inputs=ImageInputs::load(&[path]).unwrap();
        let catalog=inputs.catalog();let id=catalog["images"][0]["imageId"].as_str().unwrap();
        let registry=Arc::new(crate::ImageRegistry::new());
        let foreign=registry.register(png([80,20,10,255])).unwrap();let foreign_ids=registry.ids().unwrap();
        {let _held=inputs.install(&registry,id).unwrap();assert!(registry.get(id).is_ok());assert_eq!(registry.ids().unwrap().len(),foreign_ids.len()+1);}
        assert!(registry.get(id).is_err());assert_eq!(registry.ids().unwrap(),foreign_ids);
        registry.release_all(&[foreign]).unwrap();assert!(registry.ids().unwrap().is_empty());
    }
}
