use super::*;
use std::{
    fs,
    io::Write,
    os::unix::fs::{DirBuilderExt, MetadataExt},
    panic::{catch_unwind, AssertUnwindSafe},
    path::Path,
    process::{Child, Command, Stdio},
    thread,
    time::Duration,
};

// The private bus deliberately has no service activation directories.
const BUS_CONFIG: &str = r#"
<busconfig>
  <type>session</type>
  <listen>unix:tmpdir=/tmp</listen>
  <policy context="default">
    <allow send_destination="*"/>
    <allow receive_sender="*"/>
    <allow own="*"/>
  </policy>
</busconfig>
"#;

struct Keyring(Child);

impl Keyring {
    fn start(password: &str) -> Self {
        assert!(!keyring_owns_bus_name(), "test requires an isolated bus");
        let mut child = Self(
            Command::new("gnome-keyring-daemon")
                .args(["--foreground", "--unlock", "--components=secrets"])
                .stdin(Stdio::piped())
                .stdout(Stdio::null())
                .spawn()
                .unwrap(),
        );
        child
            .0
            .stdin
            .take()
            .unwrap()
            .write_all(password.as_bytes())
            .unwrap();
        for _ in 0..100 {
            assert!(child.0.try_wait().unwrap().is_none());
            if keyring_owns_bus_name() {
                assert!(!login_locked());
                return child;
            }
            thread::sleep(Duration::from_millis(20));
        }
        panic!("private Secret Service did not start");
    }
}

impl Drop for Keyring {
    fn drop(&mut self) {
        let _ = self.0.kill();
        let _ = self.0.wait();
    }
}

fn bus_call(destination: &str, path: &str, method: &str, arguments: &[&str]) -> String {
    let result = Command::new("gdbus")
        .args([
            "call",
            "--session",
            "--dest",
            destination,
            "--object-path",
            path,
            "--method",
            method,
        ])
        .args(arguments)
        .output()
        .unwrap();
    assert!(result.status.success(), "{method} failed");
    String::from_utf8(result.stdout).unwrap()
}

fn keyring_owns_bus_name() -> bool {
    bus_call(
        "org.freedesktop.DBus",
        "/org/freedesktop/DBus",
        "org.freedesktop.DBus.NameHasOwner",
        &["org.freedesktop.secrets"],
    ) == "(true,)\n"
}

const LOGIN: &str = "/org/freedesktop/secrets/collection/login";

fn login_locked() -> bool {
    bus_call(
        "org.freedesktop.secrets",
        LOGIN,
        "org.freedesktop.DBus.Properties.Get",
        &["org.freedesktop.Secret.Collection", "Locked"],
    )
    .contains("true")
}

fn open_spill_files(directory: &Path) -> usize {
    fs::read_dir("/proc/self/fd")
        .unwrap()
        .filter_map(|fd| fs::read_link(fd.ok()?.path()).ok())
        .filter(|target| target.starts_with(directory))
        .count()
}

fn capture_error(store: &SourceStore, bytes: &Arc<[u8]>) -> io::Error {
    store
        .capture(bytes.clone())
        .err()
        .expect("capture must fail")
}

fn assert_cold_bytes(store: &SourceStore, handle: &SourceHandle, bytes: &[u8]) {
    store.clear_test_raw_cache();
    assert_eq!(store.usage().raw_cached_bytes, 0);
    assert_eq!(handle.lease().unwrap().as_ref(), bytes);
}

fn set_file_size_limit(soft_limit: &str) {
    assert!(Command::new("prlimit")
        .args([
            "--pid",
            &std::process::id().to_string(),
            &format!("--fsize={soft_limit}:")
        ])
        .status()
        .unwrap()
        .success());
}

#[test]
#[ignore = "requires Linux dbus-run-session, gdbus, gnome-keyring-daemon and prlimit"]
fn spill_scope_survives_only_its_operation() {
    if let Some(profile) = std::env::var_os("FOLIO_TEST_ISOLATED_SPILL") {
        exercise_spill_scope(Path::new(&profile));
        return;
    }

    let profile = tempfile::tempdir_in("/tmp").unwrap();
    for name in ["config", "data", "runtime", "spill"] {
        fs::DirBuilder::new()
            .mode(0o700)
            .create(profile.path().join(name))
            .unwrap();
    }
    let config = profile.path().join("bus.conf");
    fs::write(&config, BUS_CONFIG).unwrap();
    let (_, module) = module_path!().split_once("::").unwrap();
    let worker = format!("{module}::spill_scope_survives_only_its_operation");
    let result = Command::new("dbus-run-session")
        .arg(format!("--config-file={}", config.display()))
        .args([
            "--",
            "sh",
            "-c",
            r#"trap '' XFSZ; exec "$@""#,
            "folio-spill-test",
        ])
        .arg(std::env::current_exe().unwrap())
        .args(["--exact", &worker, "--ignored", "--nocapture"])
        .env("HOME", profile.path())
        .env("XDG_CONFIG_HOME", profile.path().join("config"))
        .env("XDG_DATA_HOME", profile.path().join("data"))
        .env("XDG_RUNTIME_DIR", profile.path().join("runtime"))
        .env(
            "GNOME_KEYRING_CONTROL",
            profile.path().join("runtime/keyring"),
        )
        .env("FOLIO_TEST_ISOLATED_SPILL", profile.path())
        .output()
        .unwrap();
    let output = String::from_utf8_lossy(&result.stdout);
    assert!(
        result.status.success() && output.contains("1 passed"),
        "{output}{}",
        String::from_utf8_lossy(&result.stderr),
    );
}

fn exercise_spill_scope(profile: &Path) {
    let directory = profile.join("spill");
    let mut store = SourceStore::with_test_limits(0, 0);
    store.set_test_spill_directory(Some(directory.clone()));
    let bytes = super::tests::noise(2 * BLOCK_SIZE);
    let password = uuid::Uuid::new_v4().to_string();
    let keyring = Keyring::start(&password);
    assert!(capture_error(&store, &bytes)
        .to_string()
        .contains("key is missing"));
    private_storage::with_recovery_key(true, || Ok(())).unwrap();

    // The first raw frame fits. The second write is short, then fails with EFBIG.
    let limit = BLOCK_SIZE + 4096;
    let original = store.capture(bytes.clone()).unwrap();
    assert!(private_storage::current_recovery_key().is_none());
    assert!(original.0.file_len > limit as u64);
    assert!(
        matches!(original.0.blocks[0].payload, Payload::Spill { length, .. }
        if (length as usize) < limit)
    );
    assert_eq!(
        original
            .0
            .file
            .as_ref()
            .unwrap()
            .borrow()
            .metadata()
            .unwrap()
            .nlink(),
        0
    );
    assert_eq!(open_spill_files(&directory), 1);

    set_file_size_limit(&format!("{limit}"));
    assert_eq!(capture_error(&store, &bytes).raw_os_error(), Some(27)); // EFBIG
    set_file_size_limit("unlimited");
    assert!(private_storage::current_recovery_key().is_none());
    assert_eq!(store.usage().sources, 1);
    assert_eq!(open_spill_files(&directory), 1);
    assert_eq!(fs::read_dir(&directory).unwrap().count(), 0);

    let outer = private_storage::with_recovery_key(false, || {
        Ok(private_storage::current_recovery_key().unwrap())
    })
    .unwrap();
    let key_lifetime = Arc::downgrade(&outer);
    {
        let _scope = private_storage::scope_recovery_key(Some(outer.clone()));
        let unwind = catch_unwind(AssertUnwindSafe(|| {
            let _spill = private_storage::history_spill_key_scope().unwrap();
            std::panic::resume_unwind(Box::new(()));
        }));
        assert!(unwind.is_err());
        assert!(Arc::ptr_eq(
            &private_storage::current_recovery_key().unwrap(),
            &outer
        ));

        bus_call(
            "org.freedesktop.secrets",
            "/org/freedesktop/secrets",
            "org.freedesktop.Secret.Service.Lock",
            &[&format!("[objectpath '{LOGIN}']")],
        );
        assert!(login_locked());
        let nested = store.capture(bytes.clone()).unwrap();
        assert_cold_bytes(&store, &nested, &bytes);
    }
    drop(outer);
    assert!(key_lifetime.upgrade().is_none());
    assert!(private_storage::current_recovery_key().is_none());
    assert!(capture_error(&store, &bytes)
        .to_string()
        .contains("Unlock the Secret Service"));
    let resident = SourceStore::with_test_limits(bytes.len(), 0);
    let in_memory = resident.capture(bytes.clone()).unwrap();
    assert_cold_bytes(&resident, &in_memory, &bytes);

    store.clear_test_raw_cache();
    assert!(original.lease().is_err());
    assert_eq!(store.usage().raw_cached_bytes, 0);
    assert_eq!(open_spill_files(&directory), 1);

    drop(keyring);
    let keyring = Keyring::start(&password);
    assert_cold_bytes(&store, &original, &bytes);
    let retry = store.capture(bytes.clone()).unwrap();
    assert_cold_bytes(&store, &retry, &bytes);
    drop(retry);

    drop(keyring);
    assert!(capture_error(&store, &bytes)
        .to_string()
        .contains("available Secret Service"));
    assert!(private_storage::current_recovery_key().is_none());
    store.clear_test_raw_cache();
    assert!(original.lease().is_err());
    assert_eq!(open_spill_files(&directory), 1);

    let _keyring = Keyring::start(&password);
    let retry = store.capture(bytes.clone()).unwrap();
    assert_cold_bytes(&store, &original, &bytes);
    assert_cold_bytes(&store, &retry, &bytes);
    drop((original, retry));
    assert_eq!(store.usage().sources, 0);
    assert_eq!(open_spill_files(&directory), 0);
}
