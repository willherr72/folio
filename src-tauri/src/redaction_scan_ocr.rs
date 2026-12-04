//! Admission and word selection for Folio OCR over a single scan.
use crate::{
    ocr_font::LineMetrics,
    ocr_pdf::{self, OcrRecord},
    redaction_area_paths::AreaRect,
    redaction_content::{invalid, number, require},
    EngineResult,
};
use lopdf::{content::Operation, Document, Object, ObjectId};
use std::collections::HashSet;

pub(super) const ALIAS: &[u8] = b"FolioOCR";

pub(super) struct JpegScan {
    pub ids: [ObjectId; 2],
    pub subsampled_color: bool,
}

pub(super) fn take(
    doc: &Document,
    xobjects: &Object,
    operations: &mut Vec<Operation>,
    images: &mut crate::redaction_images::PageImages<'_, '_>,
    size: [f64; 2],
    forms: &mut HashSet<ObjectId>,
    jpeg_scan: &mut Option<JpegScan>,
    budget: &mut usize,
) -> EngineResult<Option<OcrRecord>> {
    let [body @ .., save, invoke, restore] = operations.as_slice() else {
        return Ok(None);
    };
    if invoke.operator != "Do" || invoke.operands.len() != 1 {
        return Ok(None);
    }
    let direct_xobjects = matches!(xobjects, Object::Dictionary(_));
    let xobjects = doc
        .dereference(xobjects)
        .map_err(|_| invalid())?
        .1
        .as_dict()
        .map_err(|_| invalid())?;
    let alias = invoke.operands[0].as_name().map_err(|_| invalid())?;
    let form_value = xobjects.get(alias).map_err(|_| invalid())?;
    let (id, value) = doc.dereference(form_value).map_err(|_| invalid())?;
    let stream = value.as_stream().map_err(|_| invalid())?;
    let Ok(metadata) = stream.dict.get(b"FolioOCR") else {
        return Ok(None);
    };

    // Prove a single terminal invocation from the initial graphics state.
    // Other Forms and pages with ambiguous paints go through ordinary refusal.
    require(
        save.operator == "q"
            && save.operands.is_empty()
            && restore.operator == "Q"
            && restore.operands.is_empty()
            && xobjects.len() == 2,
    )?;
    let mut stack = Vec::new();
    let mut scaled = false;
    let mut scan = None;
    let mut body_operations = body.iter();
    while let Some(op) = body_operations.next() {
        match op.operator.as_str() {
            "q" if op.operands.is_empty() => {
                require(stack.len() < 64)?;
                stack.push(scaled);
            }
            "Q" if op.operands.is_empty() => scaled = stack.pop().ok_or_else(invalid)?,
            "cm" if !scaled && op.operands.len() == 6 => {
                let mut matrix = [0.; 6];
                for (value, arg) in matrix.iter_mut().zip(&op.operands) {
                    *value = number(arg)?;
                }
                require(matrix == [size[0], 0., 0., size[1], 0., 0.])?;
                scaled = true;
            }
            "Do" if scaled && scan.is_none() && op.operands.len() == 1 => {
                let scan_alias = op.operands[0].as_name().map_err(|_| invalid())?;
                require(scan_alias != alias)?;
                let jpeg = images.scan_image(scan_alias, body_operations.as_slice())?;
                scan = Some(jpeg.is_some());
                if let Some(jpeg) = jpeg {
                    if jpeg.paint > 0 {
                        body_operations.nth(jpeg.paint - 1).ok_or_else(invalid)?;
                    }
                    let scan_value = xobjects.get(scan_alias).map_err(|_| invalid())?;
                    let scan_id = scan_value.as_reference().map_err(|_| invalid())?;
                    let form_id = form_value.as_reference().map_err(|_| invalid())?;
                    require(
                        direct_xobjects
                            && id == Some(form_id)
                            && matches!(doc.objects.get(&scan_id), Some(Object::Stream(_))),
                    )?;
                    *jpeg_scan = Some(JpegScan {
                        ids: [scan_id, form_id],
                        subsampled_color: jpeg.subsampled_color,
                    });
                }
            }
            _ => return Err(invalid()),
        }
    }
    require(stack.is_empty() && !scaled)?;
    let jpeg = scan.ok_or_else(invalid)?;
    let id = id.ok_or_else(invalid)?;
    require(forms.insert(id))?;
    let metadata = metadata.as_str().map_err(|_| invalid())?;
    *budget = budget.checked_sub(metadata.len()).ok_or_else(invalid)?;
    let record = ocr_pdf::verify_form(doc, id, metadata).map_err(|_| invalid())?;
    let mapping = &record.mapping;
    let [width, height] = size.map(|value| value as f32);
    let opposite = mapping.point(record.page.width as f32, record.page.height as f32);
    // verify_form has already proved an orthogonal, axis-aligned mapping.
    // Admit the upright and clockwise OCR rasters only when they cover the scan exactly.
    let upright = mapping.origin == [0., height]
        && mapping.right[0] > 0.
        && mapping.down[1] < 0.
        && opposite == [width, 0.];
    let clockwise = mapping.origin == [0., 0.]
        && mapping.right[1] > 0.
        && mapping.down[0] > 0.
        && opposite == [width, height];
    require(upright || (!jpeg && clockwise))?;
    require(record.page.lines().any(|line| !line.words.is_empty()))?;
    operations.truncate(body.len());
    Ok(Some(record))
}

pub(super) fn require_unshared(doc: &Document, scans: &[JpegScan]) -> EngineResult<()> {
    // Inspect references without following them. Every indirect object is
    // visited once, including unused aliases and references in stream dictionaries.
    let mut stack: Vec<_> = doc.objects.values().collect();
    stack.extend(doc.trailer.iter().map(|(_, object)| object));
    let mut ids = HashSet::new();
    for id in scans.iter().flat_map(|scan| scan.ids) {
        require(ids.insert(id))?;
    }
    let mut seen = HashSet::new();
    let mut remaining = 1_000_000usize;
    while let Some(object) = stack.pop() {
        remaining = remaining.checked_sub(1).ok_or_else(invalid)?;
        match object {
            Object::Reference(id) if ids.contains(id) => require(seen.insert(*id))?,
            Object::Array(items) => stack.extend(items),
            Object::Dictionary(dict) => stack.extend(dict.iter().map(|(_, object)| object)),
            Object::Stream(stream) => stack.extend(stream.dict.iter().map(|(_, object)| object)),
            _ => {}
        }
        require(stack.len() <= remaining)?;
    }
    require(seen == ids)
}

pub(crate) struct RemovedWord {
    pub page_index: usize,
    pub bounds: AreaRect,
    pub characters: usize,
}

pub(super) fn remove_words(
    record: &mut OcrRecord,
    page_index: usize,
    marks: &[AreaRect],
    jpeg_bounds: Option<AreaRect>,
    removed: &mut Vec<RemovedWord>,
) -> EngineResult<()> {
    if marks.is_empty() {
        return Ok(());
    }
    let before = removed.len();
    let mut frames = record.line_metrics.iter().flatten().copied();
    let mut kept_frames = Vec::new();
    for block in &mut record.page.blocks {
        for paragraph in &mut block.paragraphs {
            for line in &mut paragraph.lines {
                if line.words.is_empty() {
                    continue;
                }
                let frame = frames
                    .next()
                    .unwrap_or_else(|| LineMetrics::from_line(line));
                let mut kept = Vec::with_capacity(line.words.len());
                for word in std::mem::take(&mut line.words) {
                    let b = &word.bounds;
                    let [x1, y1] = record.mapping.point(b.x, b.y);
                    let [x2, y2] = record.mapping.point(b.x + b.width, b.y + b.height);
                    let bounds = AreaRect {
                        left: f64::from(x1.min(x2)),
                        bottom: f64::from(y1.min(y2)),
                        right: f64::from(x1.max(x2)),
                        top: f64::from(y1.max(y2)),
                    };
                    require(bounds.valid_mark())?;
                    let selected = marks.iter().any(|mark| mark.touches(bounds));
                    if let Some(footprint) = jpeg_bounds {
                        if selected {
                            // Every removed OCR word must also be covered by
                            // the user's mark and the rewritten image.
                            require(
                                footprint.contains(bounds)
                                    && marks.iter().any(|mark| mark.contains(bounds)),
                            )?;
                        } else {
                            require(!footprint.touches(bounds))?;
                        }
                    }
                    if selected {
                        require(removed.len() < 20_000)?;
                        removed.push(RemovedWord {
                            page_index,
                            bounds,
                            characters: word.text.chars().count(),
                        });
                    } else {
                        kept.push(word);
                    }
                }
                line.words = kept;
                if !line.words.is_empty() {
                    kept_frames.push(frame);
                }
            }
        }
    }
    if removed.len() != before {
        for block in &mut record.page.blocks {
            for paragraph in &mut block.paragraphs {
                paragraph.lines.retain(|line| !line.words.is_empty());
            }
            block
                .paragraphs
                .retain(|paragraph| !paragraph.lines.is_empty());
        }
        record
            .page
            .blocks
            .retain(|block| !block.paragraphs.is_empty());
        record.version = 2;
        record.line_metrics = Some(kept_frames);
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{
        ocr_pdf::OcrMapping,
        redaction_area_content::{remove_planned_content, PageAreaMark},
        redaction_core::{prepare, prepare_area},
    };
    use lopdf::{dictionary, Stream};

    fn fixture() -> (Document, ObjectId) {
        fixture_with_ocr(
            OcrMapping {
                origin: [0., 40.],
                right: [1., 0.],
                down: [0., -1.],
            },
            [60, 40],
        )
    }

    fn fixture_with_ocr(mapping: OcrMapping, [width, height]: [u32; 2]) -> (Document, ObjectId) {
        let mut pdf = Document::with_version("1.7");
        let tree = pdf.new_object_id();
        let image = pdf.add_object(Stream::new(
            dictionary! {
                "Type"=>"XObject", "Subtype"=>"Image", "Width"=>6, "Height"=>4,
                "ColorSpace"=>"DeviceRGB", "BitsPerComponent"=>8,
            },
            vec![200; 6 * 4 * 3],
        ));
        let contents = pdf.add_object(Stream::new(
            dictionary! {},
            b"q 60 0 0 40 0 0 cm /Scan Do Q\n".to_vec(),
        ));
        let page = pdf.add_object(dictionary! {
            "Type"=>"Page", "Parent"=>tree, "MediaBox"=>vec![0.into(),0.into(),60.into(),40.into()],
            "Contents"=>contents, "Resources"=>dictionary!{"XObject"=>dictionary!{"Scan"=>image}},
        });
        pdf.objects.insert(
            tree,
            dictionary! {"Type"=>"Pages", "Kids"=>vec![Object::Reference(page)], "Count"=>1}.into(),
        );
        let root = pdf.add_object(dictionary! {"Type"=>"Catalog", "Pages"=>tree});
        pdf.trailer.set("Root", root);
        let words: Vec<_> = [
            (2, 12, 6, "Left"),
            (22, 11, 11, "Target"),
            (44, 12, 6, "Right"),
        ]
        .into_iter()
        .map(|(x, y, height, text)| {
            serde_json::json!({
                "text":text, "bounds":{"x":x,"y":y,"width":10,"height":height}, "confidence":90
            })
        })
        .collect();
        let ocr = serde_json::from_value(serde_json::json!({
            "width":width, "height":height, "blocks":[{"paragraphs":[{"lines":[{"words":words}]}]}]
        }))
        .unwrap();
        ocr_pdf::replace(&mut pdf, page, mapping, &ocr).unwrap();
        (pdf, page)
    }

    fn mark(rect: [f64; 4]) -> PageAreaMark {
        let [left, bottom, right, top] = rect;
        PageAreaMark {
            page_index: 0,
            rect: AreaRect {
                left,
                bottom,
                right,
                top,
            },
        }
    }

    fn form_id(pdf: &Document, page: ObjectId) -> ObjectId {
        pdf.get_dictionary(page)
            .unwrap()
            .get(b"Resources")
            .unwrap()
            .as_dict()
            .unwrap()
            .get(b"XObject")
            .unwrap()
            .as_dict()
            .unwrap()
            .get(ALIAS)
            .unwrap()
            .as_reference()
            .unwrap()
    }

    fn jpeg_scan(jpeg: &[u8], color: &str) -> (Document, ObjectId) {
        let (mut doc, _) = fixture();
        let (&id, _) = doc
            .objects
            .iter()
            .find(|(_, object)| {
                object.as_stream().is_ok_and(|stream| {
                    stream.dict.get(b"Subtype").and_then(Object::as_name).ok() == Some(b"Image")
                })
            })
            .unwrap();
        doc.objects.insert(
            id,
            Stream::new(
                dictionary! {
                    "Type"=>"XObject", "Subtype"=>"Image", "Width"=>64, "Height"=>48,
                    "ColorSpace"=>color, "BitsPerComponent"=>8, "Filter"=>"DCTDecode",
                },
                jpeg.to_vec(),
            )
            .into(),
        );
        (doc, id)
    }

    #[test]
    fn grayscale_jpeg_scan_rewrites_samples_and_reopens_verified_ocr() {
        let gray = include_bytes!("../tests/fixtures/redaction-jpeg/gray-sub0-progressive0.jpg");
        let rgb = include_bytes!("../tests/fixtures/redaction-jpeg/rgb-sub2-progressive0.jpg");
        let (mut doc, id) = jpeg_scan(gray, "DeviceGray");
        let remove = |doc: &Document, rect| {
            crate::redaction_area_content::remove_planned_content_with_context(
                doc,
                &[],
                &[mark(rect)],
                &mut crate::redaction_images::ImageContext::for_jpeg_validation(),
            )
        };
        let target = [20., 16., 34., 32.];
        let changed = remove(&doc, target).unwrap();
        assert_eq!(changed.ocr_words.len(), 1);
        assert!(changed.images[0].jpeg.is_some());
        let reopened = crate::redaction_numbers::load_pdf(&changed.bytes).unwrap();
        assert!(reopened.objects.values().all(|object| {
            object
                .as_stream()
                .map_or(true, |stream| stream.content != gray)
        }));
        let wrong = remove(&reopened, [34., 4., 39., 8.]).unwrap();
        assert!(wrong.ocr_words.is_empty());
        assert!(remove(&doc, [24., 25., 27., 28.]).is_err());
        assert!(remove(&jpeg_scan(rgb, "DeviceRGB").0, target).is_err());

        let stream = doc.objects.get_mut(&id).unwrap().as_stream_mut().unwrap();
        stream.dict.set("Mask", vec![0.into(), 0.into()]);
        assert!(remove(&doc, target).is_err());
        let stream = doc.objects.get_mut(&id).unwrap().as_stream_mut().unwrap();
        stream.dict.remove(b"Mask");
        doc.add_object(dictionary! {"UnusedAlias"=>id});
        assert!(remove(&doc, target).is_err());
    }

    #[test]
    fn color_jpeg_scan_requires_baseline_jfif_444_without_other_metadata() {
        let rgb = include_bytes!("../tests/fixtures/redaction-jpeg/rgb-sub0-progressive0.jpg");
        let (mut doc, id) = jpeg_scan(rgb, "DeviceRGB");
        let target = [mark([20., 16., 34., 32.])];
        let remove = |doc: &Document| {
            crate::redaction_area_content::remove_planned_content_with_context(
                doc,
                &[],
                &target,
                &mut crate::redaction_images::ImageContext::for_jpeg_validation(),
            )
        };
        let changed = remove(&doc).unwrap();
        assert_eq!(changed.ocr_words.len(), 1);
        assert!(changed.images[0].jpeg.is_some());

        let stream = doc.objects.get_mut(&id).unwrap().as_stream_mut().unwrap();
        stream.dict.set("DecodeParms", dictionary! {"ColorTransform"=>0});
        assert!(remove(&doc).is_err());
        let stream = doc.objects.get_mut(&id).unwrap().as_stream_mut().unwrap();
        stream.dict.remove(b"DecodeParms");
        // The normal coefficient rewrite strips comments. The OCR scan gate
        // must still see that the original stream had extra metadata.
        stream.content.splice(20..20, b"\xff\xfe\0\x06test".iter().copied());
        assert!(remove(&doc).is_err());
        let mut context = crate::redaction_images::ImageContext::for_jpeg_validation();
        let (plain, _) = jpeg_scan(rgb, "DeviceRGB");
        crate::redaction_core::prepare_area_with_context(&plain, &mut context).unwrap();
        assert!(crate::redaction_core::prepare_area_with_context(&doc, &mut context).is_err());
        let progressive =
            include_bytes!("../tests/fixtures/redaction-jpeg/rgb-sub0-progressive1.jpg");
        assert!(remove(&jpeg_scan(progressive, "DeviceRGB").0).is_err());
    }

    #[test]
    fn reviewed_batch_checks_each_scan_and_reopens_with_or_without_ocr() {
        use crate::{
            redaction_area_content::remove_planned_content_with_context,
            redaction_core::area_page_fingerprints,
            redaction_images::ImageContext,
        };

        let gray = include_bytes!("../tests/fixtures/redaction-jpeg/gray-sub0-progressive0.jpg");
        let full_color = include_bytes!("../tests/fixtures/redaction-jpeg/rgb-sub0-progressive0.jpg");
        let subsampled = include_bytes!("../tests/fixtures/redaction-jpeg/rgb-sub2-progressive0.jpg");
        let (mut doc, gray_image) = jpeg_scan(gray, "DeviceGray");
        let (mut color, _) = jpeg_scan(full_color, "DeviceRGB");
        color.renumber_objects_with(doc.max_id + 1);
        let color_page = color.get_pages()[&1];
        let gray_page = doc.get_pages()[&1];
        let tree = doc.get_dictionary(gray_page).unwrap()
            .get(b"Parent").unwrap().as_reference().unwrap();
        color.get_dictionary_mut(color_page).unwrap().set("Parent", tree);
        doc.max_id = color.max_id;
        doc.objects.extend(color.objects);
        let pages = doc.get_dictionary_mut(tree).unwrap();
        pages.set("Kids", vec![Object::Reference(gray_page), Object::Reference(color_page)]);
        pages.set("Count", 2);

        assert!(crate::redaction_core::prepare_area_with_context(
            &doc, &mut ImageContext::for_content_preview()
        ).is_err());
        assert_eq!(area_page_fingerprints(&doc, true).unwrap().len(), 2);
        let target = mark([20., 16., 34., 32.]);
        let mut whole_page = mark([0., 0., 60., 40.]);
        whole_page.page_index = 1;
        let output = remove_planned_content_with_context(
            &doc, &[], &[target, whole_page], &mut ImageContext::for_reviewed_batch()
        ).unwrap();
        assert_eq!(output.images.len(), 2);
        let reopened = crate::redaction_numbers::load_pdf(&output.bytes).unwrap();
        assert_eq!(area_page_fingerprints(&reopened, false).unwrap().len(), 2);
        let verified = crate::redaction_core::prepare_area_with_context(
            &reopened, &mut ImageContext::for_reviewed_batch()
        ).unwrap();
        assert!(verified.pages[0].ocr.is_some());
        assert!(verified.pages[1].ocr.is_none());

        let mut shared = doc.clone();
        shared.add_object(dictionary! {"UnusedAlias"=>gray_image});
        assert!(area_page_fingerprints(&shared, true).is_err());

        let stream = doc.objects.values_mut().find_map(|object| {
            object.as_stream_mut().ok().filter(|stream| stream.content == full_color)
        }).unwrap();
        stream.content = subsampled.to_vec();
        assert!(matches!(
            area_page_fingerprints(&doc, true),
            Err(crate::EngineError::ContentRemovalSubsampledJpeg)
        ));
    }

    #[test]
    fn subsampled_jpeg_refusal_requires_verified_scan_and_ownership() {
        let rgb = include_bytes!("../tests/fixtures/redaction-jpeg/rgb-sub2-progressive0.jpg");
        let (doc, id) = jpeg_scan(rgb, "DeviceRGB");
        let prepare = |doc: &Document| {
            crate::redaction_core::prepare_area_with_context(
                doc,
                &mut crate::redaction_images::ImageContext::for_jpeg_validation(),
            )
        };
        assert!(matches!(
            prepare(&doc),
            Err(crate::EngineError::ContentRemovalSubsampledJpeg)
        ));

        let mut shared = doc.clone();
        shared.add_object(dictionary! {"UnusedAlias"=>id});
        assert!(matches!(prepare(&shared), Err(crate::EngineError::InvalidRequest(_))));

        let mut malformed = doc;
        let stream = malformed.objects.get_mut(&id).unwrap().as_stream_mut().unwrap();
        stream.content.pop();
        assert!(matches!(prepare(&malformed), Err(crate::EngineError::InvalidRequest(_))));
    }

    #[test]
    fn scan_redaction_rebuilds_ocr_and_replaces_only_marked_samples() {
        let (pdf, page) = fixture();
        let old_form = pdf
            .get_object(form_id(&pdf, page))
            .unwrap()
            .as_stream()
            .unwrap()
            .content
            .clone();
        let mut before = Vec::new();
        pdf.clone().save_to(&mut before).unwrap();
        assert!(prepare(&pdf).is_err());
        let result = remove_planned_content(&pdf, &[], &[mark([24., 25., 27., 28.])]).unwrap();
        assert_eq!(result.ocr_words.len(), 1);
        assert_eq!(result.ocr_words[0].characters, "Target".len());
        assert_eq!(result.images[0].pixels, 1);
        let output = crate::redaction_numbers::load_pdf(&result.bytes).unwrap();
        let original = prepare_area(&pdf).unwrap();
        let prepared = prepare_area(&output).unwrap();
        let kept = prepared.pages[0].ocr.as_ref().unwrap();
        let original_line = original.pages[0]
            .ocr
            .as_ref()
            .unwrap()
            .page
            .lines()
            .next()
            .unwrap();
        assert_eq!(
            kept.line_metrics,
            Some(vec![LineMetrics::from_line(original_line)])
        );
        let before_words = &original.pages[0]
            .ocr
            .as_ref()
            .unwrap()
            .page
            .lines()
            .next()
            .unwrap()
            .words;
        assert_eq!(
            kept.page.lines().next().unwrap().words,
            [before_words[0].clone(), before_words[2].clone()]
        );
        let samples = prepared.pages[0].images[0].pixel_samples().unwrap();
        let mut expected = vec![200; 6 * 4 * 3];
        expected[24..27].fill(0);
        assert_eq!(samples, expected);
        let streams: Vec<_> = output
            .objects
            .values()
            .filter_map(|o| o.as_stream().ok())
            .collect();
        assert_eq!(
            streams
                .iter()
                .filter(|s| s
                    .dict
                    .get(b"Subtype")
                    .is_ok_and(|v| v.as_name().ok() == Some(b"Image")))
                .count(),
            1
        );
        assert!(streams.iter().all(|s| s.content != old_form));
        let all = remove_planned_content(&output, &[], &[mark([0., 0., 60., 40.])]).unwrap();
        let all = crate::redaction_numbers::load_pdf(&all.bytes).unwrap();
        assert!(prepare_area(&all).unwrap().pages[0].ocr.is_none());
        assert!(all
            .objects
            .values()
            .filter_map(|o| o.as_stream().ok())
            .all(|s| !s.dict.has(b"FolioOCR")));
        let mut after = Vec::new();
        pdf.clone().save_to(&mut after).unwrap();
        assert!(before == after, "source PDF changed");
    }

    #[test]
    fn scan_redaction_uses_clockwise_ocr_bounds_in_the_original_page() {
        let mapping = OcrMapping {
            origin: [0., 0.],
            right: [0., 0.5],
            down: [1., 0.],
        };
        let (pdf, _) = fixture_with_ocr(mapping.clone(), [80, 60]);

        let result = remove_planned_content(&pdf, &[], &[mark([13., 13., 17., 17.])]).unwrap();
        let [word] = result.ocr_words.as_slice() else {
            panic!("expected exactly the marked OCR word");
        };
        assert_eq!(word.characters, "Target".len());
        let b = word.bounds;
        assert_eq!([b.left, b.bottom, b.right, b.top], [11., 11., 22., 16.]);

        let output = crate::redaction_numbers::load_pdf(&result.bytes).unwrap();
        let prepared = prepare_area(&output).unwrap();
        let page = &prepared.pages[0];
        let kept = page.ocr.as_ref().unwrap();
        assert_eq!(kept.mapping, mapping);
        let words: Vec<_> = kept
            .page
            .lines()
            .next()
            .unwrap()
            .words
            .iter()
            .map(|word| word.text.as_str())
            .collect();
        assert_eq!(words, ["Left", "Right"]);
        let mut expected = vec![200; 6 * 4 * 3];
        expected[39..42].fill(0);
        assert_eq!(page.images[0].pixel_samples().unwrap(), expected);

        let wrong = remove_planned_content(&pdf, &[], &[mark([24., 25., 27., 28.])]).unwrap();
        assert!(wrong.ocr_words.is_empty());
        assert_eq!(wrong.images[0].pixels, 1);

        let (shifted, _) = fixture_with_ocr(
            OcrMapping {
                origin: [1., 0.],
                ..mapping
            },
            [80, 60],
        );
        assert!(remove_planned_content(&shifted, &[], &[mark([13., 13., 17., 17.])]).is_err());
    }

    #[test]
    fn scan_redaction_refuses_unknown_modified_and_ambiguous_ocr_forms() {
        for variant in [
            "unknown",
            "tampered",
            "transport",
            "duplicated",
            "transformed",
        ] {
            let (mut pdf, page) = fixture();
            let id = form_id(&pdf, page);
            if matches!(variant, "duplicated" | "transformed") {
                let streams = pdf.get_page_contents(page);
                let suffix = pdf
                    .objects
                    .get_mut(streams.last().unwrap())
                    .unwrap()
                    .as_stream_mut()
                    .unwrap();
                let content = if variant == "duplicated" {
                    b"Q q /FolioOCR Do Q q /FolioOCR Do Q".as_slice()
                } else {
                    b"Q q 1 0 0 1 1 0 cm /FolioOCR Do Q".as_slice()
                };
                suffix.set_content(content.to_vec());
            } else {
                let form = pdf.objects.get_mut(&id).unwrap().as_stream_mut().unwrap();
                match variant {
                    "unknown" => {
                        form.dict.remove(b"FolioOCR");
                    }
                    "tampered" => form.set_content(b"q Q".to_vec()),
                    "transport" => {
                        form.dict.set("DecodeParms", dictionary! {"Predictor"=>2});
                    }
                    _ => unreachable!(),
                }
            }
            assert!(
                remove_planned_content(&pdf, &[], &[mark([24., 25., 27., 28.])]).is_err(),
                "{variant}"
            );
        }
    }
}
