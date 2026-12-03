use libloading::Library;
use std::collections::BTreeSet;
use std::ffi::{c_char, c_int, c_uchar, c_void, CStr, OsStr};
use std::os::unix::ffi::OsStrExt;
use std::path::{Path, PathBuf};

// Public Fontconfig ABI. Configs and patterns are opaque.
#[repr(C)]
struct FcFontSet {
    nfont: c_int,
    sfont: c_int,
    fonts: *const *const c_void,
}

const FC_SET_SYSTEM: c_int = 0;
const FC_RESULT_MATCH: c_int = 0;

pub(super) fn installed_paths() -> BTreeSet<PathBuf> {
    query_fontconfig().unwrap_or_default()
}

fn query_fontconfig() -> Option<BTreeSet<PathBuf>> {
    // GTK already uses this runtime library. Load it optionally so discovery
    // can fail independently and callers can still import a font file.
    // The config owns the font set, patterns, and strings until destruction.
    unsafe {
        let library = Library::new("libfontconfig.so.1").ok()?;
        let load = library
            .get::<unsafe extern "C" fn() -> *mut c_void>(b"FcInitLoadConfigAndFonts\0")
            .ok()?;
        let destroy = library
            .get::<unsafe extern "C" fn(*mut c_void)>(b"FcConfigDestroy\0")
            .ok()?;
        let get_fonts = library
            .get::<unsafe extern "C" fn(*mut c_void, c_int) -> *const FcFontSet>(
                b"FcConfigGetFonts\0",
            )
            .ok()?;
        let get_string =
            library
                .get::<unsafe extern "C" fn(
                    *const c_void,
                    *const c_char,
                    c_int,
                    *mut *const c_uchar,
                ) -> c_int>(b"FcPatternGetString\0")
                .ok()?;
        let config = load();
        if config.is_null() {
            return None;
        }

        let mut paths = BTreeSet::new();
        if let Some(set) = get_fonts(config, FC_SET_SYSTEM).as_ref() {
            for index in 0..set.nfont {
                let pattern = *set.fonts.add(index as usize);
                let mut file = std::ptr::null();
                if get_string(pattern, c"file".as_ptr(), 0, &mut file) == FC_RESULT_MATCH
                    && !file.is_null()
                {
                    let path = Path::new(OsStr::from_bytes(CStr::from_ptr(file.cast()).to_bytes()));
                    // A single file can appear in several Fontconfig patterns
                    // (e.g. a collection) or under multiple symlink names.
                    if path.is_absolute() {
                        paths.insert(path.to_path_buf());
                    }
                }
            }
        }
        destroy(config);
        Some(
            paths
                .into_iter()
                .filter_map(|path| {
                    let file = path.canonicalize().ok()?;
                    file.is_file().then_some(file)
                })
                .collect(),
        )
    }
}
