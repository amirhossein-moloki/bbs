use async_trait::async_trait;
use std::path::{Path, PathBuf};

use super::{is_safe_key, Bucket, StorageError, StorageProvider};
use crate::config::Config;

#[derive(Debug)]
pub struct MockStorage {
    root: PathBuf,
    public_base: String,
}

impl MockStorage {
    pub fn new(config: &Config) -> Self {
        let public_base = format!(
            "{}/uploads/public",
            config.api_url.as_str().trim_end_matches('/')
        );
        Self {
            root: config.storage_local_dir.clone(),
            public_base,
        }
    }

    fn path_for(&self, bucket: Bucket, key: &str) -> PathBuf {
        let folder = match bucket {
            Bucket::Public => "public",
            Bucket::Private => "private",
        };
        self.root.join(folder).join(key)
    }
}

#[async_trait]
impl StorageProvider for MockStorage {
    async fn put(
        &self,
        bucket: Bucket,
        key: &str,
        bytes: Vec<u8>,
        _content_type: &str,
    ) -> Result<(), StorageError> {
        if !is_safe_key(key) {
            return Err(StorageError);
        }
        let path = self.path_for(bucket, key);
        if let Some(parent) = path.parent() {
            tokio::fs::create_dir_all(parent)
                .await
                .map_err(|_| StorageError)?;
        }
        tokio::fs::write(path, bytes)
            .await
            .map_err(|_| StorageError)
    }

    async fn delete(&self, bucket: Bucket, key: &str) -> Result<(), StorageError> {
        if !is_safe_key(key) {
            return Err(StorageError);
        }
        match tokio::fs::remove_file(self.path_for(bucket, key)).await {
            Ok(()) => Ok(()),
            Err(err) if err.kind() == std::io::ErrorKind::NotFound => Ok(()),
            Err(_) => Err(StorageError),
        }
    }

    fn public_url(&self, key: &str) -> String {
        format!("{}/{}", self.public_base, key.trim_start_matches('/'))
    }

    async fn signed_url(&self, bucket: Bucket, key: &str) -> Result<String, StorageError> {
        match bucket {
            Bucket::Public => Ok(self.public_url(key)),
            Bucket::Private => Err(StorageError),
        }
    }

    async fn ensure_ready(&self) -> Result<(), StorageError> {
        tokio::fs::create_dir_all(self.root.join("public"))
            .await
            .map_err(|_| StorageError)?;
        tokio::fs::create_dir_all(self.root.join("private"))
            .await
            .map_err(|_| StorageError)?;
        Ok(())
    }

    async fn health(&self) -> bool {
        Path::new(&self.root).is_dir()
    }
}
