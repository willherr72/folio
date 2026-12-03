use super::{
    page_placement, placement_clips, png_to_bgra, render_width, PagePlacement, PreparedPrint,
    PrintOptions, PrintOrientation, PrintScale, PrinterMetrics,
};
use gtk::{cairo, prelude::*};
use std::{cell::RefCell, rc::Rc};

pub(crate) async fn print_document_linux(
    window: tauri::Window,
    engine: crate::PdfEngine,
    request: crate::ExportRequest,
    options: PrintOptions,
) -> Result<bool, String> {
    let prepared =
        tauri::async_runtime::spawn_blocking(move || PreparedPrint::new(engine, request))
            .await
            .map_err(|error| format!("Print preparation failed: {error}"))??;

    let (send, mut receive) = tauri::async_runtime::channel(1);
    let parent = window.clone();
    window
        .run_on_main_thread(move || {
            let result = parent
                .gtk_window()
                .map_err(|error| error.to_string())
                .and_then(|parent| {
                    let parent = parent.upcast::<gtk::Window>();
                    let job = print_operation(prepared, options, Some(&parent))?;
                    run(&job, gtk::PrintOperationAction::PrintDialog, Some(&parent))
                });
            let _ = send.try_send(result);
        })
        .map_err(|error| format!("Could not open the system print dialog: {error}"))?;
    receive
        .recv()
        .await
        .ok_or_else(|| "Print task ended unexpectedly.".to_string())?
}

struct PrintOperation {
    gtk: gtk::PrintOperation,
    error: Rc<RefCell<Option<String>>>,
}

fn print_operation(
    prepared: PreparedPrint,
    options: PrintOptions,
    parent: Option<&gtk::Window>,
) -> Result<PrintOperation, String> {
    let operation = gtk::PrintOperation::new();
    operation.set_job_name("Folio document");
    operation.set_unit(gtk::Unit::Points);
    operation.set_use_full_page(true);
    operation.set_embed_page_setup(true);
    operation.set_show_progress(true);
    operation.set_n_pages(
        prepared
            .document
            .pages
            .len()
            .try_into()
            .map_err(|_| "Too many pages to print.")?,
    );
    let orientation = match options.orientation {
        PrintOrientation::Portrait => gtk::PageOrientation::Portrait,
        PrintOrientation::Landscape => gtk::PageOrientation::Landscape,
    };
    let setup = gtk::PageSetup::new();
    setup.set_orientation(orientation);
    operation.set_default_page_setup(Some(&setup));
    let settings = gtk::PrintSettings::new();
    settings.set_orientation(orientation);
    operation.set_print_settings(Some(&settings));

    let prepared = Rc::new(prepared);
    let error = Rc::new(RefCell::new(None));
    let pages = Rc::new(RefCell::new(None));
    let parent = parent.cloned();
    operation.connect_begin_print({
        let prepared = Rc::clone(&prepared);
        let error = Rc::clone(&error);
        let pages = Rc::clone(&pages);
        move |operation, context| match plan_pages(&prepared, context, options.scale) {
            Ok((printer, placements)) => {
                let clipped = placements
                    .iter()
                    .filter(|(page, _)| placement_clips(page, printer))
                    .count();
                if matches!(options.scale, PrintScale::Actual)
                    && clipped > 0
                    && !confirm_clipping(parent.as_ref(), clipped, placements.len())
                {
                    operation.cancel();
                    return;
                }
                *pages.borrow_mut() = Some((printer, placements));
            }
            Err(reason) => {
                *error.borrow_mut() = Some(reason);
                operation.cancel();
            }
        }
    });
    operation.connect_draw_page({
        let error = Rc::clone(&error);
        move |operation, context, index| {
            let pages = pages.borrow();
            if let Some((printer, placements)) = pages.as_ref() {
                let (placement, raster_width) = &placements[index as usize];
                if let Err(reason) = draw_page(
                    &prepared,
                    context,
                    index as usize,
                    *printer,
                    placement,
                    *raster_width,
                ) {
                    *error.borrow_mut() =
                        Some(format!("Could not draw print page {}: {reason}", index + 1));
                    operation.cancel();
                }
            }
        }
    });

    Ok(PrintOperation {
        gtk: operation,
        error,
    })
}

fn run(
    job: &PrintOperation,
    action: gtk::PrintOperationAction,
    parent: Option<&gtk::Window>,
) -> Result<bool, String> {
    let result = job.gtk.run(action, parent);
    if let Some(error) = job.error.borrow_mut().take() {
        return Err(error);
    }
    match result {
        Ok(gtk::PrintOperationResult::Apply) => Ok(true),
        Ok(gtk::PrintOperationResult::Cancel) => Ok(false),
        Err(error) => Err(error.to_string()),
        _ => Err("The system print job did not complete.".into()),
    }
}

fn confirm_clipping(parent: Option<&gtk::Window>, clipped: usize, total: usize) -> bool {
    let dialog = gtk::MessageDialog::new(
        parent,
        gtk::DialogFlags::MODAL | gtk::DialogFlags::DESTROY_WITH_PARENT,
        gtk::MessageType::Warning,
        gtk::ButtonsType::None,
        &format!("{clipped} of {total} selected pages will be clipped at actual size."),
    );
    dialog.set_title("Folio — Printable area");
    dialog.set_secondary_text(Some("To keep the whole page visible, cancel and use Fit to printable area or choose different paper."));
    dialog.add_button("Cancel", gtk::ResponseType::Cancel);
    dialog.add_button("Print at actual size", gtk::ResponseType::Accept);
    dialog.set_default_response(gtk::ResponseType::Cancel);
    let response = dialog.run();
    dialog.close();
    response == gtk::ResponseType::Accept
}

// Reuse the device-pixel layout in hundredths of a point. GTK draws to Cairo in points.
const UNITS_PER_POINT: f64 = 100.0;

fn plan_pages(
    prepared: &PreparedPrint,
    context: &gtk::PrintContext,
    scale: PrintScale,
) -> Result<(PrinterMetrics, Vec<(PagePlacement, u32)>), String> {
    use gtk::PageOrientation::{Landscape, ReverseLandscape, ReversePortrait};
    let setup = context
        .page_setup()
        .ok_or("The printer did not provide a page setup.")?;
    let unit = gtk::Unit::Points;
    let hard = context.hard_margins().unwrap_or_default();
    let top = setup.top_margin(unit).max(hard.0);
    let bottom = setup.bottom_margin(unit).max(hard.1);
    let left = setup.left_margin(unit).max(hard.2);
    let right = setup.right_margin(unit).max(hard.3);
    // GTK exposes margins in the paper's unrotated coordinate system.
    let (top, bottom, left, right) = match setup.orientation() {
        Landscape => (left, right, bottom, top),
        ReversePortrait => (bottom, top, right, left),
        ReverseLandscape => (right, left, top, bottom),
        _ => (top, bottom, left, right),
    };
    let units = |points: f64| (points * UNITS_PER_POINT).round() as i32;
    let printer = PrinterMetrics {
        dpi_x: (72.0 * UNITS_PER_POINT) as i32,
        dpi_y: (72.0 * UNITS_PER_POINT) as i32,
        printable_width: units(context.width() - left - right),
        printable_height: units(context.height() - top - bottom),
        physical_width: units(context.width()),
        physical_height: units(context.height()),
        offset_x: units(left),
        offset_y: units(top),
    };
    let pages = prepared
        .document
        .pages
        .iter()
        .map(|page| {
            let placement = page_placement(page.width, page.height, printer, scale)?;
            let width = render_width(page.width, page.height, &placement, printer)?;
            Ok((placement, width))
        })
        .collect::<Result<_, String>>()?;
    Ok((printer, pages))
}

fn draw_page(
    prepared: &PreparedPrint,
    context: &gtk::PrintContext,
    index: usize,
    printer: PrinterMetrics,
    placement: &PagePlacement,
    raster_width: u32,
) -> Result<(), String> {
    let png = prepared
        .engine
        .render_page(&prepared.document.id, index, raster_width)
        .map_err(|error| error.to_string())?;
    let (width, height, pixels) = png_to_bgra(&png)?;
    #[cfg(target_endian = "big")]
    let pixels = {
        let mut pixels = pixels;
        for pixel in pixels.chunks_exact_mut(4) {
            pixel.reverse();
        }
        pixels
    };
    let surface = cairo::ImageSurface::create_for_data(
        pixels,
        cairo::Format::Rgb24,
        width as i32,
        height as i32,
        width as i32 * 4,
    )
    .map_err(|error| error.to_string())?;
    let cr = context
        .cairo_context()
        .ok_or("The printer did not provide a drawing surface.")?;
    let points = |units| f64::from(units) / UNITS_PER_POINT;
    cr.translate(points(printer.offset_x), points(printer.offset_y));
    cr.rectangle(
        0.0,
        0.0,
        points(printer.printable_width),
        points(printer.printable_height),
    );
    cr.clip();
    cr.translate(points(placement.x), points(placement.y));
    cr.scale(
        points(placement.width) / f64::from(width),
        points(placement.height) / f64::from(height),
    );
    cr.set_source_surface(surface, 0.0, 0.0)
        .and_then(|_| cr.paint())
        .map_err(|error| error.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::printing::pipeline_tests::{engine, fixture};

    #[test]
    #[ignore = "requires an isolated GTK display and the Linux PDFium renderer"]
    fn gtk_print_exports_edited_pages_in_order_at_landscape_paper_size() {
        gtk::init().unwrap();
        let temp = tempfile::tempdir().unwrap();
        let original = temp.path().join("original.pdf");
        let output = temp.path().join("printed.pdf");
        fixture(&original);
        let before = std::fs::read(&original).unwrap();
        let engine = engine();
        let source = engine.open_document(&original).unwrap();
        let request = serde_json::from_value(serde_json::json!({"pages": [
            {"id": "second", "sourceId": source.id, "pageIndex": 1, "width": 400, "height": 200,
             "rotation": 90, "crop": {"x": 10, "y": 10, "width": 200, "height": 120},
             "overlays": [{"id": "red", "type": "text", "x": 30, "y": 48, "text": "UNSAVED RED",
                           "fontSize": 20, "color": "#d00000"}]},
            {"id": "first", "sourceId": source.id, "pageIndex": 0, "width": 200, "height": 300,
             "rotation": 0,
             "overlays": [{"id": "blue", "type": "text", "x": 30, "y": 48, "text": "UNSAVED BLUE",
                           "fontSize": 20, "color": "#0000d0"}]}
        ]}))
        .unwrap();
        let prepared = PreparedPrint::new(engine.clone(), request).unwrap();
        let job = print_operation(
            prepared,
            PrintOptions {
                scale: PrintScale::Actual,
                orientation: PrintOrientation::Landscape,
            },
            None,
        )
        .unwrap();
        let setup = job.gtk.default_page_setup().unwrap();
        setup.set_paper_size_and_default_margins(&gtk::PaperSize::new(Some("na_letter")));
        job.gtk.set_default_page_setup(Some(&setup));
        job.gtk.set_export_filename(&output);
        assert!(run(&job, gtk::PrintOperationAction::Export, None).unwrap());

        let printed = engine.open_document(&output).unwrap();
        assert_eq!(printed.pages.len(), 2);
        for (index, page) in printed.pages.iter().enumerate() {
            assert_eq!((page.width, page.height), (792.0, 612.0));
            let raster = engine.render_page(&printed.id, index, 792).unwrap();
            let pixels = image::load_from_memory(&raster).unwrap().to_rgb8();
            let red = pixels
                .pixels()
                .filter(|p| p[0] > 120 && p[1] < 80 && p[2] < 80)
                .count();
            let blue = pixels
                .pixels()
                .filter(|p| p[2] > 120 && p[0] < 80 && p[1] < 80)
                .count();
            if index == 0 {
                assert!(
                    red > 30 && blue == 0,
                    "{red} red pixels, {blue} blue pixels"
                );
            } else {
                assert!(
                    blue > 30 && red == 0,
                    "{red} red pixels, {blue} blue pixels"
                );
            }
        }
        assert_eq!(std::fs::read(original).unwrap(), before);
    }
}
