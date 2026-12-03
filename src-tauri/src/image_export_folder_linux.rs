use super::{MARKER, MARKER_TEXT};
use crate::{page_image_export::io_error, EngineError, EngineResult};
use rustix::{
    fs::{self, AtFlags, Dir, Mode, OFlags, RenameFlags, Stat, CWD},
    process::geteuid,
};
use std::{
    collections::HashMap,
    ffi::OsStr,
    fs::File,
    io::Write,
    path::{Component, Path, PathBuf},
};

pub(crate) struct OwnedImageFolder {
    parent_path: PathBuf,
    parent: File,
    staging_name: String,
    staging_path: PathBuf,
    staging: File,
    output_name: String,
    files: HashMap<String, Stat>,
    published: bool,
}

impl OwnedImageFolder {
    pub(crate) fn create(parent: &Path) -> EngineResult<Self> {
        Self::create_for(parent, "images")
    }

    pub(crate) fn create_split(parent: &Path) -> EngineResult<Self> {
        Self::create_for(parent, "split")
    }

    fn create_for(parent: &Path, kind: &str) -> EngineResult<Self> {
        let parent_path = parent.canonicalize().map_err(io_error)?;
        let parent = open_export_parent(&parent_path)?;

        let id = uuid::Uuid::new_v4();
        let staging_name = format!(".folio-{kind}-{id}");
        let staging_path = parent_path.join(&staging_name);
        fs::mkdirat(&parent, &staging_name, Mode::RWXU).map_err(io_error)?;
        let staging = fs::openat(
            &parent,
            &staging_name,
            OFlags::RDONLY | OFlags::DIRECTORY | OFlags::NOFOLLOW | OFlags::CLOEXEC,
            Mode::empty(),
        )
        .and_then(|fd| {
            let metadata = fs::fstat(&fd)?;
            if metadata.st_uid != geteuid().as_raw() || metadata.st_mode & 0o077 != 0 {
                return Err(rustix::io::Errno::PERM);
            }
            Ok(File::from(fd))
        })
        .map_err(|error| {
            io_error(format!(
                "Could not establish staging ownership. Inspect {}: {error}",
                staging_path.display()
            ))
        })?;
        let mut folder = Self {
            parent_path,
            parent,
            staging_name,
            staging_path,
            staging,
            output_name: format!("Folio {kind}-{id}"),
            files: HashMap::new(),
            published: false,
        };
        if let Err(error) = folder.write(MARKER, MARKER_TEXT) {
            return Err(folder.rollback_error(error));
        }
        Ok(folder)
    }

    pub(crate) fn path(&self) -> &Path {
        &self.staging_path
    }

    pub(crate) fn write(&mut self, name: &str, bytes: &[u8]) -> EngineResult<()> {
        let mut components = Path::new(name).components();
        if !matches!(components.next(), Some(Component::Normal(part)) if part == OsStr::new(name))
            || components.next().is_some()
        {
            return Err(io_error("Export filenames must be single path components."));
        }
        self.check_staging_name()?;
        let fd = fs::openat(
            &self.staging,
            name,
            OFlags::WRONLY | OFlags::CREATE | OFlags::EXCL | OFlags::NOFOLLOW | OFlags::CLOEXEC,
            Mode::RUSR | Mode::WUSR,
        )
        .map_err(io_error)?;
        let mut file = File::from(fd);
        let written = file.write_all(bytes).and_then(|()| file.sync_all());
        // The staging directory excludes other users. Keep the creation identity
        // after closing each file so large batches do not exhaust descriptors.
        self.files
            .insert(name.to_owned(), fs::fstat(&file).map_err(io_error)?);
        written.map_err(io_error)
    }

    pub(crate) fn finish(&mut self) -> EngineResult<PathBuf> {
        self.check_destination()?;
        self.check_entries()?;
        self.remove_owned(MARKER)?;
        self.files.remove(MARKER);
        self.check_staging_name()?;
        fs::renameat_with(
            &self.parent,
            &self.staging_name,
            &self.parent,
            &self.output_name,
            RenameFlags::NOREPLACE,
        )
        .map_err(io_error)?;
        self.published = true;
        // All mutations use the pinned parent. Detect if the display path stopped
        // identifying that parent while publication took place.
        self.check_destination()
            .and_then(|()| check_entry(&self.parent, &self.output_name, &self.staging))
            .map_err(|error| {
                io_error(format!(
                    "Export was published in the original destination as {}: {error}",
                    self.output_name
                ))
            })?;
        Ok(self.parent_path.join(&self.output_name))
    }

    pub(crate) fn rollback(mut self) -> EngineResult<()> {
        let result = self.rollback_owned();
        if let Err(error) = result {
            if let Err(marker) = self.restore_marker() {
                return Err(io_error(format!(
                    "{error} Could not restore the incomplete marker: {marker}"
                )));
            }
            return Err(error);
        }
        Ok(())
    }

    pub(crate) fn rollback_error(self, error: EngineError) -> EngineError {
        if self.published {
            return error;
        }
        let path = self.staging_path.clone();
        match self.rollback() {
            Ok(()) => error,
            Err(cleanup) => io_error(format!(
                "{error} Incomplete export remains at {}: {cleanup}",
                path.display()
            )),
        }
    }

    fn check_destination(&self) -> EngineResult<()> {
        let current = open_parent(&self.parent_path)?;
        if !same_entry(
            &fs::fstat(current).map_err(io_error)?,
            &fs::fstat(&self.parent).map_err(io_error)?,
        ) {
            return Err(io_error("Export destination changed."));
        }
        Ok(())
    }

    fn check_staging_name(&self) -> EngineResult<()> {
        check_entry(&self.parent, &self.staging_name, &self.staging)
    }

    fn check_entries(&self) -> EngineResult<()> {
        self.check_staging_name()?;
        for entry in Dir::read_from(&self.staging).map_err(io_error)? {
            let entry = entry.map_err(io_error)?;
            if !matches!(entry.file_name().to_str(), Ok(name)
                if name == "." || name == ".." || self.files.contains_key(name))
            {
                return Err(io_error(
                    "Unexpected files are present; the incomplete export was preserved.",
                ));
            }
        }
        for name in self.files.keys() {
            self.check_file(name)?;
        }
        Ok(())
    }

    fn check_file(&self, name: &str) -> EngineResult<()> {
        let owned = self
            .files
            .get(name)
            .ok_or_else(|| io_error("Export file was not tracked."))?;
        let current =
            fs::statat(&self.staging, name, AtFlags::SYMLINK_NOFOLLOW).map_err(io_error)?;
        if !same_entry(&current, owned)
            || current.st_mode != owned.st_mode
            || current.st_ctime != owned.st_ctime
            || current.st_ctime_nsec != owned.st_ctime_nsec
        {
            return Err(io_error("Export file identity changed; refusing cleanup."));
        }
        Ok(())
    }

    fn remove_owned(&self, name: &str) -> EngineResult<()> {
        self.check_file(name)?;
        fs::unlinkat(&self.staging, name, AtFlags::empty()).map_err(io_error)
    }

    fn rollback_owned(&mut self) -> EngineResult<()> {
        self.check_entries()?;
        for name in self.files.keys().filter(|name| *name != MARKER) {
            self.remove_owned(name)?;
        }
        if self.files.contains_key(MARKER) {
            self.remove_owned(MARKER)?;
            self.files.remove(MARKER);
        }
        self.check_staging_name()?;
        fs::unlinkat(&self.parent, &self.staging_name, AtFlags::REMOVEDIR).map_err(io_error)
    }

    fn restore_marker(&mut self) -> EngineResult<()> {
        if self.check_file(MARKER).is_ok() {
            return Ok(());
        }
        self.write(MARKER, MARKER_TEXT)
    }
}

pub(crate) fn open_export_parent(path: &Path) -> EngineResult<File> {
    let parent = open_parent(path)?;
    // Linux cannot unlink a directory by handle. Only create a staging entry where
    // a different unprivileged UID cannot replace it between a check and a syscall.
    let metadata = fs::fstat(&parent).map_err(io_error)?;
    let uid = geteuid().as_raw();
    let mode = Mode::from_raw_mode(metadata.st_mode);
    if (metadata.st_uid != uid && metadata.st_uid != 0)
        || (mode.intersects(Mode::WGRP | Mode::WOTH) && !mode.contains(Mode::SVTX))
    {
        return Err(io_error(
            "Choose a destination protected against other users replacing export entries.",
        ));
    }
    Ok(parent)
}

pub(crate) fn open_parent(path: &Path) -> EngineResult<File> {
    // The caller may choose a symlink. After canonicalizing that choice, refuse
    // new symlinks in any component and resolve subsequent changes from the fd.
    let flags = OFlags::PATH | OFlags::DIRECTORY | OFlags::NOFOLLOW | OFlags::CLOEXEC;
    let mut directory = fs::openat(CWD, "/", flags, Mode::empty()).map_err(io_error)?;
    for component in path.components() {
        if let Component::Normal(name) = component {
            directory = fs::openat(&directory, name, flags, Mode::empty()).map_err(io_error)?;
        }
    }
    Ok(directory.into())
}

fn check_entry(parent: &File, name: &str, file: &File) -> EngineResult<()> {
    let current = fs::statat(parent, name, AtFlags::SYMLINK_NOFOLLOW).map_err(io_error)?;
    let owned = fs::fstat(file).map_err(io_error)?;
    if !same_entry(&current, &owned) {
        return Err(io_error("Export entry identity changed; refusing cleanup."));
    }
    Ok(())
}

pub(crate) fn same_entry(a: &Stat, b: &Stat) -> bool {
    a.st_dev == b.st_dev && a.st_ino == b.st_ino
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::{
        fs,
        os::unix::{
            ffi::OsStrExt,
            fs::{symlink, DirBuilderExt, PermissionsExt},
        },
    };

    const PAGE: &str = "page-0001.png";

    fn private_tempdir() -> tempfile::TempDir {
        tempfile::Builder::new()
            .permissions(fs::Permissions::from_mode(0o700))
            .tempdir()
            .unwrap()
    }

    #[test]
    fn publishes_a_complete_batch_through_a_symlink_to_a_native_path() {
        let root = tempfile::tempdir().unwrap();
        let destination = root.path().join(OsStr::from_bytes(b"native-\xff"));
        fs::DirBuilder::new().mode(0o700).create(&destination).unwrap();
        let alias = root.path().join("alias");
        symlink(&destination, &alias).unwrap();
        let mut folder = OwnedImageFolder::create(&alias).unwrap();
        let output = destination.join(&folder.output_name);
        assert!(!output.exists());
        assert_eq!(fs::read(folder.path().join(MARKER)).unwrap(), MARKER_TEXT);
        folder.write(PAGE, b"image").unwrap();

        assert_eq!(folder.finish().unwrap(), output);
        assert_eq!(fs::read(output.join(PAGE)).unwrap(), b"image");
        assert_eq!(fs::read_dir(output).unwrap().count(), 1);
        assert!(!folder.path().exists());
    }

    #[test]
    fn publication_preserves_an_existing_directory_and_a_dangling_symlink() {
        let destination = private_tempdir();
        for collision_is_symlink in [false, true] {
            let mut folder = OwnedImageFolder::create(destination.path()).unwrap();
            folder.write(PAGE, b"image").unwrap();
            let output = destination.path().join(&folder.output_name);
            let missing = destination.path().join("missing");
            if collision_is_symlink {
                symlink(&missing, &output).unwrap();
            } else {
                fs::create_dir(&output).unwrap();
            }
            let staging = folder.path().to_owned();

            assert!(folder.finish().is_err());
            folder.rollback().unwrap();
            assert!(!staging.exists());
            if collision_is_symlink {
                assert_eq!(fs::read_link(output).unwrap(), missing);
            } else {
                assert_eq!(fs::read_dir(output).unwrap().count(), 0);
            }
        }
    }

    #[test]
    fn moved_destination_rolls_back_only_in_the_pinned_directory() {
        let root = tempfile::tempdir().unwrap();
        let destination = root.path().join("destination");
        let moved = root.path().join("moved");
        fs::DirBuilder::new().mode(0o700).create(&destination).unwrap();
        let mut folder = OwnedImageFolder::create(&destination).unwrap();
        folder.write(PAGE, b"image").unwrap();
        fs::rename(&destination, &moved).unwrap();
        fs::create_dir(&destination).unwrap();
        fs::create_dir(folder.path()).unwrap();
        let sentinel = folder.path().join(PAGE);
        fs::write(&sentinel, b"unrelated").unwrap();

        assert!(folder.finish().is_err());
        folder.rollback().unwrap();
        assert_eq!(fs::read_dir(moved).unwrap().count(), 0);
        assert_eq!(fs::read(sentinel).unwrap(), b"unrelated");
    }

    #[test]
    fn preserves_replaced_staging_directories_and_never_follows_a_symlink() {
        let root = private_tempdir();
        let mut folder = OwnedImageFolder::create(root.path()).unwrap();
        let staging = folder.path().to_owned();
        let moved = root.path().join("original");
        let sentinel = root.path().join("sentinel");
        fs::create_dir(&sentinel).unwrap();
        fs::rename(&staging, &moved).unwrap();
        symlink(&sentinel, &staging).unwrap();

        assert!(folder.write(PAGE, b"image").is_err());
        assert!(folder.finish().is_err());
        assert!(folder.rollback().is_err());
        assert_eq!(fs::read_link(staging).unwrap(), sentinel);
        assert_eq!(fs::read_dir(sentinel).unwrap().count(), 0);
        assert_eq!(fs::read(moved.join(MARKER)).unwrap(), MARKER_TEXT);
    }

    #[test]
    fn preserves_a_replacement_file_symlink_and_the_incomplete_marker() {
        let root = private_tempdir();
        let mut folder = OwnedImageFolder::create(root.path()).unwrap();
        let staging = folder.path().to_owned();
        let page = staging.join(PAGE);
        folder.write(PAGE, b"image").unwrap();
        fs::remove_file(&page).unwrap();
        let sentinel = root.path().join("sentinel");
        fs::write(&sentinel, b"unrelated").unwrap();
        symlink(&sentinel, &page).unwrap();

        assert!(folder.write(PAGE, b"new image").is_err());
        assert!(folder.write("../sentinel", b"new image").is_err());
        assert!(folder.finish().is_err());
        assert!(folder.rollback().is_err());
        assert_eq!(fs::read_link(page).unwrap(), sentinel);
        assert_eq!(fs::read(sentinel).unwrap(), b"unrelated");
        assert_eq!(fs::read(staging.join(MARKER)).unwrap(), MARKER_TEXT);
    }

    #[test]
    fn accepts_sticky_shared_destinations_and_refuses_unprotected_ones() {
        let root = tempfile::tempdir().unwrap();
        fs::set_permissions(root.path(), fs::Permissions::from_mode(0o777)).unwrap();
        assert!(OwnedImageFolder::create(root.path()).is_err());
        assert_eq!(fs::read_dir(root.path()).unwrap().count(), 0);

        fs::set_permissions(root.path(), fs::Permissions::from_mode(0o1777)).unwrap();
        let folder = OwnedImageFolder::create(root.path()).unwrap();
        folder.rollback().unwrap();
        assert_eq!(fs::read_dir(root.path()).unwrap().count(), 0);
    }
}
