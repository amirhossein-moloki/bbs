use async_trait::async_trait;

pub mod mock;
pub mod s3;

pub use mock::MockStorage;
pub use s3::S3Storage;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Bucket {
    Public,
    Private,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct StorageError;

#[async_trait]
pub trait StorageProvider: Send + Sync {
    async fn put(
        &self,
        bucket: Bucket,
        key: &str,
        bytes: Vec<u8>,
        content_type: &str,
    ) -> Result<(), StorageError>;

    async fn delete(&self, bucket: Bucket, key: &str) -> Result<(), StorageError>;

    fn public_url(&self, key: &str) -> String;

    async fn signed_url(&self, bucket: Bucket, key: &str) -> Result<String, StorageError>;

    async fn ensure_ready(&self) -> Result<(), StorageError>;

    async fn health(&self) -> bool;
}

pub fn is_safe_key(key: &str) -> bool {
    !key.is_empty()
        && key.len() <= 512
        && !key.starts_with('/')
        && key.split('/').all(|segment| {
            !segment.is_empty()
                && segment != "."
                && segment != ".."
                && segment
                    .bytes()
                    .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'-' | b'_' | b'.'))
        })
}
