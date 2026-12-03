//! Linux recovery uses a key in the user's persistent Secret Service collection.
use super::{Purpose, Sensitive};
use chacha20poly1305::{
    aead::{AeadInPlace, KeyInit},
    Tag, XChaCha20Poly1305, XNonce,
};
use secret_service::{EncryptionType, SecretService};
use sha2::{Digest, Sha256};
use std::{cell::RefCell, collections::HashMap, sync::Arc, time::Duration};

const KEY_LEN: usize = 32;
const KEY_ID_LEN: usize = 16;
const NONCE_LEN: usize = 24;
const TAG_LEN: usize = 16;
const PREFIX_LEN: usize = KEY_ID_LEN + NONCE_LEN;
const KEY_RECORD_PREFIX: &[u8] = b"folio-recovery-key-v1:";
const LOCK_NAME: &str = "com.folio.desktop.RecoveryKey";
const UNAVAILABLE: &str = "Linux recovery requires an available Secret Service key store.";
const MISSING: &str = "The Linux recovery key is missing from the Secret Service key store.";
const LOCKED: &str = "Unlock the Secret Service key store to use Linux recovery.";
const INVALID: &str = "The Linux recovery key in Secret Service is invalid or ambiguous.";
pub(crate) const WRONG_KEY: &str =
    "The saved recovery was protected with a different Linux recovery key.";

thread_local! {
    static TRANSACTION_KEY: RefCell<Option<Arc<Sensitive>>> = const { RefCell::new(None) };
}

pub(crate) fn current_recovery_key() -> Option<Arc<Sensitive>> {
    TRANSACTION_KEY.with(|slot| slot.borrow().clone())
}

pub(crate) fn scope_recovery_key(key: Option<Arc<Sensitive>>) -> impl Drop {
    struct Restore(Option<Arc<Sensitive>>);
    impl Drop for Restore {
        fn drop(&mut self) {
            TRANSACTION_KEY.with(|slot| slot.replace(self.0.take()));
        }
    }
    Restore(TRANSACTION_KEY.with(|slot| slot.replace(key)))
}

pub(crate) fn with_recovery_key<T>(
    allow_create: bool,
    operation: impl FnOnce() -> Result<T, String>,
) -> Result<T, String> {
    // Acquire the key before making any on-disk changes. During this synchronous
    // operation, use one key for the workspace, payloads and cleanup decisions.
    let _scope = scope_recovery_key(Some(Arc::new(read_key(allow_create)?)));
    operation()
}

pub(crate) fn history_spill_key_scope() -> Result<impl Drop, String> {
    // A spill may already be part of a recovery transaction. Otherwise read the
    // existing key for this write only, with provisioning disabled.
    let key = match current_recovery_key() {
        Some(key) => key,
        None => Arc::new(read_key(false)?),
    };
    Ok(scope_recovery_key(Some(key)))
}

fn read_key(allow_create: bool) -> Result<Sensitive, String> {
    // The timeout also bounds any prompt initiated by a provider if its
    // collection locks between the status check and CreateItem.
    let result = futures_lite::future::block_on(futures_lite::future::race(
        secret_service_key(allow_create),
        async {
            async_io::Timer::after(Duration::from_secs(5)).await;
            Err(UNAVAILABLE)
        },
    ));
    result.map_err(str::to_owned)
}

async fn secret_service_key(allow_create: bool) -> Result<Sensitive, &'static str> {
    let connection = zbus::Connection::session().await.map_err(|_| UNAVAILABLE)?;
    let service = SecretService::connect_with_existing(EncryptionType::Dh, connection.clone())
        .await
        .map_err(|_| UNAVAILABLE)?;
    let session = match service.get_collection_by_alias("session").await {
        Ok(collection) => Some(collection.collection_path),
        Err(secret_service::Error::NoResult) => None,
        Err(_) => return Err(UNAVAILABLE),
    };
    let attributes = HashMap::from([
        ("application", "com.folio.desktop"),
        ("purpose", "workspace-recovery-key-v1"),
    ]);
    if let Some(key) = find_key(&service, &attributes, session.as_ref()).await? {
        return Ok(key);
    }
    if !allow_create {
        return Err(MISSING);
    }

    // Serialize first-use provisioning across Folio processes on this session
    // bus. The name is released when this private connection closes.
    connection
        .request_name_with_flags(LOCK_NAME, zbus::fdo::RequestNameFlags::DoNotQueue.into())
        .await
        .map_err(|_| UNAVAILABLE)?;
    if let Some(key) = find_key(&service, &attributes, session.as_ref()).await? {
        return Ok(key);
    }
    let collection = service
        .get_default_collection()
        .await
        .map_err(|_| UNAVAILABLE)?;
    if session.as_ref() == Some(&collection.collection_path) {
        return Err(UNAVAILABLE);
    }
    if collection.is_locked().await.map_err(|_| UNAVAILABLE)? {
        return Err(LOCKED);
    }
    let mut key = Sensitive(vec![0; KEY_LEN]);
    getrandom::fill(&mut key.0).map_err(|_| UNAVAILABLE)?;
    let mut record = Sensitive(vec![0; KEY_RECORD_PREFIX.len() + 2 * KEY_LEN]);
    record.0[..KEY_RECORD_PREFIX.len()].copy_from_slice(KEY_RECORD_PREFIX);
    hex::encode_to_slice(&key.0, &mut record.0[KEY_RECORD_PREFIX.len()..]).map_err(|_| INVALID)?;
    let item = collection
        .create_item(
            "Folio workspace recovery",
            attributes,
            &record.0,
            false,
            "text/plain",
        )
        .await
        .map_err(|_| UNAVAILABLE)?;
    let stored = item_key(&item, session.as_ref()).await?;
    if stored.0 != key.0 {
        return Err(INVALID);
    }
    Ok(stored)
}

async fn find_key(
    service: &SecretService<'_>,
    attributes: &HashMap<&str, &str>,
    session: Option<&zbus::zvariant::OwnedObjectPath>,
) -> Result<Option<Sensitive>, &'static str> {
    let matches = service
        .search_items(attributes.clone())
        .await
        .map_err(|_| UNAVAILABLE)?;
    if !matches.locked.is_empty() {
        return Err(LOCKED);
    }
    match matches.unlocked.as_slice() {
        [item] => item_key(item, session).await.map(Some),
        [] => Ok(None),
        _ => Err(INVALID),
    }
}

async fn item_key(
    item: &secret_service::Item<'_>,
    session: Option<&zbus::zvariant::OwnedObjectPath>,
) -> Result<Sensitive, &'static str> {
    if session.is_some_and(|path| {
        item.item_path
            .as_str()
            .strip_prefix(path.as_str())
            .is_some_and(|rest| rest.starts_with('/'))
    }) {
        return Err(INVALID);
    }
    if item.is_locked().await.map_err(|_| UNAVAILABLE)? {
        return Err(LOCKED);
    }
    let record = Sensitive(item.get_secret().await.map_err(|_| UNAVAILABLE)?);
    decode_key_record(&record.0)
}

fn decode_key_record(record: &[u8]) -> Result<Sensitive, &'static str> {
    let encoded = record.strip_prefix(KEY_RECORD_PREFIX).ok_or(INVALID)?;
    let mut key = Sensitive(vec![0; KEY_LEN]);
    hex::decode_to_slice(encoded, &mut key.0).map_err(|_| INVALID)?;
    Ok(key)
}

pub(crate) fn platform_crypt(
    encrypt: bool,
    purpose: Purpose,
    bytes: &[u8],
    output_limit: usize,
) -> Result<Vec<u8>, String> {
    TRANSACTION_KEY.with(|slot| {
        if let Some(key) = slot.borrow().as_ref() {
            crypt(&key.0, encrypt, purpose, bytes, output_limit)
        } else {
            // Context and retained-history callers may run on the engine worker.
            // Only a fresh workspace transaction may provision a missing key.
            let key = read_key(false)?;
            crypt(&key.0, encrypt, purpose, bytes, output_limit)
        }
    })
}

fn crypt(
    key: &[u8],
    encrypt: bool,
    purpose: Purpose,
    bytes: &[u8],
    output_limit: usize,
) -> Result<Vec<u8>, String> {
    let cipher = XChaCha20Poly1305::new_from_slice(key).map_err(|_| INVALID)?;
    let key_hash = Sha256::digest(key);
    let key_id = &key_hash[..KEY_ID_LEN];
    let invalid = "Private Linux recovery authentication failed";
    if encrypt {
        if bytes.len() + PREFIX_LEN + TAG_LEN > output_limit {
            return Err("Private Linux recovery payload exceeds its limit".into());
        }
        let mut nonce = [0; NONCE_LEN];
        getrandom::fill(&mut nonce).map_err(|_| "Could not generate a Linux recovery nonce")?;
        let mut ciphertext = Sensitive(Vec::with_capacity(PREFIX_LEN + bytes.len() + TAG_LEN));
        ciphertext.0.extend_from_slice(key_id);
        ciphertext.0.extend_from_slice(&nonce);
        ciphertext.0.extend_from_slice(bytes);
        let tag = cipher
            .encrypt_in_place_detached(
                XNonce::from_slice(&nonce),
                purpose.entropy(),
                &mut ciphertext.0[PREFIX_LEN..],
            )
            .map_err(|_| invalid)?;
        ciphertext.0.extend_from_slice(&tag);
        Ok(std::mem::take(&mut ciphertext.0))
    } else {
        let length = bytes
            .len()
            .checked_sub(PREFIX_LEN + TAG_LEN)
            .ok_or(invalid)?;
        if length > output_limit {
            return Err(invalid.into());
        }
        if bytes[..KEY_ID_LEN] != *key_id {
            return Err(WRONG_KEY.into());
        }
        let nonce = XNonce::from_slice(&bytes[KEY_ID_LEN..PREFIX_LEN]);
        let tag = Tag::from_slice(&bytes[PREFIX_LEN + length..]);
        let mut plaintext = Sensitive(bytes[PREFIX_LEN..PREFIX_LEN + length].to_vec());
        cipher
            .decrypt_in_place_detached(nonce, purpose.entropy(), &mut plaintext.0, tag)
            .map_err(|_| invalid)?;
        Ok(std::mem::take(&mut plaintext.0))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn linux_key_record_requires_version_and_complete_hex_key() {
        let valid = format!("folio-recovery-key-v1:{}", "42".repeat(KEY_LEN));
        assert_eq!(
            decode_key_record(valid.as_bytes()).unwrap().0,
            [0x42; KEY_LEN]
        );
        assert!(decode_key_record(&valid.as_bytes()[1..]).is_err());
        assert!(decode_key_record(&valid.as_bytes()[..valid.len() - 2]).is_err());
        assert!(decode_key_record(
            format!("folio-recovery-key-v1:{}", "zz".repeat(KEY_LEN)).as_bytes()
        )
        .is_err());
    }

    #[test]
    fn linux_cipher_binds_content_and_purpose_to_the_recovery_key() {
        let key = [0x42; KEY_LEN];
        let data = b"Unsaved edit";
        let purpose = Purpose::Workspace;
        let limit = data.len() + PREFIX_LEN + TAG_LEN;
        let mut first = crypt(&key, true, purpose, data, limit).unwrap();
        let second = crypt(&key, true, purpose, data, limit).unwrap();
        assert_ne!(first, second);
        assert_eq!(
            crypt(&key, false, purpose, &first, data.len()).unwrap(),
            data
        );
        assert_eq!(
            crypt(&[0x4b; KEY_LEN], false, purpose, &first, data.len()).unwrap_err(),
            WRONG_KEY
        );
        assert!(crypt(&key, false, Purpose::Source, &first, data.len()).is_err());
        assert!(crypt(&key, false, purpose, &first, data.len() - 1).is_err());
        assert!(crypt(&key, false, purpose, &first[..PREFIX_LEN], data.len()).is_err());
        first[PREFIX_LEN] ^= 1;
        assert!(crypt(&key, false, purpose, &first, data.len()).is_err());
    }
}
