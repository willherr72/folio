#![cfg(target_os = "linux")]

use folio_engine::FontRegistry;
use std::fs;
use std::os::unix::fs::symlink;
use std::path::Path;
use std::process::Command;

const FONT: &[u8] = include_bytes!("../../tests/fixtures/corpus/fonts/DejaVuSerif.ttf");

#[test]
fn linux_catalog_uses_fontconfig_and_shared_font_rules() {
    // A separate process lets Fontconfig read a fixture configuration without
    // changing the environment of other tests or depending on host fonts.
    match std::env::var("FOLIO_TEST_FONTCONFIG_CATALOG").as_deref() {
        Ok("loaded") => return check_catalog(),
        Ok("empty") => {
            let registry = FontRegistry::new();
            assert!(registry.list_installed().unwrap().is_empty());
            assert_eq!(
                registry.register(FONT.to_vec()).unwrap().name,
                "DejaVu Serif"
            );
            return;
        }
        _ => {}
    }

    let temp = tempfile::tempdir().unwrap();
    let fonts = temp.path().join("fonts");
    fs::create_dir(&fonts).unwrap();
    let config = temp.path().join("fonts.conf");
    fs::write(
        &config,
        "<fontconfig><dir prefix=\"relative\">fonts</dir><cachedir prefix=\"xdg\">fontconfig</cachedir></fontconfig>",
    )
    .unwrap();

    run_with_config(&config, "empty");
    let regular = fonts.join("DejaVu Serif.ttf");
    fs::write(&regular, FONT).unwrap();
    symlink(&regular, fonts.join("alias.ttf")).unwrap();
    let original = FONT;
    let mut restricted = original.to_vec();
    let os2 = ttf_parser::RawFace::parse(original, 0)
        .unwrap()
        .table(ttf_parser::Tag::from_bytes(b"OS/2"))
        .unwrap();
    let flags = os2.as_ptr() as usize - original.as_ptr() as usize + 8;
    restricted[flags..flags + 2].copy_from_slice(&2_u16.to_be_bytes());
    fs::write(fonts.join("restricted.ttf"), restricted).unwrap();

    // Wrap the fixture in a two-face TTC. Fontconfig reports both indices,
    // while Folio lists the file once and refuses it through shared validation.
    let mut collection = b"ttcf\0\x01\0\0\0\0\0\x02\0\0\0\x14\0\0\0\x14".to_vec();
    let start = collection.len();
    collection.extend_from_slice(FONT);
    let tables = u16::from_be_bytes(FONT[4..6].try_into().unwrap()) as usize;
    for index in 0..tables {
        let field = start + 12 + index * 16 + 8;
        let offset = u32::from_be_bytes(collection[field..field + 4].try_into().unwrap());
        collection[field..field + 4].copy_from_slice(&(offset + start as u32).to_be_bytes());
    }
    fs::write(fonts.join("collection.ttc"), collection).unwrap();
    run_with_config(&config, "loaded");
}

fn run_with_config(config: &Path, mode: &str) {
    let output = Command::new(std::env::current_exe().unwrap())
        .args([
            "--exact",
            "linux_catalog_uses_fontconfig_and_shared_font_rules",
        ])
        .env("FONTCONFIG_FILE", config)
        .env("XDG_CACHE_HOME", config.parent().unwrap().join(mode))
        .env("FOLIO_TEST_FONTCONFIG_CATALOG", mode)
        .output()
        .unwrap();
    assert!(
        output.status.success(),
        "{mode}: {}{}",
        String::from_utf8_lossy(&output.stdout),
        String::from_utf8_lossy(&output.stderr)
    );
}

fn check_catalog() {
    let registry = FontRegistry::new();
    let catalog = registry.list_installed_for_sample(Some("café")).unwrap();
    assert_eq!(catalog.len(), 3, "{catalog:?}");
    assert!(registry.ids().unwrap().is_empty());
    for (name, reason) in [
        ("restricted", "restricted license"),
        ("collection", "Font collections"),
    ] {
        let row = catalog.iter().find(|font| font.name == name).unwrap();
        assert!(!row.supported);
        assert_eq!(row.covers_sample, None);
        assert!(row.reason.as_deref().unwrap().contains(reason));
        assert!(registry.load_installed(&row.id).is_err());
    }
    let serif = catalog
        .iter()
        .find(|font| font.name == "DejaVu Serif")
        .unwrap();
    assert!(serif.supported);
    assert_eq!(serif.covers_sample, Some(true));
    let info = registry.load_installed(&serif.id).unwrap();
    let asset = registry.get(&info.id).unwrap();
    assert_eq!(asset.bytes.as_ref(), FONT);
    asset.validate_text("café").unwrap();
    assert_eq!(registry.register(FONT.to_vec()).unwrap(), info);
    assert_eq!(registry.ids().unwrap().len(), 1);
}
