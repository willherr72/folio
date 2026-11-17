//! Read-only reader links in physical source-display coordinates.
use super::*;
use crate::bookmarks::PdfValue;
use serde::Serialize;

#[derive(Debug,Clone,Serialize)]
#[serde(rename_all="camelCase")]
pub struct PageLinks {
    pub links:Vec<PageLink>,
    pub unsupported_count:usize,
    pub hidden_count:usize,
}
#[derive(Debug,Clone,Serialize)]
#[serde(rename_all="camelCase")]
pub struct PageLink {
    pub annotation_index:usize,
    pub regions:Vec<[Point;4]>,
    pub target:LinkTarget,
}
#[derive(Debug,Clone,Serialize)]
#[serde(rename_all="camelCase")]
pub struct LinkTarget {
    pub page_index:usize,
    #[serde(skip_serializing_if="Option::is_none")]
    pub point:Option<LinkPoint>,
    #[serde(skip_serializing_if="Option::is_none")]
    pub rect:Option<AnnotationRect>,
}
#[derive(Debug,Clone,Serialize)]
pub struct LinkPoint {
    pub x:Option<f32>,
    pub y:Option<f32>,
}
fn bad(message:&str)->EngineError{EngineError::InvalidRequest(format!("PDF reader links: {message}"))}
fn check_geometry(g:PageGeometry,unit:f32)->EngineResult<()> {
    if ![g.left,g.bottom,g.right,g.top,unit].iter().all(|v|v.is_finite())||unit<=0.||!matches!(g.rotation,0|90|180|270){return Err(bad("invalid page geometry"));}
    let (width,height)=(g.raw_width()*unit,g.raw_height()*unit);
    if !width.is_finite()||!height.is_finite()||width<=0.||height<=0.{return Err(bad("page size exceeds supported geometry"));}Ok(())
}
fn physical_point(g:PageGeometry,unit:f32,x:f32,y:f32)->EngineResult<Point>{
    let mut p=g.pdf_to_displayed(x,y);
    if !p.x.is_finite()||!p.y.is_finite(){return Err(bad("coordinate overflow"));}
    p.scale(unit)?;Ok(p)
}
fn coordinate(value:Option<&PdfValue>)->EngineResult<Option<f32>>{
    match value{
        Some(PdfValue::Null)=>Ok(None),
        Some(PdfValue::Integer(v))=>Ok(Some(*v as f32)),
        Some(PdfValue::Real(v))if v.is_finite()=>Ok(Some(*v)),
        _=>Err(bad("invalid destination coordinate")),
    }
}
fn target_page(value:&PdfValue)->EngineResult<usize>{
    let PdfValue::Array(values)=value else{return Err(bad("invalid destination"));};
    let Some(PdfValue::Page(page))=values.first() else{return Err(bad("missing target identity"));};
    page.parse().ok().filter(|v|*v<10_000).ok_or_else(||bad("invalid target identity"))
}
fn target(value:&PdfValue,g:PageGeometry,unit:f32)->EngineResult<LinkTarget>{
    check_geometry(g,unit)?;
    let page_index=target_page(value)?;
    let PdfValue::Array(values)=value else{unreachable!()};
    let Some(PdfValue::Name(mode))=values.get(1) else{return Err(bad("missing target view"));};
    let mut result=LinkTarget{page_index,point:None,rect:None};
    let (x,y)=match mode.as_slice(){
        b"Fit"|b"FitB"=>return Ok(result),
        b"XYZ"=>(coordinate(values.get(2))?,coordinate(values.get(3))?),
        b"FitH"|b"FitBH"=>(Some(g.left),coordinate(values.get(2))?),
        b"FitV"|b"FitBV"=>(coordinate(values.get(2))?,Some(g.top)),
        b"FitR"=>{
            let mut n=[0.;4];for(i,slot)in n.iter_mut().enumerate(){*slot=coordinate(values.get(i+2))?.ok_or_else(||bad("null destination rectangle"))?;}
            let a=physical_point(g,unit,n[0],n[1])?;let b=physical_point(g,unit,n[2],n[3])?;
            let rect=AnnotationRect{x:a.x.min(b.x),y:a.y.min(b.y),width:(a.x-b.x).abs(),height:(a.y-b.y).abs()};
            if !rect.width.is_finite()||!rect.height.is_finite()||rect.width<=0.||rect.height<=0.{return Err(bad("invalid target rectangle"));}
            result.rect=Some(rect);return Ok(result);
        }
        _=>return Err(bad("unsupported target view")),
    };
    let p=physical_point(g,unit,x.unwrap_or(g.left),y.unwrap_or(g.top))?;
    let (has_x,has_y)=if matches!(g.rotation,90|270){(y.is_some(),x.is_some())}else{(x.is_some(),y.is_some())};
    result.point=Some(LinkPoint{x:has_x.then_some(p.x),y:has_y.then_some(p.y)});Ok(result)
}
fn region(quad:[f32;8],g:PageGeometry,unit:f32)->EngineResult<[Point;4]>{
    let mut points=[Point{x:0.,y:0.};4];
    for (p,xy)in points.iter_mut().zip(quad.chunks_exact(2)){*p=physical_point(g,unit,xy[0],xy[1])?;}
    let area=(0..4).map(|i|{let(a,b)=(points[i],points[(i+1)%4]);a.x as f64*b.y as f64-a.y as f64*b.x as f64}).sum::<f64>();
    if !area.is_finite()||area==0.{return Err(bad("collapsed link region"));}Ok(points)
}
fn check_response(value:&PageLinks)->EngineResult<()> {
    if serde_json::to_vec(value).map_err(|_|bad("response cannot be serialized"))?.len()>256*1024{return Err(bad("response exceeds limits"));}Ok(())
}
impl PdfEngine {
    pub fn list_page_links(&self,source_id:&str,page_index:usize)->EngineResult<PageLinks>{
        let(reply,receive)=mpsc::channel();self.send(WorkerRequest::ListPageLinks{source_id:source_id.into(),page_index,reply})?;
        receive.recv().map_err(|_|EngineError::WorkerStopped)?
    }
}
impl WorkerRuntime {
    pub(super) fn list_page_links(&self,source_id:&str,page_index:usize)->EngineResult<PageLinks>{
        let source=self.document(source_id)?;
        if source.for_printing{return Err(EngineError::PermissionDenied("reading internal PDF links"));}
        let bytes=source.bytes()?;let doc=crate::request_parse::read(&bytes,crate::request_parse::Policy::Strict64).map_err(|_|bad("source metadata is unreadable"))?;
        if doc.get_pages().len()!=source.document.page_count(){return Err(bad("source page mapping differs from renderer"));}
        let raw=crate::bookmarks::reader_links::read(&doc,page_index)?;
        let units=source.units()?;
        let geometry=|index:usize|->EngineResult<(PageGeometry,f32)>{
            let unit=*units.get(index).ok_or_else(||bad("missing page units"))?;
            let pdf=source.pdf()?;let page=pdf.pages().get(i32::try_from(index).map_err(|_|bad("page index exceeds limits"))?)?;
            let g=page_geometry(&page)?;check_geometry(g,unit)?;Ok((g,unit))
        };
        let(source_geometry,source_unit)=geometry(page_index)?;
        let mut geometries=HashMap::from([(page_index,(source_geometry,source_unit))]);
        let mut result=PageLinks{links:Vec::new(),unsupported_count:raw.unsupported_count,hidden_count:raw.hidden_count};
        for link in raw.links{
            let convert=(||->EngineResult<PageLink>{
                let index=target_page(&link.destination)?;
                let(g,unit)=if let Some(value)=geometries.get(&index){*value}else{let value=geometry(index)?;geometries.insert(index,value);value};
                let target=target(&link.destination,g,unit)?;
                let quads=if link.quadrilaterals.is_empty(){let[l,b,r,t]=link.bounds;vec![[l,b,r,b,r,t,l,t]]}else{link.quadrilaterals};
                let regions=quads.into_iter().map(|q|region(q,source_geometry,source_unit)).collect::<EngineResult<Vec<_>>>()?;
                Ok(PageLink{annotation_index:link.annotation_index,regions,target})
            })();
            match convert{Ok(link)=>result.links.push(link),Err(_)=>result.unsupported_count+=1,}
        }
        check_response(&result)?;Ok(result)
    }
}

#[cfg(test)]
mod tests{
    use super::*;
    #[test]
    fn printing_only_sources_are_not_exposed_as_reader_link_metadata(){
        let engine=PdfEngine::start(std::path::PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("resources/pdfium/pdfium.dll")).unwrap();
        let original=engine.create_blank_document(200.,300.).unwrap();
        let prepared=engine.prepare_print(ExportRequest{pages:vec![PagePlan{id:"print-page".into(),source_id:original.id.clone(),page_index:0,width:200.,height:300.,rotation:0,crop:None,overlays:vec![]}],flatten:false}).unwrap();
        assert!(matches!(engine.list_page_links(&prepared.id,0),Err(EngineError::PermissionDenied(_))));
        engine.close_document(&prepared.id).unwrap();engine.close_document(&original.id).unwrap();
    }
    #[test]
    fn physical_link_geometry_rejects_overflow_and_collapsed_regions(){
        let g=PageGeometry{left:0.,bottom:0.,right:200.,top:300.,rotation:0};
        assert!(check_geometry(g,1.7).is_ok());assert!(check_geometry(g,0.).is_err());assert!(check_geometry(g,f32::MAX).is_err());
        assert!(region([0.;8],g,1.).is_err());assert!(physical_point(g,1.,f32::INFINITY,0.).is_err());
    }
    #[test]
    fn physical_page_link_response_budget_covers_the_complete_public_body(){
        let mut r=PageLinks{links:vec![],unsupported_count:0,hidden_count:0};assert!(check_response(&r).is_ok());
        r.links=vec![PageLink{annotation_index:0,regions:vec![[Point{x:123.12345,y:234.12345};4];32],target:LinkTarget{page_index:1,point:None,rect:None}};1000];
        assert!(check_response(&r).is_err());
    }
}
